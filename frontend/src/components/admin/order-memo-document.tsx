'use client';

import React from 'react';
import type { OrderMemoData } from '@/lib/services/orderMemoService';

interface OrderMemoDocumentProps {
  memo: OrderMemoData;
}

function formatMoney(amount: number, symbol = '৳') {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${symbol}${safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  } catch {
    return iso;
  }
}

export default function OrderMemoDocument({ memo }: OrderMemoDocumentProps) {
  const sym = memo.financials.currencySymbol || '৳';

  const paymentStatusStyle =
    memo.financials.paymentStatus === 'PAID'
      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
      : memo.financials.paymentStatus === 'FAILED'
        ? 'bg-rose-50 text-rose-800 border-rose-200'
        : memo.financials.paymentStatus === 'REFUNDED'
          ? 'bg-orange-50 text-orange-800 border-orange-200'
          : 'bg-amber-50 text-amber-800 border-amber-200';

  return (
    <article
      id="zibonbaba-order-memo"
      className="memo-sheet bg-white text-neutral-900 w-full max-w-[210mm] mx-auto border border-neutral-200 shadow-sm print:border-0 print:shadow-none print:max-w-none print:w-full"
    >
      {/* Top Brand Accent Strip */}
      <div className="h-1.5 w-full bg-[#F59E0B] print:bg-[#F59E0B]" />

      <div className="p-6 sm:p-8 md:p-10 print:p-0 print:pt-4 space-y-6">
        {/* Header: Business Info & Memo Metadata */}
        <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 pb-6 border-b border-neutral-200">
          {/* Business Identity */}
          <div className="flex items-start gap-3.5">
            <img
              src={memo.business.logoPath || '/icon.svg'}
              alt={`${memo.business.name} Logo`}
              className="w-12 h-12 rounded-xl object-contain shrink-0 border border-neutral-200 bg-white"
            />
            <div className="space-y-1">
              <h1 className="text-xl font-black tracking-tight text-neutral-900 leading-none">
                {memo.business.name}
              </h1>
              <p className="text-xs text-neutral-600">
                Phone: <span className="font-semibold text-neutral-800">{memo.business.phone}</span>
                {' · '}
                Email: <span className="font-semibold text-neutral-800">{memo.business.email}</span>
              </p>
              <p className="text-xs text-neutral-500">{memo.business.website}</p>
              {memo.business.address && (
                <p className="text-xs text-neutral-600 max-w-xs">{memo.business.address}</p>
              )}
            </div>
          </div>

          {/* Document Heading & Memo Details */}
          <div className="sm:text-right space-y-1.5">
            <div className="inline-block text-xs font-black uppercase tracking-[0.18em] text-neutral-900 border-b-2 border-[#F59E0B] pb-0.5">
              Order Memo / Invoice
            </div>
            <dl className="text-xs space-y-1 pt-1">
              <div className="flex sm:justify-end gap-2">
                <dt className="text-neutral-500">Memo No:</dt>
                <dd className="font-mono font-bold text-neutral-900">{memo.memoNumber}</dd>
              </div>
              <div className="flex sm:justify-end gap-2">
                <dt className="text-neutral-500">Order ID:</dt>
                <dd className="font-mono font-bold text-neutral-900">{memo.order.shortCode}</dd>
              </div>
              <div className="flex sm:justify-end gap-2">
                <dt className="text-neutral-500">Order Date:</dt>
                <dd className="font-semibold text-neutral-800">{formatDate(memo.order.createdAt)}</dd>
              </div>
              <div className="flex sm:justify-end gap-2">
                <dt className="text-neutral-500">Memo Date:</dt>
                <dd className="font-semibold text-neutral-800">{formatDate(memo.memoGeneratedAt)}</dd>
              </div>
              <div className="flex sm:justify-end items-center gap-2 pt-0.5">
                <dt className="text-neutral-500">Order Status:</dt>
                <dd className="inline-flex items-center px-2 py-0.5 rounded border border-neutral-300 bg-neutral-50 text-[11px] font-bold uppercase text-neutral-900">
                  {memo.order.status}
                </dd>
              </div>
            </dl>
          </div>
        </header>

        {/* Customer & Delivery Information */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-lg border border-neutral-200 p-4 space-y-1.5">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
              Customer Information
            </h2>
            <p className="text-sm font-bold text-neutral-900">{memo.customer.name}</p>
            {memo.customer.phone && (
              <p className="text-xs text-neutral-700">
                Phone: <span className="font-mono font-semibold">{memo.customer.phone}</span>
              </p>
            )}
            {memo.customer.email && (
              <p className="text-xs text-neutral-600">Email: {memo.customer.email}</p>
            )}
            <p className="text-xs text-neutral-700 pt-0.5">
              <span className="text-neutral-500">Address: </span>
              {memo.customer.customerAddress || 'Not provided on customer profile'}
            </p>
          </div>

          <div className="rounded-lg border border-neutral-200 p-4 space-y-1.5">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
              Delivery &amp; Fulfillment
            </h2>
            <p className="text-xs text-neutral-700">
              <span className="text-neutral-500">
                {memo.customer.isDeliveryAddressDifferent ? 'Delivery Address: ' : 'Shipping Address: '}
              </span>
              <span className="font-medium text-neutral-900">
                {memo.customer.deliveryAddress || 'Same as customer / Not specified'}
              </span>
            </p>
            <p className="text-xs text-neutral-700">
              <span className="text-neutral-500">Fulfillment Store: </span>
              <span className="font-semibold text-neutral-900">{memo.order.storeName}</span>
            </p>
            {memo.order.branchName && (
              <p className="text-xs text-neutral-700">
                <span className="text-neutral-500">Branch: </span>
                <span className="font-medium text-neutral-800">{memo.order.branchName}</span>
              </p>
            )}
            <p className="text-[11px] text-neutral-500 font-mono break-all pt-0.5">
              Channel: {memo.order.source} · Ref: {memo.order.id}
            </p>
          </div>
        </section>

        {/* Product Details Table */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-700">
              Product Details ({memo.items.length} {memo.items.length === 1 ? 'Item' : 'Items'})
            </h2>
          </div>

          <div className="overflow-x-auto border border-neutral-200 rounded-lg print:overflow-visible">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-neutral-100 border-b border-neutral-200 text-[11px] font-bold uppercase tracking-wider text-neutral-700">
                  <th className="py-2.5 px-3 w-10">#</th>
                  <th className="py-2.5 px-3">Product</th>
                  <th className="py-2.5 px-3 w-36">SKU</th>
                  <th className="py-2.5 px-3 text-right w-20">Qty</th>
                  <th className="py-2.5 px-3 text-right w-28">Unit Price</th>
                  <th className="py-2.5 px-3 text-right w-28">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {memo.items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 px-3 text-center text-neutral-500">
                      No product items recorded on this order.
                    </td>
                  </tr>
                ) : (
                  memo.items.map((item, idx) => (
                    <tr
                      key={item.id}
                      className="even:bg-neutral-50/50 break-inside-avoid"
                    >
                      <td className="py-2.5 px-3 text-neutral-500 align-top font-mono">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3 align-top">
                        <div className="font-semibold text-neutral-900 leading-snug">
                          {item.productName}
                        </div>
                        {item.variantSummary && (
                          <div className="text-[11px] text-neutral-500 mt-0.5">
                            {item.variantSummary}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 align-top font-mono text-[11px] text-neutral-600 break-all">
                        {item.sku}
                      </td>
                      <td className="py-2.5 px-3 align-top text-right font-bold text-neutral-900">
                        {item.quantity}
                      </td>
                      <td className="py-2.5 px-3 align-top text-right font-mono text-neutral-800 whitespace-nowrap">
                        {formatMoney(item.unitPrice, sym)}
                      </td>
                      <td className="py-2.5 px-3 align-top text-right font-mono font-bold text-neutral-900 whitespace-nowrap">
                        {formatMoney(item.lineTotal, sym)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Financial & Payment Summary */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 break-inside-avoid">
          {/* Payment Details */}
          <div className="rounded-lg border border-neutral-200 p-4 flex flex-col justify-between space-y-3">
            <div className="space-y-2">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                Payment Summary
              </h2>
              <dl className="text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <dt className="text-neutral-600">Payment Method</dt>
                  <dd className="font-mono font-bold text-neutral-900">
                    {memo.financials.paymentMethod}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-neutral-600">Payment Status</dt>
                  <dd>
                    <span
                      className={`inline-flex px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${paymentStatusStyle}`}
                    >
                      {memo.financials.paymentStatus.replace('_', ' ')}
                    </span>
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-neutral-600">Amount Paid</dt>
                  <dd className="font-mono font-semibold text-neutral-900">
                    {formatMoney(memo.financials.amountPaid, sym)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-neutral-600">Outstanding Balance</dt>
                  <dd
                    className={`font-mono font-bold ${
                      memo.financials.outstandingBalance > 0
                        ? 'text-amber-700'
                        : 'text-emerald-700'
                    }`}
                  >
                    {formatMoney(memo.financials.outstandingBalance, sym)}
                  </dd>
                </div>
              </dl>
            </div>

            <p className="text-[10px] text-neutral-500 leading-relaxed pt-2 border-t border-neutral-100">
              This memo is generated from saved order and payment records. Generating or printing
              this document does not constitute payment confirmation unless Payment Status is PAID.
            </p>
          </div>

          {/* Totals Breakdown */}
          <div className="rounded-lg border border-neutral-200 p-4 flex flex-col justify-between space-y-3">
            <div className="space-y-2">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                Financial Summary
              </h2>
              <dl className="text-xs space-y-1.5">
                <div className="flex items-center justify-between text-neutral-700">
                  <dt>Subtotal</dt>
                  <dd className="font-mono font-semibold text-neutral-900">
                    {formatMoney(memo.financials.subTotal, sym)}
                  </dd>
                </div>
                {memo.financials.discount > 0 && (
                  <div className="flex items-center justify-between text-emerald-700">
                    <dt>Discount</dt>
                    <dd className="font-mono font-semibold">
                      - {formatMoney(memo.financials.discount, sym)}
                    </dd>
                  </div>
                )}
                <div className="flex items-center justify-between text-neutral-700">
                  <dt>Delivery Charge</dt>
                  <dd className="font-mono font-semibold text-neutral-900">
                    {formatMoney(memo.financials.deliveryCharge, sym)}
                  </dd>
                </div>
                {memo.financials.tax > 0 && (
                  <div className="flex items-center justify-between text-neutral-700">
                    <dt>Tax / VAT</dt>
                    <dd className="font-mono font-semibold text-neutral-900">
                      {formatMoney(memo.financials.tax, sym)}
                    </dd>
                  </div>
                )}
                {Math.abs(memo.financials.otherCharges) >= 0.01 && (
                  <div className="flex items-center justify-between text-neutral-700">
                    <dt>Other Charges</dt>
                    <dd className="font-mono font-semibold text-neutral-900">
                      {formatMoney(memo.financials.otherCharges, sym)}
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            <div className="pt-3 border-t-2 border-neutral-900 flex items-center justify-between">
              <span className="text-sm font-black uppercase tracking-wide text-neutral-900">
                Grand Total
              </span>
              <span className="text-lg font-black font-mono text-neutral-900">
                {formatMoney(memo.financials.grandTotal, sym)}
              </span>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="pt-4 border-t border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-neutral-500">
          <div>
            Thank you for ordering with <span className="font-semibold text-neutral-700">{memo.business.name}</span>.
            Customer Care: {memo.business.phone} ({memo.business.supportHours})
          </div>
          <div className="font-mono text-neutral-600">
            Memo {memo.memoNumber}
          </div>
        </footer>
      </div>
    </article>
  );
}
