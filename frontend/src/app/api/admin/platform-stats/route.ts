import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminRole } from '@/lib/auth';
import { getOrSetCache, privateNoStoreHeaders } from '@/lib/cache';

export async function GET(request: Request) {
  const startedAt = Date.now();
  try {
    const auth = await requireAdminRole(request);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const range = (searchParams.get('range') || '30d').toLowerCase();
    const fromParam = searchParams.get('from');
    const toParam = searchParams.get('to');

    const cacheKey = `admin:platform-stats:${range}:${fromParam || ''}:${toParam || ''}`;
    const { data: payload, hit } = await getOrSetCache(cacheKey, 15_000, async () => {
      const now = new Date();
    let periodStart: Date | null = null;
    let periodEnd: Date = now;

    if (range === 'today') {
      periodStart = new Date(now);
      periodStart.setHours(0, 0, 0, 0);
    } else if (range === 'yesterday') {
      periodStart = new Date(now);
      periodStart.setDate(periodStart.getDate() - 1);
      periodStart.setHours(0, 0, 0, 0);
      periodEnd = new Date(periodStart);
      periodEnd.setHours(23, 59, 59, 999);
    } else if (range === '7d') {
      periodStart = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
      periodStart.setHours(0, 0, 0, 0);
    } else if (range === '30d') {
      periodStart = new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000);
      periodStart.setHours(0, 0, 0, 0);
    } else if (range === 'this_month') {
      periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
    } else if (range === 'year') {
      periodStart = new Date(now.getFullYear(), 0, 1);
    } else if (range === 'custom' && fromParam) {
      const parsedFrom = new Date(fromParam);
      if (!isNaN(parsedFrom.getTime())) periodStart = parsedFrom;
      if (toParam) {
        const parsedTo = new Date(toParam);
        if (!isNaN(parsedTo.getTime())) {
          parsedTo.setHours(23, 59, 59, 999);
          periodEnd = parsedTo;
        }
      }
    }

    const orderDateFilter = periodStart
      ? { createdAt: { gte: periodStart, lte: periodEnd } }
      : {};

    const sevenDaysAgo = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const [
      totalUsers,
      activeCustomers,
      usersByRole,
      totalOrders,
      orderAggregates,
      ordersByStatus,
      recentOrdersForChart,
      totalProducts,
      approvedProducts,
      pendingProducts,
      lowStockProducts,
      totalCategories,
      totalStores,
      approvedStores,
      pendingStores,
      pendingVerifications,
      openTickets,
      refundRequestsCount,
      totalWarehouses,
      verifiedPaymentsAgg,
      pendingWithdrawalsAgg,
      completedWithdrawalsAgg,
      deliveryByStatus,
      ledgerCommissionAgg,
      recentAuditLogs
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { role: 'CUSTOMER', status: 'ACTIVE' } }),
      prisma.user.groupBy({ by: ['role'], _count: { id: true } }),
      prisma.order.count({ where: orderDateFilter }),
      prisma.order.aggregate({
        where: orderDateFilter,
        _sum: { total: true },
        _avg: { total: true },
        _count: { id: true }
      }),
      prisma.order.groupBy({ by: ['status'], where: orderDateFilter, _count: { id: true } }),
      prisma.order.findMany({
        where: { createdAt: { gte: periodStart && periodStart > sevenDaysAgo ? periodStart : sevenDaysAgo, lte: periodEnd } },
        select: { createdAt: true, total: true },
        orderBy: { createdAt: 'asc' }
      }),
      prisma.product.count(),
      prisma.product.count({ where: { status: 'PUBLISHED' } }),
      prisma.product.count({ where: { status: 'PENDING_APPROVAL' } }),
      prisma.inventory.count({ where: { quantity: { lte: 5 } } }),
      prisma.category.count(),
      prisma.store.count(),
      prisma.store.count({ where: { isApproved: true } }),
      prisma.store.count({ where: { isApproved: false } }),
      prisma.verificationRequest.count({ where: { status: 'PENDING' } }),
      prisma.supportTicket.count({ where: { status: { in: ['OPEN', 'IN_PROGRESS'] } } }),
      prisma.order.count({ where: { ...orderDateFilter, status: { in: ['RETURNED', 'REFUNDED'] } } }),
      prisma.warehouse.count(),
      prisma.payment.aggregate({
        where: { status: 'VERIFIED', ...orderDateFilter },
        _sum: { amount: true },
        _count: { id: true }
      }),
      prisma.withdrawalRequest.aggregate({
        where: { status: 'PENDING' },
        _sum: { amount: true },
        _count: { id: true }
      }),
      prisma.withdrawalRequest.aggregate({
        where: { status: 'COMPLETED' },
        _sum: { amount: true },
        _count: { id: true }
      }),
      prisma.deliveryAssignment.groupBy({ by: ['status'], _count: { id: true } }),
      prisma.financialLedgerEntry.groupBy({
        by: ['ledgerCategory'],
        where: orderDateFilter,
        _sum: { amount: true },
        _count: { id: true }
      }),
      prisma.auditLog.findMany({
        take: 15,
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { email: true, role: true } } }
      })
    ]);

    const roleCounts: Record<string, number> = {};
    usersByRole.forEach((r) => {
      const key = r.role.toUpperCase() === 'SUPER_ADMIN' ? 'ADMIN' : r.role.toUpperCase();
      roleCounts[key] = (roleCounts[key] || 0) + r._count.id;
    });

    const statusCounts: Record<string, number> = {};
    ordersByStatus.forEach((s) => {
      statusCounts[s.status.toUpperCase()] = s._count.id;
    });

    const deliveryCounts: Record<string, number> = {};
    deliveryByStatus.forEach((d) => {
      deliveryCounts[d.status.toUpperCase()] = d._count.id;
    });

    const ledgerByCat: Record<string, { total: number; count: number }> = {};
    ledgerCommissionAgg.forEach((row) => {
      ledgerByCat[row.ledgerCategory] = {
        total: Number(row._sum.amount || 0),
        count: row._count.id
      };
    });

    // Build genuine 7-day chart buckets from database orders (0 when empty)
    const chartBuckets: { date: string; label: string; revenue: number; orders: number; commission: number }[] = [];
    const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const bucketMap = new Map<string, { date: string; label: string; revenue: number; orders: number; commission: number }>();

    for (let i = 0; i < 7; i++) {
      const d = new Date(sevenDaysAgo.getTime() + i * 24 * 60 * 60 * 1000);
      const iso = d.toISOString().slice(0, 10);
      const bucket = {
        date: iso,
        label: dayLabels[d.getDay()],
        revenue: 0,
        orders: 0,
        commission: 0
      };
      chartBuckets.push(bucket);
      bucketMap.set(iso, bucket);
    }

    for (const o of recentOrdersForChart) {
      const iso = o.createdAt.toISOString().slice(0, 10);
      const b = bucketMap.get(iso);
      if (b) {
        b.revenue += Number(o.total || 0);
        b.orders += 1;
      }
    }

    const totalGmv = Number(orderAggregates._sum.total || 0);
    const avgOrderValue = Number(orderAggregates._avg.total || 0);
    const totalCommissionLedger =
      (ledgerByCat['VENDOR_COMMISSION']?.total || 0) +
      (ledgerByCat['PLATFORM_REVENUE']?.total || 0);
    const dbLatencyMs = Date.now() - startedAt;

    const totalDelivered = deliveryCounts['DELIVERED'] || 0;
    const totalFailedDelivery = deliveryCounts['FAILED'] || 0;
    const totalActiveDelivery =
      (deliveryCounts['ASSIGNED'] || 0) +
      (deliveryCounts['ACCEPTED'] || 0) +
      (deliveryCounts['PICKED_UP'] || 0) +
      (deliveryCounts['IN_TRANSIT'] || 0);
    const deliveryCompletionRate =
      totalDelivered + totalFailedDelivery > 0
        ? Math.round((totalDelivered / (totalDelivered + totalFailedDelivery)) * 1000) / 10
        : null;

      return {
        success: true,
        timestamp: new Date().toISOString(),
        overview: {
          totalUsers,
          totalCustomers: roleCounts['CUSTOMER'] || 0,
          activeCustomers,
          totalVendors: roleCounts['VENDOR_ADMIN'] || 0,
          totalResellers: roleCounts['RESELLER'] || 0,
          totalDeliveryMen:
            (roleCounts['DELIVERY_MAN'] || 0) +
            (roleCounts['COURIER'] || 0) +
            (roleCounts['DELIVERY_MANAGER'] || 0),
          totalStaff:
            (roleCounts['ADMIN'] || 0) +
            (roleCounts['MANAGER'] || 0) +
            (roleCounts['ACCOUNTANT'] || 0) +
            (roleCounts['CUSTOMER_SUPPORT'] || 0) +
            (roleCounts['SUPPORT_AGENT'] || 0) +
            (roleCounts['MARKETING'] || 0) +
            (roleCounts['WAREHOUSE_MANAGER'] || 0) +
            (roleCounts['INVENTORY_MANAGER'] || 0) +
            (roleCounts['FINANCE_ADMIN'] || 0) +
            (roleCounts['OPERATIONS_MANAGER'] || 0),
          totalOrders,
          totalGmv,
          avgOrderValue,
          pendingOrders: statusCounts['PENDING'] || 0,
          confirmedOrders: statusCounts['CONFIRMED'] || 0,
          processingOrders: statusCounts['PROCESSING'] || 0,
          shippedOrders: (statusCounts['SHIPPED'] || 0) + (statusCounts['IN_TRANSIT'] || 0),
          deliveredOrders: statusCounts['DELIVERED'] || 0,
          cancelledOrders: (statusCounts['CANCELLED'] || 0) + (statusCounts['RETURNED'] || 0),
          totalProducts,
          approvedProducts,
          pendingProducts,
          lowStockProducts,
          totalCategories,
          totalStores,
          approvedStores,
          pendingStores,
          pendingVerifications,
          openTickets,
          refundRequestsCount,
          totalDeliveryRiders: (roleCounts['DELIVERY_MAN'] || 0) + (roleCounts['COURIER'] || 0),
          totalDeliveryManagers: roleCounts['DELIVERY_MANAGER'] || 0,
          pendingWithdrawals: pendingWithdrawalsAgg._count.id,
          pendingWithdrawalsAmount: Number(pendingWithdrawalsAgg._sum.amount || 0),
          completedPayoutsCount: completedWithdrawalsAgg._count.id,
          completedPayoutsAmount: Number(completedWithdrawalsAgg._sum.amount || 0),
          verifiedTransactionsCount: verifiedPaymentsAgg._count.id,
          verifiedPaymentsTotal: Number(verifiedPaymentsAgg._sum.amount || 0),
          platformCommission: totalCommissionLedger,
          sellerEarningsTotal: ledgerByCat['VENDOR_EARNINGS']?.total || 0,
          deliveryPaymentsTotal: ledgerByCat['DELIVERY_EARNINGS']?.total || 0,
          hierarchyCommissionTotal: ledgerByCat['HIERARCHY_COMMISSION']?.total || 0,
          resellerEarningsTotal: ledgerByCat['RESELLER_EARNINGS']?.total || 0,
          totalWarehouses
        },
        period: {
          range,
          from: periodStart ? periodStart.toISOString() : null,
          to: periodEnd.toISOString()
        },
        deliveryPerformance: {
          active: totalActiveDelivery,
          delivered: totalDelivered,
          failed: totalFailedDelivery,
          successRate: deliveryCompletionRate
        },
        chartSeries: chartBuckets,
        breakdown: {
          roles: roleCounts,
          orderStatuses: statusCounts,
          deliveryStatuses: deliveryCounts,
          ledger: ledgerByCat
        },
        system: {
          database: 'CONNECTED_HEALTHY',
          engine: 'PostgreSQL',
          latencyMs: dbLatencyMs
        },
        recentLogs: recentAuditLogs
      };
    });

    return NextResponse.json(payload, {
      headers: privateNoStoreHeaders(Date.now() - startedAt, hit)
    });
  } catch (err: any) {
    console.error('Admin Platform Stats Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
