'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Package,
  AlertTriangle,
  BoxSelect,
  CheckCircle2,
  XCircle,
  RefreshCw,
  AlertCircle
} from 'lucide-react';

interface ProductInventoryRow {
  id: string;
  name: string;
  sku: string;
  vendorName: string;
  categoryName: string;
  stock: number;
  status: string;
}

export default function WarehouseDashboard() {
  const [products, setProducts] = useState<ProductInventoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadInventory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null;
      const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
      const res = await fetch('/api/admin/products?limit=200', { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load warehouse inventory');
      setProducts(data.products || []);
    } catch (err: any) {
      setError(err.message || 'Unable to load warehouse stock records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  const totalUnits = products.reduce((sum, p) => sum + (p.stock || 0), 0);
  const lowStockItems = products.filter((p) => p.stock <= 10);

  return (
    <div className="min-h-screen zb-dashboard-bg p-6 font-sans text-[#1F2937]">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900">Warehouse Operations</h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              Live SKU inventory levels and low-stock alerts synced directly from PostgreSQL.
            </p>
          </div>
          <button
            onClick={loadInventory}
            className="inline-flex items-center gap-2 bg-white border border-gray-200 text-gray-700 px-3.5 py-2 rounded-xl text-xs font-bold hover:bg-gray-50 self-start sm:self-auto"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh Inventory
          </button>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between">
            <span className="flex items-center gap-2">
              <AlertCircle size={15} /> {error}
            </span>
            <button onClick={loadInventory} className="px-3 py-1 rounded-lg bg-rose-600 text-white font-bold">
              Retry
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="glass-primary rounded-2xl border border-gray-200 p-5 flex items-center gap-4">
            <div className="p-3 rounded-xl bg-purple-50 text-purple-600"><BoxSelect size={20} /></div>
            <div>
              <p className="text-2xl font-black text-gray-900">{loading ? '...' : products.length}</p>
              <p className="text-xs text-gray-500">Tracked SKUs</p>
            </div>
          </div>
          <div className="glass-primary rounded-2xl border border-gray-200 p-5 flex items-center gap-4">
            <div className="p-3 rounded-xl bg-emerald-50 text-emerald-600"><Package size={20} /></div>
            <div>
              <p className="text-2xl font-black text-gray-900">{loading ? '...' : totalUnits.toLocaleString()}</p>
              <p className="text-xs text-gray-500">Total Units In Stock</p>
            </div>
          </div>
          <div className="glass-primary rounded-2xl border border-gray-200 p-5 flex items-center gap-4">
            <div className="p-3 rounded-xl bg-rose-50 text-rose-600"><AlertTriangle size={20} /></div>
            <div>
              <p className="text-2xl font-black text-gray-900">{loading ? '...' : lowStockItems.length}</p>
              <p className="text-xs text-gray-500">Low Stock Alerts (&le;10)</p>
            </div>
          </div>
        </div>

        <div className="glass-primary rounded-2xl border border-gray-200 p-5">
          <h2 className="text-sm font-black text-gray-900 uppercase tracking-wider mb-4 flex items-center gap-2">
            <Package size={16} className="text-[#FFC107]" /> Live SKU Inventory
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-gray-200 text-gray-500 uppercase">
                  <th className="text-left py-2.5 px-2">SKU</th>
                  <th className="text-left py-2.5 px-2">Product</th>
                  <th className="text-left py-2.5 px-2">Store</th>
                  <th className="text-left py-2.5 px-2">Category</th>
                  <th className="text-right py-2.5 px-2">In Stock</th>
                  <th className="text-center py-2.5 px-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-gray-400">
                      Loading inventory...
                    </td>
                  </tr>
                ) : products.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-gray-400">
                      No inventory records found yet.
                    </td>
                  </tr>
                ) : (
                  products.map((item) => (
                    <tr key={item.id} className="hover:bg-white/60">
                      <td className="py-3 px-2 font-mono font-bold text-gray-600">{item.sku}</td>
                      <td className="py-3 px-2 font-semibold text-gray-900">{item.name}</td>
                      <td className="py-3 px-2 text-gray-600">{item.vendorName}</td>
                      <td className="py-3 px-2 text-gray-500">{item.categoryName}</td>
                      <td className="py-3 px-2 text-right font-black text-gray-900">{item.stock}</td>
                      <td className="py-3 px-2 text-center">
                        {item.stock > 10 ? (
                          <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full font-bold">
                            <CheckCircle2 size={11} /> OK
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 bg-rose-50 text-rose-700 px-2 py-0.5 rounded-full font-bold">
                            <XCircle size={11} /> Low
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
