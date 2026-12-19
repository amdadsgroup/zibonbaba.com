'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Award, ChevronRight, Search } from 'lucide-react';

interface BrandItem {
  id: string;
  slug: string;
  name: string;
  logo: string | null;
  description: string;
  productCount: number;
}

export default function AllBrandsPage() {
  const [brands, setBrands] = useState<BrandItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/brands')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.brands)) setBrands(data.brands);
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
    if (!q) return brands;
    return brands.filter(
      (b) => b.name.toLowerCase().includes(q) || b.description.toLowerCase().includes(q)
    );
  }, [brands, search]);

  return (
    <div className="min-h-screen zb-ambient-bg text-[#1F2937] py-8 px-4 lg:px-8">
      <div className="max-w-[1440px] mx-auto space-y-6">
        <nav aria-label="Breadcrumb" className="text-xs text-gray-500 flex items-center gap-1.5">
          <Link href="/" className="hover:text-amber-600 font-medium">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="font-semibold text-[#1F2937]">All Brands</span>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-gray-200/70 pb-5">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-[#1F2937] tracking-tight flex items-center gap-2.5">
              <Award className="w-7 h-7 text-[#FFB800]" />
              Official Brands &amp; Verified Stores
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              Discover verified brands and authorized storefronts ({filtered.length} brands)
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search brands..."
              className="w-full glass-input rounded-xl pl-10 pr-4 py-2.5 text-sm"
            />
          </div>
        </div>

        {loading ? (
          <div className="glass-secondary rounded-2xl p-12 text-center text-sm text-gray-500">
            Loading brands...
          </div>
        ) : filtered.length === 0 ? (
          <div className="glass-primary rounded-2xl p-12 text-center space-y-2">
            <Award className="w-9 h-9 text-amber-500 mx-auto" />
            <p className="text-base font-bold text-[#1F2937]">No matching brands found</p>
            <p className="text-xs text-gray-500">Try another keyword or explore all shops.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {filtered.map((brand) => (
              <Link
                key={brand.id}
                href={`/store/${brand.id}`}
                className="glass-primary rounded-2xl p-5 flex items-center gap-4 group hover:-translate-y-0.5 hover:shadow-lg transition-all"
              >
                <div className="w-12 h-12 rounded-2xl bg-[#FFC107]/20 border border-[#FFC107]/40 text-amber-800 font-black text-lg flex items-center justify-center shrink-0 overflow-hidden">
                  {brand.logo ? (
                    <img src={brand.logo} alt={brand.name} className="w-full h-full object-cover" />
                  ) : (
                    brand.name.charAt(0).toUpperCase()
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-sm font-bold text-[#1F2937] truncate group-hover:text-amber-600 transition-colors">
                    {brand.name}
                  </h2>
                  <p className="text-[11px] text-gray-500 line-clamp-1 mt-0.5">{brand.description}</p>
                  <p className="text-[11px] font-semibold text-amber-700 mt-1">
                    {brand.productCount} {brand.productCount === 1 ? 'Product' : 'Products'}
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-amber-600 shrink-0" />
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
