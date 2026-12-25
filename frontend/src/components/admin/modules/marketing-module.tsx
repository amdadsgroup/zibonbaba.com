'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Megaphone,
  Ticket,
  Image as ImageIcon,
  Plus,
  Calendar,
  Trash2,
  X,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Upload,
  Link2,
  Edit3,
  Loader2,
  Monitor,
  Smartphone,
  ExternalLink
} from 'lucide-react';

interface MarketingModuleProps {
  categories: string[];
  initialTab?: 'campaigns' | 'coupons' | 'banners';
}

interface BannerRecord {
  id: string;
  title: string;
  desc?: string;
  badge?: string;
  image: string;
  desktopImage?: string;
  mobileImage?: string;
  ctaText?: string;
  targetUrl?: string;
  cat?: string;
  placement?: 'hero' | 'secondary';
  sortOrder?: number;
  status?: 'ACTIVE' | 'INACTIVE';
}

const VERIFIED_DESTINATIONS = [
  { label: 'Marketplace Products (/product)', value: '/product' },
  { label: 'Fresh Grocery (/category/groceries)', value: '/category/groceries' },
  { label: 'Fashion & Lifestyle (/category/apparel-fashion)', value: '/category/apparel-fashion' },
  { label: 'Electronics & Gadgets (/category/electronics)', value: '/category/electronics' },
  { label: 'Become a Seller (/seller/register)', value: '/seller/register' },
  { label: 'Active Offers (/offers)', value: '/offers' }
];

interface BannerImageInputProps {
  label: string;
  hint: string;
  icon: React.ReactNode;
  value: string;
  onChange: (newUrl: string) => void;
  getAuthHeaders: () => Record<string, string>;
  required?: boolean;
}

