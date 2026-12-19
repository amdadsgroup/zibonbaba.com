'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  Share2,
  Copy,
  Check,
  RefreshCw,
  FileSpreadsheet,
  Download,
  Bell,
  Users,
  Wallet,
  ExternalLink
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
// 1. REFERRAL LINKS, ATTRIBUTION & COMMISSION LEDGER MODULE
// ---------------------------------------------------------------------------
export function ResellerReferralsModule() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/reseller/referrals', { headers: authHeaders() });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load referral data');
      setData(json);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const copyText = (key: string, text: string) => {
    if (typeof window === 'undefined') return;
    navigator.clipboard?.writeText(text);
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 2200);
  };

  if (loading) return <DashboardLoadingState label="Loading referral links and commission ledger..." />;
  if (error) return <DashboardErrorState message={error} onRetry={load} />;

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://zibonbaba.vercel.app';
  const code = data?.referralCode || '';
  const generalLink = code ? `${origin}/customer/auth?mode=register&ref=${encodeURIComponent(code)}` : '';
  const summary = data?.summary || {
    referredCustomers: 0,
    sharedProductsCount: 0,
    pendingCommission: 0,
    approvedCommission: 0,
    reversedCommission: 0
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <GlassStatCard label="Attributed Referrals" value={summary.referredCustomers} icon={<Users className="w-4 h-4 text-amber-600" />} />
        <GlassStatCard label="Shared Catalog Items" value={summary.sharedProductsCount} icon={<Share2 className="w-4 h-4 text-blue-600" />} />
        <GlassStatCard label="Pending Commission" value={`৳${Number(summary.pendingCommission).toLocaleString()}`} icon={<Wallet className="w-4 h-4 text-amber-500" />} />
        <GlassStatCard label="Approved Commission" value={`৳${Number(summary.approvedCommission).toLocaleString()}`} icon={<Check className="w-4 h-4 text-emerald-600" />} />
      </div>

      {/* General Referral Link */}
      <GlassCard
        title="Your Reseller Referral Identity"
        subtitle="Share your unique registration or product links to attribute genuine marketplace sales."
        action={
          <GlassButton variant="secondary" onClick={load} className="text-xs px-3 py-1.5">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </GlassButton>
        }
      >
        {code ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="px-4 py-2 rounded-xl bg-amber-50 border border-amber-200 font-mono font-black text-sm text-amber-900">
                {code}
              </span>
              <GlassButton variant="primary" onClick={() => copyText('general', generalLink)} className="text-xs">
                {copiedId === 'general' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copiedId === 'general' ? 'Copied Link!' : 'Copy General Referral Link'}
              </GlassButton>
            </div>
            <p className="text-xs font-mono text-gray-500 break-all bg-white/75 border border-gray-200/70 rounded-xl p-2.5">
              {generalLink}
            </p>
          </div>
        ) : (
          <GlassEmptyState
            title="No Referral Code Assigned Yet"
            description="Your reseller referral code will appear here once provisioned by the platform."
          />
        )}
      </GlassCard>

      {/* Product-Specific Referral Links */}
      <GlassCard
        title="Product-Specific Referral Links"
        subtitle="Generate direct product promotion links from your active reseller catalog."
      >
        {!data?.sharedProducts || data.sharedProducts.length === 0 ? (
          <GlassEmptyState
            title="No Products in Your Reseller Catalog Yet"
            description="Add eligible products from the Product Marketplace tab to generate shareable product links."
          />
        ) : (
          <GlassTable>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-gray-200 text-left text-[11px] text-gray-500 uppercase">
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4">Base Price</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Share Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {data.sharedProducts.map((sp: any) => {
                  const prodLink = `${origin}/product/${sp.productId}${code ? `?ref=${encodeURIComponent(code)}` : ''}`;
                  return (
                    <tr key={sp.id} className="hover:bg-white/60">
                      <td className="py-3 px-4 font-bold text-[#1F2937]">{sp.name}</td>
                      <td className="py-3 px-4 font-semibold">৳{Number(sp.basePrice).toLocaleString()}</td>
                      <td className="py-3 px-4"><GlassBadge tone="success">{sp.status}</GlassBadge></td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <GlassButton
                            variant="secondary"
                            onClick={() => copyText(sp.id, prodLink)}
                            className="text-[11px] px-3 py-1"
                          >
                            {copiedId === sp.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            {copiedId === sp.id ? 'Copied' : 'Copy Link'}
                          </GlassButton>
                          <a
                            href={prodLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 rounded-lg bg-white border border-gray-200 text-gray-600 hover:text-[#1F2937]"
                            title="Open product page"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </GlassTable>
        )}
      </GlassCard>

      {/* Attributed Referrals Table */}
      <GlassCard
        title="Attributed Referral Orders"
        subtitle="Privacy-protected record of orders attributed to your referral code."
      >
        {!data?.attributions || data.attributions.length === 0 ? (
          <GlassEmptyState
            title="No Attributed Referrals Yet"
            description="When referred shoppers complete eligible orders, attributions will appear here."
          />
        ) : (
          <GlassTable>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-gray-200 text-left text-[11px] text-gray-500 uppercase">
                  <th className="py-3 px-4">Order ID</th>
                  <th className="py-3 px-4">Customer Ref</th>
                  <th className="py-3 px-4">Source</th>
                  <th className="py-3 px-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {data.attributions.map((a: any) => (
                  <tr key={a.id} className="hover:bg-white/60">
                    <td className="py-3 px-4 font-mono">{a.orderId.slice(0, 10)}</td>
                    <td className="py-3 px-4 font-semibold">{a.customerRef}</td>
                    <td className="py-3 px-4"><GlassBadge tone="primary">{a.source}</GlassBadge></td>
                    <td className="py-3 px-4 text-gray-500">{new Date(a.createdAt).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </GlassTable>
        )}
      </GlassCard>

      {/* Immutable Commission Ledger */}
      <GlassCard
        title="Reseller Commission Ledger"
        subtitle="Authoritative server-calculated earnings, settlements, and refund adjustments."
      >
        {!data?.commissionLedger || data.commissionLedger.length === 0 ? (
          <GlassEmptyState
            title="No Commission Ledger Entries Yet"
            description="Commissions are recorded strictly from genuine completed eligible sales."
          />
        ) : (
          <GlassTable>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-gray-200 text-left text-[11px] text-gray-500 uppercase">
                  <th className="py-3 px-4">Transaction ID</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {data.commissionLedger.map((e: any) => (
                  <tr key={e.id} className="hover:bg-white/60">
                    <td className="py-3 px-4 font-mono">{e.transactionId}</td>
                    <td className="py-3 px-4 font-semibold">{e.category.replace(/_/g, ' ')}</td>
                    <td className="py-3 px-4">{e.entryType}</td>
                    <td className="py-3 px-4 font-bold text-emerald-700">৳{Number(e.amount).toFixed(2)}</td>
                    <td className="py-3 px-4"><GlassBadge tone="neutral">{e.status}</GlassBadge></td>
                    <td className="py-3 px-4 text-gray-500">{new Date(e.createdAt).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </GlassTable>
        )}
      </GlassCard>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. RESELLER REPORTS & CSV EXPORT MODULE
// ---------------------------------------------------------------------------
export function ResellerReportsModule({
  orders,
  withdrawals
}: {
  orders: any[];
  withdrawals: any[];
}) {
  const exportOrders = () => {
    downloadCsv(
      `zibonbaba-reseller-orders-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Order ID', 'Date', 'Status', 'Base Amount (BDT)', 'Selling Amount (BDT)', 'Profit (BDT)'],
      orders.map((o) => [
        o.orderId || o.id,
        new Date(o.createdAt || o.date).toISOString().slice(0, 10),
        o.status,
        o.baseAmount,
        o.sellingAmount,
        o.resellerProfit ?? o.profit ?? 0
      ])
    );
  };

  const exportWithdrawals = () => {
    downloadCsv(
      `zibonbaba-reseller-payouts-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Request ID', 'Date', 'Method', 'Amount (BDT)', 'Status'],
      withdrawals.map((w) => [
        w.id,
        new Date(w.createdAt || w.date).toISOString().slice(0, 10),
        w.method || 'Bank/MFS',
        w.amount,
        w.status
      ])
    );
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 animate-fade-in">
      <GlassCard title="Reseller Sales & Orders CSV" subtitle={`${orders.length} attributed orders available.`}>
        <p className="text-xs text-gray-500 mb-4">
          Download your complete reseller order history, selling amounts, base prices, and profit breakdown.
        </p>
        <GlassButton variant="primary" onClick={exportOrders} className="w-full text-xs">
          <Download className="w-4 h-4" /> Export Orders CSV
        </GlassButton>
      </GlassCard>

      <GlassCard title="Payouts & Withdrawals CSV" subtitle={`${withdrawals.length} payout records available.`}>
        <p className="text-xs text-gray-500 mb-4">
          Download your complete withdrawal requests, payout methods, amounts, and settlement statuses.
        </p>
        <GlassButton variant="primary" onClick={exportWithdrawals} className="w-full text-xs">
          <FileSpreadsheet className="w-4 h-4" /> Export Payouts CSV
        </GlassButton>
      </GlassCard>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3. RESELLER NOTIFICATION CENTER MODULE
// ---------------------------------------------------------------------------
export function ResellerNotificationsModule() {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/reseller/notifications', { headers: authHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load notifications');
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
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
      await fetch('/api/reseller/notifications', {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify(id ? { id } : { markAllRead: true })
      });
      await load();
    } catch (_) {}
  };

  if (loading) return <DashboardLoadingState label="Loading reseller notifications..." />;
  if (error) return <DashboardErrorState message={error} onRetry={load} />;

  return (
    <GlassCard
      title={`Reseller Notifications (${unreadCount} Unread)`}
      subtitle="Genuine order, attribution, commission, and payout alerts."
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
          title="No Notifications Yet"
          description="You will be notified here when referred orders, commissions, or payout updates occur."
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
  );
}
