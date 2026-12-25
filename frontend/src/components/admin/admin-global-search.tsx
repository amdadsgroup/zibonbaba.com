'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  X,
  Store,
  User,
  Package,
  ShoppingCart,
  ArrowRight,
  CornerDownLeft,
  CreditCard,
  Headphones,
  Globe,
  Layers,
  LucideIcon
} from 'lucide-react';
import { AdminModule } from './types';

interface SearchResultItem {
  id: string;
  title: string;
  subtitle: string;
  module: AdminModule;
  href?: string;
}

interface AdminGlobalSearchProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (module: AdminModule) => void;
}

export default function AdminGlobalSearch({ isOpen, onClose, onNavigate }: AdminGlobalSearchProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{
    users: SearchResultItem[];
    stores: SearchResultItem[];
    products: SearchResultItem[];
    orders: SearchResultItem[];
    payments: SearchResultItem[];
    tickets: SearchResultItem[];
  }>({
    users: [],
    stores: [],
    products: [],
    orders: [],
    payments: [],
    tickets: []
  });
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!query.trim() || query.trim().length < 2 || !isOpen) {
      setResults({ users: [], stores: [], products: [], orders: [], payments: [], tickets: [] });
      return;
    }

    const timer = setTimeout(async () => {
      setIsLoading(true);
      try {
        const token = localStorage.getItem('zibonbaba_token');
        const res = await fetch(`/api/admin/search?q=${encodeURIComponent(query.trim())}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {}
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.results) {
            setResults(data.results);
          }
        }
      } catch (err) {
        console.error('Global search error:', err);
      } finally {
        setIsLoading(false);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [query, isOpen]);

  if (!isOpen) return null;

  const totalResults =
    results.users.length +
    results.stores.length +
    results.products.length +
    results.orders.length +
    results.payments.length +
    results.tickets.length;

  const handleSelectItem = (item: SearchResultItem) => {
    onClose();
    if (item.href) {
      router.push(item.href);
    } else {
      onNavigate(item.module);
    }
  };

  const renderGroup = (
    title: string,
    Icon: LucideIcon,
    items: SearchResultItem[]
  ) => {
    if (!items.length) return null;
    return (
      <div>
        <div className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider px-2 mb-1.5 flex items-center gap-1.5">
          <Icon size={12} /> {title} ({items.length})
        </div>
        <div className="space-y-1">
          {items.map((item) => (
            <button
              key={item.id}
              onClick={() => handleSelectItem(item)}
              className="w-full text-left flex items-center justify-between p-2 rounded-lg hover:bg-neutral-50 transition-colors group"
            >
              <div className="min-w-0 pr-3">
                <div className="text-xs font-semibold text-neutral-800 group-hover:text-amber-600 transition-colors truncate">
                  {item.title}
                </div>
                <div className="text-[11px] text-neutral-500 truncate">{item.subtitle}</div>
              </div>
              <ArrowRight
                size={14}
                className="text-neutral-300 group-hover:text-neutral-600 transition-colors shrink-0"
              />
            </button>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-20 px-4 bg-black/55 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl glass-primary rounded-2xl shadow-2xl border border-neutral-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Bar */}
        <div className="flex items-center px-4 py-3.5 border-b border-neutral-100 gap-3">
          <Search size={20} className="text-neutral-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search users, sellers, riders, products, orders, transactions, tickets..."
            className="flex-1 text-sm bg-transparent outline-none placeholder:text-neutral-400 text-neutral-800 font-medium"
          />
          {query && (
            <button onClick={() => setQuery('')} className="text-neutral-400 hover:text-neutral-600 p-1">
              <X size={16} />
            </button>
          )}
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-neutral-100 text-neutral-500 border border-neutral-200">
            ESC
          </span>
        </div>

        {/* Results Container */}
        <div className="max-h-96 overflow-y-auto p-3">
          {isLoading ? (
            <div className="py-10 text-center text-xs text-neutral-400">
              Searching live database records...
            </div>
          ) : query.trim().length >= 2 && totalResults === 0 ? (
            <div className="py-10 text-center text-xs text-neutral-400">
              No matching records found for &ldquo;{query}&rdquo;
            </div>
          ) : query.trim().length < 2 ? (
            <div className="py-4 px-3">
              <p className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-2">
                Quick Navigation
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  { name: 'All Accounts & Staff', module: 'admin-users' as AdminModule, icon: User },
                  { name: 'Roles & Permissions', module: 'roles' as AdminModule, icon: Layers },
                  { name: 'Vendors & Stores', module: 'vendors' as AdminModule, icon: Store },
                  { name: 'Products & Approval', module: 'products' as AdminModule, icon: Package },
                  { name: 'Orders & Fulfillment', module: 'orders' as AdminModule, icon: ShoppingCart },
                  { name: 'Payments & Payouts', module: 'payments' as AdminModule, icon: CreditCard },
                  { name: 'Support & Tickets', module: 'support' as AdminModule, icon: Headphones },
                  { name: 'Website CMS & Pages', module: 'cms' as AdminModule, icon: Globe }
                ].map((item) => (
                  <button
                    key={item.module}
                    onClick={() => {
                      onNavigate(item.module);
                      onClose();
                    }}
                    className="flex items-center gap-2.5 p-2.5 rounded-xl hover:bg-neutral-50 border border-transparent hover:border-neutral-200 transition-all text-neutral-700 text-left font-medium"
                  >
                    <item.icon size={16} className="text-[#FFB800]" />
                    <span>{item.name}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {renderGroup('Users & Accounts', User, results.users)}
              {renderGroup('Stores & Sellers', Store, results.stores)}
              {renderGroup('Products', Package, results.products)}
              {renderGroup('Orders', ShoppingCart, results.orders)}
              {renderGroup('Payments & Transactions', CreditCard, results.payments)}
              {renderGroup('Support Tickets', Headphones, results.tickets)}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2 bg-neutral-50 border-t border-neutral-100 flex items-center justify-between text-[11px] text-neutral-400">
          <span>Server-authorized search across 6 live database entities</span>
          <div className="flex items-center gap-1">
            <CornerDownLeft size={12} />
            <span>Select</span>
          </div>
        </div>
      </div>
    </div>
  );
}
