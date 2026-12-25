'use client';

import React, { useState, useEffect, useCallback } from 'react';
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
  CheckCircle2
} from 'lucide-react';

interface MarketingModuleProps {
  categories: string[];
  initialTab?: 'campaigns' | 'coupons' | 'banners';
}

export default function MarketingModule({ categories, initialTab = 'campaigns' }: MarketingModuleProps) {
  const [activeTab, setActiveTab] = useState<'campaigns' | 'coupons' | 'banners'>(initialTab);
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [coupons, setCoupons] = useState<any[]>([]);
  const [banners, setBanners] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Form inputs
  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [discount, setDiscount] = useState('10');
  const [expiry, setExpiry] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [targetUrl, setTargetUrl] = useState('/product');
  const [targetCategory, setTargetCategory] = useState('Sitewide');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const getHeaders = () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
  };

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
  }, []);

  useEffect(() => {
    fetchMarketing();
  }, [fetchMarketing]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      let payload: any = {};
      if (activeTab === 'coupons') {
        payload = { type: 'COUPON', code, discount: Number(discount), expiry };
      } else if (activeTab === 'banners') {
        payload = { type: 'BANNER', title, image: imageUrl, targetUrl, ctaText: 'Shop Now' };
      } else {
        payload = {
          type: 'CAMPAIGN',
          title,
          discountValue: Number(discount),
          targetCategory,
          startDate,
          endDate
        };
      }

      const res = await fetch('/api/admin/marketing', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Creation failed');

      setCreateModalOpen(false);
      setTitle('');
      setCode('');
      setImageUrl('');
      setNotice('Saved to database successfully.');
      await fetchMarketing();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (type: 'COUPON' | 'BANNER' | 'CAMPAIGN', id: string) => {
    if (!confirm('Remove this item?')) return;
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
            onClick={() => setCreateModalOpen(true)}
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
      <div className="flex items-center gap-1 p-1 glass-primary border border-neutral-200 rounded-2xl w-fit">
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
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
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

      {/* Tab 3: Banners */}
      {activeTab === 'banners' &&
        (banners.length === 0 ? (
          <div className="glass-primary p-12 rounded-2xl border border-neutral-200 text-center text-xs text-neutral-500">
            No homepage banners configured yet. Click &ldquo;Add Banner&rdquo; to publish one to the storefront.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {banners.map((ban) => (
              <div key={ban.id} className="glass-primary rounded-2xl border border-neutral-200 overflow-hidden">
                <div className="h-40 bg-neutral-100 overflow-hidden relative">
                  <img src={ban.image} alt={ban.title} className="w-full h-full object-cover" />
                </div>
                <div className="p-4 flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-xs text-neutral-900">{ban.title}</h4>
                    <p className="text-[11px] text-neutral-400 font-mono">{ban.targetUrl}</p>
                  </div>
                  <button
                    onClick={() => handleDelete('BANNER', ban.id)}
                    className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ))}

      {/* Create Modal */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-md glass-primary rounded-2xl shadow-2xl border border-neutral-200 p-6">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100 mb-4">
              <h3 className="font-black text-sm text-neutral-900">
                Create {activeTab === 'coupons' ? 'Discount Coupon' : activeTab === 'banners' ? 'Homepage Banner' : 'Campaign'}
              </h3>
              <button onClick={() => setCreateModalOpen(false)} className="text-neutral-400 hover:text-neutral-700">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3.5 text-xs">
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
                  <div>
                    <label className="block font-bold uppercase text-neutral-600 mb-1">Banner Title *</label>
                    <input
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block font-bold uppercase text-neutral-600 mb-1">Image URL *</label>
                    <input
                      required
                      type="url"
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block font-bold uppercase text-neutral-600 mb-1">Target URL</label>
                    <input
                      value={targetUrl}
                      onChange={(e) => setTargetUrl(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-xl font-mono"
                    />
                  </div>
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
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-neutral-200 font-bold text-neutral-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#FFC107] hover:bg-[#FFB800] text-neutral-900 font-bold disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
