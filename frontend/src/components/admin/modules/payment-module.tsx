'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  CreditCard,
  Search,
  Download,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Wallet,
  Plus,
  Edit3,
  Trash2,
  X,
  ShieldCheck,
  Banknote,
  Upload,
  Eye,
  Clock,
  XCircle,
  Loader2,
  Star
} from 'lucide-react';
import { PaymentItem } from '../types';

interface PaymentMethodItem {
  id: string;
  code: string;
  name: string;
  provider: string;
  type: 'MANUAL' | 'COD';
  accountNumber: string | null;
  accountHolderName: string | null;
  accountType: string | null;
  instructions: string | null;
  logoUrl: string | null;
  isActive: boolean;
  isDefault: boolean;
  displayOrder: number;
}

interface ManualSubmissionItem {
  id: string;
  orderId: string;
  orderShortCode: string;
  orderStatus: string;
  orderTotal: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  storeName: string;
  snapshotMethodName: string;
  snapshotProvider: string;
  snapshotAccountNumber: string | null;
  snapshotAccountType: string | null;
  snapshotAccountHolder: string | null;
  snapshotOrderAmount: number;
  paymentReference: string;
  senderAccountNumber: string | null;
  transactionId: string | null;
  amountSent: number | null;
  status: string;
  rejectionReason: string | null;
  internalNotes: string | null;
  verifiedByName: string | null;
  verifiedAt: string | null;
  submittedAt: string | null;
  createdAt: string;
  verificationLogs: Array<{
    id: string;
    previousStatus: string;
    newStatus: string;
    verifiedByName: string | null;
    internalNotes: string | null;
    createdAt: string;
  }>;
}

interface CodRecordItem {
  id: string;
  orderId: string;
  orderShortCode: string;
  orderStatus: string;
  customerName: string;
  customerPhone: string;
  storeName: string;
  deliveryStatus: string | null;
  riderName: string | null;
  amountDue: number;
  amountCollected: number;
  collectionStatus: string;
  collectedAt: string | null;
  collectedByName: string | null;
  notes: string | null;
  createdAt: string;
}

interface WithdrawalItem {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  role: string;
  amount: number;
  paymentMethod: string;
  accountNumber: string;
  status: string;
  transactionRef?: string | null;
  createdAt: string;
}

interface PaymentModuleProps {
  payments?: PaymentItem[];
  isLoading?: boolean;
  onRefresh?: () => void;
}

const EMPTY_METHOD_FORM = {
  id: '',
  name: '',
  provider: '',
  type: 'MANUAL' as 'MANUAL' | 'COD',
  accountNumber: '',
  accountHolderName: '',
  accountType: 'Personal',
  instructions: '',
  logoUrl: '',
  isActive: true,
  isDefault: false,
  displayOrder: 10
};

