'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ChevronRight, Package, Search, SlidersHorizontal, Store, AlertCircle } from 'lucide-react';
import { useStore, Product } from '@/store/useStore';
import GlassProductCard from '@/components/marketplace/glass-product-card';

export default function CategoryDetailPage() {
  const params = useParams();
  const slug = String(params?.slug || '');
  const { wishlist, toggleWishlist, addToCart } = useStore();

  const [category, setCategory] = useState<{ id: string; name: string; slug: string; productCount: number } | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [notFound, setNotFound] = useState(false);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'price-asc' | 'price-desc'>('newest');

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    setNotFound(false);

    fetch(`/api/categories/${encodeURIComponent(slug)}`)
      .then(async (res) => {
        if (res.status === 404) {
          if (active) setNotFound(true);
          return null;
        }
        return res.ok ? res.json() : null;
      })
      .then((data) => {
        if (!active || !data) return;
        setCategory(data.category || null);
        setProducts(Array.isArray(data.products) ? data.products : []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.vendor.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
    );
    if (sortBy === 'price-asc') return [...list].sort((a, b) => a.price - b.price);
    if (sortBy === 'price-desc') return [...list].sort((a, b) => b.price - a.price);
    return list;
  }, [products, search, sortBy]);

  if (notFound) {
    return (
      <div className="min-h-screen zb-ambient-bg text-[#1F2937] py-16 px-4">
        <div className="max-w-lg mx-auto glass-primary rounded-2xl p-10 text-center space-y-4">
          <AlertCircle className="w-10 h-10 text-amber-500 mx-auto" />
          <h1 className="text-xl font-bold text-[#1F2937]">Category Not Found</h1>
          <p className="text-sm text-gray-500">
            The requested category does not exist or is no longer active.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <Link
              href="/categories"
              className="px-4 py-2.5 rounded-xl bg-[#FFC107] hover:bg-[#FFB800] text-[#1F2937] text-xs font-bold"
            >
              Browse All Categories
            </Link>
            <Link
              href="/"
              className="px-4 py-2.5 rounded-xl bg-white/80 border border-gray-200 text-[#1F2937] text-xs font-bold"
            >
              Homepage
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen zb-ambient-bg text-[#1F2937] py-8 px-4 lg:px-8">
      <div className="max-w-[1440px] mx-auto space-y-6">
        <nav aria-label="Breadcrumb" className="text-xs text-gray-500 flex items-center gap-1.5">
          <Link href="/" className="hover:text-amber-600 font-medium">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link href="/categories" className="hover:text-amber-600 font-medium">Categories</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="font-semibold text-[#1F2937]">{category?.name || slug}</span>
        </nav>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-gray-200/70 pb-5">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-[#1F2937] tracking-tight">
              {category?.name || 'Category'}
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              {filtered.length} {filtered.length === 1 ? 'product' : 'products'} currently published in this category
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search in category..."
                className="glass-input rounded-xl pl-9 pr-3 py-2 text-xs w-56"
              />
            </div>
            <div className="inline-flex items-center gap-1.5">
              <SlidersHorizontal className="w-4 h-4 text-amber-600" />
              <select
                aria-label="Sort category products"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="glass-input rounded-xl px-3 py-2 text-xs font-semibold"
              >
                <option value="newest">Newest</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
              </select>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="glass-secondary rounded-2xl p-12 text-center text-sm text-gray-500">
            Loading category products...
          </div>
        ) : filtered.length === 0 ? (
          <div className="glass-primary rounded-2xl p-12 text-center space-y-3">
            <Package className="w-10 h-10 text-amber-500 mx-auto" />
            <h2 className="text-lg font-bold text-[#1F2937]">
              {products.length === 0
                ? `No products available in ${category?.name || 'this category'} yet`
                : 'No products matched your search'}
            </h2>
            <p className="text-xs sm:text-sm text-gray-500 max-w-md mx-auto">
              New genuine listings will appear here automatically as verified Zibonbaba sellers publish products.
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/categories"
                className="px-4 py-2.5 rounded-xl bg-[#FFC107] hover:bg-[#FFB800] text-[#1F2937] text-xs font-bold"
              >
                Explore Other Categories
              </Link>
              <Link
                href="/seller/register"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/80 border border-gray-200 text-[#1F2937] text-xs font-bold"
              >
                <Store className="w-4 h-4" /> Sell in This Category
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {filtered.map((p) => (
              <GlassProductCard
                key={p.id}
                product={p}
                isWishlisted={wishlist.includes(p.id)}
                onToggleWishlist={toggleWishlist}
                onAddToCart={addToCart}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
