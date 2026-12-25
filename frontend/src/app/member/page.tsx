'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Users,
  Network,
  Copy,
  Check,
  RefreshCw,
  LogOut,
  ShoppingBag,
  Wallet,
  Award,
  Phone,
  MessageCircle,
  ShieldAlert,
  TrendingUp,
  UserCheck
} from 'lucide-react';
import { useStore } from '@/store/useStore';
import { CUSTOMER_CARE } from '@/lib/constants/customerCare';
import {
  DashboardPageHeader,
  DashboardLoadingState,
  DashboardErrorState,
  GlassStatCard,
  GlassCard,
  GlassTable,
  GlassBadge,
  GlassButton,
  GlassEmptyState
} from '@/components/ui/glass';

interface MemberDashboardPayload {
  user: {
    id: string;
    fullName: string;
    email: string;
    phone?: string | null;
    role: string;
    status: string;
    referralCode?: string | null;
    joinedAt: string;
  };
  policy: {
    liveSettlementEnabled: boolean;
    calculationBasis: string;
    eligibilityEvent: string;
  };
  member: {
    id: string;
    memberCode: string;
    status: string;
    joinedAt: string;
    position: {
      id: string;
      code: string;
      name: string;
      levelOrder: number;
      globalCommissionRate: number;
      isEligibleForCommission: boolean;
    };
    upline: {
      id: string;
      memberCode: string;
      fullName: string;
      positionName: string;
      positionCode: string;
    } | null;
    downline: {
      id: string;
      memberCode: string;
      fullName: string;
      email: string;
      phone: string;
      positionName: string;
      positionCode: string;
      status: string;
      joinedAt: string;
    }[];
  } | null;
  summary: {
    directDownlineCount: number;
    referralCount: number;
    totalRecords: number;
    pendingCommission: number;
    approvedCommission: number;
    paidCommission: number;
    reversedCommission: number;
  };
  commissionRecords: {
    id: string;
    orderId: string;
    levelDistance: number;
    positionName: string;
    calculationBasis: string;
    baseAmount: number;
    appliedRate: number;
    commissionAmount: number;
    currency: string;
    status: string;
    createdAt: string;
  }[];
}

