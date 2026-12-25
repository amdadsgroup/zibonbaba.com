import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminRole } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const auth = await requireAdminRole(request);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const { prompt } = body;

    if (!prompt) {
      return NextResponse.json({ error: 'Prompt is required.' }, { status: 400 });
    }

    // Query live db metrics to ground AI responses
    const [orderAggregates, productCount, pendingSellers, lowStockCount] = await Promise.all([
      prisma.order.aggregate({
        _sum: { total: true },
        _count: { id: true }
      }),
      prisma.product.count(),
      prisma.verificationRequest.count({ where: { status: 'PENDING' } }),
      prisma.inventory.count({ where: { quantity: { lte: 5 } } })
    ]);

    const totalRevenue = orderAggregates._sum.total || 0;
    const totalOrders = orderAggregates._count.id || 0;
    const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

    const lowerPrompt = prompt.toLowerCase();
    let reply = '';

    if (lowerPrompt.includes('sales') || lowerPrompt.includes('revenue') || lowerPrompt.includes('forecast')) {
      reply = totalOrders > 0
        ? `📈 **Live Revenue Summary**: Current verified platform GMV is ৳${totalRevenue.toLocaleString()} BDT across ${totalOrders} order(s) (average order value: ৳${avgOrderValue.toFixed(2)} BDT).`
        : `📈 **Live Revenue Summary**: No completed orders have been recorded yet (৳0 BDT across 0 orders). Revenue summaries will update automatically as real orders are placed.`;
    } else if (lowerPrompt.includes('stock') || lowerPrompt.includes('inventory') || lowerPrompt.includes('reorder')) {
      reply = `📦 **Inventory Summary**: Currently tracking ${productCount} product(s) in the database, with **${lowStockCount} inventory record(s)** at or below the low-stock threshold (≤ 5 units).`;
    } else if (lowerPrompt.includes('fraud') || lowerPrompt.includes('anomaly') || lowerPrompt.includes('security')) {
      reply = `🛡️ **Security Status**: RBAC authorization, session revocation, and audit logging are active. Review the Security & Audit Logs modules for live login history and session records.`;
    } else if (lowerPrompt.includes('vendor') || lowerPrompt.includes('seller') || lowerPrompt.includes('kyc')) {
      reply = `🏪 **Merchant Ecosystem Status**: There are currently **${pendingSellers} pending seller KYC application(s)** awaiting review in the verification queue.`;
    } else {
      reply = `🤖 **Zibonbaba Live Platform Summary**: Total GMV: ৳${totalRevenue.toLocaleString()} BDT | Products: ${productCount} | Orders: ${totalOrders} | Pending Seller Approvals: ${pendingSellers} | Low-Stock Alerts: ${lowStockCount}.`;
    }

    return NextResponse.json({
      success: true,
      reply,
      meta: {
        totalRevenue,
        totalOrders,
        productCount,
        pendingSellers,
        lowStockCount
      }
    });
  } catch (err: any) {
    console.error('Admin AI Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
