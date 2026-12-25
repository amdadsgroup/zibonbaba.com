'use client';

import React, { useState, useMemo, useEffect } from 'react';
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
  ChevronDown,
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
  Headphones,
  Globe,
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
  openTicketsCount?: number;
  userRole?: string;
  userPermissions?: string[];
}

interface NavItem {
  id: AdminModule;
  label: string;
  icon: LucideIcon;
  badge?: number | string;
  badgeColor?: string;
  href?: string;
  requiredPermission?: string;
}

interface NavGroup {
  key: string;
  group: string;
  items: NavItem[];
}

export const ADMIN_MODULE_META: Record<AdminModule, { section: string; label: string }> = {
  dashboard: { section: 'Overview', label: 'Platform Overview' },
  'admin-users': { section: 'User & Role Management', label: 'All Accounts & Staff' },
  customers: { section: 'User & Role Management', label: 'Customers' },
  vendors: { section: 'Seller & Store Management', label: 'Vendors & Stores' },
  stores: { section: 'Seller & Store Management', label: 'Vendors & Stores' },
  resellers: { section: 'User & Role Management', label: 'Resellers' },
  'delivery-men': { section: 'Delivery & Logistics', label: 'Delivery Personnel' },
  roles: { section: 'User & Role Management', label: 'Roles & Permissions' },
  products: { section: 'Catalog & Inventory', label: 'Products Catalog' },
  'product-approval': { section: 'Catalog & Inventory', label: 'Product Approvals' },
  categories: { section: 'Catalog & Inventory', label: 'Categories' },
  brands: { section: 'Catalog & Inventory', label: 'Brands' },
  reviews: { section: 'Catalog & Inventory', label: 'Reviews Moderation' },
  orders: { section: 'Orders & Delivery', label: 'All Orders' },
  refunds: { section: 'Orders & Delivery', label: 'Refunds & Returns' },
  payments: { section: 'Finance & Accounting', label: 'Payments & Payouts' },
  commissions: { section: 'Finance & Accounting', label: 'Commissions' },
  reports: { section: 'Reports & Analytics', label: 'Reports & Analytics' },
  banners: { section: 'Marketing & CMS', label: 'Homepage Banners' },
  campaigns: { section: 'Marketing & CMS', label: 'Campaigns' },
  coupons: { section: 'Marketing & CMS', label: 'Coupons' },
  'flash-sales': { section: 'Marketing & CMS', label: 'Flash Sales' },
  cms: { section: 'Marketing & CMS', label: 'Website CMS & Pages' },
  support: { section: 'Support & Comms', label: 'Support & Tickets' },
  notifications: { section: 'Support & Comms', label: 'Notifications' },
  audit: { section: 'Security & Settings', label: 'Audit Logs' },
  security: { section: 'Security & Settings', label: 'Security Center' },
  settings: { section: 'Security & Settings', label: 'Platform Settings' }
};

