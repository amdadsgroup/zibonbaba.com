'use client';

import { useState } from 'react';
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
  ArrowRight,
  ArrowLeft,
  Store,
  Briefcase,
  TrendingUp,
  ShieldCheck,
  ChevronDown,
  PackageCheck,
  Wallet
} from 'lucide-react';
import { useStore } from '@/store/useStore';
import { CUSTOMER_CARE } from '@/lib/constants/customerCare';

const BUSINESS_CATEGORIES = [
  'Electronics & Gadgets',
  'Fashion & Apparel',
  'Health & Beauty',
  'Home & Kitchen',
  'Groceries & Food',
  'Books & Stationery',
  'Toys & Kids',
  'Sports & Fitness',
  'Automotive & Motor Accessories',
  'Jewelry & Luxury Watches',
  'General Retail'
];

interface FieldProps {
  id: string;
  label: string;
  type?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  icon: React.ReactNode;
  required?: boolean;
  autoComplete?: string;
}

function Field({
  id,
  label,
  type = 'text',
  value,
  onChange,
  placeholder,
  icon,
  required = true,
  autoComplete
}: FieldProps) {
  const [show, setShow] = useState(false);
  const isPassword = type === 'password';
  return (
    <div>
      <label htmlFor={id} className="block text-[11px] font-bold text-[#1F2937] mb-1">
        {label}
        {!required && <span className="text-gray-400 font-medium ml-1">(optional)</span>}
      </label>
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none">
          {icon}
        </span>
        <input
          id={id}
          type={isPassword ? (show ? 'text' : 'password') : type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          required={required}
          autoComplete={autoComplete}
          className="w-full glass-input rounded-xl pl-9 pr-9 py-2 text-xs sm:text-[13px] text-[#1F2937] placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#FFC107]/60 focus:border-[#FFB800] transition-all"
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShow(!show)}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#1F2937] transition-colors p-1"
            tabIndex={-1}
            aria-label={show ? 'Hide password' : 'Show password'}
          >
            {show ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        )}
      </div>
    </div>
  );
}

