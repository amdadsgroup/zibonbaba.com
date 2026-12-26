import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminPermission } from '@/lib/auth';
import { getOrSetCache, privateNoStoreHeaders } from '@/lib/cache';

export async function GET(request: Request) {
  const startedAt = Date.now();
  try {
    const auth = await requireAdminPermission(request, 'view:audit_logs', ['ADMIN']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const limit = Math.min(200, parseInt(searchParams.get('limit') || '100', 10));

    const { data: payload, hit } = await getOrSetCache(`admin:audit-logs:${limit}`, 15_000, async () => {
      const [auditLogs, loginHistory] = await Promise.all([
        prisma.auditLog.findMany({
          take: limit,
          orderBy: { createdAt: 'desc' },
          include: {
            user: {
              select: {
                id: true,
                email: true,
                role: true,
                profile: { select: { fullName: true } }
              }
            }
          }
        }),
        prisma.loginHistory.findMany({
          take: limit,
          orderBy: { createdAt: 'desc' },
          include: {
            user: {
              select: {
                id: true,
                email: true,
                role: true
              }
            }
          }
        })
      ]);

      const normalizedLogs = auditLogs.map((l) => {
        const parts = (l.action || '').split(':');
        const actionKey = parts[0]?.trim() || 'ADMIN_EVENT';
        const detailText = parts.length > 1 ? parts.slice(1).join(':').trim() : l.action;
        return {
          id: l.id,
          timestamp: l.createdAt.toISOString(),
          adminEmail: l.user?.email || 'system@zibonbaba.com',
          action: actionKey,
          resource: l.user?.role || 'SYSTEM',
          resourceId: l.userId || undefined,
          ipAddress: l.ipAddress || '127.0.0.1',
          details: detailText
        };
      });

      return {
        success: true,
        logs: normalizedLogs,
        auditLogs,
        loginHistory
      };
    });

    return NextResponse.json(payload, {
      headers: privateNoStoreHeaders(Date.now() - startedAt, hit)
    });
  } catch (err: any) {
    console.error('Admin Audit Logs Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