export default function PaymentModule({
  payments: propPayments,
  isLoading: propLoading = false,
  onRefresh
}: PaymentModuleProps) {
  const [activeTab, setActiveTab] = useState<
    'methods' | 'verifications' | 'cod' | 'payments' | 'withdrawals'
  >('methods');

  const [methods, setMethods] = useState<PaymentMethodItem[]>([]);
  const [submissions, setSubmissions] = useState<ManualSubmissionItem[]>([]);
  const [codRecords, setCodRecords] = useState<CodRecordItem[]>([]);
  const [payments, setPayments] = useState<PaymentItem[]>(propPayments || []);
  const [withdrawals, setWithdrawals] = useState<WithdrawalItem[]>([]);

  const [loading, setLoading] = useState(propLoading);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Payment Method Modal
  const [methodModalOpen, setMethodModalOpen] = useState(false);
  const [methodForm, setMethodForm] = useState(EMPTY_METHOD_FORM);
  const [savingMethod, setSavingMethod] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  // Verification filters & review modal
  const [verSearch, setVerSearch] = useState('');
  const [verProvider, setVerProvider] = useState('ALL');
  const [verStatus, setVerStatus] = useState('ALL');
  const [selectedSub, setSelectedSub] = useState<ManualSubmissionItem | null>(null);
  const [verNotes, setVerNotes] = useState('');
  const [verRejectReason, setVerRejectReason] = useState('');
  const [verBusy, setVerBusy] = useState(false);

  // COD collection modal
  const [codModalRecord, setCodModalRecord] = useState<CodRecordItem | null>(null);
  const [codAmountInput, setCodAmountInput] = useState('');
  const [codNotesInput, setCodNotesInput] = useState('');
  const [codBusy, setCodBusy] = useState(false);

  // Gateway tx filters
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const getToken = () =>
    typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null;

  const getHeaders = useCallback(() => {
    const token = getToken();
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
  }, []);

  const fetchAllPaymentData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const headers = getHeaders();
    try {
      const [methodsRes, verRes, codRes, payRes] = await Promise.allSettled([
        fetch('/api/admin/payment-methods', { headers }).then((r) => r.json()),
        fetch('/api/admin/payments/verifications', { headers }).then((r) => r.json()),
        fetch('/api/admin/payments/cod', { headers }).then((r) => r.json()),
        fetch('/api/admin/payments', { headers }).then((r) => r.json())
      ]);

      if (methodsRes.status === 'fulfilled' && Array.isArray(methodsRes.value?.methods)) {
        setMethods(methodsRes.value.methods);
      }
      if (verRes.status === 'fulfilled' && Array.isArray(verRes.value?.submissions)) {
        setSubmissions(verRes.value.submissions);
      }
      if (codRes.status === 'fulfilled' && Array.isArray(codRes.value?.records)) {
        setCodRecords(codRes.value.records);
      }
      if (payRes.status === 'fulfilled') {
        if (Array.isArray(payRes.value?.payments)) setPayments(payRes.value.payments);
        if (Array.isArray(payRes.value?.withdrawals)) setWithdrawals(payRes.value.withdrawals);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load payment management data.');
    } finally {
      setLoading(false);
    }
  }, [getHeaders]);

  useEffect(() => {
    fetchAllPaymentData();
  }, [fetchAllPaymentData]);

  // =========================================================================
  // PAYMENT METHOD CRUD HANDLERS
  // =========================================================================
  const openCreateMethod = (presetType: 'MANUAL' | 'COD' = 'MANUAL') => {
    setMethodForm({
      ...EMPTY_METHOD_FORM,
      type: presetType,
      provider: presetType === 'COD' ? 'COD' : '',
      accountType: presetType === 'COD' ? 'Cash' : 'Personal',
      displayOrder: methods.length * 10 + 10
    });
    setMethodModalOpen(true);
  };

  const openEditMethod = (m: PaymentMethodItem) => {
    setMethodForm({
      id: m.id,
      name: m.name,
      provider: m.provider,
      type: m.type,
      accountNumber: m.accountNumber || '',
      accountHolderName: m.accountHolderName || '',
      accountType: m.accountType || (m.type === 'COD' ? 'Cash' : 'Personal'),
      instructions: m.instructions || '',
      logoUrl: m.logoUrl || '',
      isActive: m.isActive,
      isDefault: m.isDefault,
      displayOrder: m.displayOrder
    });
    setMethodModalOpen(true);
  };

  const handleUploadLogo = async (file: File) => {
    const token = getToken();
    if (!token) return;
    setUploadingLogo(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('bucket', 'products');
      fd.append('folder', 'payment-logos');
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd
      });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error || 'Logo upload failed.');
      setMethodForm((prev) => ({ ...prev, logoUrl: data.url }));
    } catch (err: any) {
      setError(err.message || 'Logo upload failed.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSaveMethod = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingMethod(true);
    setError(null);
    setNotice(null);
    try {
      const isEdit = Boolean(methodForm.id);
      const url = isEdit
        ? `/api/admin/payment-methods/${methodForm.id}`
        : '/api/admin/payment-methods';
      const res = await fetch(url, {
        method: isEdit ? 'PATCH' : 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          name: methodForm.name,
          provider: methodForm.provider,
          type: methodForm.type,
          accountNumber: methodForm.type === 'MANUAL' ? methodForm.accountNumber : null,
          accountHolderName: methodForm.accountHolderName || null,
          accountType: methodForm.accountType,
          instructions: methodForm.instructions,
          logoUrl: methodForm.logoUrl || null,
          isActive: methodForm.isActive,
          isDefault: methodForm.isDefault,
          displayOrder: Number(methodForm.displayOrder) || 0
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save payment method.');
      setNotice(data.message || 'Payment method saved.');
      setMethodModalOpen(false);
      await fetchAllPaymentData();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSavingMethod(false);
    }
  };

  const handleToggleMethodActive = async (m: PaymentMethodItem) => {
    setBusyId(m.id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/payment-methods/${m.id}`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ isActive: !m.isActive })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update status.');
      setNotice(`"${m.name}" marked ${!m.isActive ? 'Active' : 'Inactive'}.`);
      await fetchAllPaymentData();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteMethod = async (m: PaymentMethodItem) => {
    if (!confirm(`Delete payment method "${m.name}"? Historical order payment records will remain intact.`)) {
      return;
    }
    setBusyId(m.id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/payment-methods/${m.id}`, {
        method: 'DELETE',
        headers: getHeaders()
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete payment method.');
      setNotice(data.message || 'Payment method deleted.');
      await fetchAllPaymentData();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  // =========================================================================
  // MANUAL PAYMENT VERIFICATION HANDLER
  // =========================================================================
  const handleVerifyAction = async (action: 'APPROVE' | 'REJECT' | 'UNDER_VERIFICATION') => {
    if (!selectedSub) return;
    if (action === 'REJECT' && !verRejectReason.trim()) {
      setError('Please enter a rejection reason.');
      return;
    }
    setVerBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/payments/verifications/${selectedSub.id}`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({
          action,
          internalNotes: verNotes.trim() || undefined,
          rejectionReason: action === 'REJECT' ? verRejectReason.trim() : undefined
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Verification action failed.');
      setNotice(data.message || `Submission marked ${action}.`);
      setSelectedSub(null);
      setVerNotes('');
      setVerRejectReason('');
      await fetchAllPaymentData();
      if (onRefresh) onRefresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setVerBusy(false);
    }
  };

  // =========================================================================
  // COD COLLECTION HANDLER
  // =========================================================================
  const handleRecordCodCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codModalRecord) return;
    setCodBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/payments/cod', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          orderId: codModalRecord.orderId,
          amountCollected: Number(codAmountInput),
          notes: codNotesInput.trim() || undefined
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to record COD collection.');
      setNotice(data.message || 'COD collection recorded.');
      setCodModalRecord(null);
      await fetchAllPaymentData();
      if (onRefresh) onRefresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setCodBusy(false);
    }
  };

  const handleWithdrawalAction = async (withdrawalId: string, newStatus: string) => {
    setBusyId(withdrawalId);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/withdrawals', {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ withdrawalId, newStatus })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update payout request');
      setNotice(data.message || `Payout marked ${newStatus}.`);
      await fetchAllPaymentData();
      if (onRefresh) onRefresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  // Filters
  const uniqueProviders = Array.from(
    new Set(submissions.map((s) => s.snapshotProvider).filter(Boolean))
  );

  const filteredSubmissions = submissions.filter((s) => {
    const q = verSearch.toLowerCase().trim();
    const matchesSearch =
      !q ||
      s.orderId.toLowerCase().includes(q) ||
      s.orderShortCode.toLowerCase().includes(q) ||
      (s.transactionId || '').toLowerCase().includes(q) ||
      (s.senderAccountNumber || '').toLowerCase().includes(q) ||
      s.customerName.toLowerCase().includes(q);
    const matchesProvider = verProvider === 'ALL' || s.snapshotProvider === verProvider;
    const matchesStatus = verStatus === 'ALL' || s.status === verStatus;
    return matchesSearch && matchesProvider && matchesStatus;
  });

  const filteredPayments = payments.filter((p) => {
    const matchesSearch =
      !search.trim() ||
      p.transactionId.toLowerCase().includes(search.toLowerCase()) ||
      p.customerName.toLowerCase().includes(search.toLowerCase()) ||
      p.vendorName.toLowerCase().includes(search.toLowerCase()) ||
      p.orderId.toLowerCase().includes(search.toLowerCase());
    const matchesMethod = methodFilter === 'ALL' || p.method === methodFilter;
    const matchesStatus = statusFilter === 'ALL' || p.status === statusFilter;
    return matchesSearch && matchesMethod && matchesStatus;
  });

  const exportCSV = () => {
    if (filteredPayments.length === 0) return;
    const headers = ['Transaction ID', 'Order ID', 'Customer', 'Vendor', 'Amount (BDT)', 'Method', 'Status', 'Date'];
    const rows = filteredPayments.map((p) => [
      p.transactionId,
      p.orderId,
      p.customerName,
      p.vendorName,
      p.amount,
      p.method,
      p.status,
      p.date
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `zibonbaba_transactions_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const pendingVerCount = submissions.filter(
    (s) => s.status === 'SUBMITTED' || s.status === 'UNDER_VERIFICATION'
  ).length;
  const pendingCodCount = codRecords.filter((c) => c.collectionStatus !== 'COLLECTED' && c.collectionStatus !== 'RECONCILED').length;

  const subStatusBadge = (st: string) => {
    const map: Record<string, string> = {
      AWAITING_PAYMENT: 'bg-neutral-100 text-neutral-600 border-neutral-200',
      SUBMITTED: 'bg-amber-50 text-amber-800 border-amber-200',
      UNDER_VERIFICATION: 'bg-blue-50 text-blue-700 border-blue-200',
      APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      REJECTED: 'bg-rose-50 text-rose-700 border-rose-200'
    };
    return map[st] || 'bg-neutral-100 text-neutral-600 border-neutral-200';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-black text-neutral-900 tracking-tight flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-[#FFC107]" /> Payment Management System
          </h2>
          <p className="text-xs text-neutral-500 font-medium">
            Dynamically configure manual payment accounts &amp; COD, verify customer transactions, and track COD collections.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeTab === 'methods' && (
            <button
              type="button"
              onClick={() => openCreateMethod('MANUAL')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-neutral-900 text-[#FFC107] text-xs font-bold hover:bg-black shadow-xs"
            >
              <Plus size={14} />
              <span>Add Payment Method</span>
            </button>
          )}
          <button
            type="button"
            onClick={fetchAllPaymentData}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-secondary border border-neutral-200 text-xs font-bold text-neutral-700 hover:bg-neutral-50"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notice}</span>
          </div>
          <button onClick={() => setNotice(null)} className="text-emerald-700">
            <X size={14} />
          </button>
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={() => setError(null)} className="text-rose-700">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {[
          { id: 'methods', label: `Payment Methods (${methods.length})`, icon: CreditCard },
          {
            id: 'verifications',
            label: `Payment Verification (${pendingVerCount} pending)`,
            icon: ShieldCheck
          },
          { id: 'cod', label: `COD Collections (${pendingCodCount} due)`, icon: Banknote },
          { id: 'payments', label: `Transactions (${payments.length})`, icon: CheckCircle2 },
          { id: 'withdrawals', label: `Payout Requests (${withdrawals.length})`, icon: Wallet }
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as any)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                activeTab === t.id
                  ? 'bg-neutral-900 text-[#FFC107] shadow-xs'
                  : 'glass-secondary border border-neutral-200 text-neutral-600 hover:text-neutral-900'
              }`}
            >
              <Icon size={14} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: DYNAMIC PAYMENT METHODS */}
      {activeTab === 'methods' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {methods.length === 0 ? (
              <div className="col-span-full glass-primary rounded-2xl border border-neutral-200 p-12 text-center space-y-3">
                <CreditCard className="w-10 h-10 text-neutral-300 mx-auto" />
                <p className="text-sm font-bold text-neutral-700">No payment methods configured yet</p>
                <p className="text-xs text-neutral-500">
                  Add bKash, Nagad, Rocket, Bank Transfer, or Cash on Delivery without touching code.
                </p>
                <button
                  type="button"
                  onClick={() => openCreateMethod('MANUAL')}
                  className="px-4 py-2 rounded-xl bg-neutral-900 text-[#FFC107] text-xs font-bold"
                >
                  + Create First Payment Method
                </button>
              </div>
            ) : (
              methods.map((m) => (
                <div
                  key={m.id}
                  className={`glass-primary rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-all ${
                    m.isActive ? 'border-neutral-200/90' : 'border-neutral-200/60 opacity-70'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        {m.logoUrl ? (
                          <img
                            src={m.logoUrl}
                            alt={m.name}
                            className="w-10 h-10 rounded-xl object-contain border border-neutral-200 bg-white p-1 shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 font-black text-xs flex items-center justify-center shrink-0">
                            {m.provider.slice(0, 3).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <h3 className="text-sm font-black text-neutral-900 truncate flex items-center gap-1.5">
                            <span>{m.name}</span>
                            {m.isDefault && (
                              <span className="inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                                <Star size={9} /> Default
                              </span>
                            )}
                          </h3>
                          <p className="text-[11px] text-neutral-500 font-medium">
                            {m.provider} · {m.type === 'COD' ? 'Cash on Delivery' : m.accountType || 'Manual'}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                          m.isActive
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-neutral-100 text-neutral-500 border-neutral-200'
                        }`}
                      >
                        {m.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>

                    {m.type === 'MANUAL' && (
                      <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200/80 space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-neutral-500">Receiving Account</span>
                          <span className="font-mono font-bold text-neutral-900">
                            {m.accountNumber || 'Not set'}
                          </span>
                        </div>
                        {m.accountHolderName && (
                          <div className="flex items-center justify-between">
                            <span className="text-neutral-500">Account Holder</span>
                            <span className="font-semibold text-neutral-800">{m.accountHolderName}</span>
                          </div>
                        )}
                        <div className="flex items-center justify-between">
                          <span className="text-neutral-500">Display Order</span>
                          <span className="font-mono font-semibold text-neutral-700">#{m.displayOrder}</span>
                        </div>
                      </div>
                    )}

                    {m.instructions && (
                      <p className="text-[11px] text-neutral-600 leading-relaxed line-clamp-3">
                        {m.instructions}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-neutral-100 gap-2">
                    <button
                      type="button"
                      disabled={busyId === m.id}
                      onClick={() => handleToggleMethodActive(m)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
                        m.isActive
                          ? 'border-neutral-200 text-neutral-700 hover:bg-neutral-100'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      }`}
                    >
                      {m.isActive ? 'Deactivate' : 'Activate'}
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditMethod(m)}
                        className="p-1.5 rounded-lg border border-neutral-200 hover:bg-neutral-100 text-neutral-700"
                        title="Edit Payment Method"
                      >
                        <Edit3 size={14} />
                      </button>
                      <button
                        type="button"
                        disabled={busyId === m.id}
                        onClick={() => handleDeleteMethod(m)}
                        className="p-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-600"
                        title="Delete Payment Method"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 2: MANUAL PAYMENT VERIFICATION */}
      {activeTab === 'verifications' && (
        <div className="space-y-4">
          <div className="glass-primary p-4 rounded-2xl border border-neutral-200/90 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                value={verSearch}
                onChange={(e) => setVerSearch(e.target.value)}
                placeholder="Search by Order ID, Transaction ID, sender number, customer..."
                className="w-full pl-9 pr-4 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs outline-none focus:border-amber-400 font-medium"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={verProvider}
                onChange={(e) => setVerProvider(e.target.value)}
                className="px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-bold text-neutral-700"
              >
                <option value="ALL">All Providers</option>
                {uniqueProviders.map((prov) => (
                  <option key={prov} value={prov}>
                    {prov}
                  </option>
                ))}
              </select>

              <select
                value={verStatus}
                onChange={(e) => setVerStatus(e.target.value)}
                className="px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-bold text-neutral-700"
              >
                <option value="ALL">All Statuses</option>
                <option value="AWAITING_PAYMENT">Awaiting Payment</option>
                <option value="SUBMITTED">Submitted</option>
                <option value="UNDER_VERIFICATION">Under Verification</option>
                <option value="APPROVED">Approved / Paid</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </div>
          </div>

          <div className="glass-primary rounded-2xl border border-neutral-200/90 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-neutral-100 bg-neutral-50/60 text-[11px] font-bold text-neutral-400 uppercase tracking-wider">
                    <th className="py-3.5 px-4">Order &amp; Ref</th>
                    <th className="py-3.5 px-4">Customer</th>
                    <th className="py-3.5 px-4">Method / Receiving No</th>
                    <th className="py-3.5 px-4">Sender &amp; TrxID</th>
                    <th className="py-3.5 px-4 text-right">Amount</th>
                    <th className="py-3.5 px-4 text-center">Status</th>
                    <th className="py-3.5 px-4 text-right">Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {filteredSubmissions.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-neutral-400">
                        No manual payment submissions found.
                      </td>
                    </tr>
                  ) : (
                    filteredSubmissions.map((s) => (
                      <tr key={s.id} className="hover:bg-neutral-50/70">
                        <td className="py-3 px-4">
                          <div className="font-mono font-bold text-neutral-900">{s.orderShortCode}</div>
                          <div className="text-[10px] font-mono text-neutral-400">{s.paymentReference}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-neutral-800">{s.customerName}</div>
                          <div className="text-[11px] text-neutral-400">{s.customerPhone}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-neutral-800">
                            {s.snapshotMethodName} ({s.snapshotProvider})
                          </div>
                          <div className="text-[11px] font-mono text-neutral-500">
                            To: {s.snapshotAccountNumber || 'N/A'}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-mono font-bold text-neutral-900">
                            {s.transactionId || 'Not submitted'}
                          </div>
                          <div className="text-[11px] font-mono text-neutral-500">
                            From: {s.senderAccountNumber || '—'}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="font-black text-neutral-900">
                            ৳{(s.amountSent ?? s.snapshotOrderAmount).toLocaleString()}
                          </div>
                          <div className="text-[10px] text-neutral-400">
                            Due: ৳{s.snapshotOrderAmount.toLocaleString()}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${subStatusBadge(
                              s.status
                            )}`}
                          >
                            {s.status.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedSub(s);
                              setVerNotes(s.internalNotes || '');
                              setVerRejectReason(s.rejectionReason || '');
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-neutral-900 text-[#FFC107] text-[11px] font-bold hover:bg-black inline-flex items-center gap-1"
                          >
                            <Eye size={12} />
                            <span>Inspect</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: COD COLLECTIONS */}
      {activeTab === 'cod' && (
        <div className="glass-primary rounded-2xl border border-neutral-200/90 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-neutral-100 bg-neutral-50/60 text-[11px] font-bold text-neutral-400 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Order</th>
                  <th className="py-3.5 px-4">Customer</th>
                  <th className="py-3.5 px-4">Delivery / Rider</th>
                  <th className="py-3.5 px-4 text-right">Amount Due</th>
                  <th className="py-3.5 px-4 text-right">Collected</th>
                  <th className="py-3.5 px-4 text-center">Collection Status</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {codRecords.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-neutral-400">
                      No COD collection records yet.
                    </td>
                  </tr>
                ) : (
                  codRecords.map((r) => (
                    <tr key={r.id} className="hover:bg-neutral-50/70">
                      <td className="py-3 px-4">
                        <div className="font-mono font-bold text-neutral-900">{r.orderShortCode}</div>
                        <div className="text-[10px] text-neutral-400">Order: {r.orderStatus}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-neutral-800">{r.customerName}</div>
                        <div className="text-[11px] text-neutral-400">{r.customerPhone}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-neutral-700">{r.riderName || 'Unassigned'}</div>
                        <div className="text-[10px] text-neutral-400">
                          {r.deliveryStatus || 'No rider dispatch'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-neutral-900">
                        ৳{r.amountDue.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right font-black text-emerald-700">
                        ৳{r.amountCollected.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            r.collectionStatus === 'COLLECTED' || r.collectionStatus === 'RECONCILED'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : r.collectionStatus === 'PARTIAL'
                                ? 'bg-blue-50 text-blue-700 border-blue-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {r.collectionStatus}
                        </span>
                        {r.collectedByName && (
                          <div className="text-[10px] text-neutral-400 mt-0.5">
                            By {r.collectedByName}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {r.collectionStatus === 'COLLECTED' || r.collectionStatus === 'RECONCILED' ? (
                          <span className="text-[11px] font-bold text-emerald-700">Recorded</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setCodModalRecord(r);
                              setCodAmountInput(String(r.amountDue));
                              setCodNotesInput(r.notes || '');
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-neutral-900 text-[#FFC107] text-[11px] font-bold hover:bg-black"
                          >
                            Record Collection
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: GATEWAY TRANSACTIONS */}
      {activeTab === 'payments' && (
        <>
          <div className="glass-primary p-4 rounded-2xl border border-neutral-200/90 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by transaction ID, customer, order ID..."
                className="w-full pl-9 pr-4 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs outline-none focus:border-amber-400 font-medium text-neutral-800"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={methodFilter}
                onChange={(e) => setMethodFilter(e.target.value)}
                className="px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-bold text-neutral-700"
              >
                <option value="ALL">All Methods</option>
                <option value="COD">COD</option>
                <option value="BKASH">bKash</option>
                <option value="NAGAD">Nagad</option>
                <option value="ROCKET">Rocket</option>
                <option value="SSLCOMMERZ">SSLCommerz</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-bold text-neutral-700"
              >
                <option value="ALL">All Statuses</option>
                <option value="PAID">Paid / Verified</option>
                <option value="PENDING">Pending</option>
                <option value="FAILED">Failed</option>
                <option value="REFUNDED">Refunded</option>
              </select>

              <button
                type="button"
                onClick={exportCSV}
                disabled={filteredPayments.length === 0}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-neutral-200 bg-white text-xs font-bold text-neutral-700 disabled:opacity-50"
              >
                <Download size={14} /> CSV
              </button>
            </div>
          </div>

          <div className="glass-primary rounded-2xl border border-neutral-200/90 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-neutral-100 bg-neutral-50/60 text-[11px] font-bold text-neutral-400 uppercase tracking-wider">
                    <th className="py-3.5 px-4">Transaction ID</th>
                    <th className="py-3.5 px-4">Order</th>
                    <th className="py-3.5 px-4">Customer</th>
                    <th className="py-3.5 px-4">Method</th>
                    <th className="py-3.5 px-4 text-right">Amount</th>
                    <th className="py-3.5 px-4 text-center">Status</th>
                    <th className="py-3.5 px-4 text-right">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {filteredPayments.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-neutral-400">
                        No transactions found.
                      </td>
                    </tr>
                  ) : (
                    filteredPayments.map((p) => (
                      <tr key={p.id} className="hover:bg-neutral-50/70">
                        <td className="py-3 px-4 font-mono font-bold text-neutral-900">{p.transactionId}</td>
                        <td className="py-3 px-4 font-mono text-neutral-700">#{p.orderId.slice(0, 8).toUpperCase()}</td>
                        <td className="py-3 px-4 font-semibold text-neutral-800">{p.customerName}</td>
                        <td className="py-3 px-4">
                          <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-neutral-100 text-neutral-700 border border-neutral-200">
                            {p.method}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-black text-neutral-900">
                          ৳{p.amount.toLocaleString()}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border bg-neutral-50 text-neutral-700 border-neutral-200">
                            {p.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right text-neutral-400 font-mono">
                          {new Date(p.date).toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* TAB 5: PAYOUT REQUESTS */}
      {activeTab === 'withdrawals' && (
        <div className="glass-primary rounded-2xl border border-neutral-200/90 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-neutral-100 bg-neutral-50/60 text-[11px] font-bold text-neutral-400 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Partner</th>
                  <th className="py-3.5 px-4">Role</th>
                  <th className="py-3.5 px-4">Method &amp; Account</th>
                  <th className="py-3.5 px-4 text-right">Amount</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {withdrawals.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-neutral-400">
                      No payout or withdrawal requests found.
                    </td>
                  </tr>
                ) : (
                  withdrawals.map((w) => (
                    <tr key={w.id} className="hover:bg-neutral-50/70">
                      <td className="py-3 px-4">
                        <p className="font-bold text-neutral-900">{w.userName}</p>
                        <p className="text-[11px] text-neutral-400">{w.userEmail}</p>
                      </td>
                      <td className="py-3 px-4 font-semibold text-neutral-700">{w.role}</td>
                      <td className="py-3 px-4 font-mono text-neutral-600">
                        {w.paymentMethod} · {w.accountNumber}
                      </td>
                      <td className="py-3 px-4 text-right font-black text-neutral-900">
                        ৳{w.amount.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-neutral-100 text-neutral-700 border border-neutral-200">
                          {w.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right space-x-1.5">
                        {w.status === 'PENDING' && (
                          <>
                            <button
                              type="button"
                              disabled={busyId === w.id}
                              onClick={() => handleWithdrawalAction(w.id, 'COMPLETED')}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold"
                            >
                              Mark Paid
                            </button>
                            <button
                              type="button"
                              disabled={busyId === w.id}
                              onClick={() => handleWithdrawalAction(w.id, 'REJECTED')}
                              className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold"
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL: CREATE / EDIT PAYMENT METHOD */}
      {methodModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-neutral-200 overflow-hidden my-6">
            <div className="p-5 border-b border-neutral-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-neutral-900">
                  {methodForm.id ? 'Edit Payment Method' : 'Add Payment Method'}
                </h3>
                <p className="text-xs text-neutral-500">
                  Changes apply immediately at customer checkout while preserving historical order records.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMethodModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-neutral-100 text-neutral-500"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveMethod} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-bold text-neutral-700 mb-1">Method Type *</label>
                  <select
                    value={methodForm.type}
                    onChange={(e) =>
                      setMethodForm({
                        ...methodForm,
                        type: e.target.value as 'MANUAL' | 'COD',
                        provider: e.target.value === 'COD' ? 'COD' : methodForm.provider,
                        accountType: e.target.value === 'COD' ? 'Cash' : methodForm.accountType
                      })
                    }
                    className="w-full p-2.5 rounded-xl bg-neutral-50 border border-neutral-200 font-semibold"
                  >
                    <option value="MANUAL">Manual Payment (bKash / Nagad / Rocket / Bank / Custom)</option>
                    <option value="COD">Cash on Delivery (COD)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-neutral-700 mb-1">Provider Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. bKash, Nagad, Rocket, Bank Transfer, Upay"
                    value={methodForm.provider}
                    onChange={(e) => setMethodForm({ ...methodForm, provider: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-neutral-50 border border-neutral-200 font-medium"
                  />
                </div>

                <div>
                  <label className="block font-bold text-neutral-700 mb-1">Display Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. bKash Personal Payment"
                    value={methodForm.name}
                    onChange={(e) => setMethodForm({ ...methodForm, name: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-neutral-50 border border-neutral-200 font-medium"
                  />
                </div>

                <div>
                  <label className="block font-bold text-neutral-700 mb-1">Account Type</label>
                  <select
                    value={methodForm.accountType}
                    onChange={(e) => setMethodForm({ ...methodForm, accountType: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-neutral-50 border border-neutral-200 font-medium"
                  >
                    <option value="Personal">Personal</option>
                    <option value="Merchant">Merchant</option>
                    <option value="Agent">Agent</option>
                    <option value="Bank Account">Bank Account</option>
                    <option value="Cash">Cash (COD)</option>
                  </select>
                </div>

                {methodForm.type === 'MANUAL' && (
                  <>
                    <div>
                      <label className="block font-bold text-neutral-700 mb-1">
                        Receiving Account / Number *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Enter official receiving account number"
                        value={methodForm.accountNumber}
                        onChange={(e) =>
                          setMethodForm({ ...methodForm, accountNumber: e.target.value })
                        }
                        className="w-full p-2.5 rounded-xl bg-neutral-50 border border-neutral-200 font-mono font-semibold"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-neutral-700 mb-1">
                        Account Holder Name
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Zibonbaba Commerce Ltd."
                        value={methodForm.accountHolderName}
                        onChange={(e) =>
                          setMethodForm({ ...methodForm, accountHolderName: e.target.value })
                        }
                        className="w-full p-2.5 rounded-xl bg-neutral-50 border border-neutral-200 font-medium"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block font-bold text-neutral-700 mb-1">Display Order</label>
                  <input
                    type="number"
                    value={methodForm.displayOrder}
                    onChange={(e) =>
                      setMethodForm({ ...methodForm, displayOrder: Number(e.target.value) })
                    }
                    className="w-full p-2.5 rounded-xl bg-neutral-50 border border-neutral-200 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-neutral-700 mb-1">Logo Upload (Optional)</label>
                  <div className="flex items-center gap-2">
                    <label className="px-3 py-2 rounded-xl border border-neutral-200 bg-neutral-50 hover:bg-neutral-100 cursor-pointer font-bold inline-flex items-center gap-1.5">
                      {uploadingLogo ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                      <span>{uploadingLogo ? 'Uploading...' : 'Upload Logo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleUploadLogo(f);
                        }}
                      />
                    </label>
                    {methodForm.logoUrl && (
                      <img
                        src={methodForm.logoUrl}
                        alt="Preview"
                        className="w-8 h-8 rounded-lg object-contain border border-neutral-200"
                      />
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-bold text-neutral-700 mb-1">Customer Instructions</label>
                <textarea
                  rows={3}
                  placeholder="Step-by-step instructions shown to customers at checkout..."
                  value={methodForm.instructions}
                  onChange={(e) => setMethodForm({ ...methodForm, instructions: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-neutral-50 border border-neutral-200 font-medium"
                />
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-1">
                <label className="inline-flex items-center gap-2 font-bold text-neutral-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={methodForm.isActive}
                    onChange={(e) => setMethodForm({ ...methodForm, isActive: e.target.checked })}
                    className="rounded accent-amber-500"
                  />
                  <span>Active at Checkout</span>
                </label>
                <label className="inline-flex items-center gap-2 font-bold text-neutral-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={methodForm.isDefault}
                    onChange={(e) => setMethodForm({ ...methodForm, isDefault: e.target.checked })}
                    className="rounded accent-amber-500"
                  />
                  <span>Set as Default Method</span>
                </label>
              </div>

              {/* Live Checkout Card Preview */}
              <div className="p-3.5 rounded-xl bg-amber-50/50 border border-amber-200/80 space-y-1.5">
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-800">
                  Checkout Preview
                </span>
                <div className="p-3 rounded-xl bg-white border-2 border-amber-400 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    {methodForm.logoUrl ? (
                      <img src={methodForm.logoUrl} alt="" className="w-8 h-8 rounded object-contain" />
                    ) : (
                      <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-800 font-black text-[10px] flex items-center justify-center">
                        {(methodForm.provider || 'PAY').slice(0, 3).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <div className="font-extrabold text-neutral-900">
                        {methodForm.name || 'Payment Method Name'}
                      </div>
                      <div className="text-[10px] text-neutral-500">
                        {methodForm.provider || 'Provider'} · {methodForm.accountType}
                        {methodForm.type === 'MANUAL' && methodForm.accountNumber
                          ? ` · ${methodForm.accountNumber}`
                          : ''}
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500 text-neutral-950">
                    {methodForm.type}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => setMethodModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-neutral-200 font-bold text-neutral-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingMethod}
                  className="px-5 py-2 rounded-xl bg-neutral-900 text-[#FFC107] font-bold hover:bg-black disabled:opacity-50"
                >
                  {savingMethod ? 'Saving...' : methodForm.id ? 'Update Method' : 'Create Method'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: VERIFY MANUAL PAYMENT SUBMISSION */}
      {selectedSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-neutral-200 overflow-hidden my-6">
            <div className="p-5 border-b border-neutral-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-neutral-900">
                  Verify Payment — Order {selectedSub.orderShortCode}
                </h3>
                <p className="text-xs text-neutral-500 font-mono">
                  Ref: {selectedSub.paymentReference} · Status: {selectedSub.status}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSub(null)}
                className="p-1.5 rounded-lg hover:bg-neutral-100 text-neutral-500"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-neutral-400">
                    Receiving Account Snapshot
                  </span>
                  <div className="font-bold text-neutral-900">
                    {selectedSub.snapshotMethodName} ({selectedSub.snapshotProvider})
                  </div>
                  <div className="font-mono text-neutral-700">
                    {selectedSub.snapshotAccountNumber || 'N/A'} ({selectedSub.snapshotAccountType || 'Manual'})
                  </div>
                  <div className="text-neutral-500">Order Due: ৳{selectedSub.snapshotOrderAmount.toLocaleString()}</div>
                </div>

                <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-amber-700">
                    Customer Submission
                  </span>
                  <div className="font-mono font-black text-neutral-900">
                    TrxID: {selectedSub.transactionId || 'Not submitted'}
                  </div>
                  <div className="font-mono text-neutral-700">
                    Sender: {selectedSub.senderAccountNumber || '—'}
                  </div>
                  <div className="font-bold text-neutral-900">
                    Sent: {selectedSub.amountSent ? `৳${selectedSub.amountSent.toLocaleString()}` : '—'}
                  </div>
                </div>
              </div>

              {selectedSub.status !== 'APPROVED' && (
                <div className="space-y-3">
                  <div>
                    <label className="block font-bold text-neutral-700 mb-1">Internal Admin Notes</label>
                    <textarea
                      rows={2}
                      value={verNotes}
                      onChange={(e) => setVerNotes(e.target.value)}
                      placeholder="Optional internal reconciliation note..."
                      className="w-full p-2.5 rounded-xl bg-neutral-50 border border-neutral-200"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-neutral-700 mb-1">
                      Rejection Reason (required if rejecting)
                    </label>
                    <input
                      type="text"
                      value={verRejectReason}
                      onChange={(e) => setVerRejectReason(e.target.value)}
                      placeholder="e.g. Transaction ID not found or amount mismatch"
                      className="w-full p-2.5 rounded-xl bg-neutral-50 border border-neutral-200"
                    />
                  </div>
                </div>
              )}

              {/* Verification History */}
              {selectedSub.verificationLogs.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold uppercase text-neutral-400">
                    Verification Audit History
                  </span>
                  <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                    {selectedSub.verificationLogs.map((log) => (
                      <div
                        key={log.id}
                        className="p-2.5 rounded-lg bg-neutral-50 border border-neutral-200 flex items-start justify-between gap-2"
                      >
                        <div>
                          <div className="font-bold text-neutral-800">
                            {log.previousStatus} → {log.newStatus}
                          </div>
                          {log.internalNotes && (
                            <div className="text-[11px] text-neutral-600">{log.internalNotes}</div>
                          )}
                          <div className="text-[10px] text-neutral-400">
                            By {log.verifiedByName || 'System'}
                          </div>
                        </div>
                        <span className="text-[10px] font-mono text-neutral-400 shrink-0">
                          {new Date(log.createdAt).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => setSelectedSub(null)}
                  className="px-3.5 py-2 rounded-xl border border-neutral-200 font-bold text-neutral-700"
                >
                  Close
                </button>
                {selectedSub.status !== 'APPROVED' && (
                  <>
                    <button
                      type="button"
                      disabled={verBusy}
                      onClick={() => handleVerifyAction('UNDER_VERIFICATION')}
                      className="px-3.5 py-2 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 font-bold"
                    >
                      Under Verification
                    </button>
                    <button
                      type="button"
                      disabled={verBusy}
                      onClick={() => handleVerifyAction('REJECT')}
                      className="px-3.5 py-2 rounded-xl bg-rose-600 text-white font-bold inline-flex items-center gap-1"
                    >
                      <XCircle size={13} /> Reject
                    </button>
                    <button
                      type="button"
                      disabled={verBusy}
                      onClick={() => handleVerifyAction('APPROVE')}
                      className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold inline-flex items-center gap-1"
                    >
                      <CheckCircle2 size={13} /> Approve Payment
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: RECORD COD COLLECTION */}
      {codModalRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-neutral-200 overflow-hidden">
            <div className="p-5 border-b border-neutral-100 flex items-center justify-between">
              <h3 className="text-base font-black text-neutral-900">
                Record COD Collection — {codModalRecord.orderShortCode}
              </h3>
              <button onClick={() => setCodModalRecord(null)} className="p-1 text-neutral-400">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleRecordCodCollection} className="p-5 space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 flex justify-between">
                <span className="text-neutral-500">Total COD Amount Due</span>
                <span className="font-black text-neutral-900">
                  ৳{codModalRecord.amountDue.toLocaleString()}
                </span>
              </div>
              <div>
                <label className="block font-bold text-neutral-700 mb-1">Amount Collected (BDT) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={codAmountInput}
                  onChange={(e) => setCodAmountInput(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-neutral-50 border border-neutral-200 font-mono font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-neutral-700 mb-1">Collection Notes</label>
                <textarea
                  rows={2}
                  value={codNotesInput}
                  onChange={(e) => setCodNotesInput(e.target.value)}
                  placeholder="Receipt reference, handover notes..."
                  className="w-full p-2.5 rounded-xl bg-neutral-50 border border-neutral-200"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCodModalRecord(null)}
                  className="px-4 py-2 rounded-xl border border-neutral-200 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={codBusy}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold"
                >
                  {codBusy ? 'Recording...' : 'Confirm Cash Collected'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
