'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  Boxes,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Users,
  Star,
  FileSpreadsheet,
  Download,
  Bell,
  Check,
  Search
} from 'lucide-react';
import {
  GlassCard,
  GlassStatCard,
  GlassTable,
  GlassBadge,
  GlassButton,
  GlassEmptyState,
  DashboardLoadingState,
  DashboardErrorState
} from '@/components/ui/glass';

function authHeaders() {
  const token = typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
}

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

// ---------------------------------------------------------------------------
// 1. INVENTORY MANAGEMENT MODULE (Variant-level stock + audited adjustments)
// ---------------------------------------------------------------------------
export function SellerInventoryModule({ onStockUpdated }: { onStockUpdated?: () => void }) {
  const [items, setItems] = useState<any[]>([]);
  const [summary, setSummary] = useState({ totalSkus: 0, totalUnits: 0, lowStockCount: 0, outOfStockCount: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'ALL' | 'LOW_STOCK' | 'OUT_OF_STOCK'>('ALL');
  const [search, setSearch] = useState('');
  const [editingVariantId, setEditingVariantId] = useState<string | null>(null);
  const [editQty, setEditQty] = useState('');
  const [editReorder, setEditReorder] = useState('10');
  const [editReason, setEditReason] = useState('Manual restock');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/seller/inventory', { headers: authHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load inventory');
      setItems(data.items || []);
      setSummary(data.summary || { totalSkus: 0, totalUnits: 0, lowStockCount: 0, outOfStockCount: 0 });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaveStock = async (variantId: string) => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/seller/inventory', {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({
          variantId,
          quantity: Number(editQty),
          reorderPoint: Number(editReorder),
          reason: editReason
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to adjust stock');
      setNotice(`Stock updated from ${data.previousQuantity} to ${data.updatedQuantity}.`);
      setEditingVariantId(null);
      await load();
      onStockUpdated?.();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const filtered = items.filter((item) => {
    const matchesStatus = filter === 'ALL' || item.stockStatus === filter;
    const q = search.trim().toLowerCase();
    const matchesQuery =
      !q || item.productName.toLowerCase().includes(q) || item.sku.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <GlassStatCard label="Total SKUs" value={summary.totalSkus} icon={<Boxes className="w-4 h-4 text-amber-600" />} />
        <GlassStatCard label="Units in Stock" value={summary.totalUnits} icon={<CheckCircle2 className="w-4 h-4 text-emerald-600" />} />
        <GlassStatCard label="Low Stock Alerts" value={summary.lowStockCount} icon={<AlertTriangle className="w-4 h-4 text-amber-500" />} />
        <GlassStatCard label="Out of Stock" value={summary.outOfStockCount} icon={<AlertTriangle className="w-4 h-4 text-red-500" />} />
      </div>

      {error && <DashboardErrorState message={error} onRetry={load} />}
      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
          {notice}
        </div>
      )}

      <GlassCard
        title="Variant-Level Stock Control"
        subtitle="Every stock adjustment is atomically persisted and recorded in the audit log."
        action={
          <GlassButton variant="secondary" onClick={load} className="text-xs px-3 py-1.5">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </GlassButton>
        }
      >
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by product name or SKU..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full glass-input rounded-xl pl-9 pr-3 py-2 text-xs text-[#1F2937]"
            />
          </div>
          <div className="flex gap-1.5">
            {(['ALL', 'LOW_STOCK', 'OUT_OF_STOCK'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilter(st)}
                className={`px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                  filter === st
                    ? 'bg-[#FFC107] text-[#1F2937]'
                    : 'bg-white/80 border border-gray-200 text-gray-600 hover:bg-white'
                }`}
              >
                {st.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <DashboardLoadingState label="Loading store inventory..." />
        ) : filtered.length === 0 ? (
          <GlassEmptyState
            title="No Inventory SKUs Found"
            description="Add products in the Products tab to manage variant-level stock and reorder thresholds."
          />
        ) : (
          <GlassTable>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-gray-200 text-left text-[11px] text-gray-500 uppercase">
                  <th className="py-3 px-4">Product / SKU</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Quantity</th>
                  <th className="py-3 px-4">Reorder Point</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Adjust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map((item) => {
                  const isEditing = editingVariantId === item.variantId;
                  return (
                    <tr key={item.variantId} className="hover:bg-white/60">
                      <td className="py-3 px-4">
                        <p className="font-bold text-[#1F2937]">{item.productName}</p>
                        <p className="font-mono text-[10px] text-gray-500">{item.sku}</p>
                      </td>
                      <td className="py-3 px-4 text-gray-600">{item.category}</td>
                      <td className="py-3 px-4 font-black text-[#1F2937]">
                        {isEditing ? (
                          <input
                            type="number"
                            min="0"
                            value={editQty}
                            onChange={(e) => setEditQty(e.target.value)}
                            className="w-20 glass-input rounded-lg px-2 py-1 text-xs"
                          />
                        ) : (
                          item.quantity
                        )}
                      </td>
                      <td className="py-3 px-4 text-gray-600">
                        {isEditing ? (
                          <input
                            type="number"
                            min="0"
                            value={editReorder}
                            onChange={(e) => setEditReorder(e.target.value)}
                            className="w-20 glass-input rounded-lg px-2 py-1 text-xs"
                          />
                        ) : (
                          item.reorderPoint
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <GlassBadge
                          tone={
                            item.stockStatus === 'IN_STOCK'
                              ? 'success'
                              : item.stockStatus === 'LOW_STOCK'
                              ? 'warning'
                              : 'danger'
                          }
                        >
                          {item.stockStatus.replace('_', ' ')}
                        </GlassBadge>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1.5">
                            <input
                              type="text"
                              value={editReason}
                              onChange={(e) => setEditReason(e.target.value)}
                              placeholder="Reason"
                              className="w-28 glass-input rounded-lg px-2 py-1 text-[11px]"
                            />
                            <GlassButton
                              variant="primary"
                              disabled={saving}
                              onClick={() => handleSaveStock(item.variantId)}
                              className="text-[11px] px-2.5 py-1"
                            >
                              Save
                            </GlassButton>
                            <GlassButton
                              variant="ghost"
                              onClick={() => setEditingVariantId(null)}
                              className="text-[11px] px-2 py-1"
                            >
                              Cancel
                            </GlassButton>
                          </div>
                        ) : (
                          <GlassButton
                            variant="secondary"
                            onClick={() => {
                              setEditingVariantId(item.variantId);
                              setEditQty(String(item.quantity));
                              setEditReorder(String(item.reorderPoint));
                            }}
                            className="text-[11px] px-3 py-1"
                          >
                            Update Stock
                          </GlassButton>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </GlassTable>
        )}
      </GlassCard>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. CUSTOMERS & PRODUCT REVIEWS MODULE (Privacy-protected store view)
// ---------------------------------------------------------------------------
export function SellerCustomersReviewsModule() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/seller/customers-reviews', { headers: authHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load customers & reviews');
      setCustomers(data.customers || []);
      setReviews(data.reviews || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <DashboardLoadingState label="Loading customers and product reviews..." />;
  if (error) return <DashboardErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6 animate-fade-in">
      <GlassCard
        title={`Store Customers (${customers.length})`}
        subtitle="Privacy-protected buyer summaries scoped strictly to orders placed in your store."
      >
        {customers.length === 0 ? (
          <GlassEmptyState
            title="No Customers Yet"
            description="When shoppers purchase products from your store, their order summaries will appear here."
            icon={<Users className="w-6 h-6" />}
          />
        ) : (
          <GlassTable>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-gray-200 text-left text-[11px] text-gray-500 uppercase">
                  <th className="py-3 px-4">Buyer Reference</th>
                  <th className="py-3 px-4">Orders</th>
                  <th className="py-3 px-4">Total Spent</th>
                  <th className="py-3 px-4">Last Status</th>
                  <th className="py-3 px-4">Last Order</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {customers.map((c, idx) => (
                  <tr key={idx} className="hover:bg-white/60">
                    <td className="py-3 px-4 font-mono font-bold text-[#1F2937]">{c.customerRef}</td>
                    <td className="py-3 px-4 font-semibold">{c.orderCount}</td>
                    <td className="py-3 px-4 font-bold text-emerald-700">৳{Number(c.totalSpent).toLocaleString()}</td>
                    <td className="py-3 px-4"><GlassBadge tone="neutral">{c.lastStatus}</GlassBadge></td>
                    <td className="py-3 px-4 text-gray-500">{new Date(c.lastOrderDate).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </GlassTable>
        )}
      </GlassCard>

      <GlassCard
        title={`Product Reviews (${reviews.length})`}
        subtitle="Verified customer ratings and feedback for your published catalog."
      >
        {reviews.length === 0 ? (
          <GlassEmptyState
            title="No Product Reviews Yet"
            description="Genuine customer reviews on your store's products will appear here."
            icon={<Star className="w-6 h-6" />}
          />
        ) : (
          <div className="space-y-3">
            {reviews.map((r) => (
              <div key={r.id} className="p-4 rounded-xl bg-white/75 border border-gray-200/70 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#1F2937]">{r.productName}</p>
                  <span className="text-xs font-black text-amber-600">{'★'.repeat(r.rating)} ({r.rating}/5)</span>
                </div>
                <p className="text-xs text-gray-600">{r.comment}</p>
                <p className="text-[10px] text-gray-400">
                  By {r.reviewerName} · {new Date(r.createdAt).toLocaleDateString()}
                </p>
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3. SELLER REPORTS & CSV EXPORT MODULE (100% Real Seller DB Data)
// ---------------------------------------------------------------------------
export function SellerReportsModule({
  orders,
  products,
  commissionSummary
}: {
  orders: any[];
  products: any[];
  commissionSummary: any;
}) {
  const handleExportOrders = () => {
    downloadCsv(
      `zibonbaba-seller-orders-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Order ID', 'Date', 'Status', 'Subtotal (BDT)', 'Total (BDT)', 'Platform Fee (BDT)', 'Seller Payout (BDT)'],
      orders.map((o) => [
        o.id,
        new Date(o.date).toISOString().slice(0, 10),
        o.status,
        o.subTotal,
        o.total,
        o.platformFee,
        o.sellerPayout
      ])
    );
  };

  const handleExportProducts = () => {
    downloadCsv(
      `zibonbaba-seller-products-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Product ID', 'Name', 'SKU', 'Category', 'Price (BDT)', 'Stock', 'Status'],
      products.map((p) => [p.id, p.name, p.sku, p.category, p.price, p.stock, p.status])
    );
  };

  const handleExportEarnings = () => {
    const s = commissionSummary || {
      totalOrders: orders.length,
      deliveredOrders: 0,
      grossSales: 0,
      commissionRate: 0,
      commissionAmount: 0,
      refundDeductions: 0,
      netVendorEarnings: 0,
      pendingSettlement: 0,
      paidSettlement: 0
    };
    downloadCsv(
      `zibonbaba-seller-earnings-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Metric', 'Value'],
      [
        ['Total Orders', s.totalOrders],
        ['Delivered Orders', s.deliveredOrders],
        ['Gross Sales (BDT)', s.grossSales],
        ['Commission Rate (%)', s.commissionRate],
        ['Commission Deducted (BDT)', s.commissionAmount],
        ['Refund Deductions (BDT)', s.refundDeductions],
        ['Net Vendor Earnings (BDT)', s.netVendorEarnings],
        ['Pending Settlement (BDT)', s.pendingSettlement],
        ['Paid Settlement (BDT)', s.paidSettlement]
      ]
    );
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-5 animate-fade-in">
      <GlassCard title="Orders & Sales Report" subtitle={`${orders.length} store orders ready for export.`}>
        <p className="text-xs text-gray-500 mb-4">
          Export complete order breakdown including subtotal, total, platform commission fee, and net payout per order.
        </p>
        <GlassButton variant="primary" onClick={handleExportOrders} className="w-full text-xs">
          <Download className="w-4 h-4" /> Download Orders CSV
        </GlassButton>
      </GlassCard>

      <GlassCard title="Catalog & Inventory Report" subtitle={`${products.length} store products ready for export.`}>
        <p className="text-xs text-gray-500 mb-4">
          Export current product catalog, SKUs, categories, pricing, live stock quantities, and approval statuses.
        </p>
        <GlassButton variant="primary" onClick={handleExportProducts} className="w-full text-xs">
          <FileSpreadsheet className="w-4 h-4" /> Download Inventory CSV
        </GlassButton>
      </GlassCard>

      <GlassCard title="Earnings & Commission Report" subtitle="Authoritative server-calculated settlement summary.">
        <p className="text-xs text-gray-500 mb-4">
          Export gross delivered sales, platform commission rate, deductions, net earnings, and settlement balances.
        </p>
        <GlassButton variant="primary" onClick={handleExportEarnings} className="w-full text-xs">
          <Download className="w-4 h-4" /> Download Earnings CSV
        </GlassButton>
      </GlassCard>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 4. SELLER NOTIFICATION CENTER MODULE (Live DB Notifications + Read Actions)
// ---------------------------------------------------------------------------
export function SellerNotificationsModule() {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pendingOrdersCount, setPendingOrdersCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/seller/notifications', { headers: authHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load notifications');
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
      setPendingOrdersCount(data.pendingOrdersCount || 0);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (id?: string) => {
    try {
      await fetch('/api/seller/notifications', {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify(id ? { id } : { markAllRead: true })
      });
      await load();
    } catch (_) {}
  };

  if (loading) return <DashboardLoadingState label="Loading notifications..." />;
  if (error) return <DashboardErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-5 animate-fade-in">
      {pendingOrdersCount > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-center justify-between">
          <span>You have {pendingOrdersCount} pending order(s) waiting for confirmation.</span>
          <GlassBadge tone="warning">Action Needed</GlassBadge>
        </div>
      )}

      <GlassCard
        title={`Seller Notification Center (${unreadCount} Unread)`}
        subtitle="Real-time operational alerts for orders, product approvals, stock, and settlements."
        action={
          unreadCount > 0 ? (
            <GlassButton variant="secondary" onClick={() => markRead()} className="text-xs px-3 py-1.5">
              <Check className="w-3.5 h-3.5" /> Mark All Read
            </GlassButton>
          ) : null
        }
      >
        {notifications.length === 0 ? (
          <GlassEmptyState
            title="All Caught Up"
            description="No notifications have been generated for your seller account yet."
            icon={<Bell className="w-6 h-6" />}
          />
        ) : (
          <div className="space-y-2.5">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`p-4 rounded-xl border flex items-start justify-between gap-3 ${
                  n.isRead ? 'bg-white/60 border-gray-200/70' : 'bg-amber-50/60 border-amber-200'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-bold text-[#1F2937]">{n.title}</p>
                    {!n.isRead && <GlassBadge tone="primary">New</GlassBadge>}
                  </div>
                  <p className="text-xs text-gray-600">{n.body}</p>
                  <p className="text-[10px] text-gray-400">{new Date(n.createdAt).toLocaleString()}</p>
                </div>
                {!n.isRead && (
                  <GlassButton variant="ghost" onClick={() => markRead(n.id)} className="text-[11px] px-2.5 py-1 shrink-0">
                    Mark Read
                  </GlassButton>
                )}
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    </div>
  );
}
