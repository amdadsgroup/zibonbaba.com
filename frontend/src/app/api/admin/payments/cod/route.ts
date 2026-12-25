import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser, logAdminAction } from '@/lib/auth';
import { normalizeRole } from '@/lib/constants/roles';

const COD_ALLOWED_ROLES = new Set([
  'ADMIN',
  'FINANCE_ADMIN',
  'ACCOUNTANT',
  'OPERATIONS_MANAGER',
  'DELIVERY_MANAGER',
  'DELIVERY_MAN',
  'COURIER'
]);

export async function GET(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    if (!COD_ALLOWED_ROLES.has(normalizeRole(user.role))) {
      return NextResponse.json({ error: 'Access denied.' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status')?.trim();

    const where: any = {};
    if (status && status !== 'ALL') {
      where.collectionStatus = status.toUpperCase();
    }

    const records = await prisma.codCollectionRecord.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 150,
      include: {
        order: {
          select: {
            id: true,
            total: true,
            status: true,
            createdAt: true,
            customer: {
              select: {
                email: true,
                phone: true,
                profile: { select: { fullName: true } }
              }
            },
            store: { select: { name: true } },
            deliveryAssignment: {
              select: {
                id: true,
                status: true,
                codCollected: true,
                deliveryMan: {
                  select: {
                    email: true,
                    profile: { select: { fullName: true } }
                  }
                }
              }
            }
          }
        }
      }
    });

    return NextResponse.json({
      success: true,
      records: records.map((r) => ({
        id: r.id,
        orderId: r.orderId,
        orderShortCode: `#${r.orderId.slice(0, 8).toUpperCase()}`,
        orderStatus: r.order?.status || 'PENDING',
        customerName:
          r.order?.customer?.profile?.fullName || r.order?.customer?.email || 'Guest Customer',
        customerPhone: r.order?.customer?.phone || 'N/A',
        storeName: r.order?.store?.name || 'Zibonbaba',
        deliveryAssignmentId: r.deliveryAssignmentId || r.order?.deliveryAssignment?.id || null,
        deliveryStatus: r.order?.deliveryAssignment?.status || null,
        riderName:
          r.order?.deliveryAssignment?.deliveryMan?.profile?.fullName ||
          r.order?.deliveryAssignment?.deliveryMan?.email ||
          null,
        amountDue: Number(r.amountDue),
        amountCollected: Number(r.amountCollected),
        collectionStatus: r.collectionStatus,
        collectedAt: r.collectedAt?.toISOString() || null,
        collectedById: r.collectedById,
        collectedByName: r.collectedByName,
        notes: r.notes,
        createdAt: r.createdAt.toISOString()
      }))
    });
  } catch (err: any) {
    console.error('COD Collections GET Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    const role = normalizeRole(user.role);
    if (!COD_ALLOWED_ROLES.has(role) || role === 'ACCOUNTANT') {
      return NextResponse.json(
        { error: 'Only authorized delivery personnel or administrators can record COD collection.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const orderId = String(body.orderId || '').trim();
    const amountCollected = Number(body.amountCollected);
    const notes = body.notes ? String(body.notes).trim() : null;

    if (!orderId) {
      return NextResponse.json({ error: 'orderId is required.' }, { status: 400 });
    }
    if (!Number.isFinite(amountCollected) || amountCollected <= 0) {
      return NextResponse.json(
        { error: 'amountCollected must be a positive number.' },
        { status: 400 }
      );
    }

    const collectorName = user.fullName || user.email;

    const record = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: {
          deliveryAssignment: true,
          codCollection: true,
          payments: { where: { method: 'COD' }, orderBy: { createdAt: 'desc' } }
        }
      });

      if (!order) {
        throw Object.assign(new Error('Order not found.'), { statusCode: 404 });
      }

      if (
        order.codCollection &&
        (order.codCollection.collectionStatus === 'COLLECTED' ||
          order.codCollection.collectionStatus === 'RECONCILED')
      ) {
        throw Object.assign(
          new Error('COD collection has already been recorded for this order.'),
          { statusCode: 409 }
        );
      }

      const amountDue = order.codCollection
        ? Number(order.codCollection.amountDue)
        : Number(order.total);
      const isFull = amountCollected + 0.01 >= amountDue;
      const collectionStatus = isFull ? 'COLLECTED' : 'PARTIAL';

      const saved = await tx.codCollectionRecord.upsert({
        where: { orderId: order.id },
        create: {
          orderId: order.id,
          deliveryAssignmentId: order.deliveryAssignment?.id || null,
          amountDue,
          amountCollected,
          collectionStatus,
          collectedAt: new Date(),
          collectedById: user.id,
          collectedByName: collectorName,
          notes
        },
        update: {
          deliveryAssignmentId: order.deliveryAssignment?.id || undefined,
          amountCollected,
          collectionStatus,
          collectedAt: new Date(),
          collectedById: user.id,
          collectedByName: collectorName,
          notes
        }
      });

      // Sync DeliveryAssignment codCollected when present
      if (order.deliveryAssignment) {
        await tx.deliveryAssignment.update({
          where: { id: order.deliveryAssignment.id },
          data: {
            codAmount: amountCollected,
            codCollected: isFull
          }
        });
      }

      // Sync COD Payment record
      const existingCodPayment = order.payments[0];
      if (existingCodPayment) {
        await tx.payment.update({
          where: { id: existingCodPayment.id },
          data: {
            amount: amountCollected,
            status: isFull ? 'VERIFIED' : 'PENDING',
            verifiedServerSide: isFull,
            verifiedAt: isFull ? new Date() : null
          }
        });
      } else {
        await tx.payment.create({
          data: {
            idempotencyKey: `COD-${order.id}`,
            orderId: order.id,
            userId: order.customerId,
            method: 'COD',
            provider: 'Cash on Delivery',
            amount: amountCollected,
            currency: 'BDT',
            status: isFull ? 'VERIFIED' : 'PENDING',
            verifiedServerSide: isFull,
            verifiedAt: isFull ? new Date() : null
          }
        });
      }

      return saved;
    });

    await logAdminAction(
      user.id,
      `COD_COLLECTION_RECORDED: Order=${orderId}, Collected=${amountCollected}, Status=${record.collectionStatus}`
    );

    return NextResponse.json({
      success: true,
      message: `COD collection recorded (${record.collectionStatus}).`,
      record: {
        ...record,
        amountDue: Number(record.amountDue),
        amountCollected: Number(record.amountCollected)
      }
    });
  } catch (err: any) {
    console.error('COD Collection POST Error:', err);
    return NextResponse.json(
      { error: err.message || 'Internal Server Error' },
      { status: err.statusCode || 500 }
    );
  }
}
