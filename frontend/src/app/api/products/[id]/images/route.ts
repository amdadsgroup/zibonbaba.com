import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser, logAdminAction } from '@/lib/auth';
import {
  MAX_IMAGES_PER_PRODUCT,
  normalizeImageInputs,
  resolveProductImages,
  syncProductImages
} from '@/lib/services/productImageService';

async function authorizeProductAccess(request: Request, productId: string) {
  const user = await getAuthUser(request);
  if (!user) {
    return { error: 'Authentication required.', status: 401 as const, user: null, product: null };
  }

  const product = await prisma.product.findUnique({
    where: { id: productId },
    include: {
      store: { select: { id: true, ownerId: true } },
      images: { orderBy: { sortOrder: 'asc' } },
      variants: { orderBy: { createdAt: 'asc' } }
    }
  });

  if (!product) {
    return { error: 'Product not found.', status: 404 as const, user, product: null };
  }

  const role = user.role.toUpperCase();
  const isAdmin = ['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'INVENTORY_MANAGER'].includes(role);
  let isOwner = product.store?.ownerId === user.id;

  if (!isOwner && role === 'VENDOR_STAFF') {
    const staff = await prisma.staffMember.findFirst({ where: { userId: user.id } });
    if (staff && product.store?.ownerId === staff.sellerId) {
      isOwner = true;
    }
  }

  if (!isAdmin && !isOwner) {
    return {
      error: 'Access denied. You can only manage images for products belonging to your store.',
      status: 403 as const,
      user,
      product: null
    };
  }

  return { error: null, status: 200 as const, user, product };
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        images: { orderBy: { sortOrder: 'asc' } },
        variants: { orderBy: { createdAt: 'asc' } }
      }
    });

    if (!product) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }

    const resolved = resolveProductImages(product);
    return NextResponse.json({
      success: true,
      productId: product.id,
      primaryImage: resolved.primaryImage,
      images: resolved.images,
      gallery: resolved.gallery
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

/**
 * POST /api/products/[id]/images — Append new images to an existing product without removing existing ones.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const auth = await authorizeProductAccess(request, id);
    if (auth.error || !auth.product || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const incoming = Array.isArray(body?.images)
      ? body.images
      : body?.imageUrl
      ? [body]
      : [];

    if (incoming.length === 0) {
      return NextResponse.json({ error: 'At least one image entry is required.' }, { status: 400 });
    }

    const existing = resolveProductImages(auth.product).gallery;
    const merged = normalizeImageInputs(
      [...existing, ...incoming],
      undefined,
      auth.product.name
    );

    if (!merged || merged.length > MAX_IMAGES_PER_PRODUCT) {
      return NextResponse.json(
        { error: `Maximum ${MAX_IMAGES_PER_PRODUCT} images per product allowed.` },
        { status: 400 }
      );
    }

    const saved = await prisma.$transaction((tx) =>
      syncProductImages(tx, id, merged, auth.product!.name)
    );

    await logAdminAction(auth.user.id, `PRODUCT_IMAGES_ADDED: ProductId=${id} Count=${saved?.length || 0}`);

    return NextResponse.json({
      success: true,
      gallery: saved || [],
      images: (saved || []).map((g) => g.imageUrl),
      primaryImage: saved?.find((g) => g.isPrimary)?.imageUrl || saved?.[0]?.imageUrl || ''
    });
  } catch (err: any) {
    console.error('Product Images POST Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

/**
 * PUT /api/products/[id]/images — Save full gallery ordering, primary selection, alt text, or individual replacement.
 */
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const auth = await authorizeProductAccess(request, id);
    if (auth.error || !auth.product || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    if (!Array.isArray(body?.images)) {
      return NextResponse.json({ error: 'images array is required.' }, { status: 400 });
    }

    const normalized = normalizeImageInputs(body.images, undefined, auth.product.name);
    const saved = await prisma.$transaction((tx) =>
      syncProductImages(tx, id, normalized, auth.product!.name)
    );

    await logAdminAction(auth.user.id, `PRODUCT_GALLERY_UPDATED: ProductId=${id} Count=${saved?.length || 0}`);

    return NextResponse.json({
      success: true,
      gallery: saved || [],
      images: (saved || []).map((g) => g.imageUrl),
      primaryImage: saved?.find((g) => g.isPrimary)?.imageUrl || saved?.[0]?.imageUrl || ''
    });
  } catch (err: any) {
    console.error('Product Images PUT Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

/**
 * DELETE /api/products/[id]/images?imageId=... — Remove a single image cleanly and promote the next image if primary was deleted.
 */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const auth = await authorizeProductAccess(request, id);
    if (auth.error || !auth.product || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const imageId = searchParams.get('imageId');
    if (!imageId) {
      return NextResponse.json({ error: 'imageId query parameter is required.' }, { status: 400 });
    }

    const remaining = resolveProductImages(auth.product).gallery.filter((g) => g.id !== imageId);
    const normalized = normalizeImageInputs(remaining, undefined, auth.product.name);
    const saved = await prisma.$transaction((tx) =>
      syncProductImages(tx, id, normalized, auth.product!.name)
    );

    await logAdminAction(auth.user.id, `PRODUCT_IMAGE_REMOVED: ProductId=${id} ImageId=${imageId}`);

    return NextResponse.json({
      success: true,
      gallery: saved || [],
      images: (saved || []).map((g) => g.imageUrl),
      primaryImage: saved?.find((g) => g.isPrimary)?.imageUrl || saved?.[0]?.imageUrl || ''
    });
  } catch (err: any) {
    console.error('Product Images DELETE Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