function BannerImageInput({
  label,
  hint,
  icon,
  value,
  onChange,
  getAuthHeaders,
  required
}: BannerImageInputProps) {
  const [mode, setMode] = useState<'upload' | 'url'>('upload');
  const [urlDraft, setUrlDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [fieldSuccess, setFieldSuccess] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setFieldError(null);
    setFieldSuccess(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('bucket', 'banners');
      formData.append('folder', 'homepage');

      const headers = getAuthHeaders();
      delete headers['Content-Type'];

      const res = await fetch('/api/upload', {
        method: 'POST',
        headers,
        body: formData
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.imageUrl) {
        throw new Error(data.error || 'Image upload failed. Existing image preserved.');
      }

      onChange(data.imageUrl);
      setFieldSuccess('Uploaded to permanent storage.');
    } catch (err: any) {
      setFieldError(err?.message || 'Unable to upload banner image.');
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleImportUrl = async () => {
    const trimmed = urlDraft.trim();
    if (!trimmed) {
      setFieldError('Enter an image URL first.');
      return;
    }
    setBusy(true);
    setFieldError(null);
    setFieldSuccess(null);

    try {
      const res = await fetch('/api/products/import-image-url', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ url: trimmed, bucket: 'banners' })
      });
      const data = await res.json().catch(() => ({}));
      const imported = Array.isArray(data.imported) ? data.imported[0] : null;
      if (!res.ok || !imported?.imageUrl) {
        throw new Error(data.error || data.errors?.[0]?.error || 'URL validation failed. Existing image preserved.');
      }

      onChange(imported.imageUrl);
      setUrlDraft('');
      setFieldSuccess(
        imported.persistedInStorage
          ? 'Validated & imported into permanent storage.'
          : 'Validated external image URL.'
      );
    } catch (err: any) {
      setFieldError(err?.message || 'Unable to validate or import image URL.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-3.5 rounded-2xl bg-neutral-50/80 border border-neutral-200/80 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {icon}
          <div>
            <span className="font-bold text-xs text-neutral-800 block leading-tight">
              {label} {required && <span className="text-rose-500">*</span>}
            </span>
            <span className="text-[10px] text-neutral-500">{hint}</span>
          </div>
        </div>
        <div className="inline-flex rounded-lg bg-white border border-neutral-200 p-0.5 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => {
              setMode('upload');
              setFieldError(null);
            }}
            className={`px-2.5 py-1 rounded-md inline-flex items-center gap-1 transition-colors ${
              mode === 'upload' ? 'bg-neutral-900 text-[#FFC107]' : 'text-neutral-600 hover:bg-neutral-50'
            }`}
          >
            <Upload size={11} /> Upload Image
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('url');
              setFieldError(null);
            }}
            className={`px-2.5 py-1 rounded-md inline-flex items-center gap-1 transition-colors ${
              mode === 'url' ? 'bg-neutral-900 text-[#FFC107]' : 'text-neutral-600 hover:bg-neutral-50'
            }`}
          >
            <Link2 size={11} /> Image URL
          </button>
        </div>
      </div>

      {value && (
        <div className="relative rounded-xl overflow-hidden border border-neutral-200 bg-slate-900 h-28">
          <img src={value} alt={label} className="w-full h-full object-cover" />
          <div className="absolute bottom-1.5 left-1.5 right-1.5 flex items-center justify-between gap-2">
            <span className="px-2 py-0.5 rounded-md bg-black/70 text-white text-[10px] font-mono truncate max-w-[78%]">
              {value}
            </span>
            {!required && (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setFieldSuccess(null);
                }}
                className="px-2 py-0.5 rounded-md bg-rose-600/90 hover:bg-rose-600 text-white text-[10px] font-bold"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}

      {mode === 'upload' ? (
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            onChange={handleFileChange}
            disabled={busy}
            className="hidden"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
            className="w-full py-2.5 px-3 rounded-xl border border-dashed border-neutral-300 hover:border-amber-500 bg-white text-neutral-700 font-bold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            {busy ? (
              <>
                <Loader2 size={14} className="animate-spin text-amber-600" />
                <span>Uploading to permanent storage...</span>
              </>
            ) : (
              <>
                <Upload size={14} className="text-amber-600" />
                <span>{value ? 'Replace Image from Device' : 'Select Image from Device (JPG, PNG, WebP, AVIF)'}</span>
              </>
            )}
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <input
            type="url"
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            placeholder="https://example.com/banner-image.jpg"
            disabled={busy}
            className="flex-1 px-3 py-2 bg-white border border-neutral-200 rounded-xl text-xs font-mono"
          />
          <button
            type="button"
            disabled={busy || !urlDraft.trim()}
            onClick={handleImportUrl}
            className="px-3.5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-[#FFC107] font-bold text-xs whitespace-nowrap inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            {busy ? <Loader2 size={13} className="animate-spin" /> : <Link2 size={13} />}
            <span>{busy ? 'Importing...' : 'Validate & Import'}</span>
          </button>
        </div>
      )}

      {fieldSuccess && (
        <p className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1">
          <CheckCircle2 size={12} className="shrink-0" /> {fieldSuccess}
        </p>
      )}
      {fieldError && (
        <p className="text-[11px] font-semibold text-rose-600 flex items-center gap-1">
          <AlertCircle size={12} className="shrink-0" /> {fieldError}
        </p>
      )}
    </div>
  );
}

