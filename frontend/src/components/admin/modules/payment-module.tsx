'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  CreditCard,
  Search,
  Download,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Wallet
} from 'lucide-react';
import { PaymentItem } from '../types';

interface WithdrawalItem {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  role: string;
  amount: number;
  paymentMethod: string;
  accountNumber: string;
  status: string;
  transactionRef?: string | null;
  createdAt: string;
}

interface PaymentModuleProps {
  payments?: PaymentItem[];
  isLoading?: boolean;
  onRefresh?: () => void;
}

export default function PaymentModule({
  payments: propPayments,
  isLoading: propLoading = false,
  onRefresh
}: PaymentModuleProps) {
  const [activeTab, setActiveTab] = useState<'payments' | 'withdrawals'>('payments');
  const [payments, setPayments] = useState<PaymentItem[]>(propPayments || []);
  const [withdrawals, setWithdrawals] = useState<WithdrawalItem[]>([]);
  const [loading, setLoading] = useState(propLoading);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);

  const getHeaders = () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
  };

  const fetchLivePayments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/payments', { headers: getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load payment transactions');
      setPayments(data.payments || []);
      setWithdrawals(data.withdrawals || []);
    } catch (err: any) {
      setError(err.message || 'Network error loading transactions.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLivePayments();
  }, [fetchLivePayments]);

  const handleWithdrawalAction = async (withdrawalId: string, newStatus: string) => {
    setBusyId(withdrawalId);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/withdrawals', {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ withdrawalId, newStatus })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update payout request');
      setNotice(data.message || `Payout marked ${newStatus}.`);
      await fetchLivePayments();
      if (onRefresh) onRefresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const filtered = payments.filter((p) => {
    const matchesSearch =
      !search.trim() ||
      p.transactionId.toLowerCase().includes(search.toLowerCase()) ||
      p.customerName.toLowerCase().includes(search.toLowerCase()) ||
      p.vendorName.toLowerCase().includes(search.toLowerCase()) ||
      p.orderId.toLowerCase().includes(search.toLowerCase());

    const matchesMethod = methodFilter === 'ALL' || p.method === methodFilter;
    const matchesStatus = statusFilter === 'ALL' || p.status === statusFilter;

    return matchesSearch && matchesMethod && matchesStatus;
  });

  const exportCSV = () => {
    if (filtered.length === 0) return;
    const headers = ['Transaction ID', 'Order ID', 'Customer', 'Vendor', 'Amount (BDT)', 'Method', 'Status', 'Date'];
    const rows = filtered.map((p) => [
      p.transactionId,
      p.orderId,
      p.customerName,
      p.vendorName,
      p.amount,
      p.method,
      p.status,
      p.date
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `zibonbaba_transactions_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const statusPills: Record<string, { label: string; color: string }> = {
    PAID: { label: 'Verified / Paid', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    VERIFIED: { label: 'Verified', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    PENDING: { label: 'Pending', color: 'bg-amber-50 text-amber-700 border-amber-200' },
    FAILED: { label: 'Failed', color: 'bg-rose-50 text-rose-700 border-rose-200' },
    REFUNDED: { label: 'Refunded', color: 'bg-neutral-100 text-neutral-600 border-neutral-300' }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-black text-neutral-900 tracking-tight flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-[#FFC107]" /> Payments &amp; Payout Requests
          </h2>
          <p className="text-xs text-neutral-500 font-medium">
            Verified gateway transactions and withdrawal requests from PostgreSQL.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={exportCSV}
            disabled={filtered.length === 0}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-secondary border border-neutral-200 text-xs font-bold text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
          >
            <Download size={15} />
            <span>Export CSV</span>
          </button>
          <button
            onClick={fetchLivePayments}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-secondary border border-neutral-200 text-xs font-bold text-neutral-700 hover:bg-neutral-50"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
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

      {/* Sub-tabs */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setActiveTab('payments')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'payments'
              ? 'bg-neutral-900 text-[#FFC107]'
              : 'glass-secondary border border-neutral-200 text-neutral-600'
          }`}
        >
          Gateway Transactions ({payments.length})
        </button>
        <button
          onClick={() => setActiveTab('withdrawals')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
            activeTab === 'withdrawals'
              ? 'bg-neutral-900 text-[#FFC107]'
              : 'glass-secondary border border-neutral-200 text-neutral-600'
          }`}
        >
          <Wallet className="w-3.5 h-3.5" /> Payout Requests ({withdrawals.length})
        </button>
      </div>

      {activeTab === 'payments' ? (
        <>
          <div className="glass-primary p-4 rounded-2xl border border-neutral-200/90 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by transaction ID, customer, order ID..."
                className="w-full pl-9 pr-4 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs outline-none focus:border-amber-400 font-medium text-neutral-800"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={methodFilter}
                onChange={(e) => setMethodFilter(e.target.value)}
                className="px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-bold text-neutral-700"
              >
                <option value="ALL">All Methods</option>
                <option value="COD">COD</option>
                <option value="SSLCOMMERZ">SSLCommerz</option>
                <option value="BKASH">bKash</option>
                <option value="NAGAD">Nagad</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-bold text-neutral-700"
              >
                <option value="ALL">All Statuses</option>
                <option value="PAID">Paid / Verified</option>
                <option value="PENDING">Pending</option>
                <option value="FAILED">Failed</option>
                <option value="REFUNDED">Refunded</option>
              </select>
            </div>
          </div>

          <div className="glass-primary rounded-2xl border border-neutral-200/90 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-neutral-100 bg-neutral-50/60 text-[11px] font-bold text-neutral-400 uppercase tracking-wider">
                    <th className="py-3.5 px-4">Transaction ID</th>
                    <th className="py-3.5 px-4">Order</th>
                    <th className="py-3.5 px-4">Customer</th>
                    <th className="py-3.5 px-4">Vendor</th>
                    <th className="py-3.5 px-4">Method</th>
                    <th className="py-3.5 px-4 text-right">Amount</th>
                    <th className="py-3.5 px-4 text-center">Status</th>
                    <th className="py-3.5 px-4 text-right">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {loading ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-neutral-400">
                        Loading payment records...
                      </td>
                    </tr>
                  ) : filtered.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-neutral-400">
                        No transactions found.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((p) => {
                      const pill = statusPills[p.status] || {
                        label: p.status,
                        color: 'bg-neutral-100 text-neutral-600 border-neutral-200'
                      };
                      return (
                        <tr key={p.id} className="hover:bg-neutral-50/70">
                          <td className="py-3 px-4 font-mono font-bold text-neutral-900">{p.transactionId}</td>
                          <td className="py-3 px-4 font-mono text-neutral-700">#{p.orderId.slice(0, 8).toUpperCase()}</td>
                          <td className="py-3 px-4 font-semibold text-neutral-800">{p.customerName}</td>
                          <td className="py-3 px-4 text-neutral-600">{p.vendorName}</td>
                          <td className="py-3 px-4">
                            <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-neutral-100 text-neutral-700 border border-neutral-200">
                              {p.method}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-black text-neutral-900">
                            ৳{p.amount.toLocaleString()}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${pill.color}`}>
                              {pill.label}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right text-neutral-400 font-mono">
                            {new Date(p.date).toLocaleString()}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="glass-primary rounded-2xl border border-neutral-200/90 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-neutral-100 bg-neutral-50/60 text-[11px] font-bold text-neutral-400 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Partner</th>
                  <th className="py-3.5 px-4">Role</th>
                  <th className="py-3.5 px-4">Method &amp; Account</th>
                  <th className="py-3.5 px-4 text-right">Amount</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {withdrawals.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-neutral-400">
                      No payout or withdrawal requests found.
                    </td>
                  </tr>
                ) : (
                  withdrawals.map((w) => (
                    <tr key={w.id} className="hover:bg-neutral-50/70">
                      <td className="py-3 px-4">
                        <p className="font-bold text-neutral-900">{w.userName}</p>
                        <p className="text-[11px] text-neutral-400">{w.userEmail}</p>
                      </td>
                      <td className="py-3 px-4 font-semibold text-neutral-700">{w.role}</td>
                      <td className="py-3 px-4 font-mono text-neutral-600">
                        {w.paymentMethod} · {w.accountNumber}
                      </td>
                      <td className="py-3 px-4 text-right font-black text-neutral-900">
                        ৳{w.amount.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-neutral-100 text-neutral-700 border border-neutral-200">
                          {w.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {w.status === 'PENDING' && (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              disabled={busyId === w.id}
                              onClick={() => handleWithdrawalAction(w.id, 'COMPLETED')}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px]"
                            >
                              Mark Paid
                            </button>
                            <button
                              disabled={busyId === w.id}
                              onClick={() => handleWithdrawalAction(w.id, 'REJECTED')}
                              className="px-2.5 py-1 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 font-bold text-[11px]"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
