import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminRole, logAdminAction } from '@/lib/auth';
import bcrypt from 'bcryptjs';

export async function GET(request: Request) {
  try {
    const auth = await requireAdminRole(request);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search');
    const isApprovedParam = searchParams.get('isApproved');

    let whereClause: any = {};

    if (isApprovedParam !== null && isApprovedParam !== undefined && isApprovedParam !== 'ALL') {
      whereClause.isApproved = isApprovedParam === 'true';
    }

    if (search) {
      whereClause.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { owner: { email: { contains: search, mode: 'insensitive' } } },
        { owner: { profile: { fullName: { contains: search, mode: 'insensitive' } } } }
      ];
    }

    const [stores, orderSums] = await Promise.all([
      prisma.store.findMany({
        where: whereClause,
        include: {
          owner: {
            select: {
              id: true,
              email: true,
              phone: true,
              status: true,
              walletBalance: true,
              profile: { select: { fullName: true } }
            }
          },
          businessProfile: true,
          _count: {
            select: {
              products: true,
              orders: true,
              documents: true
            }
          }
        },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.order.groupBy({
        by: ['storeId'],
        _sum: { total: true }
      })
    ]);

    const revenueByStore = new Map<string, number>();
    for (const row of orderSums) {
      revenueByStore.set(row.storeId, Number(row._sum.total || 0));
    }

    const formattedSellers = stores.map((s) => {
      const grossSales = revenueByStore.get(s.id) || 0;
      const bp = s.businessProfile;
      const locationParts = [bp?.area, bp?.upazila, bp?.district, bp?.division].filter(Boolean);
      return {
        id: s.id,
        name: s.name,
        businessName: bp?.businessName || s.name,
        description: bp?.businessDescription || s.description || '',
        logo: bp?.logoUrl || s.logo || '',
        banner: bp?.bannerUrl || s.banner || '',
        commissionRate: s.commissionRate,
        isApproved: s.isApproved,
        verificationStatus: bp?.verificationStatus || (s.isApproved ? 'APPROVED' : 'PENDING_REVIEW'),
        completionPercent: bp?.completionPercent ?? (s.isApproved ? 100 : 25),
        location: locationParts.length > 0 ? locationParts.join(', ') : bp?.fullAddress || 'Not specified',
        documentsCount: s._count.documents,
        createdAt: s.createdAt,
        ownerId: s.ownerId,
        owner: {
          id: s.owner.id,
          email: bp?.email || s.owner.email,
          phone: bp?.primaryPhone || s.owner.phone || 'N/A',
          name: bp?.fullName || s.owner.profile?.fullName || s.owner.email.split('@')[0],
          status: s.owner.status,
          walletBalance: s.owner.walletBalance
        },
        productsCount: s._count.products,
        ordersCount: s._count.orders,
        grossSales
      };
    });

    return NextResponse.json({
      success: true,
      total: formattedSellers.length,
      sellers: formattedSellers
    });
  } catch (err: any) {
    console.error('Admin Get Sellers API Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdminRole(request, ['ADMIN']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const { storeName, description, commissionRate, ownerEmail, ownerName, ownerPhone, password } = body;

    if (!storeName || !ownerEmail) {
      return NextResponse.json({ error: 'Store name and owner email are required.' }, { status: 400 });
    }

    const cleanEmail = ownerEmail.trim().toLowerCase();

    // Find or create owner user
    let owner = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (!owner) {
      const passwordHash = await bcrypt.hash(password || 'Vendor123!', 10);
      owner = await prisma.user.create({
        data: {
          email: cleanEmail,
          passwordHash,
          role: 'VENDOR_ADMIN',
          status: 'ACTIVE',
          phone: ownerPhone || null,
          profile: {
            create: {
              fullName: ownerName || storeName + ' Owner'
            }
          }
        }
      });
    } else {
      // Ensure owner has VENDOR_ADMIN role
      if (owner.role !== 'VENDOR_ADMIN' && owner.role !== 'ADMIN') {
        owner = await prisma.user.update({
          where: { id: owner.id },
          data: { role: 'VENDOR_ADMIN' }
        });
      }
    }

    // Check if store name exists
    const existingStore = await prisma.store.findUnique({ where: { name: storeName.trim() } });
    if (existingStore) {
      return NextResponse.json({ error: 'A store with this name already exists.' }, { status: 409 });
    }

    const rate = commissionRate !== undefined ? parseFloat(commissionRate) : 8.5;

    const newStore = await prisma.store.create({
      data: {
        name: storeName.trim(),
        description: description ? description.trim() : 'Authorized marketplace vendor',
        commissionRate: isNaN(rate) ? 8.5 : rate,
        ownerId: owner.id,
        isApproved: true
      },
      include: {
        owner: { include: { profile: true } }
      }
    });

    await logAdminAction(auth.user?.id || null, `Created verified vendor store: ${newStore.name} for owner ${cleanEmail}`);

    return NextResponse.json({
      success: true,
      message: `Store ${newStore.name} created successfully.`,
      seller: {
        id: newStore.id,
        name: newStore.name,
        description: newStore.description,
        commissionRate: newStore.commissionRate,
        isApproved: newStore.isApproved,
        owner: {
          id: newStore.owner.id,
          email: newStore.owner.email,
          name: newStore.owner.profile?.fullName,
          phone: newStore.owner.phone
        }
      }
    }, { status: 201 });
  } catch (err: any) {
    console.error('Admin Create Seller API Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