export default function MarketingModule({ categories, initialTab = 'campaigns' }: MarketingModuleProps) {
  const [activeTab, setActiveTab] = useState<'campaigns' | 'coupons' | 'banners'>(initialTab);
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [coupons, setCoupons] = useState<any[]>([]);
  const [banners, setBanners] = useState<BannerRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Sync sub-tab when sidebar navigation changes
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Shared & Campaign/Coupon form inputs
  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [discount, setDiscount] = useState('10');
  const [expiry, setExpiry] = useState('');
  const [targetCategory, setTargetCategory] = useState('Sitewide');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Banner form inputs
  const [bannerDesc, setBannerDesc] = useState('');
  const [bannerBadge, setBannerBadge] = useState('');
  const [bannerDesktopImage, setBannerDesktopImage] = useState('');
  const [bannerMobileImage, setBannerMobileImage] = useState('');
  const [bannerCtaText, setBannerCtaText] = useState('Start Shopping');
  const [targetUrl, setTargetUrl] = useState('/product');
  const [bannerPlacement, setBannerPlacement] = useState<'hero' | 'secondary'>('hero');
  const [bannerStatus, setBannerStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');

  const getHeaders = useCallback((): Record<string, string> => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
  }, []);

  const fetchMarketing = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/marketing', { headers: getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load marketing data');
      setCampaigns(data.campaigns || []);
      setCoupons(data.coupons || []);
      setBanners(data.banners || []);
    } catch (err: any) {
      setError(err.message || 'Network error loading marketing records.');
    } finally {
      setLoading(false);
    }
  }, [getHeaders]);

  useEffect(() => {
    fetchMarketing();
  }, [fetchMarketing]);

  const openCreateModal = () => {
    setEditingBannerId(null);
    setTitle('');
    setCode('');
    setBannerDesc('');
    setBannerBadge('');
    setBannerDesktopImage('');
    setBannerMobileImage('');
    setBannerCtaText('Start Shopping');
    setTargetUrl('/product');
    setBannerPlacement('hero');
    setBannerStatus('ACTIVE');
    setError(null);
    setModalOpen(true);
  };

  const openEditBannerModal = (ban: BannerRecord) => {
    setEditingBannerId(ban.id);
    setTitle(ban.title || '');
    setBannerDesc(ban.desc || '');
    setBannerBadge(ban.badge || '');
    setBannerDesktopImage(ban.desktopImage || ban.image || '');
    setBannerMobileImage(ban.mobileImage && ban.mobileImage !== (ban.desktopImage || ban.image) ? ban.mobileImage : '');
    setBannerCtaText(ban.ctaText || 'Explore');
    setTargetUrl(ban.targetUrl || '/product');
    setBannerPlacement(ban.placement === 'secondary' ? 'secondary' : 'hero');
    setBannerStatus(ban.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE');
    setError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      if (activeTab === 'banners') {
        if (!bannerDesktopImage.trim()) {
          throw new Error('Please upload a desktop banner image or import a valid image URL before saving.');
        }
        const payload = {
          type: 'BANNER',
          ...(editingBannerId ? { id: editingBannerId } : {}),
          title,
          desc: bannerDesc,
          badge: bannerBadge,
          image: bannerDesktopImage,
          desktopImage: bannerDesktopImage,
          mobileImage: bannerMobileImage || bannerDesktopImage,
          ctaText: bannerCtaText || 'Explore',
          targetUrl: targetUrl || '/product',
          placement: bannerPlacement,
          status: bannerStatus
        };

        const res = await fetch('/api/admin/marketing', {
          method: editingBannerId ? 'PUT' : 'POST',
          headers: getHeaders(),
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to save banner');

        setModalOpen(false);
        setEditingBannerId(null);
        setNotice(editingBannerId ? 'Banner updated and saved to database.' : 'Banner created and published.');
        await fetchMarketing();
        return;
      }

      const payload =
        activeTab === 'coupons'
          ? { type: 'COUPON', code, discount: Number(discount), expiry }
          : {
              type: 'CAMPAIGN',
              title,
              discountValue: Number(discount),
              targetCategory,
              startDate,
              endDate
            };

      const res = await fetch('/api/admin/marketing', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Creation failed');

      setModalOpen(false);
      setTitle('');
      setCode('');
      setNotice('Saved to database successfully.');
      await fetchMarketing();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (type: 'COUPON' | 'BANNER' | 'CAMPAIGN', id: string) => {
    if (!confirm('Remove this item permanently?')) return;
    setError(null);
    try {
      const res = await fetch(`/api/admin/marketing?type=${type}&id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: getHeaders()
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Delete failed');
      }
      setNotice('Item removed.');
      await fetchMarketing();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-black text-neutral-900 tracking-tight">
            Marketing, Coupons &amp; Homepage Banners
          </h2>
          <p className="text-xs text-neutral-500 font-medium">
            Database-backed promotional campaigns, discount coupons, and homepage hero banners.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchMarketing}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl glass-secondary border border-neutral-200 text-xs font-bold text-neutral-700"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
          <button
            onClick={openCreateModal}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FFC107] hover:bg-[#FFB800] text-neutral-900 font-bold text-xs shadow-xs"
          >
            <Plus size={16} />
            <span>Add {activeTab === 'coupons' ? 'Coupon' : activeTab === 'banners' ? 'Banner' : 'Campaign'}</span>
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

      {/* Sub-tabs */}
      <div className="flex items-center gap-1 p-1 glass-primary border border-neutral-200 rounded-2xl w-fit max-w-full overflow-x-auto">
        {[
          { id: 'campaigns', label: `Campaigns (${campaigns.length})`, icon: Megaphone },
          { id: 'coupons', label: `Coupons (${coupons.length})`, icon: Ticket },
          { id: 'banners', label: `Homepage Banners (${banners.length})`, icon: ImageIcon }
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                isActive ? 'bg-neutral-900 text-[#FFC107]' : 'text-neutral-600 hover:bg-neutral-50'
              }`}
            >
              <Icon size={15} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Campaigns */}
      {activeTab === 'campaigns' &&
        (campaigns.length === 0 ? (
          <div className="glass-primary p-12 rounded-2xl border border-neutral-200 text-center text-xs text-neutral-500">
            No promotional campaigns configured yet. Click &ldquo;Add Campaign&rdquo; to create one.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {campaigns.map((cmp) => (
              <div key={cmp.id} className="glass-primary p-5 rounded-2xl border border-neutral-200 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <h3 className="font-bold text-sm text-neutral-900">{cmp.title}</h3>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {cmp.status}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-neutral-500 mb-3">
                    <Calendar size={13} />
                    <span>
                      {cmp.startDate} to {cmp.endDate}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs p-3 rounded-xl bg-neutral-50 border border-neutral-100">
                    <div>
                      <span className="text-[10px] font-bold text-neutral-400 uppercase block">Discount</span>
                      <span className="font-black text-amber-700 text-sm">{cmp.discountValue}% OFF</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-neutral-400 uppercase block">Target</span>
                      <span className="font-medium text-neutral-800">{cmp.targetCategory || 'Sitewide'}</span>
                    </div>
                  </div>
                </div>
                <div className="pt-3 border-t border-neutral-100 mt-4 flex justify-end">
                  <button
                    onClick={() => handleDelete('CAMPAIGN', cmp.id)}
                    className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ))}

      {/* Tab 2: Coupons */}
      {activeTab === 'coupons' && (
        <div className="glass-primary rounded-2xl border border-neutral-200 overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-neutral-100 bg-neutral-50/60 text-[11px] font-bold text-neutral-400 uppercase">
                <th className="py-3 px-4">Coupon Code</th>
                <th className="py-3 px-4">Discount</th>
                <th className="py-3 px-4">Expiry</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {coupons.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-neutral-400">
                    No active coupons in database yet.
                  </td>
                </tr>
              ) : (
                coupons.map((cpn) => (
                  <tr key={cpn.id} className="hover:bg-neutral-50/60">
                    <td className="py-3 px-4 font-mono font-bold text-neutral-900">
                      <span className="px-2.5 py-1 rounded-md bg-amber-100 text-amber-900 border border-amber-300">
                        {cpn.code}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-bold text-neutral-800">{cpn.discount}% OFF</td>
                    <td className="py-3 px-4 font-mono text-neutral-500">{cpn.expiry}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {cpn.active ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => handleDelete('COUPON', cpn.id)}
                        className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 3: Homepage Banners (Upload Image + Image URL) */}
      {activeTab === 'banners' &&
        (banners.length === 0 ? (
          <div className="glass-primary p-12 rounded-2xl border border-neutral-200 text-center text-xs text-neutral-500">
            No homepage banners configured yet. Click &ldquo;Add Banner&rdquo; to upload an image or import from a URL.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {banners.map((ban) => {
              const desktopImg = ban.desktopImage || ban.image;
              const hasCustomMobile = Boolean(ban.mobileImage && ban.mobileImage !== desktopImg);
              return (
                <div key={ban.id} className="glass-primary rounded-2xl border border-neutral-200 overflow-hidden flex flex-col">
                  <div className="h-44 bg-slate-900 overflow-hidden relative">
                    <img src={desktopImg} alt={ban.title} className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
                    <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FFC107] text-neutral-900">
                        {ban.placement === 'secondary' ? 'Secondary Card' : 'Hero Slider'}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          ban.status === 'INACTIVE'
                            ? 'bg-neutral-800/80 text-neutral-300'
                            : 'bg-emerald-500/90 text-white'
                        }`}
                      >
                        {ban.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE'}
                      </span>
                      {hasCustomMobile && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/90 text-neutral-800 inline-flex items-center gap-1">
                          <Smartphone size={10} /> Mobile Variant
                        </span>
                      )}
                    </div>
                    <div className="absolute bottom-2.5 left-3 right-3 text-white">
                      <h4 className="font-black text-sm leading-tight truncate">{ban.title}</h4>
                      {ban.desc && <p className="text-[11px] text-white/80 truncate mt-0.5">{ban.desc}</p>}
                    </div>
                  </div>
                  <div className="p-3.5 flex items-center justify-between gap-3 bg-white/60">
                    <div className="min-w-0">
                      <p className="text-[11px] text-neutral-600 font-semibold truncate">
                        CTA: <span className="text-neutral-900">{ban.ctaText || 'Explore'}</span>
                      </p>
                      <p className="text-[11px] text-neutral-400 font-mono truncate flex items-center gap-1">
                        <ExternalLink size={10} className="shrink-0" /> {ban.targetUrl || '/product'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditBannerModal(ban)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-neutral-100 hover:bg-[#FFC107] text-neutral-800 text-xs font-bold transition-colors"
                      >
                        <Edit3 size={13} /> Edit / Replace Image
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete('BANNER', ban.id)}
                        className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-rose-50"
                        title="Delete banner"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ))}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-xl glass-primary rounded-2xl shadow-2xl border border-neutral-200 p-6 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100 mb-4">
              <h3 className="font-black text-sm text-neutral-900">
                {activeTab === 'coupons'
                  ? 'Create Discount Coupon'
                  : activeTab === 'banners'
                  ? editingBannerId
                    ? 'Edit Banner & Replace Image'
                    : 'Add Homepage Banner'
                  : 'Create Campaign'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-neutral-400 hover:text-neutral-700">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
              {activeTab === 'coupons' ? (
                <>
                  <div>
                    <label className="block font-bold uppercase text-neutral-600 mb-1">Coupon Code *</label>
                    <input
                      required
                      value={code}
                      onChange={(e) => setCode(e.target.value.toUpperCase())}
                      placeholder="e.g. WELCOME10"
                      className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-xl font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold uppercase text-neutral-600 mb-1">Discount (%) *</label>
                    <input
                      required
                      type="number"
                      min="1"
                      max="100"
                      value={discount}
                      onChange={(e) => setDiscount(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block font-bold uppercase text-neutral-600 mb-1">Expiry Date *</label>
                    <input
                      required
                      type="date"
                      value={expiry}
                      onChange={(e) => setExpiry(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-xl"
                    />
                  </div>
                </>
              ) : activeTab === 'banners' ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold uppercase text-neutral-600 mb-1">Banner Headline *</label>
                      <input
                        required
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="Discover Everything You Need"
                        className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block font-bold uppercase text-neutral-600 mb-1">Placement</label>
                      <select
                        value={bannerPlacement}
                        onChange={(e) => setBannerPlacement(e.target.value as 'hero' | 'secondary')}
                        className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-xl"
                      >
                        <option value="hero">Hero Slider (Main Banner)</option>
                        <option value="secondary">Secondary Promo Card (Right Side)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold uppercase text-neutral-600 mb-1">Supporting Text</label>
                    <input
                      value={bannerDesc}
                      onChange={(e) => setBannerDesc(e.target.value)}
                      placeholder="Explore a world of products in one convenient marketplace."
                      className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-xl"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-bold uppercase text-neutral-600 mb-1">Badge Label</label>
                      <input
                        value={bannerBadge}
                        onChange={(e) => setBannerBadge(e.target.value)}
                        placeholder="Zibonbaba Marketplace"
                        className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block font-bold uppercase text-neutral-600 mb-1">CTA Button Text</label>
                      <input
                        value={bannerCtaText}
                        onChange={(e) => setBannerCtaText(e.target.value)}
                        placeholder="Start Shopping"
                        className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block font-bold uppercase text-neutral-600 mb-1">Status</label>
                      <select
                        value={bannerStatus}
                        onChange={(e) => setBannerStatus(e.target.value as 'ACTIVE' | 'INACTIVE')}
                        className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-xl"
                      >
                        <option value="ACTIVE">Active</option>
                        <option value="INACTIVE">Inactive</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold uppercase text-neutral-600 mb-1">Destination Link</label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        value={targetUrl}
                        onChange={(e) => setTargetUrl(e.target.value)}
                        placeholder="/product"
                        className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-xl font-mono"
                      />
                      <select
                        value={VERIFIED_DESTINATIONS.some((d) => d.value === targetUrl) ? targetUrl : ''}
                        onChange={(e) => {
                          if (e.target.value) setTargetUrl(e.target.value);
                        }}
                        className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-xl text-neutral-700"
                      >
                        <option value="">Quick pick verified route...</option>
                        {VERIFIED_DESTINATIONS.map((dest) => (
                          <option key={dest.value} value={dest.value}>
                            {dest.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Option 1 (Upload Image) & Option 2 (Image URL) — Desktop Banner */}
                  <BannerImageInput
                    label="Desktop Banner Image"
                    hint={bannerPlacement === 'hero' ? 'Recommended 16:9 widescreen (~1600×700 / 1376×768)' : 'Recommended 16:9 horizontal card'}
                    icon={<Monitor size={15} className="text-amber-600 shrink-0" />}
                    value={bannerDesktopImage}
                    onChange={setBannerDesktopImage}
                    getAuthHeaders={getHeaders}
                    required
                  />

                  {/* Option 1 (Upload Image) & Option 2 (Image URL) — Mobile Banner */}
                  <BannerImageInput
                    label="Mobile Banner Image (Optional)"
                    hint="Optional 4:3 mobile composition; defaults to desktop image if omitted"
                    icon={<Smartphone size={15} className="text-amber-600 shrink-0" />}
                    value={bannerMobileImage}
                    onChange={setBannerMobileImage}
                    getAuthHeaders={getHeaders}
                  />
                </>
              ) : (
                <>
                  <div>
                    <label className="block font-bold uppercase text-neutral-600 mb-1">Campaign Title *</label>
                    <input
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-xl"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold uppercase text-neutral-600 mb-1">Discount (%)</label>
                      <input
                        type="number"
                        value={discount}
                        onChange={(e) => setDiscount(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block font-bold uppercase text-neutral-600 mb-1">Category</label>
                      <select
                        value={targetCategory}
                        onChange={(e) => setTargetCategory(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-xl"
                      >
                        <option value="Sitewide">Sitewide</option>
                        {categories.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold uppercase text-neutral-600 mb-1">Start Date</label>
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block font-bold uppercase text-neutral-600 mb-1">End Date</label>
                      <input
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-xl"
                      />
                    </div>
                  </div>
                </>
              )}
              <div className="flex justify-end gap-2 pt-3 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-neutral-200 font-bold text-neutral-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#FFC107] hover:bg-[#FFB800] text-neutral-900 font-bold disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : editingBannerId ? 'Save Changes' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