export default function SellerRegisterPage() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [storeName, setStoreName] = useState('');
  const [businessCategory, setBusinessCategory] = useState('Electronics & Gadgets');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid business email address.');
      return;
    }
    if (!storeName.trim()) {
      setError('Please enter your Store / Business name.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (!termsAccepted) {
      setError('Please accept the Seller Agreement and Terms to continue.');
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

      const body = {
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim() || undefined,
        password,
        role: 'VENDOR_ADMIN',
        storeName: storeName.trim(),
        businessType: businessCategory
      };

      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || data.message || 'Registration failed. Please try again.');
        return;
      }

      if (data.accessToken && typeof window !== 'undefined') {
        localStorage.setItem('zibonbaba_token', data.accessToken);
        localStorage.setItem('zibonbaba_user', JSON.stringify(data.user));
        localStorage.setItem('zibonbaba_role', data.user.role || 'VENDOR_ADMIN');
        document.cookie = `zibonbaba_token=${data.accessToken}; path=/; max-age=604800; SameSite=Lax`;
        document.cookie = `zibonbaba_role=${data.user.role || 'VENDOR_ADMIN'}; path=/; max-age=604800; SameSite=Lax`;
        document.cookie = `zibonbaba_user=${encodeURIComponent(JSON.stringify(data.user))}; path=/; max-age=604800; SameSite=Lax`;

        useStore.setState({
          isLoggedIn: true,
          token: data.accessToken,
          role: 'vendor',
          username: data.user?.fullName || data.user?.email || 'Seller',
          userEmail: data.user?.email || '',
          cart: [],
          orders: []
        });
      }

      setSuccess(true);
    } catch {
      setError('Could not connect to the server. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center zb-ambient-bg text-[#1F2937] relative overflow-hidden px-4 py-6">
        <div className="relative z-10 w-full max-w-md text-center glass-primary border border-gray-200/80 rounded-3xl p-7 sm:p-8 shadow-xl">
          <div className="w-16 h-16 bg-[#FFC107]/20 border border-[#FFC107]/40 rounded-2xl flex items-center justify-center mx-auto mb-4 text-amber-700">
            <Store size={32} />
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-[#1F2937] mb-2">
            Store Registered Successfully!
          </h2>
          <p className="text-gray-500 text-xs sm:text-sm mb-5 leading-relaxed">
            Your store application for <span className="text-[#1F2937] font-bold">&quot;{storeName}&quot;</span> has been created. Access your Seller Center to manage products, inventory, orders, and payouts.
          </p>

          <div className="flex flex-col gap-2.5">
            <Link
              href="/seller"
              className="w-full inline-flex items-center justify-center gap-2 bg-[#FFC107] hover:bg-[#FFB800] text-[#1F2937] font-black px-6 py-3 rounded-xl transition-all shadow-sm text-sm"
            >
              Open Seller Dashboard <ArrowRight size={16} />
            </Link>
            <Link
              href="/seller/login"
              className="w-full inline-flex items-center justify-center gap-2 glass-secondary hover:bg-white border border-gray-200/80 text-gray-700 font-bold px-6 py-2.5 rounded-xl transition-all text-sm"
            >
              Sign In to Seller Center
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] lg:h-[100dvh] flex flex-col zb-ambient-bg text-[#1F2937] relative overflow-x-hidden">
      {/* Compact Top Bar */}
      <header className="w-full glass-nav border-b border-gray-200/70 px-4 sm:px-6 py-2.5 flex items-center justify-between shrink-0 z-20">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-600 hover:text-[#1F2937] transition-colors"
          >
            <ArrowLeft size={15} />
            <span className="hidden sm:inline">Back to Marketplace</span>
          </Link>
          <span className="text-gray-300 hidden sm:inline">|</span>
          <Link href="/" className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-[#FFC107] flex items-center justify-center font-black text-[#1F2937] text-sm shadow-xs">
              Z
            </div>
            <span className="font-black text-sm tracking-tight text-[#1F2937]">
              Zibon<span className="text-amber-600">baba</span>{' '}
              <span className="text-[11px] font-bold text-gray-500">Seller Center</span>
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <a
            href={CUSTOMER_CARE.phoneTel}
            className="hidden md:inline-flex items-center gap-1 text-gray-500 hover:text-[#1F2937] font-semibold"
          >
            <Phone size={13} className="text-amber-600" />
            {CUSTOMER_CARE.phoneDisplay}
          </a>
          <Link
            href="/seller/login"
            className="px-3 py-1.5 rounded-lg bg-white/80 hover:bg-white border border-gray-200/80 font-bold text-[#1F2937] transition-colors"
          >
            Seller Sign In
          </Link>
        </div>
      </header>

      {/* Main Centered Content — Zero Vertical Scroll on Desktop/Laptop */}
      <main className="flex-1 flex items-center justify-center px-4 py-4 sm:px-6 lg:py-3">
        <div className="w-full max-w-5xl glass-primary border border-gray-200/80 rounded-3xl shadow-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Left Panel: Concise Merchant Partner Program Value Prop (Desktop) */}
          <div className="hidden lg:flex lg:col-span-4 flex-col justify-between p-6 bg-gradient-to-br from-amber-50/90 via-white/70 to-amber-100/50 border-r border-gray-200/70">
            <div className="space-y-4">
              <div className="w-11 h-11 rounded-2xl bg-[#FFC107] flex items-center justify-center text-[#1F2937] shadow-sm">
                <Store size={22} />
              </div>

              <div>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFC107]/20 border border-[#FFC107]/40 text-[10px] font-extrabold text-amber-900 uppercase tracking-wider mb-2">
                  <TrendingUp size={11} /> Merchant Partner Program
                </span>
                <h2 className="text-xl font-black text-[#1F2937] leading-snug">
                  Grow Your Business on Zibonbaba
                </h2>
                <p className="text-xs text-gray-600 mt-1.5 leading-relaxed">
                  Launch your verified multi-vendor storefront and manage inventory, orders, and settlements from one unified Seller Center.
                </p>
              </div>

              <div className="space-y-2.5 pt-2">
                <div className="flex items-start gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-white border border-amber-200/80 flex items-center justify-center text-amber-600 shrink-0">
                    <PackageCheck size={14} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#1F2937]">Smart Inventory & Orders</p>
                    <p className="text-[11px] text-gray-500">Real-time SKU stock tracking and order fulfillment queue.</p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-white border border-amber-200/80 flex items-center justify-center text-amber-600 shrink-0">
                    <Wallet size={14} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#1F2937]">Transparent Earnings</p>
                    <p className="text-[11px] text-gray-500">Clear vendor commission breakdown and payout tracking.</p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-white border border-amber-200/80 flex items-center justify-center text-amber-600 shrink-0">
                    <ShieldCheck size={14} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#1F2937]">Dedicated Storefront</p>
                    <p className="text-[11px] text-gray-500">Your own verified Zibonbaba store URL and analytics.</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-amber-200/60 text-[11px] text-gray-500">
              Need onboarding help? Call{' '}
              <a href={CUSTOMER_CARE.phoneTel} className="font-bold text-amber-800 hover:underline">
                {CUSTOMER_CARE.phoneDisplay}
              </a>
            </div>
          </div>

          {/* Right Panel: Compact 2-Column Registration Form */}
          <div className="lg:col-span-8 p-5 sm:p-6 flex flex-col justify-center">
            <div className="mb-3.5">
              <div className="flex items-center gap-2 lg:hidden mb-1">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFC107]/20 border border-[#FFC107]/40 text-[10px] font-extrabold text-amber-900">
                  <TrendingUp size={11} /> Merchant Partner Program
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-[#1F2937] tracking-tight leading-tight">
                Create Seller Store
              </h1>
              <p className="text-xs text-gray-500 mt-0.5">
                Complete your business details to launch your Zibonbaba Seller Center account.
              </p>
            </div>

            {error && (
              <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 rounded-xl px-3 py-2 text-xs font-semibold mb-3">
                <AlertCircle size={15} className="shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              {/* Row 1: Owner Name + Store Name */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field
                  id="seller-fullname"
                  label="Owner / Representative Full Name"
                  value={fullName}
                  onChange={setFullName}
                  placeholder="e.g. Rahim Uddin"
                  icon={<User size={15} />}
                  autoComplete="name"
                />
                <Field
                  id="seller-storename"
                  label="Store / Business Name"
                  value={storeName}
                  onChange={setStoreName}
                  placeholder="e.g. Dhaka Electronics Mart"
                  icon={<Store size={15} />}
                  autoComplete="organization"
                />
              </div>

              {/* Row 2: Business Category + Contact Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="seller-category" className="block text-[11px] font-bold text-[#1F2937] mb-1">
                    Business Category
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none">
                      <Briefcase size={15} />
                    </span>
                    <select
                      id="seller-category"
                      value={businessCategory}
                      onChange={(e) => setBusinessCategory(e.target.value)}
                      className="w-full glass-input rounded-xl pl-9 pr-8 py-2 text-xs sm:text-[13px] text-[#1F2937] focus:outline-none focus:ring-2 focus:ring-[#FFC107]/60 focus:border-[#FFB800] transition-all appearance-none cursor-pointer"
                    >
                      {BUSINESS_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      size={15}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
                    />
                  </div>
                </div>

                <Field
                  id="seller-phone"
                  label="Contact Phone Number"
                  type="tel"
                  value={phone}
                  onChange={setPhone}
                  placeholder="+880 1XXX-XXXXXX"
                  icon={<Phone size={15} />}
                  required={false}
                  autoComplete="tel"
                />
              </div>

              {/* Row 3: Business Email (Full Width) */}
              <Field
                id="seller-email"
                label="Business Email Address"
                type="email"
                value={email}
                onChange={setEmail}
                placeholder="vendor@example.com"
                icon={<Mail size={15} />}
                autoComplete="email"
              />

              {/* Row 4: Password + Confirm Password */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field
                  id="seller-password"
                  label="Password"
                  type="password"
                  value={password}
                  onChange={setPassword}
                  placeholder="Min. 6 characters"
                  icon={<Lock size={15} />}
                  autoComplete="new-password"
                />
                <Field
                  id="seller-confirm-password"
                  label="Confirm Password"
                  type="password"
                  value={confirmPassword}
                  onChange={setConfirmPassword}
                  placeholder="Re-enter password"
                  icon={<Lock size={15} />}
                  autoComplete="new-password"
                />
              </div>

              {/* Row 5: Terms Checkbox */}
              <div className="pt-0.5">
                <label htmlFor="seller-terms-checkbox" className="flex items-center gap-2 cursor-pointer select-none">
                  <div className="relative shrink-0">
                    <input
                      id="seller-terms-checkbox"
                      type="checkbox"
                      checked={termsAccepted}
                      onChange={(e) => setTermsAccepted(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-4 h-4 border border-gray-300 rounded bg-white peer-checked:bg-[#FFC107] peer-checked:border-[#FFB800] transition-all flex items-center justify-center">
                      {termsAccepted && <CheckCircle2 size={11} className="text-[#1F2937]" />}
                    </div>
                  </div>
                  <span className="text-[11px] sm:text-xs text-gray-600">
                    I agree to the{' '}
                    <span className="text-amber-700 font-bold hover:underline">Seller Terms of Service</span> and{' '}
                    <span className="text-amber-700 font-bold hover:underline">Merchant Agreement</span>
                  </span>
                </label>
              </div>

              {/* Row 6: Submit CTA + Sign In Link */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <button
                  id="seller-register-submit-btn"
                  type="submit"
                  disabled={loading}
                  className="w-full sm:w-auto sm:flex-1 bg-[#FFC107] hover:bg-[#FFB800] text-[#1F2937] font-black py-2.5 px-6 rounded-xl transition-all shadow-sm disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>Registering Store...</span>
                    </>
                  ) : (
                    <>
                      <span>Create Seller Store</span>
                      <ArrowRight size={15} />
                    </>
                  )}
                </button>

                <p className="text-center sm:text-right text-xs text-gray-500 shrink-0">
                  Already registered?{' '}
                  <Link href="/seller/login" className="text-amber-700 hover:text-amber-900 font-bold underline">
                    Sign In
                  </Link>
                </p>
              </div>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
