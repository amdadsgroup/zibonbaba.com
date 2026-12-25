import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminRole, requireAdminPermission, logAdminAction } from '@/lib/auth';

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

    const store = await prisma.store.findUnique({
      where: { id },
      include: {
        owner: {
          include: {
            profile: true,
            addresses: true
          }
        },
        businessProfile: true,
        documents: {
          orderBy: { createdAt: 'desc' }
        },
        verificationHistory: {
          orderBy: { createdAt: 'desc' },
          take: 30
        },
        products: {
          take: 25,
          orderBy: { createdAt: 'desc' },
          include: {
            category: true,
            variants: {
              include: { inventory: true }
            }
          }
        },
        orders: {
          take: 25,
          orderBy: { createdAt: 'desc' },
          include: {
            items: true,
            customer: { select: { email: true, profile: { select: { fullName: true } } } }
          }
        },
        warehouses: true,
        branches: true,
        _count: {
          select: {
            products: true,
            orders: true
          }
        }
      }
    });

    if (!store) {
      return NextResponse.json({ error: 'Store not found.' }, { status: 404 });
    }

    const { ensureSellerBusinessProfile, calculateSellerProfileCompletion } = await import(
      '@/lib/services/sellerProfileService'
    );
    const businessProfile = store.businessProfile || (await ensureSellerBusinessProfile(store.id));
    const completion = calculateSellerProfileCompletion(businessProfile, store, store.documents);

    return NextResponse.json({
      success: true,
      store,
      businessProfile,
      completion
    });
  } catch (err: any) {
    console.error('Admin Get Seller Detail Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminPermission(request, 'manage:vendors', ['ADMIN']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { id } = await params;
    const body = await request.json();
    const {
      name,
      description,
      commissionRate,
      isApproved,
      ownerName,
      ownerPhone,
      ownerStatus,
      moderationAction,
      note,
      profileUpdates
    } = body;

    const existingStore = await prisma.store.findUnique({
      where: { id },
      include: { owner: true, businessProfile: true }
    });

    if (!existingStore) {
      return NextResponse.json({ error: 'Store not found.' }, { status: 404 });
    }

    const actionUpper = moderationAction ? String(moderationAction).toUpperCase() : null;
    const prevStatus =
      existingStore.businessProfile?.verificationStatus ||
      (existingStore.isApproved ? 'APPROVED' : 'PENDING_REVIEW');

    let updateData: any = {};
    if (name) updateData.name = name.trim();
    if (description !== undefined) updateData.description = description.trim();
    if (commissionRate !== undefined) updateData.commissionRate = parseFloat(commissionRate);
    if (isApproved !== undefined) updateData.isApproved = Boolean(isApproved);

    let nextVerificationStatus: string | undefined;
    let nextOwnerStatus: string | undefined = ownerStatus ? ownerStatus.toUpperCase() : undefined;

    if (actionUpper === 'APPROVE' || actionUpper === 'REACTIVATE') {
      updateData.isApproved = true;
      nextVerificationStatus = 'APPROVED';
      nextOwnerStatus = 'ACTIVE';
    } else if (actionUpper === 'REJECT') {
      updateData.isApproved = false;
      nextVerificationStatus = 'REJECTED';
    } else if (actionUpper === 'REQUEST_INFO') {
      updateData.isApproved = false;
      nextVerificationStatus = 'INFO_REQUESTED';
    } else if (actionUpper === 'SUSPEND') {
      updateData.isApproved = false;
      nextVerificationStatus = 'SUSPENDED';
      nextOwnerStatus = 'SUSPENDED';
    }

    const updatedStore = await prisma.store.update({
      where: { id },
      data: updateData,
      include: {
        owner: { include: { profile: true } },
        businessProfile: true
      }
    });

    // Update SellerBusinessProfile verification status & optional admin edits
    if (nextVerificationStatus || (profileUpdates && typeof profileUpdates === 'object')) {
      const { ensureSellerBusinessProfile } = await import('@/lib/services/sellerProfileService');
      const ensured = await ensureSellerBusinessProfile(id);
      if (ensured) {
        const bpData: Record<string, any> = {};
        if (nextVerificationStatus) {
          bpData.verificationStatus = nextVerificationStatus;
          bpData.reviewNote = note ? String(note).trim() : null;
          bpData.reviewedById = auth.user?.id || null;
          bpData.reviewedAt = new Date();
        }
        if (profileUpdates && typeof profileUpdates === 'object') {
          const allowedAdminEditFields = [
            'fullName',
            'primaryPhone',
            'alternativePhone',
            'whatsappNumber',
            'businessName',
            'businessType',
            'businessCategory',
            'businessDescription',
            'division',
            'district',
            'upazila',
            'area',
            'fullAddress',
            'storeContactPhone',
            'storeContactEmail',
            'businessHours'
          ];
          for (const key of allowedAdminEditFields) {
            if (profileUpdates[key] !== undefined) {
              bpData[key] = profileUpdates[key] ? String(profileUpdates[key]).trim() : null;
            }
          }
        }
        await prisma.sellerBusinessProfile.update({
          where: { id: ensured.id },
          data: bpData
        });
      }
    }

    // Record SellerVerificationHistory audit entry
    if (actionUpper || profileUpdates) {
      await prisma.sellerVerificationHistory.create({
        data: {
          storeId: id,
          previousStatus: prevStatus,
          newStatus: nextVerificationStatus || prevStatus,
          action: actionUpper || 'EDIT',
          note: note ? String(note).trim() : null,
          changedById: auth.user?.id || null,
          changedByName: auth.user?.fullName || auth.user?.email || 'Admin'
        }
      });
    }

    // Record isolated vendor commission rate history when rate changes
    if (
      commissionRate !== undefined &&
      Number(commissionRate) !== Number(existingStore.commissionRate)
    ) {
      await prisma.vendorCommissionHistory.create({
        data: {
          storeId: id,
          previousRate: existingStore.commissionRate,
          newRate: Number(commissionRate),
          effectiveAt: body.effectiveAt ? new Date(body.effectiveAt) : new Date(),
          reason: body.commissionReason || 'Updated by administrator',
          changedById: auth.user?.id || null
        }
      });
    }

    // Update owner details if provided
    if (existingStore.ownerId && (ownerName || ownerPhone !== undefined || nextOwnerStatus)) {
      await prisma.user.update({
        where: { id: existingStore.ownerId },
        data: {
          phone: ownerPhone !== undefined ? ownerPhone : undefined,
          status: nextOwnerStatus || undefined,
          profile: ownerName
            ? {
                upsert: {
                  create: { fullName: ownerName },
                  update: { fullName: ownerName }
                }
              }
            : undefined
        }
      });
    }

    await logAdminAction(
      auth.user?.id || null,
      `SELLER_${actionUpper || 'UPDATED'}: Store=${updatedStore.name} [Approval: ${updatedStore.isApproved}, Status: ${nextVerificationStatus || prevStatus}]`
    );

    return NextResponse.json({
      success: true,
      message: `Store ${updatedStore.name} updated successfully.`,
      store: updatedStore
    });
  } catch (err: any) {
    console.error('Admin Update Seller Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminPermission(request, 'manage:vendors', ['ADMIN']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { id } = await params;

    const existingStore = await prisma.store.findUnique({
      where: { id },
      include: { products: { include: { variants: true } } }
    });

    if (!existingStore) {
      return NextResponse.json({ error: 'Store not found.' }, { status: 404 });
    }

    // Safely delete products, variants, and inventories associated with this store
    for (const prod of existingStore.products) {
      const variantIds = prod.variants.map((v) => v.id);
      if (variantIds.length > 0) {
        await prisma.inventory.deleteMany({ where: { variantId: { in: variantIds } } });
        await prisma.orderItem.deleteMany({ where: { variantId: { in: variantIds } } });
        await prisma.productVariant.deleteMany({ where: { productId: prod.id } });
      }
      await prisma.product.delete({ where: { id: prod.id } });
    }

    await prisma.staffMember.deleteMany({ where: { sellerId: existingStore.ownerId } });
    await prisma.store.delete({ where: { id } });

    await logAdminAction(auth.user?.id || null, `Deleted vendor store ${existingStore.name}`);

    return NextResponse.json({
      success: true,
      message: `Store ${existingStore.name} and associated catalog deleted successfully.`
    });
  } catch (err: any) {
    console.error('Admin Delete Seller Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
