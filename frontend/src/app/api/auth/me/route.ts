import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser, getEffectivePermissions } from '@/lib/auth';
import { normalizeRole } from '@/lib/constants/roles';

export async function GET(request: Request) {
  try {
    const authUser = await getAuthUser(request);
    if (!authUser) {
      return NextResponse.json({ user: null, authenticated: false }, { status: 401 });
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: authUser.id },
      include: {
        profile: true,
        stores: {
          select: {
            id: true,
            name: true,
            description: true,
            isApproved: true,
            commissionRate: true,
            logo: true,
            banner: true,
            createdAt: true
          }
        }
      }
    });

    if (!dbUser) {
      return NextResponse.json({ user: null, authenticated: false }, { status: 401 });
    }

    const primaryStore = dbUser.stores && dbUser.stores.length > 0 ? dbUser.stores[0] : null;

    const effectiveRole = normalizeRole(dbUser.role);
    const permissions = await getEffectivePermissions(dbUser.id, effectiveRole);

    return NextResponse.json({
      authenticated: true,
      user: {
        id: dbUser.id,
        email: dbUser.email,
        phone: dbUser.phone,
        role: effectiveRole,
        status: dbUser.status,
        fullName: dbUser.profile?.fullName || dbUser.email,
        avatar: dbUser.avatar,
        loyaltyPoints: dbUser.loyaltyPoints,
        walletBalance: dbUser.walletBalance,
        referralCode: dbUser.referralCode,
        permissions
      },
      store: primaryStore
    });
  } catch (err: any) {
    console.error('Auth /me API Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
