'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import {
  Store,
  ShieldCheck,
  Star,
  ShoppingCart,
  Check,
  Package,
  ArrowLeft,
  Store as StoreIcon
} from 'lucide-react';
import Link from 'next/link';
import { useStore, Product } from '@/store/useStore';
import {
  GlassSurface,
  GlassBadge,
  GlassButton,
  GlassEmptyState,
  DashboardLoadingState
} from '@/components/ui/glass';

export default function PublicStorePage() {
  const params = useParams();
  const storeId = params?.id as string;

  const [storeData, setStoreData] = useState<any>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { addToCart } = useStore();
  const [addedMap, setAddedMap] = useState<{ [key: string]: boolean }>({});

  useEffect(() => {
    if (!storeId) return;
    setLoading(true);
    fetch(`/api/store/${storeId}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.store) {
          setStoreData(data.store);
          setProducts(data.products || []);
        } else {
          setError(data.error || 'Store not found.');
        }
      })
      .catch(() => {
        setError('Failed to load store profile.');
      })
      .finally(() => setLoading(false));
  }, [storeId]);

  const handleAddToCart = (product: Product) => {
    try {
      addToCart(product, 1);
      setAddedMap((prev) => ({ ...prev, [product.id]: true }));
      setTimeout(() => {
        setAddedMap((prev) => ({ ...prev, [product.id]: false }));
      }, 2000);
    } catch (_) {}
  };

  if (loading) {
    return (
      <div className="min-h-screen zb-ambient-bg text-[#1F2937] flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <DashboardLoadingState label="Loading Seller Storefront..." />
        </div>
      </div>
    );
  }

  if (error || !storeData) {
    return (
      <div className="min-h-screen zb-ambient-bg text-[#1F2937] flex items-center justify-center p-4">
        <GlassSurface variant="primary" className="p-8 max-w-md w-full text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 mx-auto">
            <Store className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-black text-[#1F2937]">Store Not Found</h2>
          <p className="text-xs text-gray-500">
            {error || 'This seller store does not exist or has been suspended.'}
          </p>
          <Link href="/" className="inline-block">
            <GlassButton variant="primary">Return to Marketplace</GlassButton>
          </Link>
        </GlassSurface>
      </div>
    );
  }

  const hasVerifiedRating =
    typeof storeData.rating === 'number' &&
    storeData.rating > 0 &&
    typeof storeData.reviewCount === 'number' &&
    storeData.reviewCount > 0;

  return (
    <div className="min-h-screen zb-ambient-bg text-[#1F2937] antialiased">
      {/* Store Banner & Hero Header — Unified Light Glassmorphism */}
      <div className="border-b border-gray-200/80 bg-white/60 backdrop-blur-md pt-6 pb-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-5">
          <Link
            href="/shops"
            className="inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-[#1F2937] transition-colors font-semibold"
          >
            <ArrowLeft size={14} /> Back to All Shops
          </Link>

          <GlassSurface
            variant="primary"
            className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6"
          >
            <div className="flex items-start sm:items-center gap-4">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#FFC107]/15 border border-[#FFC107]/40 flex items-center justify-center text-amber-700 shadow-sm shrink-0 overflow-hidden">
                {storeData.logo ? (
                  <img
                    src={storeData.logo}
                    alt={storeData.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <StoreIcon size={34} />
                )}
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl sm:text-3xl font-black text-[#1F2937] tracking-tight">
                    {storeData.name}
                  </h1>
                  {storeData.isApproved && (
                    <GlassBadge tone="success">
                      <ShieldCheck size={12} /> VERIFIED SELLER
                    </GlassBadge>
                  )}
                </div>

                <p className="text-xs sm:text-sm text-gray-600 mt-1 max-w-xl">
                  {storeData.description ||
                    'Official merchant partner on Zibonbaba Multi-Vendor Marketplace.'}
                </p>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500 mt-2.5">
                  {hasVerifiedRating && (
                    <>
                      <span className="inline-flex items-center gap-1 text-amber-600 font-bold">
                        <Star size={13} className="fill-amber-400 text-amber-500" />
                        {Number(storeData.rating).toFixed(1)} ({storeData.reviewCount} Reviews)
                      </span>
                      <span className="text-gray-300">•</span>
                    </>
                  )}
                  {storeData.ownerName && (
                    <>
                      <span>
                        Owner: <strong className="text-[#1F2937]">{storeData.ownerName}</strong>
                      </span>
                      <span className="text-gray-300">•</span>
                    </>
                  )}
                  <span className="font-semibold text-[#1F2937]">
                    {products.length} {products.length === 1 ? 'Listed Item' : 'Listed Items'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <Link href="/seller/login">
                <GlassButton variant="secondary" className="text-xs">
                  Seller Center
                </GlassButton>
              </Link>
              <Link href="/">
                <GlassButton variant="primary" className="text-xs">
                  Main Marketplace
                </GlassButton>
              </Link>
            </div>
          </GlassSurface>
        </div>
      </div>

      {/* Store Products Catalog */}
      <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex items-center justify-between border-b border-gray-200/80 pb-4">
          <h2 className="text-lg font-black text-[#1F2937] flex items-center gap-2">
            <Package className="w-5 h-5 text-[#FFB800]" />
            Store Products Catalog ({products.length})
          </h2>
        </div>

        {products.length === 0 ? (
          <GlassEmptyState
            title="No products currently listed"
            description="This seller has not published products to their storefront yet. Check back soon or explore other shops on Zibonbaba."
            icon={<Package className="w-10 h-10 text-amber-500" />}
            action={
              <Link href="/shops">
                <GlassButton variant="primary" className="text-xs">
                  Explore All Shops
                </GlassButton>
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {products.map((product) => (
              <GlassSurface
                key={product.id}
                variant="primary"
                interactive
                className="overflow-hidden flex flex-col justify-between group"
              >
                <div className="p-4 space-y-3">
                  <Link
                    href={`/product/${product.id}`}
                    className="block aspect-square bg-gray-50 border border-gray-100 rounded-xl overflow-hidden relative"
                  >
                    {product.image ? (
                      <img
                        src={product.image}
                        alt={product.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-300">
                        <Package className="w-10 h-10" />
                      </div>
                    )}
                    {product.sku && (
                      <span className="absolute top-2 right-2 bg-white/90 backdrop-blur-md border border-gray-200/80 text-[9px] font-bold px-2 py-0.5 rounded-md text-[#1F2937]">
                        {product.sku}
                      </span>
                    )}
                  </Link>
                  <div>
                    <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wide">
                      {product.category}
                    </span>
                    <Link href={`/product/${product.id}`}>
                      <h3 className="text-sm font-bold text-[#1F2937] hover:text-amber-700 transition-colors line-clamp-2 mt-0.5">
                        {product.name}
                      </h3>
                    </Link>
                    {product.description && (
                      <p className="text-[11px] text-gray-500 mt-1 line-clamp-1">
                        {product.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="p-4 border-t border-gray-200/70 bg-white/40 flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] text-gray-500 block">Price</span>
                    <span className="text-base font-black text-[#1F2937]">
                      ৳{Number(product.price).toLocaleString()}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAddToCart(product)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                      addedMap[product.id]
                        ? 'bg-[#22C55E] text-white shadow-sm'
                        : 'bg-[#FFC107] hover:bg-[#FFB800] text-[#1F2937] shadow-sm'
                    }`}
                  >
                    {addedMap[product.id] ? (
                      <>
                        <Check size={14} /> Added
                      </>
                    ) : (
                      <>
                        <ShoppingCart size={14} /> Add to Cart
                      </>
                    )}
                  </button>
                </div>
              </GlassSurface>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
