'use client';

import React, { useState } from 'react';
import {
  DollarSign,
  ShoppingCart,
  Users,
  Store,
  Package,
  Percent,
  ArrowRight,
  Eye,
  CheckCircle2,
  Clock,
  Truck,
  XCircle,
  AlertCircle,
  Share2,
  Bike,
  ShieldCheck,
  RefreshCw
} from 'lucide-react';
import { KPIStats, OrderItem, VendorItem, AdminModule } from '../types';

export interface ChartBucket {
  date: string;
  label: string;
  revenue: number;
  orders: number;
  commission: number;
}

interface DashboardModuleProps {
  stats: KPIStats | null;
  chartSeries?: ChartBucket[];
  deliveryPerformance?: {
    active: number;
    delivered: number;
    failed: number;
    successRate: number | null;
  };
  verifiedTransactionsCount?: number;
  verifiedPaymentsTotal?: number;
  completedPayoutsAmount?: number;
  isLoading: boolean;
  error?: string | null;
  onRetry?: () => void;
  recentOrders: OrderItem[];
  topVendors: VendorItem[];
  onNavigate: (module: AdminModule) => void;
  onUpdateOrderStatus: (orderId: string, status: string) => void;
}

export default function DashboardModule({
  stats,
  chartSeries = [],
  deliveryPerformance,
  verifiedTransactionsCount = 0,
  verifiedPaymentsTotal = 0,
  completedPayoutsAmount = 0,
  isLoading,
  error,
  onRetry,
  recentOrders,
  topVendors,
  onNavigate
}: DashboardModuleProps) {
  const [chartView, setChartView] = useState<'revenue' | 'orders'>('revenue');

  const safeStats = stats || {
    totalRevenue: 0,
    revenueGrowth: 0,
    totalOrders: 0,
    ordersGrowth: 0,
    totalUsers: 0,
    totalCustomers: 0,
    newCustomers: 0,
    totalVendors: 0,
    pendingVendors: 0,
    totalResellers: 0,
    totalDeliveryMen: 0,
    totalStaff: 0,
    totalProducts: 0,
    pendingProducts: 0,
    pendingWithdrawals: 0,
    pendingVerifications: 0,
    platformCommission: 0,
    commissionGrowth: 0,
    orderStatusCounts: { pending: 0, confirmed: 0, processing: 0, shipped: 0, delivered: 0, cancelled: 0 }
  };

  const hasChartData = chartSeries.some((d) => d[chartView] > 0);
  const maxVal = Math.max(1, ...chartSeries.map((d) => d[chartView]));

  const primaryKpis = [
    {
      title: 'Registered Users',
      value: safeStats.totalUsers.toLocaleString(),
      sub: `${safeStats.totalCustomers} customers · ${safeStats.totalStaff} staff`,
      icon: Users,
      color: 'bg-emerald-500/10 text-emerald-700 border-emerald-200',
      target: 'admin-users' as AdminModule
    },
    {
      title: 'Sellers / Vendors',
      value: safeStats.totalVendors.toLocaleString(),
      sub: `${safeStats.pendingVendors} pending approval`,
      icon: Store,
      color: 'bg-indigo-500/10 text-indigo-700 border-indigo-200',
      target: 'vendors' as AdminModule
    },
    {
      title: 'Resellers',
      value: safeStats.totalResellers.toLocaleString(),
      sub: 'Partner network accounts',
      icon: Share2,
      color: 'bg-amber-500/10 text-amber-700 border-amber-200',
      target: 'resellers' as AdminModule
    },
    {
      title: 'Delivery Personnel',
      value: safeStats.totalDeliveryMen.toLocaleString(),
      sub:
        deliveryPerformance?.successRate !== null && deliveryPerformance?.successRate !== undefined
          ? `${deliveryPerformance.successRate}% delivery success`
          : `${deliveryPerformance?.active || 0} active tasks`,
      icon: Bike,
      color: 'bg-sky-500/10 text-sky-700 border-sky-200',
      target: 'delivery-men' as AdminModule
    },
    {
      title: 'Products Listed',
      value: safeStats.totalProducts.toLocaleString(),
      sub: `${safeStats.pendingProducts} pending review`,
      icon: Package,
      color: 'bg-purple-500/10 text-purple-700 border-purple-200',
      target: 'products' as AdminModule
    },
    {
      title: 'Total Orders',
      value: safeStats.totalOrders.toLocaleString(),
      sub: `${safeStats.orderStatusCounts.pending} pending · ${safeStats.orderStatusCounts.delivered} completed`,
      icon: ShoppingCart,
      color: 'bg-blue-500/10 text-blue-700 border-blue-200',
      target: 'orders' as AdminModule
    }
  ];

  const financialKpis = [
    {
      title: 'Gross Sales (GMV)',
      value: `৳${safeStats.totalRevenue.toLocaleString()}`,
      sub: 'Verified database order total',
      icon: DollarSign,
      target: 'reports' as AdminModule
    },
    {
      title: 'Platform Revenue',
      value: `৳${safeStats.platformCommission.toLocaleString()}`,
      sub: `Verified payments: ৳${verifiedPaymentsTotal.toLocaleString()} (${verifiedTransactionsCount})`,
      icon: Percent,
      target: 'commissions' as AdminModule
    },
    {
      title: 'Ecosystem Payouts & Earnings',
      value: `৳${Number(safeStats.sellerEarningsTotal || 0).toLocaleString()}`,
      sub: `Resellers ৳${Number(safeStats.resellerEarningsTotal || 0).toLocaleString()} · Delivery ৳${Number(safeStats.deliveryPaymentsTotal || 0).toLocaleString()}`,
      icon: ShieldCheck,
      target: 'payments' as AdminModule
    },
    {
      title: 'Pending Tasks & Alerts',
      value: (
        safeStats.pendingVendors +
        safeStats.pendingProducts +
        safeStats.pendingVerifications +
        safeStats.pendingWithdrawals +
        (safeStats.lowStockProducts || 0) +
        (safeStats.openTickets || 0) +
        (safeStats.refundRequestsCount || 0)
      ).toLocaleString(),
      sub: `${safeStats.lowStockProducts || 0} low stock · ${safeStats.openTickets || 0} tickets · ${safeStats.refundRequestsCount || 0} refunds`,
      icon: Clock,
      target: 'support' as AdminModule
    }
  ];

  const orderFunnel = [
    { status: 'Pending Review', count: safeStats.orderStatusCounts.pending, color: 'bg-amber-500' },
    { status: 'Confirmed', count: safeStats.orderStatusCounts.confirmed, color: 'bg-blue-600' },
    { status: 'Processing', count: safeStats.orderStatusCounts.processing, color: 'bg-indigo-600' },
    { status: 'Shipped / In Transit', count: safeStats.orderStatusCounts.shipped, color: 'bg-purple-600' },
    { status: 'Delivered', count: safeStats.orderStatusCounts.delivered, color: 'bg-emerald-600' },
    { status: 'Cancelled / Returned', count: safeStats.orderStatusCounts.cancelled, color: 'bg-rose-500' }
  ];

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>
              <strong>Failed to load platform metrics:</strong> {error}
            </span>
          </div>
          {onRetry && (
            <button
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Retry
            </button>
          )}
        </div>
      )}

      {/* 1. Primary Ecosystem Role & Volume KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {primaryKpis.map((kpi, idx) => {
          const Icon = kpi.icon;
          if (isLoading) {
            return (
              <div key={idx} className="glass-primary p-4 rounded-2xl border border-neutral-200 animate-pulse">
                <div className="w-8 h-8 rounded-xl bg-neutral-100 mb-3" />
                <div className="w-16 h-3 bg-neutral-100 rounded mb-2" />
                <div className="w-24 h-6 bg-neutral-200 rounded" />
              </div>
            );
          }

          return (
            <button
              type="button"
              key={idx}
              onClick={() => onNavigate(kpi.target)}
              className="text-left glass-primary p-4 rounded-2xl border border-neutral-200/90 shadow-2xs hover:shadow-sm hover:border-[#FFC107]/60 transition-all flex flex-col justify-between"
            >
              <div className="flex items-center justify-between mb-3 w-full">
                <span className="text-xs font-bold text-neutral-500 truncate">{kpi.title}</span>
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center border ${kpi.color}`}>
                  <Icon size={16} />
                </div>
              </div>
              <div>
                <div className="text-xl font-black text-neutral-900 tracking-tight">{kpi.value}</div>
                <div className="mt-1.5 text-[11px] font-medium text-neutral-500 truncate">{kpi.sub}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* 2. Financial & Governance KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {financialKpis.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <button
              type="button"
              key={idx}
              onClick={() => onNavigate(kpi.target)}
              className="text-left glass-secondary p-4 rounded-2xl border border-neutral-200/90 hover:border-[#FFC107]/60 transition-all flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">{kpi.title}</p>
                <p className="text-xl font-black text-neutral-900 mt-1">{isLoading ? '...' : kpi.value}</p>
                <p className="text-[11px] text-neutral-500 mt-0.5 truncate">{kpi.sub}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[#FFC107]/15 border border-[#FFC107]/40 text-amber-700 flex items-center justify-center shrink-0">
                <Icon size={18} />
              </div>
            </button>
          );
        })}
      </div>

      {/* 3. Real 7-Day Activity Chart & Order Lifecycle Funnel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-primary p-5 md:p-6 rounded-2xl border border-neutral-200/90 shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div>
              <h2 className="text-sm font-black text-neutral-900 uppercase tracking-wider">
                7-Day Platform Order & Revenue Activity
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5 font-medium">
                Live database aggregations from completed and active orders
              </p>
            </div>

            <div className="flex items-center bg-neutral-100 p-1 rounded-xl text-xs font-bold text-neutral-600">
              {(['revenue', 'orders'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setChartView(m)}
                  className={`px-3 py-1 rounded-lg capitalize transition-all ${
                    chartView === m ? 'bg-white text-neutral-900 shadow-2xs' : 'hover:text-neutral-900'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {!hasChartData ? (
            <div className="h-56 flex flex-col items-center justify-center text-center border border-dashed border-neutral-200 rounded-2xl bg-neutral-50/50 px-4">
              <ShoppingCart className="w-8 h-8 text-neutral-300 mb-2" />
              <p className="text-sm font-bold text-neutral-700">No order activity in the last 7 days</p>
              <p className="text-xs text-neutral-500 mt-1 max-w-sm">
                Real sales totals and daily order volume will automatically plot here as customer orders are placed.
              </p>
            </div>
          ) : (
            <div className="h-56 flex items-end justify-between gap-2 pt-6 px-2 border-b border-neutral-100">
              {chartSeries.map((pt) => {
                const val = pt[chartView];
                const heightPercent = val > 0 ? Math.max((val / maxVal) * 100, 8) : 2;
                return (
                  <div key={pt.date} className="flex-1 flex flex-col items-center gap-2 group h-full justify-end">
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity text-[10px] font-bold px-2 py-1 bg-neutral-900 text-white rounded-md shadow-lg pointer-events-none whitespace-nowrap mb-1">
                      {chartView === 'orders' ? `${val} orders` : `৳${val.toLocaleString()}`}
                    </div>
                    <div
                      style={{ height: `${heightPercent}%` }}
                      className={`w-full max-w-[42px] rounded-t-xl transition-all duration-300 ${
                        val === 0
                          ? 'bg-neutral-200'
                          : chartView === 'revenue'
                          ? 'bg-[#FFC107]'
                          : 'bg-neutral-800'
                      }`}
                    />
                    <span className="text-[11px] font-bold text-neutral-500 pt-2">{pt.label}</span>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-between pt-4 text-xs font-semibold text-neutral-500">
            <span>Source: Live PostgreSQL Order Ledger</span>
            <button
              onClick={() => onNavigate('reports')}
              className="text-amber-700 hover:text-amber-800 font-bold flex items-center gap-1"
            >
              Full Reports <ArrowRight size={14} />
            </button>
          </div>
        </div>

        {/* Real Order Lifecycle Funnel */}
        <div className="glass-primary p-5 md:p-6 rounded-2xl border border-neutral-200/90 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-black text-neutral-900 uppercase tracking-wider">
                Order Lifecycle
              </h2>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                Live Counts
              </span>
            </div>

            <div className="space-y-2.5">
              {orderFunnel.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-neutral-50 border border-neutral-100"
                >
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${item.color}`} />
                    <span className="font-semibold text-neutral-700">{item.status}</span>
                  </div>
                  <span className="font-black font-mono text-neutral-900 bg-white px-2.5 py-0.5 rounded-lg border border-neutral-200">
                    {item.count}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-neutral-100 mt-4">
            <button
              onClick={() => onNavigate('orders')}
              className="w-full py-2.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
            >
              <span>Manage All Orders</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* 4. Top Vendors & Recent Orders (Honest Empty States — ZERO Fake Fallbacks) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="glass-primary p-5 md:p-6 rounded-2xl border border-neutral-200/90 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-black text-neutral-900 uppercase tracking-wider">
                Registered Vendors
              </h2>
              <p className="text-[11px] text-neutral-500 font-medium">Real stores ordered by gross revenue</p>
            </div>
            <button
              onClick={() => onNavigate('vendors')}
              className="text-xs font-bold text-amber-700 hover:text-amber-800"
            >
              View All
            </button>
          </div>

          {topVendors.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-neutral-200 rounded-xl bg-neutral-50/50">
              <Store className="w-7 h-7 text-neutral-300 mx-auto mb-2" />
              <p className="text-xs font-bold text-neutral-700">No vendor stores yet</p>
              <p className="text-[11px] text-neutral-500 mt-1">
                Approved seller stores will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {[...topVendors]
                .sort((a, b) => b.revenue - a.revenue)
                .slice(0, 5)
                .map((v, i) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between p-3 rounded-xl border border-neutral-100 hover:border-neutral-200 hover:bg-neutral-50/60 transition-all text-xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-neutral-900 text-[#FFC107] font-black flex items-center justify-center text-xs shrink-0">
                        {i + 1}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-neutral-900 truncate">{v.storeName}</div>
                        <div className="text-[11px] text-neutral-400 truncate">
                          {v.ownerName} • {v.productsCount} items
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0 ml-2">
                      <div className="font-black text-neutral-900">৳{v.revenue.toLocaleString()}</div>
                      <div className="text-[10px] text-neutral-500 font-semibold">{v.status}</div>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-2 glass-primary p-5 md:p-6 rounded-2xl border border-neutral-200/90 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-black text-neutral-900 uppercase tracking-wider">
                Recent Orders
              </h2>
              <p className="text-[11px] text-neutral-500 font-medium">Latest verified customer orders</p>
            </div>
            <button
              onClick={() => onNavigate('orders')}
              className="text-xs font-bold text-amber-700 hover:text-amber-800 flex items-center gap-1"
            >
              Order Central <ArrowRight size={14} />
            </button>
          </div>

          {recentOrders.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-neutral-200 rounded-xl bg-neutral-50/50">
              <ShoppingCart className="w-7 h-7 text-neutral-300 mx-auto mb-2" />
              <p className="text-xs font-bold text-neutral-700">No orders placed yet</p>
              <p className="text-[11px] text-neutral-500 mt-1">
                Customer marketplace and POS orders will appear here in real time.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-neutral-100 text-[11px] font-bold text-neutral-400 uppercase tracking-wider">
                    <th className="pb-3 font-semibold">Order ID</th>
                    <th className="pb-3 font-semibold">Customer</th>
                    <th className="pb-3 font-semibold">Store</th>
                    <th className="pb-3 font-semibold text-right">Amount</th>
                    <th className="pb-3 font-semibold text-center">Status</th>
                    <th className="pb-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {recentOrders.slice(0, 6).map((o) => {
                    const statusColors: Record<string, string> = {
                      PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
                      CONFIRMED: 'bg-blue-50 text-blue-700 border-blue-200',
                      PROCESSING: 'bg-indigo-50 text-indigo-700 border-indigo-200',
                      SHIPPED: 'bg-purple-50 text-purple-700 border-purple-200',
                      DELIVERED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                      CANCELLED: 'bg-rose-50 text-rose-700 border-rose-200'
                    };

                    return (
                      <tr key={o.id} className="hover:bg-neutral-50/70 transition-colors">
                        <td className="py-3 font-mono font-bold text-neutral-900">
                          #{o.id.slice(0, 8).toUpperCase()}
                        </td>
                        <td className="py-3 font-medium text-neutral-700">{o.customerName}</td>
                        <td className="py-3 text-neutral-500">{o.storeName}</td>
                        <td className="py-3 text-right font-black text-neutral-900">
                          ৳{o.total.toLocaleString()}
                        </td>
                        <td className="py-3 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              statusColors[o.status] || 'bg-neutral-100 text-neutral-600'
                            }`}
                          >
                            {o.status}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <button
                            onClick={() => onNavigate('orders')}
                            className="p-1 rounded-lg hover:bg-neutral-200 text-neutral-500 hover:text-neutral-900 transition-colors"
                            title="Inspect Order"
                          >
                            <Eye size={15} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