export default function MemberDashboardPage() {
  const router = useRouter();
  const { logout } = useStore();
  const [data, setData] = useState<MemberDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token =
        typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null;
      const res = await fetch('/api/member/dashboard', {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      const json = await res.json();
      if (res.status === 401) {
        router.replace('/customer/auth?mode=login&redirect=/member');
        return;
      }
      if (!res.ok) throw new Error(json.error || 'Failed to load member dashboard');
      setData(json);
    } catch (err: any) {
      setError(err.message || 'Unable to load member dashboard');
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const referralUrl =
    typeof window !== 'undefined' && data?.user.referralCode
      ? `${window.location.origin}/customer/auth?mode=register&ref=${encodeURIComponent(
          data.user.referralCode
        )}`
      : '';

  const handleCopyReferral = async () => {
    if (!referralUrl) return;
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (_) {}
  };

  const handleLogout = () => {
    logout();
    router.replace('/customer/auth?mode=login');
  };

  return (
    <div className="min-h-screen zb-dashboard-bg text-[#1F2937] p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <DashboardPageHeader
          title={data ? `${data.user.fullName} — Member Console` : 'Member & Supervisor Dashboard'}
          subtitle="Sales hierarchy position, referral attribution, downline network, and eligible product-sale commissions."
          icon={<Network className="w-6 h-6" />}
          badge={
            data?.member ? (
              <GlassBadge tone="primary">
                {data.member.position.name} ({data.member.position.globalCommissionRate.toFixed(2)}%)
              </GlassBadge>
            ) : data ? (
              <GlassBadge tone="neutral">{data.user.role}</GlassBadge>
            ) : null
          }
          actions={
            <>
              <GlassButton variant="secondary" onClick={loadDashboard} className="text-xs">
                <RefreshCw className="w-3.5 h-3.5" /> Refresh
              </GlassButton>
              <Link href="/">
                <GlassButton variant="secondary" className="text-xs">
                  <ShoppingBag className="w-3.5 h-3.5" /> Marketplace
                </GlassButton>
              </Link>
              <GlassButton variant="ghost" onClick={handleLogout} className="text-xs text-red-600">
                <LogOut className="w-3.5 h-3.5" /> Sign Out
              </GlassButton>
            </>
          }
        />

        {loading && <DashboardLoadingState label="Loading your hierarchy and commission records..." />}
        {!loading && error && <DashboardErrorState message={error} onRetry={loadDashboard} />}

        {!loading && !error && data && (
          <>
            {/* Settlement Policy Banner */}
            {!data.policy.liveSettlementEnabled && (
              <div className="glass-subtle rounded-2xl p-4 border border-amber-300/70 bg-amber-50/70 flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-900">
                  <p className="font-bold">Commission Settlement Preview Mode</p>
                  <p className="mt-0.5 text-amber-800">
                    Hierarchy commissions are tied strictly to eligible completed product sales ({data.policy.eligibilityEvent}). Live payout settlement is currently paused pending Platform Administrator approval.
                  </p>
                </div>
              </div>
            )}

            {/* KPI Summary Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <GlassStatCard
                label="Direct Downline"
                value={data.summary.directDownlineCount}
                hint={`${data.summary.referralCount} attributed referrals`}
                icon={<Users className="w-4 h-4 text-amber-600" />}
              />
              <GlassStatCard
                label="Pending Commission"
                value={`৳${data.summary.pendingCommission.toLocaleString()}`}
                hint="Awaiting order delivery & verification"
                icon={<TrendingUp className="w-4 h-4 text-blue-600" />}
              />
              <GlassStatCard
                label="Approved / Payable"
                value={`৳${data.summary.approvedCommission.toLocaleString()}`}
                hint="Eligible for settlement batch"
                icon={<Wallet className="w-4 h-4 text-emerald-600" />}
              />
              <GlassStatCard
                label="Total Paid Out"
                value={`৳${data.summary.paidCommission.toLocaleString()}`}
                hint={`${data.summary.totalRecords} total commission entries`}
                icon={<Award className="w-4 h-4 text-purple-600" />}
              />
            </div>

            {/* Referral Link + Hierarchy Profile Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <GlassCard
                title="Your Referral Link & Code"
                subtitle="Share with customers to attribute genuine marketplace sales."
                className="lg:col-span-2"
              >
                {data.user.referralCode ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="px-4 py-2 rounded-xl bg-amber-50 border border-amber-200 font-mono font-black text-base text-amber-900">
                        {data.user.referralCode}
                      </div>
                      <GlassButton variant="primary" onClick={handleCopyReferral} className="text-xs">
                        {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        {copied ? 'Link Copied!' : 'Copy Registration Link'}
                      </GlassButton>
                    </div>
                    <p className="text-xs text-gray-500 font-mono break-all bg-white/70 border border-gray-200/70 rounded-xl p-2.5">
                      {referralUrl || `/customer/auth?mode=register&ref=${data.user.referralCode}`}
                    </p>
                  </div>
                ) : (
                  <GlassEmptyState
                    title="No Referral Code Assigned Yet"
                    description="Contact Zibonbaba Admin or Customer Care to activate your hierarchy referral code."
                  />
                )}
              </GlassCard>

              <GlassCard
                title="Hierarchy Placement"
                subtitle="Your position & upline supervisor"
              >
                {data.member ? (
                  <div className="space-y-3 text-xs">
                    <div className="flex items-center justify-between py-1.5 border-b border-gray-200/60">
                      <span className="text-gray-500">Member Code</span>
                      <span className="font-mono font-bold text-[#1F2937]">{data.member.memberCode}</span>
                    </div>
                    <div className="flex items-center justify-between py-1.5 border-b border-gray-200/60">
                      <span className="text-gray-500">Position</span>
                      <GlassBadge tone="primary">{data.member.position.name}</GlassBadge>
                    </div>
                    <div className="flex items-center justify-between py-1.5 border-b border-gray-200/60">
                      <span className="text-gray-500">Global Rate</span>
                      <span className="font-bold text-[#1F2937]">
                        {data.member.position.globalCommissionRate.toFixed(2)}%
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1.5">
                      <span className="text-gray-500">Upline</span>
                      <span className="font-semibold text-[#1F2937]">
                        {data.member.upline
                          ? `${data.member.upline.fullName} (${data.member.upline.positionCode})`
                          : 'Top-Level Member'}
                      </span>
                    </div>
                  </div>
                ) : (
                  <GlassEmptyState
                    title="Not Enrolled in Hierarchy"
                    description="Your account is not yet assigned to a hierarchy position. Contact an administrator to enroll."
                    icon={<UserCheck className="w-6 h-6" />}
                  />
                )}
              </GlassCard>
            </div>

            {/* Direct Downline Table */}
            <GlassCard
              title="Direct Downline Network"
              subtitle="Members directly placed under your supervision."
            >
              {!data.member || data.member.downline.length === 0 ? (
                <GlassEmptyState
                  title="No Direct Downline Members Yet"
                  description="When members register using your referral code and are assigned under you, they will appear here."
                  icon={<Users className="w-6 h-6" />}
                />
              ) : (
                <GlassTable>
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-200 text-left text-xs text-gray-500 uppercase">
                        <th className="py-3 px-4">Member Code</th>
                        <th className="py-3 px-4">Name</th>
                        <th className="py-3 px-4">Position</th>
                        <th className="py-3 px-4">Phone</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Joined</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {data.member.downline.map((d) => (
                        <tr key={d.id} className="hover:bg-white/60">
                          <td className="py-3 px-4 font-mono text-xs font-bold">{d.memberCode}</td>
                          <td className="py-3 px-4">
                            <p className="font-semibold text-[#1F2937]">{d.fullName}</p>
                            <p className="text-xs text-gray-500">{d.email}</p>
                          </td>
                          <td className="py-3 px-4">
                            <GlassBadge tone="primary">{d.positionName}</GlassBadge>
                          </td>
                          <td className="py-3 px-4 text-xs font-mono text-gray-600">{d.phone}</td>
                          <td className="py-3 px-4">
                            <GlassBadge tone={d.status === 'ACTIVE' ? 'success' : 'warning'}>
                              {d.status}
                            </GlassBadge>
                          </td>
                          <td className="py-3 px-4 text-xs text-gray-500">
                            {new Date(d.joinedAt).toLocaleDateString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </GlassTable>
              )}
            </GlassCard>

            {/* Commission History Table */}
            <GlassCard
              title="Sales Commission Ledger"
              subtitle="Immutable audit trail of commissions earned from eligible product orders."
            >
              {data.commissionRecords.length === 0 ? (
                <GlassEmptyState
                  title="No Commission Records Yet"
                  description="Commissions are calculated automatically from eligible product sales attributed to your hierarchy."
                  icon={<Wallet className="w-6 h-6" />}
                />
              ) : (
                <GlassTable>
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-200 text-left text-xs text-gray-500 uppercase">
                        <th className="py-3 px-4">Order ID</th>
                        <th className="py-3 px-4">Level</th>
                        <th className="py-3 px-4">Base Amount</th>
                        <th className="py-3 px-4">Applied Rate</th>
                        <th className="py-3 px-4">Commission</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {data.commissionRecords.map((rec) => (
                        <tr key={rec.id} className="hover:bg-white/60">
                          <td className="py-3 px-4 font-mono text-xs">{rec.orderId.slice(0, 10)}</td>
                          <td className="py-3 px-4 text-xs font-medium">L{rec.levelDistance}</td>
                          <td className="py-3 px-4 text-xs">৳{rec.baseAmount.toFixed(2)}</td>
                          <td className="py-3 px-4 text-xs font-semibold">{rec.appliedRate.toFixed(2)}%</td>
                          <td className="py-3 px-4 font-bold text-emerald-700">
                            ৳{rec.commissionAmount.toFixed(2)}
                          </td>
                          <td className="py-3 px-4">
                            <GlassBadge
                              tone={
                                rec.status === 'PAID'
                                  ? 'success'
                                  : rec.status === 'REVERSED' || rec.status === 'CANCELLED'
                                  ? 'danger'
                                  : 'warning'
                              }
                            >
                              {rec.status}
                            </GlassBadge>
                          </td>
                          <td className="py-3 px-4 text-xs text-gray-500">
                            {new Date(rec.createdAt).toLocaleDateString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </GlassTable>
              )}
            </GlassCard>

            {/* Support Footer Card */}
            <GlassCard title="Need Assistance?" subtitle="Zibonbaba Official Customer Care">
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href={CUSTOMER_CARE.phoneTel}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FFC107] hover:bg-[#FFB800] text-[#1F2937] font-bold text-xs transition-colors"
                >
                  <Phone className="w-4 h-4" /> Call {CUSTOMER_CARE.phoneDisplay}
                </a>
                <a
                  href={CUSTOMER_CARE.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold text-xs transition-colors"
                >
                  <MessageCircle className="w-4 h-4" /> WhatsApp Support
                </a>
              </div>
            </GlassCard>
          </>
        )}
      </div>
    </div>
  );
}
