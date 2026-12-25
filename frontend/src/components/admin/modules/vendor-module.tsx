'use client';

import React, { useState, useEffect } from 'react';
import {
  Search,
  CheckCircle,
  XCircle,
  Eye,
  FileText,
  X,
  MapPin,
  ExternalLink,
  Loader2,
  AlertCircle,
  Shield,
  MessageSquare,
  RotateCcw,
  Ban,
  Save,
  Edit3
} from 'lucide-react';
import { VendorItem } from '../types';

interface VendorModuleProps {
  vendors: VendorItem[];
  isLoading: boolean;
  onApproveVendor: (id: string) => Promise<void>;
  onRejectVendor: (id: string, reason: string) => Promise<void>;
  onSuspendVendor: (id: string, reason: string) => Promise<void>;
  onRefresh: () => void;
}

export default function VendorModule({
  vendors,
  isLoading,
  onApproveVendor,
  onRejectVendor,
  onRefresh
}: VendorModuleProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'newest' | 'completion' | 'sales'>('newest');
  const [page, setPage] = useState(1);
  const pageSize = 12;

  const [selectedVendor, setSelectedVendor] = useState<VendorItem | null>(null);
  const [detailData, setDetailData] = useState<any | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailTab, setDetailTab] = useState<'profile' | 'documents' | 'catalog' | 'history'>('profile');

  // Moderation confirmation modal
  const [actionModal, setActionModal] = useState<{
    open: boolean;
    vendorId: string;
    vendorName: string;
    action: 'APPROVE' | 'REJECT' | 'REQUEST_INFO' | 'SUSPEND' | 'REACTIVATE';
  } | null>(null);
  const [actionNote, setActionNote] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Admin quick edit state inside drawer
  const [editMode, setEditMode] = useState(false);
  const [editForm, setEditForm] = useState<Record<string, string>>({});
  const [savingEdit, setSavingEdit] = useState(false);

  const getToken = () =>
    typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null;

  const loadVendorDetail = async (vendor: VendorItem) => {
    setSelectedVendor(vendor);
    setDetailData(null);
    setDetailTab('profile');
    setEditMode(false);
    setDetailLoading(true);
    try {
      const token = getToken();
      const res = await fetch(`/api/admin/sellers/${vendor.id}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      const data = await res.json();
      if (res.ok && data.store) {
        setDetailData(data);
        const bp = data.businessProfile || {};
        setEditForm({
          fullName: bp.fullName || data.store.owner?.profile?.fullName || '',
          primaryPhone: bp.primaryPhone || data.store.owner?.phone || '',
          businessName: bp.businessName || data.store.name || '',
          businessType: bp.businessType || '',
          businessCategory: bp.businessCategory || '',
          division: bp.division || '',
          district: bp.district || '',
          fullAddress: bp.fullAddress || '',
          commissionRate: String(data.store.commissionRate ?? 10)
        });
      }
    } finally {
      setDetailLoading(false);
    }
  };

  const openDocument = async (docId: string) => {
    const token = getToken();
    if (!token) return;
    const res = await fetch(`/api/seller/profile/documents/${docId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) {
      setFeedback({ type: 'err', text: 'Unable to open private document.' });
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleModerationConfirm = async () => {
    if (!actionModal) return;
    if (
      (actionModal.action === 'REJECT' ||
        actionModal.action === 'REQUEST_INFO' ||
        actionModal.action === 'SUSPEND') &&
      !actionNote.trim()
    ) {
      setFeedback({ type: 'err', text: 'Please provide a reason or note for this action.' });
      return;
    }

    setActionBusy(true);
    setFeedback(null);
    try {
      const token = getToken();
      const res = await fetch(`/api/admin/sellers/${actionModal.vendorId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          moderationAction: actionModal.action,
          note: actionNote.trim() || undefined
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Action failed.');
      setFeedback({
        type: 'ok',
        text: `Seller "${actionModal.vendorName}" updated (${actionModal.action}).`
      });
      setActionModal(null);
      setActionNote('');
      onRefresh();
      if (selectedVendor && selectedVendor.id === actionModal.vendorId) {
        await loadVendorDetail(selectedVendor);
      }
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setActionBusy(false);
    }
  };

  const handleSaveAdminEdit = async () => {
    if (!selectedVendor) return;
    setSavingEdit(true);
    setFeedback(null);
    try {
      const token = getToken();
      const res = await fetch(`/api/admin/sellers/${selectedVendor.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          commissionRate: Number(editForm.commissionRate),
          ownerName: editForm.fullName,
          ownerPhone: editForm.primaryPhone,
          profileUpdates: {
            fullName: editForm.fullName,
            primaryPhone: editForm.primaryPhone,
            businessName: editForm.businessName,
            businessType: editForm.businessType,
            businessCategory: editForm.businessCategory,
            division: editForm.division,
            district: editForm.district,
            fullAddress: editForm.fullAddress
          },
          note: 'Administrator edited seller profile information.'
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed.');
      setFeedback({ type: 'ok', text: 'Seller information updated successfully.' });
      setEditMode(false);
      onRefresh();
      await loadVendorDetail(selectedVendor);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setSavingEdit(false);
    }
  };

  // Filter, Sort, Paginate
  const filteredVendors = vendors
    .filter((v) => {
      const q = search.toLowerCase().trim();
      const matchesSearch =
        !q ||
        v.storeName.toLowerCase().includes(q) ||
        (v.businessName || '').toLowerCase().includes(q) ||
        v.ownerName.toLowerCase().includes(q) ||
        v.email.toLowerCase().includes(q) ||
        v.phone.toLowerCase().includes(q) ||
        (v.location || '').toLowerCase().includes(q);

      const st = (v.verificationStatus || (v.isApproved ? 'APPROVED' : 'PENDING_REVIEW')).toUpperCase();
      const matchesStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'APPROVED' && v.isApproved) ||
        (statusFilter === 'PENDING' && !v.isApproved && st !== 'REJECTED' && st !== 'SUSPENDED') ||
        (statusFilter === 'INFO_REQUESTED' && st === 'INFO_REQUESTED') ||
        (statusFilter === 'SUSPENDED' && (st === 'SUSPENDED' || st === 'REJECTED'));

      return matchesSearch && matchesStatus;
    })
    .sort((a, b) => {
      if (sortBy === 'completion') return (b.completionPercent || 0) - (a.completionPercent || 0);
      if (sortBy === 'sales') return b.revenue - a.revenue;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  const totalPages = Math.max(1, Math.ceil(filteredVendors.length / pageSize));
  const paginatedVendors = filteredVendors.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, sortBy]);

  const statusBadge = (st: string, isApproved: boolean) => {
    const key = (st || (isApproved ? 'APPROVED' : 'PENDING_REVIEW')).toUpperCase();
    const map: Record<string, { label: string; cls: string }> = {
      APPROVED: { label: 'Approved & Live', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
      PENDING_REVIEW: { label: 'Pending Review', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
      INCOMPLETE: { label: 'Incomplete Profile', cls: 'bg-neutral-100 text-neutral-600 border-neutral-200' },
      INFO_REQUESTED: { label: 'Info Requested', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
      REJECTED: { label: 'Rejected', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
      SUSPENDED: { label: 'Suspended', cls: 'bg-neutral-200 text-neutral-700 border-neutral-300' }
    };
    return map[key] || { label: key, cls: 'bg-neutral-100 text-neutral-700 border-neutral-200' };
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-black text-neutral-900 tracking-tight">
            Seller Management &amp; Business Profiles
          </h2>
          <p className="text-xs text-neutral-500 font-medium">
            Review complete seller profiles, verification documents, locations, store branding, and approval status.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          className="px-3.5 py-2 rounded-xl glass-secondary border border-neutral-200 text-xs font-bold text-neutral-700 hover:bg-neutral-50 self-start sm:self-auto"
        >
          Refresh Sellers
        </button>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          <span>{feedback.text}</span>
          <button onClick={() => setFeedback(null)}>
            <X size={14} />
          </button>
        </div>
      )}

      {/* Filters, Search & Sort */}
      <div className="glass-primary p-4 rounded-2xl border border-neutral-200/90 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by business name, owner, phone, email, or location..."
            className="w-full pl-9 pr-4 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs outline-none focus:border-amber-400 font-medium"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-neutral-100 rounded-xl text-xs font-bold text-neutral-600">
            {[
              { id: 'ALL', label: 'All' },
              { id: 'APPROVED', label: 'Approved' },
              { id: 'PENDING', label: 'Pending' },
              { id: 'INFO_REQUESTED', label: 'Info Requested' },
              { id: 'SUSPENDED', label: 'Suspended/Rejected' }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-2.5 py-1.5 rounded-lg whitespace-nowrap transition-all ${
                  statusFilter === tab.id ? 'bg-white text-neutral-900 shadow-2xs' : 'hover:text-neutral-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-bold text-neutral-700"
          >
            <option value="newest">Sort: Newest</option>
            <option value="completion">Sort: Completion %</option>
            <option value="sales">Sort: Gross Sales</option>
          </select>
        </div>
      </div>

      {/* Directory Table */}
      <div className="glass-primary rounded-2xl border border-neutral-200/90 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-neutral-100 bg-neutral-50/60 text-[11px] font-bold text-neutral-400 uppercase tracking-wider">
                <th className="py-3.5 px-4">Store / Business</th>
                <th className="py-3.5 px-4">Seller Contact</th>
                <th className="py-3.5 px-4">Location</th>
                <th className="py-3.5 px-4 text-center">Profile Completion</th>
                <th className="py-3.5 px-4 text-center">Verification</th>
                <th className="py-3.5 px-4 text-center">Store Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-neutral-400">
                    Loading sellers...
                  </td>
                </tr>
              ) : paginatedVendors.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-neutral-400">
                    No sellers match your search criteria.
                  </td>
                </tr>
              ) : (
                paginatedVendors.map((v) => {
                  const badge = statusBadge(v.verificationStatus || '', v.isApproved);
                  const pct = v.completionPercent ?? 0;

                  return (
                    <tr key={v.id} className="hover:bg-neutral-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          {v.logo ? (
                            <img
                              src={v.logo}
                              alt={v.storeName}
                              className="w-9 h-9 rounded-xl object-cover border border-neutral-200 shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-xl bg-neutral-100 border border-neutral-200 flex items-center justify-center font-black text-neutral-700 shrink-0">
                              {v.storeName.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <div className="font-bold text-neutral-900">{v.businessName || v.storeName}</div>
                            <div className="text-[10px] text-neutral-400 font-mono">
                              Joined {v.createdAt ? new Date(v.createdAt).toLocaleDateString() : 'N/A'} ·{' '}
                              {v.productsCount} products
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-semibold text-neutral-800">{v.ownerName}</div>
                        <div className="text-[11px] text-neutral-500">{v.email}</div>
                        <div className="text-[11px] font-mono text-neutral-400">{v.phone}</div>
                      </td>

                      <td className="py-3 px-4 text-neutral-600 max-w-[180px] truncate">
                        {v.location || 'Not specified'}
                      </td>

                      <td className="py-3 px-4 text-center">
                        <div className="inline-flex flex-col items-center gap-1 w-24">
                          <span className="text-[11px] font-black text-neutral-800">{pct}%</span>
                          <div className="w-full h-1.5 bg-neutral-200 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                pct >= 80 ? 'bg-emerald-500' : pct >= 50 ? 'bg-amber-500' : 'bg-rose-400'
                              }`}
                              style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4 text-center">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                            v.isApproved
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-neutral-100 text-neutral-600'
                          }`}
                        >
                          {v.isApproved ? 'LIVE' : 'RESTRICTED'}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => loadVendorDetail(v)}
                            className="px-2.5 py-1.5 rounded-lg bg-neutral-900 text-[#FFC107] text-[11px] font-bold hover:bg-black inline-flex items-center gap-1"
                          >
                            <Eye size={12} />
                            <span>Review</span>
                          </button>
                          {!v.isApproved ? (
                            <button
                              type="button"
                              onClick={() =>
                                setActionModal({
                                  open: true,
                                  vendorId: v.id,
                                  vendorName: v.storeName,
                                  action: 'APPROVE'
                                })
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                            >
                              Approve
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setActionModal({
                                  open: true,
                                  vendorId: v.id,
                                  vendorName: v.storeName,
                                  action: 'SUSPEND'
                                })
                              }
                              className="px-2 py-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-[11px] font-bold"
                            >
                              Suspend
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-neutral-100 flex items-center justify-between text-xs text-neutral-600">
            <span>
              Page {page} of {totalPages} ({filteredVendors.length} sellers)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-3 py-1 rounded-lg border border-neutral-200 disabled:opacity-40 font-bold"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1 rounded-lg border border-neutral-200 disabled:opacity-40 font-bold"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* COMPLETE SELLER DETAILS SLIDE-OVER DRAWER */}
      {selectedVendor && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col overflow-hidden">
            {/* Header */}
            <div className="p-5 border-b border-neutral-100 flex items-center justify-between bg-white shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                {detailData?.businessProfile?.logoUrl || selectedVendor.logo ? (
                  <img
                    src={detailData?.businessProfile?.logoUrl || selectedVendor.logo}
                    alt={selectedVendor.storeName}
                    className="w-11 h-11 rounded-xl object-cover border border-neutral-200 shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-xl bg-neutral-900 text-[#FFC107] font-black flex items-center justify-center text-base shrink-0">
                    {selectedVendor.storeName.charAt(0)}
                  </div>
                )}
                <div className="min-w-0">
                  <h3 className="font-black text-neutral-900 text-base truncate">
                    {selectedVendor.storeName}
                  </h3>
                  <p className="text-[11px] text-neutral-500 font-mono truncate">
                    ID: {selectedVendor.id} · Completion: {detailData?.completion?.percentage ?? selectedVendor.completionPercent ?? 0}%
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setEditMode(!editMode)}
                  className="px-2.5 py-1.5 rounded-lg border border-neutral-200 text-xs font-bold text-neutral-700 hover:bg-neutral-50 inline-flex items-center gap-1"
                >
                  <Edit3 size={13} />
                  <span>{editMode ? 'Cancel Edit' : 'Edit'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedVendor(null)}
                  className="p-1.5 rounded-lg hover:bg-neutral-100 text-neutral-500"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Sub-Tabs inside Drawer */}
            <div className="px-5 pt-3 pb-2 border-b border-neutral-100 flex items-center gap-2 overflow-x-auto shrink-0 text-xs font-bold">
              {[
                { id: 'profile', label: 'Full Profile & Payout' },
                { id: 'documents', label: `Documents (${detailData?.store?.documents?.length || 0})` },
                {
                  id: 'catalog',
                  label: `Products (${detailData?.store?._count?.products || 0}) & Orders (${detailData?.store?._count?.orders || 0})`
                },
                { id: 'history', label: 'Activity History' }
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDetailTab(t.id as any)}
                  className={`px-3 py-1.5 rounded-lg whitespace-nowrap ${
                    detailTab === t.id
                      ? 'bg-neutral-900 text-[#FFC107]'
                      : 'bg-neutral-100 text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
              {detailLoading ? (
                <div className="py-16 flex flex-col items-center justify-center gap-2 text-neutral-400">
                  <Loader2 size={24} className="animate-spin text-amber-500" />
                  <span>Loading complete seller profile...</span>
                </div>
              ) : detailData ? (
                <>
                  {detailTab === 'profile' && (
                    <div className="space-y-4">
                      {editMode ? (
                        <div className="p-4 rounded-xl bg-amber-50/50 border border-amber-200 space-y-3">
                          <h4 className="font-black text-neutral-900 uppercase tracking-wider text-[11px]">
                            Edit Seller Information
                          </h4>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {[
                              ['fullName', 'Owner Full Name'],
                              ['primaryPhone', 'Primary Phone'],
                              ['businessName', 'Business Name'],
                              ['businessType', 'Business Type'],
                              ['businessCategory', 'Business Category'],
                              ['division', 'Division'],
                              ['district', 'District'],
                              ['commissionRate', 'Commission Rate (%)']
                            ].map(([key, label]) => (
                              <div key={key}>
                                <label className="block font-bold text-neutral-700 mb-1">{label}</label>
                                <input
                                  type="text"
                                  value={editForm[key] || ''}
                                  onChange={(e) =>
                                    setEditForm((prev) => ({ ...prev, [key]: e.target.value }))
                                  }
                                  className="w-full p-2 rounded-lg bg-white border border-neutral-300"
                                />
                              </div>
                            ))}
                            <div className="sm:col-span-2">
                              <label className="block font-bold text-neutral-700 mb-1">Full Address</label>
                              <input
                                type="text"
                                value={editForm.fullAddress || ''}
                                onChange={(e) =>
                                  setEditForm((prev) => ({ ...prev, fullAddress: e.target.value }))
                                }
                                className="w-full p-2 rounded-lg bg-white border border-neutral-300"
                              />
                            </div>
                          </div>
                          <div className="flex justify-end">
                            <button
                              type="button"
                              disabled={savingEdit}
                              onClick={handleSaveAdminEdit}
                              className="px-4 py-2 rounded-xl bg-neutral-900 text-[#FFC107] font-bold inline-flex items-center gap-1.5"
                            >
                              <Save size={13} />
                              <span>{savingEdit ? 'Saving...' : 'Save Changes'}</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          {/* Personal & Contact */}
                          <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-1.5">
                            <h4 className="text-[11px] font-black uppercase text-neutral-500">
                              1. Personal &amp; Contact Information
                            </h4>
                            <div className="grid grid-cols-2 gap-2 pt-1">
                              <div><span className="text-neutral-500">Full Name:</span> <strong>{detailData.businessProfile?.fullName || detailData.store.owner?.profile?.fullName || '—'}</strong></div>
                              <div><span className="text-neutral-500">Account Status:</span> <strong>{detailData.store.owner?.status || 'ACTIVE'}</strong></div>
                              <div><span className="text-neutral-500">Primary Phone:</span> <strong className="font-mono">{detailData.businessProfile?.primaryPhone || detailData.store.owner?.phone || '—'}</strong></div>
                              <div><span className="text-neutral-500">Alt Phone:</span> <strong className="font-mono">{detailData.businessProfile?.alternativePhone || '—'}</strong></div>
                              <div><span className="text-neutral-500">Email:</span> <strong>{detailData.businessProfile?.email || detailData.store.owner?.email || '—'}</strong></div>
                              <div><span className="text-neutral-500">WhatsApp:</span> <strong className="font-mono">{detailData.businessProfile?.whatsappNumber || '—'}</strong></div>
                            </div>
                          </div>

                          {/* Business Info */}
                          <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-1.5">
                            <h4 className="text-[11px] font-black uppercase text-neutral-500">
                              2. Business &amp; Store Information
                            </h4>
                            <div className="grid grid-cols-2 gap-2 pt-1">
                              <div><span className="text-neutral-500">Business Name:</span> <strong>{detailData.businessProfile?.businessName || detailData.store.name}</strong></div>
                              <div><span className="text-neutral-500">Business Type:</span> <strong>{detailData.businessProfile?.businessType || '—'}</strong></div>
                              <div><span className="text-neutral-500">Category:</span> <strong>{detailData.businessProfile?.businessCategory || '—'}</strong></div>
                              <div><span className="text-neutral-500">Registered Name:</span> <strong>{detailData.businessProfile?.registeredBusinessName || '—'}</strong></div>
                              <div><span className="text-neutral-500">Business Hours:</span> <strong>{detailData.businessProfile?.businessHours || '—'}</strong></div>
                              <div><span className="text-neutral-500">Commission Rate:</span> <strong>{detailData.store.commissionRate}%</strong></div>
                            </div>
                            {detailData.businessProfile?.businessDescription && (
                              <p className="text-neutral-600 pt-1">{detailData.businessProfile.businessDescription}</p>
                            )}
                          </div>

                          {/* Location */}
                          <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-1.5">
                            <h4 className="text-[11px] font-black uppercase text-neutral-500 flex items-center gap-1">
                              <MapPin size={12} /> 3. Business Location
                            </h4>
                            <p className="text-neutral-800 font-medium">
                              {[
                                detailData.businessProfile?.fullAddress,
                                detailData.businessProfile?.area,
                                detailData.businessProfile?.upazila,
                                detailData.businessProfile?.district,
                                detailData.businessProfile?.division,
                                detailData.businessProfile?.postalCode,
                                detailData.businessProfile?.country
                              ]
                                .filter(Boolean)
                                .join(', ') || 'Location not provided'}
                            </p>
                            {detailData.businessProfile?.googleMapsUrl && (
                              <a
                                href={detailData.businessProfile.googleMapsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-amber-700 font-bold hover:underline"
                              >
                                <ExternalLink size={12} /> Open Google Maps Location
                              </a>
                            )}
                          </div>

                          {/* Private Settlement / Payout Info */}
                          <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-1.5">
                            <h4 className="text-[11px] font-black uppercase text-neutral-500 flex items-center gap-1">
                              <Shield size={12} /> 4. Private Payout / Settlement Information
                            </h4>
                            <div className="grid grid-cols-2 gap-2 pt-1">
                              <div><span className="text-neutral-500">Payout Method:</span> <strong>{detailData.businessProfile?.payoutMethod || 'Not configured'}</strong></div>
                              <div><span className="text-neutral-500">Account Number:</span> <strong className="font-mono">{detailData.businessProfile?.payoutAccountNumber || '—'}</strong></div>
                              <div><span className="text-neutral-500">Account Name:</span> <strong>{detailData.businessProfile?.payoutAccountName || '—'}</strong></div>
                              <div><span className="text-neutral-500">Bank / Branch:</span> <strong>{[detailData.businessProfile?.payoutBankName, detailData.businessProfile?.payoutBankBranch].filter(Boolean).join(' - ') || '—'}</strong></div>
                            </div>
                          </div>

                          {/* Branding Preview */}
                          {(detailData.businessProfile?.bannerUrl || detailData.businessProfile?.coverImageUrl) && (
                            <div className="space-y-1.5">
                              <h4 className="text-[11px] font-black uppercase text-neutral-500">
                                5. Store Cover / Banner
                              </h4>
                              <img
                                src={detailData.businessProfile?.bannerUrl || detailData.businessProfile?.coverImageUrl}
                                alt="Store Banner"
                                className="w-full h-32 object-cover rounded-xl border border-neutral-200"
                              />
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}

                  {detailTab === 'documents' && (
                    <div className="space-y-3">
                      {!detailData.store.documents?.length ? (
                        <div className="p-8 text-center rounded-xl bg-neutral-50 border border-neutral-200 text-neutral-500">
                          No verification documents uploaded by this seller yet.
                        </div>
                      ) : (
                        detailData.store.documents.map((doc: any) => (
                          <div
                            key={doc.id}
                            className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="font-bold text-neutral-900 flex items-center gap-2">
                                <FileText size={14} className="text-amber-600 shrink-0" />
                                <span className="truncate">{doc.title || doc.fileName}</span>
                              </div>
                              <div className="text-[11px] text-neutral-500 mt-0.5">
                                Type: <strong>{doc.documentType}</strong> · {(doc.fileSize / 1024).toFixed(1)} KB · Uploaded{' '}
                                {new Date(doc.createdAt).toLocaleDateString()}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => openDocument(doc.id)}
                              className="px-3 py-1.5 rounded-lg bg-neutral-900 text-[#FFC107] font-bold shrink-0"
                            >
                              View Private Doc
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {detailTab === 'catalog' && (
                    <div className="space-y-4">
                      <div>
                        <h4 className="text-[11px] font-black uppercase text-neutral-500 mb-2">
                          Recent Products ({detailData.store.products?.length || 0})
                        </h4>
                        <div className="space-y-1.5">
                          {(detailData.store.products || []).slice(0, 10).map((p: any) => (
                            <div
                              key={p.id}
                              className="p-2.5 rounded-lg bg-neutral-50 border border-neutral-200 flex items-center justify-between"
                            >
                              <span className="font-bold text-neutral-800">{p.name}</span>
                              <span className="font-mono font-bold text-neutral-700">
                                ৳{Number(p.basePrice).toLocaleString()} · {p.status}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div>
                        <h4 className="text-[11px] font-black uppercase text-neutral-500 mb-2">
                          Recent Orders ({detailData.store.orders?.length || 0})
                        </h4>
                        <div className="space-y-1.5">
                          {(detailData.store.orders || []).slice(0, 10).map((o: any) => (
                            <div
                              key={o.id}
                              className="p-2.5 rounded-lg bg-neutral-50 border border-neutral-200 flex items-center justify-between"
                            >
                              <span className="font-mono font-bold text-neutral-800">
                                #{o.id.slice(0, 8).toUpperCase()} · {o.status}
                              </span>
                              <span className="font-mono font-black text-neutral-900">
                                ৳{Number(o.total).toLocaleString()}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {detailTab === 'history' && (
                    <div className="space-y-2">
                      {!detailData.store.verificationHistory?.length ? (
                        <div className="p-8 text-center rounded-xl bg-neutral-50 border border-neutral-200 text-neutral-500">
                          No verification or moderation actions logged yet.
                        </div>
                      ) : (
                        detailData.store.verificationHistory.map((h: any) => (
                          <div
                            key={h.id}
                            className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 flex items-start justify-between gap-2"
                          >
                            <div>
                              <div className="font-bold text-neutral-900">
                                {h.action}: {h.previousStatus} → {h.newStatus}
                              </div>
                              {h.note && <p className="text-neutral-600 mt-0.5">{h.note}</p>}
                              <div className="text-[10px] text-neutral-400 mt-0.5">
                                By {h.changedByName || 'Admin'}
                              </div>
                            </div>
                            <span className="text-[10px] font-mono text-neutral-400 shrink-0">
                              {new Date(h.createdAt).toLocaleString()}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </>
              ) : (
                <div className="p-8 text-center text-rose-600">Failed to load seller details.</div>
              )}
            </div>

            {/* Footer Moderation Actions */}
            <div className="p-4 border-t border-neutral-100 bg-neutral-50 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setActionModal({
                      open: true,
                      vendorId: selectedVendor.id,
                      vendorName: selectedVendor.storeName,
                      action: 'APPROVE'
                    })
                  }
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1"
                >
                  <CheckCircle size={13} /> Approve
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActionModal({
                      open: true,
                      vendorId: selectedVendor.id,
                      vendorName: selectedVendor.storeName,
                      action: 'REQUEST_INFO'
                    })
                  }
                  className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold inline-flex items-center gap-1"
                >
                  <MessageSquare size={13} /> Request Info
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActionModal({
                      open: true,
                      vendorId: selectedVendor.id,
                      vendorName: selectedVendor.storeName,
                      action: 'REJECT'
                    })
                  }
                  className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center gap-1"
                >
                  <XCircle size={13} /> Reject
                </button>
                {selectedVendor.isApproved ? (
                  <button
                    type="button"
                    onClick={() =>
                      setActionModal({
                        open: true,
                        vendorId: selectedVendor.id,
                        vendorName: selectedVendor.storeName,
                        action: 'SUSPEND'
                      })
                    }
                    className="px-3 py-1.5 rounded-lg bg-neutral-200 text-neutral-800 text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Ban size={13} /> Suspend
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      setActionModal({
                        open: true,
                        vendorId: selectedVendor.id,
                        vendorName: selectedVendor.storeName,
                        action: 'REACTIVATE'
                      })
                    }
                    className="px-3 py-1.5 rounded-lg bg-amber-100 text-amber-900 text-xs font-bold inline-flex items-center gap-1"
                  >
                    <RotateCcw size={13} /> Reactivate
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSelectedVendor(null)}
                className="px-3.5 py-1.5 rounded-lg border border-neutral-200 bg-white text-xs font-bold text-neutral-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRMATION DIALOG FOR SENSITIVE SELLER ACTIONS */}
      {actionModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-neutral-200 p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-neutral-900 flex items-center gap-1.5">
                <AlertCircle size={16} className="text-amber-600" />
                Confirm {actionModal.action.replace('_', ' ')} — {actionModal.vendorName}
              </h3>
              <button onClick={() => setActionModal(null)} className="text-neutral-400">
                <X size={16} />
              </button>
            </div>
            <div>
              <label className="block font-bold text-neutral-700 mb-1">
                Review Note / Reason{' '}
                {['REJECT', 'REQUEST_INFO', 'SUSPEND'].includes(actionModal.action) ? '*' : '(Optional)'}
              </label>
              <textarea
                rows={3}
                value={actionNote}
                onChange={(e) => setActionNote(e.target.value)}
                placeholder="Enter details recorded in the seller audit trail..."
                className="w-full p-2.5 rounded-xl bg-neutral-50 border border-neutral-200"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActionModal(null)}
                className="px-4 py-2 rounded-xl border border-neutral-200 font-bold text-neutral-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={handleModerationConfirm}
                className="px-4 py-2 rounded-xl bg-neutral-900 text-[#FFC107] font-bold"
              >
                {actionBusy ? 'Processing...' : 'Confirm Action'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
