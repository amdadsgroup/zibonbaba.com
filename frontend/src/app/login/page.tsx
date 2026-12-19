'use client';

import React, { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  Store
} from 'lucide-react';
import { useStore } from '@/store/useStore';
import { getDashboardForRole } from '@/utils/roleRoutes';

function UnifiedLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectParam = searchParams.get('redirect');
  const login = useStore((s) => s.login);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const safeRedirect =
    redirectParam && redirectParam.startsWith('/') && !redirectParam.startsWith('//')
      ? redirectParam
      : null;

  const registerHref = safeRedirect
    ? `/register?redirect=${encodeURIComponent(safeRedirect)}`
    : '/register';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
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

      const ok = await login(cleanEmail, password);
      if (!ok) {
        setError('Invalid email address or password. Please verify your credentials and try again.');
        return;
      }

      setSuccessMsg('Signed in successfully. Redirecting...');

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
            <ShieldCheck size={14} className="text-[#22C55E]" /> Secure Login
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
            Sign in to Zibonbaba
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            One unified account for shopping, orders, wallet &amp; referrals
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

          {successMsg && (
            <div className="flex items-center gap-2.5 bg-[#22C55E]/10 border border-[#22C55E]/30 text-[#1F2937] rounded-xl px-4 py-3 mb-5 text-sm font-medium">
              <CheckCircle2 size={18} className="text-[#22C55E] shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="unified-login-email" className="block text-sm font-semibold text-[#1F2937] mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  id="unified-login-email"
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
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="unified-login-password" className="block text-sm font-semibold text-[#1F2937]">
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
                  id="unified-login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  className="w-full bg-white border border-gray-300 text-[#1F2937] placeholder-gray-400 rounded-xl pl-10 pr-11 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC107]/50 focus:border-[#FFC107]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="inline-flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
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
          </form>

          <div className="mt-6 pt-5 border-t border-gray-100 text-center space-y-3">
            <p className="text-sm text-gray-600">
              New to Zibonbaba?{' '}
              <Link href={registerHref} className="font-bold text-amber-600 hover:text-amber-700">
                Create an Account
              </Link>
            </p>
            <div className="flex items-center justify-center gap-4 text-xs text-gray-500">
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

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center text-sm text-gray-500">
          Loading sign in...
        </div>
      }
    >
      <UnifiedLoginForm />
    </Suspense>
  );
}
