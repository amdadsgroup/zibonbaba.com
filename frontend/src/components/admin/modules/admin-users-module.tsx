'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import {
  Users,
  UserPlus,
  ShieldCheck,
  Search,
  Mail,
  Phone,
  Clock,
  CheckCircle2,
  XCircle,
  Edit3,
  Trash2,
  RefreshCw,
  AlertCircle,
  Eye,
  X,
  ChevronLeft,
  ChevronRight,
  UserCheck,
  UserX
} from 'lucide-react';
import { AdminUserItem } from '../types';
import {
  dashboardFetch,
  getCachedDashboardData,
  invalidateDashboardClientCache
} from '@/lib/dashboardFetch';

interface ManagedUserRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  status: string;
  ordersCount?: number;
  addressesCount?: number;
  ticketsCount?: number;
  walletBalance?: number;
  loyaltyPoints?: number;
  twoFactorEnabled?: boolean;
  lastLoginAt?: string | null;
  suspendedReason?: string | null;
  stores?: { id: string; name: string; isApproved: boolean }[];
  createdAt: string;
}

interface AdminUsersModuleProps {
  adminUsers?: AdminUserItem[];
  onAddUser?: (user: Partial<AdminUserItem>) => Promise<void>;
  onUpdateStatus?: (id: string, status: 'ACTIVE' | 'DISABLED') => Promise<void>;
  onDeleteUser?: (id: string) => Promise<void>;
}

const KNOWN_ROLES = [
  'ADMIN',
  'MANAGER',
  'FINANCE_ADMIN',
  'OPERATIONS_MANAGER',
  'ACCOUNTANT',
  'CUSTOMER_SUPPORT',
  'SUPPORT_AGENT',
  'MARKETING',
  'WAREHOUSE_MANAGER',
  'INVENTORY_MANAGER',
  'DELIVERY_MANAGER',
  'AREA_MANAGER',
  'VENDOR_ADMIN',
  'VENDOR_STAFF',
  'RESELLER',
  'DELIVERY_MAN',
  'CUSTOMER'
];

