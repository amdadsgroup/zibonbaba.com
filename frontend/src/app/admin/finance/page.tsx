'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { ArrowLeft, BookOpen, RefreshCw, Layers, Plus, CheckCircle2 } from 'lucide-react';
import {
  DashboardPageHeader,
  DashboardLoadingState,
  DashboardErrorState,
  GlassButton,
  GlassBadge,
  GlassCard,
  GlassTable,
  GlassEmptyState
} from '@/components/ui/glass';

const LEDGER_CATEGORIES = [
  'ALL',
  'PLATFORM_REVENUE',
  'VENDOR_COMMISSION',
  'VENDOR_EARNINGS',
  'HIERARCHY_COMMISSION',
  'RESELLER_EARNINGS',
  'DELIVERY_EARNINGS',
  'REFUND_ADJUSTMENT',
  'PAYOUT_SETTLEMENT'
];

const SETTLEMENT_CATEGORIES = ['VENDOR', 'HIERARCHY', 'RESELLER', 'DELIVERY'];

const NEXT_BATCH_ACTION: Record<string, { label: string; target: string } | null> = {
  DRAFT: { label: 'Submit for Approval', target: 'PENDING_APPROVAL' },
  PENDING_APPROVAL: { label: 'Approve Batch', target: 'APPROVED' },
  APPROVED: { label: 'Mark Paid', target: 'PAID' },
  PAID: null,
  REJECTED: null
};

