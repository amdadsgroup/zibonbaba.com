import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireDeliveryMan } from '@/lib/auth';

export async function GET(request: Request) {
  try {
    const { context, error, status } = await requireDeliveryMan(request);
    if (error || !context) {
      return NextResponse.json({ error: error || 'Unauthorized' }, { status: status || 401 });
    }

    const notifications = await prisma.notification.findMany({
      where: { userId: context.user.id, isArchived: false },
      orderBy: { createdAt: 'desc' },
      take: 50
    });

    const unreadCount = notifications.filter((n) => !n.isRead).length;

    return NextResponse.json({
      success: true,
      unreadCount,
      notifications
    });
  } catch (err: any) {
    console.error('Delivery Notifications GET Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const { context, error, status } = await requireDeliveryMan(request);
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

    await prisma.notification.updateMany({
      where: { id: String(body.id), userId: context.user.id },
      data: { isRead: true }
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('Delivery Notifications PATCH Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