export function AdminUsersModule({}: AdminUsersModuleProps) {
  const [users, setUsers] = useState<ManagedUserRecord[]>([]);
  const [availableRoles, setAvailableRoles] = useState<string[]>(KNOWN_ROLES);
  const [roleCounts, setRoleCounts] = useState<Record<string, number>>({});
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const limit = 25;

  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const hasLoadedOnceRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);

  // Modals & Inspector
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<ManagedUserRecord | null>(null);
  const [inspectingUser, setInspectingUser] = useState<any | null>(null);
  const [bulkRoleTarget, setBulkRoleTarget] = useState('CUSTOMER');
  const [submitting, setSubmitting] = useState(false);

  // Create Form State
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formRole, setFormRole] = useState('CUSTOMER');
  const [formStatus, setFormStatus] = useState('ACTIVE');
  const [formPassword, setFormPassword] = useState('');

  // Edit Form State
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRole, setEditRole] = useState('');
  const [editStatus, setEditStatus] = useState('');
  const [editReason, setEditReason] = useState('');
  const [editPassword, setEditPassword] = useState('');

  const getHeaders = () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
  };

  const buildUsersUrl = useCallback(() => {
    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('limit', String(limit));
    if (roleFilter !== 'ALL') params.set('role', roleFilter);
    if (statusFilter !== 'ALL') params.set('status', statusFilter);
    if (searchTerm.trim()) params.set('search', searchTerm.trim());
    if (dateFrom) params.set('dateFrom', dateFrom);
    if (dateTo) params.set('dateTo', dateTo);
    return `/api/admin/users?${params.toString()}`;
  }, [page, roleFilter, statusFilter, searchTerm, dateFrom, dateTo]);

  const fetchUsers = useCallback(
    async (forceRefresh = false) => {
      const url = buildUsersUrl();

      // Hydrate synchronously from client SWR cache so returning to this tab is instant
      if (!forceRefresh) {
        const cached = getCachedDashboardData<any>(url);
        if (cached) {
          setUsers(cached.users || []);
          setTotal(cached.total || 0);
          setTotalPages(cached.totalPages || 1);
          setRoleCounts(cached.roleCounts || {});
          setLoading(false);
          hasLoadedOnceRef.current = true;
        }
      }

      if (abortRef.current) abortRef.current.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (hasLoadedOnceRef.current) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const data = await dashboardFetch<any>(url, {
          ttlMs: 15_000,
          timeoutMs: 12_000,
          forceRefresh,
          signal: controller.signal
        });

        setUsers(data.users || []);
        setTotal(data.total || 0);
        setTotalPages(data.totalPages || 1);
        setRoleCounts(data.roleCounts || {});
        setSelectedIds([]);
        hasLoadedOnceRef.current = true;
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
        setError(err.message || 'Failed to fetch user directory.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [buildUsersUrl]
  );

  // Fetch immediately on mount/filter/page change; debounce only when typing search
  useEffect(() => {
    const delay = searchTerm.trim() ? 220 : 0;
    if (delay === 0) {
      fetchUsers(false);
      return () => {
        if (abortRef.current) abortRef.current.abort();
      };
    }
    const timer = setTimeout(() => {
      fetchUsers(false);
    }, delay);
    return () => {
      clearTimeout(timer);
      if (abortRef.current) abortRef.current.abort();
    };
  }, [fetchUsers, searchTerm]);

  // Fetch custom roles via cached dashboardFetch (60s TTL)
  useEffect(() => {
    dashboardFetch<any>('/api/admin/roles', { ttlMs: 60_000, timeoutMs: 10_000 })
      .then((data) => {
        if (data?.roles && Array.isArray(data.roles)) {
          const names = Array.from(
            new Set([...KNOWN_ROLES, ...data.roles.map((r: any) => String(r.name))])
          );
          setAvailableRoles(names);
        }
      })
      .catch(() => {});
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          fullName: formName,
          email: formEmail,
          phone: formPhone,
          role: formRole,
          status: formStatus,
          password: formPassword
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create user');
      setNotice(data.message || `User ${formEmail} created.`);
      setIsCreateOpen(false);
      setFormName('');
      setFormEmail('');
      setFormPhone('');
      setFormPassword('');
      invalidateDashboardClientCache('/api/admin/users');
      await fetchUsers(true);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (u: ManagedUserRecord) => {
    setEditingUser(u);
    setEditName(u.name);
    setEditPhone(u.phone === 'N/A' ? '' : u.phone);
    setEditRole(u.role);
    setEditStatus(u.status);
    setEditReason(u.suspendedReason || '');
    setEditPassword('');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const payload: any = {
        fullName: editName,
        phone: editPhone || null,
        role: editRole,
        status: editStatus,
        suspendedReason: editReason || undefined
      };
      if (editPassword.trim()) payload.password = editPassword.trim();

      const res = await fetch(`/api/admin/users/${editingUser.id}`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update user');
      setNotice(data.message || `Updated ${editingUser.email}.`);
      setEditingUser(null);
      invalidateDashboardClientCache('/api/admin/users');
      await fetchUsers(true);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (u: ManagedUserRecord) => {
    const nextStatus = u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    if (
      nextStatus === 'SUSPENDED' &&
      !confirm(`Suspend account ${u.email}? Active sessions will be revoked immediately.`)
    ) {
      return;
    }
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/users/${u.id}`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ status: nextStatus })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Status update failed');
      setNotice(`Account ${u.email} is now ${nextStatus}.`);
      invalidateDashboardClientCache('/api/admin/users');
      await fetchUsers(true);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDeleteUser = async (u: ManagedUserRecord) => {
    if (!confirm(`Permanently delete user account ${u.email}? This action cannot be undone.`)) {
      return;
    }
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/users/${u.id}`, {
        method: 'DELETE',
        headers: getHeaders()
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete user');
      setNotice(data.message || `Deleted ${u.email}.`);
      invalidateDashboardClientCache('/api/admin/users');
      await fetchUsers(true);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleInspectUser = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/users/${id}`, { headers: getHeaders() });
      const data = await res.json();
      if (res.ok && data.user) setInspectingUser(data.user);
    } catch (_) {}
  };

  const handleBulkAction = async (action: 'ACTIVATE' | 'SUSPEND' | 'CHANGE_ROLE' | 'DELETE') => {
    if (selectedIds.length === 0) return;
    if (
      (action === 'DELETE' || action === 'SUSPEND') &&
      !confirm(`Confirm bulk ${action} on ${selectedIds.length} selected account(s)?`)
    ) {
      return;
    }
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/users/bulk', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          action,
          userIds: selectedIds,
          ...(action === 'CHANGE_ROLE' ? { role: bulkRoleTarget } : {})
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Bulk operation failed');
      setNotice(data.message || 'Bulk action completed.');
      invalidateDashboardClientCache('/api/admin/users');
      await fetchUsers(true);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const toggleSelectAll = (checked: boolean) => {
    setSelectedIds(checked ? users.map((u) => u.id) : []);
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const totalAllUsers = Object.values(roleCounts).reduce((a, b) => a + b, 0) || total;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-6 h-6 text-[#FFC107]" /> Centralized All-Role User Management
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage Admins, Customers, Sellers, Resellers, Delivery Personnel, and Staff from one unified directory.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => fetchUsers(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 glass-secondary border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-xl"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button
            onClick={() => setIsCreateOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#FFC107] hover:bg-[#FFB800] text-slate-900 font-bold text-xs rounded-xl shadow-sm"
          >
            <UserPlus className="w-4 h-4" /> Create Account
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

      {/* Real Role Count Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'All Accounts', value: totalAllUsers, role: 'ALL' },
          { label: 'Admins', value: roleCounts['ADMIN'] || 0, role: 'ADMIN' },
          { label: 'Customers', value: roleCounts['CUSTOMER'] || 0, role: 'CUSTOMER' },
          { label: 'Sellers', value: roleCounts['VENDOR_ADMIN'] || 0, role: 'VENDOR_ADMIN' },
          { label: 'Resellers', value: roleCounts['RESELLER'] || 0, role: 'RESELLER' },
          {
            label: 'Delivery',
            value: (roleCounts['DELIVERY_MAN'] || 0) + (roleCounts['DELIVERY_MANAGER'] || 0),
            role: 'DELIVERY_MAN'
          }
        ].map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={() => {
              setRoleFilter(card.role);
              setPage(1);
            }}
            className={`p-3.5 rounded-2xl border text-left transition-all ${
              roleFilter === card.role
                ? 'bg-[#FFC107]/15 border-[#FFC107] shadow-xs'
                : 'glass-primary border-slate-200 hover:bg-white'
            }`}
          >
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{card.label}</p>
            <p className="text-xl font-black text-slate-900 mt-0.5">{card.value}</p>
          </button>
        ))}
      </div>

      {/* Search & Filter Toolbar */}
      <div className="glass-secondary p-4 rounded-2xl border border-slate-200 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="relative md:col-span-4">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search name, email, phone, or store..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              className="w-full pl-9 pr-4 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FFC107]"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            className="md:col-span-3 px-3 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FFC107]"
          >
            <option value="ALL">Role: All Platform Roles</option>
            {availableRoles.map((r) => (
              <option key={r} value={r}>
                {r.replace(/_/g, ' ')}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="md:col-span-2 px-3 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FFC107]"
          >
            <option value="ALL">Status: All</option>
            <option value="ACTIVE">Active</option>
            <option value="PENDING">Pending</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="BLOCKED">Blocked</option>
          </select>

          <div className="md:col-span-3 flex items-center gap-1.5">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="w-1/2 px-2 py-2 text-[11px] bg-white border border-slate-200 rounded-xl"
              title="Registered From"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="w-1/2 px-2 py-2 text-[11px] bg-white border border-slate-200 rounded-xl"
              title="Registered To"
            />
          </div>
        </div>

        {/* Bulk Actions Bar */}
        {selectedIds.length > 0 && (
          <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-bold text-amber-800">
              {selectedIds.length} account(s) selected
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                disabled={submitting}
                onClick={() => handleBulkAction('ACTIVATE')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold"
              >
                <UserCheck className="w-3.5 h-3.5" /> Activate
              </button>
              <button
                disabled={submitting}
                onClick={() => handleBulkAction('SUSPEND')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold"
              >
                <UserX className="w-3.5 h-3.5" /> Suspend
              </button>
              <div className="inline-flex items-center gap-1">
                <select
                  value={bulkRoleTarget}
                  onChange={(e) => setBulkRoleTarget(e.target.value)}
                  className="px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-semibold"
                >
                  {availableRoles.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <button
                  disabled={submitting}
                  onClick={() => handleBulkAction('CHANGE_ROLE')}
                  className="px-3 py-1.5 rounded-lg bg-[#FFC107] text-slate-900 text-xs font-bold hover:bg-[#FFB800]"
                >
                  Assign Role
                </button>
              </div>
              <button
                disabled={submitting}
                onClick={() => handleBulkAction('DELETE')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Users Table */}
      <div className="glass-primary rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase">
                <th className="py-3.5 px-4 w-10">
                  <input
                    type="checkbox"
                    checked={users.length > 0 && selectedIds.length === users.length}
                    onChange={(e) => toggleSelectAll(e.target.checked)}
                    className="w-4 h-4 accent-[#FFC107]"
                  />
                </th>
                <th className="py-3.5 px-4">User Account</th>
                <th className="py-3.5 px-4">Role</th>
                <th className="py-3.5 px-4">Contact</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Activity</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && users.length === 0 ? (
                Array.from({ length: 6 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="py-3.5 px-4"><div className="w-4 h-4 rounded bg-slate-200" /></td>
                    <td className="py-3.5 px-4"><div className="h-3.5 w-36 rounded bg-slate-200 mb-1.5" /><div className="h-2.5 w-24 rounded bg-slate-100" /></td>
                    <td className="py-3.5 px-4"><div className="h-5 w-20 rounded-full bg-slate-200" /></td>
                    <td className="py-3.5 px-4"><div className="h-3 w-32 rounded bg-slate-200" /></td>
                    <td className="py-3.5 px-4"><div className="h-5 w-16 rounded-full bg-slate-200" /></td>
                    <td className="py-3.5 px-4"><div className="h-3 w-20 rounded bg-slate-200" /></td>
                    <td className="py-3.5 px-4 text-right"><div className="h-6 w-20 rounded bg-slate-200 ml-auto" /></td>
                  </tr>
                ))
              ) : error && users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 px-4 text-center">
                    <div className="inline-flex flex-col items-center gap-2.5 max-w-md">
                      <AlertCircle className="w-6 h-6 text-rose-500" />
                      <p className="text-xs font-semibold text-rose-600">{error}</p>
                      <button
                        type="button"
                        onClick={() => fetchUsers(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#FFC107] hover:bg-[#FFB800] text-slate-900 text-xs font-bold"
                      >
                        <RefreshCw className="w-3.5 h-3.5" /> Retry
                      </button>
                    </div>
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No user accounts found matching your filters.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(u.id)}
                        onChange={() => toggleSelectOne(u.id)}
                        className="w-4 h-4 accent-[#FFC107]"
                      />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-900 font-black flex items-center justify-center shrink-0">
                          {u.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-bold text-slate-900">{u.name}</p>
                          <p className="text-[11px] text-slate-400 font-mono">
                            Joined {new Date(u.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          u.role === 'ADMIN'
                            ? 'bg-amber-100 text-amber-900 border-amber-300'
                            : u.role === 'VENDOR_ADMIN'
                            ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                            : u.role === 'RESELLER'
                            ? 'bg-purple-50 text-purple-700 border-purple-200'
                            : u.role === 'DELIVERY_MAN' || u.role === 'DELIVERY_MANAGER'
                            ? 'bg-sky-50 text-sky-700 border-sky-200'
                            : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {u.role === 'ADMIN' && <ShieldCheck className="w-3 h-3" />}
                        {u.role.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      <span className="flex items-center gap-1">
                        <Mail className="w-3 h-3 text-slate-400" /> {u.email}
                      </span>
                      <span className="flex items-center gap-1 text-[11px] text-slate-400">
                        <Phone className="w-3 h-3" /> {u.phone}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      {u.status === 'ACTIVE' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-600 font-bold">
                          <XCircle className="w-3.5 h-3.5" /> {u.status}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500">
                      <div className="flex items-center gap-1 text-[11px]">
                        <Clock className="w-3 h-3 text-slate-400" />
                        {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleDateString() : 'Never logged in'}
                      </div>
                      <span className="text-[10px] text-slate-400">
                        {u.ordersCount || 0} orders · {u.ticketsCount || 0} tickets
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => handleInspectUser(u.id)}
                          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-900"
                          title="View Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openEditModal(u)}
                          className="p-1.5 rounded-lg hover:bg-amber-50 text-slate-500 hover:text-amber-700"
                          title="Edit Role & Account"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleToggleStatus(u)}
                          className="px-2 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-[11px] font-semibold text-slate-700"
                        >
                          {u.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                        </button>
                        <button
                          onClick={() => handleDeleteUser(u)}
                          className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600"
                          title="Delete Account"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/60 flex items-center justify-between text-xs text-slate-600">
          <span>
            Showing {users.length} of {total} accounts (Page {page} of {totalPages})
          </span>
          <div className="flex items-center gap-1.5">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Create User Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="glass-primary rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#FFC107]" /> Create Platform Account
              </h3>
              <button onClick={() => setIsCreateOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateUser} className="p-6 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Phone Number</label>
                <input
                  type="tel"
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Initial Password (min 8 chars) *</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={formPassword}
                  onChange={(e) => setFormPassword(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">Role</label>
                  <select
                    value={formRole}
                    onChange={(e) => setFormRole(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-semibold"
                  >
                    {availableRoles.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">Status</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-semibold"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="PENDING">PENDING</option>
                    <option value="SUSPENDED">SUSPENDED</option>
                  </select>
                </div>
              </div>
              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#FFC107] hover:bg-[#FFB800] text-slate-900 font-bold disabled:opacity-50"
                >
                  {submitting ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="glass-primary rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-sm">Edit Account — {editingUser.email}</h3>
              <button onClick={() => setEditingUser(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-6 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Phone</label>
                <input
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">Assigned Role</label>
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-semibold"
                  >
                    {availableRoles.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">Status</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-semibold"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="PENDING">PENDING</option>
                    <option value="SUSPENDED">SUSPENDED</option>
                    <option value="BLOCKED">BLOCKED</option>
                  </select>
                </div>
              </div>
              {(editStatus === 'SUSPENDED' || editStatus === 'BLOCKED') && (
                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">Suspension Reason</label>
                  <input
                    type="text"
                    value={editReason}
                    onChange={(e) => setEditReason(e.target.value)}
                    placeholder="Reason for restriction..."
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl"
                  />
                </div>
              )}
              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">
                  Reset Password (optional, min 8 chars)
                </label>
                <input
                  type="password"
                  minLength={8}
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  placeholder="Leave blank to keep existing password"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl"
                />
              </div>
              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#FFC107] hover:bg-[#FFB800] text-slate-900 font-bold disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Save Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* User Profile Inspector Drawer */}
      {inspectingUser && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white h-full shadow-2xl overflow-y-auto p-6 space-y-5 text-xs">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <div>
                <h3 className="text-base font-black text-slate-900">{inspectingUser.name || inspectingUser.email}</h3>
                <p className="text-slate-500 font-mono">{inspectingUser.id}</p>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href={`/admin/users/${inspectingUser.id}`}
                  className="px-2.5 py-1.5 rounded-lg bg-[#FFC107] hover:bg-[#FFB800] text-neutral-900 font-bold text-[11px]"
                >
                  Full Profile →
                </Link>
                <button onClick={() => setInspectingUser(null)} className="p-1.5 rounded-lg hover:bg-slate-100">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Role</span>
                <p className="font-bold text-slate-900 mt-0.5">{inspectingUser.role}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Status</span>
                <p className="font-bold text-slate-900 mt-0.5">{inspectingUser.status}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Wallet Balance</span>
                <p className="font-bold text-emerald-700 mt-0.5">৳{Number(inspectingUser.walletBalance || 0).toLocaleString()}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Loyalty Points</span>
                <p className="font-bold text-amber-700 mt-0.5">{inspectingUser.loyaltyPoints || 0} pts</p>
              </div>
            </div>

            <div>
              <h4 className="font-bold text-slate-800 uppercase mb-2">Addresses ({inspectingUser.addresses?.length || 0})</h4>
              {inspectingUser.addresses?.length > 0 ? (
                <div className="space-y-2">
                  {inspectingUser.addresses.map((a: any) => (
                    <div key={a.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <p className="font-bold">{a.label} — {a.fullName}</p>
                      <p className="text-slate-600">{a.addressLine1}, {a.city}, {a.country}</p>
                      <p className="text-slate-400 font-mono">{a.phone}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-400">No saved addresses.</p>
              )}
            </div>

            <div>
              <h4 className="font-bold text-slate-800 uppercase mb-2">Recent Orders ({inspectingUser.orders?.length || 0})</h4>
              {inspectingUser.orders?.length > 0 ? (
                <div className="space-y-2">
                  {inspectingUser.orders.map((o: any) => (
                    <div key={o.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex justify-between">
                      <span className="font-mono font-bold">#{o.id.slice(0, 8).toUpperCase()}</span>
                      <span>৳{Number(o.total).toLocaleString()} · {o.status}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-400">No order history.</p>
              )}
            </div>

            <div>
              <h4 className="font-bold text-slate-800 uppercase mb-2">Recent Login History ({inspectingUser.loginHistory?.length || 0})</h4>
              {inspectingUser.loginHistory?.length > 0 ? (
                <div className="space-y-1.5">
                  {inspectingUser.loginHistory.map((lh: any) => (
                    <div key={lh.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex justify-between font-mono text-[11px]">
                      <span>{lh.status} · {lh.ipAddress || 'unknown'}</span>
                      <span>{new Date(lh.createdAt).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-400">No login events recorded.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
