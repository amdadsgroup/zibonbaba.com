'use client';

import React from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  AlertTriangle,
  Truck,
  Users,
  Download,
  ExternalLink
} from 'lucide-react';
import {
  GlassCard,
  GlassStatCard,
  GlassTable,
  GlassBadge,
  GlassButton,
  GlassEmptyState
} from '@/components/ui/glass';

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function DeliveryManagerAnalyticsModule({
  orders,
  riders
}: {
  orders: any[];
  riders: any[];
}) {
  const total = orders.length;
  const delivered = orders.filter((o) => o.status === 'DELIVERED').length;
  const failed = orders.filter((o) => o.status === 'FAILED').length;
  const returned = orders.filter((o) => o.status === 'RETURNED').length;
  const active = orders.filter((o) =>
    ['ASSIGNED', 'ACCEPTED', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'].includes(o.status)
  ).length;
  const completionRate = total > 0 ? Math.round((delivered / total) * 100) : 0;

  const exceptions = orders.filter((o) => o.status === 'FAILED' || o.status === 'RETURNED');
  const onlineRiders = riders.filter((r) => r.isOnline || r.availabilityStatus === 'ONLINE').length;

  const handleExportDispatchCsv = () => {
    downloadCsv(
      `zibonbaba-delivery-report-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Order ID', 'Status', 'District', 'Total (BDT)', 'Created At'],
      orders.map((o) => [
        o.id || o.orderId,
        o.status,
        o.district || o.shippingAddress || 'N/A',
        o.total ?? o.codAmount ?? 0,
        o.createdAt ? new Date(o.createdAt).toISOString().slice(0, 10) : ''
      ])
    );
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-[#1F2937]">Delivery Performance & Exceptions</h2>
          <p className="text-xs text-gray-500">
            Objective completion rates, failed/return exception queue, and live rider fleet utilization.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/admin/delivery-network">
            <GlassButton variant="secondary" className="text-xs">
              Zones & Pickups <ExternalLink className="w-3.5 h-3.5" />
            </GlassButton>
          </Link>
          <GlassButton variant="primary" onClick={handleExportDispatchCsv} className="text-xs">
            <Download className="w-3.5 h-3.5" /> Export Dispatch CSV
          </GlassButton>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <GlassStatCard
          label="Completion Rate"
          value={`${completionRate}%`}
          hint={`${delivered} of ${total} deliveries`}
          icon={<CheckCircle2 className="w-4 h-4 text-emerald-600" />}
        />
        <GlassStatCard
          label="Active In-Flight"
          value={active}
          hint="Assigned, picked up, or in transit"
          icon={<Truck className="w-4 h-4 text-blue-600" />}
        />
        <GlassStatCard
          label="Failed & Returns"
          value={failed + returned}
          hint={`${failed} failed · ${returned} returned`}
          icon={<AlertTriangle className="w-4 h-4 text-red-500" />}
        />
        <GlassStatCard
          label="Online Riders"
          value={`${onlineRiders} / ${riders.length}`}
          hint="Stationed fleet availability"
          icon={<Users className="w-4 h-4 text-amber-600" />}
        />
      </div>

      <GlassCard
        title={`Delivery Exceptions Queue (${exceptions.length})`}
        subtitle="Failed deliveries and return-to-origin orders requiring manager review."
      >
        {exceptions.length === 0 ? (
          <GlassEmptyState
            title="No Delivery Exceptions"
            description="There are currently no failed or returned deliveries in the queue."
            icon={<CheckCircle2 className="w-6 h-6 text-emerald-500" />}
          />
        ) : (
          <GlassTable>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-gray-200 text-left text-[11px] text-gray-500 uppercase">
                  <th className="py-3 px-4">Order ID</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Destination</th>
                  <th className="py-3 px-4">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {exceptions.map((ex) => (
                  <tr key={ex.id} className="hover:bg-white/60">
                    <td className="py-3 px-4 font-mono font-bold">{String(ex.id).slice(0, 10)}</td>
                    <td className="py-3 px-4"><GlassBadge tone="danger">{ex.status}</GlassBadge></td>
                    <td className="py-3 px-4 text-gray-600">{ex.shippingAddress || ex.district || '—'}</td>
                    <td className="py-3 px-4 font-bold">৳{Number(ex.total || 0).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </GlassTable>
        )}
      </GlassCard>
    </div>
  );
}
