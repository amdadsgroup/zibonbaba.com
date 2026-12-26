import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminRole, requireAdminPermission, logAdminAction } from '@/lib/auth';
import { getOrSetCache, invalidateCachePrefix, privateNoStoreHeaders } from '@/lib/cache';
import bcrypt from 'bcryptjs';

export async function GET(request: Request) {
  const startedAt = Date.now();
  try {
    const auth = await requireAdminRole(request);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const role = searchParams.get('role');
    const status = searchParams.get('status');
    const search = searchParams.get('search');
    const dateFrom = searchParams.get('dateFrom');
    const dateTo = searchParams.get('dateTo');
    const limit = Math.min(200, Math.max(1, parseInt(searchParams.get('limit') || '50', 10)));
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const offset = searchParams.has('offset')
      ? Math.max(0, parseInt(searchParams.get('offset') || '0', 10))
      : (page - 1) * limit;

    const cacheKey = `admin:users:${role || 'ALL'}:${status || 'ALL'}:${(search || '').trim().toLowerCase()}:${dateFrom || ''}:${dateTo || ''}:${page}:${limit}:${offset}`;

    const { data: payload, hit } = await getOrSetCache(cacheKey, 15_000, async () => {
      const whereClause: any = {};

      if (role && role !== 'ALL') {
        const upperRole = role.toUpperCase();
        whereClause.role = upperRole === 'ADMIN' ? { in: ['ADMIN', 'SUPER_ADMIN'] } : upperRole;
      }

      if (status && status !== 'ALL') {
        const upperStatus = status.toUpperCase();
        whereClause.status = upperStatus === 'DISABLED' ? { in: ['SUSPENDED', 'BLOCKED', 'DEACTIVATED'] } : upperStatus;
      }

      if (dateFrom || dateTo) {
        whereClause.createdAt = {};
        if (dateFrom) {
          const dFrom = new Date(dateFrom);
          if (!Number.isNaN(dFrom.getTime())) whereClause.createdAt.gte = dFrom;
        }
        if (dateTo) {
          const dTo = new Date(dateTo);
          if (!Number.isNaN(dTo.getTime())) {
            dTo.setHours(23, 59, 59, 999);
            whereClause.createdAt.lte = dTo;
          }
        }
      }

      if (search) {
        whereClause.OR = [
          { email: { contains: search, mode: 'insensitive' } },
          { phone: { contains: search } },
          { profile: { fullName: { contains: search, mode: 'insensitive' } } },
          { stores: { some: { name: { contains: search, mode: 'insensitive' } } } }
        ];
      }

      const [total, users, roleGroups] = await Promise.all([
        prisma.user.count({ where: whereClause }),
        prisma.user.findMany({
          where: whereClause,
          select: {
            id: true,
            email: true,
            phone: true,
            role: true,
            status: true,
            walletBalance: true,
            loyaltyPoints: true,
            twoFactorEnabled: true,
            lastLoginAt: true,
            suspendedReason: true,
            createdAt: true,
            profile: { select: { fullName: true } },
            stores: { select: { id: true, name: true, isApproved: true, commissionRate: true } },
            resellerProfile: { select: { status: true, businessName: true, commissionRate: true } },
            deliveryProfile: { select: { status: true, vehicleType: true, preferredZone: true, isOnline: true } },
            _count: { select: { orders: true, addresses: true, supportTickets: true } }
          },
          orderBy: { createdAt: 'desc' },
          take: limit,
          skip: offset
        }),
        prisma.user.groupBy({
          by: ['role'],
          _count: { id: true }
        })
      ]);

      const roleCounts: Record<string, number> = {};
      for (const rg of roleGroups) {
        const key = rg.role.toUpperCase() === 'SUPER_ADMIN' ? 'ADMIN' : rg.role.toUpperCase();
        roleCounts[key] = (roleCounts[key] || 0) + rg._count.id;
      }

      const formattedUsers = users.map((u) => ({
        id: u.id,
        email: u.email,
        phone: u.phone || 'N/A',
        name: u.profile?.fullName || u.email.split('@')[0],
        role: u.role === 'SUPER_ADMIN' ? 'ADMIN' : u.role,
        status: u.status,
        ordersCount: u._count.orders,
        addressesCount: u._count.addresses,
        ticketsCount: u._count.supportTickets,
        stores: u.stores,
        resellerProfile: u.resellerProfile,
        deliveryProfile: u.deliveryProfile,
        walletBalance: u.walletBalance,
        loyaltyPoints: u.loyaltyPoints,
        twoFactorEnabled: u.twoFactorEnabled,
        lastLoginAt: u.lastLoginAt,
        suspendedReason: u.suspendedReason,
        createdAt: u.createdAt
      }));

      return {
        success: true,
        total,
        page,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        limit,
        offset,
        roleCounts,
        users: formattedUsers
      };
    });

    return NextResponse.json(payload, {
      headers: privateNoStoreHeaders(Date.now() - startedAt, hit)
    });
  } catch (err: any) {
    console.error('Admin Get Users Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdminPermission(request, 'create:users', ['ADMIN']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const { email, password, fullName, name, phone, role, status } = body;
    const resolvedName = (fullName || name || '').trim();

    if (!email || !password || !resolvedName) {
      return NextResponse.json(
        { error: 'Email, password and full name are required.' },
        { status: 400 }
      );
    }

    if (String(password).length < 8) {
      return NextResponse.json(
        { error: 'Password must be at least 8 characters long.' },
        { status: 400 }
      );
    }

    const cleanEmail = email.trim().toLowerCase();
    const requestedRole = String(role || 'CUSTOMER').trim().toUpperCase();

    if (requestedRole === 'SUPER_ADMIN' || requestedRole === 'SUPERADMIN') {
      return NextResponse.json(
        { error: 'SUPER_ADMIN role has been retired. Assign ADMIN or an appropriate scoped role instead.' },
        { status: 400 }
      );
    }

    // Privilege escalation prevention: only unified ADMIN can create ADMIN accounts
    if (requestedRole === 'ADMIN' && auth.user?.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Only Platform Administrators (ADMIN) can create ADMIN accounts.' },
        { status: 403 }
      );
    }

    const existing = await prisma.user.findUnique({
      where: { email: cleanEmail }
    });

    if (existing) {
      return NextResponse.json(
        { error: 'A user account with this email already exists.' },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const assignedStatus = (status || 'ACTIVE').toUpperCase();

    const newUser = await prisma.user.create({
      data: {
        email: cleanEmail,
        passwordHash,
        role: requestedRole,
        status: assignedStatus,
        phone: phone || null,
        createdById: auth.user?.id || null,
        profile: {
          create: {
            fullName: resolvedName
          }
        }
      },
      include: {
        profile: true
      }
    });

    // Bind Role record in UserRole if present
    const roleRecord = await prisma.role.findUnique({ where: { name: requestedRole } });
    if (roleRecord) {
      await prisma.userRole
        .upsert({
          where: { userId_roleId: { userId: newUser.id, roleId: roleRecord.id } },
          update: {},
          create: { userId: newUser.id, roleId: roleRecord.id }
        })
        .catch(() => {});
    }

    invalidateCachePrefix('admin:users:');
    invalidateCachePrefix('admin:platform-stats:');

    await logAdminAction(
      auth.user?.id || null,
      `USER_CREATED: ${cleanEmail} with role [${requestedRole}]`
    );

    return NextResponse.json(
      {
        success: true,
        message: `User ${cleanEmail} created successfully.`,
        user: {
          id: newUser.id,
          email: newUser.email,
          name: newUser.profile?.fullName,
          phone: newUser.phone || 'N/A',
          role: newUser.role,
          status: newUser.status,
          createdAt: newUser.createdAt
        }
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error('Admin Create User Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
