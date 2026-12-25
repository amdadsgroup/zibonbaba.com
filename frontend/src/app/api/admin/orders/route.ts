import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminRole, logAdminAction } from '@/lib/auth';

export async function GET(request: Request) {
  try {
    const auth = await requireAdminRole(request);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const search = searchParams.get('search');
    const limit = parseInt(searchParams.get('limit') || '50');
    const offset = parseInt(searchParams.get('offset') || '0');

    let whereClause: any = {};

    if (status && status !== 'ALL') {
      whereClause.status = status.toUpperCase();
    }

    if (search) {
      whereClause.OR = [
        { id: { contains: search, mode: 'insensitive' } },
        { customer: { email: { contains: search, mode: 'insensitive' } } },
        { store: { name: { contains: search, mode: 'insensitive' } } }
      ];
    }

    const [total, orders] = await Promise.all([
      prisma.order.count({ where: whereClause }),
      prisma.order.findMany({
        where: whereClause,
        include: {
          customer: {
            select: {
              id: true,
              email: true,
              phone: true,
              profile: { select: { fullName: true } },
              addresses: {
                orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
                take: 1
              }
            }
          },
          store: {
            select: {
              id: true,
              name: true
            }
          },
          branch: {
            select: {
              id: true,
              name: true
            }
          },
          payments: {
            orderBy: { createdAt: 'desc' }
          },
          resellerOrder: {
            select: {
              customerName: true,
              customerPhone: true,
              shippingAddress: true,
              district: true,
              upazila: true,
              deliveryFee: true
            }
          },
          deliveryAssignment: {
            select: {
              deliveryFee: true,
              codAmount: true,
              codCollected: true
            }
          },
          memo: {
            select: {
              memoNumber: true,
              generatedAt: true
            }
          },
          items: {
            include: {
              variant: {
                include: {
                  product: {
                    select: {
                      id: true,
                      name: true
                    }
                  }
                }
              }
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset
      })
    ]);

    const formattedOrders = orders.map(o => {
      const addr = o.customer?.addresses?.[0];
      const formattedCustomerAddr = addr
        ? [addr.addressLine1, addr.addressLine2, addr.city, addr.state, addr.postalCode, addr.country]
            .filter(Boolean)
            .join(', ')
        : null;
      const resellerAddr = o.resellerOrder
        ? [o.resellerOrder.shippingAddress, o.resellerOrder.upazila, o.resellerOrder.district]
            .filter(Boolean)
            .join(', ')
        : null;

      const residual = Math.round((o.total - (o.subTotal - o.discount + o.tax) + Number.EPSILON) * 100) / 100;
      const shippingFee =
        o.resellerOrder?.deliveryFee && o.resellerOrder.deliveryFee > 0
          ? o.resellerOrder.deliveryFee
          : o.deliveryAssignment?.deliveryFee && o.deliveryAssignment.deliveryFee > 0 && residual >= o.deliveryAssignment.deliveryFee
            ? o.deliveryAssignment.deliveryFee
            : residual > 0
              ? residual
              : 0;

      const primaryPayment =
        o.payments.find(p => p.status === 'VERIFIED' || p.status === 'PAID') || o.payments[0] || null;
      const verifiedPaid = o.payments
        .filter(p => p.status === 'VERIFIED' || p.status === 'PAID')
        .reduce((sum, p) => sum + Number(p.amount), 0);
      const effectivePaid =
        verifiedPaid > 0
          ? verifiedPaid
          : o.deliveryAssignment?.codCollected
            ? Number(o.deliveryAssignment.codAmount || o.total)
            : 0;

      let paymentStatus: 'PAID' | 'PENDING' | 'FAILED' | 'REFUNDED' = 'PENDING';
      if (o.status === 'REFUNDED') paymentStatus = 'REFUNDED';
      else if (effectivePaid >= o.total && o.total > 0) paymentStatus = 'PAID';
      else if (primaryPayment?.status === 'FAILED') paymentStatus = 'FAILED';

      return {
        id: o.id,
        memoNumber: o.memo?.memoNumber || null,
        customer: {
          id: o.customer?.id || 'guest',
          name:
            o.resellerOrder?.customerName ||
            o.customer?.profile?.fullName ||
            o.customer?.email?.split('@')[0] ||
            'Guest Customer',
          email: o.customer?.email || 'N/A',
          phone: o.resellerOrder?.customerPhone || o.customer?.phone || addr?.phone || 'N/A'
        },
        shippingAddress: resellerAddr || formattedCustomerAddr || 'Not provided',
        store: {
          id: o.store?.id,
          name: o.store?.name || 'Zibonbaba Direct'
        },
        branch: o.branch?.name || 'Main Fulfillment Hub',
        source: o.source,
        subTotal: o.subTotal,
        tax: o.tax,
        discount: o.discount,
        shippingFee,
        total: o.total,
        paymentMethod: primaryPayment?.method || 'COD',
        paymentStatus,
        status: o.status,
        items: o.items.map(item => ({
          id: item.id,
          name: item.variant?.product?.name || 'Product Item',
          sku: item.variant?.sku || 'SKU',
          quantity: item.quantity,
          price: item.price
        })),
        createdAt: o.createdAt
      };
    });

    return NextResponse.json({
      success: true,
      total,
      limit,
      offset,
      orders: formattedOrders
    });
  } catch (err: any) {
    console.error('Admin Get Orders Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireAdminRole(request);
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: auth.status || 401 });
    }

    const body = await request.json();
    const { orderId, id, status, expectedVersion, reason } = body;
    const resolvedOrderId = orderId || id;

    if (!resolvedOrderId || !status) {
      return NextResponse.json({ error: 'orderId and status are required.' }, { status: 400 });
    }

    const { executeOrderStatusTransition } = await import('@/lib/services/orderTransitionService');

    const result = await executeOrderStatusTransition({
      orderId: resolvedOrderId,
      targetStatus: status,
      user: {
        id: auth.user.id,
        role: auth.user.role || 'ADMIN',
        fullName: auth.user.email?.split('@')[0] || 'Admin',
        email: auth.user.email
      },
      expectedVersion,
      reason
    });

    return NextResponse.json(result);
  } catch (err: any) {
    console.error('Admin Update Order Error:', err);
    const isConflict = err.message && err.message.startsWith('Conflict:');
    const isUnauthorized = err.message && (err.message.includes('Unauthorized') || err.message.includes('permission') || err.message.includes('not permitted'));
    const isBadRequest = err.message && (err.message.includes('Illegal') || err.message.includes('required') || err.message.includes('Invalid'));

    const statusCode = isConflict ? 409 : isUnauthorized ? 403 : isBadRequest ? 400 : 500;
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: statusCode });
  }
}

