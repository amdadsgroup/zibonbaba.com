'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, BookOpen, RefreshCw } from 'lucide-react';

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

export default function AdminFinanceLedgerPage() {
  const [entries, setEntries] = useState<any[]>([]);
  const [summary, setSummary] = useState<Record<string, any>>({});
  const [category, setCategory] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLedger = async (selectedCategory = category) => {
    setLoading(true);
    setError(null);
    try {
      const qs = selectedCategory !== 'ALL' ? `?category=${selectedCategory}` : '';
      const res = await fetch(`/api/admin/finance/ledger${qs}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load financial ledger');
      setEntries(data.entries || []);
      setSummary(data.summary || {});
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLedger(category);
  }, [category]);

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#1F2937] p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="p-2 rounded-lg bg-white border border-gray-200 hover:bg-gray-50"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <BookOpen className="w-6 h-6 text-[#FFB800]" />
                Financial Ledger & Settlement Console
              </h1>
              <p className="text-sm text-gray-500">
                8 separate, immutable, decimal-safe ledgers. Reversals never delete finalized transactions.
              </p>
            </div>
          </div>
          <button
            onClick={() => loadLedger(category)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-gray-200 text-sm font-medium hover:bg-gray-50"
          >
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-[#EF4444] text-sm">
            {error}
          </div>
        )}

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {LEDGER_CATEGORIES.filter((c) => c !== 'ALL').map((cat) => {
            const s = summary[cat] || { credits: 0, debits: 0, net: 0, count: 0 };
            return (
              <div
                key={cat}
                onClick={() => setCategory(cat)}
                className={`cursor-pointer rounded-xl border p-4 bg-white shadow-sm transition ${
                  category === cat ? 'border-[#FFC107] ring-2 ring-[#FFC107]/30' : 'border-gray-200'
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
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                category === cat
                  ? 'bg-[#FFC107] text-[#1F2937]'
                  : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
              }`}
            >
              {cat.replace(/_/g, ' ')}
            </button>
          ))}
        </div>

        {/* Entries Table */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
          {loading ? (
            <p className="text-sm text-gray-500 py-6">Loading ledger entries...</p>
          ) : entries.length === 0 ? (
            <p className="text-sm text-gray-500 py-6">No ledger entries recorded for this category yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-gray-500">
                    <th className="py-2 pr-4">Transaction ID</th>
                    <th className="py-2 pr-4">Category</th>
                    <th className="py-2 pr-4">Type</th>
                    <th className="py-2 pr-4">Amount</th>
                    <th className="py-2 pr-4">Rate</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2">Created</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => (
                    <tr key={entry.id} className="border-b border-gray-100">
                      <td className="py-2.5 pr-4 font-mono text-xs">{entry.transactionId}</td>
                      <td className="py-2.5 pr-4 text-xs font-medium">
                        {entry.ledgerCategory.replace(/_/g, ' ')}
                      </td>
                      <td className="py-2.5 pr-4">
                        <span
                          className={`text-xs font-semibold ${
                            entry.entryType === 'CREDIT' ? 'text-[#22C55E]' : 'text-[#EF4444]'
                          }`}
                        >
                          {entry.entryType}
                        </span>
                      </td>
                      <td className="py-2.5 pr-4 font-semibold">৳{Number(entry.amount).toFixed(2)}</td>
                      <td className="py-2.5 pr-4 text-gray-500">
                        {entry.appliedRate !== null ? `${Number(entry.appliedRate).toFixed(2)}%` : '—'}
                      </td>
                      <td className="py-2.5 pr-4">
                        <span className="px-2 py-0.5 rounded-full text-xs bg-gray-100 text-gray-700 font-medium">
                          {entry.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-xs text-gray-500">
                        {new Date(entry.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