export default function AdminSidebar({
  activeModule,
  onSelectModule,
  isCollapsed,
  onToggleCollapse,
  pendingApprovalsCount = 0,
  pendingOrdersCount = 0,
  openTicketsCount = 0,
  userRole = 'ADMIN',
  userPermissions = []
}: AdminSidebarProps) {
  const [navSearch, setNavSearch] = useState('');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem('zibonbaba_admin_sidebar_groups');
      if (raw) setCollapsedGroups(JSON.parse(raw));
    } catch (_) {}
  }, []);

  const toggleGroup = (key: string) => {
    setCollapsedGroups((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem('zibonbaba_admin_sidebar_groups', JSON.stringify(next));
      } catch (_) {}
      return next;
    });
  };

  const navigationGroups: NavGroup[] = useMemo(
    () => [
      {
        key: 'overview',
        group: 'Overview',
        items: [
          { id: 'dashboard', label: 'Platform Overview', icon: LayoutDashboard, requiredPermission: 'view:dashboard' },
          { id: 'dashboard', label: 'System Health', icon: Activity, href: '/admin/system-health', requiredPermission: 'view:dashboard' }
        ]
      },
      {
        key: 'users',
        group: 'Users & Roles',
        items: [
          { id: 'admin-users', label: 'All Accounts & Staff', icon: UserCheck, requiredPermission: 'view:users' },
          { id: 'customers', label: 'Customers', icon: Users, requiredPermission: 'view:customers' },
          { id: 'vendors', label: 'Vendors & Stores', icon: Store, requiredPermission: 'view:vendors' },
          { id: 'resellers', label: 'Resellers', icon: Share2, requiredPermission: 'view:resellers' },
          { id: 'delivery-men', label: 'Delivery Personnel', icon: Bike, requiredPermission: 'view:delivery' },
          { id: 'roles', label: 'Roles & Permissions', icon: Layers, requiredPermission: 'view:roles' }
        ]
      },
      {
        key: 'catalog',
        group: 'Catalog & Inventory',
        items: [
          { id: 'products', label: 'Products Catalog', icon: Package, requiredPermission: 'view:products' },
          {
            id: 'product-approval',
            label: 'Product Approvals',
            icon: CheckCircle2,
            badge: pendingApprovalsCount > 0 ? pendingApprovalsCount : undefined,
            badgeColor: 'bg-amber-500 text-black',
            requiredPermission: 'view:products'
          },
          { id: 'categories', label: 'Categories', icon: FolderTree, requiredPermission: 'view:products' },
          { id: 'brands', label: 'Brands', icon: Tag, requiredPermission: 'view:products' },
          { id: 'reviews', label: 'Reviews Moderation', icon: Star, requiredPermission: 'view:products' }
        ]
      },
      {
        key: 'orders',
        group: 'Orders & Delivery',
        items: [
          {
            id: 'orders',
            label: 'All Orders',
            icon: ShoppingCart,
            badge: pendingOrdersCount > 0 ? pendingOrdersCount : undefined,
            badgeColor: 'bg-blue-600 text-white',
            requiredPermission: 'view:orders'
          },
          { id: 'refunds', label: 'Refunds & Returns', icon: RotateCcw, requiredPermission: 'view:orders' },
          { id: 'orders', label: 'Delivery Network', icon: Truck, href: '/admin/delivery-network', requiredPermission: 'view:delivery' }
        ]
      },
      {
        key: 'finance',
        group: 'Finance & Reports',
        items: [
          { id: 'payments', label: 'Payments & Payouts', icon: CreditCard, requiredPermission: 'view:finance' },
          { id: 'commissions', label: 'Commissions', icon: Percent, requiredPermission: 'view:commissions' },
          { id: 'commissions', label: 'Hierarchy & Rates', icon: GitBranch, href: '/admin/hierarchy', requiredPermission: 'view:commissions' },
          { id: 'payments', label: '8-Category Ledger', icon: BookOpen, href: '/admin/finance', requiredPermission: 'view:finance' },
          { id: 'reports', label: 'Reports & Analytics', icon: BarChart3, requiredPermission: 'view:reports' }
        ]
      },
      {
        key: 'marketing',
        group: 'Marketing & CMS',
        items: [
          { id: 'cms', label: 'Website CMS & Pages', icon: Globe, requiredPermission: 'view:cms' },
          { id: 'banners', label: 'Homepage Banners', icon: ImageIcon, requiredPermission: 'manage:homepage' },
          { id: 'campaigns', label: 'Campaigns', icon: Megaphone, requiredPermission: 'view:marketing' },
          { id: 'coupons', label: 'Coupons', icon: Ticket, requiredPermission: 'view:marketing' },
          { id: 'flash-sales', label: 'Flash Sales', icon: Zap, requiredPermission: 'view:marketing' }
        ]
      },
      {
        key: 'support',
        group: 'Support & Comms',
        items: [
          {
            id: 'support',
            label: 'Support & Tickets',
            icon: Headphones,
            badge: openTicketsCount > 0 ? openTicketsCount : undefined,
            badgeColor: 'bg-rose-500 text-white',
            requiredPermission: 'view:tickets'
          },
          { id: 'notifications', label: 'Notifications', icon: Bell, requiredPermission: 'view:dashboard' }
        ]
      },
      {
        key: 'erp',
        group: 'ERP & Operations',
        items: [
          { id: 'dashboard', label: 'ERP & Warehouses', icon: Building2, href: '/erp', requiredPermission: 'view:inventory' },
          { id: 'orders', label: 'POS Terminal', icon: Box, href: '/erp/pos', requiredPermission: 'view:orders' }
        ]
      },
      {
        key: 'security',
        group: 'Security & Settings',
        items: [
          { id: 'security', label: 'Identity & KYC', icon: ShieldCheck, href: '/admin/identity', requiredPermission: 'view:security' },
          { id: 'audit', label: 'Audit Logs', icon: FileText, requiredPermission: 'view:audit' },
          { id: 'security', label: 'Security Center', icon: ShieldAlert, requiredPermission: 'view:security' },
          { id: 'settings', label: 'Platform Settings', icon: Sliders, requiredPermission: 'view:settings' }
        ]
      }
    ],
    [pendingApprovalsCount, pendingOrdersCount, openTicketsCount]
  );

  const filteredGroups = useMemo(() => {
    const q = navSearch.trim().toLowerCase();
    const normalizedRole = (userRole || '').toUpperCase();
    const isAllowed = (perm?: string) => {
      if (!perm) return true;
      if (normalizedRole === 'ADMIN' || normalizedRole === 'SUPER_ADMIN') return true;
      if (userPermissions.length === 0) return true;
      return userPermissions.includes(perm);
    };
    return navigationGroups
      .map((grp) => ({
        ...grp,
        items: grp.items.filter(
          (it) =>
            isAllowed(it.requiredPermission) &&
            (!q || it.label.toLowerCase().includes(q) || grp.group.toLowerCase().includes(q))
        )
      }))
      .filter((grp) => grp.items.length > 0);
  }, [navigationGroups, navSearch, userRole, userPermissions]);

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
                Admin Control Center
              </span>
            </div>
          )}
        </div>

        <button
          onClick={onToggleCollapse}
          className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 transition-colors"
          title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          aria-label={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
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
              placeholder="Filter navigation..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white/80 border border-neutral-200/80 rounded-xl outline-none focus:border-amber-400 focus:bg-white text-neutral-800 placeholder:text-neutral-400"
            />
          </div>
        </div>
      )}

      {/* Navigation Links Scroll Container */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3 scrollbar-thin scrollbar-thumb-neutral-200">
        {filteredGroups.map((grp) => {
          const isGroupCollapsed = !isCollapsed && !navSearch.trim() && Boolean(collapsedGroups[grp.key]);

          return (
            <div key={grp.key} className="space-y-1">
              {!isCollapsed && (
                <button
                  type="button"
                  onClick={() => toggleGroup(grp.key)}
                  className="w-full flex items-center justify-between px-3 py-1 text-[10px] font-bold text-neutral-400 hover:text-neutral-700 uppercase tracking-wider transition-colors"
                >
                  <span>{grp.group}</span>
                  <ChevronDown
                    size={12}
                    className={`transition-transform duration-200 ${isGroupCollapsed ? '-rotate-90' : ''}`}
                  />
                </button>
              )}

              {!isGroupCollapsed &&
                grp.items.map((item, iIdx) => {
                  const isActive = !item.href && activeModule === item.id;
                  const Icon = item.icon;

                  if (item.href) {
                    return (
                      <Link
                        key={`${grp.key}-${iIdx}-${item.label}`}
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
                      key={`${grp.key}-${iIdx}-${item.label}`}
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
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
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
          );
        })}
      </div>

      {/* Bottom Status Footprint */}
      {!isCollapsed && (
        <div className="p-3 border-t border-neutral-200/70 bg-white/50 shrink-0">
          <div className="flex items-center gap-2 px-2 py-1 text-[11px] text-neutral-500">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="font-semibold">Unified Control Center</span>
            <span className="text-neutral-400 ml-auto font-mono">v3.0</span>
          </div>
        </div>
      )}
    </aside>
  );
}
