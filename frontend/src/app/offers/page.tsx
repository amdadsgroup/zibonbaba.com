'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Sparkles, Tag, Ticket } from 'lucide-react';

interface ActiveCoupon {
  id: string;
  code: string;
  discount: number;
  expiry: string | null;
}

export default function OffersPage() {
  const [coupons, setCoupons] = useState<ActiveCoupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/offers')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.coupons)) setCoupons(data.coupons);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const copyCode = (code: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1500);
  };

  return (
    <div className="min-h-screen zb-ambient-bg text-[#1F2937] py-8 px-4 lg:px-8">
      <div className="max-w-[1440px] mx-auto space-y-6">
        <nav aria-label="Breadcrumb" className="text-xs text-gray-500 flex items-center gap-1.5">
          <Link href="/" className="hover:text-amber-600 font-medium">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="font-semibold text-[#1F2937]">Offers</span>
        </nav>

        <div className="border-b border-gray-200/70 pb-5">
          <h1 className="text-2xl sm:text-3xl font-black text-[#1F2937] tracking-tight flex items-center gap-2.5">
            <Sparkles className="w-7 h-7 text-[#FFB800]" />
            Active Offers &amp; Promotions
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            Verified, currently active marketplace coupons and promotional deals
          </p>
        </div>

        {loading ? (
          <div className="glass-secondary rounded-2xl p-12 text-center text-sm text-gray-500">
            Checking active offers...
          </div>
        ) : coupons.length === 0 ? (
          <div className="glass-primary rounded-2xl p-12 text-center space-y-3">
            <Tag className="w-10 h-10 text-amber-500 mx-auto" />
            <h2 className="text-lg font-bold text-[#1F2937]">No active offers available right now.</h2>
            <p className="text-xs sm:text-sm text-gray-500 max-w-md mx-auto">
              Check back soon for verified seasonal campaigns and official seller discounts.
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/categories"
                className="px-4 py-2.5 rounded-xl bg-[#FFC107] hover:bg-[#FFB800] text-[#1F2937] text-xs font-bold"
              >
                Explore Categories
              </Link>
              <Link
                href="/shops"
                className="px-4 py-2.5 rounded-xl bg-white/80 border border-gray-200 text-[#1F2937] text-xs font-bold"
              >
                Browse Verified Shops
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {coupons.map((c) => (
              <div key={c.id} className="glass-primary rounded-2xl p-5 flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="w-11 h-11 rounded-2xl bg-[#FFC107]/20 text-amber-800 flex items-center justify-center shrink-0">
                      <Ticket className="w-5 h-5" />
                    </span>
                    <div>
                      <p className="text-lg font-black text-[#1F2937]">{c.discount}% OFF</p>
                      <p className="text-xs text-gray-500">
                        {c.expiry ? `Valid until ${new Date(c.expiry).toLocaleDateString()}` : 'Active Offer'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 bg-white/80 border border-dashed border-amber-400 rounded-xl px-3.5 py-2">
                  <code className="font-mono font-bold text-sm text-[#1F2937]">{c.code}</code>
                  <button
                    type="button"
                    onClick={() => copyCode(c.code)}
                    className="px-3 py-1 rounded-lg bg-[#FFC107] hover:bg-[#FFB800] text-[#1F2937] text-xs font-bold"
                  >
                    {copiedCode === c.code ? 'Copied!' : 'Copy Code'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
