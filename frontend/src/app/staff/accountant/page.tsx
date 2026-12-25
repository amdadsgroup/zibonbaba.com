'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  DollarSign,
  CreditCard,
  RefreshCcw,
  FileText,
  BookOpen,
  CheckCircle2,
  Clock,
  RefreshCw,
  AlertCircle,
  Wallet
} from 'lucide-react';

export default function AccountantDashboard() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [overview, setOverview] = useState<any>(null);
  const [ledgerSummary, setLedgerSummary] = useState<Record<string, any>>({});
  const [withdrawals, setWithdrawals] = useState<any[]>([]);
  const [activeFilter, setActiveFilter] = useState('ALL');

  const loadFinance = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null;
      const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
      const [statsRes, ledgerRes, withdrawalsRes] = await Promise.all([
        fetch('/api/admin/platform-stats', { headers }),
        fetch('/api/admin/finance/ledger', { headers }),
        fetch('/api/admin/withdrawals', { headers })
      ]);

      if (!statsRes.ok) {
        const d = await statsRes.json().catch(() => ({}));
        throw new Error(d.error || 'Failed to load financial overview');
      }

      const statsData = await statsRes.json();
      setOverview(statsData.overview || null);

      if (ledgerRes.ok) {
        const ledgerData = await ledgerRes.json();
        setLedgerSummary(ledgerData.summary || {});
      }
      if (withdrawalsRes.ok) {
        const wData = await withdrawalsRes.json();
        setWithdrawals(wData.withdrawals || []);
      }
    } catch (err: any) {
      setError(err.message || 'Unable to fetch financial records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFinance();
  }, [loadFinance]);

  const filteredWithdrawals =
    activeFilter === 'ALL'
      ? withdrawals
      : withdrawals.filter((w) => String(w.status).toUpperCase() === activeFilter);

  return (
    <div className="min-h-screen zb-dashboard-bg p-6 font-sans text-[#1F2937]">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900">Financial Control Center</h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              Live database revenue, platform commissions, financial ledger, and payout requests.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={loadFinance}
              className="flex items-center gap-2 bg-white border border-gray-200 text-gray-700 px-3.5 py-2 rounded-xl text-xs font-bold hover:bg-gray-50"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
            </button>
            <Link
              href="/admin/finance"
              className="flex items-center gap-2 bg-[#FFC107] text-gray-900 font-bold px-4 py-2 rounded-xl text-xs shadow-xs hover:bg-[#FFB800]"
            >
              <BookOpen size={14} /> 8-Category Ledger &amp; Settlements
            </Link>
            <Link
              href="/admin?tab=reports"
              className="flex items-center gap-2 bg-gray-900 text-white font-bold px-4 py-2 rounded-xl text-xs hover:bg-gray-800"
            >
              <FileText size={14} /> Export Reports
            </Link>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <AlertCircle size={16} /> {error}
            </span>
            <button onClick={loadFinance} className="px-3 py-1 rounded-lg bg-rose-600 text-white font-bold">
              Retry
            </button>
          </div>
        )}

        {/* Real Financial KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="glass-primary rounded-2xl border border-gray-200 p-5">
            <div className="p-2.5 w-fit rounded-xl bg-emerald-50 text-emerald-600 mb-3">
              <DollarSign size={18} />
            </div>
            <p className="text-2xl font-black text-gray-900">
              {loading ? '...' : `৳${Number(overview?.totalGmv || 0).toLocaleString()}`}
            </p>
            <p className="text-xs text-gray-500 mt-0.5">Total Gross Sales (GMV)</p>
          </div>

          <div className="glass-primary rounded-2xl border border-gray-200 p-5">
            <div className="p-2.5 w-fit rounded-xl bg-amber-50 text-amber-600 mb-3">
              <CreditCard size={18} />
            </div>
            <p className="text-2xl font-black text-gray-900">
              {loading ? '...' : `৳${Number(overview?.verifiedPaymentsTotal || 0).toLocaleString()}`}
            </p>
            <p className="text-xs text-gray-500 mt-0.5">
              Verified Payments ({overview?.verifiedTransactionsCount || 0} txns)
            </p>
          </div>

          <div className="glass-primary rounded-2xl border border-gray-200 p-5">
            <div className="p-2.5 w-fit rounded-xl bg-blue-50 text-blue-600 mb-3">
              <Wallet size={18} />
            </div>
            <p className="text-2xl font-black text-gray-900">
              {loading ? '...' : `৳${Number(overview?.completedPayoutsAmount || 0).toLocaleString()}`}
            </p>
            <p className="text-xs text-gray-500 mt-0.5">
              Completed Payouts ({overview?.completedPayoutsCount || 0})
            </p>
          </div>

          <div className="glass-primary rounded-2xl border border-gray-200 p-5">
            <div className="p-2.5 w-fit rounded-xl bg-orange-50 text-orange-600 mb-3">
              <RefreshCcw size={18} />
            </div>
            <p className="text-2xl font-black text-gray-900">
              {loading ? '...' : `৳${Number(overview?.pendingWithdrawalsAmount || 0).toLocaleString()}`}
            </p>
            <p className="text-xs text-gray-500 mt-0.5">
              Pending Withdrawals ({overview?.pendingWithdrawals || 0})
            </p>
          </div>
        </div>

        {/* Ledger Category Summary */}
        <div className="glass-primary rounded-2xl border border-gray-200 p-5">
          <h2 className="text-sm font-black text-gray-900 uppercase tracking-wider mb-4">
            Immutable Financial Ledger Balances
          </h2>
          {Object.keys(ledgerSummary).length === 0 ? (
            <p className="text-xs text-gray-500 py-6 text-center">
              No financial ledger entries recorded yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {Object.entries(ledgerSummary).map(([cat, val]: [string, any]) => (
                <div key={cat} className="p-3.5 rounded-xl bg-white/80 border border-gray-200">
                  <p className="text-[10px] font-bold text-gray-500 uppercase">{cat.replace(/_/g, ' ')}</p>
                  <p className="text-lg font-black text-gray-900 mt-1">
                    ৳{Number(val.net || 0).toLocaleString()}
                  </p>
                  <p className="text-[11px] text-gray-400">{val.count || 0} entries</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Withdrawal Requests Table */}
        <div className="glass-primary rounded-2xl border border-gray-200 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="text-sm font-black text-gray-900 uppercase tracking-wider">
              Partner Payout &amp; Withdrawal Queue
            </h2>
            <div className="flex gap-1 bg-gray-100 rounded-lg p-1 text-xs font-bold">
              {['ALL', 'PENDING', 'COMPLETED', 'REJECTED'].map((f) => (
                <button
                  key={f}
                  onClick={() => setActiveFilter(f)}
                  className={`px-3 py-1 rounded-md ${
                    activeFilter === f ? 'bg-white shadow text-gray-900' : 'text-gray-500'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-gray-200 text-gray-500 uppercase">
                  <th className="text-left py-3 px-2">Partner</th>
                  <th className="text-left py-3 px-2">Role</th>
                  <th className="text-left py-3 px-2">Method</th>
                  <th className="text-right py-3 px-2">Amount</th>
                  <th className="text-center py-3 px-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-gray-400">
                      Loading payout records...
                    </td>
                  </tr>
                ) : filteredWithdrawals.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-gray-400">
                      No payout requests found.
                    </td>
                  </tr>
                ) : (
                  filteredWithdrawals.map((w) => (
                    <tr key={w.id} className="hover:bg-white/70">
                      <td className="py-3 px-2 font-bold text-gray-900">{w.userName}</td>
                      <td className="py-3 px-2 text-gray-600">{w.role}</td>
                      <td className="py-3 px-2 font-mono text-gray-600">
                        {w.paymentMethod} ({w.accountNumber})
                      </td>
                      <td className="py-3 px-2 text-right font-black text-gray-900">
                        ৳{Number(w.amount).toLocaleString()}
                      </td>
                      <td className="py-3 px-2 text-center">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-700">
                          {w.status === 'COMPLETED' ? <CheckCircle2 size={11} /> : <Clock size={11} />}
                          {w.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
