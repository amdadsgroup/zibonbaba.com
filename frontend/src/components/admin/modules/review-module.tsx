'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Star,
  Search,
  CheckCircle2,
  EyeOff,
  Trash2,
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import { ReviewItem } from '../types';

interface ReviewModuleProps {
  reviews?: ReviewItem[];
  isLoading?: boolean;
  onRefresh?: () => void;
}

export default function ReviewModule({
  reviews: propReviews,
  isLoading: propLoading = false
}: ReviewModuleProps) {
  const [reviews, setReviews] = useState<ReviewItem[]>(propReviews || []);
  const [loading, setLoading] = useState(propLoading);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const getHeaders = () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
  };

  const fetchReviews = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/reviews', { headers: getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load reviews');
      setReviews(data.reviews || []);
    } catch (err: any) {
      setError(err.message || 'Network error loading reviews.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  const handleToggleApprove = async (rev: ReviewItem) => {
    const nextApproved = rev.status !== 'APPROVED';
    try {
      const res = await fetch('/api/admin/reviews', {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ id: rev.id, isApproved: nextApproved })
      });
      if (res.ok) await fetchReviews();
    } catch (_) {}
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Permanently delete this review?')) return;
    try {
      const res = await fetch(`/api/admin/reviews?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: getHeaders()
      });
      if (res.ok) await fetchReviews();
    } catch (_) {}
  };

  const filtered = reviews.filter((r) => {
    const matchesSearch =
      !search.trim() ||
      r.customerName.toLowerCase().includes(search.toLowerCase()) ||
      r.productName.toLowerCase().includes(search.toLowerCase()) ||
      r.comment.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || r.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-black text-neutral-900 tracking-tight flex items-center gap-2">
            <Star className="w-5 h-5 text-[#FFC107]" /> Customer Review Moderation
          </h2>
          <p className="text-xs text-neutral-500 font-medium">
            Approve, hide, or remove genuine customer product reviews.
          </p>
        </div>

        <button
          onClick={fetchReviews}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-secondary border border-neutral-200 text-xs font-bold text-neutral-700 hover:bg-neutral-50"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh Reviews
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="glass-primary p-4 rounded-2xl border border-neutral-200/90 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by customer, product, or comment..."
            className="w-full pl-9 pr-4 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs outline-none focus:border-amber-400"
          />
        </div>

        <div className="flex items-center gap-1 bg-neutral-100 p-1 rounded-xl text-xs font-bold text-neutral-600 shrink-0">
          {['ALL', 'APPROVED', 'HIDDEN'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg capitalize ${
                statusFilter === st ? 'bg-white text-neutral-900 shadow-2xs' : 'hover:text-neutral-900'
              }`}
            >
              {st.toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="glass-primary p-12 rounded-2xl border border-neutral-200 text-center text-xs text-neutral-400">
          Loading customer reviews...
        </div>
      ) : filtered.length === 0 ? (
        <div className="glass-primary p-12 rounded-2xl border border-neutral-200 text-center text-xs text-neutral-500">
          No customer reviews found yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((rev) => (
            <div
              key={rev.id}
              className="glass-primary p-5 rounded-2xl border border-neutral-200/90 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div>
                    <div className="font-bold text-xs text-neutral-900 flex items-center gap-2">
                      <span>{rev.customerName}</span>
                      <span className="text-[10px] text-neutral-400 font-mono">
                        {new Date(rev.date).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="text-[11px] text-neutral-500 mt-0.5">
                      {rev.productName} • <span className="font-semibold text-neutral-700">{rev.vendorName}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-0.5 text-amber-500 font-bold text-xs">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <span key={i} className={i < rev.rating ? 'text-amber-500' : 'text-neutral-200'}>
                        ★
                      </span>
                    ))}
                  </div>
                </div>

                <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-100 text-xs text-neutral-700 my-3 italic">
                  &ldquo;{rev.comment}&rdquo;
                </div>
              </div>

              <div className="pt-3 border-t border-neutral-100 flex items-center justify-between">
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                    rev.status === 'APPROVED'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-neutral-100 text-neutral-600 border-neutral-300'
                  }`}
                >
                  {rev.status}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleToggleApprove(rev)}
                    className="px-2.5 py-1 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-700 text-[11px] font-bold inline-flex items-center gap-1"
                  >
                    {rev.status === 'APPROVED' ? <EyeOff size={13} /> : <CheckCircle2 size={13} />}
                    <span>{rev.status === 'APPROVED' ? 'Hide' : 'Approve'}</span>
                  </button>
                  <button
                    onClick={() => handleDelete(rev.id)}
                    className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-rose-50"
                    title="Delete Review"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
