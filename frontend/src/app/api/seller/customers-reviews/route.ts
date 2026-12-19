import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSeller } from '@/lib/auth';

export async function GET(request: Request) {
  try {
    const { context, error, status } = await requireSeller(request);
    if (error || !context) {
      return NextResponse.json({ error: error || 'Unauthorized' }, { status: status || 401 });
    }
    if (!context.store) {
      return NextResponse.json({ customers: [], reviews: [] });
    }

    const storeId = context.store.id;

    const [orders, storeProducts] = await Promise.all([
      prisma.order.findMany({
        where: { storeId },
        select: {
          id: true,
          customerId: true,
          total: true,
          status: true,
          createdAt: true
        },
        orderBy: { createdAt: 'desc' },
        take: 200
      }),
      prisma.product.findMany({
        where: { storeId },
        select: { id: true, name: true }
      })
    ]);

    // Privacy-protected customer aggregation (scoped strictly to this seller's orders)
    const customerMap = new Map<
      string,
      { customerRef: string; orderCount: number; totalSpent: number; lastOrderDate: string; lastStatus: string }
    >();

    for (const o of orders) {
      const key = o.customerId || `guest-${o.id}`;
      const existing = customerMap.get(key);
      if (!existing) {
        customerMap.set(key, {
          customerRef: `Customer #${key.slice(-6).toUpperCase()}`,
          orderCount: 1,
          totalSpent: o.total,
          lastOrderDate: o.createdAt.toISOString(),
          lastStatus: o.status
        });
      } else {
        existing.orderCount += 1;
        existing.totalSpent += o.total;
      }
    }

    const productIds = storeProducts.map((p) => p.id);
    const productNameMap = new Map(storeProducts.map((p) => [p.id, p.name]));

    const reviews =
      productIds.length > 0
        ? await prisma.review.findMany({
            where: { productId: { in: productIds } },
            orderBy: { createdAt: 'desc' },
            take: 100
          })
        : [];

    return NextResponse.json({
      success: true,
      customers: Array.from(customerMap.values()),
      reviews: reviews.map((r) => ({
        id: r.id,
        productId: r.productId,
        productName: (r.productId && productNameMap.get(r.productId)) || 'Store Product',
        reviewerName: r.name,
        rating: r.rating,
        comment: r.comment,
        isApproved: r.isApproved,
        createdAt: r.createdAt
      }))
    });
  } catch (err: any) {
    console.error('Seller Customers & Reviews GET Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
