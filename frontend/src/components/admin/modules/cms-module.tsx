'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Globe,
  Save,
  LayoutGrid,
  FileText,
  Search,
  Share2,
  CheckCircle2,
  AlertCircle,
  ArrowUp,
  ArrowDown,
  RefreshCw
} from 'lucide-react';
import { CUSTOMER_CARE } from '@/lib/constants/customerCare';

interface HomepageSection {
  key: string;
  label: string;
  enabled: boolean;
  order: number;
}

interface CmsConfig {
  homepageSections: HomepageSection[];
  headerAnnouncement: string;
  footerTagline: string;
  customerCarePhone: string;
  customerCareWhatsapp: string;
  customerCareEmail: string;
  seo: {
    metaTitle: string;
    metaDescription: string;
    metaKeywords: string;
  };
  socialLinks: {
    facebook: string;
    instagram: string;
    youtube: string;
    linkedin: string;
  };
  staticPages: {
    about: string;
    contact: string;
    privacyPolicy: string;
    termsConditions: string;
    returnPolicy: string;
    faq: string;
  };
}

export function CmsModule() {
  const [activeTab, setActiveTab] = useState<'homepage' | 'pages' | 'seo' | 'branding'>('homepage');
  const [cms, setCms] = useState<CmsConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const getHeaders = () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
  };

  const loadCms = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/cms', { headers: getHeaders() });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || 'Failed to load CMS configuration.');
        return;
      }
      setCms(data.cms);
      setSavedAt(data.updatedAt || null);
    } catch {
      setError('Network error loading Website CMS configuration.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCms();
  }, [loadCms]);

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!cms) return;
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch('/api/admin/cms', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(cms)
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || 'Failed to save CMS settings.');
        return;
      }
      setCms(data.cms);
      setSavedAt(data.updatedAt || new Date().toISOString());
      setSuccessMsg('Website CMS configuration saved to PostgreSQL.');
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch {
      setError('Network error saving CMS configuration.');
    } finally {
      setSaving(false);
    }
  };

  const moveSection = (index: number, delta: -1 | 1) => {
    if (!cms) return;
    const target = index + delta;
    if (target < 0 || target >= cms.homepageSections.length) return;
    const copy = [...cms.homepageSections];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    setCms({
      ...cms,
      homepageSections: copy.map((sec, idx) => ({ ...sec, order: idx + 1 }))
    });
  };

  if (loading) {
    return (
      <div className="glass-primary p-12 rounded-2xl border border-neutral-200 text-center text-xs text-neutral-500">
        Loading Website CMS configuration...
      </div>
    );
  }

  if (!cms) {
    return (
      <div className="glass-primary p-8 rounded-2xl border border-rose-200 text-center space-y-3">
        <p className="text-xs font-bold text-rose-700">{error || 'Unable to load CMS data.'}</p>
        <button
          onClick={loadCms}
          className="px-4 py-2 rounded-xl bg-[#FFC107] text-neutral-900 text-xs font-bold"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-black text-neutral-900 tracking-tight flex items-center gap-2">
            <Globe className="w-5 h-5 text-amber-600" />
            Website CMS &amp; Homepage Management
          </h2>
          <p className="text-xs text-neutral-500 font-medium">
            Manage homepage layout sections, static policy pages, SEO metadata, and centralized branding across desktop and mobile.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadCms}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl glass-secondary border border-neutral-200 text-xs font-bold text-neutral-700 hover:bg-neutral-50"
          >
            <RefreshCw size={13} /> Reload
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FFC107] hover:bg-[#FFB800] disabled:opacity-50 text-neutral-900 text-xs font-bold shadow-xs"
          >
            <Save size={14} /> {saving ? 'Saving...' : 'Save CMS Changes'}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
          <AlertCircle size={15} /> {error}
        </div>
      )}
      {successMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 size={15} /> {successMsg}
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-neutral-200 pb-2 overflow-x-auto">
        {[
          { id: 'homepage', label: 'Homepage Sections', icon: LayoutGrid },
          { id: 'pages', label: 'Static & Policy Pages', icon: FileText },
          { id: 'seo', label: 'SEO & Metadata', icon: Search },
          { id: 'branding', label: 'Branding & Social Links', icon: Share2 }
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as any)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                activeTab === tab.id
                  ? 'bg-[#FFC107] text-neutral-900 shadow-xs'
                  : 'text-neutral-600 hover:bg-neutral-100'
              }`}
            >
              <Icon size={14} /> {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Homepage Sections */}
      {activeTab === 'homepage' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="glass-primary p-5 rounded-2xl border border-neutral-200 space-y-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-neutral-700">
              Responsive Homepage Section Ordering
            </h3>
            <p className="text-[11px] text-neutral-500">
              Changes apply uniformly to desktop, tablet, and mobile storefronts.
            </p>
            <div className="space-y-2 pt-1">
              {cms.homepageSections.map((sec, idx) => (
                <div
                  key={sec.key}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white border border-neutral-200/80"
                >
                  <label className="flex items-center gap-2.5 text-xs font-bold text-neutral-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sec.enabled}
                      onChange={(e) => {
                        const next = cms.homepageSections.map((s) =>
                          s.key === sec.key ? { ...s, enabled: e.target.checked } : s
                        );
                        setCms({ ...cms, homepageSections: next });
                      }}
                      className="rounded border-neutral-300 text-amber-500 focus:ring-amber-400"
                    />
                    <span>
                      {sec.order}. {sec.label}
                    </span>
                  </label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveSection(idx, -1)}
                      className="p-1 rounded-lg hover:bg-neutral-100 disabled:opacity-30 text-neutral-600"
                      title="Move up"
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === cms.homepageSections.length - 1}
                      onClick={() => moveSection(idx, 1)}
                      className="p-1 rounded-lg hover:bg-neutral-100 disabled:opacity-30 text-neutral-600"
                      title="Move down"
                    >
                      <ArrowDown size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-primary p-5 rounded-2xl border border-neutral-200 space-y-4">
            <h3 className="text-xs font-black uppercase tracking-wider text-neutral-700">
              Header &amp; Footer Content
            </h3>
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-neutral-700">Header Top Announcement</label>
              <input
                type="text"
                value={cms.headerAnnouncement}
                onChange={(e) => setCms({ ...cms, headerAnnouncement: e.target.value })}
                placeholder="Optional site-wide notice (leave blank for clean header)"
                className="w-full px-3 py-2 rounded-xl bg-neutral-50 border border-neutral-200 text-xs outline-none focus:border-amber-400"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-neutral-700">Footer Brand Tagline</label>
              <textarea
                rows={3}
                value={cms.footerTagline}
                onChange={(e) => setCms({ ...cms, footerTagline: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-neutral-50 border border-neutral-200 text-xs outline-none focus:border-amber-400 resize-none"
              />
            </div>
            {savedAt && (
              <p className="text-[11px] text-neutral-400">
                Last saved: {new Date(savedAt).toLocaleString()}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Static Pages */}
      {activeTab === 'pages' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(
            [
              { key: 'about', label: 'About Us' },
              { key: 'contact', label: 'Contact Us Copy' },
              { key: 'privacyPolicy', label: 'Privacy Policy' },
              { key: 'termsConditions', label: 'Terms & Conditions' },
              { key: 'returnPolicy', label: 'Return & Refund Policy' },
              { key: 'faq', label: 'Frequently Asked Questions (FAQ)' }
            ] as const
          ).map((pg) => (
            <div key={pg.key} className="glass-primary p-4 rounded-2xl border border-neutral-200 space-y-2">
              <label className="block text-xs font-bold text-neutral-800">{pg.label}</label>
              <textarea
                rows={4}
                value={cms.staticPages[pg.key]}
                onChange={(e) =>
                  setCms({
                    ...cms,
                    staticPages: { ...cms.staticPages, [pg.key]: e.target.value }
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-neutral-50 border border-neutral-200 text-xs outline-none focus:border-amber-400"
              />
            </div>
          ))}
        </div>
      )}

      {/* Tab 3: SEO */}
      {activeTab === 'seo' && (
        <div className="glass-primary p-5 rounded-2xl border border-neutral-200 space-y-4 max-w-2xl">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-neutral-700">Default Meta Title</label>
            <input
              type="text"
              value={cms.seo.metaTitle}
              onChange={(e) => setCms({ ...cms, seo: { ...cms.seo, metaTitle: e.target.value } })}
              className="w-full px-3 py-2 rounded-xl bg-neutral-50 border border-neutral-200 text-xs outline-none focus:border-amber-400"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-neutral-700">Default Meta Description</label>
            <textarea
              rows={3}
              value={cms.seo.metaDescription}
              onChange={(e) => setCms({ ...cms, seo: { ...cms.seo, metaDescription: e.target.value } })}
              className="w-full px-3 py-2 rounded-xl bg-neutral-50 border border-neutral-200 text-xs outline-none focus:border-amber-400"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-neutral-700">SEO Keywords</label>
            <input
              type="text"
              value={cms.seo.metaKeywords}
              onChange={(e) => setCms({ ...cms, seo: { ...cms.seo, metaKeywords: e.target.value } })}
              className="w-full px-3 py-2 rounded-xl bg-neutral-50 border border-neutral-200 text-xs outline-none focus:border-amber-400"
            />
          </div>
        </div>
      )}

      {/* Tab 4: Branding, Official Customer Care & Social */}
      {activeTab === 'branding' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="glass-primary p-5 rounded-2xl border border-neutral-200 space-y-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-neutral-700">
              Centralized Customer Care Contact
            </h3>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-neutral-700">Official Helpline</label>
              <input
                type="text"
                value={cms.customerCarePhone || CUSTOMER_CARE.phoneDisplay}
                onChange={(e) => setCms({ ...cms, customerCarePhone: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-neutral-50 border border-neutral-200 text-xs font-mono font-bold outline-none focus:border-amber-400"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-neutral-700">WhatsApp Link</label>
              <input
                type="url"
                value={cms.customerCareWhatsapp}
                onChange={(e) => setCms({ ...cms, customerCareWhatsapp: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-neutral-50 border border-neutral-200 text-xs outline-none focus:border-amber-400"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-neutral-700">Support Email</label>
              <input
                type="email"
                value={cms.customerCareEmail}
                onChange={(e) => setCms({ ...cms, customerCareEmail: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-neutral-50 border border-neutral-200 text-xs outline-none focus:border-amber-400"
              />
            </div>
          </div>

          <div className="glass-primary p-5 rounded-2xl border border-neutral-200 space-y-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-neutral-700">
              Social Media Profiles
            </h3>
            {(['facebook', 'instagram', 'youtube', 'linkedin'] as const).map((net) => (
              <div key={net} className="space-y-1">
                <label className="block text-xs font-bold text-neutral-700 capitalize">{net} URL</label>
                <input
                  type="url"
                  value={cms.socialLinks[net]}
                  onChange={(e) =>
                    setCms({
                      ...cms,
                      socialLinks: { ...cms.socialLinks, [net]: e.target.value }
                    })
                  }
                  placeholder={`https://${net}.com/zibonbaba`}
                  className="w-full px-3 py-2 rounded-xl bg-neutral-50 border border-neutral-200 text-xs outline-none focus:border-amber-400"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </form>
  );
}
