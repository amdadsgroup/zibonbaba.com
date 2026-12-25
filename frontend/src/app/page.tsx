'use client';

import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Flame,
  Headphones,
  Package,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  Tag,
  Truck,
  SlidersHorizontal,
  X
} from 'lucide-react';
import { useStore, Product } from '@/store/useStore';
import { useIsMobile } from '@/hooks/useIsMobile';
import GlassProductCard from '@/components/marketplace/glass-product-card';
import { CUSTOMER_CARE } from '@/lib/constants/customerCare';

const MobileCategoryPage = dynamic(() => import('@/components/mobile-category-page'), { ssr: false });
const MobileCart = dynamic(() => import('@/components/mobile-cart'), { ssr: false });
const MobileDashboard = dynamic(() => import('@/components/mobile-dashboard'), { ssr: false });

export default function HomePage() {
  const {
    role,
    products,
    wishlist,
    toggleWishlist,
    addToCart,
    searchQuery,
    setSearchQuery,
    selectedCategory,
    categories,
    setSelectedCategory,
    mobileTab,
    banners,
    featuredStores,
    homepageLoaded,
    fetchHomepage,
    language,
    isLoggedIn
  } = useStore();

  const router = useRouter();
  const { isMobile, isMounted } = useIsMobile();

  const [activeSlide, setActiveSlide] = useState(0);
  const [activeTab, setActiveTab] = useState<'trending' | 'new-arrivals' | 'all'>('trending');
  const [maxPrice, setMaxPrice] = useState<number>(200000);
  const [showFilters, setShowFilters] = useState(false);

  // Single deduplicated fetch for banners, categories, products, and featured stores
  useEffect(() => {
    fetchHomepage();
  }, [fetchHomepage]);

  // Role isolation redirect for non-customer roles
  useEffect(() => {
    if (isLoggedIn) {
      if (role === 'admin') router.push('/admin');
      else if (['manager', 'accountant', 'support', 'crm_manager', 'hr_manager'].includes(role)) {
        router.push('/admin');
      } else if (['vendor', 'staff'].includes(role)) router.push('/seller');
      else if (role === 'reseller') router.push('/reseller');
      else if (['deliveryman', 'delivery_manager'].includes(role)) router.push('/delivery');
    }
  }, [isLoggedIn, role, router]);

  const heroBanners = useMemo(
    () => (banners || []).filter((b: any) => (b.placement || 'hero') === 'hero'),
    [banners]
  );

  const secondaryBanners = useMemo(
    () => (banners || []).filter((b: any) => b.placement === 'secondary'),
    [banners]
  );

  // Subtle hero carousel rotation across hero slides
  useEffect(() => {
    if (heroBanners.length > 1) {
      const interval = setInterval(() => {
        setActiveSlide((prev) => (prev + 1) % heroBanners.length);
      }, 6000);
      return () => clearInterval(interval);
    }
  }, [heroBanners.length]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p: Product) => {
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.vendor.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      const matchesCategory = selectedCategory === 'All' || p.category === selectedCategory;
      const matchesPrice = Number(p.price) <= maxPrice;
      return matchesSearch && matchesCategory && matchesPrice;
    });
  }, [products, searchQuery, selectedCategory, maxPrice]);

  const flashDeals = useMemo(() => products.slice(0, 4), [products]);
  const tabProducts = useMemo(() => {
    if (activeTab === 'trending') return filteredProducts.slice(0, 8);
    if (activeTab === 'new-arrivals') return [...filteredProducts].reverse().slice(0, 8);
    return filteredProducts;
  }, [filteredProducts, activeTab]);

  const activeCategories = useMemo(
    () => (categories || []).filter((c) => c && c !== 'All').slice(0, 8),
    [categories]
  );

  // Mobile bottom-navigation tab views (Categories / Cart / Account).
  // The Home tab intentionally renders the SAME unified homepage below on every device.
  if (isMounted && isMobile) {
    if (mobileTab === 'categories') return <MobileCategoryPage />;
    if (mobileTab === 'cart') return <MobileCart />;
    if (mobileTab === 'account') return <MobileDashboard />;
  }

  const activeBanner =
    heroBanners.length > 0
      ? heroBanners[activeSlide % heroBanners.length]
      : {
          image: '',
          desktopImage: '',
          mobileImage: '',
          badge: language === 'en' ? 'Featured Campaign' : 'বিশেষ ক্যাম্পেইন',
          title: 'Zibonbaba Multi-Vendor Marketplace',
          desc: 'Shop verified sellers across Bangladesh with live order tracking and secure checkout.',
          linkText: 'Explore Marketplace',
          targetUrl: '/product',
          cat: 'All'
        };

  const secondaryCampaigns =
    secondaryBanners.length > 0
      ? secondaryBanners.slice(0, 3)
      : activeCategories.slice(0, 3).map((catName) => ({
          id: `cat-${catName}`,
          title: catName,
          desc: 'Browse active listings',
          badge: 'Department',
          image: '',
          desktopImage: '',
          mobileImage: '',
          ctaText: 'Explore',
          targetUrl: '',
          cat: catName
        }));

  return (
    <div className="min-h-screen zb-ambient-bg text-[#1F2937] pb-16">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8 pt-4 sm:pt-6 space-y-7 sm:space-y-10 overflow-x-clip">
        {/* =====================================================================
            1. PREMIUM ASYMMETRIC CAMPAIGN HERO GRID
           ===================================================================== */}
        <section aria-label="Featured Campaigns" className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Primary Featured Hero Card */}
          <div className="lg:col-span-8 relative rounded-3xl overflow-hidden glass-primary min-h-[300px] sm:min-h-[400px] flex items-end group bg-gradient-to-br from-slate-900 via-slate-800 to-amber-950">
            {(activeBanner.desktopImage || activeBanner.image) && (
              <picture className="absolute inset-0 w-full h-full">
                {activeBanner.mobileImage && (
                  <source media="(max-width: 639px)" srcSet={activeBanner.mobileImage} />
                )}
                <img
                  key={activeBanner.id || activeSlide}
                  src={activeBanner.desktopImage || activeBanner.image}
                  alt={activeBanner.title}
                  fetchPriority="high"
                  decoding="async"
                  className="w-full h-full object-cover object-center sm:object-right transition-transform duration-500 group-hover:scale-[1.02]"
                />
              </picture>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/10 sm:bg-gradient-to-r sm:from-slate-950/90 sm:via-slate-950/55 sm:to-transparent" />

            {heroBanners.length > 1 && (
              <div className="absolute top-4 right-4 z-20 flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Previous banner"
                  onClick={() =>
                    setActiveSlide((prev) => (prev - 1 + heroBanners.length) % heroBanners.length)
                  }
                  className="w-8 h-8 rounded-full bg-slate-950/55 hover:bg-slate-950/80 text-white backdrop-blur-sm border border-white/15 flex items-center justify-center transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next banner"
                  onClick={() => setActiveSlide((prev) => (prev + 1) % heroBanners.length)}
                  className="w-8 h-8 rounded-full bg-slate-950/55 hover:bg-slate-950/80 text-white backdrop-blur-sm border border-white/15 flex items-center justify-center transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="relative z-10 p-5 sm:p-8 lg:p-10 max-w-xl space-y-2.5 sm:space-y-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold bg-[#FFC107] text-[#1F2937] shadow-sm">
                <Sparkles className="w-3.5 h-3.5" />
                {activeBanner.badge || (language === 'en' ? 'Featured Campaign' : 'বিশেষ ক্যাম্পেইন')}
              </span>
              <h1 className="text-2xl sm:text-4xl font-black text-white tracking-tight leading-tight drop-shadow-xs">
                {activeBanner.title}
              </h1>
              <p className="text-xs sm:text-base text-white/90 max-w-md leading-relaxed">
                {activeBanner.desc}
              </p>

              <div className="pt-1.5 sm:pt-2 flex flex-wrap items-center gap-2.5 sm:gap-3">
                {activeBanner.targetUrl && activeBanner.targetUrl.startsWith('/') ? (
                  <Link
                    href={activeBanner.targetUrl}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FFC107] hover:bg-[#FFB800] text-[#1F2937] font-extrabold text-xs sm:text-sm shadow-sm transition-colors"
                  >
                    {activeBanner.ctaText || activeBanner.linkText || 'Start Shopping'}
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (activeBanner.cat) setSelectedCategory(activeBanner.cat);
                      document.getElementById('marketplace-catalog')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FFC107] hover:bg-[#FFB800] text-[#1F2937] font-extrabold text-xs sm:text-sm shadow-sm transition-colors"
                  >
                    {activeBanner.ctaText || activeBanner.linkText || 'Start Shopping'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
                {activeBanner.targetUrl !== '/product' && (
                  <Link
                    href="/product"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/90 hover:bg-white text-[#1F2937] font-bold text-xs sm:text-sm transition-colors"
                  >
                    Browse All Products
                  </Link>
                )}
              </div>

              {heroBanners.length > 1 && (
                <div className="pt-2 flex items-center gap-1.5">
                  {heroBanners.map((b: any, idx: number) => (
                    <button
                      key={b.id || idx}
                      type="button"
                      aria-label={`View campaign slide ${idx + 1}: ${b.title}`}
                      onClick={() => setActiveSlide(idx)}
                      className={`h-1.5 rounded-full transition-all ${
                        idx === activeSlide % heroBanners.length
                          ? 'w-7 bg-[#FFC107]'
                          : 'w-2 bg-white/50 hover:bg-white/80'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Secondary Category Promo Cards */}
          <div className="lg:col-span-4 flex sm:grid sm:grid-cols-3 lg:grid-cols-1 gap-3 sm:gap-4 overflow-x-auto sm:overflow-visible snap-x snap-mandatory pb-1 sm:pb-0 -mx-3 px-3 sm:mx-0 sm:px-0">
            {secondaryCampaigns.map((card: any) => {
              const cardImg = card.desktopImage || card.image;
              const innerContent = (
                <>
                  {cardImg && (
                    <>
                      <picture className="absolute inset-0 w-full h-full">
                        {card.mobileImage && (
                          <source media="(max-width: 1023px)" srcSet={card.mobileImage} />
                        )}
                        <img
                          src={cardImg}
                          alt={card.title}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover object-right transition-transform duration-500 group-hover:scale-[1.04]"
                        />
                      </picture>
                      <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/65 to-slate-950/15" />
                    </>
                  )}
                  <div className="relative z-10 p-4 flex items-center justify-between gap-2 w-full">
                    <div className="min-w-0 max-w-[78%]">
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider mb-1 ${
                          cardImg ? 'text-[#FFC107]' : 'text-amber-700'
                        }`}
                      >
                        <Tag className="w-3 h-3 shrink-0" /> {card.badge || 'Department'}
                      </span>
                      <p
                        className={`text-sm font-extrabold leading-tight line-clamp-1 ${
                          cardImg ? 'text-white' : 'text-slate-900'
                        }`}
                      >
                        {card.title}
                      </p>
                      <p
                        className={`text-[11px] mt-0.5 line-clamp-1 ${
                          cardImg ? 'text-white/80' : 'text-slate-500'
                        }`}
                      >
                        {card.desc || card.subtitle || 'Browse active listings'}
                      </p>
                    </div>
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                        cardImg
                          ? 'bg-[#FFC107] text-[#1F2937] group-hover:bg-[#FFB800]'
                          : 'bg-amber-100 text-[#1F2937] group-hover:bg-[#FFC107]'
                      }`}
                    >
                      <ChevronRight className="w-4 h-4" />
                    </span>
                  </div>
                </>
              );

              const cardClasses =
                'relative rounded-2xl overflow-hidden glass-primary min-h-[120px] min-w-[260px] sm:min-w-0 snap-start shrink-0 sm:shrink flex items-end text-left group transition-all hover:-translate-y-0.5 hover:shadow-md border ' +
                (cardImg
                  ? 'bg-slate-900 border-slate-800/40'
                  : 'bg-gradient-to-br from-amber-50/90 via-white to-slate-50 border-slate-200/80');

              if (card.targetUrl && card.targetUrl.startsWith('/')) {
                return (
                  <Link key={card.id || card.title} href={card.targetUrl} className={cardClasses}>
                    {innerContent}
                  </Link>
                );
              }

              return (
                <button
                  key={card.id || card.title}
                  type="button"
                  onClick={() => {
                    if (card.cat) setSelectedCategory(card.cat);
                    document.getElementById('marketplace-catalog')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className={cardClasses}
                >
                  {innerContent}
                </button>
              );
            })}
          </div>
        </section>

        {/* =====================================================================
            2. CATEGORY DISCOVERY SECTION (REAL DB CATEGORIES)
           ===================================================================== */}
        {activeCategories.length > 0 && (
          <section aria-label="Category Discovery" className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-black text-[#1F2937] tracking-tight">
                  Shop by Category
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Explore active marketplace departments from verified sellers
                </p>
              </div>
              <Link
                href="/categories"
                className="inline-flex items-center gap-1 text-xs font-bold text-amber-600 hover:text-amber-700"
              >
                View All Categories <ChevronRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="flex sm:grid sm:grid-cols-4 lg:grid-cols-8 gap-3 overflow-x-auto sm:overflow-visible snap-x pb-1 sm:pb-0 -mx-3 px-3 sm:mx-0 sm:px-0">
              {activeCategories.map((cat) => {
                const isActive = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(isActive ? 'All' : cat);
                      document.getElementById('marketplace-catalog')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className={`p-3.5 rounded-2xl text-left transition-all flex flex-col justify-between gap-2 min-w-[120px] sm:min-w-0 snap-start shrink-0 sm:shrink ${
                      isActive
                        ? 'bg-[#FFC107] text-[#1F2937] shadow-sm border border-[#FFB800]'
                        : 'glass-secondary hover:-translate-y-0.5 hover:bg-white/90 text-[#1F2937]'
                    }`}
                  >
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                        isActive ? 'bg-white/80 text-[#1F2937]' : 'bg-[#FFC107]/15 text-amber-700'
                      }`}
                    >
                      <Tag className="w-4 h-4" />
                    </span>
                    <span className="text-xs font-bold leading-snug line-clamp-2">{cat}</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* =====================================================================
            3. FLASH DEALS & SPECIAL OFFERS (REAL PRODUCTS, NO FAKE COUNTDOWNS)
           ===================================================================== */}
        {flashDeals.length > 0 && (
          <section id="flash-sale" aria-label="Featured Deals" className="glass-primary rounded-3xl p-5 sm:p-6 space-y-5 scroll-mt-44">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-10 h-10 rounded-2xl bg-[#FFC107] text-[#1F2937] flex items-center justify-center shadow-xs">
                  <Flame className="w-5 h-5" />
                </span>
                <div>
                  <h2 className="text-lg sm:text-xl font-black text-[#1F2937] tracking-tight">
                    Flash Deals &amp; Hot Picks
                  </h2>
                  <p className="text-xs text-gray-500">
                    Handpicked top value items currently in stock
                  </p>
                </div>
              </div>
              <Link
                href="/product"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/80 hover:bg-white border border-gray-200/80 text-xs font-bold text-[#1F2937] transition-colors"
              >
                View All Deals <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {flashDeals.map((prod: Product) => (
                <GlassProductCard
                  key={prod.id}
                  product={prod}
                  badgeText="Featured"
                  isWishlisted={wishlist.includes(prod.id)}
                  onToggleWishlist={toggleWishlist}
                  onAddToCart={addToCart}
                />
              ))}
            </div>
          </section>
        )}

        {/* =====================================================================
            4. TRENDING, NEW ARRIVALS & LIVE FILTERABLE CATALOG
           ===================================================================== */}
        <section id="marketplace-catalog" aria-label="Product Catalog" className="space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="p-1 glass-subtle rounded-xl inline-flex items-center gap-1 max-w-full overflow-x-auto">
                {(
                  [
                    { id: 'trending', label: 'Trending Products' },
                    { id: 'new-arrivals', label: 'New Arrivals' },
                    { id: 'all', label: `All Products (${filteredProducts.length})` }
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-3 sm:px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                      activeTab === tab.id
                        ? 'bg-[#FFC107] text-[#1F2937] shadow-xs'
                        : 'text-gray-600 hover:text-[#1F2937] hover:bg-white/70'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {selectedCategory !== 'All' && (
                <button
                  type="button"
                  onClick={() => setSelectedCategory('All')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-amber-100 text-amber-900 text-xs font-bold"
                >
                  {selectedCategory} <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowFilters((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-secondary hover:bg-white text-xs font-bold text-[#1F2937]"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-amber-600" />
                Filters
              </button>
              <Link
                href="/product"
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#FFC107] hover:bg-[#FFB800] text-[#1F2937] text-xs font-bold"
              >
                Full Catalog <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {showFilters && (
            <div className="glass-secondary rounded-2xl p-4 flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2 flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by product, vendor, or SKU..."
                  className="w-full glass-input rounded-xl px-3 py-1.5 text-xs"
                />
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-gray-600">Max Price:</span>
                <input
                  type="number"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(Number(e.target.value) || 200000)}
                  className="w-28 glass-input rounded-xl px-3 py-1.5 text-xs font-mono"
                />
              </div>
              {(searchQuery || selectedCategory !== 'All') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('All');
                    setMaxPrice(200000);
                  }}
                  className="text-xs font-bold text-amber-600 hover:underline"
                >
                  Reset Filters
                </button>
              )}
            </div>
          )}

          {!homepageLoaded && products.length === 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4" aria-label="Loading products">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div key={idx} className="glass-primary rounded-2xl overflow-hidden animate-pulse">
                  <div className="aspect-[4/3] w-full bg-slate-200/70" />
                  <div className="p-3.5 sm:p-4 space-y-2.5">
                    <div className="h-3 w-24 bg-slate-200/80 rounded" />
                    <div className="h-4 w-3/4 bg-slate-200/80 rounded" />
                    <div className="flex items-center justify-between pt-2">
                      <div className="h-5 w-16 bg-slate-200/80 rounded" />
                      <div className="h-8 w-16 bg-slate-200/80 rounded-xl" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : tabProducts.length === 0 ? (
            <div className="glass-primary rounded-2xl p-12 text-center space-y-3">
              <Package className="w-10 h-10 text-amber-500 mx-auto" />
              <p className="text-base font-bold text-[#1F2937]">
                {products.length === 0 ? 'No products available yet' : 'No matching products found'}
              </p>
              <p className="text-xs sm:text-sm text-gray-500 max-w-md mx-auto">
                {products.length === 0
                  ? 'New products will appear here as soon as verified Zibonbaba sellers publish their listings.'
                  : 'Try clearing your search or selecting another category.'}
              </p>
              {products.length === 0 && (
                <div className="pt-2">
                  <Link
                    href="/seller/register"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FFC107] hover:bg-[#FFB800] text-[#1F2937] text-xs font-bold shadow-xs"
                  >
                    <Store className="w-4 h-4" /> Become a Seller
                  </Link>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {tabProducts.map((prod: Product) => (
                <GlassProductCard
                  key={prod.id}
                  product={prod}
                  isWishlisted={wishlist.includes(prod.id)}
                  onToggleWishlist={toggleWishlist}
                  onAddToCart={addToCart}
                />
              ))}
            </div>
          )}
        </section>

        {/* =====================================================================
            5. FEATURED VERIFIED SHOPS (REAL APPROVED DB STORES)
           ===================================================================== */}
        {featuredStores.length > 0 && (
          <section id="vendors" aria-label="Featured Shops" className="space-y-4 scroll-mt-44">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-black text-[#1F2937] tracking-tight">
                  Featured Verified Shops
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Approved multi-vendor stores operating on Zibonbaba.com
                </p>
              </div>
              <Link
                href="/seller/register"
                className="inline-flex items-center gap-1 text-xs font-bold text-amber-600 hover:text-amber-700"
              >
                Open Your Store <ChevronRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {featuredStores.map((shop) => (
                <Link
                  key={shop.id}
                  href={`/store/${shop.id}`}
                  className="glass-secondary rounded-2xl p-4 flex items-center gap-3.5 group hover:-translate-y-0.5 hover:bg-white/90 transition-all"
                >
                  <div className="w-12 h-12 rounded-2xl bg-[#FFC107]/20 border border-[#FFC107]/40 flex items-center justify-center font-black text-amber-800 text-lg shrink-0 overflow-hidden">
                    {shop.logo ? (
                      <img src={shop.logo} alt={shop.name} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                    ) : (
                      shop.name.charAt(0).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#1F2937] truncate group-hover:text-amber-600 transition-colors">
                      {shop.name}
                    </p>
                    <p className="text-[11px] text-gray-500 truncate mt-0.5">{shop.description}</p>
                    <p className="text-[11px] font-semibold text-amber-700 mt-1">
                      {shop.productCount} {shop.productCount === 1 ? 'Product' : 'Products'}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-amber-600 shrink-0" />
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* =====================================================================
            6. MARKETPLACE TRUST & CUSTOMER BENEFITS
           ===================================================================== */}
        <section aria-label="Marketplace Benefits" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="glass-secondary rounded-2xl p-4 flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#FFC107]/20 text-amber-700 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#1F2937]">Verified Sellers</h3>
              <p className="text-xs text-gray-500">Admin-approved multi-vendor stores</p>
            </div>
          </div>

          <Link
            href="/tracking"
            className="glass-secondary rounded-2xl p-4 flex items-center gap-3.5 hover:bg-white/90 transition-colors"
          >
            <div className="w-10 h-10 rounded-xl bg-[#FFC107]/20 text-amber-700 flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#1F2937]">Live Order Tracking</h3>
              <p className="text-xs text-gray-500">Track deliveries across 64 districts</p>
            </div>
          </Link>

          <Link
            href="/seller/register"
            className="glass-secondary rounded-2xl p-4 flex items-center gap-3.5 hover:bg-white/90 transition-colors"
          >
            <div className="w-10 h-10 rounded-xl bg-[#FFC107]/20 text-amber-700 flex items-center justify-center shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#1F2937]">Multi-Vendor Ecosystem</h3>
              <p className="text-xs text-gray-500">Built-in Seller ERP, POS &amp; Logistics</p>
            </div>
          </Link>

          <div className="glass-secondary rounded-2xl p-4 flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#FFC107]/20 text-amber-700 flex items-center justify-center shrink-0">
              <Headphones className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#1F2937]">Customer Care</h3>
              <p className="text-xs text-gray-500">
                <a href={CUSTOMER_CARE.phoneTel} className="font-bold text-amber-700 hover:underline">
                  {CUSTOMER_CARE.phoneDisplay}
                </a>{' '}
                •{' '}
                <a
                  href={CUSTOMER_CARE.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-emerald-600 hover:underline"
                >
                  WhatsApp
                </a>
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
