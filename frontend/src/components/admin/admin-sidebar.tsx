'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard,
  Store,
  Users,
  Package,
  CheckCircle2,
  FolderTree,
  Tag,
  ShoppingCart,
  Star,
  CreditCard,
  Percent,
  RotateCcw,
  Megaphone,
  Ticket,
  Zap,
  Image as ImageIcon,
  Bell,
  BarChart3,
  UserCheck,
  ShieldAlert,
  FileText,
  Sliders,
  ChevronLeft,
  ChevronRight,
  Layers,
  Building2,
  Box,
  GitBranch,
  BookOpen,
  Truck,
  ShieldCheck,
  Activity,
  Share2,
  Bike,
  Search,
  LucideIcon
} from 'lucide-react';
import { AdminModule } from './types';

interface AdminSidebarProps {
  activeModule: AdminModule;
  onSelectModule: (module: AdminModule) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  pendingApprovalsCount?: number;
  pendingOrdersCount?: number;
}

interface NavItem {
  id: AdminModule;
  label: string;
  icon: LucideIcon;
  badge?: number | string;
  badgeColor?: string;
  href?: string;
}

interface NavGroup {
  group: string;
  items: NavItem[];
}

export default function AdminSidebar({
  activeModule,
  onSelectModule,
  isCollapsed,
  onToggleCollapse,
  pendingApprovalsCount = 0,
  pendingOrdersCount = 0
}: AdminSidebarProps) {
  const [navSearch, setNavSearch] = useState('');

  const navigationGroups: NavGroup[] = useMemo(
    () => [
      {
        group: 'Admin Overview',
        items: [
          { id: 'dashboard', label: 'Platform Overview', icon: LayoutDashboard },
          { id: 'dashboard', label: 'System Health', icon: Activity, href: '/admin/system-health' }
        ]
      },
      {
        group: 'User & Role Management',
        items: [
          { id: 'admin-users', label: 'All Accounts & Staff', icon: UserCheck },
          { id: 'customers', label: 'Customers', icon: Users },
          { id: 'vendors', label: 'Vendors & Stores', icon: Store },
          { id: 'resellers', label: 'Resellers', icon: Share2 },
          { id: 'delivery-men', label: 'Delivery Personnel', icon: Bike },
          { id: 'roles', label: 'Roles & Permissions', icon: Layers }
        ]
      },
      {
        group: 'Marketplace Management',
        items: [
          { id: 'products', label: 'Products Catalog', icon: Package },
          {
            id: 'product-approval',
            label: 'Product Approvals',
            icon: CheckCircle2,
            badge: pendingApprovalsCount > 0 ? pendingApprovalsCount : undefined,
            badgeColor: 'bg-amber-500 text-black'
          },
          { id: 'categories', label: 'Categories', icon: FolderTree },
          { id: 'brands', label: 'Brands', icon: Tag },
          { id: 'reviews', label: 'Reviews Moderation', icon: Star }
        ]
      },
      {
        group: 'Order & Delivery',
        items: [
          {
            id: 'orders',
            label: 'All Orders',
            icon: ShoppingCart,
            badge: pendingOrdersCount > 0 ? pendingOrdersCount : undefined,
            badgeColor: 'bg-blue-600 text-white'
          },
          { id: 'refunds', label: 'Refunds & Returns', icon: RotateCcw },
          { id: 'orders', label: 'Delivery Network', icon: Truck, href: '/admin/delivery-network' }
        ]
      },
      {
        group: 'Finance & Commission',
        items: [
          { id: 'payments', label: 'Payments & Payouts', icon: CreditCard },
          { id: 'commissions', label: 'Commissions', icon: Percent },
          { id: 'commissions', label: 'Hierarchy & Rates', icon: GitBranch, href: '/admin/hierarchy' },
          { id: 'payments', label: '8-Category Ledger', icon: BookOpen, href: '/admin/finance' },
          { id: 'reports', label: 'Reports & Analytics', icon: BarChart3 }
        ]
      },
      {
        group: 'Homepage & Content',
        items: [
          { id: 'banners', label: 'Homepage Banners', icon: ImageIcon },
          { id: 'campaigns', label: 'Campaigns', icon: Megaphone },
          { id: 'coupons', label: 'Coupons', icon: Ticket },
          { id: 'flash-sales', label: 'Flash Sales', icon: Zap },
          { id: 'notifications', label: 'Notifications', icon: Bell }
        ]
      },
      {
        group: 'Security & Settings',
        items: [
          { id: 'security', label: 'Identity & KYC', icon: ShieldCheck, href: '/admin/identity' },
          { id: 'audit', label: 'Audit Logs', icon: FileText },
          { id: 'security', label: 'Security Center', icon: ShieldAlert },
          { id: 'settings', label: 'Platform Settings', icon: Sliders }
        ]
      },
      {
        group: 'ERP & Operations',
        items: [
          { id: 'dashboard', label: 'ERP Management', icon: Building2, href: '/erp' },
          { id: 'orders', label: 'POS Terminal', icon: Box, href: '/erp/pos' }
        ]
      }
    ],
    [pendingApprovalsCount, pendingOrdersCount]
  );

  const filteredGroups = useMemo(() => {
    const q = navSearch.trim().toLowerCase();
    if (!q) return navigationGroups;
    return navigationGroups
      .map((grp) => ({
        ...grp,
        items: grp.items.filter(
          (it) =>
            it.label.toLowerCase().includes(q) || grp.group.toLowerCase().includes(q)
        )
      }))
      .filter((grp) => grp.items.length > 0);
  }, [navigationGroups, navSearch]);

  return (
    <aside
      className={`relative flex flex-col glass-nav border-r border-neutral-200/80 transition-all duration-300 z-30 select-none ${
        isCollapsed ? 'w-20' : 'w-64'
      } shrink-0 h-screen`}
    >
      {/* Brand Header */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-neutral-200/70 shrink-0">
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="w-9 h-9 rounded-xl bg-[#FFC107] flex items-center justify-center font-black text-neutral-900 text-lg shadow-sm shrink-0">
            Z
          </div>
          {!isCollapsed && (
            <div className="flex flex-col min-w-0">
              <span className="font-extrabold text-base tracking-tight text-neutral-900 truncate">
                Zibonbaba
              </span>
              <span className="text-[10px] uppercase tracking-wider font-bold text-amber-600">
                Unified Admin Panel
              </span>
            </div>
          )}
        </div>

        <button
          onClick={onToggleCollapse}
          className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 transition-colors"
          title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
        >
          {isCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
        </button>
      </div>

      {/* Searchable Sidebar Filter */}
      {!isCollapsed && (
        <div className="px-3 pt-3 pb-1 shrink-0">
          <div className="relative">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              value={navSearch}
              onChange={(e) => setNavSearch(e.target.value)}
              placeholder="Filter admin menu..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white/80 border border-neutral-200/80 rounded-xl outline-none focus:border-amber-400 focus:bg-white text-neutral-800 placeholder:text-neutral-400"
            />
          </div>
        </div>
      )}

      {/* Navigation Links Scroll Container */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-5 scrollbar-thin scrollbar-thumb-neutral-200">
        {filteredGroups.map((grp, gIdx) => (
          <div key={gIdx} className="space-y-1">
            {!isCollapsed && (
              <div className="px-3 text-[10px] font-bold text-neutral-400 uppercase tracking-wider mb-1.5">
                {grp.group}
              </div>
            )}
            {grp.items.map((item, iIdx) => {
              const isActive = !item.href && activeModule === item.id;
              const Icon = item.icon;

              if (item.href) {
                return (
                  <Link
                    key={`${gIdx}-${iIdx}-${item.label}`}
                    href={item.href}
                    title={isCollapsed ? item.label : undefined}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition-all text-neutral-700 hover:text-neutral-900 hover:bg-[#FFC107]/10 border border-transparent hover:border-[#FFC107]/30 ${
                      isCollapsed ? 'justify-center px-0' : ''
                    }`}
                  >
                    <Icon size={17} className="shrink-0 text-amber-600" />
                    {!isCollapsed && (
                      <span className="truncate flex-1 text-left">{item.label}</span>
                    )}
                  </Link>
                );
              }

              return (
                <button
                  key={`${gIdx}-${iIdx}-${item.label}`}
                  onClick={() => onSelectModule(item.id)}
                  title={isCollapsed ? item.label : undefined}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-[#FFC107]/20 text-neutral-900 font-bold border border-[#FFC107]/40 shadow-xs'
                      : 'text-neutral-600 hover:text-neutral-900 hover:bg-white/70 border border-transparent'
                  } ${isCollapsed ? 'justify-center px-0' : ''}`}
                >
                  <Icon
                    size={17}
                    className={`shrink-0 transition-colors ${
                      isActive ? 'text-amber-600' : 'text-neutral-500'
                    }`}
                  />
                  {!isCollapsed && (
                    <span className="truncate flex-1 text-left">{item.label}</span>
                  )}
                  {!isCollapsed && item.badge !== undefined && (
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                        item.badgeColor || 'bg-neutral-200 text-neutral-700'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {/* Bottom Status Footprint */}
      {!isCollapsed && (
        <div className="p-3 border-t border-neutral-200/70 bg-white/50 shrink-0">
          <div className="flex items-center gap-2 px-2 py-1 text-[11px] text-neutral-500">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="font-semibold">Unified Control Plane</span>
            <span className="text-neutral-400 ml-auto font-mono">v2.0</span>
          </div>
        </div>
      )}
    </aside>
  );
}
