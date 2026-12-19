'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, MapPin, PackageCheck, RefreshCw, Truck } from 'lucide-react';

export default function AdminDeliveryNetworkPage() {
  const [areas, setAreas] = useState<any[]>([]);
  const [policies, setPolicies] = useState<any[]>([]);
  const [pickups, setPickups] = useState<any[]>([]);
  const [codRows, setCodRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [areaRes, pickupRes] = await Promise.all([
        fetch('/api/admin/delivery-network/areas'),
        fetch('/api/admin/delivery-network/pickups')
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
  };

  useEffect(() => {
    loadData();
  }, []);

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
                <Truck className="w-6 h-6 text-[#FFB800]" />
                Multi-Vendor Delivery Network
              </h1>
              <p className="text-sm text-gray-500">
                Area managers, delivery charges, compensation policies, multi-vendor pickups, and COD reconciliation.
              </p>
            </div>
          </div>
          <button
            onClick={loadData}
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

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
            <p className="text-xs text-gray-500 font-semibold">DELIVERY AREAS</p>
            <p className="text-2xl font-bold mt-1">{areas.length}</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
            <p className="text-xs text-gray-500 font-semibold">COMPENSATION POLICIES</p>
            <p className="text-2xl font-bold mt-1">{policies.length}</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
            <p className="text-xs text-gray-500 font-semibold">MULTI-VENDOR PICKUPS</p>
            <p className="text-2xl font-bold mt-1">{pickups.length}</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
            <p className="text-xs text-gray-500 font-semibold">COD RECONCILIATIONS</p>
            <p className="text-2xl font-bold mt-1">{codRows.length}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
          <h2 className="text-lg font-semibold flex items-center gap-2 mb-3">
            <MapPin className="w-5 h-5 text-[#FFB800]" /> Configured Delivery Areas
          </h2>
          {loading ? (
            <p className="text-sm text-gray-500 py-4">Loading delivery areas...</p>
          ) : areas.length === 0 ? (
            <p className="text-sm text-gray-500 py-4">No delivery areas configured yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-gray-500">
                    <th className="py-2 pr-4">Code</th>
                    <th className="py-2 pr-4">Name</th>
                    <th className="py-2 pr-4">Division / District</th>
                    <th className="py-2 pr-4">Charge</th>
                    <th className="py-2">Area Manager</th>
                  </tr>
                </thead>
                <tbody>
                  {areas.map((a) => (
                    <tr key={a.id} className="border-b border-gray-100">
                      <td className="py-2 pr-4 font-mono text-xs">{a.code}</td>
                      <td className="py-2 pr-4 font-medium">{a.name}</td>
                      <td className="py-2 pr-4 text-gray-500">
                        {a.division} / {a.district}
                      </td>
                      <td className="py-2 pr-4 font-semibold">৳{Number(a.deliveryCharge).toFixed(2)}</td>
                      <td className="py-2">
                        {a.areaManager?.profile?.fullName || a.areaManager?.email || 'Unassigned'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
          <h2 className="text-lg font-semibold flex items-center gap-2 mb-3">
            <PackageCheck className="w-5 h-5 text-[#FFB800]" /> Multi-Vendor Pickup Tasks
          </h2>
          {pickups.length === 0 ? (
            <p className="text-sm text-gray-500 py-4">No pickup tasks queued yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-gray-500">
                    <th className="py-2 pr-4">Order</th>
                    <th className="py-2 pr-4">Vendor Store</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2">Created</th>
                  </tr>
                </thead>
                <tbody>
                  {pickups.map((p) => (
                    <tr key={p.id} className="border-b border-gray-100">
                      <td className="py-2 pr-4 font-mono text-xs">{p.orderId.slice(0, 8)}</td>
                      <td className="py-2 pr-4 font-medium">{p.store?.name || p.storeId}</td>
                      <td className="py-2 pr-4">
                        <span className="px-2 py-0.5 rounded-full text-xs bg-gray-100 font-medium">
                          {p.status}
                        </span>
                      </td>
                      <td className="py-2 text-xs text-gray-500">
                        {new Date(p.createdAt).toLocaleString()}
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