export default function AdminFinanceLedgerPage() {
  const [activeView, setActiveView] = useState<'ledger' | 'settlements'>('ledger');
  const [entries, setEntries] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [summary, setSummary] = useState<Record<string, any>>({});
  const [category, setCategory] = useState('ALL');
  const [newBatchCategory, setNewBatchCategory] = useState('VENDOR');
  const [newBatchNotes, setNewBatchNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const getHeaders = () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
  };

  const loadData = useCallback(async (selectedCategory = category) => {
    setLoading(true);
    setError(null);
    try {
      const qs = selectedCategory !== 'ALL' ? `?category=${selectedCategory}` : '';
      const [ledgerRes, batchRes] = await Promise.all([
        fetch(`/api/admin/finance/ledger${qs}`, { headers: getHeaders() }),
        fetch('/api/admin/finance/settlements', { headers: getHeaders() })
      ]);
      const ledgerData = await ledgerRes.json();
      const batchData = await batchRes.json();
      if (!ledgerRes.ok) throw new Error(ledgerData.error || 'Failed to load financial ledger');
      setEntries(ledgerData.entries || []);
      setSummary(ledgerData.summary || {});
      if (batchRes.ok) {
        setBatches(batchData.batches || []);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [category]);

  useEffect(() => {
    loadData(category);
  }, [category, loadData]);

  const handleCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/finance/settlements', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ category: newBatchCategory, notes: newBatchNotes })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create settlement batch');
      setNotice(`Created settlement batch ${data.batch.batchCode}.`);
      setNewBatchNotes('');
      await loadData(category);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleTransitionBatch = async (id: string, targetStatus: string) => {
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/finance/settlements', {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ id, targetStatus })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update settlement batch');
      setNotice(`Batch ${data.batch.batchCode} moved to ${data.batch.status}.`);
      await loadData(category);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen zb-dashboard-bg text-[#1F2937] p-4 sm:p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <DashboardPageHeader
          title="Financial Ledger & Settlement Console"
          subtitle="8 separate, immutable, decimal-safe ledgers with governed settlement batch approval."
          icon={<BookOpen className="w-6 h-6" />}
          actions={
            <>
              <Link href="/admin">
                <GlassButton variant="secondary" className="text-xs">
                  <ArrowLeft className="w-4 h-4" /> Admin Home
                </GlassButton>
              </Link>
              <GlassButton variant="secondary" onClick={() => loadData(category)} className="text-xs">
                <RefreshCw className="w-4 h-4" /> Refresh
              </GlassButton>
            </>
          }
        />

        {error && <DashboardErrorState message={error} onRetry={() => loadData(category)} />}
        {notice && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            {notice}
          </div>
        )}

        {/* View Switcher */}
        <div className="flex flex-wrap gap-2">
          <GlassButton
            variant={activeView === 'ledger' ? 'primary' : 'secondary'}
            onClick={() => setActiveView('ledger')}
            className="text-xs"
          >
            <BookOpen className="w-4 h-4" /> Immutable Ledgers ({entries.length})
          </GlassButton>
          <GlassButton
            variant={activeView === 'settlements' ? 'primary' : 'secondary'}
            onClick={() => setActiveView('settlements')}
            className="text-xs"
          >
            <Layers className="w-4 h-4" /> Settlement Batches ({batches.length})
          </GlassButton>
        </div>

        {activeView === 'ledger' ? (
          <>
            {/* Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {LEDGER_CATEGORIES.filter((c) => c !== 'ALL').map((cat) => {
                const s = summary[cat] || { credits: 0, debits: 0, net: 0, count: 0 };
                return (
                  <div
                    key={cat}
                    onClick={() => setCategory(cat)}
                    className={`cursor-pointer rounded-2xl p-4 glass-secondary transition-all duration-200 hover:-translate-y-0.5 ${
                      category === cat ? 'ring-2 ring-[#FFC107] border-[#FFC107]' : ''
                    }`}
                  >
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                      {cat.replace(/_/g, ' ')}
                    </p>
                    <p className="text-2xl font-bold mt-1">৳{Number(s.net).toLocaleString()}</p>
                    <p className="text-xs text-gray-500 mt-1">{s.count} entries</p>
                  </div>
                );
              })}
            </div>

            {/* Category Filter Tabs */}
            <div className="flex flex-wrap gap-2">
              {LEDGER_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategory(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                    category === cat
                      ? 'bg-[#FFC107] text-[#1F2937]'
                      : 'bg-white/80 border border-gray-200 text-gray-600 hover:bg-white'
                  }`}
                >
                  {cat.replace(/_/g, ' ')}
                </button>
              ))}
            </div>

            {/* Entries Table */}
            <GlassCard title="Ledger Entries" subtitle="Reversals never delete finalized transactions.">
              {loading ? (
                <DashboardLoadingState label="Loading ledger entries..." />
              ) : entries.length === 0 ? (
                <GlassEmptyState
                  title="No Ledger Entries Yet"
                  description="No financial ledger entries have been recorded for this category yet."
                />
              ) : (
                <GlassTable>
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-200 text-left text-xs text-gray-500 uppercase">
                        <th className="py-3 px-4">Transaction ID</th>
                        <th className="py-3 px-4">Category</th>
                        <th className="py-3 px-4">Type</th>
                        <th className="py-3 px-4">Amount</th>
                        <th className="py-3 px-4">Rate</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Created</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {entries.map((entry) => (
                        <tr key={entry.id} className="hover:bg-white/60">
                          <td className="py-2.5 px-4 font-mono text-xs">{entry.transactionId}</td>
                          <td className="py-2.5 px-4 text-xs font-medium">
                            {entry.ledgerCategory.replace(/_/g, ' ')}
                          </td>
                          <td className="py-2.5 px-4">
                            <span
                              className={`text-xs font-semibold ${
                                entry.entryType === 'CREDIT' ? 'text-[#22C55E]' : 'text-[#EF4444]'
                              }`}
                            >
                              {entry.entryType}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 font-semibold">৳{Number(entry.amount).toFixed(2)}</td>
                          <td className="py-2.5 px-4 text-gray-500">
                            {entry.appliedRate !== null ? `${Number(entry.appliedRate).toFixed(2)}%` : '—'}
                          </td>
                          <td className="py-2.5 px-4">
                            <GlassBadge tone="neutral">{entry.status}</GlassBadge>
                          </td>
                          <td className="py-2.5 px-4 text-xs text-gray-500">
                            {new Date(entry.createdAt).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </GlassTable>
              )}
            </GlassCard>
          </>
        ) : (
          <div className="space-y-6">
            <GlassCard
              title="Create Settlement Batch"
              subtitle="Collects APPROVED unsettled ledger entries into a governed payout batch. Hierarchy batches require liveSettlementEnabled."
            >
              <form onSubmit={handleCreateBatch} className="flex flex-col sm:flex-row gap-3 items-end">
                <div className="w-full sm:w-52">
                  <label className="block text-xs font-semibold text-[#1F2937] mb-1">Category</label>
                  <select
                    value={newBatchCategory}
                    onChange={(e) => setNewBatchCategory(e.target.value)}
                    className="w-full glass-input rounded-xl px-3.5 py-2.5 text-sm text-[#1F2937]"
                  >
                    {SETTLEMENT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex-1 w-full">
                  <label className="block text-xs font-semibold text-[#1F2937] mb-1">Batch Notes (Optional)</label>
                  <input
                    type="text"
                    value={newBatchNotes}
                    onChange={(e) => setNewBatchNotes(e.target.value)}
                    placeholder="e.g. Weekly vendor settlement"
                    className="w-full glass-input rounded-xl px-3.5 py-2.5 text-sm text-[#1F2937]"
                  />
                </div>
                <GlassButton type="submit" disabled={submitting} className="shrink-0">
                  <Plus className="w-4 h-4" /> Create Batch
                </GlassButton>
              </form>
            </GlassCard>

            <GlassCard title="Settlement Batches" subtitle="Workflow: DRAFT → PENDING_APPROVAL → APPROVED → PAID">
              {batches.length === 0 ? (
                <GlassEmptyState
                  title="No Settlement Batches Created"
                  description="Approved unsettled ledger entries can be bundled into a settlement batch above."
                />
              ) : (
                <GlassTable>
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-200 text-left text-xs text-gray-500 uppercase">
                        <th className="py-3 px-4">Batch Code</th>
                        <th className="py-3 px-4">Category</th>
                        <th className="py-3 px-4">Entries</th>
                        <th className="py-3 px-4">Total Amount</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Governance Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {batches.map((b) => {
                        const nextAction = NEXT_BATCH_ACTION[b.status];
                        return (
                          <tr key={b.id} className="hover:bg-white/60">
                            <td className="py-3 px-4 font-mono text-xs font-bold">{b.batchCode}</td>
                            <td className="py-3 px-4 text-xs font-semibold">{b.category}</td>
                            <td className="py-3 px-4 text-xs">{b.entryCount}</td>
                            <td className="py-3 px-4 font-bold">৳{Number(b.totalAmount).toFixed(2)}</td>
                            <td className="py-3 px-4">
                              <GlassBadge
                                tone={
                                  b.status === 'PAID'
                                    ? 'success'
                                    : b.status === 'REJECTED'
                                    ? 'danger'
                                    : 'warning'
                                }
                              >
                                {b.status}
                              </GlassBadge>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center gap-2">
                                {nextAction && (
                                  <GlassButton
                                    variant="primary"
                                    disabled={submitting}
                                    onClick={() => handleTransitionBatch(b.id, nextAction.target)}
                                    className="text-xs px-3 py-1.5"
                                  >
                                    {nextAction.label}
                                  </GlassButton>
                                )}
                                {b.status !== 'PAID' && b.status !== 'REJECTED' && (
                                  <GlassButton
                                    variant="danger"
                                    disabled={submitting}
                                    onClick={() => handleTransitionBatch(b.id, 'REJECTED')}
                                    className="text-xs px-3 py-1.5"
                                  >
                                    Reject
                                  </GlassButton>
                                )}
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
          </div>
        )}
      </div>
    </div>
  );
}
