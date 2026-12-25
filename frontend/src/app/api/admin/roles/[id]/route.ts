import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminPermission, logAdminAction } from '@/lib/auth';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminPermission(request, 'view:roles', ['ADMIN']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { id } = await params;
    const role = await prisma.role.findUnique({
      where: { id },
      include: {
        permissions: { include: { permission: true } }
      }
    });

    if (!role) {
      return NextResponse.json({ error: 'Role not found.' }, { status: 404 });
    }

    const roleMatches = role.name === 'ADMIN' ? ['ADMIN', 'SUPER_ADMIN'] : [role.name];
    const assignedUsers = await prisma.user.findMany({
      where: { role: { in: roleMatches } },
      select: {
        id: true,
        email: true,
        phone: true,
        role: true,
        status: true,
        lastLoginAt: true,
        createdAt: true,
        profile: { select: { fullName: true } }
      },
      orderBy: { createdAt: 'desc' },
      take: 100
    });

    return NextResponse.json({
      success: true,
      role: {
        id: role.id,
        name: role.name,
        description: role.description || '',
        isSystem: role.isSystem,
        isActive: role.isActive,
        permissionKeys: role.permissions.map((rp) => rp.permission.key),
        createdAt: role.createdAt
      },
      users: assignedUsers.map((u) => ({
        id: u.id,
        name: u.profile?.fullName || u.email.split('@')[0],
        email: u.email,
        phone: u.phone || 'N/A',
        role: u.role === 'SUPER_ADMIN' ? 'ADMIN' : u.role,
        status: u.status,
        lastLoginAt: u.lastLoginAt,
        createdAt: u.createdAt
      }))
    });
  } catch (err: any) {
    console.error('Admin Role GET Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminPermission(request, 'manage:roles', ['ADMIN']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { id } = await params;
    const body = await request.json();
    const { name, description, isActive, permissionKeys } = body;

    const existing = await prisma.role.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Role not found.' }, { status: 404 });
    }

    if (existing.name === 'SUPER_ADMIN') {
      return NextResponse.json(
        { error: 'Legacy SUPER_ADMIN role is deprecated and cannot be modified.' },
        { status: 400 }
      );
    }

    if (existing.name === 'ADMIN') {
      if (isActive === false) {
        return NextResponse.json(
          { error: 'The unified ADMIN role cannot be deactivated.' },
          { status: 400 }
        );
      }
      if (Array.isArray(permissionKeys)) {
        return NextResponse.json(
          { error: 'The unified ADMIN role retains full governance permissions and cannot be restricted.' },
          { status: 400 }
        );
      }
    }

    let nextName = existing.name;
    if (name !== undefined && String(name).trim() !== existing.name) {
      if (existing.isSystem) {
        return NextResponse.json(
          { error: 'Built-in system role keys cannot be renamed; you may edit the description or permissions.' },
          { status: 400 }
        );
      }
      const normalizedName = String(name).trim().toUpperCase().replace(/[^A-Z0-9_]+/g, '_');
      if (normalizedName.length < 2 || normalizedName === 'SUPER_ADMIN' || normalizedName === 'SUPERADMIN') {
        return NextResponse.json({ error: 'Invalid role name.' }, { status: 400 });
      }
      const conflict = await prisma.role.findUnique({ where: { name: normalizedName } });
      if (conflict && conflict.id !== id) {
        return NextResponse.json({ error: `Role '${normalizedName}' already exists.` }, { status: 409 });
      }
      nextName = normalizedName;
    }

    await prisma.$transaction(async (tx) => {
      const updatePayload: any = {};
      if (nextName !== existing.name) updatePayload.name = nextName;
      if (description !== undefined) updatePayload.description = String(description).trim();
      if (isActive !== undefined && existing.name !== 'ADMIN') {
        updatePayload.isActive = Boolean(isActive);
      }

      if (Object.keys(updatePayload).length > 0) {
        await tx.role.update({ where: { id }, data: updatePayload });
      }

      // If custom role was renamed, keep User.role synchronized
      if (nextName !== existing.name) {
        await tx.user.updateMany({
          where: { role: existing.name },
          data: { role: nextName }
        });
      }

      if (Array.isArray(permissionKeys) && existing.name !== 'ADMIN') {
        await tx.rolePermission.deleteMany({ where: { roleId: id } });
        if (permissionKeys.length > 0) {
          const perms = await tx.permission.findMany({
            where: { key: { in: permissionKeys } }
          });
          if (perms.length > 0) {
            await tx.rolePermission.createMany({
              data: perms.map((p) => ({ roleId: id, permissionId: p.id })),
              skipDuplicates: true
            });
          }
        }
      }
    });

    await logAdminAction(
      auth.user?.id || null,
      `RBAC_ROLE_UPDATED: ${nextName} (active=${isActive ?? existing.isActive}, perms=${
        Array.isArray(permissionKeys) ? permissionKeys.length : 'unchanged'
      })`
    );

    return NextResponse.json({
      success: true,
      message: `Role '${nextName}' updated successfully.`
    });
  } catch (err: any) {
    console.error('Admin Role PUT Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminPermission(request, 'manage:roles', ['ADMIN']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { id } = await params;
    const existing = await prisma.role.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Role not found.' }, { status: 404 });
    }

    if (existing.isSystem) {
      return NextResponse.json({ error: 'Built-in system roles cannot be deleted.' }, { status: 403 });
    }

    const assignedCount = await prisma.user.count({ where: { role: existing.name } });
    if (assignedCount > 0) {
      return NextResponse.json(
        {
          error: `Cannot delete role '${existing.name}' while ${assignedCount} user(s) are assigned to it. Reassign those users first.`
        },
        { status: 400 }
      );
    }

    await prisma.role.delete({ where: { id } });
    await logAdminAction(auth.user?.id || null, `RBAC_ROLE_DELETED: ${existing.name}`);

    return NextResponse.json({
      success: true,
      message: `Custom role '${existing.name}' deleted.`
    });
  } catch (err: any) {
    console.error('Admin Role DELETE Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
