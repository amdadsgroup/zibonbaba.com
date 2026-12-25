'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Percent,
  DollarSign,
  Store,
  CheckCircle2,
  AlertCircle,
  GitBranch,
  BookOpen,
  RefreshCw
} from 'lucide-react';
import { CategoryItem, VendorItem } from '../types';

interface CommissionModuleProps {
  categories: CategoryItem[];
  vendors: VendorItem[];
  isLoading: boolean;
  onRefresh: () => void;
}

export default function CommissionModule({
  vendors,
  isLoading,
  onRefresh
}: CommissionModuleProps) {
  const [ledgerSummary, setLedgerSummary] = useState<Record<string, { credits: number; debits: number; net: number; count: number }>>({});
  const [policy, setPolicy] = useState<any>(null);
  const [vendorRates, setVendorRates] = useState<Record<string, string>>({});
  const [savingVendorId, setSavingVendorId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loadingLedger, setLoadingLedger] = useState(true);

  const loadLiveData = async () => {
    setLoadingLedger(true);
    setErrorMessage(null);
    try {
      const [ledgerRes, policyRes] = await Promise.all([
        fetch('/api/admin/finance/ledger'),
        fetch('/api/admin/commissions/policy')
      ]);
      if (ledgerRes.ok) {
        const ledgerData = await ledgerRes.json();
        setLedgerSummary(ledgerData.summary || {});
      }
      if (policyRes.ok) {
        const policyData = await policyRes.json();
        setPolicy(policyData.policy || null);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to load live commission summaries.');
    } finally {
      setLoadingLedger(false);
    }
  };

  useEffect(() => {
    loadLiveData();
  }, []);

  useEffect(() => {
    const map: Record<string, string> = {};
    for (const v of vendors) {
      map[v.id] = String(v.commissionRate ?? 10);
    }
    setVendorRates(map);
  }, [vendors]);

  const handleSaveVendorRate = async (vendorId: string, vendorName: string) => {
    setSavingVendorId(vendorId);
    setStatusMessage(null);
    setErrorMessage(null);
    const rateNum = Number(vendorRates[vendorId]);
    if (Number.isNaN(rateNum) || rateNum < 0 || rateNum > 100) {
      setErrorMessage('Commission rate must be between 0% and 100%.');
      setSavingVendorId(null);
      return;
    }

    try {
      const res = await fetch(`/api/admin/sellers/${vendorId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          commissionRate: rateNum,
          commissionReason: 'Updated via Admin Commission Module'
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update vendor commission rate.');
      setStatusMessage(`Updated ${vendorName} commission rate to ${rateNum}% (isolated per vendor; history recorded).`);
      onRefresh();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to save vendor commission rate.');
    } finally {
      setSavingVendorId(null);
    }
  };

  const vendorCommissionTotal = Number(ledgerSummary.VENDOR_COMMISSION?.net || 0);
  const vendorEarningsTotal = Number(ledgerSummary.VENDOR_EARNINGS?.net || 0);
  const hierarchyCommissionTotal = Number(ledgerSummary.HIERARCHY_COMMISSION?.net || 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-black text-neutral-900 tracking-tight">
            Marketplace Commission & Revenue Engine
          </h2>
          <p className="text-xs text-neutral-500 font-medium">
            Live database totals from the 8-category financial ledger and independent vendor contracts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/hierarchy"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl glass-secondary border border-neutral-200 hover:bg-neutral-50 text-xs font-bold text-neutral-800"
          >
            <GitBranch size={14} className="text-amber-600" />
            <span>Global Hierarchy Rates</span>
          </Link>
          <Link
            href="/admin/finance"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl glass-secondary border border-neutral-200 hover:bg-neutral-50 text-xs font-bold text-neutral-800"
          >
            <BookOpen size={14} className="text-amber-600" />
            <span>8-Category Ledger</span>
          </Link>
          <button
            onClick={() => {
              loadLiveData();
              onRefresh();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FFC107] hover:bg-[#FFB800] text-neutral-900 font-bold text-xs"
          >
            <RefreshCw size={14} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Policy Guard Banner */}
      {policy && !policy.liveSettlementEnabled && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
          <AlertCircle size={16} className="text-amber-600 shrink-0 mt-0.5" />
          <span>
            <strong>Hierarchy Live Settlement Disabled:</strong> Current policy is{' '}
            <code className="px-1 py-0.5 bg-white rounded border">{policy.hierarchyDeductedFrom}</code>.
            Hierarchy commissions stay <strong>PENDING</strong> until Platform Administrator approves the policy.
          </span>
        </div>
      )}

      {/* Live Ledger Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="glass-primary p-5 rounded-2xl border border-neutral-200/90 shadow-2xs">
          <div className="flex items-center justify-between text-amber-600 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Vendor Platform Commission</span>
            <Percent size={18} />
          </div>
          <div className="text-2xl font-black text-amber-700">
            {loadingLedger ? '...' : `৳${vendorCommissionTotal.toLocaleString()}`}
          </div>
          <p className="text-[11px] text-neutral-400 mt-1 font-medium">
            {ledgerSummary.VENDOR_COMMISSION?.count || 0} live ledger entries
          </p>
        </div>

        <div className="glass-primary p-5 rounded-2xl border border-neutral-200/90 shadow-2xs">
          <div className="flex items-center justify-between text-emerald-600 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Net Vendor Earnings</span>
            <Store size={18} />
          </div>
          <div className="text-2xl font-black text-emerald-700">
            {loadingLedger ? '...' : `৳${vendorEarningsTotal.toLocaleString()}`}
          </div>
          <p className="text-[11px] text-neutral-400 mt-1 font-medium">
            {ledgerSummary.VENDOR_EARNINGS?.count || 0} live ledger entries
          </p>
        </div>

        <div className="glass-primary p-5 rounded-2xl border border-neutral-200/90 shadow-2xs">
          <div className="flex items-center justify-between text-neutral-600 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Hierarchy Commission</span>
            <DollarSign size={18} />
          </div>
          <div className="text-2xl font-black text-neutral-900">
            {loadingLedger ? '...' : `৳${hierarchyCommissionTotal.toLocaleString()}`}
          </div>
          <p className="text-[11px] text-neutral-400 mt-1 font-medium">
            {ledgerSummary.HIERARCHY_COMMISSION?.count || 0} live ledger entries
          </p>
        </div>
      </div>

      {statusMessage && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 size={16} />
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2">
          <AlertCircle size={16} />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Independent Vendor Commission Table */}
      <div className="glass-primary p-5 rounded-2xl border border-neutral-200/90 shadow-2xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-bold text-sm text-neutral-900 uppercase tracking-wider">
              Independent Vendor Commission Rates
            </h3>
            <p className="text-xs text-neutral-500 mt-0.5">
              Changing one vendor&apos;s rate never affects any other vendor. Rate history is recorded automatically.
            </p>
          </div>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-600">
            {vendors.length} Vendors
          </span>
        </div>

        {isLoading ? (
          <p className="text-xs text-neutral-500 py-6">Loading vendors...</p>
        ) : vendors.length === 0 ? (
          <p className="text-xs text-neutral-500 py-6">No vendor stores found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-neutral-100 bg-neutral-50/60 text-[11px] font-bold text-neutral-400 uppercase tracking-wider">
                  <th className="py-3 px-4 font-semibold">Store</th>
                  <th className="py-3 px-4 font-semibold">Owner</th>
                  <th className="py-3 px-4 font-semibold text-right">Commission Rate (%)</th>
                  <th className="py-3 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {vendors.map((v) => (
                  <tr key={v.id} className="hover:bg-neutral-50/60 transition-colors">
                    <td className="py-3 px-4 font-bold text-neutral-800">{v.name}</td>
                    <td className="py-3 px-4 text-neutral-500">{v.ownerName || v.email || '—'}</td>
                    <td className="py-3 px-4 text-right">
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max="100"
                        value={vendorRates[v.id] ?? String(v.commissionRate ?? 10)}
                        onChange={(e) =>
                          setVendorRates((prev) => ({ ...prev, [v.id]: e.target.value }))
                        }
                        className="w-20 p-1.5 bg-neutral-50 border border-neutral-200 rounded-lg text-xs font-black text-neutral-900 text-center font-mono outline-none focus:border-amber-400"
                      />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        disabled={savingVendorId === v.id}
                        onClick={() => handleSaveVendorRate(v.id, v.name)}
                        className="px-3 py-1.5 rounded-lg bg-[#FFC107] hover:bg-[#FFB800] text-neutral-900 font-bold text-xs disabled:opacity-50"
                      >
                        {savingVendorId === v.id ? 'Saving...' : 'Save Rate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
