'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Heart, ShoppingCart, Star, Store, Check, Package } from 'lucide-react';
import { Product } from '@/store/useStore';

interface GlassProductCardProps {
  product: Product;
  isWishlisted: boolean;
  onToggleWishlist: (id: string) => void;
  onAddToCart: (product: Product) => void;
  badgeText?: string;
}

function GlassProductCard({
  product,
  isWishlisted,
  onToggleWishlist,
  onAddToCart,
  badgeText
}: GlassProductCardProps) {
  const [added, setAdded] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const handleAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onAddToCart(product);
    setAdded(true);
    setTimeout(() => setAdded(false), 1200);
  };

  const handleWish = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onToggleWishlist(product.id);
  };

  return (
    <article className="glass-primary rounded-2xl overflow-hidden flex flex-col group transition-all duration-200 hover:-translate-y-1 hover:shadow-lg">
      {/* Crisp Product Image Container (no blur over product photography) */}
      <Link
        href={`/product/${product.id}`}
        className="relative aspect-[4/3] w-full bg-white overflow-hidden flex items-center justify-center"
      >
        {product.image && !imgFailed ? (
          <img
            src={product.image}
            alt={product.name}
            loading="lazy"
            decoding="async"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-contain p-2 transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-slate-300 gap-1">
            <Package className="w-8 h-8" />
            <span className="text-[10px] font-semibold">No Image</span>
          </div>
        )}

        {badgeText && (
          <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide bg-[#FFC107] text-[#1F2937] shadow-xs">
            {badgeText}
          </span>
        )}

        <button
          type="button"
          onClick={handleWish}
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center transition-all shadow-xs ${
            isWishlisted
              ? 'bg-[#EF4444] text-white'
              : 'bg-white/90 text-gray-600 hover:bg-white hover:text-[#EF4444]'
          }`}
        >
          <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
        </button>
      </Link>

      {/* Product Details */}
      <div className="p-3.5 sm:p-4 flex flex-col flex-1 justify-between gap-2.5">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-[11px] text-gray-500">
            <span className="inline-flex items-center gap-1 truncate font-medium">
              <Store className="w-3 h-3 text-amber-500 shrink-0" />
              <span className="truncate">{product.vendor}</span>
            </span>
            {product.rating ? (
              <span className="inline-flex items-center gap-0.5 font-semibold text-[#1F2937] shrink-0">
                <Star className="w-3 h-3 fill-[#FFC107] text-[#FFC107]" />
                {Number(product.rating).toFixed(1)}
              </span>
            ) : null}
          </div>

          <Link href={`/product/${product.id}`} className="block">
            <h3 className="text-sm font-bold text-[#1F2937] line-clamp-2 leading-snug group-hover:text-amber-600 transition-colors">
              {product.name}
            </h3>
          </Link>
        </div>

        <div className="pt-1 flex items-center justify-between gap-2">
          <div>
            <p className="text-base font-black text-[#1F2937] leading-none">
              ৳{Number(product.price).toLocaleString()}
            </p>
            <p className="text-[10px] font-medium text-emerald-600 mt-1">
              {product.stock > 0 ? 'In Stock' : 'Out of Stock'}
            </p>
          </div>

          <button
            type="button"
            disabled={product.stock <= 0}
            onClick={handleAdd}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all disabled:opacity-50 ${
              added
                ? 'bg-[#22C55E] text-white'
                : 'bg-[#FFC107] hover:bg-[#FFB800] text-[#1F2937] shadow-xs'
            }`}
          >
            {added ? (
              <>
                <Check className="w-3.5 h-3.5" /> Added
              </>
            ) : (
              <>
                <ShoppingCart className="w-3.5 h-3.5" /> Add
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}

export default React.memo(GlassProductCard);
