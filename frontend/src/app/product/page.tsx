'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Package, Search, SlidersHorizontal, Store } from 'lucide-react';
import { useStore } from '@/store/useStore';
import GlassProductCard from '@/components/marketplace/glass-product-card';

export default function ProductListingPage() {
  const {
    products,
    categories,
    selectedCategory,
    setSelectedCategory,
    addToCart,
    wishlist,
    toggleWishlist,
    fetchHomepage
  } = useStore();

  const [search, setSearch] = useState('');
  const [maxPrice, setMaxPrice] = useState(500000);
  const [sortBy, setSortBy] = useState<'newest' | 'price-asc' | 'price-desc'>('newest');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.resolve(fetchHomepage()).finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [fetchHomepage]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.vendor.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      const matchCategory = selectedCategory === 'All' || p.category === selectedCategory;
      const matchPrice = Number(p.price) <= maxPrice;
      return matchSearch && matchCategory && matchPrice;
    });

    if (sortBy === 'price-asc') return [...list].sort((a, b) => a.price - b.price);
    if (sortBy === 'price-desc') return [...list].sort((a, b) => b.price - a.price);
    return list;
  }, [products, search, selectedCategory, maxPrice, sortBy]);

  return (
    <div className="min-h-screen zb-ambient-bg text-[#1F2937] py-8 px-4 lg:px-8">
      <div className="max-w-[1440px] mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-gray-200/70 pb-5">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-[#1F2937] tracking-tight">
              Marketplace Catalog
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              Genuine published listings from verified Zibonbaba sellers ({filtered.length}{' '}
              {filtered.length === 1 ? 'product' : 'products'})
            </p>
          </div>

          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-amber-600" />
            <select
              aria-label="Sort products"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="glass-input rounded-xl px-3 py-2 text-xs font-semibold text-[#1F2937]"
            >
              <option value="newest">Newest First</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Sidebar Filters */}
          <aside className="glass-primary rounded-2xl p-5 h-fit space-y-5">
            <div>
              <h2 className="text-xs font-bold text-[#1F2937] uppercase tracking-wider mb-2">
                Search Products
              </h2>
              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Product name, SKU, seller..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full glass-input rounded-xl pl-9 pr-3 py-2 text-xs"
                />
              </div>
            </div>

            <div>
              <h2 className="text-xs font-bold text-[#1F2937] uppercase tracking-wider mb-2">
                Categories
              </h2>
              <div className="flex flex-col gap-1">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`text-left text-xs py-2 px-3 rounded-xl transition-colors font-semibold ${
                      selectedCategory === cat
                        ? 'bg-[#FFC107] text-[#1F2937] font-bold shadow-xs'
                        : 'hover:bg-white/70 text-gray-700'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h2 className="text-xs font-bold text-[#1F2937] uppercase tracking-wider mb-2">
                Max Price (৳{maxPrice.toLocaleString()})
              </h2>
              <input
                type="range"
                min="500"
                max="500000"
                step="500"
                value={maxPrice}
                onChange={(e) => setMaxPrice(parseInt(e.target.value, 10))}
                className="w-full accent-[#FFC107]"
              />
              <div className="flex justify-between text-[10px] text-gray-500 mt-1 font-semibold">
                <span>৳500</span>
                <span>৳500,000</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSelectedCategory('All');
                setMaxPrice(500000);
              }}
              className="w-full border border-gray-300 hover:bg-white text-[#1F2937] text-xs font-bold py-2.5 rounded-xl transition-colors"
            >
              Clear Filters
            </button>
          </aside>

          {/* Product Grid */}
          <div className="lg:col-span-3">
            {loading ? (
              <div className="glass-secondary rounded-2xl p-12 text-center text-sm text-gray-500">
                Loading marketplace catalog...
              </div>
            ) : products.length === 0 ? (
              <div className="glass-primary rounded-2xl p-12 text-center space-y-3">
                <Package className="w-10 h-10 text-amber-500 mx-auto" />
                <h2 className="text-lg font-bold text-[#1F2937]">No products available yet</h2>
                <p className="text-xs sm:text-sm text-gray-500 max-w-md mx-auto">
                  New products will appear here as soon as verified Zibonbaba sellers publish their listings.
                </p>
                <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                  <Link
                    href="/seller/register"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FFC107] hover:bg-[#FFB800] text-[#1F2937] text-xs font-bold shadow-xs"
                  >
                    <Store className="w-4 h-4" /> Become a Seller
                  </Link>
                  <Link
                    href="/"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/80 hover:bg-white border border-gray-200 text-[#1F2937] text-xs font-bold"
                  >
                    Back to Homepage
                  </Link>
                </div>
              </div>
            ) : filtered.length === 0 ? (
              <div className="glass-primary rounded-2xl p-12 text-center space-y-2">
                <Package className="w-9 h-9 text-amber-500 mx-auto" />
                <p className="text-sm font-bold text-[#1F2937]">No items matched your current filters</p>
                <p className="text-xs text-gray-500">Try clearing your search or adjusting your price cap.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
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
      </div>
    </div>
  );
}
