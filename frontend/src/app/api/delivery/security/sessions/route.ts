import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireDeliveryMan, logAdminAction } from '@/lib/auth';
import { realtimeEngine } from '@/lib/services/realtimeEngine';
import { PlatformEventType } from '@/lib/constants/events';

export async function GET(request: Request) {
  try {
    const { context, error, status } = await requireDeliveryMan(request);
    if (error || !context) {
      return NextResponse.json({ error: error || 'Unauthorized' }, { status: status || 401 });
    }

    const userId = context.user.id;

    // Fetch recorded sessions and devices
    const [sessions, devices, user] = await Promise.all([
      prisma.session.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.device.findMany({
        where: { userId },
        orderBy: { lastSeenAt: 'desc' }
      }),
      prisma.user.findUnique({
        where: { id: userId },
        select: { lastLoginAt: true }
      })
    ]);

    const authHeader = request.headers.get('authorization');
    const currentToken = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

    // Return genuine database session records only (no synthetic fallback sessions)
    const sessionList = sessions.map((s) => ({
      id: s.id,
      device: s.userAgent && /mobile|iphone|android/i.test(s.userAgent) ? 'Mobile Device' : 'Desktop Browser',
      browser: s.userAgent ? s.userAgent.substring(0, 48) : 'Web Client',
      ipAddress: s.ipAddress || 'Unknown',
      lastActive: s.expiresAt > new Date() ? 'Active' : 'Expired',
      isCurrent: Boolean(currentToken && s.token === currentToken),
      createdAt: s.createdAt.toISOString()
    }));

    return NextResponse.json({
      success: true,
      sessions: sessionList,
      totalActiveSessions: sessionList.filter((s) => s.lastActive === 'Active').length
    });
  } catch (err: any) {
    console.error('Delivery Sessions GET Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { context, error, status } = await requireDeliveryMan(request);
    if (error || !context) {
      return NextResponse.json({ error: error || 'Unauthorized' }, { status: status || 401 });
    }

    const userId = context.user.id;
    const body = await request.json().catch(() => ({}));
    const action = body.action || 'logout-others';

    if (action === 'logout-others') {
      // Delete recorded sessions
      await prisma.session.deleteMany({
        where: { userId }
      });

      // Audit log
      await logAdminAction(userId, `LOGOUT_ALL_OTHER_DEVICES: DriverId=${userId}`);

      // Real-time broadcast to revoke other sessions
      await realtimeEngine.broadcast({
        eventId: `evt_rev_${Date.now()}`,
        eventType: PlatformEventType.SESSION_REVOKED,
        aggregateType: 'USER',
        aggregateId: userId,
        timestamp: new Date().toISOString(),
        channels: [`user:${userId}`],
        data: {
          userId,
          message: 'All other sessions have been logged out.'
        }
      });

      return NextResponse.json({
        success: true,
        message: 'Successfully logged out from all other devices.'
      });
    }

    return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
  } catch (err: any) {
    console.error('Delivery Sessions POST Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
