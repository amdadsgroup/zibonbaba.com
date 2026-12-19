'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, FolderTree, Search, Tag } from 'lucide-react';

interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  productCount: number;
}

export default function AllCategoriesPage() {
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/categories')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.categories)) {
          setCategories(data.categories);
        }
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
    if (!q) return categories;
    return categories.filter(
      (c) => c.name.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q)
    );
  }, [categories, search]);

  return (
    <div className="min-h-screen zb-ambient-bg text-[#1F2937] py-8 px-4 lg:px-8">
      <div className="max-w-[1440px] mx-auto space-y-6">
        <nav aria-label="Breadcrumb" className="text-xs text-gray-500 flex items-center gap-1.5">
          <Link href="/" className="hover:text-amber-600 font-medium">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="font-semibold text-[#1F2937]">All Categories</span>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-gray-200/70 pb-5">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-[#1F2937] tracking-tight flex items-center gap-2.5">
              <FolderTree className="w-7 h-7 text-[#FFB800]" />
              Explore All Categories
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              Browse all active marketplace departments from our database ({filtered.length} categories)
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search categories..."
              className="w-full glass-input rounded-xl pl-10 pr-4 py-2.5 text-sm"
            />
          </div>
        </div>

        {loading ? (
          <div className="glass-secondary rounded-2xl p-12 text-center text-sm text-gray-500">
            Loading categories...
          </div>
        ) : filtered.length === 0 ? (
          <div className="glass-primary rounded-2xl p-12 text-center space-y-2">
            <FolderTree className="w-9 h-9 text-amber-500 mx-auto" />
            <p className="text-base font-bold text-[#1F2937]">No matching categories found</p>
            <p className="text-xs text-gray-500">Try clearing your search keyword.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {filtered.map((cat) => (
              <Link
                key={cat.id}
                href={`/category/${cat.slug}`}
                className="glass-primary rounded-2xl p-5 flex items-center justify-between gap-4 group hover:-translate-y-0.5 hover:shadow-lg transition-all"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="w-11 h-11 rounded-2xl bg-[#FFC107]/20 border border-[#FFC107]/40 text-amber-800 flex items-center justify-center shrink-0">
                    <Tag className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-[#1F2937] truncate group-hover:text-amber-600 transition-colors">
                      {cat.name}
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {cat.productCount} {cat.productCount === 1 ? 'Product' : 'Products'}
                    </p>
                  </div>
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
