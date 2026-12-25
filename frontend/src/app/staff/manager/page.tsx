'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard,
  Users,
  ClipboardCheck,
  ShoppingCart,
  Store,
  Package,
  RefreshCw,
  AlertCircle,
  ArrowRight
} from 'lucide-react';

export default function ManagerDashboard() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [overview, setOverview] = useState<any>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [roleBreakdown, setRoleBreakdown] = useState<Record<string, number>>({});

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null;
      const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
      const [statsRes, ordersRes] = await Promise.all([
        fetch('/api/admin/platform-stats', { headers }),
        fetch('/api/admin/orders?limit=20', { headers })
      ]);

      if (!statsRes.ok) {
        const d = await statsRes.json().catch(() => ({}));
        throw new Error(d.error || 'Failed to load operations summary');
      }
      const statsData = await statsRes.json();
      setOverview(statsData.overview || null);
      setRoleBreakdown(statsData.breakdown?.roles || {});

      if (ordersRes.ok) {
        const ordersData = await ordersRes.json();
        setOrders(ordersData.orders || []);
      }
    } catch (err: any) {
      setError(err.message || 'Unable to load operations dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const pendingApprovals =
    (overview?.pendingStores || 0) +
    (overview?.pendingProducts || 0) +
    (overview?.pendingVerifications || 0);

  return (
    <div className="min-h-screen zb-dashboard-bg p-6 font-sans text-[#1F2937]">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900">
              Operations Manager Dashboard
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              Live database overview of platform teams, pending approvals, and active orders.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={loadData}
              className="flex items-center gap-2 bg-white border border-gray-200 text-gray-700 px-3.5 py-2 rounded-xl text-xs font-bold hover:bg-gray-50"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
            </button>
            <Link
              href="/admin"
              className="flex items-center gap-2 bg-[#FFC107] text-gray-900 font-bold px-4 py-2 rounded-xl text-xs shadow-xs hover:bg-[#FFB800]"
            >
              Open Unified Admin Console <ArrowRight size={14} />
            </Link>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between">
            <span className="flex items-center gap-2">
              <AlertCircle size={16} /> {error}
            </span>
            <button onClick={loadData} className="px-3 py-1 rounded-lg bg-rose-600 text-white font-bold">
              Retry
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="glass-primary rounded-2xl border border-gray-200 p-5 flex items-center gap-4">
            <div className="p-3 rounded-xl bg-blue-50 text-blue-600">
              <Users size={20} />
            </div>
            <div>
              <p className="text-2xl font-black text-gray-900">{loading ? '...' : overview?.totalUsers || 0}</p>
              <p className="text-xs text-gray-500">Total Users</p>
            </div>
          </div>
          <div className="glass-primary rounded-2xl border border-gray-200 p-5 flex items-center gap-4">
            <div className="p-3 rounded-xl bg-amber-50 text-amber-600">
              <ClipboardCheck size={20} />
            </div>
            <div>
              <p className="text-2xl font-black text-gray-900">{loading ? '...' : pendingApprovals}</p>
              <p className="text-xs text-gray-500">Pending Approvals</p>
            </div>
          </div>
          <div className="glass-primary rounded-2xl border border-gray-200 p-5 flex items-center gap-4">
            <div className="p-3 rounded-xl bg-indigo-50 text-indigo-600">
              <Store size={20} />
            </div>
            <div>
              <p className="text-2xl font-black text-gray-900">{loading ? '...' : overview?.totalStores || 0}</p>
              <p className="text-xs text-gray-500">Registered Stores</p>
            </div>
          </div>
          <div className="glass-primary rounded-2xl border border-gray-200 p-5 flex items-center gap-4">
            <div className="p-3 rounded-xl bg-emerald-50 text-emerald-600">
              <ShoppingCart size={20} />
            </div>
            <div>
              <p className="text-2xl font-black text-gray-900">{loading ? '...' : overview?.totalOrders || 0}</p>
              <p className="text-xs text-gray-500">Total Orders</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Live Role Headcount */}
          <div className="glass-primary rounded-2xl border border-gray-200 p-5">
            <h2 className="text-sm font-black text-gray-900 uppercase tracking-wider mb-4 flex items-center gap-2">
              <LayoutDashboard size={16} className="text-[#FFC107]" /> Active Role Roster
            </h2>
            {Object.keys(roleBreakdown).length === 0 ? (
              <p className="text-xs text-gray-400 py-8 text-center">No role counts available.</p>
            ) : (
              <div className="space-y-2">
                {Object.entries(roleBreakdown).map(([roleName, count]) => (
                  <div
                    key={roleName}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-white/80 border border-gray-100 text-xs"
                  >
                    <span className="font-bold text-gray-800">{roleName.replace(/_/g, ' ')}</span>
                    <span className="font-mono font-black px-2 py-0.5 rounded bg-amber-50 text-amber-800">
                      {count}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Live Orders Queue */}
          <div className="lg:col-span-2 glass-primary rounded-2xl border border-gray-200 p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-black text-gray-900 uppercase tracking-wider flex items-center gap-2">
                <Package size={16} className="text-[#FFC107]" /> Recent Orders Queue
              </h2>
              <Link href="/admin?tab=orders" className="text-xs font-bold text-amber-700 hover:underline">
                Manage All
              </Link>
            </div>
            {orders.length === 0 ? (
              <p className="text-xs text-gray-400 py-10 text-center">
                No orders recorded yet. New marketplace orders will appear here.
              </p>
            ) : (
              <div className="divide-y divide-gray-100 text-xs">
                {orders.map((o) => (
                  <div key={o.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-mono font-bold text-gray-900">#{o.id.slice(0, 8).toUpperCase()}</p>
                      <p className="text-gray-500">
                        {o.customer?.name || 'Customer'} · {o.store?.name || 'Store'}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-black text-gray-900">৳{Number(o.total || 0).toLocaleString()}</p>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">
                        {o.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
