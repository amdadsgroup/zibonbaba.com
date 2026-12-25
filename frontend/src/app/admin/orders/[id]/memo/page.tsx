'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Download,
  Printer,
  Loader2,
  AlertCircle,
  FileText
} from 'lucide-react';
import OrderMemoDocument from '@/components/admin/order-memo-document';
import type { OrderMemoData } from '@/lib/services/orderMemoService';
import { isNonCustomerRole } from '@/utils/roleRoutes';

export default function AdminOrderMemoPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const orderId = params?.id || '';
  const autoPrint = searchParams.get('autoprint') === '1';

  const [memo, setMemo] = useState<OrderMemoData | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasTriggeredAutoPrint = useRef(false);

  const getToken = useCallback(() => {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('zibonbaba_token');
  }, []);

  useEffect(() => {
    const token = getToken();
    const storedUser = typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_user') : null;
    let role: string | null = null;
    if (storedUser) {
      try {
        role = JSON.parse(storedUser)?.role || null;
      } catch {
        role = null;
      }
    }

    if (!token || !isNonCustomerRole(role)) {
      router.replace('/admin/login');
      return;
    }

    if (!orderId) {
      setError('Invalid order ID.');
      setLoading(false);
      return;
    }

    let cancelled = false;
    async function loadMemo() {
      try {
        setLoading(true);
        setError(null);
        const query = autoPrint ? '?trackPrint=1' : '';
        const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/memo${query}`, {
          headers: {
            Authorization: `Bearer ${token}`
          },
          cache: 'no-store'
        });

        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.memo) {
          throw new Error(data?.error || `Failed to load order memo (${res.status})`);
        }

        if (!cancelled) {
          setMemo(data.memo);
          document.title = `Zibonbaba Memo - ${data.memo.order.shortCode} (${data.memo.memoNumber})`;
        }
      } catch (err: any) {
        if (!cancelled) {
          setError(err?.message || 'Unable to load order memo.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadMemo();
    return () => {
      cancelled = true;
    };
  }, [orderId, autoPrint, getToken, router]);

  // Trigger browser native print once memo is rendered when ?autoprint=1
  useEffect(() => {
    if (autoPrint && memo && !loading && !hasTriggeredAutoPrint.current) {
      hasTriggeredAutoPrint.current = true;
      const timer = setTimeout(() => {
        window.print();
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [autoPrint, memo, loading]);

  const handlePrint = async () => {
    const token = getToken();
    if (token && orderId) {
      fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/memo?trackPrint=1`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store'
      }).catch(() => {});
    }
    window.print();
  };

  const handleDownloadPdf = async () => {
    const token = getToken();
    if (!token || !orderId) return;

    try {
      setDownloading(true);
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/memo/pdf`, {
        headers: {
          Authorization: `Bearer ${token}`
        },
        cache: 'no-store'
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(errData?.error || 'Failed to generate PDF');
      }

      const blob = await res.blob();
      const safeOrderId = orderId.replace(/[^a-zA-Z0-9_-]/g, '');
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Zibonbaba-Memo-${safeOrderId}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err: any) {
      alert(err?.message || 'Unable to download PDF memo.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="min-h-screen bg-neutral-100 print:bg-white py-6 px-4 sm:px-6 print:p-0">
      {/* Admin Action Toolbar (Hidden when printing) */}
      <div className="no-print print:hidden max-w-[210mm] mx-auto mb-5 bg-white border border-neutral-200 rounded-2xl px-4 py-3 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/admin?tab=orders"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-neutral-200 bg-neutral-50 hover:bg-neutral-100 text-xs font-bold text-neutral-700 transition-colors"
          >
            <ArrowLeft size={14} />
            <span>Back to Orders</span>
          </Link>
          <div className="hidden sm:flex items-center gap-2 text-xs text-neutral-500">
            <FileText size={14} className="text-amber-600" />
            <span className="font-semibold text-neutral-800">
              {memo ? `Memo ${memo.memoNumber}` : 'Order Memo'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={!memo || downloading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 disabled:opacity-50 text-xs font-bold text-neutral-800 transition-colors"
          >
            {downloading ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
            <span>{downloading ? 'Generating PDF...' : 'Download PDF'}</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            disabled={!memo}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-neutral-900 hover:bg-black disabled:opacity-50 text-[#FFC107] text-xs font-bold shadow-xs transition-colors"
          >
            <Printer size={14} />
            <span>Print Memo</span>
          </button>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="max-w-[210mm] mx-auto bg-white border border-neutral-200 rounded-2xl p-16 flex flex-col items-center justify-center gap-3 text-neutral-500">
          <Loader2 size={28} className="animate-spin text-amber-500" />
          <p className="text-sm font-semibold">Loading order memo...</p>
        </div>
      ) : error ? (
        <div className="max-w-[210mm] mx-auto bg-white border border-rose-200 rounded-2xl p-10 flex flex-col items-center justify-center gap-3 text-center">
          <AlertCircle size={28} className="text-rose-600" />
          <h2 className="text-base font-bold text-neutral-900">Unable to Open Order Memo</h2>
          <p className="text-xs text-neutral-600 max-w-md">{error}</p>
          <Link
            href="/admin?tab=orders"
            className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-neutral-900 text-white text-xs font-bold"
          >
            <ArrowLeft size={14} />
            <span>Return to Order Management</span>
          </Link>
        </div>
      ) : memo ? (
        <OrderMemoDocument memo={memo} />
      ) : null}
    </div>
  );
}
