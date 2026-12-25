'use client';

import React, { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { useParams, useRouter } from 'next/navigation';
import { useStore, Product } from '@/store/useStore';
import { Star, ShieldAlert, CheckCircle, ShoppingCart, ArrowLeft, Send, ChevronLeft, ChevronRight, Package, ZoomIn, X } from 'lucide-react';
import Link from 'next/link';
import { useIsMobile } from '@/hooks/useIsMobile';

const MobileProductPage = dynamic(() => import('@/components/mobile-product-page'), { ssr: false });

export default function ProductDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = typeof params?.id === 'string' ? params.id : Array.isArray(params?.id) ? params.id[0] : '';

  const { products, addToCart } = useStore();
  const [liveProduct, setLiveProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [zoomOpen, setZoomOpen] = useState(false);

  const { isMobile, isMounted } = useIsMobile();

  const [quantity, setQuantity] = useState(1);
  const [reviews, setReviews] = useState<Array<{ id?: string; author: string; rating: number; date: string; text: string }>>([]);
  const [avgRating, setAvgRating] = useState<number | null>(null);
  const [newRating, setNewRating] = useState(5);
  const [newText, setNewText] = useState('');
  const [reviewSuccess, setReviewSuccess] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    const controller = new AbortController();
    setLoading(true);
    Promise.all([
      fetch(`/api/products/${id}`, { signal: controller.signal }).then(res => res.ok ? res.json() : null).catch(() => null),
      fetch(`/api/products/${id}/reviews`, { signal: controller.signal }).then(res => res.ok ? res.json() : null).catch(() => null)
    ])
      .then(([prodData, revData]) => {
        if (!active) return;
        if (prodData?.product) setLiveProduct(prodData.product);
        if (Array.isArray(revData?.reviews)) setReviews(revData.reviews);
        if (revData?.averageRating !== undefined) setAvgRating(revData.averageRating);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [id]);

  const product = liveProduct || products.find((p) => p.id === id);

  const handleAddReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewError(null);
    if (!newText.trim()) {
      setReviewError('Please enter your review feedback.');
      return;
    }
    setSubmittingReview(true);
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null;
      const res = await fetch(`/api/products/${id}/reviews`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ rating: newRating, comment: newText.trim() })
      });
      const data = await res.json();
      if (!res.ok) {
        setReviewError(data.error || 'Sign in to submit a verified review.');
        return;
      }
      if (data.review) {
        const updated = [data.review, ...reviews];
        setReviews(updated);
        const avg = updated.reduce((s, r) => s + Number(r.rating || 0), 0) / updated.length;
        setAvgRating(Number(avg.toFixed(1)));
      }
      setNewText('');
      setReviewSuccess(true);
      setTimeout(() => setReviewSuccess(false), 3000);
    } catch {
      setReviewError('Network error submitting review. Please try again.');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (!product) {
    if (loading) {
      return (
        <div className="max-w-[1440px] mx-auto py-10 px-4 lg:px-8 space-y-8 animate-pulse">
          <div className="h-4 w-36 bg-slate-200 rounded" />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 glass-primary p-6 lg:p-10 rounded-2xl border border-neutral-light">
            <div className="aspect-square bg-slate-200/70 rounded-xl" />
            <div className="space-y-4">
              <div className="h-5 w-44 bg-slate-200 rounded-full" />
              <div className="h-8 w-3/4 bg-slate-200 rounded" />
              <div className="h-10 w-36 bg-slate-200 rounded" />
              <div className="h-24 w-full bg-slate-200/70 rounded-xl" />
              <div className="h-12 w-full bg-slate-200 rounded-xl" />
            </div>
          </div>
        </div>
      );
    }
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-8 text-center space-y-4">
        <p className="text-base font-bold text-slate-700">Product not found or unavailable.</p>
        <Link href="/" className="text-xs text-amber-500 font-bold hover:underline">
          Return to Marketplace
        </Link>
      </div>
    );
  }

  if (isMobile && isMounted) {
    return <MobileProductPage product={product} />;
  }

  const priceNum = Number(product.price) || 0;
  const vendorName = product.vendor || 'Verified Merchant';
  const galleryImages = Array.from(
    new Set(
      [
        ...(Array.isArray(product.images) ? product.images : []),
        ...(product.image ? [product.image] : [])
      ].filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
    )
  );
  const defaultImg = galleryImages[0] || '';
  const mainImg = selectedImage && galleryImages.includes(selectedImage) ? selectedImage : defaultImg;
  const activeIdx = mainImg ? Math.max(0, galleryImages.indexOf(mainImg)) : 0;
  const stockCount = typeof product.stock === 'number' ? product.stock : 0;
  const displayRating = avgRating !== null ? avgRating.toFixed(1) : (product.rating ? Number(product.rating).toFixed(1) : null);

  return (
    <div className="max-w-[1440px] mx-auto py-10 px-4 lg:px-8 animate-slide-up space-y-10">
      {/* Back to Shop link */}
      <div>
        <Link href="/" className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-dark hover:text-primary-dark transition-colors">
          <ArrowLeft className="w-4 h-4" />
          Back to Marketplace
        </Link>
      </div>

      {/* Main product columns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 glass-primary p-6 lg:p-10 rounded-2xl border border-neutral-light shadow-card">
        {/* Left Column: Ordered Product Image Gallery */}
        <div className="space-y-4">
          <div className="relative aspect-square bg-white rounded-xl overflow-hidden border border-neutral-light flex items-center justify-center group">
            {mainImg ? (
              <>
                <img
                  src={mainImg}
                  alt={product.name || 'Product'}
                  fetchPriority="high"
                  decoding="async"
                  onClick={() => setZoomOpen(true)}
                  className="object-contain w-full h-full transition-all duration-300 cursor-zoom-in"
                />
                <button
                  type="button"
                  onClick={() => setZoomOpen(true)}
                  className="absolute top-3 right-3 p-2 rounded-full bg-white/90 hover:bg-white border border-neutral-200 shadow-xs text-neutral-700"
                  aria-label="Zoom product image"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                {galleryImages.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedImage(
                          galleryImages[(activeIdx - 1 + galleryImages.length) % galleryImages.length]
                        )
                      }
                      aria-label="Previous image"
                      className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/90 hover:bg-white border border-neutral-200 shadow-sm text-neutral-800"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedImage(galleryImages[(activeIdx + 1) % galleryImages.length])
                      }
                      aria-label="Next image"
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/90 hover:bg-white border border-neutral-200 shadow-sm text-neutral-800"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <span className="absolute bottom-3 right-3 px-2.5 py-0.5 rounded-full bg-neutral-900/75 text-white text-[10px] font-bold">
                      {activeIdx + 1} / {galleryImages.length}
                    </span>
                  </>
                )}
              </>
            ) : (
              <div className="flex flex-col items-center gap-2 text-neutral-400">
                <Package className="w-10 h-10" />
                <span className="text-xs font-semibold">No product image provided</span>
              </div>
            )}
          </div>
          {galleryImages.length > 1 && (
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-3">
              {galleryImages.map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => setSelectedImage(img)}
                  className={`aspect-square bg-white rounded-xl overflow-hidden border-2 transition-all cursor-pointer flex items-center justify-center p-1 ${
                    mainImg === img ? 'border-amber-500 shadow-sm' : 'border-neutral-light hover:border-amber-300 opacity-75 hover:opacity-100'
                  }`}
                >
                  <img src={img} alt={`${product.name} view ${idx + 1}`} loading="lazy" decoding="async" className="object-contain w-full h-full" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Lightbox Zoom Modal */}
        {zoomOpen && mainImg && (
          <div
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setZoomOpen(false)}
          >
            <button
              type="button"
              onClick={() => setZoomOpen(false)}
              className="absolute top-5 right-5 p-2 rounded-full bg-white/90 text-neutral-900"
              aria-label="Close zoom preview"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={mainImg}
              alt={product.name || 'Product'}
              className="max-w-full max-h-[88vh] object-contain rounded-xl bg-white p-2"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        )}

        {/* Right Column: Meta details and checkout options */}
        <div className="space-y-6">
          <div>
            <div className="flex items-center gap-2">
              <span className="bg-amber-100 text-amber-900 text-[10px] font-black px-2.5 py-1 rounded-full uppercase">
                Verified Seller: {vendorName}
              </span>
              <span className={`text-xs font-bold flex items-center gap-1 ${stockCount > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                <CheckCircle className="w-3.5 h-3.5" /> {stockCount > 0 ? `In Stock (${stockCount} units)` : 'Out of Stock'}
              </span>
            </div>
            <h1 className="text-3xl font-black text-neutral-dark mt-3">{product.name}</h1>
            <div className="flex items-center gap-1 mt-2">
              <span className="text-xs font-black text-neutral-dark flex items-center gap-1">
                <Star className={`w-3.5 h-3.5 ${displayRating ? 'text-warning fill-current' : 'text-neutral-muted'}`} />
                {displayRating || 'No ratings yet'}
              </span>
              <span className="text-xs text-neutral-muted">({reviews.length} Customer reviews)</span>
            </div>
          </div>

          <div className="py-4 border-t border-b border-neutral-light flex items-center justify-between">
            <div>
              <p className="text-xs text-neutral-muted font-bold">SKU: <span className="font-mono text-neutral-dark font-bold">{product.sku || 'SKU-NONE'}</span></p>
              <p className="text-3xl font-black text-neutral-dark mt-1">৳{priceNum.toFixed(2)}</p>
            </div>
            <div className="text-right text-xs">
              <p className="text-neutral-muted font-bold">Category</p>
              <p className="font-black text-neutral-dark mt-1">{product.category || 'General'}</p>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-black text-neutral-dark uppercase tracking-wider mb-2">Description</h3>
            <p className="text-xs text-neutral-body leading-relaxed">{product.description || 'No description provided.'}</p>
          </div>

          {/* Quantity selector and Cart controls */}
          <div className="space-y-4 pt-4 border-t border-neutral-light">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="flex items-center justify-between border border-neutral-light rounded-xl bg-neutral-light overflow-hidden h-12 shrink-0">
                <button
                  type="button"
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  className="px-4 py-2 text-xs font-bold hover:bg-neutral-muted/20 h-full flex items-center justify-center cursor-pointer"
                >
                  -
                </button>
                <span className="px-4 text-xs font-extrabold text-neutral-dark">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity(quantity + 1)}
                  className="px-4 py-2 text-xs font-bold hover:bg-neutral-muted/20 h-full flex items-center justify-center cursor-pointer"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  addToCart(product, quantity);
                  alert(`${quantity} units of "${product.name}" added to cart!`);
                }}
                className="flex-1 bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold py-3.5 px-4 rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm active:scale-95"
              >
                <ShoppingCart className="w-4 h-4" />
                Add to Cart
              </button>

              <button
                type="button"
                onClick={() => {
                  addToCart(product, quantity);
                  router.push('/checkout');
                }}
                className="flex-1 bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black py-3.5 px-4 rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md active:scale-95"
              >
                Buy Now
              </button>
            </div>

            {/* Marketplace Guarantees Badge */}
            <div className="grid grid-cols-3 gap-2 pt-4 border-t border-neutral-light text-center text-[10px]">
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                <span className="font-extrabold text-slate-800 block">✓ Genuine Product</span>
                <span className="text-slate-400">100% authentic warranty</span>
              </div>
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                <span className="font-extrabold text-slate-800 block">✓ Express Delivery</span>
                <span className="text-slate-400">All 64 districts in BD</span>
              </div>
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                <span className="font-extrabold text-slate-800 block">✓ 7 Days Return</span>
                <span className="text-slate-400">Buyer protection policy</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Review System Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
        {/* Reviews List */}
        <div className="lg:col-span-2 glass-primary p-6 lg:p-8 rounded-2xl border border-neutral-light shadow-card space-y-6">
          <h2 className="text-lg font-bold text-neutral-dark border-b border-neutral-light pb-3">
            Customer Reviews ({reviews.length})
          </h2>
          <div className="space-y-4 divide-y divide-neutral-light">
            {reviews.length === 0 ? (
              <p className="text-xs text-neutral-muted py-6 text-center">No customer reviews yet. Be the first verified buyer to review this product.</p>
            ) : reviews.map((rev, i) => (
              <div key={rev.id || i} className={`${i > 0 ? 'pt-4' : ''}`}>
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-neutral-dark">{rev.author}</h4>
                  <span className="text-[10px] text-neutral-muted">{rev.date}</span>
                </div>
                <div className="flex items-center gap-0.5 my-1">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <Star
                      key={idx}
                      className={`w-3 h-3 ${idx < rev.rating ? 'text-warning fill-current' : 'text-neutral-muted'}`}
                    />
                  ))}
                </div>
                <p className="text-xs text-neutral-body leading-relaxed">{rev.text}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Write a Review Form */}
        <div className="glass-primary p-6 rounded-2xl border border-neutral-light shadow-card h-fit space-y-4">
          <h2 className="text-xs font-bold text-neutral-dark uppercase tracking-wider border-b border-neutral-light pb-2">
            Write Verified Review
          </h2>
          {reviewSuccess && (
            <div className="bg-success/15 border border-success text-success text-[10px] p-2.5 rounded-xl font-semibold flex items-center gap-1">
              <CheckCircle className="w-3.5 h-3.5" />
              Review saved successfully.
            </div>
          )}
          {reviewError && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 text-[10px] p-2.5 rounded-xl font-semibold flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              {reviewError}
            </div>
          )}
          <form onSubmit={handleAddReview} className="space-y-3">
            <div>
              <label className="block text-[10px] font-bold text-neutral-muted mb-1">Rating Stars *</label>
              <select
                value={newRating}
                onChange={(e) => setNewRating(parseInt(e.target.value))}
                className="w-full bg-neutral-light border border-neutral-light rounded-xl p-2.5 text-xs text-neutral-dark outline-none focus:border-amber-500 font-semibold"
              >
                <option value="5">5 Stars (Excellent)</option>
                <option value="4">4 Stars (Good)</option>
                <option value="3">3 Stars (Average)</option>
                <option value="2">2 Stars (Poor)</option>
                <option value="1">1 Star (Very Poor)</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-neutral-muted mb-1">Review Description *</label>
              <textarea
                required
                placeholder="Describe your purchase experience and product quality..."
                rows={3}
                value={newText}
                onChange={(e) => setNewText(e.target.value)}
                className="w-full bg-neutral-light border border-neutral-light rounded-xl p-2.5 text-xs text-neutral-dark outline-none focus:border-amber-500 resize-none"
              ></textarea>
            </div>
            <button
              type="submit"
              disabled={submittingReview}
              className="w-full bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-slate-950 text-xs font-black py-3 rounded-xl flex items-center justify-center gap-1 transition-colors cursor-pointer shadow-sm"
            >
              <Send className="w-3 h-3" />
              {submittingReview ? 'Submitting...' : 'Submit Review'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
