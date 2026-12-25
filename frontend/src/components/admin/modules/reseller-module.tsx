'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Share2,
  Search,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Wallet,
  ShoppingBag,
  MapPin,
  Percent
} from 'lucide-react';

interface ResellerRecord {
  id: string;
  email: string;
  phone: string | null;
  fullName: string;
  status: string;
  businessName: string;
  district: string;
  division: string;
  paymentMethod: string;
  paymentNumber: string;
  commissionRate: number;
  walletBalance: number;
  totalOrders: number;
  deliveredOrders: number;
  grossSales: number;
  totalProfit: number;
  pendingProfit: number;
  joinedAt: string;
}

export function ResellerModule() {
  const [resellers, setResellers] = useState<ResellerRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);

  const getHeaders = () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
  };

  const fetchResellers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/resellers', { headers: getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load resellers');
      setResellers(data.resellers || []);
    } catch (err: any) {
      setError(err.message || 'Network error loading resellers.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchResellers();
  }, [fetchResellers]);

  const handleStatusUpdate = async (resellerId: string, newStatus: string) => {
    setBusyId(resellerId);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch('/api/admin/resellers', {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ resellerId, newStatus })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update reseller');
      setNotice(data.message || `Reseller status updated to ${newStatus}`);
      await fetchResellers();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const filtered = resellers.filter((r) => {
    const matchesSearch =
      !search.trim() ||
      r.fullName.toLowerCase().includes(search.toLowerCase()) ||
      r.email.toLowerCase().includes(search.toLowerCase()) ||
      r.businessName.toLowerCase().includes(search.toLowerCase()) ||
      (r.phone || '').includes(search);
    const matchesStatus = statusFilter === 'ALL' || r.status.toUpperCase() === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const activeCount = resellers.filter((r) => r.status === 'ACTIVE' || r.status === 'APPROVED').length;
  const totalGrossSales = resellers.reduce((sum, r) => sum + (r.grossSales || 0), 0);
  const totalWalletLiability = resellers.reduce((sum, r) => sum + (r.walletBalance || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Share2 className="w-6 h-6 text-[#FFC107]" /> Reseller Network Management
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Review reseller partners, approval statuses, sales volumes, and commission wallets.
          </p>
        </div>
        <button
          onClick={fetchResellers}
          className="inline-flex items-center gap-2 px-4 py-2 glass-secondary border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-xl"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl glass-primary border border-slate-200">
          <p className="text-xs font-semibold text-slate-500 uppercase">Total Resellers</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{resellers.length}</p>
        </div>
        <div className="p-4 rounded-2xl glass-primary border border-slate-200">
          <p className="text-xs font-semibold text-slate-500 uppercase">Active Partners</p>
          <p className="text-2xl font-black text-emerald-600 mt-1">{activeCount}</p>
        </div>
        <div className="p-4 rounded-2xl glass-primary border border-slate-200">
          <p className="text-xs font-semibold text-slate-500 uppercase">Reseller GMV</p>
          <p className="text-2xl font-black text-slate-900 mt-1">৳{totalGrossSales.toLocaleString()}</p>
        </div>
        <div className="p-4 rounded-2xl glass-primary border border-slate-200">
          <p className="text-xs font-semibold text-slate-500 uppercase">Combined Wallet Balance</p>
          <p className="text-2xl font-black text-amber-600 mt-1">৳{totalWalletLiability.toLocaleString()}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3 glass-secondary p-4 rounded-2xl border border-slate-200">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search reseller by name, business, email, or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FFC107]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FFC107]"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="APPROVED">Approved</option>
          <option value="PENDING">Pending</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
      </div>

      {/* Table */}
      <div className="glass-primary rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase">
                <th className="py-3.5 px-4">Reseller & Business</th>
                <th className="py-3.5 px-4">Region & Payout</th>
                <th className="py-3.5 px-4 text-right">Orders</th>
                <th className="py-3.5 px-4 text-right">Wallet / Profit</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Loading reseller accounts...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    No reseller accounts found in database.
                  </td>
                </tr>
              ) : (
                filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-slate-900">{r.fullName}</p>
                      <p className="text-[11px] text-slate-500">{r.businessName} · {r.email}</p>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      <div className="flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        <span>{r.district}, {r.division}</span>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {r.paymentMethod}: {r.paymentNumber}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1 font-bold text-slate-900">
                        <ShoppingBag className="w-3.5 h-3.5 text-slate-400" />
                        {r.deliveredOrders}/{r.totalOrders}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        <Percent className="w-3 h-3 inline mr-0.5" />{r.commissionRate}%
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="font-bold text-emerald-600 flex items-center justify-end gap-1">
                        <Wallet className="w-3.5 h-3.5" /> ৳{r.walletBalance.toLocaleString()}
                      </div>
                      <span className="text-[11px] text-slate-400">
                        Profit: ৳{r.totalProfit.toLocaleString()}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          r.status === 'ACTIVE' || r.status === 'APPROVED'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : r.status === 'PENDING'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {r.status !== 'ACTIVE' && r.status !== 'APPROVED' ? (
                          <button
                            disabled={busyId === r.id}
                            onClick={() => handleStatusUpdate(r.id, 'APPROVED')}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px] disabled:opacity-50"
                          >
                            Approve
                          </button>
                        ) : (
                          <button
                            disabled={busyId === r.id}
                            onClick={() => handleStatusUpdate(r.id, 'SUSPENDED')}
                            className="px-2.5 py-1 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 font-semibold text-[11px] disabled:opacity-50"
                          >
                            Suspend
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
