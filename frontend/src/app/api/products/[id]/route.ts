import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser, logAdminAction } from '@/lib/auth';
import {
  normalizeImageInputs,
  resolveProductImages,
  syncProductImages
} from '@/lib/services/productImageService';
import { getOrSetCache, invalidatePublicCatalogCache, publicCacheHeaders } from '@/lib/cache';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const startedAt = Date.now();
  try {
    const { id } = await params;
    const { data, hit } = await getOrSetCache(`product:${id}`, 30_000, async () => {
      const [product, reviewAgg] = await Promise.all([
        prisma.product.findUnique({
          where: { id },
          include: {
            store: { select: { id: true, name: true } },
            category: { select: { id: true, name: true } },
            images: { orderBy: { sortOrder: 'asc' } },
            variants: {
              select: {
                id: true,
                sku: true,
                attributes: true,
                price: true,
                inventory: { select: { quantity: true } }
              }
            }
          }
        }),
        prisma.review.aggregate({
          where: { productId: id },
          _avg: { rating: true },
          _count: { id: true }
        })
      ]);

      if (!product) return null;

      const totalStock = product.variants.reduce((total, v) => {
        return total + v.inventory.reduce((sum, inv) => sum + inv.quantity, 0);
      }, 0);

      const mainVariant = product.variants[0];
      const sku = mainVariant ? mainVariant.sku : 'SKU-NONE';
      const resolved = resolveProductImages(product);

      return {
        id: product.id,
        name: product.name,
        price: product.basePrice,
        category: product.category?.name || 'Uncategorized',
        categoryId: product.categoryId,
        status: product.status,
        rating: reviewAgg._avg.rating ? Number(reviewAgg._avg.rating.toFixed(1)) : null,
        reviewCount: reviewAgg._count.id,
        image: resolved.primaryImage,
        images: resolved.images,
        gallery: resolved.gallery,
        sku,
        stock: totalStock,
        vendor: product.store?.name || 'Verified Seller',
        storeId: product.storeId,
        description: product.description || ''
      };
    });

    if (!data) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }

    const dur = Date.now() - startedAt;
    return NextResponse.json(
      { product: data },
      { status: 200, headers: publicCacheHeaders(30, 120, hit, dur) }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const { name, price, description, status, category, categoryId, stock, image, images } = body;

    const existingProduct = await prisma.product.findUnique({
      where: { id },
      include: {
        store: true,
        variants: { include: { inventory: true } }
      }
    });

    if (!existingProduct) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }

    const adminRoles = ['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'INVENTORY_MANAGER'];
    const isAdmin = adminRoles.includes(user.role.toUpperCase());
    const isOwner = existingProduct.store?.ownerId === user.id;

    if (!isAdmin && !isOwner) {
      return NextResponse.json(
        { error: 'Access Denied. You are not authorized to modify this product.' },
        { status: 403 }
      );
    }

    let targetCategoryId = categoryId;
    if (!targetCategoryId && category) {
      const existingCat = await prisma.category.findFirst({
        where: {
          OR: [
            { name: { equals: category, mode: 'insensitive' } },
            { slug: { equals: category.toLowerCase().replace(/\s+/g, '-'), mode: 'insensitive' } }
          ]
        }
      });
      if (existingCat) {
        targetCategoryId = existingCat.id;
      } else {
        const newCat = await prisma.category.create({
          data: {
            name: category,
            slug: category.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + Date.now().toString().slice(-4)
          }
        });
        targetCategoryId = newCat.id;
      }
    }

    const numPrice = price !== undefined ? (typeof price === 'string' ? parseFloat(price) : price) : undefined;
    const numStock = stock !== undefined ? (typeof stock === 'string' ? parseInt(stock, 10) : stock) : undefined;
    const normalizedImages = normalizeImageInputs(images, image, name || existingProduct.name);

    const updatedProduct = await prisma.$transaction(async (tx) => {
      const prod = await tx.product.update({
        where: { id },
        data: {
          name: name ? name.trim() : undefined,
          basePrice: numPrice !== undefined && !isNaN(numPrice) ? numPrice : undefined,
          description: description !== undefined ? description.trim() : undefined,
          status: status || undefined,
          categoryId: targetCategoryId || undefined
        },
        include: {
          category: true,
          store: true,
          images: { orderBy: { sortOrder: 'asc' } },
          variants: { include: { inventory: true } }
        }
      });

      if (existingProduct.variants[0]) {
        const variantId = existingProduct.variants[0].id;
        if (numPrice !== undefined && !isNaN(numPrice)) {
          await tx.productVariant.update({
            where: { id: variantId },
            data: { price: numPrice }
          });
        }
        if (numStock !== undefined && !isNaN(numStock)) {
          const inv = await tx.inventory.findFirst({ where: { variantId } });
          if (inv) {
            await tx.inventory.update({
              where: { id: inv.id },
              data: { quantity: numStock }
            });
          }
        }
      }

      // Only updates ProductImage when images/image was explicitly passed
      await syncProductImages(tx, id, normalizedImages, prod.name);

      return tx.product.findUnique({
        where: { id },
        include: {
          category: true,
          store: true,
          images: { orderBy: { sortOrder: 'asc' } },
          variants: { include: { inventory: true } }
        }
      });
    });

    await logAdminAction(
      user.id,
      `Updated product SKU [${updatedProduct?.name}] - Price: ৳${updatedProduct?.basePrice}`
    );

    try {
      const { realtimeEngine } = await import('@/lib/services/realtimeEngine');
      const { PlatformEventType } = await import('@/lib/constants/events');
      if (updatedProduct) {
        await realtimeEngine.broadcast({
          eventId: `evt_prod_${Date.now()}`,
          eventType: status ? PlatformEventType.PRODUCT_STATUS_UPDATED : PlatformEventType.PRODUCT_UPDATED,
          aggregateType: 'PRODUCT',
          aggregateId: updatedProduct.id,
          timestamp: new Date().toISOString(),
          channels: ['all', 'role:ADMIN', `store:${updatedProduct.storeId}`],
          data: {
            productId: updatedProduct.id,
            name: updatedProduct.name,
            price: updatedProduct.basePrice,
            status: updatedProduct.status,
            stock: numStock,
            storeId: updatedProduct.storeId
          }
        });
      }
    } catch (_) {}

    invalidatePublicCatalogCache();
    const resolved = updatedProduct ? resolveProductImages(updatedProduct) : { primaryImage: '', images: [], gallery: [] };

    return NextResponse.json(
      {
        success: true,
        message: 'Product updated successfully.',
        product: updatedProduct
          ? {
              ...updatedProduct,
              image: resolved.primaryImage,
              images: resolved.images,
              gallery: resolved.gallery
            }
          : null
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error('Product PUT Error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const { id } = await params;

    const existingProduct = await prisma.product.findUnique({
      where: { id },
      include: {
        store: true,
        variants: { include: { inventory: true } }
      }
    });

    if (!existingProduct) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }

    const adminRoles = ['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'INVENTORY_MANAGER'];
    const isAdmin = adminRoles.includes(user.role.toUpperCase());
    const isOwner = existingProduct.store?.ownerId === user.id;

    if (!isAdmin && !isOwner) {
      return NextResponse.json(
        { error: 'Access Denied. You are not authorized to delete this product.' },
        { status: 403 }
      );
    }

    const variantIds = existingProduct.variants.map((v) => v.id);
    if (variantIds.length > 0) {
      await prisma.inventory.deleteMany({ where: { variantId: { in: variantIds } } });
      await prisma.orderItem.deleteMany({ where: { variantId: { in: variantIds } } });
      await prisma.productVariant.deleteMany({ where: { productId: id } });
    }

    await prisma.product.delete({ where: { id } });
    invalidatePublicCatalogCache();

    await logAdminAction(user.id, `Deleted product [${existingProduct.name}]`);

    return NextResponse.json(
      { success: true, message: `Product ${existingProduct.name} deleted successfully.` },
      { status: 200 }
    );
  } catch (err: any) {
    console.error('Product DELETE Error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
