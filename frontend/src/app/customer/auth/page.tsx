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
  const language = useStore((s) => s.language);
  const setLanguage = useStore((s) => s.setLanguage);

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
        setError('Invalid email address or password. Please verify your credentials.');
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
      }, 600);
    } catch {
      setError('Unable to create your account right now. Please try again shortly.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] zb-ambient-bg text-[#1F2937] flex flex-col">
      {/* Compact Dedicated Auth Header (56px) */}
      <header className="h-14 glass-nav border-b px-4 sm:px-6 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2 group">
            <span className="w-8 h-8 rounded-xl bg-[#FFC107] group-hover:bg-[#FFB800] flex items-center justify-center font-black text-[#1F2937] text-base shadow-xs transition-colors">
              Z
            </span>
            <span className="font-extrabold text-base tracking-tight text-[#1F2937]">
              Zibon<span className="text-amber-600">baba</span>
            </span>
          </Link>
          <span className="hidden sm:inline-block h-4 w-px bg-gray-300/80" />
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-xs font-semibold text-gray-600 hover:text-[#1F2937] transition-colors"
          >
            <ArrowLeft size={14} />
            <span className="hidden xs:inline">Back to Marketplace</span>
          </Link>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="hidden sm:inline-flex items-center bg-white/70 border border-gray-200/80 rounded-lg p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-2 py-0.5 rounded-md transition-colors ${
                language === 'en' ? 'bg-[#FFC107] text-[#1F2937]' : 'text-gray-500 hover:text-[#1F2937]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLanguage('bn')}
              className={`px-2 py-0.5 rounded-md transition-colors ${
                language === 'bn' ? 'bg-[#FFC107] text-[#1F2937]' : 'text-gray-500 hover:text-[#1F2937]'
              }`}
            >
              বাংলা
            </button>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-gray-600 bg-white/70 border border-gray-200/80 px-2.5 py-1 rounded-full">
            <ShieldCheck size={13} className="text-[#22C55E]" />
            <span className="hidden sm:inline">Secure Account</span>
          </span>
        </div>
      </header>

      {/* Full-Screen Centered Content Area */}
      <div className="flex-1 flex items-center justify-center px-4 py-3 sm:py-4">
        <div className={`w-full transition-all duration-200 ${mode === 'register' ? 'max-w-lg' : 'max-w-md'}`}>
          {/* Unified Glass Auth Card */}
          <div className="glass-primary rounded-2xl overflow-hidden animate-slide-up">
            {/* Compact Heading + Segmented Switcher */}
            <div className="px-5 pt-4 pb-3 border-b border-gray-200/60">
              <div className="text-center mb-3">
                <h1 className="text-xl font-bold text-[#1F2937] tracking-tight leading-tight">
                  {mode === 'login' ? 'Welcome Back' : 'Create Your Customer Account'}
                </h1>
                <p className="text-xs text-gray-500 mt-0.5">
                  {mode === 'login'
                    ? 'Sign in to shop, track orders & manage your wallet'
                    : 'One unified account for shopping, orders & referrals'}
                </p>
              </div>

              <div
                className="p-1 glass-subtle rounded-xl grid grid-cols-2 gap-1"
                role="tablist"
                aria-label="Authentication Mode"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  onClick={() => switchMode('login')}
                  className={`py-2 px-3 rounded-lg text-xs font-bold uppercase tracking-wide transition-all ${
                    mode === 'login'
                      ? 'bg-[#FFC107] text-[#1F2937] shadow-xs'
                      : 'text-gray-600 hover:text-[#1F2937] hover:bg-white/70'
                  }`}
                >
                  Login
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'register'}
                  onClick={() => switchMode('register')}
                  className={`py-2 px-3 rounded-lg text-xs font-bold uppercase tracking-wide transition-all ${
                    mode === 'register'
                      ? 'bg-[#FFC107] text-[#1F2937] shadow-xs'
                      : 'text-gray-600 hover:text-[#1F2937] hover:bg-white/70'
                  }`}
                >
                  Create Account
                </button>
              </div>
            </div>

            <div className="px-5 py-4 sm:px-6 sm:py-5">
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 bg-[#EF4444]/10 border border-[#EF4444]/30 text-[#EF4444] rounded-xl px-3.5 py-2.5 mb-3.5 text-xs font-medium"
                >
                  <AlertCircle size={15} className="shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {successMsg && (
                <div className="flex items-center gap-2 bg-[#22C55E]/10 border border-[#22C55E]/30 text-[#1F2937] rounded-xl px-3.5 py-2.5 mb-3.5 text-xs font-semibold">
                  <CheckCircle2 size={15} className="text-[#22C55E] shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}

              {mode === 'login' ? (
                <form onSubmit={handleLogin} className="space-y-3">
                  <div>
                    <label htmlFor="auth-login-email" className="block text-xs font-semibold text-[#1F2937] mb-1">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        id="auth-login-email"
                        type="email"
                        required
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        placeholder="you@example.com"
                        autoComplete="email"
                        className="w-full glass-input text-[#1F2937] placeholder-gray-400 rounded-xl pl-9 pr-3.5 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label htmlFor="auth-login-password" className="block text-xs font-semibold text-[#1F2937]">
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
                      <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        id="auth-login-password"
                        type={showLoginPass ? 'text' : 'password'}
                        required
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="Enter your password"
                        autoComplete="current-password"
                        className="w-full glass-input text-[#1F2937] placeholder-gray-400 rounded-xl pl-9 pr-10 py-2 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPass((v) => !v)}
                        aria-label={showLoginPass ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
                      >
                        {showLoginPass ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <label className="inline-flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="rounded border-gray-300 text-[#FFC107] focus:ring-[#FFC107]"
                      />
                      Remember me
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full inline-flex items-center justify-center gap-2 bg-[#FFC107] hover:bg-[#FFB800] text-[#1F2937] font-bold py-2.5 px-4 rounded-xl text-sm shadow-sm transition-colors disabled:opacity-60"
                  >
                    {loading ? (
                      <>
                        <Loader2 size={15} className="animate-spin" /> Signing in...
                      </>
                    ) : (
                      <>
                        Sign In <ArrowRight size={15} />
                      </>
                    )}
                  </button>

                  <p className="text-center text-xs text-gray-600 pt-1">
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
                <form onSubmit={handleRegister} className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="auth-reg-name" className="block text-xs font-semibold text-[#1F2937] mb-1">
                        Full Name
                      </label>
                      <div className="relative">
                        <User size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                          id="auth-reg-name"
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Your full name"
                          className="w-full glass-input text-[#1F2937] placeholder-gray-400 rounded-xl pl-9 pr-3 py-2 text-sm"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="auth-reg-phone" className="block text-xs font-semibold text-[#1F2937] mb-1">
                        Phone <span className="text-gray-400 font-normal">(optional)</span>
                      </label>
                      <div className="relative">
                        <Phone size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                          id="auth-reg-phone"
                          type="tel"
                          value={regPhone}
                          onChange={(e) => setRegPhone(e.target.value)}
                          placeholder="+880 1XXX-XXXXXX"
                          className="w-full glass-input text-[#1F2937] placeholder-gray-400 rounded-xl pl-9 pr-3 py-2 text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="auth-reg-email" className="block text-xs font-semibold text-[#1F2937] mb-1">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        id="auth-reg-email"
                        type="email"
                        required
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="you@example.com"
                        autoComplete="email"
                        className="w-full glass-input text-[#1F2937] placeholder-gray-400 rounded-xl pl-9 pr-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="auth-reg-pass" className="block text-xs font-semibold text-[#1F2937] mb-1">
                        Password
                      </label>
                      <div className="relative">
                        <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                          id="auth-reg-pass"
                          type={showRegPass ? 'text' : 'password'}
                          required
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          placeholder="Min 6 chars"
                          autoComplete="new-password"
                          className="w-full glass-input text-[#1F2937] placeholder-gray-400 rounded-xl pl-9 pr-9 py-2 text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShowRegPass((v) => !v)}
                          aria-label={showRegPass ? 'Hide password' : 'Show password'}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
                        >
                          {showRegPass ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="auth-reg-confirm" className="block text-xs font-semibold text-[#1F2937] mb-1">
                        Confirm Password
                      </label>
                      <div className="relative">
                        <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                          id="auth-reg-confirm"
                          type={showRegConfirm ? 'text' : 'password'}
                          required
                          value={regConfirm}
                          onChange={(e) => setRegConfirm(e.target.value)}
                          placeholder="Re-enter"
                          autoComplete="new-password"
                          className="w-full glass-input text-[#1F2937] placeholder-gray-400 rounded-xl pl-9 pr-9 py-2 text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShowRegConfirm((v) => !v)}
                          aria-label={showRegConfirm ? 'Hide confirm password' : 'Show confirm password'}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
                        >
                          {showRegConfirm ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="auth-reg-ref" className="block text-xs font-semibold text-[#1F2937] mb-1">
                      Referral Code{' '}
                      {!referralStatus.required && (
                        <span className="text-gray-400 font-normal">(optional)</span>
                      )}
                    </label>
                    <div className="relative">
                      <Tag size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        id="auth-reg-ref"
                        type="text"
                        required={referralStatus.required}
                        value={referralCode}
                        onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                        onBlur={() => validateReferralCode(referralCode)}
                        placeholder="e.g. ZB10001"
                        className="w-full glass-input text-[#1F2937] placeholder-gray-400 rounded-xl pl-9 pr-3 py-2 text-sm font-mono uppercase"
                      />
                    </div>
                    {referralStatus.checked && (
                      <p
                        className={`mt-1 text-[11px] font-medium ${
                          referralStatus.valid ? 'text-[#22C55E]' : 'text-[#EF4444]'
                        }`}
                      >
                        {referralStatus.valid
                          ? `Valid referral code (${referralStatus.referrerName || 'Member'})`
                          : referralStatus.message || 'Invalid referral code.'}
                      </p>
                    )}
                  </div>

                  <label className="flex items-start gap-2 text-xs text-gray-600 cursor-pointer pt-0.5">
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
                    className="w-full inline-flex items-center justify-center gap-2 bg-[#FFC107] hover:bg-[#FFB800] text-[#1F2937] font-bold py-2.5 px-4 rounded-xl text-sm shadow-sm transition-colors disabled:opacity-60"
                  >
                    {loading ? (
                      <>
                        <Loader2 size={15} className="animate-spin" /> Creating account...
                      </>
                    ) : (
                      <>
                        Create Account <ArrowRight size={15} />
                      </>
                    )}
                  </button>

                  <p className="text-center text-xs text-gray-600 pt-0.5">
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

              {/* Compact Partner Portal Footer */}
              <div className="mt-3.5 pt-3 border-t border-gray-200/60 flex items-center justify-center gap-3 text-[11px] text-gray-500">
                <Link href="/seller/login" className="inline-flex items-center gap-1 hover:text-[#1F2937]">
                  <Store size={12} /> Seller
                </Link>
                <span>•</span>
                <Link href="/reseller/login" className="hover:text-[#1F2937]">
                  Reseller
                </Link>
                <span>•</span>
                <Link href="/delivery/login" className="hover:text-[#1F2937]">
                  Delivery
                </Link>
              </div>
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
        <div className="min-h-[100dvh] zb-ambient-bg flex items-center justify-center text-sm text-gray-500">
          Loading authentication...
        </div>
      }
    >
      <UnifiedCustomerAuthContent />
    </Suspense>
  );
}
