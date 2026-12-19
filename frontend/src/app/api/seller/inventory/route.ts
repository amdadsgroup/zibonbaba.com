import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSeller, logAdminAction } from '@/lib/auth';

export async function GET(request: Request) {
  try {
    const { context, error, status } = await requireSeller(request);
    if (error || !context) {
      return NextResponse.json({ error: error || 'Unauthorized' }, { status: status || 401 });
    }
    if (!context.store) {
      return NextResponse.json({
        items: [],
        summary: { totalSkus: 0, totalUnits: 0, lowStockCount: 0, outOfStockCount: 0 }
      });
    }

    const products = await prisma.product.findMany({
      where: { storeId: context.store.id },
      include: {
        category: { select: { name: true } },
        variants: {
          include: {
            inventory: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    const items: any[] = [];
    let totalUnits = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;

    for (const p of products) {
      for (const v of p.variants) {
        const inv = v.inventory[0];
        const qty = inv ? inv.quantity : 0;
        const reorderPoint = inv ? inv.reorderPoint : 10;
        const stockStatus =
          qty <= 0 ? 'OUT_OF_STOCK' : qty <= reorderPoint ? 'LOW_STOCK' : 'IN_STOCK';

        totalUnits += qty;
        if (stockStatus === 'OUT_OF_STOCK') outOfStockCount++;
        else if (stockStatus === 'LOW_STOCK') lowStockCount++;

        items.push({
          inventoryId: inv?.id || null,
          variantId: v.id,
          productId: p.id,
          productName: p.name,
          category: p.category?.name || 'General',
          sku: v.sku,
          price: v.price ?? p.basePrice,
          quantity: qty,
          reorderPoint,
          stockStatus,
          productStatus: p.status
        });
      }
    }

    return NextResponse.json({
      success: true,
      items,
      summary: {
        totalSkus: items.length,
        totalUnits,
        lowStockCount,
        outOfStockCount
      }
    });
  } catch (err: any) {
    console.error('Seller Inventory GET Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const { context, error, status } = await requireSeller(request);
    if (error || !context || !context.store) {
      return NextResponse.json({ error: error || 'Unauthorized' }, { status: status || 401 });
    }

    const body = await request.json();
    const { variantId, quantity, reorderPoint, reason } = body;

    if (!variantId || quantity === undefined || Number.isNaN(Number(quantity))) {
      return NextResponse.json({ error: 'variantId and valid numeric quantity are required.' }, { status: 400 });
    }

    const nextQty = Math.max(0, Math.floor(Number(quantity)));
    const nextReorder = reorderPoint !== undefined ? Math.max(0, Math.floor(Number(reorderPoint))) : undefined;

    // Strict Multi-Tenant Ownership Verification (Prevents IDOR)
    const variant = await prisma.productVariant.findUnique({
      where: { id: String(variantId) },
      include: {
        product: { select: { id: true, name: true, storeId: true } },
        inventory: true
      }
    });

    if (!variant || variant.product.storeId !== context.store.id) {
      return NextResponse.json({ error: 'Variant not found in your store.' }, { status: 404 });
    }

    const existingInv = variant.inventory[0];
    const previousQty = existingInv ? existingInv.quantity : 0;

    const updated = await prisma.$transaction(async (tx) => {
      if (existingInv) {
        return tx.inventory.update({
          where: { id: existingInv.id },
          data: {
            quantity: nextQty,
            ...(nextReorder !== undefined ? { reorderPoint: nextReorder } : {})
          }
        });
      }
      return tx.inventory.create({
        data: {
          variantId: variant.id,
          quantity: nextQty,
          reorderPoint: nextReorder ?? 10
        }
      });
    });

    const delta = nextQty - previousQty;
    await logAdminAction(
      context.user.id,
      `Seller stock adjustment for ${variant.product.name} (${variant.sku}): ${previousQty} -> ${nextQty} (delta ${delta >= 0 ? '+' : ''}${delta}). Reason: ${reason || 'Manual stock update'}`
    );

    return NextResponse.json({
      success: true,
      inventory: updated,
      previousQuantity: previousQty,
      updatedQuantity: nextQty,
      delta
    });
  } catch (err: any) {
    console.error('Seller Inventory PATCH Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
