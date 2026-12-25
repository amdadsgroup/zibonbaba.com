import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminPermission, logAdminAction } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const action = String(body.action || '').toUpperCase();
    const userIds: string[] = Array.isArray(body.userIds) ? body.userIds.filter(Boolean) : [];
    const targetRole = body.role ? String(body.role).trim().toUpperCase() : undefined;
    const reason = body.reason ? String(body.reason).trim() : undefined;

    if (userIds.length === 0) {
      return NextResponse.json({ error: 'At least one userId is required.' }, { status: 400 });
    }
    if (userIds.length > 100) {
      return NextResponse.json({ error: 'Bulk operations are capped at 100 users per request.' }, { status: 400 });
    }

    const requiredPermission =
      action === 'DELETE'
        ? 'delete:users'
        : action === 'SUSPEND'
        ? 'suspend:users'
        : 'edit:users';

    const auth = await requireAdminPermission(request, requiredPermission, ['ADMIN']);
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    if (!['ACTIVATE', 'SUSPEND', 'CHANGE_ROLE', 'DELETE'].includes(action)) {
      return NextResponse.json(
        { error: 'Invalid bulk action. Supported: ACTIVATE, SUSPEND, CHANGE_ROLE, DELETE.' },
        { status: 400 }
      );
    }

    if (action === 'CHANGE_ROLE') {
      if (!targetRole) {
        return NextResponse.json({ error: 'Target role is required for CHANGE_ROLE.' }, { status: 400 });
      }
      if (targetRole === 'SUPER_ADMIN' || targetRole === 'SUPERADMIN') {
        return NextResponse.json(
          { error: 'SUPER_ADMIN role has been retired. Use ADMIN or a scoped role.' },
          { status: 400 }
        );
      }
      if (targetRole === 'ADMIN' && auth.user.role !== 'ADMIN') {
        return NextResponse.json(
          { error: 'Only Platform Administrators (ADMIN) can promote users to ADMIN.' },
          { status: 403 }
        );
      }
    }

    const targets = await prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, email: true, role: true, status: true }
    });

    if (targets.length === 0) {
      return NextResponse.json({ error: 'No matching users found.' }, { status: 404 });
    }

    // Protect self from suspend/demote/delete
    if (action !== 'ACTIVATE' && targets.some((t) => t.id === auth.user!.id)) {
      return NextResponse.json(
        { error: 'You cannot suspend, demote, or delete your own active account in a bulk action.' },
        { status: 400 }
      );
    }

    // Protect ADMIN accounts from non-ADMIN actors
    const includesAdmin = targets.some((t) => t.role === 'ADMIN' || t.role === 'SUPER_ADMIN');
    if (includesAdmin && auth.user.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Only Platform Administrators (ADMIN) can modify ADMIN accounts.' },
        { status: 403 }
      );
    }

    // Protect last active ADMIN from bulk suspend/demote/delete
    if (
      includesAdmin &&
      (action === 'SUSPEND' || action === 'DELETE' || (action === 'CHANGE_ROLE' && targetRole !== 'ADMIN'))
    ) {
      const totalActiveAdmins = await prisma.user.count({
        where: { role: { in: ['ADMIN', 'SUPER_ADMIN'] }, status: 'ACTIVE' }
      });
      const affectedActiveAdmins = targets.filter(
        (t) => (t.role === 'ADMIN' || t.role === 'SUPER_ADMIN') && t.status === 'ACTIVE'
      ).length;
      if (totalActiveAdmins - affectedActiveAdmins < 1) {
        return NextResponse.json(
          { error: 'Operation blocked: at least one active Platform Administrator must remain.' },
          { status: 400 }
        );
      }
    }

    const idsToProcess = targets.map((t) => t.id);

    if (action === 'ACTIVATE') {
      await prisma.user.updateMany({
        where: { id: { in: idsToProcess } },
        data: { status: 'ACTIVE', suspendedAt: null, suspendedReason: null }
      });
    } else if (action === 'SUSPEND') {
      await prisma.$transaction([
        prisma.user.updateMany({
          where: { id: { in: idsToProcess } },
          data: {
            status: 'SUSPENDED',
            suspendedAt: new Date(),
            suspendedReason: reason || 'Bulk administrative suspension'
          }
        }),
        prisma.session.deleteMany({ where: { userId: { in: idsToProcess } } })
      ]);
    } else if (action === 'CHANGE_ROLE' && targetRole) {
      const roleRecord = await prisma.role.findUnique({ where: { name: targetRole } });
      await prisma.$transaction(async (tx) => {
        await tx.user.updateMany({
          where: { id: { in: idsToProcess } },
          data: { role: targetRole }
        });
        if (roleRecord) {
          for (const uid of idsToProcess) {
            await tx.userRole.upsert({
              where: { userId_roleId: { userId: uid, roleId: roleRecord.id } },
              update: {},
              create: { userId: uid, roleId: roleRecord.id }
            });
          }
        }
      });
    } else if (action === 'DELETE') {
      await prisma.$transaction([
        prisma.session.deleteMany({ where: { userId: { in: idsToProcess } } }),
        prisma.user.deleteMany({ where: { id: { in: idsToProcess } } })
      ]);
    }

    await logAdminAction(
      auth.user.id,
      `USER_BULK_${action}: ${idsToProcess.length} account(s)${targetRole ? ` -> ${targetRole}` : ''}`
    );

    return NextResponse.json({
      success: true,
      affectedCount: idsToProcess.length,
      message: `Bulk ${action.toLowerCase()} completed for ${idsToProcess.length} user(s).`
    });
  } catch (err: any) {
    console.error('Admin Bulk Users Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
