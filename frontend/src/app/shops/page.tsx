'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, ChevronRight, Search, Store } from 'lucide-react';

interface ShopItem {
  id: string;
  name: string;
  logo: string | null;
  description: string;
  verified: boolean;
  productCount: number;
}

export default function AllShopsPage() {
  const [shops, setShops] = useState<ShopItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/shops')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.shops)) setShops(data.shops);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return shops;
    return shops.filter(
      (s) => s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q)
    );
  }, [shops, search]);

  return (
    <div className="min-h-screen zb-ambient-bg text-[#1F2937] py-8 px-4 lg:px-8">
      <div className="max-w-[1440px] mx-auto space-y-6">
        <nav aria-label="Breadcrumb" className="text-xs text-gray-500 flex items-center gap-1.5">
          <Link href="/" className="hover:text-amber-600 font-medium">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="font-semibold text-[#1F2937]">All Shops</span>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-gray-200/70 pb-5">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-[#1F2937] tracking-tight flex items-center gap-2.5">
              <Store className="w-7 h-7 text-[#FFB800]" />
              Verified Marketplace Shops
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              Explore approved multi-vendor storefronts on Zibonbaba.com ({filtered.length} shops)
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search shops..."
              className="w-full glass-input rounded-xl pl-10 pr-4 py-2.5 text-sm"
            />
          </div>
        </div>

        {loading ? (
          <div className="glass-secondary rounded-2xl p-12 text-center text-sm text-gray-500">
            Loading verified shops...
          </div>
        ) : filtered.length === 0 ? (
          <div className="glass-primary rounded-2xl p-12 text-center space-y-2">
            <Store className="w-9 h-9 text-amber-500 mx-auto" />
            <p className="text-base font-bold text-[#1F2937]">No matching shops found</p>
            <p className="text-xs text-gray-500">Try clearing your search filter.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((shop) => (
              <div
                key={shop.id}
                className="glass-primary rounded-2xl p-5 flex flex-col justify-between gap-4 hover:-translate-y-0.5 hover:shadow-lg transition-all"
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-14 h-14 rounded-2xl bg-[#FFC107]/20 border border-[#FFC107]/40 text-amber-800 font-black text-xl flex items-center justify-center shrink-0 overflow-hidden">
                    {shop.logo ? (
                      <img src={shop.logo} alt={shop.name} className="w-full h-full object-cover" />
                    ) : (
                      shop.name.charAt(0).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <h2 className="text-base font-bold text-[#1F2937] truncate">{shop.name}</h2>
                      {shop.verified && (
                        <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0" aria-label="Verified Shop" />
                      )}
                    </div>
                    <p className="text-xs text-gray-500 line-clamp-2 mt-1">{shop.description}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-gray-200/60">
                  <span className="text-xs font-semibold text-gray-600">
                    {shop.productCount} {shop.productCount === 1 ? 'Product' : 'Products'}
                  </span>
                  <Link
                    href={`/store/${shop.id}`}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#FFC107] hover:bg-[#FFB800] text-[#1F2937] text-xs font-bold transition-colors"
                  >
                    Visit Shop <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
