import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSeller } from '@/lib/auth';
import {
  normalizeImageInputs,
  resolveProductImages,
  syncProductImages
} from '@/lib/services/productImageService';

export async function GET(request: Request) {
  try {
    const { context, error, status } = await requireSeller(request);
    if (error || !context || !context.store) {
      return NextResponse.json({ products: [], error }, { status: status || 200 });
    }

    const products = await prisma.product.findMany({
      where: { storeId: context.store.id },
      include: {
        category: true,
        images: { orderBy: { sortOrder: 'asc' } },
        variants: {
          include: {
            inventory: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    const formattedProducts = products.map((p) => {
      let totalStock = 0;
      p.variants.forEach((v) => {
        v.inventory.forEach((inv) => {
          totalStock += inv.quantity;
        });
      });

      const firstVariant = p.variants[0];
      const resolved = resolveProductImages(p);

      return {
        id: p.id,
        name: p.name,
        description: p.description || '',
        price: p.basePrice,
        category: p.category?.name || 'General',
        categoryId: p.categoryId,
        status: p.status,
        sku: firstVariant?.sku || p.id.substring(0, 8).toUpperCase(),
        stock: totalStock,
        image: resolved.primaryImage,
        images: resolved.images,
        gallery: resolved.gallery,
        createdAt: p.createdAt
      };
    });

    return NextResponse.json({ products: formattedProducts });
  } catch (err: any) {
    console.error('Seller Products GET API Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { context, error, status } = await requireSeller(request);
    if (error || !context || !context.store) {
      return NextResponse.json({ error: error || 'Store not configured.' }, { status: status || 400 });
    }

    const body = await request.json();
    const { name, description, price, categoryId, category, sku, stock = 20, image, images } = body;

    if (!name || !price) {
      return NextResponse.json({ error: 'Product name and price are required.' }, { status: 400 });
    }

    // Resolve category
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

    if (!targetCategoryId) {
      const defaultCat = await prisma.category.findFirst();
      targetCategoryId = defaultCat?.id;
    }

    if (!targetCategoryId) {
      return NextResponse.json({ error: 'Valid category is required.' }, { status: 400 });
    }

    const generatedSku = sku ? sku.trim().toUpperCase() : `SKU-${Date.now().toString().slice(-6)}`;
    const numPrice = typeof price === 'string' ? parseFloat(price) : price;
    const numStock = typeof stock === 'string' ? parseInt(stock, 10) : stock;

    const normalizedImages = normalizeImageInputs(images, image, name.trim()) || [];
    const primaryImage = normalizedImages.find((i) => i.isPrimary)?.imageUrl || normalizedImages[0]?.imageUrl || null;
    const galleryUrls = normalizedImages.map((i) => i.imageUrl);

    const variantAttributes = JSON.stringify({
      variant: 'Standard',
      image: primaryImage,
      images: galleryUrls
    });

    const newProduct = await prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: {
          storeId: context.store!.id,
          categoryId: targetCategoryId,
          name: name.trim(),
          description: description ? description.trim() : '',
          basePrice: numPrice,
          status: context.store!.isApproved ? 'PUBLISHED' : 'PENDING_APPROVAL',
          variants: {
            create: {
              sku: generatedSku,
              price: numPrice,
              attributes: variantAttributes,
              inventory: {
                create: {
                  quantity: isNaN(numStock) ? 20 : numStock,
                  reorderPoint: 5
                }
              }
            }
          }
        },
        include: {
          category: true,
          variants: {
            include: { inventory: true }
          }
        }
      });

      await syncProductImages(tx, created.id, normalizedImages, created.name);

      return tx.product.findUnique({
        where: { id: created.id },
        include: {
          category: true,
          images: { orderBy: { sortOrder: 'asc' } },
          variants: { include: { inventory: true } }
        }
      });
    });

    const resolved = newProduct ? resolveProductImages(newProduct) : { primaryImage: '', images: [], gallery: [] };

    return NextResponse.json({
      success: true,
      message: 'Product created successfully.',
      product: {
        ...newProduct,
        image: resolved.primaryImage,
        images: resolved.images,
        gallery: resolved.gallery
      }
    }, { status: 201 });
  } catch (err: any) {
    console.error('Seller Product Create API Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
