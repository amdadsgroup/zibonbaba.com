'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  User,
  Shield,
  ShoppingCart,
  Store,
  Wallet,
  MapPin,
  Activity,
  Ban,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Headphones,
  Share2,
  Bike,
  Clock
} from 'lucide-react';

export default function AdminUserDetailPage() {
  const params = useParams();
  const router = useRouter();
  const userId = typeof params?.id === 'string' ? params.id : '';

  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'orders' | 'wallet' | 'activity'>('overview');

  const getHeaders = () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
  };

  const fetchUser = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, { headers: getHeaders() });
      const data = await res.json().catch(() => null);
      if (res.status === 401 || res.status === 403) {
        router.push('/admin/login');
        return;
      }
      if (!res.ok) {
        setError(data?.error || 'Failed to load user details.');
        return;
      }
      setUser(data.user);
    } catch {
      setError('Network error loading user record.');
    } finally {
      setLoading(false);
    }
  }, [userId, router]);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  const handlePatch = async (payload: Record<string, any>, label: string) => {
    setSaving(true);
    setError(null);
    setActionMsg(null);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || `Failed to ${label}.`);
        return;
      }
      setActionMsg(data?.message || `Updated (${label}).`);
      await fetchUser();
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen zb-dashboard-bg flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#FFC107]" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen zb-dashboard-bg p-8 flex flex-col items-center justify-center text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-rose-500" />
        <p className="text-sm font-bold text-neutral-800">{error || 'User account not found.'}</p>
        <Link
          href="/admin?tab=admin-users"
          className="px-4 py-2 rounded-xl bg-[#FFC107] text-neutral-900 text-xs font-bold"
        >
          Back to User Management
        </Link>
      </div>
    );
  }

  const isSuspended = user.status === 'SUSPENDED' || user.status === 'BLOCKED';

  return (
    <div className="min-h-screen zb-dashboard-bg text-neutral-800 p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Breadcrumb + Back */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/admin?tab=admin-users"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-600 hover:text-amber-600"
          >
            <ArrowLeft size={15} /> Back to Admin Control Center
          </Link>
          <span className="text-[11px] font-mono text-neutral-400">User ID: {user.id}</span>
        </div>

        {/* Profile Header Card */}
        <div className="glass-primary rounded-2xl border border-neutral-200 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-neutral-900 text-[#FFC107] font-black text-xl flex items-center justify-center shrink-0">
              {(user.name || user.email || 'U').charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-black text-neutral-900">{user.name || user.email}</h1>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-100 text-amber-900 border border-amber-200">
                  {user.role}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                    isSuspended
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  {user.status}
                </span>
              </div>
              <p className="text-xs text-neutral-500 mt-1">
                {user.email} {user.phone ? `• ${user.phone}` : ''} • Joined{' '}
                {new Date(user.createdAt).toLocaleDateString()}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              disabled={saving}
              value={user.role}
              onChange={(e) => handlePatch({ role: e.target.value }, 'change role')}
              className="px-3 py-2 rounded-xl bg-white border border-neutral-200 text-xs font-bold text-neutral-800 outline-none focus:border-amber-400"
            >
              {[
                'ADMIN',
                'MANAGER',
                'ACCOUNTANT',
                'CUSTOMER_SUPPORT',
                'MARKETING',
                'WAREHOUSE_MANAGER',
                'INVENTORY_MANAGER',
                'DELIVERY_MANAGER',
                'VENDOR_ADMIN',
                'VENDOR_STAFF',
                'RESELLER',
                'DELIVERY_MAN',
                'CUSTOMER'
              ].map((r) => (
                <option key={r} value={r}>
                  {r.replace(/_/g, ' ')}
                </option>
              ))}
            </select>

            <button
              disabled={saving}
              onClick={() =>
                handlePatch(
                  { status: isSuspended ? 'ACTIVE' : 'SUSPENDED' },
                  isSuspended ? 'reactivate account' : 'suspend account'
                )
              }
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors disabled:opacity-50 ${
                isSuspended
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-rose-600 hover:bg-rose-700 text-white'
              }`}
            >
              {isSuspended ? <CheckCircle2 size={14} /> : <Ban size={14} />}
              {isSuspended ? 'Reactivate Account' : 'Suspend Account'}
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
            {error}
          </div>
        )}
        {actionMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
            {actionMsg}
          </div>
        )}

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="glass-primary p-4 rounded-2xl border border-neutral-200">
            <span className="text-[11px] font-bold text-neutral-400 uppercase flex items-center gap-1">
              <Wallet size={12} /> Wallet Balance
            </span>
            <p className="text-xl font-black text-neutral-900 mt-1">
              ৳{Number(user.walletBalance || 0).toLocaleString()}
            </p>
            <span className="text-[11px] text-neutral-500">{user.loyaltyPoints || 0} Loyalty Pts</span>
          </div>
          <div className="glass-primary p-4 rounded-2xl border border-neutral-200">
            <span className="text-[11px] font-bold text-neutral-400 uppercase flex items-center gap-1">
              <ShoppingCart size={12} /> Orders
            </span>
            <p className="text-xl font-black text-neutral-900 mt-1">{(user.orders || []).length}</p>
            <span className="text-[11px] text-neutral-500">Recent orders linked</span>
          </div>
          <div className="glass-primary p-4 rounded-2xl border border-neutral-200">
            <span className="text-[11px] font-bold text-neutral-400 uppercase flex items-center gap-1">
              <Store size={12} /> Stores / Referrals
            </span>
            <p className="text-xl font-black text-neutral-900 mt-1">
              {(user.stores || []).length} / {(user.referrals || []).length}
            </p>
            <span className="text-[11px] text-neutral-500">Stores • Referrals</span>
          </div>
          <div className="glass-primary p-4 rounded-2xl border border-neutral-200">
            <span className="text-[11px] font-bold text-neutral-400 uppercase flex items-center gap-1">
              <Headphones size={12} /> Tickets / Sessions
            </span>
            <p className="text-xl font-black text-neutral-900 mt-1">
              {(user.tickets || []).length} / {(user.sessions || []).length}
            </p>
            <span className="text-[11px] text-neutral-500">Support • Active sessions</span>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex items-center gap-2 border-b border-neutral-200 pb-2 overflow-x-auto">
          {[
            { id: 'overview', label: 'Profile, Stores & Addresses', icon: User },
            { id: 'orders', label: `Orders (${(user.orders || []).length})`, icon: ShoppingCart },
            { id: 'wallet', label: `Transactions (${(user.walletTransactions || []).length})`, icon: Wallet },
            { id: 'activity', label: `Audit & Login History (${(user.auditLogs || []).length})`, icon: Activity }
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap ${
                  activeTab === tab.id ? 'bg-[#FFC107] text-neutral-900' : 'text-neutral-600 hover:bg-neutral-100'
                }`}
              >
                <Icon size={14} /> {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="glass-primary p-5 rounded-2xl border border-neutral-200 space-y-3">
              <h2 className="text-xs font-black uppercase tracking-wider text-neutral-600 flex items-center gap-1.5">
                <MapPin size={14} className="text-amber-600" /> Saved Addresses ({(user.addresses || []).length})
              </h2>
              {(user.addresses || []).length === 0 ? (
                <p className="text-xs text-neutral-400">No saved addresses on file.</p>
              ) : (
                (user.addresses || []).map((a: any) => (
                  <div key={a.id} className="p-3 rounded-xl bg-white border border-neutral-200 text-xs">
                    <span className="font-bold text-neutral-900">{a.label}</span>
                    <p className="text-neutral-600 mt-0.5">
                      {a.addressLine1}, {a.city}
                    </p>
                  </div>
                ))
              )}
            </div>

            <div className="glass-primary p-5 rounded-2xl border border-neutral-200 space-y-3">
              <h2 className="text-xs font-black uppercase tracking-wider text-neutral-600 flex items-center gap-1.5">
                <Shield size={14} className="text-amber-600" /> Connected Role Profiles
              </h2>
              {user.stores?.length > 0 && (
                <div className="space-y-2">
                  {user.stores.map((s: any) => (
                    <div key={s.id} className="p-3 rounded-xl bg-white border border-neutral-200 text-xs flex justify-between">
                      <div>
                        <p className="font-bold text-neutral-900">{s.name}</p>
                        <p className="text-[11px] text-neutral-500">
                          {s._count?.products || 0} products • {s._count?.orders || 0} orders
                        </p>
                      </div>
                      <span className="text-[10px] font-bold text-emerald-700">
                        {s.isApproved ? 'Approved' : 'Pending'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              {user.resellerProfile && (
                <div className="p-3 rounded-xl bg-amber-50/50 border border-amber-200 text-xs flex items-center gap-2">
                  <Share2 size={14} className="text-amber-600" />
                  <span>Reseller Profile Active • Referral Code: {user.referralCode || 'N/A'}</span>
                </div>
              )}
              {user.deliveryProfile && (
                <div className="p-3 rounded-xl bg-blue-50/50 border border-blue-200 text-xs flex items-center gap-2">
                  <Bike size={14} className="text-blue-600" />
                  <span>
                    Delivery Profile • Status: {user.deliveryProfile.status || 'ACTIVE'}
                  </span>
                </div>
              )}
              {!user.stores?.length && !user.resellerProfile && !user.deliveryProfile && (
                <p className="text-xs text-neutral-400">
                  Standard {user.role.replace(/_/g, ' ')} account without store/rider sub-profiles.
                </p>
              )}
            </div>
          </div>
        )}

        {activeTab === 'orders' && (
          <div className="glass-primary rounded-2xl border border-neutral-200 overflow-hidden">
            {(user.orders || []).length === 0 ? (
              <p className="py-12 text-center text-xs text-neutral-400">No orders linked to this user.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-neutral-50 border-b border-neutral-100 text-[11px] uppercase text-neutral-400">
                    <tr>
                      <th className="py-3 px-4">Order ID</th>
                      <th className="py-3 px-4">Store</th>
                      <th className="py-3 px-4 text-right">Total</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {user.orders.map((o: any) => (
                      <tr key={o.id}>
                        <td className="py-3 px-4 font-mono font-bold">#{o.id.slice(0, 8).toUpperCase()}</td>
                        <td className="py-3 px-4">{o.store?.name || 'Zibonbaba'}</td>
                        <td className="py-3 px-4 text-right font-bold">৳{Number(o.total || 0).toLocaleString()}</td>
                        <td className="py-3 px-4 font-semibold">{o.status}</td>
                        <td className="py-3 px-4 text-neutral-500">{new Date(o.createdAt).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'wallet' && (
          <div className="glass-primary rounded-2xl border border-neutral-200 overflow-hidden">
            {(user.walletTransactions || []).length === 0 ? (
              <p className="py-12 text-center text-xs text-neutral-400">No wallet transactions recorded.</p>
            ) : (
              <div className="divide-y divide-neutral-100">
                {user.walletTransactions.map((t: any) => (
                  <div key={t.id} className="p-4 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold text-neutral-800">{t.type} — {t.description || 'Transaction'}</p>
                      <p className="text-[11px] text-neutral-400">{new Date(t.createdAt).toLocaleString()}</p>
                    </div>
                    <span className="font-black text-neutral-900">৳{Number(t.amount || 0).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'activity' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="glass-primary p-5 rounded-2xl border border-neutral-200 space-y-3">
              <h3 className="text-xs font-black uppercase text-neutral-600">Audit Actions</h3>
              {(user.auditLogs || []).length === 0 ? (
                <p className="text-xs text-neutral-400">No audit entries recorded for this user.</p>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {user.auditLogs.map((log: any) => (
                    <div key={log.id} className="p-2.5 rounded-xl bg-white border border-neutral-200 text-xs">
                      <p className="font-semibold text-neutral-800 break-words">{log.action}</p>
                      <p className="text-[10px] text-neutral-400 mt-1 flex items-center gap-1">
                        <Clock size={10} /> {new Date(log.createdAt).toLocaleString()} • IP: {log.ipAddress || 'Unknown'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="glass-primary p-5 rounded-2xl border border-neutral-200 space-y-3">
              <h3 className="text-xs font-black uppercase text-neutral-600">Recent Login History</h3>
              {(user.loginHistory || []).length === 0 ? (
                <p className="text-xs text-neutral-400">No login records found.</p>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {user.loginHistory.map((h: any) => (
                    <div key={h.id} className="p-2.5 rounded-xl bg-white border border-neutral-200 text-xs flex justify-between">
                      <div>
                        <p className="font-semibold text-neutral-800">{h.ipAddress || 'Unknown IP'}</p>
                        <p className="text-[10px] text-neutral-400">{new Date(h.createdAt).toLocaleString()}</p>
                      </div>
                      <span className={`text-[10px] font-bold ${h.success ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {h.success ? 'SUCCESS' : 'FAILED'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
