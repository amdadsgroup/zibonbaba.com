'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  User,
  Mail,
  Phone,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Tag,
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  Store
} from 'lucide-react';
import { useStore } from '@/store/useStore';
import { getDashboardForRole } from '@/utils/roleRoutes';

type AuthMode = 'login' | 'register';

function UnifiedCustomerAuthContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const login = useStore((s) => s.login);

  const modeParam = (searchParams.get('mode') || 'login').toLowerCase();
  const initialMode: AuthMode = modeParam === 'register' ? 'register' : 'login';
  const redirectParam = searchParams.get('redirect');
  const refParam = searchParams.get('ref') || searchParams.get('referralCode') || '';

  const safeRedirect =
    redirectParam && redirectParam.startsWith('/') && !redirectParam.startsWith('//')
      ? redirectParam
      : null;

  const [mode, setMode] = useState<AuthMode>(initialMode);

  // Sync mode whenever URL query changes
  useEffect(() => {
    const next: AuthMode =
      (searchParams.get('mode') || 'login').toLowerCase() === 'register'
        ? 'register'
        : 'login';
    setMode(next);
    setError('');
    setSuccessMsg('');
  }, [searchParams]);

  const switchMode = (nextMode: AuthMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setError('');
    setSuccessMsg('');
    const qs = new URLSearchParams(searchParams.toString());
    qs.set('mode', nextMode);
    router.replace(`/customer/auth?${qs.toString()}`, { scroll: false });
  };

  // Shared UI state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Login fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showLoginPass, setShowLoginPass] = useState(false);

  // Registration fields
  const [fullName, setFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [showRegPass, setShowRegPass] = useState(false);
  const [showRegConfirm, setShowRegConfirm] = useState(false);
  const [referralCode, setReferralCode] = useState(refParam.toUpperCase());
  const [referralStatus, setReferralStatus] = useState<{
    checked: boolean;
    valid: boolean;
    required: boolean;
    message?: string;
    referrerName?: string;
  }>({ checked: false, valid: false, required: false });
  const [termsAccepted, setTermsAccepted] = useState(false);

  // Fetch referral policy & validate ?ref= if supplied
  useEffect(() => {
    let active = true;
    const initPolicy = async () => {
      try {
        const qs = referralCode.trim()
          ? `?code=${encodeURIComponent(referralCode.trim())}`
          : '';
        const res = await fetch(`/api/referrals/validate${qs}`);
        const data = await res.json();
        if (!active || !res.ok) return;
        setReferralStatus({
          checked: Boolean(referralCode.trim()),
          valid: Boolean(data.valid),
          required: Boolean(data.required),
          message: data.message,
          referrerName: data.referrer?.displayName
        });
      } catch (_) {}
    };
    initPolicy();
    return () => {
      active = false;
    };
  }, []);

  const validateReferralCode = async (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!clean) {
      setReferralStatus((prev) => ({
        ...prev,
        checked: false,
        valid: false,
        message: undefined,
        referrerName: undefined
      }));
      return;
    }
    try {
      const res = await fetch(`/api/referrals/validate?code=${encodeURIComponent(clean)}`);
      const data = await res.json();
      setReferralStatus({
        checked: true,
        valid: Boolean(data.valid),
        required: Boolean(data.required),
        message: data.message,
        referrerName: data.referrer?.displayName
      });
    } catch (_) {}
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    const cleanEmail = loginEmail.trim().toLowerCase();
    if (!cleanEmail || !loginPassword) {
      setError('Please enter your email address and password.');
      return;
    }

    setError('');
    setSuccessMsg('');
    setLoading(true);

    try {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('zibonbaba_token');
        localStorage.removeItem('zibonbaba_user');
        localStorage.removeItem('zibonbaba_role');
        sessionStorage.clear();
      }

      const ok = await login(cleanEmail, loginPassword);
      if (!ok) {
        setError('Invalid email address or password. Please check your credentials and try again.');
        return;
      }

      setSuccessMsg('Signed in successfully! Redirecting...');

      let userRole = '';
      if (typeof window !== 'undefined') {
        const uStr = localStorage.getItem('zibonbaba_user');
        if (uStr) {
          try {
            userRole = JSON.parse(uStr).role || '';
          } catch (_) {}
        }
      }

      const normalized = (userRole || useStore.getState().role || 'CUSTOMER').trim().toUpperCase();
      if (normalized !== 'CUSTOMER') {
        router.push(getDashboardForRole(normalized));
        return;
      }

      router.push(safeRedirect || '/');
    } catch {
      setError('Unable to sign in right now. Please try again shortly.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError('');
    setSuccessMsg('');

    if (!fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!regEmail.trim() || !regEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (regPassword.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (regPassword !== regConfirm) {
      setError('Passwords do not match.');
      return;
    }
    if (referralStatus.required && !referralCode.trim()) {
      setError('A valid referral code is required to create an account.');
      return;
    }
    if (!termsAccepted) {
      setError('Please accept the Terms of Service and Privacy Policy to continue.');
      return;
    }

    setLoading(true);
    try {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('zibonbaba_token');
        localStorage.removeItem('zibonbaba_user');
        localStorage.removeItem('zibonbaba_role');
        sessionStorage.clear();
      }

      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: regEmail.trim().toLowerCase(),
          phone: regPhone.trim() || undefined,
          password: regPassword,
          role: 'CUSTOMER',
          referralCode: referralCode.trim() ? referralCode.trim().toUpperCase() : undefined
        })
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not create your account. Please verify your details.');
        return;
      }

      if (data.accessToken && data.user && typeof window !== 'undefined') {
        localStorage.setItem('zibonbaba_token', data.accessToken);
        localStorage.setItem('zibonbaba_user', JSON.stringify(data.user));
        localStorage.setItem('zibonbaba_role', data.user.role || 'CUSTOMER');
        useStore.setState({
          isLoggedIn: true,
          token: data.accessToken,
          role: data.user.role || 'CUSTOMER',
          username: data.user.fullName || data.user.email
        });
      }

      setSuccessMsg('Account created successfully! Redirecting...');
      setTimeout(() => {
        router.push(safeRedirect || '/account');
      }, 700);
    } catch {
      setError('Unable to create your account right now. Please try again shortly.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen zb-ambient-bg text-[#1F2937] flex flex-col justify-center py-10 px-4 sm:px-6">
      <div className="max-w-md w-full mx-auto">
        {/* Top Bar */}
        <div className="mb-5 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-600 hover:text-[#1F2937] transition-colors"
          >
            <ArrowLeft size={16} /> Back to Marketplace
          </Link>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-gray-500">
            <ShieldCheck size={14} className="text-[#22C55E]" /> Secure Account
          </span>
        </div>

        {/* Brand Identity Header */}
        <div className="text-center mb-6">
          <Link
            href="/"
            className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#FFC107] shadow-sm mb-3 hover:bg-[#FFB800] transition-colors"
          >
            <span className="text-2xl font-black text-[#1F2937]">Z</span>
          </Link>
          <h1 className="text-2xl font-bold text-[#1F2937] tracking-tight">
            {mode === 'login' ? 'Welcome Back' : 'Create Your Customer Account'}
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            {mode === 'login'
              ? 'Sign in to shop, track orders, manage your wallet & rewards'
              : 'One unified Zibonbaba account for shopping, orders & referrals'}
          </p>
        </div>

        {/* Unified Glass Auth Card */}
        <div className="glass-primary rounded-2xl overflow-hidden animate-slide-up">
          {/* Segmented Mode Switcher: LOGIN | CREATE ACCOUNT */}
          <div className="p-2 glass-subtle border-b border-gray-200/70 grid grid-cols-2 gap-1.5" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              className={`py-2.5 px-3 rounded-xl text-xs font-bold uppercase tracking-wide transition-all ${
                mode === 'login'
                  ? 'bg-[#FFC107] text-[#1F2937] shadow-sm'
                  : 'text-gray-600 hover:text-[#1F2937] hover:bg-white'
              }`}
            >
              Login
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => switchMode('register')}
              className={`py-2.5 px-3 rounded-xl text-xs font-bold uppercase tracking-wide transition-all ${
                mode === 'register'
                  ? 'bg-[#FFC107] text-[#1F2937] shadow-sm'
                  : 'text-gray-600 hover:text-[#1F2937] hover:bg-white'
              }`}
            >
              Create Account
            </button>
          </div>

          <div className="p-6 sm:p-8">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 bg-[#EF4444]/10 border border-[#EF4444]/30 text-[#EF4444] rounded-xl px-4 py-3 mb-5 text-sm"
              >
                <AlertCircle size={18} className="shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {successMsg && (
              <div className="flex items-center gap-2.5 bg-[#22C55E]/10 border border-[#22C55E]/30 text-[#1F2937] rounded-xl px-4 py-3 mb-5 text-sm font-medium">
                <CheckCircle2 size={18} className="text-[#22C55E] shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            {mode === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label htmlFor="auth-login-email" className="block text-sm font-semibold text-[#1F2937] mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      id="auth-login-email"
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      className="w-full bg-white border border-gray-300 text-[#1F2937] placeholder-gray-400 rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC107]/50 focus:border-[#FFC107]"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="auth-login-password" className="block text-sm font-semibold text-[#1F2937]">
                      Password
                    </label>
                    <Link
                      href="/forgot-password"
                      className="text-xs font-semibold text-amber-600 hover:text-amber-700"
                    >
                      Forgot password?
                    </Link>
                  </div>
                  <div className="relative">
                    <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      id="auth-login-password"
                      type={showLoginPass ? 'text' : 'password'}
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      className="w-full bg-white border border-gray-300 text-[#1F2937] placeholder-gray-400 rounded-xl pl-10 pr-11 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC107]/50 focus:border-[#FFC107]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPass((v) => !v)}
                      aria-label={showLoginPass ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
                    >
                      {showLoginPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-sm text-gray-600 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-gray-300 text-[#FFC107] focus:ring-[#FFC107]"
                  />
                  Remember me
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 bg-[#FFC107] hover:bg-[#FFB800] text-[#1F2937] font-bold py-3 px-4 rounded-xl text-sm shadow-sm transition-colors disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 size={16} className="animate-spin" /> Signing in...
                    </>
                  ) : (
                    <>
                      Sign In <ArrowRight size={16} />
                    </>
                  )}
                </button>

                <p className="text-center text-sm text-gray-600 pt-2">
                  New to Zibonbaba?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className="font-bold text-amber-600 hover:text-amber-700"
                  >
                    Create Account
                  </button>
                </p>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-4">
                <div>
                  <label htmlFor="auth-reg-name" className="block text-sm font-semibold text-[#1F2937] mb-1.5">
                    Full Name
                  </label>
                  <div className="relative">
                    <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      id="auth-reg-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Enter your full name"
                      className="w-full bg-white border border-gray-300 text-[#1F2937] placeholder-gray-400 rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC107]/50 focus:border-[#FFC107]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="auth-reg-email" className="block text-sm font-semibold text-[#1F2937] mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      id="auth-reg-email"
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      className="w-full bg-white border border-gray-300 text-[#1F2937] placeholder-gray-400 rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC107]/50 focus:border-[#FFC107]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="auth-reg-phone" className="block text-sm font-semibold text-[#1F2937] mb-1.5">
                    Phone Number <span className="text-gray-400 font-normal">(optional)</span>
                  </label>
                  <div className="relative">
                    <Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      id="auth-reg-phone"
                      type="tel"
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="+880 1XXX-XXXXXX"
                      className="w-full bg-white border border-gray-300 text-[#1F2937] placeholder-gray-400 rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC107]/50 focus:border-[#FFC107]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="auth-reg-pass" className="block text-sm font-semibold text-[#1F2937] mb-1.5">
                      Password
                    </label>
                    <div className="relative">
                      <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        id="auth-reg-pass"
                        type={showRegPass ? 'text' : 'password'}
                        required
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Min 6 chars"
                        autoComplete="new-password"
                        className="w-full bg-white border border-gray-300 text-[#1F2937] placeholder-gray-400 rounded-xl pl-10 pr-10 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC107]/50 focus:border-[#FFC107]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPass((v) => !v)}
                        aria-label={showRegPass ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
                      >
                        {showRegPass ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="auth-reg-confirm" className="block text-sm font-semibold text-[#1F2937] mb-1.5">
                      Confirm Password
                    </label>
                    <div className="relative">
                      <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        id="auth-reg-confirm"
                        type={showRegConfirm ? 'text' : 'password'}
                        required
                        value={regConfirm}
                        onChange={(e) => setRegConfirm(e.target.value)}
                        placeholder="Re-enter"
                        autoComplete="new-password"
                        className="w-full bg-white border border-gray-300 text-[#1F2937] placeholder-gray-400 rounded-xl pl-10 pr-10 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC107]/50 focus:border-[#FFC107]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegConfirm((v) => !v)}
                        aria-label={showRegConfirm ? 'Hide confirm password' : 'Show confirm password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
                      >
                        {showRegConfirm ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <label htmlFor="auth-reg-ref" className="block text-sm font-semibold text-[#1F2937] mb-1.5">
                    Referral Code{' '}
                    {!referralStatus.required && (
                      <span className="text-gray-400 font-normal">(optional)</span>
                    )}
                  </label>
                  <div className="relative">
                    <Tag size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      id="auth-reg-ref"
                      type="text"
                      required={referralStatus.required}
                      value={referralCode}
                      onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                      onBlur={() => validateReferralCode(referralCode)}
                      placeholder="e.g. ZB10001"
                      className="w-full bg-white border border-gray-300 text-[#1F2937] placeholder-gray-400 rounded-xl pl-10 pr-4 py-2.5 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-[#FFC107]/50 focus:border-[#FFC107]"
                    />
                  </div>
                  {referralStatus.checked && (
                    <p
                      className={`mt-1 text-xs font-medium ${
                        referralStatus.valid ? 'text-[#22C55E]' : 'text-[#EF4444]'
                      }`}
                    >
                      {referralStatus.valid
                        ? `Valid referral code (Referred by ${referralStatus.referrerName || 'Member'})`
                        : referralStatus.message || 'Invalid referral code.'}
                    </p>
                  )}
                </div>

                <label className="flex items-start gap-2.5 text-xs text-gray-600 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => setTermsAccepted(e.target.checked)}
                    className="mt-0.5 rounded border-gray-300 text-[#FFC107] focus:ring-[#FFC107]"
                  />
                  <span>
                    I agree to the{' '}
                    <Link href="/terms" className="font-semibold text-amber-600 hover:underline">
                      Terms of Service
                    </Link>{' '}
                    and{' '}
                    <Link href="/privacy-policy" className="font-semibold text-amber-600 hover:underline">
                      Privacy Policy
                    </Link>
                    .
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 bg-[#FFC107] hover:bg-[#FFB800] text-[#1F2937] font-bold py-3 px-4 rounded-xl text-sm shadow-sm transition-colors disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 size={16} className="animate-spin" /> Creating account...
                    </>
                  ) : (
                    <>
                      Create Account <ArrowRight size={16} />
                    </>
                  )}
                </button>

                <p className="text-center text-sm text-gray-600 pt-2">
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="font-bold text-amber-600 hover:text-amber-700"
                  >
                    Sign In
                  </button>
                </p>
              </form>
            )}

            {/* Partner Portal Links */}
            <div className="mt-6 pt-5 border-t border-gray-100 flex items-center justify-center gap-4 text-xs text-gray-500">
              <Link href="/seller/login" className="inline-flex items-center gap-1 hover:text-[#1F2937]">
                <Store size={13} /> Seller Portal
              </Link>
              <span>•</span>
              <Link href="/reseller/login" className="hover:text-[#1F2937]">
                Reseller Portal
              </Link>
              <span>•</span>
              <Link href="/delivery/login" className="hover:text-[#1F2937]">
                Delivery Portal
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CustomerAuthPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen zb-ambient-bg flex items-center justify-center text-sm text-gray-500">
          Loading authentication...
        </div>
      }
    >
      <UnifiedCustomerAuthContent />
    </Suspense>
  );
}
