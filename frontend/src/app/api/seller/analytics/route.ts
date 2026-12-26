import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSeller } from '@/lib/auth';
import { getOrSetCache, privateNoStoreHeaders } from '@/lib/cache';

export async function GET(request: Request) {
  const startedAt = Date.now();
  try {
    const { context, error, status } = await requireSeller(request);
    if (error || !context) {
      return NextResponse.json({ error: error || 'Unauthorized' }, { status: status || 401 });
    }
    if (!context.store) {
      return NextResponse.json(
        {
          totalGMV: 0,
          totalOrders: 0,
          totalProducts: 0,
          totalCustomers: 0,
          monthlyGMV: [],
          orderBreakdown: {},
          productBreakdown: { active: 0, pending: 0, rejected: 0, outOfStock: 0, lowStock: 0 }
        },
        { headers: privateNoStoreHeaders(Date.now() - startedAt) }
      );
    }

    const storeId = context.store.id;

    const { data: payload, hit } = await getOrSetCache(`seller:analytics:${storeId}`, 15_000, async () => {
      const [products, orders] = await Promise.all([
        prisma.product.findMany({
          where: { storeId },
          select: {
            id: true,
            status: true,
            variants: {
              select: {
                inventory: { select: { quantity: true, reorderPoint: true } }
              }
            }
          }
        }),
        prisma.order.findMany({
          where: { storeId },
          select: { total: true, subTotal: true, createdAt: true, customerId: true, status: true }
        })
      ]);

      let totalGMV = 0;
      const customerSet = new Set<string>();
      const orderBreakdown: Record<string, number> = {};

      const monthsMap: Record<string, number> = {
        Jan: 0, Feb: 0, Mar: 0, Apr: 0, May: 0, Jun: 0,
        Jul: 0, Aug: 0, Sep: 0, Oct: 0, Nov: 0, Dec: 0
      };

      orders.forEach((o) => {
        if (o.status !== 'CANCELLED' && o.status !== 'REFUNDED') {
          totalGMV += o.total;
        }
        if (o.customerId) customerSet.add(o.customerId);
        orderBreakdown[o.status] = (orderBreakdown[o.status] || 0) + 1;

        const monthName = o.createdAt.toLocaleString('en-US', { month: 'short' });
        if (monthsMap[monthName] !== undefined && o.status !== 'CANCELLED' && o.status !== 'REFUNDED') {
          monthsMap[monthName] += o.total;
        }
      });

      let active = 0;
      let pending = 0;
      let rejected = 0;
      let outOfStock = 0;
      let lowStock = 0;

      products.forEach((p) => {
        if (p.status === 'PUBLISHED' || p.status === 'APPROVED') active++;
        else if (p.status === 'PENDING' || p.status === 'DRAFT') pending++;
        else if (p.status === 'REJECTED') rejected++;

        let qty = 0;
        let reorder = 10;
        p.variants.forEach((v) => {
          v.inventory.forEach((inv) => {
            qty += inv.quantity;
            reorder = inv.reorderPoint;
          });
        });
        if (qty <= 0) outOfStock++;
        else if (qty <= reorder) lowStock++;
      });

      const monthlyGMV = Object.keys(monthsMap).map((m) => ({
        month: m,
        value: monthsMap[m]
      }));

      return {
        totalGMV,
        totalOrders: orders.length,
        totalProducts: products.length,
        totalCustomers: customerSet.size,
        monthlyGMV,
        orderBreakdown,
        productBreakdown: { active, pending, rejected, outOfStock, lowStock }
      };
    });

    return NextResponse.json(payload, {
      headers: privateNoStoreHeaders(Date.now() - startedAt, hit)
    });
  } catch (err: any) {
    console.error('Seller Analytics API Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
