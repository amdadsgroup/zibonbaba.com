import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSeller } from '@/lib/auth';

export async function GET(request: Request) {
  try {
    const { context, error, status } = await requireSeller(request);
    if (error || !context) {
      return NextResponse.json({ error: error || 'Unauthorized' }, { status: status || 401 });
    }

    const [notifications, pendingOrdersCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: context.user.id, isArchived: false },
        orderBy: { createdAt: 'desc' },
        take: 50
      }),
      context.store
        ? prisma.order.count({
            where: { storeId: context.store.id, status: 'PENDING' }
          })
        : Promise.resolve(0)
    ]);

    const unreadCount = notifications.filter((n) => !n.isRead).length;

    return NextResponse.json({
      success: true,
      unreadCount,
      pendingOrdersCount,
      notifications
    });
  } catch (err: any) {
    console.error('Seller Notifications GET Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const { context, error, status } = await requireSeller(request);
    if (error || !context) {
      return NextResponse.json({ error: error || 'Unauthorized' }, { status: status || 401 });
    }

    const body = await request.json();
    if (body.markAllRead) {
      await prisma.notification.updateMany({
        where: { userId: context.user.id, isRead: false },
        data: { isRead: true }
      });
      return NextResponse.json({ success: true });
    }

    if (!body.id) {
      return NextResponse.json({ error: 'Notification id or markAllRead is required.' }, { status: 400 });
    }

    // Strict ownership scope: userId must match authenticated seller
    await prisma.notification.updateMany({
      where: { id: String(body.id), userId: context.user.id },
      data: { isRead: true }
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('Seller Notifications PATCH Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
