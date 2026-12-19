'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  GitBranch,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sliders,
  Users,
  Calculator
} from 'lucide-react';

interface HierarchyPosition {
  id: string;
  code: string;
  name: string;
  levelOrder: number;
  globalCommissionRate: string | number;
  isEligibleForCommission: boolean;
  isActive: boolean;
  _count?: { members: number; commissionRecords: number };
}

interface HierarchyMember {
  id: string;
  memberCode: string;
  status: string;
  user: {
    email: string;
    referralCode: string | null;
    profile?: { fullName: string } | null;
  };
  position: { code: string; name: string; levelOrder: number };
  parent?: { memberCode: string; position: { name: string } } | null;
  _count?: { children: number; commissionRecords: number };
}

export default function AdminHierarchyPage() {
  const [positions, setPositions] = useState<HierarchyPosition[]>([]);
  const [members, setMembers] = useState<HierarchyMember[]>([]);
  const [policy, setPolicy] = useState<any>(null);
  const [preview, setPreview] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [newPosCode, setNewPosCode] = useState('');
  const [newPosName, setNewPosName] = useState('');
  const [newPosOrder, setNewPosOrder] = useState('1');
  const [newPosRate, setNewPosRate] = useState('0.50');

  const [previewSubtotal, setPreviewSubtotal] = useState('10000');
  const [previewVendorRate, setPreviewVendorRate] = useState('10');

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [posRes, memRes, polRes] = await Promise.all([
        fetch('/api/admin/hierarchy/positions'),
        fetch('/api/admin/hierarchy/members'),
        fetch('/api/admin/commissions/policy')
      ]);
      const posData = await posRes.json();
      const memData = await memRes.json();
      const polData = await polRes.json();

      if (!posRes.ok) throw new Error(posData.error || 'Failed to load hierarchy positions');
      setPositions(posData.positions || []);
      setMembers(memData.members || []);
      setPolicy(polData.policy || null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreatePosition = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setError(null);
    try {
      const res = await fetch('/api/admin/hierarchy/positions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: newPosCode,
          name: newPosName,
          levelOrder: Number(newPosOrder),
          globalCommissionRate: Number(newPosRate)
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create position');
      setNewPosCode('');
      setNewPosName('');
      setMessage(`Created global hierarchy position ${data.position.code}`);
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleRateUpdate = async (pos: HierarchyPosition, nextRate: string) => {
    setMessage(null);
    setError(null);
    try {
      const res = await fetch('/api/admin/hierarchy/positions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: pos.id,
          globalCommissionRate: Number(nextRate),
          reason: 'Updated via Hierarchy Admin Console'
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update global rate');
      setMessage(`Global rate for ${pos.name} updated to ${nextRate}%`);
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const runPreview = async () => {
    setError(null);
    try {
      const res = await fetch('/api/admin/commissions/policy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'preview',
          orderSubtotal: Number(previewSubtotal),
          vendorCommissionRate: Number(previewVendorRate),
          calculationBasis: policy?.calculationBasis || 'ITEM_SUBTOTAL',
          calculationOrder: policy?.calculationOrder || 'VENDOR_THEN_HIERARCHY',
          hierarchyDeductedFrom: policy?.hierarchyDeductedFrom || 'PENDING_APPROVAL'
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to run preview');
      setPreview(data.preview);
    } catch (err: any) {
      setError(err.message);
    }
  };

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
                <GitBranch className="w-6 h-6 text-[#FFB800]" />
                Multi-Level Hierarchy & Global Commissions
              </h1>
              <p className="text-sm text-gray-500">
                Position-based global commission rates apply uniformly to every active member in that position.
              </p>
            </div>
          </div>
          <button
            onClick={loadAll}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-gray-200 text-sm font-medium hover:bg-gray-50"
          >
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
        </div>

        {policy && !policy.liveSettlementEnabled && (
          <div className="flex items-start gap-3 p-4 rounded-xl bg-[#F59E0B]/10 border border-[#F59E0B]/30 text-sm">
            <ShieldAlert className="w-5 h-5 text-[#F59E0B] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-[#1F2937]">Live Settlement Disabled (Pending Approval)</p>
              <p className="text-gray-600">
                Hierarchy commission policy is currently set to{' '}
                <code className="px-1 py-0.5 bg-white rounded border">{policy.hierarchyDeductedFrom}</code>.
                Commission entries will be recorded as <strong>PENDING</strong> until Super Admin approves the policy.
              </p>
            </div>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-[#EF4444] text-sm">
            {error}
          </div>
        )}
        {message && (
          <div className="p-3 rounded-lg bg-[#22C55E]/10 border border-[#22C55E]/30 text-[#1F2937] text-sm">
            {message}
          </div>
        )}

        {/* Global Positions Table */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Sliders className="w-5 h-5 text-[#FFB800]" /> Global Hierarchy Positions
            </h2>
          </div>

          {loading ? (
            <p className="text-sm text-gray-500 py-6">Loading positions...</p>
          ) : positions.length === 0 ? (
            <p className="text-sm text-gray-500 py-6">
              No hierarchy positions configured yet. Add positions such as MP, Supervisor, and Higher-Level Supervisor below.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-gray-500">
                    <th className="py-2.5 pr-4">Order</th>
                    <th className="py-2.5 pr-4">Code</th>
                    <th className="py-2.5 pr-4">Position Name</th>
                    <th className="py-2.5 pr-4">Global Rate (%)</th>
                    <th className="py-2.5 pr-4">Members</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5">Update Rate</th>
                  </tr>
                </thead>
                <tbody>
                  {positions.map((pos) => (
                    <tr key={pos.id} className="border-b border-gray-100">
                      <td className="py-3 pr-4 font-medium">{pos.levelOrder}</td>
                      <td className="py-3 pr-4 font-mono text-xs">{pos.code}</td>
                      <td className="py-3 pr-4 font-medium">{pos.name}</td>
                      <td className="py-3 pr-4 font-semibold text-[#1F2937]">
                        {Number(pos.globalCommissionRate).toFixed(2)}%
                      </td>
                      <td className="py-3 pr-4">{pos._count?.members ?? 0}</td>
                      <td className="py-3 pr-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                            pos.isActive ? 'bg-[#22C55E]/15 text-[#22C55E]' : 'bg-gray-200 text-gray-600'
                          }`}
                        >
                          {pos.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="py-3">
                        <form
                          className="flex items-center gap-2"
                          onSubmit={(e) => {
                            e.preventDefault();
                            const input = (e.currentTarget.elements.namedItem('rate') as HTMLInputElement).value;
                            handleRateUpdate(pos, input);
                          }}
                        >
                          <input
                            name="rate"
                            type="number"
                            step="0.01"
                            min="0"
                            max="100"
                            defaultValue={Number(pos.globalCommissionRate).toFixed(2)}
                            className="w-24 px-2 py-1 border border-gray-300 rounded-md text-xs"
                          />
                          <button
                            type="submit"
                            className="px-3 py-1 rounded-md bg-[#FFC107] hover:bg-[#FFB800] text-[#1F2937] text-xs font-semibold"
                          >
                            Apply
                          </button>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <form onSubmit={handleCreatePosition} className="mt-6 pt-5 border-t border-gray-100 grid grid-cols-1 md:grid-cols-5 gap-3">
            <input
              required
              placeholder="Code (e.g. MP)"
              value={newPosCode}
              onChange={(e) => setNewPosCode(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
            <input
              required
              placeholder="Name (e.g. Marketing Partner)"
              value={newPosName}
              onChange={(e) => setNewPosName(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
            <input
              required
              type="number"
              placeholder="Level Order"
              value={newPosOrder}
              onChange={(e) => setNewPosOrder(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
            <input
              required
              type="number"
              step="0.01"
              placeholder="Global Rate %"
              value={newPosRate}
              onChange={(e) => setNewPosRate(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#FFC107] hover:bg-[#FFB800] text-[#1F2937] font-semibold text-sm"
            >
              <Plus className="w-4 h-4" /> Add Position
            </button>
          </form>
        </div>

        {/* Policy Preview Calculator */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
          <h2 className="text-lg font-semibold flex items-center gap-2 mb-3">
            <Calculator className="w-5 h-5 text-[#FFB800]" /> Commission Calculation Preview
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
            <div>
              <label className="block text-xs text-gray-500 mb-1">Order Subtotal (BDT)</label>
              <input
                type="number"
                value={previewSubtotal}
                onChange={(e) => setPreviewSubtotal(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Vendor Commission Rate (%)</label>
              <input
                type="number"
                step="0.1"
                value={previewVendorRate}
                onChange={(e) => setPreviewVendorRate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
            </div>
            <div className="flex items-end">
              <button
                onClick={runPreview}
                className="w-full px-4 py-2 rounded-lg bg-[#1F2937] text-white text-sm font-semibold hover:opacity-90"
              >
                Run Transparent Preview
              </button>
            </div>
          </div>

          {preview && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-3 border-t border-gray-100 text-sm">
              <div className="p-3 rounded-lg bg-[#F8F9FA]">
                <p className="text-xs text-gray-500">Vendor Commission</p>
                <p className="font-bold text-lg">৳{preview.vendorCommissionAmount}</p>
              </div>
              <div className="p-3 rounded-lg bg-[#F8F9FA]">
                <p className="text-xs text-gray-500">Total Hierarchy Commission</p>
                <p className="font-bold text-lg">৳{preview.totalHierarchyCommission}</p>
              </div>
              <div className="p-3 rounded-lg bg-[#F8F9FA]">
                <p className="text-xs text-gray-500">Vendor Net Earnings</p>
                <p className="font-bold text-lg text-[#22C55E]">৳{preview.vendorNetEarnings}</p>
              </div>
              <div className="p-3 rounded-lg bg-[#F8F9FA]">
                <p className="text-xs text-gray-500">Platform Net Revenue</p>
                <p className="font-bold text-lg">৳{preview.platformNetRevenue}</p>
              </div>
            </div>
          )}
        </div>

        {/* Members List */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
          <h2 className="text-lg font-semibold flex items-center gap-2 mb-4">
            <Users className="w-5 h-5 text-[#FFB800]" /> Enrolled Hierarchy Members ({members.length})
          </h2>
          {members.length === 0 ? (
            <p className="text-sm text-gray-500 py-4">No hierarchy members enrolled yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-gray-500">
                    <th className="py-2 pr-4">Member Code</th>
                    <th className="py-2 pr-4">Name</th>
                    <th className="py-2 pr-4">Position</th>
                    <th className="py-2 pr-4">Upline</th>
                    <th className="py-2 pr-4">Downline Count</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {members.map((m) => (
                    <tr key={m.id} className="border-b border-gray-100">
                      <td className="py-2.5 pr-4 font-mono text-xs">{m.memberCode}</td>
                      <td className="py-2.5 pr-4 font-medium">
                        {m.user.profile?.fullName || m.user.email}
                      </td>
                      <td className="py-2.5 pr-4">{m.position.name}</td>
                      <td className="py-2.5 pr-4 text-gray-500">
                        {m.parent ? `${m.parent.memberCode} (${m.parent.position.name})` : 'Root'}
                      </td>
                      <td className="py-2.5 pr-4">{m._count?.children ?? 0}</td>
                      <td className="py-2.5">
                        <span className="px-2 py-0.5 rounded-full text-xs bg-[#22C55E]/15 text-[#22C55E] font-medium">
                          {m.status}
                        </span>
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
