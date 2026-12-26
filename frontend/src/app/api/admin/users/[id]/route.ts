import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { invalidateAuthUserCache, requireAdminRole, requireAdminPermission, logAdminAction } from '@/lib/auth';
import { invalidateCachePrefix } from '@/lib/cache';
import bcrypt from 'bcryptjs';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminRole(request);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { id } = await params;

    const [user, auditLogs, tickets, referralAttributions] = await Promise.all([
      prisma.user.findUnique({
        where: { id },
        include: {
          profile: true,
          stores: {
            include: { _count: { select: { products: true, orders: true } } }
          },
          orders: {
            take: 15,
            orderBy: { createdAt: 'desc' },
            include: { items: true, store: { select: { name: true } } }
          },
          walletTransactions: {
            take: 15,
            orderBy: { createdAt: 'desc' }
          },
          sessions: {
            take: 10,
            orderBy: { createdAt: 'desc' },
            select: { id: true, ipAddress: true, userAgent: true, expiresAt: true, createdAt: true }
          },
          loginHistory: {
            take: 15,
            orderBy: { createdAt: 'desc' }
          },
          userRoles: {
            include: { role: { include: { permissions: { include: { permission: true } } } } }
          },
          resellerProfile: true,
          deliveryProfile: true,
          addresses: true
        }
      }),
      prisma.auditLog.findMany({
        where: { userId: id },
        orderBy: { createdAt: 'desc' },
        take: 20
      }),
      prisma.supportTicket.findMany({
        where: { creatorId: id },
        orderBy: { createdAt: 'desc' },
        take: 10
      }),
      prisma.referralAttribution.findMany({
        where: { referrerUserId: id },
        orderBy: { createdAt: 'desc' },
        take: 15
      })
    ]);

    if (!user) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        phone: user.phone,
        role: user.role === 'SUPER_ADMIN' ? 'ADMIN' : user.role,
        status: user.status,
        name: user.profile?.fullName || user.email.split('@')[0],
        bio: user.profile?.bio || null,
        referralCode: user.referralCode || null,
        emailVerifiedAt: user.emailVerifiedAt,
        lastLoginAt: user.lastLoginAt,
        suspendedAt: user.suspendedAt,
        suspendedReason: user.suspendedReason,
        walletBalance: user.walletBalance,
        loyaltyPoints: user.loyaltyPoints,
        stores: user.stores,
        orders: user.orders,
        walletTransactions: user.walletTransactions,
        sessions: user.sessions,
        loginHistory: user.loginHistory,
        userRoles: user.userRoles.map((ur) => ({
          roleId: ur.roleId,
          roleName: ur.role.name,
          permissions: ur.role.permissions.map((p) => p.permission.key)
        })),
        resellerProfile: user.resellerProfile,
        deliveryProfile: user.deliveryProfile,
        addresses: user.addresses,
        tickets,
        referrals: referralAttributions,
        auditLogs,
        createdAt: user.createdAt
      }
    });
  } catch (err: any) {
    console.error('Admin Get User Details Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminPermission(request, 'edit:users', ['ADMIN']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { id } = await params;
    const body = await request.json();
    const {
      role,
      status,
      fullName,
      phone,
      password,
      suspendedReason,
      walletBalance,
      loyaltyPoints
    } = body;

    const existingUser = await prisma.user.findUnique({
      where: { id },
      include: { profile: true }
    });

    if (!existingUser) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    const existingNormalizedRole =
      existingUser.role === 'SUPER_ADMIN' ? 'ADMIN' : existingUser.role.toUpperCase();

    // Reject retired role assignment
    const requestedRole = role ? String(role).trim().toUpperCase() : undefined;
    if (requestedRole === 'SUPER_ADMIN' || requestedRole === 'SUPERADMIN') {
      return NextResponse.json(
        { error: 'SUPER_ADMIN role has been retired. Assign ADMIN or an appropriate scoped role.' },
        { status: 400 }
      );
    }

    // Privilege escalation guard: only ADMIN can modify ADMIN accounts or promote to ADMIN
    if (
      (existingNormalizedRole === 'ADMIN' || requestedRole === 'ADMIN') &&
      auth.user?.role !== 'ADMIN'
    ) {
      return NextResponse.json(
        { error: 'Only Platform Administrators (ADMIN) can modify or assign ADMIN accounts.' },
        { status: 403 }
      );
    }

    // Prevent locking out the last active Platform Administrator
    const isDemotingAdmin =
      existingNormalizedRole === 'ADMIN' && requestedRole && requestedRole !== 'ADMIN';
    const isDisablingAdmin =
      existingNormalizedRole === 'ADMIN' &&
      status &&
      ['SUSPENDED', 'BLOCKED', 'DISABLED', 'DEACTIVATED'].includes(status.toUpperCase());

    if (isDemotingAdmin || isDisablingAdmin) {
      if (existingUser.id === auth.user?.id) {
        return NextResponse.json(
          { error: 'You cannot demote or suspend your own active administrator account.' },
          { status: 400 }
        );
      }
      const activeAdminCount = await prisma.user.count({
        where: {
          role: { in: ['ADMIN', 'SUPER_ADMIN'] },
          status: 'ACTIVE'
        }
      });
      if (activeAdminCount <= 1) {
        return NextResponse.json(
          { error: 'Cannot suspend or demote the last remaining active Platform Administrator.' },
          { status: 400 }
        );
      }
    }

    const updateData: any = {};
    if (requestedRole) updateData.role = requestedRole;
    if (status) {
      const normalizedStatus = status.toUpperCase() === 'DISABLED' ? 'SUSPENDED' : status.toUpperCase();
      updateData.status = normalizedStatus;
      if (normalizedStatus === 'SUSPENDED' || normalizedStatus === 'BLOCKED') {
        updateData.suspendedAt = new Date();
        updateData.suspendedReason = suspendedReason || 'Administrative suspension';
      } else {
        updateData.suspendedAt = null;
        updateData.suspendedReason = null;
      }
    }
    if (phone !== undefined) updateData.phone = phone;
    if (walletBalance !== undefined && !isNaN(parseFloat(walletBalance))) {
      updateData.walletBalance = parseFloat(walletBalance);
    }
    if (loyaltyPoints !== undefined && !isNaN(parseInt(loyaltyPoints, 10))) {
      updateData.loyaltyPoints = parseInt(loyaltyPoints, 10);
    }
    if (password) {
      if (String(password).length < 8) {
        return NextResponse.json(
          { error: 'Password must be at least 8 characters long.' },
          { status: 400 }
        );
      }
      updateData.passwordHash = await bcrypt.hash(password, 10);
    }

    const updatedUser = await prisma.user.update({
      where: { id },
      data: {
        ...updateData,
        profile: fullName
          ? {
              upsert: {
                create: { fullName },
                update: { fullName }
              }
            }
          : undefined
      },
      include: { profile: true }
    });

    // If suspended/blocked, revoke active sessions immediately
    if (updatedUser.status === 'SUSPENDED' || updatedUser.status === 'BLOCKED') {
      await prisma.session.deleteMany({ where: { userId: id } }).catch(() => {});
    }

    invalidateAuthUserCache(id);
    invalidateCachePrefix('admin:users:');
    invalidateCachePrefix('admin:platform-stats:');

    await logAdminAction(
      auth.user?.id || null,
      `USER_UPDATED: ${existingUser.email} status=[${updatedUser.status}], role=[${updatedUser.role}]`
    );

    // Broadcast Real-Time User Status Update
    try {
      const { realtimeEngine } = await import('@/lib/services/realtimeEngine');
      const { PlatformEventType } = await import('@/lib/constants/events');
      await realtimeEngine.broadcast({
        eventId: `evt_user_${Date.now()}`,
        eventType: PlatformEventType.USER_STATUS_UPDATED,
        aggregateType: 'USER',
        aggregateId: updatedUser.id,
        timestamp: new Date().toISOString(),
        channels: [`user:${updatedUser.id}`, 'role:ADMIN'],
        data: {
          userId: updatedUser.id,
          email: updatedUser.email,
          role: updatedUser.role,
          status: updatedUser.status,
          isSuspended: updatedUser.status === 'SUSPENDED' || updatedUser.status === 'BLOCKED'
        }
      });
    } catch (_) {}

    return NextResponse.json({
      success: true,
      message: `User ${updatedUser.email} updated successfully.`,
      user: {
        id: updatedUser.id,
        email: updatedUser.email,
        name: updatedUser.profile?.fullName,
        role: updatedUser.role,
        status: updatedUser.status,
        phone: updatedUser.phone
      }
    });
  } catch (err: any) {
    console.error('Admin Update User Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminPermission(request, 'delete:users', ['ADMIN']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { id } = await params;

    if (id === auth.user?.id) {
      return NextResponse.json(
        { error: 'You cannot delete your own currently authenticated administrator account.' },
        { status: 400 }
      );
    }

    const existingUser = await prisma.user.findUnique({ where: { id } });
    if (!existingUser) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    if (existingUser.role === 'ADMIN' || existingUser.role === 'SUPER_ADMIN') {
      const activeAdminCount = await prisma.user.count({
        where: {
          role: { in: ['ADMIN', 'SUPER_ADMIN'] },
          status: 'ACTIVE'
        }
      });
      if (activeAdminCount <= 1) {
        return NextResponse.json(
          { error: 'The last remaining active Platform Administrator account cannot be deleted.' },
          { status: 400 }
        );
      }
    }

    await prisma.user.delete({ where: { id } });

    invalidateAuthUserCache(id);
    invalidateCachePrefix('admin:users:');
    invalidateCachePrefix('admin:platform-stats:');

    await logAdminAction(auth.user?.id || null, `USER_DELETED: ${existingUser.email}`);

    // Broadcast Real-Time User Session Revocation
    try {
      const { realtimeEngine } = await import('@/lib/services/realtimeEngine');
      const { PlatformEventType } = await import('@/lib/constants/events');
      await realtimeEngine.broadcast({
        eventId: `evt_user_del_${Date.now()}`,
        eventType: PlatformEventType.SESSION_REVOKED,
        aggregateType: 'USER',
        aggregateId: id,
        timestamp: new Date().toISOString(),
        channels: [`user:${id}`, 'role:ADMIN'],
        data: {
          userId: id,
          status: 'DELETED'
        }
      });
    } catch (_) {}

    return NextResponse.json({
      success: true,
      message: `User ${existingUser.email} deleted successfully.`
    });
  } catch (err: any) {
    console.error('Admin Delete User Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
