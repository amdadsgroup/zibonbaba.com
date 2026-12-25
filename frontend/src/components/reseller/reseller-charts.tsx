'use client';

import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar
} from 'recharts';

export function ResellerTrendsAreaChart({ data }: { data: any[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data}>
        <defs>
          <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#FFC107" stopOpacity={0.4} />
            <stop offset="95%" stopColor="#FFC107" stopOpacity={0.0} />
          </linearGradient>
          <linearGradient id="colorProfit" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#34D399" stopOpacity={0.4} />
            <stop offset="95%" stopColor="#34D399" stopOpacity={0.0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#374151" opacity={0.5} />
        <XAxis dataKey="month" stroke="#9CA3AF" fontSize={11} />
        <YAxis stroke="#9CA3AF" fontSize={11} />
        <Tooltip
          contentStyle={{
            backgroundColor: '#111827',
            border: '1px solid #374151',
            borderRadius: '12px',
            color: '#fff'
          }}
        />
        <Area
          type="monotone"
          dataKey="sales"
          stroke="#FFC107"
          strokeWidth={2}
          fillOpacity={1}
          fill="url(#colorSales)"
          name="Sales (৳)"
        />
        <Area
          type="monotone"
          dataKey="profit"
          stroke="#34D399"
          strokeWidth={2}
          fillOpacity={1}
          fill="url(#colorProfit)"
          name="Profit (৳)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function ResellerTimelineBarChart({ data }: { data: any[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="#374151" opacity={0.5} />
        <XAxis dataKey="date" stroke="#9CA3AF" fontSize={10} />
        <YAxis stroke="#9CA3AF" fontSize={10} />
        <Tooltip
          contentStyle={{
            backgroundColor: '#111827',
            border: '1px solid #374151',
            borderRadius: '12px',
            color: '#fff'
          }}
        />
        <Bar dataKey="sales" fill="#FFC107" name="Sales (৳)" radius={[4, 4, 0, 0]} />
        <Bar dataKey="profit" fill="#34D399" name="Profit (৳)" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
