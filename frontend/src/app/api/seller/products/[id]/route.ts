import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSeller } from '@/lib/auth';
import {
  normalizeImageInputs,
  resolveProductImages,
  syncProductImages
} from '@/lib/services/productImageService';

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { context, error, status } = await requireSeller(request);
    if (error || !context || !context.store) {
      return NextResponse.json({ error: error || 'Unauthorized' }, { status: status || 401 });
    }

    // Ownership check: Product must belong to this seller's store (or user is Platform Admin)
    const product = await prisma.product.findUnique({
      where: { id },
      include: { variants: true }
    });

    if (!product) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }

    const isOwner = product.storeId === context.store.id;
    const isAdmin = context.user.role === 'ADMIN';

    if (!isOwner && !isAdmin) {
      return NextResponse.json({ error: 'Access Denied. You do not own this product.' }, { status: 403 });
    }

    const body = await request.json();
    const { name, description, price, stock, status: productStatus, category, categoryId, image, images } = body;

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
      }
    }

    const numPrice = price !== undefined ? (typeof price === 'string' ? parseFloat(price) : price) : undefined;
    const numStock = stock !== undefined ? (typeof stock === 'string' ? parseInt(stock, 10) : stock) : undefined;
    const normalizedImages = normalizeImageInputs(images, image, name ? name.trim() : product.name);

    const updatedProduct = await prisma.$transaction(async (tx) => {
      const prod = await tx.product.update({
        where: { id },
        data: {
          ...(name ? { name: name.trim() } : {}),
          ...(description !== undefined ? { description: description.trim() } : {}),
          ...(numPrice !== undefined ? { basePrice: numPrice } : {}),
          ...(productStatus ? { status: productStatus } : {}),
          ...(targetCategoryId ? { categoryId: targetCategoryId } : {})
        }
      });

      if (product.variants[0]) {
        const variantId = product.variants[0].id;
        if (numPrice !== undefined) {
          await tx.productVariant.update({
            where: { id: variantId },
            data: { price: numPrice }
          });
        }
        if (numStock !== undefined) {
          const inv = await tx.inventory.findFirst({ where: { variantId } });
          if (inv) {
            await tx.inventory.update({
              where: { id: inv.id },
              data: { quantity: numStock }
            });
          }
        }
      }

      // Only modifies ProductImage rows when images/image is explicitly supplied; preserves gallery on unrelated edits
      await syncProductImages(tx, id, normalizedImages, prod.name);

      return tx.product.findUnique({
        where: { id },
        include: {
          images: { orderBy: { sortOrder: 'asc' } },
          variants: { include: { inventory: true } }
        }
      });
    });

    const resolved = updatedProduct ? resolveProductImages(updatedProduct) : { primaryImage: '', images: [], gallery: [] };

    return NextResponse.json({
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
    });
  } catch (err: any) {
    console.error('Seller Product PUT API Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { context, error, status } = await requireSeller(request);
    if (error || !context || !context.store) {
      return NextResponse.json({ error: error || 'Unauthorized' }, { status: status || 401 });
    }

    const product = await prisma.product.findUnique({ where: { id } });
    if (!product) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }

    const isOwner = product.storeId === context.store.id;
    const isAdmin = context.user.role === 'ADMIN';

    if (!isOwner && !isAdmin) {
      return NextResponse.json({ error: 'Access Denied. You do not own this product.' }, { status: 403 });
    }

    const variants = await prisma.productVariant.findMany({ where: { productId: id }, select: { id: true } });
    const variantIds = variants.map(v => v.id);

    if (variantIds.length > 0) {
      await prisma.inventory.deleteMany({ where: { variantId: { in: variantIds } } });
      await prisma.orderItem.deleteMany({ where: { variantId: { in: variantIds } } });
      await prisma.productVariant.deleteMany({ where: { productId: id } });
    }

    await prisma.product.delete({ where: { id } });

    return NextResponse.json({
      success: true,
      message: 'Product SKU deleted successfully.'
    });
  } catch (err: any) {
    console.error('Seller Product DELETE API Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
