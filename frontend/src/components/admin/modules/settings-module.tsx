'use client';

import React, { useState, useEffect } from 'react';
import { CUSTOMER_CARE } from '@/lib/constants/customerCare';
import {
  Sliders,
  CreditCard,
  Truck,
  Percent,
  Bell,
  Globe,
  Save,
  CheckCircle2,
  AlertCircle,
  ShieldCheck
} from 'lucide-react';

interface SettingsModuleProps {
  onSaveSettings?: (settings: any) => Promise<void>;
}

export function SettingsModule({ onSaveSettings }: SettingsModuleProps) {
  const [activeTab, setActiveTab] = useState<
    'general' | 'security' | 'payments' | 'shipping' | 'commission' | 'notifications'
  >('general');
  const [loading, setLoading] = useState(true);
  const [isSaved, setIsSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Platform General Settings
  const [platformName, setPlatformName] = useState('Zibonbaba.com');
  const [supportEmail, setSupportEmail] = useState('support@zibonbaba.com');
  const [supportPhone, setSupportPhone] = useState<string>(CUSTOMER_CARE.phoneDisplay);
  const [currencySymbol, setCurrencySymbol] = useState('৳');
  const [currencyCode, setCurrencyCode] = useState('BDT');
  const [timezone] = useState('Asia/Dhaka (GMT+6)');
  const [maintenanceMode, setMaintenanceMode] = useState(false);

  // Security & Auth Policy
  const [minPasswordLength, setMinPasswordLength] = useState(8);
  const [maxFailedLogins, setMaxFailedLogins] = useState(5);
  const [sessionMaxAgeDays, setSessionMaxAgeDays] = useState(7);
  const [enforce2FaAdmins, setEnforce2FaAdmins] = useState(true);

  // Payment Gateways Settings
  const [codEnabled, setCodEnabled] = useState(true);
  const [codMaxLimit, setCodMaxLimit] = useState('20000');
  const [sslcommerzEnabled, setSslcommerzEnabled] = useState(true);
  const [sslcommerzSandbox, setSslcommerzSandbox] = useState(true);
  const [sslStoreId, setSslStoreId] = useState('zibonbaba_sandbox');
  const [sslStorePass, setSslStorePass] = useState('••••••••••••');
  const [bkashEnabled, setBkashEnabled] = useState(true);
  const [bkashSandbox, setBkashSandbox] = useState(true);

  // Shipping & Logistics Settings
  const [insideDhakaFee, setInsideDhakaFee] = useState('60');
  const [outsideDhakaFee, setOutsideDhakaFee] = useState('120');
  const [freeShippingThreshold, setFreeShippingThreshold] = useState('2000');
  const [courierPartner, setCourierPartner] = useState('PATHAO');

  // Commission & Financial Settings
  const [globalCommission, setGlobalCommission] = useState('10.0');
  const [globalVat, setGlobalVat] = useState('7.5');
  const [minVendorPayout, setMinVendorPayout] = useState('1000');
  const [payoutSchedule, setPayoutSchedule] = useState('WEEKLY');

  // Notification & SMTP Settings
  const [smsGatewayEnabled, setSmsGatewayEnabled] = useState(true);
  const [smsProvider, setSmsProvider] = useState('GREENWEB');
  const [emailNotificationEnabled, setEmailNotificationEnabled] = useState(true);
  const [smtpHost, setSmtpHost] = useState('smtp.zibonbaba.com');
  const [smtpPort, setSmtpPort] = useState(587);
  const [smtpUser, setSmtpUser] = useState('notifications@zibonbaba.com');

  useEffect(() => {
    let active = true;
    const token = typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null;
    fetch('/api/admin/settings', {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.settings) return;
        const s = data.settings;
        if (s.platformName) setPlatformName(s.platformName);
        if (s.supportEmail) setSupportEmail(s.supportEmail);
        if (s.supportPhone) setSupportPhone(s.supportPhone);
        if (s.currencySymbol) setCurrencySymbol(s.currencySymbol);
        if (s.currency) setCurrencyCode(s.currency);
        if (s.maintenanceMode !== undefined) setMaintenanceMode(Boolean(s.maintenanceMode));
        if (s.shippingCost !== undefined) setInsideDhakaFee(String(s.shippingCost));
        if (s.outsideDhakaFee !== undefined) setOutsideDhakaFee(String(s.outsideDhakaFee));
        if (s.freeShippingThreshold !== undefined)
          setFreeShippingThreshold(String(s.freeShippingThreshold));
        if (s.courierPartner) setCourierPartner(s.courierPartner);
        if (s.platformCommission !== undefined) setGlobalCommission(String(s.platformCommission));
        if (s.globalVAT !== undefined) setGlobalVat(String(s.globalVAT));
        if (s.minWithdrawalAmount !== undefined) setMinVendorPayout(String(s.minWithdrawalAmount));
        if (s.payoutSchedule) setPayoutSchedule(s.payoutSchedule);
        if (s.gateways) {
          if (s.gateways.CashOnDelivery !== undefined) setCodEnabled(Boolean(s.gateways.CashOnDelivery));
          if (s.gateways.SSLCommerz !== undefined) setSslcommerzEnabled(Boolean(s.gateways.SSLCommerz));
          if (s.gateways.bKash !== undefined) setBkashEnabled(Boolean(s.gateways.bKash));
        }
        if (s.securityPolicy) {
          if (s.securityPolicy.minPasswordLength) setMinPasswordLength(Number(s.securityPolicy.minPasswordLength));
          if (s.securityPolicy.maxFailedLogins) setMaxFailedLogins(Number(s.securityPolicy.maxFailedLogins));
          if (s.securityPolicy.sessionMaxAgeDays) setSessionMaxAgeDays(Number(s.securityPolicy.sessionMaxAgeDays));
          if (s.securityPolicy.enforce2FaAdmins !== undefined)
            setEnforce2FaAdmins(Boolean(s.securityPolicy.enforce2FaAdmins));
        }
        if (s.smtp) {
          if (s.smtp.host) setSmtpHost(s.smtp.host);
          if (s.smtp.port) setSmtpPort(Number(s.smtp.port));
          if (s.smtp.user) setSmtpUser(s.smtp.user);
        }
        if (s.notifications) {
          if (s.notifications.smsGatewayEnabled !== undefined)
            setSmsGatewayEnabled(Boolean(s.notifications.smsGatewayEnabled));
          if (s.notifications.smsProvider) setSmsProvider(s.notifications.smsProvider);
          if (s.notifications.emailNotificationEnabled !== undefined)
            setEmailNotificationEnabled(Boolean(s.notifications.emailNotificationEnabled));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError(null);

    const payload = {
      platformName,
      supportEmail,
      supportPhone,
      currency: currencyCode,
      currencySymbol,
      shippingCost: Number(insideDhakaFee),
      outsideDhakaFee: Number(outsideDhakaFee),
      freeShippingThreshold: Number(freeShippingThreshold),
      courierPartner,
      globalVAT: Number(globalVat),
      platformCommission: Number(globalCommission),
      minWithdrawalAmount: Number(minVendorPayout),
      payoutSchedule,
      maintenanceMode,
      securityPolicy: {
        minPasswordLength: Number(minPasswordLength),
        maxFailedLogins: Number(maxFailedLogins),
        sessionMaxAgeDays: Number(sessionMaxAgeDays),
        enforce2FaAdmins
      },
      smtp: {
        host: smtpHost,
        port: Number(smtpPort),
        user: smtpUser
      },
      notifications: {
        smsGatewayEnabled,
        smsProvider,
        emailNotificationEnabled
      },
      gateways: {
        SSLCommerz: sslcommerzEnabled,
        bKash: bkashEnabled,
        CashOnDelivery: codEnabled
      }
    };

    try {
      if (onSaveSettings) {
        await onSaveSettings(payload);
      } else {
        const token = typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null;
        const res = await fetch('/api/admin/settings', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Failed to save settings');
        }
      }
      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 3500);
    } catch (err: any) {
      setError(err.message || 'Failed to save platform settings.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Sliders className="w-6 h-6 text-[#FFC107]" /> Unified Platform Settings
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Global branding, authentication security rules, payment gateways, shipping, commissions, and SMTP.
          </p>
        </div>
        <button
          onClick={handleSave}
          disabled={isSaving || loading}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#FFC107] hover:bg-[#FFB800] text-slate-900 font-semibold text-xs rounded-xl shadow-sm transition-all disabled:opacity-50"
        >
          <Save className="w-4 h-4" /> {isSaving ? 'Applying Changes...' : 'Save All Settings'}
        </button>
      </div>

      {isSaved && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>Platform configuration persisted to database successfully.</span>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
        {[
          { id: 'general', label: 'General & Identity', icon: Globe },
          { id: 'security', label: 'Security & Auth Policy', icon: ShieldCheck },
          { id: 'payments', label: 'Payment Gateways', icon: CreditCard },
          { id: 'shipping', label: 'Delivery & Shipping', icon: Truck },
          { id: 'commission', label: 'Commissions & VAT', icon: Percent },
          { id: 'notifications', label: 'SMS, Email & SMTP', icon: Bell }
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-[#FFC107] text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5 text-[#FFC107]" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Panels */}
      <div className="glass-primary rounded-2xl border border-slate-200 shadow-sm p-6">
        {loading ? (
          <p className="text-xs text-slate-500 py-8 text-center">Loading platform settings...</p>
        ) : (
          <>
            {/* 1. GENERAL TAB */}
            {activeTab === 'general' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-base font-bold text-slate-900 mb-1">General Platform Identity</h3>
                  <p className="text-xs text-slate-500">
                    Core marketplace naming, contact channels, currency, and maintenance state.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">
                      Platform Brand Name
                    </label>
                    <input
                      type="text"
                      value={platformName}
                      onChange={(e) => setPlatformName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FFC107]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">
                      Official Support Email
                    </label>
                    <input
                      type="email"
                      value={supportEmail}
                      onChange={(e) => setSupportEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FFC107]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">
                      Customer Hotline Phone
                    </label>
                    <input
                      type="text"
                      value={supportPhone}
                      onChange={(e) => setSupportPhone(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FFC107]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">
                      Primary Currency
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={currencySymbol}
                        onChange={(e) => setCurrencySymbol(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FFC107]"
                      />
                      <input
                        type="text"
                        value={currencyCode}
                        onChange={(e) => setCurrencyCode(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FFC107]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">
                      Default Timezone
                    </label>
                    <input
                      type="text"
                      disabled
                      value={timezone}
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-500 font-mono"
                    />
                  </div>

                  <div className="flex items-center justify-between p-4 rounded-xl border border-slate-200 bg-slate-50">
                    <div>
                      <p className="text-xs font-bold text-slate-900">Maintenance Mode</p>
                      <p className="text-[11px] text-slate-500">
                        Temporarily display maintenance notice to public shoppers
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={maintenanceMode}
                      onChange={(e) => setMaintenanceMode(e.target.checked)}
                      className="w-5 h-5 accent-[#FFC107] rounded cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* 2. SECURITY & AUTH POLICY TAB */}
            {activeTab === 'security' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-base font-bold text-slate-900 mb-1">
                    Authentication & Lockout Security Rules
                  </h3>
                  <p className="text-xs text-slate-500">
                    Password complexity, brute-force lockout thresholds, session expiry, and Admin 2FA policy.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">
                      Min Password Length
                    </label>
                    <input
                      type="number"
                      min={8}
                      max={64}
                      value={minPasswordLength}
                      onChange={(e) => setMinPasswordLength(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FFC107]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">
                      Max Failed Logins
                    </label>
                    <input
                      type="number"
                      min={3}
                      max={20}
                      value={maxFailedLogins}
                      onChange={(e) => setMaxFailedLogins(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FFC107]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">
                      Session Max Age (Days)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={sessionMaxAgeDays}
                      onChange={(e) => setSessionMaxAgeDays(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FFC107]"
                    />
                  </div>

                  <div className="flex items-center justify-between p-4 rounded-xl border border-slate-200 bg-slate-50">
                    <div>
                      <p className="text-xs font-bold text-slate-900">Enforce Admin 2FA</p>
                      <p className="text-[11px] text-slate-500">Require 2FA for administrators</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={enforce2FaAdmins}
                      onChange={(e) => setEnforce2FaAdmins(e.target.checked)}
                      className="w-5 h-5 accent-[#FFC107] rounded cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* 3. PAYMENTS TAB */}
            {activeTab === 'payments' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-base font-bold text-slate-900 mb-1">Payment Gateways</h3>
                  <p className="text-xs text-slate-500">
                    Configure Cash on Delivery, SSLCommerz, and bKash checkout availability.
                  </p>
                </div>

                <div className="p-5 rounded-xl border border-slate-200 space-y-3 bg-white/70">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">Cash on Delivery (COD)</h4>
                      <p className="text-xs text-slate-500">Allow cash payment upon handover</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={codEnabled}
                      onChange={(e) => setCodEnabled(e.target.checked)}
                      className="w-5 h-5 accent-[#FFC107] cursor-pointer"
                    />
                  </div>
                  {codEnabled && (
                    <div className="pt-2 border-t border-slate-100 flex items-center gap-3">
                      <label className="text-xs font-medium text-slate-700">Max COD Limit (৳):</label>
                      <input
                        type="number"
                        value={codMaxLimit}
                        onChange={(e) => setCodMaxLimit(e.target.value)}
                        className="w-40 px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                      />
                    </div>
                  )}
                </div>

                <div className="p-5 rounded-xl border border-slate-200 space-y-4 bg-white/70">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">SSLCommerz Payment Gateway</h4>
                      <p className="text-xs text-slate-500">Cards, Nagad, Rocket, Upay & Net Banking</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={sslcommerzEnabled}
                      onChange={(e) => setSslcommerzEnabled(e.target.checked)}
                      className="w-5 h-5 accent-[#FFC107] cursor-pointer"
                    />
                  </div>
                  {sslcommerzEnabled && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">Store ID</label>
                        <input
                          type="text"
                          value={sslStoreId}
                          onChange={(e) => setSslStoreId(e.target.value)}
                          className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">Store Password</label>
                        <input
                          type="password"
                          value={sslStorePass}
                          onChange={(e) => setSslStorePass(e.target.value)}
                          className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono"
                        />
                      </div>
                      <div className="md:col-span-2 flex items-center gap-2">
                        <input
                          type="checkbox"
                          id="sslSandbox"
                          checked={sslcommerzSandbox}
                          onChange={(e) => setSslcommerzSandbox(e.target.checked)}
                          className="w-4 h-4 accent-[#FFC107]"
                        />
                        <label htmlFor="sslSandbox" className="text-xs text-slate-700 cursor-pointer">
                          Enable Sandbox Test Mode
                        </label>
                      </div>
                    </div>
                  )}
                </div>

                <div className="p-5 rounded-xl border border-slate-200 space-y-4 bg-white/70">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">bKash Direct Checkout</h4>
                      <p className="text-xs text-slate-500">Tokenized bKash wallet payments</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={bkashEnabled}
                      onChange={(e) => setBkashEnabled(e.target.checked)}
                      className="w-5 h-5 accent-[#FFC107] cursor-pointer"
                    />
                  </div>
                  {bkashEnabled && (
                    <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                      <input
                        type="checkbox"
                        id="bkashSandbox"
                        checked={bkashSandbox}
                        onChange={(e) => setBkashSandbox(e.target.checked)}
                        className="w-4 h-4 accent-[#FFC107]"
                      />
                      <label htmlFor="bkashSandbox" className="text-xs text-slate-700 cursor-pointer">
                        Enable bKash Sandbox Mode
                      </label>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 4. SHIPPING TAB */}
            {activeTab === 'shipping' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-base font-bold text-slate-900 mb-1">Delivery & Logistics</h3>
                  <p className="text-xs text-slate-500">
                    Configure base shipping fees, free delivery threshold, and courier partner.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50">
                    <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                      Inside Dhaka City Fee (৳)
                    </label>
                    <input
                      type="number"
                      value={insideDhakaFee}
                      onChange={(e) => setInsideDhakaFee(e.target.value)}
                      className="w-full mt-2 px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50">
                    <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                      Outside Dhaka Fee (৳)
                    </label>
                    <input
                      type="number"
                      value={outsideDhakaFee}
                      onChange={(e) => setOutsideDhakaFee(e.target.value)}
                      className="w-full mt-2 px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50">
                    <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                      Free Delivery Threshold (৳)
                    </label>
                    <input
                      type="number"
                      value={freeShippingThreshold}
                      onChange={(e) => setFreeShippingThreshold(e.target.value)}
                      className="w-full mt-2 px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { id: 'PATHAO', name: 'Pathao Courier', desc: 'Fastest urban delivery' },
                    { id: 'REDX', name: 'RedX Logistics', desc: 'Broad rural coverage' },
                    { id: 'STEADFAST', name: 'Steadfast Courier', desc: 'High delivery rate' }
                  ].map((partner) => (
                    <button
                      key={partner.id}
                      type="button"
                      onClick={() => setCourierPartner(partner.id)}
                      className={`p-4 rounded-xl border text-left transition-all ${
                        courierPartner === partner.id
                          ? 'border-[#FFC107] bg-[#FFC107]/10'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <p className="font-bold text-slate-900 text-xs">{partner.name}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{partner.desc}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 5. COMMISSION & VAT TAB */}
            {activeTab === 'commission' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-base font-bold text-slate-900 mb-1">
                    Commission & Settlement Configuration
                  </h3>
                  <p className="text-xs text-slate-500">
                    Default marketplace commission, NBR VAT rate, and minimum payout threshold.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">
                      Default Platform Commission (%)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={globalCommission}
                      onChange={(e) => setGlobalCommission(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">
                      Bangladesh NBR VAT (%)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={globalVat}
                      onChange={(e) => setGlobalVat(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">
                      Min Payout Threshold (৳)
                    </label>
                    <input
                      type="number"
                      value={minVendorPayout}
                      onChange={(e) => setMinVendorPayout(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">
                      Settlement Cycle
                    </label>
                    <select
                      value={payoutSchedule}
                      onChange={(e) => setPayoutSchedule(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl"
                    >
                      <option value="DAILY">Daily</option>
                      <option value="WEEKLY">Weekly</option>
                      <option value="BIWEEKLY">Bi-Weekly</option>
                      <option value="MONTHLY">Monthly</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* 6. NOTIFICATIONS & SMTP TAB */}
            {activeTab === 'notifications' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-base font-bold text-slate-900 mb-1">
                    SMS Gateways & Outbound SMTP Mail
                  </h3>
                  <p className="text-xs text-slate-500">
                    Configure transactional SMS providers and SMTP server parameters.
                  </p>
                </div>

                <div className="p-5 rounded-xl border border-slate-200 bg-white/70 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">Transactional SMS Alerts</h4>
                      <p className="text-xs text-slate-500">Order confirmation SMS & delivery OTPs</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={smsGatewayEnabled}
                      onChange={(e) => setSmsGatewayEnabled(e.target.checked)}
                      className="w-5 h-5 accent-[#FFC107] cursor-pointer"
                    />
                  </div>
                  {smsGatewayEnabled && (
                    <div className="pt-3 border-t border-slate-100 flex items-center gap-3">
                      <label className="text-xs font-medium text-slate-700">Provider:</label>
                      <select
                        value={smsProvider}
                        onChange={(e) => setSmsProvider(e.target.value)}
                        className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                      >
                        <option value="GREENWEB">Greenweb Bangladesh</option>
                        <option value="BULKSMSBD">BulkSMS BD</option>
                        <option value="TWILIO">Twilio International</option>
                      </select>
                    </div>
                  )}
                </div>

                <div className="p-5 rounded-xl border border-slate-200 bg-white/70 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">SMTP Email Server</h4>
                      <p className="text-xs text-slate-500">Outbound system notifications & invoices</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={emailNotificationEnabled}
                      onChange={(e) => setEmailNotificationEnabled(e.target.checked)}
                      className="w-5 h-5 accent-[#FFC107] cursor-pointer"
                    />
                  </div>
                  {emailNotificationEnabled && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-slate-100 text-xs">
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">SMTP Host</label>
                        <input
                          type="text"
                          value={smtpHost}
                          onChange={(e) => setSmtpHost(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">SMTP Port</label>
                        <input
                          type="number"
                          value={smtpPort}
                          onChange={(e) => setSmtpPort(Number(e.target.value))}
                          className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Sender / User</label>
                        <input
                          type="email"
                          value={smtpUser}
                          onChange={(e) => setSmtpUser(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
