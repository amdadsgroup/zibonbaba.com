import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser, ALL_ADMIN_ROLES } from '@/lib/auth';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authUser = await getAuthUser(request);
    if (!authUser) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const { id } = await params;

    const assignment = await prisma.deliveryAssignment.findFirst({
      where: { OR: [{ id }, { orderId: id }] },
      select: { id: true, orderId: true, deliveryManId: true, status: true }
    });

    if (!assignment) {
      return NextResponse.json({ error: 'Delivery assignment not found.' }, { status: 404 });
    }

    const isPrivileged =
      ALL_ADMIN_ROLES.includes(authUser.role as any) ||
      authUser.role === 'DELIVERY_MANAGER' ||
      authUser.role === 'AREA_MANAGER';

    if (!isPrivileged && assignment.deliveryManId !== authUser.id) {
      return NextResponse.json({ error: 'Access denied to this delivery history.' }, { status: 403 });
    }

    const history = await prisma.deliveryStatusHistory.findMany({
      where: { deliveryAssignmentId: assignment.id },
      orderBy: { createdAt: 'desc' },
      take: 100
    });

    return NextResponse.json({
      success: true,
      assignmentId: assignment.id,
      orderId: assignment.orderId,
      currentStatus: assignment.status,
      history
    });
  } catch (err: any) {
    console.error('Delivery History GET Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
