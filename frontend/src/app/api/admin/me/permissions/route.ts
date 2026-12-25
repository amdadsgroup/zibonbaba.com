import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminRole } from '@/lib/auth';
import { ROLE_DEFAULT_PERMISSIONS, normalizeRole } from '@/lib/constants/roles';

export async function GET(request: Request) {
  try {
    const auth = await requireAdminRole(request);
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: auth.status || 401 });
    }

    const normalizedRole = normalizeRole(auth.user.role);

    const [roleRecord, allPermissions, userRoles] = await Promise.all([
      prisma.role.findUnique({
        where: { name: normalizedRole },
        include: { permissions: { include: { permission: true } } }
      }),
      prisma.permission.findMany({ select: { key: true } }),
      prisma.userRole.findMany({
        where: { userId: auth.user.id },
        include: {
          role: {
            include: { permissions: { include: { permission: true } } }
          }
        }
      })
    ]);

    const permSet = new Set<string>();

    if (normalizedRole === 'ADMIN') {
      allPermissions.forEach((p) => permSet.add(p.key));
    } else {
      if (roleRecord?.isActive !== false && roleRecord?.permissions.length) {
        roleRecord.permissions.forEach((rp) => permSet.add(rp.permission.key));
      } else {
        (ROLE_DEFAULT_PERMISSIONS[normalizedRole] || []).forEach((k) => permSet.add(k));
      }

      userRoles.forEach((ur) => {
        if (ur.role?.isActive !== false) {
          ur.role.permissions.forEach((rp) => permSet.add(rp.permission.key));
        }
      });
    }

    return NextResponse.json({
      success: true,
      user: {
        id: auth.user.id,
        email: auth.user.email,
        role: normalizedRole
      },
      permissions: Array.from(permSet)
    });
  } catch (err: any) {
    console.error('Admin Me Permissions Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
