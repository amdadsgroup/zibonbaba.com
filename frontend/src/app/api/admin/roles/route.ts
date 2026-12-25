import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminPermission, logAdminAction } from '@/lib/auth';
import { ROLE_DEFAULT_PERMISSIONS } from '@/lib/constants/roles';

export async function GET(request: Request) {
  try {
    const auth = await requireAdminPermission(request, 'view:roles', ['ADMIN']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const [roles, permissions, userCountsByRole, roleAuditLogs] = await Promise.all([
      prisma.role.findMany({
        where: { name: { not: 'SUPER_ADMIN' } },
        include: {
          permissions: { include: { permission: true } },
          _count: { select: { userRoles: true } }
        },
        orderBy: [{ isSystem: 'desc' }, { name: 'asc' }]
      }),
      prisma.permission.findMany({
        orderBy: [{ group: 'asc' }, { label: 'asc' }]
      }),
      prisma.user.groupBy({
        by: ['role'],
        _count: { id: true }
      }),
      prisma.auditLog.findMany({
        where: {
          OR: [
            { action: { startsWith: 'RBAC_' } },
            { action: { startsWith: 'ROLE_' } },
            { action: { startsWith: 'USER_UPDATED' } },
            { action: { startsWith: 'USER_BULK_' } }
          ]
        },
        take: 30,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: { email: true, role: true, profile: { select: { fullName: true } } }
          }
        }
      })
    ]);

    const roleUserCountMap: Record<string, number> = {};
    for (const row of userCountsByRole) {
      const normalized = row.role.toUpperCase() === 'SUPER_ADMIN' ? 'ADMIN' : row.role.toUpperCase();
      roleUserCountMap[normalized] = (roleUserCountMap[normalized] || 0) + row._count.id;
    }

    const formattedRoles = roles.map((r) => {
      const dbKeys = r.permissions.map((rp) => rp.permission.key);
      const effectiveKeys =
        dbKeys.length > 0
          ? dbKeys
          : r.name === 'ADMIN'
          ? permissions.map((p) => p.key)
          : ROLE_DEFAULT_PERMISSIONS[r.name] || [];

      return {
        id: r.id,
        name: r.name,
        description: r.description || '',
        isSystem: r.isSystem,
        isActive: r.isActive,
        userCount: roleUserCountMap[r.name.toUpperCase()] || 0,
        permissionKeys: effectiveKeys,
        persistedCount: dbKeys.length,
        createdAt: r.createdAt
      };
    });

    const roleHistory = roleAuditLogs.map((l) => ({
      id: l.id,
      action: l.action,
      actorEmail: l.user?.email || 'system@zibonbaba.com',
      actorName: l.user?.profile?.fullName || l.user?.email || 'System',
      ipAddress: l.ipAddress || '127.0.0.1',
      createdAt: l.createdAt.toISOString()
    }));

    return NextResponse.json({
      success: true,
      roles: formattedRoles,
      permissions,
      roleHistory
    });
  } catch (err: any) {
    console.error('Admin Roles GET Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdminPermission(request, 'manage:roles', ['ADMIN']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const rawName = String(body.name || '').trim();
    const description = String(body.description || '').trim();
    const permissionKeys: string[] = Array.isArray(body.permissionKeys) ? body.permissionKeys : [];
    const isActive = body.isActive !== undefined ? Boolean(body.isActive) : true;

    if (!rawName || rawName.length < 2) {
      return NextResponse.json({ error: 'Role name must be at least 2 characters.' }, { status: 400 });
    }

    const normalizedName = rawName.toUpperCase().replace(/[^A-Z0-9_]+/g, '_');
    if (normalizedName === 'SUPER_ADMIN' || normalizedName === 'SUPERADMIN') {
      return NextResponse.json(
        { error: 'SUPER_ADMIN role has been retired. Use the unified ADMIN role and granular RBAC permissions.' },
        { status: 400 }
      );
    }

    const existing = await prisma.role.findUnique({ where: { name: normalizedName } });
    if (existing) {
      return NextResponse.json({ error: `Role '${normalizedName}' already exists.` }, { status: 409 });
    }

    const created = await prisma.role.create({
      data: {
        name: normalizedName,
        description: description || 'Custom platform role',
        isSystem: false,
        isActive
      }
    });

    if (permissionKeys.length > 0) {
      const perms = await prisma.permission.findMany({
        where: { key: { in: permissionKeys } }
      });
      if (perms.length > 0) {
        await prisma.rolePermission.createMany({
          data: perms.map((p) => ({ roleId: created.id, permissionId: p.id })),
          skipDuplicates: true
        });
      }
    }

    await logAdminAction(
      auth.user?.id || null,
      `RBAC_ROLE_CREATED: ${created.name} (active=${created.isActive}, permissions=${permissionKeys.length})`
    );

    return NextResponse.json(
      {
        success: true,
        role: {
          id: created.id,
          name: created.name,
          description: created.description,
          isSystem: created.isSystem,
          isActive: created.isActive,
          userCount: 0,
          permissionKeys
        }
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error('Admin Roles POST Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
