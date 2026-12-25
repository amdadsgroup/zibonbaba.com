import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminPermission, logAdminAction } from '@/lib/auth';

const FIREWALL_SETTING_KEY = 'SECURITY_FIREWALL_CONFIG';

interface FirewallConfig {
  blacklistedIps: string[];
  enforce2FaAdmins: boolean;
  maxFailedLogins: number;
  sessionMaxAgeDays: number;
  minPasswordLength: number;
}

const DEFAULT_FIREWALL_CONFIG: FirewallConfig = {
  blacklistedIps: [],
  enforce2FaAdmins: true,
  maxFailedLogins: 5,
  sessionMaxAgeDays: 7,
  minPasswordLength: 8
};

async function getFirewallConfig(): Promise<FirewallConfig> {
  const row = await prisma.platformSetting.findUnique({
    where: { key: FIREWALL_SETTING_KEY }
  });
  if (!row) return DEFAULT_FIREWALL_CONFIG;
  try {
    return { ...DEFAULT_FIREWALL_CONFIG, ...JSON.parse(row.value) };
  } catch {
    return DEFAULT_FIREWALL_CONFIG;
  }
}

export async function GET(request: Request) {
  try {
    const auth = await requireAdminPermission(request, 'manage:security', ['ADMIN']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const now = new Date();
    const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [sessions, failedLogins, failedCount24h, firewallConfig] = await Promise.all([
      prisma.session.findMany({
        where: { expiresAt: { gt: now } },
        orderBy: { createdAt: 'desc' },
        take: 100,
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
        where: { status: { in: ['FAILED', 'LOCKED'] } },
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: {
          user: { select: { email: true, role: true } }
        }
      }),
      prisma.loginHistory.count({
        where: {
          status: { in: ['FAILED', 'LOCKED'] },
          createdAt: { gte: last24h }
        }
      }),
      getFirewallConfig()
    ]);

    const formattedSessions = sessions.map((s) => ({
      id: s.id,
      userId: s.userId,
      userName: s.user.profile?.fullName || s.user.email.split('@')[0],
      userEmail: s.user.email,
      role: s.user.role,
      ipAddress: s.ipAddress || '127.0.0.1',
      device: s.userAgent || 'Web Client',
      loginTime: s.createdAt.toISOString(),
      expiresAt: s.expiresAt.toISOString(),
      location: s.ipAddress === '127.0.0.1' || s.ipAddress === '::1' ? 'Local / Internal' : 'Remote Network',
      status: 'ACTIVE' as const
    }));

    const formattedFailedLogins = failedLogins.map((fl) => ({
      id: fl.id,
      ip: fl.ipAddress || 'Unknown',
      target: fl.user?.email || 'Unknown',
      role: fl.user?.role || 'UNKNOWN',
      status: fl.status,
      userAgent: fl.userAgent || 'Unknown',
      createdAt: fl.createdAt.toISOString()
    }));

    return NextResponse.json({
      success: true,
      sessions: formattedSessions,
      failedLogins: formattedFailedLogins,
      metrics: {
        activeSessionsCount: formattedSessions.length,
        failedLogins24h: failedCount24h,
        blacklistedIpsCount: firewallConfig.blacklistedIps.length,
        enforce2FaAdmins: firewallConfig.enforce2FaAdmins
      },
      firewall: firewallConfig
    });
  } catch (err: any) {
    console.error('Admin Security GET Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdminPermission(request, 'manage:security', ['ADMIN']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const current = await getFirewallConfig();
    let updated: FirewallConfig = { ...current };
    let auditMsg = 'Updated security firewall configuration';

    if (body.action === 'ADD_IP' && body.ip) {
      const cleanIp = String(body.ip).trim();
      if (!/^[0-9a-fA-F:.\/]+$/.test(cleanIp) || cleanIp.length < 3 || cleanIp.length > 64) {
        return NextResponse.json({ error: 'Invalid IP address format.' }, { status: 400 });
      }
      if (!updated.blacklistedIps.includes(cleanIp)) {
        updated.blacklistedIps = [...updated.blacklistedIps, cleanIp];
      }
      auditMsg = `SECURITY_IP_BLACKLIST_ADD: ${cleanIp}`;
    } else if (body.action === 'REMOVE_IP' && body.ip) {
      const cleanIp = String(body.ip).trim();
      updated.blacklistedIps = updated.blacklistedIps.filter((ip) => ip !== cleanIp);
      auditMsg = `SECURITY_IP_BLACKLIST_REMOVE: ${cleanIp}`;
    } else if (body.action === 'UPDATE_POLICY') {
      if (body.enforce2FaAdmins !== undefined) updated.enforce2FaAdmins = Boolean(body.enforce2FaAdmins);
      if (body.maxFailedLogins !== undefined) updated.maxFailedLogins = Math.max(3, Number(body.maxFailedLogins));
      if (body.sessionMaxAgeDays !== undefined) updated.sessionMaxAgeDays = Math.max(1, Number(body.sessionMaxAgeDays));
      if (body.minPasswordLength !== undefined) updated.minPasswordLength = Math.max(8, Number(body.minPasswordLength));
      auditMsg = 'SECURITY_POLICY_UPDATED';
    } else {
      return NextResponse.json({ error: 'Invalid security action.' }, { status: 400 });
    }

    await prisma.platformSetting.upsert({
      where: { key: FIREWALL_SETTING_KEY },
      create: {
        key: FIREWALL_SETTING_KEY,
        value: JSON.stringify(updated),
        group: 'SECURITY',
        description: 'IP Blacklist & Authentication Security Policy',
        updatedById: auth.user?.id || null
      },
      update: {
        value: JSON.stringify(updated),
        updatedById: auth.user?.id || null
      }
    });

    await logAdminAction(auth.user?.id || null, auditMsg);

    return NextResponse.json({ success: true, firewall: updated });
  } catch (err: any) {
    console.error('Admin Security POST Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await requireAdminPermission(request, 'manage:security', ['ADMIN']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get('sessionId');
    const revokeAllOthers = searchParams.get('revokeAllOthers') === 'true';

    if (revokeAllOthers) {
      const result = await prisma.session.deleteMany({
        where: { userId: { not: auth.user!.id } }
      });
      await logAdminAction(
        auth.user?.id || null,
        `SECURITY_SESSIONS_REVOKED_ALL_OTHERS: ${result.count} sessions terminated`
      );
      return NextResponse.json({
        success: true,
        revokedCount: result.count,
        message: `Revoked ${result.count} active session(s).`
      });
    }

    if (!sessionId) {
      return NextResponse.json({ error: 'sessionId or revokeAllOthers=true is required.' }, { status: 400 });
    }

    const existing = await prisma.session.findUnique({ where: { id: sessionId } });
    if (!existing) {
      return NextResponse.json({ error: 'Session not found.' }, { status: 404 });
    }

    await prisma.session.delete({ where: { id: sessionId } });
    await logAdminAction(
      auth.user?.id || null,
      `SECURITY_SESSION_REVOKED: Session ${sessionId} (User ${existing.userId})`
    );

    return NextResponse.json({ success: true, message: 'Session revoked successfully.' });
  } catch (err: any) {
    console.error('Admin Security DELETE Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
