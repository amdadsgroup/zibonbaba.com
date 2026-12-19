'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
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
  ArrowRight,
  ArrowLeft,
  ShieldCheck
} from 'lucide-react';
import { useStore } from '@/store/useStore';

function UnifiedRegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectParam = searchParams.get('redirect');
  const refParam = searchParams.get('ref') || searchParams.get('referralCode') || '';

  const safeRedirect =
    redirectParam && redirectParam.startsWith('/') && !redirectParam.startsWith('//')
      ? redirectParam
      : null;

  const loginHref = safeRedirect
    ? `/login?redirect=${encodeURIComponent(safeRedirect)}`
    : '/login';

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [referralCode, setReferralCode] = useState(refParam.toUpperCase());
  const [referralStatus, setReferralStatus] = useState<{
    checked: boolean;
    valid: boolean;
    required: boolean;
    message?: string;
    referrerName?: string;
  }>({ checked: false, valid: false, required: false });
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  // Check referral policy & validate initial referral code if provided
  useEffect(() => {
    let active = true;
    const checkPolicy = async () => {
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
    checkPolicy();
    return () => {
      active = false;
    };
  }, []);

  const validateReferralCode = async (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!clean) {
      setReferralStatus((prev) => ({ ...prev, checked: false, valid: false, message: undefined, referrerName: undefined }));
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError('');

    if (!fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (referralStatus.required && !referralCode.trim()) {
      setError('A valid referral code is required to register.');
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
          email: email.trim().toLowerCase(),
          phone: phone.trim() || undefined,
          password,
          role: 'CUSTOMER',
          referralCode: referralCode.trim() ? referralCode.trim().toUpperCase() : undefined
        })
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Registration failed. Please check your details and try again.');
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

      setSuccess(true);
      setTimeout(() => {
        router.push(safeRedirect || '/account');
      }, 800);
    } catch {
      setError('Unable to create your account right now. Please try again shortly.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#1F2937] flex flex-col justify-center py-10 px-4 sm:px-6">
      <div className="max-w-md w-full mx-auto">
        <div className="mb-6 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-600 hover:text-[#1F2937] transition-colors"
          >
            <ArrowLeft size={16} /> Back to Marketplace
          </Link>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-gray-500">
            <ShieldCheck size={14} className="text-[#22C55E]" /> Free Account
          </span>
        </div>

        {/* Unified Brand Header */}
        <div className="text-center mb-6">
          <Link
            href="/"
            className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#FFC107] shadow-sm mb-3 hover:bg-[#FFB800] transition-colors"
          >
            <span className="text-2xl font-black text-[#1F2937]">Z</span>
          </Link>
          <h1 className="text-2xl font-bold text-[#1F2937] tracking-tight">
            Create your Zibonbaba account
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Shop across verified vendors, track orders &amp; earn rewards
          </p>
        </div>

        {/* Main Card */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 sm:p-8">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 bg-[#EF4444]/10 border border-[#EF4444]/30 text-[#EF4444] rounded-xl px-4 py-3 mb-5 text-sm"
            >
              <AlertCircle size={18} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="flex items-center gap-2.5 bg-[#22C55E]/10 border border-[#22C55E]/30 text-[#1F2937] rounded-xl px-4 py-3 mb-5 text-sm font-medium">
              <CheckCircle2 size={18} className="text-[#22C55E] shrink-0" />
              <span>Account created! Redirecting to your account...</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="reg-fullname" className="block text-sm font-semibold text-[#1F2937] mb-1.5">
                Full Name
              </label>
              <div className="relative">
                <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  id="reg-fullname"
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
              <label htmlFor="reg-email" className="block text-sm font-semibold text-[#1F2937] mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  className="w-full bg-white border border-gray-300 text-[#1F2937] placeholder-gray-400 rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC107]/50 focus:border-[#FFC107]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-phone" className="block text-sm font-semibold text-[#1F2937] mb-1.5">
                Phone Number <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <div className="relative">
                <Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  id="reg-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+880 1XXX-XXXXXX"
                  className="w-full bg-white border border-gray-300 text-[#1F2937] placeholder-gray-400 rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC107]/50 focus:border-[#FFC107]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="reg-password" className="block text-sm font-semibold text-[#1F2937] mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 6 chars"
                    autoComplete="new-password"
                    className="w-full bg-white border border-gray-300 text-[#1F2937] placeholder-gray-400 rounded-xl pl-10 pr-10 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC107]/50 focus:border-[#FFC107]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="reg-confirm" className="block text-sm font-semibold text-[#1F2937] mb-1.5">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    id="reg-confirm"
                    type={showConfirm ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter"
                    autoComplete="new-password"
                    className="w-full bg-white border border-gray-300 text-[#1F2937] placeholder-gray-400 rounded-xl pl-10 pr-10 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC107]/50 focus:border-[#FFC107]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((p) => !p)}
                    aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
                  >
                    {showConfirm ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="reg-referral" className="block text-sm font-semibold text-[#1F2937] mb-1.5">
                Referral Code{' '}
                {!referralStatus.required && (
                  <span className="text-gray-400 font-normal">(optional)</span>
                )}
              </label>
              <div className="relative">
                <Tag size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  id="reg-referral"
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
              disabled={loading || success}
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
          </form>

          <div className="mt-6 pt-5 border-t border-gray-100 text-center">
            <p className="text-sm text-gray-600">
              Already have an account?{' '}
              <Link href={loginHref} className="font-bold text-amber-600 hover:text-amber-700">
                Sign In
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center text-sm text-gray-500">
          Loading registration...
        </div>
      }
    >
      <UnifiedRegisterForm />
    </Suspense>
  );
}
