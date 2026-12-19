import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminRole, logAdminAction } from '@/lib/auth';

export async function GET(request: Request) {
  try {
    const auth = await requireAdminRole(request, [
      'SUPER_ADMIN',
      'ADMIN',
      'OPERATIONS_MANAGER',
      'DELIVERY_MANAGER',
      'AREA_MANAGER'
    ]);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const [pickupTasks, codReconciliations] = await Promise.all([
      prisma.deliveryPickupTask.findMany({
        include: {
          store: { select: { id: true, name: true } },
          order: { select: { id: true, status: true, total: true } }
        },
        orderBy: { createdAt: 'desc' },
        take: 100
      }),
      prisma.codReconciliation.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100
      })
    ]);

    return NextResponse.json({ success: true, pickupTasks, codReconciliations });
  } catch (err: any) {
    console.error('Delivery Pickups GET Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireAdminRole(request, [
      'SUPER_ADMIN',
      'ADMIN',
      'OPERATIONS_MANAGER',
      'DELIVERY_MANAGER',
      'AREA_MANAGER'
    ]);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();

    if (body.resource === 'cod') {
      const { id, status, collectedAmount, notes } = body;
      if (!id || !status) {
        return NextResponse.json({ error: 'id and status are required.' }, { status: 400 });
      }
      const updated = await prisma.codReconciliation.update({
        where: { id },
        data: {
          status: String(status).toUpperCase(),
          ...(collectedAmount !== undefined ? { collectedAmount: Number(collectedAmount) } : {}),
          ...(notes !== undefined ? { notes } : {}),
          ...(String(status).toUpperCase() === 'RECONCILED'
            ? { receivedById: auth.user?.id || null, reconciledAt: new Date() }
            : {})
        }
      });
      await logAdminAction(auth.user?.id || null, `Updated COD reconciliation ${id} to ${updated.status}`);
      return NextResponse.json({ success: true, reconciliation: updated });
    }

    const { id, status, deliveryManId, failedReason, notes } = body;
    if (!id) {
      return NextResponse.json({ error: 'Pickup task id is required.' }, { status: 400 });
    }

    const updated = await prisma.deliveryPickupTask.update({
      where: { id },
      data: {
        ...(status ? { status: String(status).toUpperCase() } : {}),
        ...(deliveryManId !== undefined ? { deliveryManId: deliveryManId || null } : {}),
        ...(failedReason !== undefined ? { failedReason } : {}),
        ...(notes !== undefined ? { notes } : {}),
        ...(String(status).toUpperCase() === 'PICKED_UP' ? { pickedUpAt: new Date() } : {})
      }
    });

    await logAdminAction(auth.user?.id || null, `Updated pickup task ${id} to ${updated.status}`);
    return NextResponse.json({ success: true, pickupTask: updated });
  } catch (err: any) {
    console.error('Delivery Pickups PATCH Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
