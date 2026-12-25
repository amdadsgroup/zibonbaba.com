import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminRole, requireAdminPermission, logAdminAction } from '@/lib/auth';

export async function GET(request: Request) {
  try {
    const auth = await requireAdminRole(request);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search');
    const status = searchParams.get('status');
    const category = searchParams.get('category');
    const storeId = searchParams.get('storeId');
    const limit = Math.min(200, parseInt(searchParams.get('limit') || '100', 10));

    const whereClause: any = {};

    if (status && status !== 'ALL') {
      whereClause.status = status;
    }

    if (category && category !== 'ALL') {
      whereClause.category = { name: category };
    }

    if (storeId && storeId !== 'ALL') {
      whereClause.storeId = storeId;
    }

    if (search) {
      whereClause.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { store: { name: { contains: search, mode: 'insensitive' } } },
        { variants: { some: { sku: { contains: search, mode: 'insensitive' } } } }
      ];
    }

    const [totalCount, products] = await Promise.all([
      prisma.product.count({ where: whereClause }),
      prisma.product.findMany({
        where: whereClause,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          store: { select: { id: true, name: true } },
          category: { select: { id: true, name: true } },
          variants: {
            include: {
              inventory: { select: { quantity: true } },
              orderItems: { select: { quantity: true } }
            }
          }
        }
      })
    ]);

    const formatted = products.map((p) => {
      const totalStock = p.variants.reduce((acc, v) => {
        return acc + v.inventory.reduce((sum, inv) => sum + inv.quantity, 0);
      }, 0);

      const realSalesCount = p.variants.reduce((acc, v) => {
        return acc + v.orderItems.reduce((sum, oi) => sum + oi.quantity, 0);
      }, 0);

      const mainVariant = p.variants[0];
      const sku = mainVariant?.sku || 'SKU-NONE';

      let image = '';
      let rejectionReason = '';
      try {
        if (mainVariant?.attributes) {
          const parsed =
            typeof mainVariant.attributes === 'string'
              ? JSON.parse(mainVariant.attributes)
              : mainVariant.attributes;
          if (parsed?.image) image = parsed.image;
          else if (Array.isArray(parsed?.images) && parsed.images[0]) image = parsed.images[0];
          if (parsed?.rejectionReason) rejectionReason = parsed.rejectionReason;
        }
      } catch (_) {}

      return {
        id: p.id,
        name: p.name,
        sku,
        vendorName: p.store?.name || 'Zibonbaba Direct',
        storeId: p.storeId,
        categoryName: p.category?.name || 'General',
        price: p.basePrice,
        stock: totalStock,
        salesCount: realSalesCount,
        status: p.status,
        image,
        description: p.description,
        rejectionReason,
        createdAt: p.createdAt.toISOString()
      };
    });

    return NextResponse.json({
      success: true,
      total: totalCount,
      products: formatted
    });
  } catch (err: any) {
    console.error('Admin Products Fetch Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdminPermission(request, 'create:products', ['ADMIN', 'MANAGER']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const { name, sku, price, stock, category, description, storeId, image } = body;

    if (!name || !sku || price === undefined) {
      return NextResponse.json({ error: 'name, sku, and price are required.' }, { status: 400 });
    }

    const parsedPrice = parseFloat(price);
    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      return NextResponse.json({ error: 'Valid positive price is required.' }, { status: 400 });
    }

    const cleanSku = String(sku).trim().toUpperCase();
    const existingSku = await prisma.productVariant.findUnique({ where: { sku: cleanSku } });
    if (existingSku) {
      return NextResponse.json({ error: `SKU '${cleanSku}' already exists.` }, { status: 409 });
    }

    const targetStore = storeId
      ? await prisma.store.findUnique({ where: { id: storeId } })
      : await prisma.store.findFirst({ where: { isApproved: true } });

    if (!targetStore) {
      return NextResponse.json(
        { error: 'An approved vendor store is required before creating a product.' },
        { status: 400 }
      );
    }

    const catName = String(category || 'General').trim();
    let dbCategory = await prisma.category.findFirst({
      where: { name: { equals: catName, mode: 'insensitive' } }
    });
    if (!dbCategory) {
      const slug = catName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      dbCategory = await prisma.category.create({ data: { name: catName, slug } });
    }

    const created = await prisma.$transaction(async (tx) => {
      const prod = await tx.product.create({
        data: {
          name: String(name).trim(),
          description: description ? String(description).trim() : null,
          basePrice: parsedPrice,
          status: 'PUBLISHED',
          storeId: targetStore.id,
          categoryId: dbCategory!.id
        }
      });

      const variant = await tx.productVariant.create({
        data: {
          productId: prod.id,
          sku: cleanSku,
          price: parsedPrice,
          attributes: JSON.stringify(image ? { image } : {})
        }
      });

      const wh = await tx.warehouse.findFirst({ where: { storeId: targetStore.id } });
      await tx.inventory.create({
        data: {
          variantId: variant.id,
          warehouseId: wh?.id || null,
          quantity: Math.max(0, parseInt(stock, 10) || 0),
          reorderPoint: 10
        }
      });

      return prod;
    });

    await logAdminAction(auth.user?.id || null, `PRODUCT_CREATED: "${created.name}" (SKU: ${cleanSku})`);

    return NextResponse.json({ success: true, product: created }, { status: 201 });
  } catch (err: any) {
    console.error('Admin Product Create Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireAdminPermission(request, 'edit:products', ['ADMIN', 'MANAGER']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const { id, status, name, basePrice, price, stock, rejectionReason } = body;

    if (!id) {
      return NextResponse.json({ error: 'Product ID is required.' }, { status: 400 });
    }

    const existingProduct = await prisma.product.findUnique({
      where: { id },
      include: { variants: true }
    });

    if (!existingProduct) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }

    const updateData: any = {};
    if (status) updateData.status = status;
    if (name) updateData.name = name;
    const nextPrice = basePrice !== undefined ? basePrice : price;
    if (nextPrice !== undefined && !Number.isNaN(parseFloat(nextPrice))) {
      updateData.basePrice = parseFloat(nextPrice);
    }

    if (rejectionReason && existingProduct.variants[0]) {
      const v = existingProduct.variants[0];
      let attrs: any = {};
      try {
        attrs = typeof v.attributes === 'string' ? JSON.parse(v.attributes) : v.attributes || {};
      } catch (_) {}
      attrs.rejectionReason = rejectionReason;
      await prisma.productVariant.update({
        where: { id: v.id },
        data: { attributes: JSON.stringify(attrs) }
      });
    }

    if (stock !== undefined && existingProduct.variants[0]) {
      const v = existingProduct.variants[0];
      const inv = await prisma.inventory.findFirst({ where: { variantId: v.id } });
      if (inv) {
        await prisma.inventory.update({
          where: { id: inv.id },
          data: { quantity: Math.max(0, parseInt(stock, 10) || 0) }
        });
      }
    }

    const updated = await prisma.product.update({
      where: { id },
      data: updateData
    });

    await logAdminAction(
      auth.user?.id || null,
      `PRODUCT_UPDATED: "${updated.name}" status="${status || updated.status}"`
    );

    return NextResponse.json({
      success: true,
      message: 'Product updated successfully.',
      product: updated
    });
  } catch (err: any) {
    console.error('Admin Product Update Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await requireAdminPermission(request, 'delete:products', ['ADMIN']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Product ID is required.' }, { status: 400 });
    }

    const prod = await prisma.product.findUnique({ where: { id } });
    if (!prod) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }

    await prisma.product.delete({ where: { id } });

    await logAdminAction(auth.user?.id || null, `PRODUCT_DELETED: "${prod.name}" (ID: ${id})`);

    return NextResponse.json({
      success: true,
      message: `Product "${prod.name}" deleted successfully.`
    });
  } catch (err: any) {
    console.error('Admin Product Delete Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
