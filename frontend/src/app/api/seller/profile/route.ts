import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSeller } from '@/lib/auth';
import {
  calculateSellerProfileCompletion,
  ensureSellerBusinessProfile
} from '@/lib/services/sellerProfileService';

export async function GET(request: Request) {
  try {
    const { context, error, status } = await requireSeller(request);
    if (error || !context) {
      return NextResponse.json({ error }, { status });
    }

    if (!context.store) {
      return NextResponse.json({
        success: true,
        store: null,
        profile: null,
        documents: [],
        completion: calculateSellerProfileCompletion(null, null, [])
      });
    }

    // Strictly scoped to authenticated seller's own store
    const profile = await ensureSellerBusinessProfile(context.store.id);
    const [store, documents] = await Promise.all([
      prisma.store.findUnique({
        where: { id: context.store.id },
        select: {
          id: true,
          name: true,
          description: true,
          logo: true,
          banner: true,
          isApproved: true,
          commissionRate: true,
          createdAt: true
        }
      }),
      prisma.sellerDocument.findMany({
        where: { storeId: context.store.id },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          documentType: true,
          title: true,
          fileName: true,
          mimeType: true,
          fileSize: true,
          status: true,
          reviewNote: true,
          createdAt: true
        }
      })
    ]);

    const completion = calculateSellerProfileCompletion(profile, store, documents);

    return NextResponse.json({
      success: true,
      store,
      profile: profile
        ? {
            ...profile,
            businessImages: safeParseArray(profile.businessImagesJson),
            productCategories: safeParseArray(profile.productCategoriesJson)
          }
        : null,
      documents,
      completion
    });
  } catch (err: any) {
    console.error('Seller Profile GET Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const { context, error, status } = await requireSeller(request);
    if (error || !context || !context.store) {
      return NextResponse.json(
        { error: error || 'Store not found for this seller account.' },
        { status: status || 404 }
      );
    }

    const body = await request.json();
    const storeId = context.store.id;

    // Ensure profile exists for this seller's own store (server-side ownership check via requireSeller)
    const existing = await ensureSellerBusinessProfile(storeId);
    const documents = await prisma.sellerDocument.findMany({
      where: { storeId },
      select: { documentType: true, status: true }
    });

    const cleanStr = (v: unknown) =>
      v === undefined ? undefined : v === null ? null : String(v).trim() || null;

    const updateFields: Record<string, any> = {
      fullName: cleanStr(body.fullName),
      primaryPhone: cleanStr(body.primaryPhone),
      alternativePhone: cleanStr(body.alternativePhone),
      email: cleanStr(body.email),
      whatsappNumber: cleanStr(body.whatsappNumber),

      businessName: cleanStr(body.businessName),
      businessType: cleanStr(body.businessType),
      businessCategory: cleanStr(body.businessCategory),
      businessDescription: cleanStr(body.businessDescription),
      registeredBusinessName: cleanStr(body.registeredBusinessName),
      website: cleanStr(body.website),

      logoUrl: cleanStr(body.logoUrl),
      coverImageUrl: cleanStr(body.coverImageUrl),
      bannerUrl: cleanStr(body.bannerUrl),

      country: cleanStr(body.country) ?? undefined,
      division: cleanStr(body.division),
      district: cleanStr(body.district),
      upazila: cleanStr(body.upazila),
      area: cleanStr(body.area),
      fullAddress: cleanStr(body.fullAddress),
      postalCode: cleanStr(body.postalCode),
      googleMapsUrl: cleanStr(body.googleMapsUrl),

      storeContactPhone: cleanStr(body.storeContactPhone),
      storeContactEmail: cleanStr(body.storeContactEmail),
      storeAddress: cleanStr(body.storeAddress),
      businessHours: cleanStr(body.businessHours),
      storePolicies: cleanStr(body.storePolicies),

      payoutMethod: cleanStr(body.payoutMethod),
      payoutAccountName: cleanStr(body.payoutAccountName),
      payoutAccountNumber: cleanStr(body.payoutAccountNumber),
      payoutBankName: cleanStr(body.payoutBankName),
      payoutBankBranch: cleanStr(body.payoutBankBranch)
    };

    if (Array.isArray(body.businessImages)) {
      updateFields.businessImagesJson = JSON.stringify(
        body.businessImages.filter((u: unknown) => typeof u === 'string' && u.trim().length > 0)
      );
    }
    if (Array.isArray(body.productCategories)) {
      updateFields.productCategoriesJson = JSON.stringify(
        body.productCategories.filter((c: unknown) => typeof c === 'string' && c.trim().length > 0)
      );
    }

    // Remove undefined keys so partial saves never overwrite untouched fields
    for (const k of Object.keys(updateFields)) {
      if (updateFields[k] === undefined) delete updateFields[k];
    }

    const mergedPreview = { ...existing, ...updateFields };
    const completion = calculateSellerProfileCompletion(
      mergedPreview,
      {
        name: body.storeName || body.businessName || context.store.name,
        description: body.businessDescription ?? null,
        logo: updateFields.logoUrl ?? existing?.logoUrl,
        banner: updateFields.bannerUrl ?? existing?.bannerUrl
      },
      documents
    );

    // Move INCOMPLETE / INFO_REQUESTED -> PENDING_REVIEW if seller clicks submitForReview and core fields are filled
    let nextVerificationStatus = existing?.verificationStatus || 'INCOMPLETE';
    if (
      body.submitForReview === true &&
      !context.store.isApproved &&
      nextVerificationStatus !== 'SUSPENDED'
    ) {
      nextVerificationStatus = 'PENDING_REVIEW';
    } else if (
      nextVerificationStatus === 'INCOMPLETE' &&
      completion.percentage >= 70 &&
      !context.store.isApproved
    ) {
      nextVerificationStatus = 'PENDING_REVIEW';
    }

    const updatedProfile = await prisma.$transaction(async (tx) => {
      const saved = await tx.sellerBusinessProfile.update({
        where: { storeId },
        data: {
          ...updateFields,
          completionPercent: completion.percentage,
          verificationStatus: nextVerificationStatus
        }
      });

      // Keep Store branding & basic metadata synchronized
      const storePatch: Record<string, any> = {};
      if (body.storeName && String(body.storeName).trim().length > 0) {
        storePatch.name = String(body.storeName).trim();
      }
      if (updateFields.businessDescription !== undefined) {
        storePatch.description = updateFields.businessDescription;
      }
      if (updateFields.logoUrl !== undefined) {
        storePatch.logo = updateFields.logoUrl;
      }
      if (updateFields.bannerUrl !== undefined || updateFields.coverImageUrl !== undefined) {
        storePatch.banner = updateFields.bannerUrl ?? updateFields.coverImageUrl;
      }

      if (Object.keys(storePatch).length > 0) {
        await tx.store.update({
          where: { id: storeId },
          data: storePatch
        });
      }

      // Keep User phone/profile name synced if provided
      if (updateFields.primaryPhone || updateFields.fullName) {
        await tx.user.update({
          where: { id: context.user.id },
          data: {
            ...(updateFields.primaryPhone ? { phone: updateFields.primaryPhone } : {}),
            ...(updateFields.fullName
              ? {
                  profile: {
                    upsert: {
                      create: { fullName: updateFields.fullName },
                      update: { fullName: updateFields.fullName }
                    }
                  }
                }
              : {})
          }
        });
      }

      return saved;
    });

    return NextResponse.json({
      success: true,
      message:
        body.submitForReview === true
          ? 'Business profile saved and submitted for administrator review.'
          : 'Business profile saved successfully.',
      profile: {
        ...updatedProfile,
        businessImages: safeParseArray(updatedProfile.businessImagesJson),
        productCategories: safeParseArray(updatedProfile.productCategoriesJson)
      },
      completion
    });
  } catch (err: any) {
    console.error('Seller Profile PUT Error:', err);
    if (err?.code === 'P2002') {
      return NextResponse.json(
        { error: 'A store with this name already exists. Please choose another store name.' },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

function safeParseArray(raw?: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
