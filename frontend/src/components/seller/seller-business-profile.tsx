'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  User,
  Building2,
  MapPin,
  Image as ImageIcon,
  FileText,
  Store,
  Wallet,
  Upload,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Loader2,
  Save,
  Send,
  ShieldCheck,
  Eye
} from 'lucide-react';

interface SectionCompletion {
  key: string;
  label: string;
  completed: boolean;
  filledCount: number;
  totalCount: number;
  missingFields: string[];
}

interface CompletionReport {
  percentage: number;
  completedSections: number;
  totalSections: number;
  sections: SectionCompletion[];
  missingRequired: string[];
}

const BD_DIVISIONS = [
  'Dhaka',
  'Chattogram',
  'Rajshahi',
  'Khulna',
  'Barishal',
  'Sylhet',
  'Rangpur',
  'Mymensingh'
];

export default function SellerBusinessProfileModule({ onSaved }: { onSaved?: () => void }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);

  const [store, setStore] = useState<any>(null);
  const [documents, setDocuments] = useState<any[]>([]);
  const [completion, setCompletion] = useState<CompletionReport | null>(null);
  const [verificationStatus, setVerificationStatus] = useState('INCOMPLETE');
  const [reviewNote, setReviewNote] = useState<string | null>(null);

  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Document upload controls
  const [docType, setDocType] = useState('TRADE_LICENSE');
  const [docTitle, setDocTitle] = useState('');

  // Form state covering all 7 profile sections
  const [form, setForm] = useState({
    fullName: '',
    primaryPhone: '',
    alternativePhone: '',
    email: '',
    whatsappNumber: '',

    businessName: '',
    businessType: 'Sole Proprietorship',
    businessCategory: '',
    businessDescription: '',
    registeredBusinessName: '',
    website: '',

    logoUrl: '',
    coverImageUrl: '',
    bannerUrl: '',

    country: 'Bangladesh',
    division: '',
    district: '',
    upazila: '',
    area: '',
    fullAddress: '',
    postalCode: '',
    googleMapsUrl: '',

    storeName: '',
    storeContactPhone: '',
    storeContactEmail: '',
    storeAddress: '',
    businessHours: '',
    storePolicies: '',

    payoutMethod: 'bKash',
    payoutAccountName: '',
    payoutAccountNumber: '',
    payoutBankName: '',
    payoutBankBranch: ''
  });

  const getToken = () =>
    typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null;

  const fetchProfile = useCallback(async () => {
    const token = getToken();
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/seller/profile', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load seller business profile.');
      setStore(data.store || null);
      setDocuments(data.documents || []);
      setCompletion(data.completion || null);

      const p = data.profile || {};
      setVerificationStatus(p.verificationStatus || 'INCOMPLETE');
      setReviewNote(p.reviewNote || null);

      setForm({
        fullName: p.fullName || '',
        primaryPhone: p.primaryPhone || '',
        alternativePhone: p.alternativePhone || '',
        email: p.email || '',
        whatsappNumber: p.whatsappNumber || '',

        businessName: p.businessName || data.store?.name || '',
        businessType: p.businessType || 'Sole Proprietorship',
        businessCategory: p.businessCategory || '',
        businessDescription: p.businessDescription || data.store?.description || '',
        registeredBusinessName: p.registeredBusinessName || '',
        website: p.website || '',

        logoUrl: p.logoUrl || data.store?.logo || '',
        coverImageUrl: p.coverImageUrl || '',
        bannerUrl: p.bannerUrl || data.store?.banner || '',

        country: p.country || 'Bangladesh',
        division: p.division || '',
        district: p.district || '',
        upazila: p.upazila || '',
        area: p.area || '',
        fullAddress: p.fullAddress || '',
        postalCode: p.postalCode || '',
        googleMapsUrl: p.googleMapsUrl || '',

        storeName: data.store?.name || p.businessName || '',
        storeContactPhone: p.storeContactPhone || p.primaryPhone || '',
        storeContactEmail: p.storeContactEmail || p.email || '',
        storeAddress: p.storeAddress || p.fullAddress || '',
        businessHours: p.businessHours || '',
        storePolicies: p.storePolicies || '',

        payoutMethod: p.payoutMethod || 'bKash',
        payoutAccountName: p.payoutAccountName || '',
        payoutAccountNumber: p.payoutAccountNumber || '',
        payoutBankName: p.payoutBankName || '',
        payoutBankBranch: p.payoutBankBranch || ''
      });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleSave = async (submitForReview = false) => {
    const token = getToken();
    if (!token) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/seller/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ ...form, submitForReview })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save profile.');
      setNotice(data.message || 'Business profile saved.');
      if (data.completion) setCompletion(data.completion);
      if (data.profile?.verificationStatus) setVerificationStatus(data.profile.verificationStatus);
      if (onSaved) onSaved();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleUploadBranding = async (field: 'logoUrl' | 'coverImageUrl' | 'bannerUrl', file: File) => {
    const token = getToken();
    if (!token) return;
    setUploadingField(field);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('bucket', 'products');
      fd.append('folder', 'seller-branding');
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd
      });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error || 'Image upload failed.');
      setForm((prev) => ({ ...prev, [field]: data.url }));
      setNotice('Image uploaded. Click "Save Profile" to persist changes.');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setUploadingField(null);
    }
  };

  const handleUploadDocument = async (file: File) => {
    const token = getToken();
    if (!token) return;
    setUploadingDoc(true);
    setError(null);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('documentType', docType);
      if (docTitle.trim()) fd.append('title', docTitle.trim());
      const res = await fetch('/api/seller/profile/documents', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Document upload failed.');
      setDocTitle('');
      setNotice(data.message || 'Document uploaded securely.');
      await fetchProfile();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleDeleteDocument = async (docId: string) => {
    const token = getToken();
    if (!token) return;
    const res = await fetch(`/api/seller/profile/documents?id=${encodeURIComponent(docId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    if (res.ok) {
      setNotice('Document removed.');
      await fetchProfile();
    }
  };

  const handleViewDocument = async (docId: string) => {
    const token = getToken();
    if (!token) return;
    const res = await fetch(`/api/seller/profile/documents/${docId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) {
      setError('Unable to open private document.');
      return;
    }
    const blob = await res.blob();
    window.open(URL.createObjectURL(blob), '_blank', 'noopener,noreferrer');
  };

  const setField = (k: keyof typeof form, v: string) =>
    setForm((prev) => ({ ...prev, [k]: v }));

  if (loading) {
    return (
      <div className="p-12 glass-secondary rounded-2xl border border-gray-200 flex items-center justify-center gap-2 text-xs text-gray-500">
        <Loader2 size={18} className="animate-spin text-amber-500" />
        <span>Loading your business profile...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl animate-fade-in text-xs">
      {/* Completion & Verification Status Banner */}
      <div className="glass-primary p-5 rounded-2xl border border-gray-200/90 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-black text-gray-900">My Business Profile</h2>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                {verificationStatus.replace(/_/g, ' ')}
              </span>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              You can save partial progress anytime and return later to complete remaining details.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {store?.id && (
              <Link
                href={`/store/${store.id}`}
                target="_blank"
                className="px-3 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 font-bold text-gray-700 inline-flex items-center gap-1.5"
              >
                <ExternalLink size={13} /> Preview Public Store
              </Link>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave(false)}
              className="px-4 py-2 rounded-xl bg-gray-900 hover:bg-black text-[#FFC107] font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Save size={13} /> {saving ? 'Saving...' : 'Save Progress'}
            </button>
            {!store?.isApproved && (
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave(true)}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <Send size={13} /> Submit for Approval
              </button>
            )}
          </div>
        </div>

        {/* Real Completion Bar */}
        {completion && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-gray-700">
                Profile Completion: {completion.completedSections}/{completion.totalSections} sections complete
              </span>
              <span className="font-black text-gray-900">{completion.percentage}%</span>
            </div>
            <div className="w-full h-2.5 bg-gray-200 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  completion.percentage >= 80
                    ? 'bg-emerald-500'
                    : completion.percentage >= 50
                      ? 'bg-amber-500'
                      : 'bg-rose-400'
                }`}
                style={{ width: `${completion.percentage}%` }}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-1">
              {completion.sections.map((s) => (
                <div
                  key={s.key}
                  className={`p-2 rounded-xl border text-[11px] flex items-center justify-between gap-1 ${
                    s.completed
                      ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
                      : 'bg-gray-50 border-gray-200 text-gray-600'
                  }`}
                >
                  <span className="font-bold truncate">{s.label.split(' ')[0]}</span>
                  <span className="font-mono font-bold shrink-0">
                    {s.filledCount}/{s.totalCount}
                  </span>
                </div>
              ))}
            </div>

            {completion.missingRequired.length > 0 && (
              <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                <strong>Remaining recommended fields:</strong> {completion.missingRequired.join(', ')}
              </p>
            )}
          </div>
        )}

        {reviewNote && (
          <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 font-semibold">
            <strong>Admin Review Note:</strong> {reviewNote}
          </div>
        )}
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold flex items-center gap-2">
          <CheckCircle2 size={15} /> <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold flex items-center gap-2">
          <AlertCircle size={15} /> <span>{error}</span>
        </div>
      )}

      {/* A. Personal Information */}
      <section className="glass-primary p-5 rounded-2xl border border-gray-200/90 space-y-4">
        <h3 className="text-xs font-black uppercase tracking-wider text-gray-800 flex items-center gap-2 border-b border-gray-100 pb-2.5">
          <User size={15} className="text-amber-600" /> A. Personal Information
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {[
            ['fullName', 'Full Name', 'e.g. Md. Karim Uddin'],
            ['primaryPhone', 'Primary Phone Number', '01XXXXXXXXX'],
            ['alternativePhone', 'Alternative Phone (Optional)', '01XXXXXXXXX'],
            ['email', 'Email Address', 'seller@example.com'],
            ['whatsappNumber', 'WhatsApp Number (Optional)', '+8801XXXXXXXXX']
          ].map(([k, label, ph]) => (
            <div key={k}>
              <label className="block font-bold text-gray-700 mb-1">{label}</label>
              <input
                type="text"
                placeholder={ph}
                value={(form as any)[k]}
                onChange={(e) => setField(k as any, e.target.value)}
                className="w-full p-2.5 rounded-xl bg-gray-50 border border-gray-200 focus:border-amber-500 outline-none"
              />
            </div>
          ))}
        </div>
      </section>

      {/* B. Business Information */}
      <section className="glass-primary p-5 rounded-2xl border border-gray-200/90 space-y-4">
        <h3 className="text-xs font-black uppercase tracking-wider text-gray-800 flex items-center gap-2 border-b border-gray-100 pb-2.5">
          <Building2 size={15} className="text-amber-600" /> B. Business Information
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          <div>
            <label className="block font-bold text-gray-700 mb-1">Business Name</label>
            <input
              type="text"
              value={form.businessName}
              onChange={(e) => setField('businessName', e.target.value)}
              className="w-full p-2.5 rounded-xl bg-gray-50 border border-gray-200"
            />
          </div>
          <div>
            <label className="block font-bold text-gray-700 mb-1">Business Type</label>
            <select
              value={form.businessType}
              onChange={(e) => setField('businessType', e.target.value)}
              className="w-full p-2.5 rounded-xl bg-gray-50 border border-gray-200"
            >
              <option value="Sole Proprietorship">Sole Proprietorship</option>
              <option value="Partnership">Partnership</option>
              <option value="Private Limited">Private Limited Company</option>
              <option value="Individual Seller">Individual Seller</option>
              <option value="Wholesaler">Wholesaler / Distributor</option>
            </select>
          </div>
          <div>
            <label className="block font-bold text-gray-700 mb-1">Business Category</label>
            <input
              type="text"
              placeholder="e.g. Electronics, Fashion, Groceries"
              value={form.businessCategory}
              onChange={(e) => setField('businessCategory', e.target.value)}
              className="w-full p-2.5 rounded-xl bg-gray-50 border border-gray-200"
            />
          </div>
          <div>
            <label className="block font-bold text-gray-700 mb-1">Registered Business Name (Optional)</label>
            <input
              type="text"
              value={form.registeredBusinessName}
              onChange={(e) => setField('registeredBusinessName', e.target.value)}
              className="w-full p-2.5 rounded-xl bg-gray-50 border border-gray-200"
            />
          </div>
          <div>
            <label className="block font-bold text-gray-700 mb-1">Website (Optional)</label>
            <input
              type="url"
              placeholder="https://"
              value={form.website}
              onChange={(e) => setField('website', e.target.value)}
              className="w-full p-2.5 rounded-xl bg-gray-50 border border-gray-200"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block font-bold text-gray-700 mb-1">Business Description</label>
            <textarea
              rows={3}
              value={form.businessDescription}
              onChange={(e) => setField('businessDescription', e.target.value)}
              className="w-full p-2.5 rounded-xl bg-gray-50 border border-gray-200"
            />
          </div>
        </div>
      </section>

      {/* C. Business Branding */}
      <section className="glass-primary p-5 rounded-2xl border border-gray-200/90 space-y-4">
        <h3 className="text-xs font-black uppercase tracking-wider text-gray-800 flex items-center gap-2 border-b border-gray-100 pb-2.5">
          <ImageIcon size={15} className="text-amber-600" /> C. Store Branding (Logo, Cover &amp; Banner)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {([
            ['logoUrl', 'Store Logo'],
            ['coverImageUrl', 'Store Cover Image'],
            ['bannerUrl', 'Store Banner']
          ] as const).map(([field, label]) => (
            <div key={field} className="p-3.5 rounded-xl bg-gray-50 border border-gray-200 space-y-2.5">
              <div className="font-bold text-gray-800">{label}</div>
              {form[field] ? (
                <img
                  src={form[field]}
                  alt={label}
                  className="w-full h-28 object-cover rounded-lg border border-gray-200 bg-white"
                />
              ) : (
                <div className="w-full h-28 rounded-lg border border-dashed border-gray-300 flex items-center justify-center text-gray-400">
                  No image uploaded
                </div>
              )}
              <div className="flex items-center gap-2">
                <label className="flex-1 px-3 py-1.5 rounded-lg bg-white border border-gray-300 hover:bg-gray-100 cursor-pointer text-center font-bold inline-flex items-center justify-center gap-1">
                  {uploadingField === field ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <Upload size={12} />
                  )}
                  <span>{form[field] ? 'Replace' : 'Upload'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadBranding(field, f);
                    }}
                  />
                </label>
                {form[field] && (
                  <button
                    type="button"
                    onClick={() => setField(field, '')}
                    className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                    title="Remove Image"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* D. Business Location */}
      <section className="glass-primary p-5 rounded-2xl border border-gray-200/90 space-y-4">
        <h3 className="text-xs font-black uppercase tracking-wider text-gray-800 flex items-center gap-2 border-b border-gray-100 pb-2.5">
          <MapPin size={15} className="text-amber-600" /> D. Business Location
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label className="block font-bold text-gray-700 mb-1">Country</label>
            <input
              type="text"
              value={form.country}
              onChange={(e) => setField('country', e.target.value)}
              className="w-full p-2.5 rounded-xl bg-gray-50 border border-gray-200"
            />
          </div>
          <div>
            <label className="block font-bold text-gray-700 mb-1">Division</label>
            <select
              value={form.division}
              onChange={(e) => setField('division', e.target.value)}
              className="w-full p-2.5 rounded-xl bg-gray-50 border border-gray-200"
            >
              <option value="">Select Division</option>
              {BD_DIVISIONS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-bold text-gray-700 mb-1">District</label>
            <input
              type="text"
              placeholder="e.g. Dhaka"
              value={form.district}
              onChange={(e) => setField('district', e.target.value)}
              className="w-full p-2.5 rounded-xl bg-gray-50 border border-gray-200"
            />
          </div>
          <div>
            <label className="block font-bold text-gray-700 mb-1">Upazila / Thana</label>
            <input
              type="text"
              placeholder="e.g. Banani / Dhanmondi"
              value={form.upazila}
              onChange={(e) => setField('upazila', e.target.value)}
              className="w-full p-2.5 rounded-xl bg-gray-50 border border-gray-200"
            />
          </div>
          <div>
            <label className="block font-bold text-gray-700 mb-1">Area</label>
            <input
              type="text"
              value={form.area}
              onChange={(e) => setField('area', e.target.value)}
              className="w-full p-2.5 rounded-xl bg-gray-50 border border-gray-200"
            />
          </div>
          <div>
            <label className="block font-bold text-gray-700 mb-1">Postal Code (Optional)</label>
            <input
              type="text"
              value={form.postalCode}
              onChange={(e) => setField('postalCode', e.target.value)}
              className="w-full p-2.5 rounded-xl bg-gray-50 border border-gray-200 font-mono"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-bold text-gray-700 mb-1">Google Maps Link (Optional)</label>
            <input
              type="url"
              placeholder="https://maps.google.com/..."
              value={form.googleMapsUrl}
              onChange={(e) => setField('googleMapsUrl', e.target.value)}
              className="w-full p-2.5 rounded-xl bg-gray-50 border border-gray-200"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <label className="block font-bold text-gray-700 mb-1">Full Street Address</label>
            <input
              type="text"
              placeholder="House, Road, Market / Floor, Landmark"
              value={form.fullAddress}
              onChange={(e) => setField('fullAddress', e.target.value)}
              className="w-full p-2.5 rounded-xl bg-gray-50 border border-gray-200"
            />
          </div>
        </div>
      </section>

      {/* E. Private Business Documents */}
      <section className="glass-primary p-5 rounded-2xl border border-gray-200/90 space-y-4">
        <div className="flex items-center justify-between border-b border-gray-100 pb-2.5">
          <h3 className="text-xs font-black uppercase tracking-wider text-gray-800 flex items-center gap-2">
            <FileText size={15} className="text-amber-600" /> E. Private Verification Documents
          </h3>
          <span className="text-[10px] font-bold text-emerald-700 inline-flex items-center gap-1">
            <ShieldCheck size={12} /> Stored Privately (Never Public)
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block font-bold text-gray-700 mb-1">Document Type</label>
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-gray-50 border border-gray-200"
            >
              <option value="TRADE_LICENSE">Trade License</option>
              <option value="BUSINESS_REGISTRATION">Business Registration Document</option>
              <option value="IDENTITY_DOCUMENT">Identity Verification Document (NID / Passport)</option>
              <option value="OTHER">Other Approved Document</option>
            </select>
          </div>
          <div>
            <label className="block font-bold text-gray-700 mb-1">Document Label (Optional)</label>
            <input
              type="text"
              placeholder="e.g. Dhaka North Trade License 2026"
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-gray-50 border border-gray-200"
            />
          </div>
          <label className="px-4 py-2.5 rounded-xl bg-gray-900 hover:bg-black text-[#FFC107] font-bold text-center cursor-pointer inline-flex items-center justify-center gap-1.5">
            {uploadingDoc ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
            <span>{uploadingDoc ? 'Uploading...' : 'Upload PDF / Image (Max 10MB)'}</span>
            <input
              type="file"
              accept=".pdf,image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleUploadDocument(f);
              }}
            />
          </label>
        </div>

        {documents.length > 0 && (
          <div className="space-y-2 pt-2">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className="p-3 rounded-xl bg-gray-50 border border-gray-200 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-bold text-gray-900 truncate">{doc.title || doc.fileName}</div>
                  <div className="text-[11px] text-gray-500">
                    {doc.documentType} · {(doc.fileSize / 1024).toFixed(1)} KB · Status:{' '}
                    <strong>{doc.status}</strong>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleViewDocument(doc.id)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-gray-700 font-bold inline-flex items-center gap-1"
                  >
                    <Eye size={12} /> View
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteDocument(doc.id)}
                    className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* F. Store Information */}
      <section className="glass-primary p-5 rounded-2xl border border-gray-200/90 space-y-4">
        <h3 className="text-xs font-black uppercase tracking-wider text-gray-800 flex items-center gap-2 border-b border-gray-100 pb-2.5">
          <Store size={15} className="text-amber-600" /> F. Public Store Information
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          <div>
            <label className="block font-bold text-gray-700 mb-1">Store Display Name</label>
            <input
              type="text"
              value={form.storeName}
              onChange={(e) => setField('storeName', e.target.value)}
              className="w-full p-2.5 rounded-xl bg-gray-50 border border-gray-200"
            />
          </div>
          <div>
            <label className="block font-bold text-gray-700 mb-1">Store Contact Phone</label>
            <input
              type="text"
              value={form.storeContactPhone}
              onChange={(e) => setField('storeContactPhone', e.target.value)}
              className="w-full p-2.5 rounded-xl bg-gray-50 border border-gray-200"
            />
          </div>
          <div>
            <label className="block font-bold text-gray-700 mb-1">Store Contact Email</label>
            <input
              type="email"
              value={form.storeContactEmail}
              onChange={(e) => setField('storeContactEmail', e.target.value)}
              className="w-full p-2.5 rounded-xl bg-gray-50 border border-gray-200"
            />
          </div>
          <div>
            <label className="block font-bold text-gray-700 mb-1">Business Hours</label>
            <input
              type="text"
              placeholder="e.g. Sat–Thu 10:00 AM – 8:00 PM"
              value={form.businessHours}
              onChange={(e) => setField('businessHours', e.target.value)}
              className="w-full p-2.5 rounded-xl bg-gray-50 border border-gray-200"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-bold text-gray-700 mb-1">Store Address</label>
            <input
              type="text"
              value={form.storeAddress}
              onChange={(e) => setField('storeAddress', e.target.value)}
              className="w-full p-2.5 rounded-xl bg-gray-50 border border-gray-200"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block font-bold text-gray-700 mb-1">Store Return &amp; Warranty Policies</label>
            <textarea
              rows={2}
              value={form.storePolicies}
              onChange={(e) => setField('storePolicies', e.target.value)}
              className="w-full p-2.5 rounded-xl bg-gray-50 border border-gray-200"
            />
          </div>
        </div>
      </section>

      {/* G. Private Seller Payout Information */}
      <section className="glass-primary p-5 rounded-2xl border border-gray-200/90 space-y-4">
        <div className="flex items-center justify-between border-b border-gray-100 pb-2.5">
          <h3 className="text-xs font-black uppercase tracking-wider text-gray-800 flex items-center gap-2">
            <Wallet size={15} className="text-amber-600" /> G. Seller Payout Information (Private)
          </h3>
          <span className="text-[10px] font-bold text-gray-500">
            Separate from platform customer payment accounts · Never shown publicly
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          <div>
            <label className="block font-bold text-gray-700 mb-1">Payout Method</label>
            <select
              value={form.payoutMethod}
              onChange={(e) => setField('payoutMethod', e.target.value)}
              className="w-full p-2.5 rounded-xl bg-gray-50 border border-gray-200"
            >
              <option value="bKash">bKash</option>
              <option value="Nagad">Nagad</option>
              <option value="Rocket">Rocket</option>
              <option value="Bank Transfer">Bank Transfer</option>
            </select>
          </div>
          <div>
            <label className="block font-bold text-gray-700 mb-1">Account Holder Name</label>
            <input
              type="text"
              value={form.payoutAccountName}
              onChange={(e) => setField('payoutAccountName', e.target.value)}
              className="w-full p-2.5 rounded-xl bg-gray-50 border border-gray-200"
            />
          </div>
          <div>
            <label className="block font-bold text-gray-700 mb-1">Payout Account / Wallet Number</label>
            <input
              type="text"
              value={form.payoutAccountNumber}
              onChange={(e) => setField('payoutAccountNumber', e.target.value)}
              className="w-full p-2.5 rounded-xl bg-gray-50 border border-gray-200 font-mono"
            />
          </div>
          {form.payoutMethod === 'Bank Transfer' && (
            <>
              <div>
                <label className="block font-bold text-gray-700 mb-1">Bank Name</label>
                <input
                  type="text"
                  value={form.payoutBankName}
                  onChange={(e) => setField('payoutBankName', e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-gray-50 border border-gray-200"
                />
              </div>
              <div>
                <label className="block font-bold text-gray-700 mb-1">Branch Name</label>
                <input
                  type="text"
                  value={form.payoutBankBranch}
                  onChange={(e) => setField('payoutBankBranch', e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-gray-50 border border-gray-200"
                />
              </div>
            </>
          )}
        </div>
      </section>

      <div className="flex justify-end gap-2 pb-6">
        <button
          type="button"
          disabled={saving}
          onClick={() => handleSave(false)}
          className="px-5 py-2.5 rounded-xl bg-gray-900 hover:bg-black text-[#FFC107] font-bold inline-flex items-center gap-1.5"
        >
          <Save size={14} /> {saving ? 'Saving...' : 'Save Business Profile'}
        </button>
      </div>
    </div>
  );
}
