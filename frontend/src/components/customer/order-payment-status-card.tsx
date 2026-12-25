'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  Copy,
  Check,
  Send,
  ShieldCheck,
  Banknote,
  Loader2
} from 'lucide-react';

interface OrderPaymentStatusCardProps {
  orderId: string;
}

export default function OrderPaymentStatusCard({ orderId }: OrderPaymentStatusCardProps) {
  const [loading, setLoading] = useState(true);
  const [submission, setSubmission] = useState<any | null>(null);
  const [codCollection, setCodCollection] = useState<any | null>(null);
  const [orderTotal, setOrderTotal] = useState<number>(0);
  const [copied, setCopied] = useState(false);

  const [senderNumber, setSenderNumber] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [amountSent, setAmountSent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const fetchStatus = useCallback(async () => {
    const token =
      typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null;
    if (!token || !orderId) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/payment-submission`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store'
      });
      if (!res.ok) return;
      const data = await res.json();
      setSubmission(data.submission || null);
      setCodCollection(data.codCollection || null);
      setOrderTotal(Number(data.orderTotal || 0));
      if (data.submission) {
        setSenderNumber(data.submission.senderAccountNumber || '');
        setTransactionId(data.submission.transactionId || '');
        setAmountSent(
          String(data.submission.amountSent || data.submission.snapshotOrderAmount || data.orderTotal || '')
        );
      }
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const handleCopy = (text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const token =
      typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null;
    if (!token) return;

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/payment-submission`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          senderAccountNumber: senderNumber.trim(),
          transactionId: transactionId.trim(),
          amountSent: Number(amountSent)
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit payment details.');
      setFeedback({ type: 'ok', text: data.message });
      await fetchStatus();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="p-5 rounded-2xl bg-white border border-neutral-200 flex items-center gap-2 text-xs text-neutral-500">
        <Loader2 size={14} className="animate-spin text-amber-500" />
        <span>Loading payment verification status...</span>
      </div>
    );
  }

  if (!submission && !codCollection) return null;

  if (codCollection && !submission) {
    return (
      <div className="p-5 rounded-2xl bg-white border border-neutral-200 shadow-xs space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <h3 className="font-black text-neutral-900 flex items-center gap-1.5">
            <Banknote size={16} className="text-amber-600" /> Cash on Delivery Payment
          </h3>
          <span
            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
              codCollection.collectionStatus === 'COLLECTED' || codCollection.collectionStatus === 'RECONCILED'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            {codCollection.collectionStatus}
          </span>
        </div>
        <div className="flex justify-between text-neutral-600">
          <span>Amount Due on Delivery:</span>
          <strong className="text-neutral-900">৳{Number(codCollection.amountDue).toLocaleString()}</strong>
        </div>
        <div className="flex justify-between text-neutral-600">
          <span>Amount Collected:</span>
          <strong className="text-emerald-700">৳{Number(codCollection.amountCollected).toLocaleString()}</strong>
        </div>
      </div>
    );
  }

  const statusLabels: Record<string, { label: string; cls: string }> = {
    AWAITING_PAYMENT: { label: 'Awaiting Payment', cls: 'bg-neutral-100 text-neutral-700 border-neutral-300' },
    SUBMITTED: { label: 'Submitted (Pending Verification)', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
    UNDER_VERIFICATION: { label: 'Under Verification', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
    APPROVED: { label: 'Approved / Paid', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    REJECTED: { label: 'Rejected — Resubmission Required', cls: 'bg-rose-50 text-rose-700 border-rose-200' }
  };
  const badge = statusLabels[submission.status] || statusLabels.AWAITING_PAYMENT;
  const canSubmit = submission.status === 'AWAITING_PAYMENT' || submission.status === 'REJECTED';

  return (
    <div className="p-5 rounded-2xl bg-white border border-neutral-200 shadow-xs space-y-4 text-xs text-left">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-neutral-100">
        <div className="flex items-center gap-2">
          <ShieldCheck size={16} className="text-amber-600" />
          <h3 className="font-black text-neutral-900">
            Manual Payment — {submission.snapshotMethodName} ({submission.snapshotProvider})
          </h3>
        </div>
        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${badge.cls}`}>
          {badge.label}
        </span>
      </div>

      {/* Immutable Receiving Account Snapshot */}
      <div className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-200/80 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-neutral-600">Receiving Number ({submission.snapshotAccountType || 'Manual'}):</span>
          <div className="flex items-center gap-1.5">
            <span className="font-mono font-black text-sm text-neutral-900">
              {submission.snapshotAccountNumber || 'N/A'}
            </span>
            {submission.snapshotAccountNumber && (
              <button
                type="button"
                onClick={() => handleCopy(submission.snapshotAccountNumber)}
                className="px-2 py-1 rounded-lg bg-white border border-amber-300 text-amber-800 font-bold text-[10px] inline-flex items-center gap-1 hover:bg-amber-100"
              >
                {copied ? <Check size={11} /> : <Copy size={11} />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            )}
          </div>
        </div>
        {submission.snapshotAccountHolder && (
          <div className="flex justify-between">
            <span className="text-neutral-600">Account Holder:</span>
            <strong className="text-neutral-900">{submission.snapshotAccountHolder}</strong>
          </div>
        )}
        <div className="flex justify-between">
          <span className="text-neutral-600">Order Payable Amount:</span>
          <strong className="text-neutral-900 font-mono">
            ৳{Number(submission.snapshotOrderAmount || orderTotal).toLocaleString()}
          </strong>
        </div>
        <div className="flex justify-between">
          <span className="text-neutral-600">Payment Reference:</span>
          <strong className="font-mono text-amber-800">{submission.paymentReference}</strong>
        </div>
      </div>

      {submission.status === 'REJECTED' && submission.rejectionReason && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-semibold flex items-start gap-2">
          <AlertCircle size={15} className="shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">Previous Submission Rejected</div>
            <div>{submission.rejectionReason}</div>
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`p-3 rounded-xl border font-semibold ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {canSubmit ? (
        <form onSubmit={handleSubmitPayment} className="space-y-3">
          <p className="text-[11px] text-neutral-600">
            After completing your transfer to the receiving account above, submit your Sender Number and Transaction ID below for administrator verification.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block font-bold text-neutral-700 mb-1">Sender Number *</label>
              <input
                type="text"
                required
                placeholder="01XXXXXXXXX"
                value={senderNumber}
                onChange={(e) => setSenderNumber(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-neutral-50 border border-neutral-200 font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-neutral-700 mb-1">Transaction ID *</label>
              <input
                type="text"
                required
                placeholder="e.g. TrxID / Ref"
                value={transactionId}
                onChange={(e) => setTransactionId(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-neutral-50 border border-neutral-200 font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-neutral-700 mb-1">Amount Sent (BDT) *</label>
              <input
                type="number"
                step="0.01"
                required
                value={amountSent}
                onChange={(e) => setAmountSent(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-neutral-50 border border-neutral-200 font-mono font-bold"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-neutral-900 hover:bg-black text-[#FFC107] font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            <Send size={13} />
            <span>
              {submitting
                ? 'Submitting...'
                : submission.status === 'REJECTED'
                  ? 'Resubmit Payment Proof'
                  : 'Submit Payment Confirmation'}
            </span>
          </button>
        </form>
      ) : (
        <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div>
            <span className="text-neutral-500 block">Sender Number</span>
            <strong className="font-mono text-neutral-900">{submission.senderAccountNumber || '—'}</strong>
          </div>
          <div>
            <span className="text-neutral-500 block">Transaction ID</span>
            <strong className="font-mono text-neutral-900">{submission.transactionId || '—'}</strong>
          </div>
          <div>
            <span className="text-neutral-500 block">Amount Submitted</span>
            <strong className="font-mono text-neutral-900">
              {submission.amountSent ? `৳${Number(submission.amountSent).toLocaleString()}` : '—'}
            </strong>
          </div>
          {submission.status !== 'APPROVED' && (
            <div className="sm:col-span-3 pt-1 text-[11px] text-amber-800 flex items-center gap-1.5">
              <Clock size={12} />
              <span>Your submission is queued for manual verification by our finance team.</span>
            </div>
          )}
          {submission.status === 'APPROVED' && (
            <div className="sm:col-span-3 pt-1 text-[11px] text-emerald-700 font-bold flex items-center gap-1.5">
              <CheckCircle2 size={12} />
              <span>Payment verified and approved.</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
