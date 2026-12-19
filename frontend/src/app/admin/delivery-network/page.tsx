'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { ArrowLeft, MapPin, PackageCheck, RefreshCw, Truck, Plus, CheckCircle2 } from 'lucide-react';
import {
  DashboardPageHeader,
  DashboardLoadingState,
  DashboardErrorState,
  GlassStatCard,
  GlassCard,
  GlassTable,
  GlassBadge,
  GlassButton,
  GlassInput,
  GlassEmptyState
} from '@/components/ui/glass';

export default function AdminDeliveryNetworkPage() {
  const [areas, setAreas] = useState<any[]>([]);
  const [policies, setPolicies] = useState<any[]>([]);
  const [pickups, setPickups] = useState<any[]>([]);
  const [codRows, setCodRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Create Area Form State
  const [showAreaForm, setShowAreaForm] = useState(false);
  const [areaName, setAreaName] = useState('');
  const [areaCode, setAreaCode] = useState('');
  const [division, setDivision] = useState('Dhaka');
  const [district, setDistrict] = useState('Dhaka');
  const [deliveryCharge, setDeliveryCharge] = useState('60');
  const [codChargeRate, setCodChargeRate] = useState('1.0');

  const getHeaders = () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [areaRes, pickupRes] = await Promise.all([
        fetch('/api/admin/delivery-network/areas', { headers: getHeaders() }),
        fetch('/api/admin/delivery-network/pickups', { headers: getHeaders() })
      ]);
      const areaData = await areaRes.json();
      const pickupData = await pickupRes.json();
      if (!areaRes.ok) throw new Error(areaData.error || 'Failed to load delivery areas');
      setAreas(areaData.areas || []);
      setPolicies(areaData.policies || []);
      setPickups(pickupData.pickupTasks || []);
      setCodRows(pickupData.codReconciliations || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateArea = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/delivery-network/areas', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          name: areaName,
          code: areaCode,
          division,
          district,
          deliveryCharge: Number(deliveryCharge),
          codChargeRate: Number(codChargeRate)
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create delivery area');
      setNotice(`Delivery area ${data.area.code} (${data.area.name}) created.`);
      setAreaName('');
      setAreaCode('');
      setShowAreaForm(false);
      await loadData();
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
          title="Multi-Vendor Delivery Network"
          subtitle="Area managers, delivery charges, compensation policies, multi-vendor pickups, and COD reconciliation."
          icon={<Truck className="w-6 h-6" />}
          actions={
            <>
              <Link href="/admin">
                <GlassButton variant="secondary" className="text-xs">
                  <ArrowLeft className="w-4 h-4" /> Admin Home
                </GlassButton>
              </Link>
              <GlassButton
                variant="primary"
                onClick={() => setShowAreaForm((prev) => !prev)}
                className="text-xs"
              >
                <Plus className="w-4 h-4" /> Add Delivery Area
              </GlassButton>
              <GlassButton variant="secondary" onClick={loadData} className="text-xs">
                <RefreshCw className="w-4 h-4" /> Refresh
              </GlassButton>
            </>
          }
        />

        {error && <DashboardErrorState message={error} onRetry={loadData} />}
        {notice && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            {notice}
          </div>
        )}

        {showAreaForm && (
          <GlassCard title="Create Delivery Area" subtitle="Configure division, district, delivery fee, and COD charge rate.">
            <form onSubmit={handleCreateArea} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <GlassInput
                label="Area Name"
                required
                placeholder="e.g. Dhaka North Hub"
                value={areaName}
                onChange={(e) => setAreaName(e.target.value)}
              />
              <GlassInput
                label="Area Code"
                required
                placeholder="e.g. DHK-NORTH"
                value={areaCode}
                onChange={(e) => setAreaCode(e.target.value)}
              />
              <GlassInput
                label="Division"
                required
                value={division}
                onChange={(e) => setDivision(e.target.value)}
              />
              <GlassInput
                label="District"
                required
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
              />
              <GlassInput
                label="Delivery Charge (BDT)"
                type="number"
                min="0"
                step="1"
                value={deliveryCharge}
                onChange={(e) => setDeliveryCharge(e.target.value)}
              />
              <GlassInput
                label="COD Charge Rate (%)"
                type="number"
                min="0"
                step="0.1"
                value={codChargeRate}
                onChange={(e) => setCodChargeRate(e.target.value)}
              />
              <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
                <GlassButton type="button" variant="secondary" onClick={() => setShowAreaForm(false)}>
                  Cancel
                </GlassButton>
                <GlassButton type="submit" disabled={submitting}>
                  Save Delivery Area
                </GlassButton>
              </div>
            </form>
          </GlassCard>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <GlassStatCard label="Delivery Areas" value={areas.length} icon={<MapPin className="w-4 h-4 text-amber-600" />} />
          <GlassStatCard label="Compensation Policies" value={policies.length} icon={<Truck className="w-4 h-4 text-blue-600" />} />
          <GlassStatCard label="Multi-Vendor Pickups" value={pickups.length} icon={<PackageCheck className="w-4 h-4 text-emerald-600" />} />
          <GlassStatCard label="COD Reconciliations" value={codRows.length} icon={<CheckCircle2 className="w-4 h-4 text-purple-600" />} />
        </div>

        <GlassCard title="Configured Delivery Areas" subtitle="Active regional zones and assigned area managers.">
          {loading ? (
            <DashboardLoadingState label="Loading delivery areas..." />
          ) : areas.length === 0 ? (
            <GlassEmptyState
              title="No Delivery Areas Configured Yet"
              description="Click Add Delivery Area above to define regional delivery zones and charges."
              icon={<MapPin className="w-6 h-6" />}
            />
          ) : (
            <GlassTable>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-xs text-gray-500 uppercase">
                    <th className="py-3 px-4">Code</th>
                    <th className="py-3 px-4">Name</th>
                    <th className="py-3 px-4">Division / District</th>
                    <th className="py-3 px-4">Charge</th>
                    <th className="py-3 px-4">Area Manager</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {areas.map((a) => (
                    <tr key={a.id} className="hover:bg-white/60">
                      <td className="py-2.5 px-4 font-mono text-xs font-bold">{a.code}</td>
                      <td className="py-2.5 px-4 font-medium">{a.name}</td>
                      <td className="py-2.5 px-4 text-gray-500">
                        {a.division} / {a.district}
                      </td>
                      <td className="py-2.5 px-4 font-semibold">৳{Number(a.deliveryCharge).toFixed(2)}</td>
                      <td className="py-2.5 px-4">
                        {a.areaManager?.profile?.fullName || a.areaManager?.email || 'Unassigned'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </GlassTable>
          )}
        </GlassCard>

        <GlassCard title="Multi-Vendor Pickup Tasks" subtitle="Per-vendor pickup queue automatically created on checkout.">
          {pickups.length === 0 ? (
            <GlassEmptyState
              title="No Pickup Tasks Queued"
              description="Pickup tasks will appear automatically when multi-vendor orders are placed."
              icon={<PackageCheck className="w-6 h-6" />}
            />
          ) : (
            <GlassTable>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-xs text-gray-500 uppercase">
                    <th className="py-3 px-4">Order</th>
                    <th className="py-3 px-4">Vendor Store</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {pickups.map((p) => (
                    <tr key={p.id} className="hover:bg-white/60">
                      <td className="py-2.5 px-4 font-mono text-xs">{p.orderId.slice(0, 8)}</td>
                      <td className="py-2.5 px-4 font-medium">{p.store?.name || p.storeId}</td>
                      <td className="py-2.5 px-4">
                        <GlassBadge tone="neutral">{p.status}</GlassBadge>
                      </td>
                      <td className="py-2.5 px-4 text-xs text-gray-500">
                        {new Date(p.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </GlassTable>
          )}
        </GlassCard>
      </div>
    </div>
  );
}
