'use client';

import React, { useState, useEffect } from 'react';
import AdminSidebar, { ADMIN_MODULE_META } from './admin-sidebar';
import AdminTopNav from './admin-topnav';
import AdminGlobalSearch from './admin-global-search';
import { AdminModule, DateRange } from './types';
import { Calendar, ChevronRight, Home } from 'lucide-react';

interface AdminLayoutProps {
  children: React.ReactNode;
  activeModule: AdminModule;
  onSelectModule: (module: AdminModule) => void;
  dateRange: DateRange;
  onDateRangeChange: (range: DateRange) => void;
  customDateFrom?: string;
  customDateTo?: string;
  onCustomDateChange?: (from: string, to: string) => void;
  adminUser?: {
    name: string;
    email: string;
    role: string;
  };
  userPermissions?: string[];
  onLogout: () => void;
  pendingApprovalsCount?: number;
  pendingOrdersCount?: number;
  openTicketsCount?: number;
}

export default function AdminLayout({
  children,
  activeModule,
  onSelectModule,
  dateRange,
  onDateRangeChange,
  customDateFrom = '',
  customDateTo = '',
  onCustomDateChange,
  adminUser,
  userPermissions = [],
  onLogout,
  pendingApprovalsCount = 0,
  pendingOrdersCount = 0,
  openTicketsCount = 0
}: AdminLayoutProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  // Restore sidebar preference
  useEffect(() => {
    try {
      const saved = localStorage.getItem('zibonbaba_admin_sidebar_collapsed');
      if (saved === 'true') setIsCollapsed(true);
    } catch (_) {}
  }, []);

  const handleToggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('zibonbaba_admin_sidebar_collapsed', String(next));
      } catch (_) {}
      return next;
    });
  };

  // Global Ctrl+K / Cmd+K shortcut to open search palette
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSelectModule = (mod: AdminModule) => {
    onSelectModule(mod);
    setIsMobileOpen(false);
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const dateRangeOptions: Array<{ id: DateRange; label: string }> = [
    { id: 'today', label: 'Today' },
    { id: '7d', label: 'Weekly' },
    { id: '30d', label: 'Monthly' },
    { id: 'year', label: 'Yearly' },
    { id: 'custom', label: 'Custom' }
  ];

  const meta = ADMIN_MODULE_META[activeModule] || {
    section: 'Control Center',
    label: activeModule
  };

  return (
    <div className="min-h-screen zb-dashboard-bg text-neutral-800 flex overflow-hidden font-sans">
      {/* Desktop Sidebar */}
      <div className="hidden lg:block shrink-0">
        <AdminSidebar
          activeModule={activeModule}
          onSelectModule={handleSelectModule}
          isCollapsed={isCollapsed}
          onToggleCollapse={handleToggleCollapse}
          pendingApprovalsCount={pendingApprovalsCount}
          pendingOrdersCount={pendingOrdersCount}
          openTicketsCount={openTicketsCount}
          userRole={adminUser?.role}
          userPermissions={userPermissions}
        />
      </div>

      {/* Mobile Drawer Backdrop */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-xs z-40 lg:hidden"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      {/* Mobile Drawer */}
      <div
        className={`fixed inset-y-0 left-0 z-50 transform transition-transform duration-300 lg:hidden ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <AdminSidebar
          activeModule={activeModule}
          onSelectModule={handleSelectModule}
          isCollapsed={false}
          onToggleCollapse={() => setIsMobileOpen(false)}
          pendingApprovalsCount={pendingApprovalsCount}
          pendingOrdersCount={pendingOrdersCount}
          openTicketsCount={openTicketsCount}
          userRole={adminUser?.role}
          userPermissions={userPermissions}
        />
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        {/* Top Navigation */}
        <AdminTopNav
          onToggleSidebar={() => setIsMobileOpen(true)}
          onOpenSearch={() => setIsSearchOpen(true)}
          onNavigate={handleSelectModule}
          adminUser={adminUser}
          onLogout={onLogout}
          notificationsCount={pendingApprovalsCount + pendingOrdersCount + openTicketsCount}
        />

        {/* Scrollable Dashboard View */}
        <main className="flex-1 overflow-y-auto px-4 md:px-8 py-5 space-y-5">
          {/* Breadcrumb Navigation */}
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500"
          >
            <ol className="flex items-center gap-1.5 flex-wrap">
              <li>
                <button
                  type="button"
                  onClick={() => handleSelectModule('dashboard')}
                  className="inline-flex items-center gap-1 font-semibold text-neutral-500 hover:text-amber-600 transition-colors"
                >
                  <Home size={13} />
                  <span>Admin Control Center</span>
                </button>
              </li>
              <li aria-hidden="true">
                <ChevronRight size={13} className="text-neutral-400" />
              </li>
              <li className="font-medium text-neutral-500">{meta.section}</li>
              <li aria-hidden="true">
                <ChevronRight size={13} className="text-neutral-400" />
              </li>
              <li className="font-bold text-neutral-900">{meta.label}</li>
            </ol>

            <span className="text-[11px] font-mono text-neutral-400 hidden sm:inline">
              Role: {(adminUser?.role || 'ADMIN').replace(/_/g, ' ')}
            </span>
          </nav>

          {/* Header Banner for Top Overview */}
          {activeModule === 'dashboard' && (
            <div className="flex flex-col gap-3 pb-3 border-b border-neutral-200/80">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h1 className="text-xl md:text-2xl font-black text-neutral-900 tracking-tight">
                    {getGreeting()}, {adminUser?.name?.split(' ')[0] || 'Admin'}
                  </h1>
                  <p className="text-xs md:text-sm text-neutral-500 font-medium mt-0.5">
                    Real-time operational overview across Zibonbaba marketplace, logistics, and finance.
                  </p>
                </div>

                {/* Date Range Selector Pills */}
                <div className="flex items-center gap-1 p-1 glass-secondary rounded-xl border border-neutral-200 shadow-2xs overflow-x-auto max-w-full">
                  <Calendar size={14} className="text-neutral-400 ml-2 shrink-0 hidden sm:block" />
                  {dateRangeOptions.map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => onDateRangeChange(opt.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 ${
                        dateRange === opt.id
                          ? 'bg-[#FFC107] text-neutral-900 shadow-xs'
                          : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {dateRange === 'custom' && onCustomDateChange && (
                <div className="flex flex-wrap items-center gap-2 glass-secondary p-2.5 rounded-xl border border-neutral-200 text-xs">
                  <span className="font-bold text-neutral-600">Custom Period:</span>
                  <input
                    type="date"
                    value={customDateFrom}
                    onChange={(e) => onCustomDateChange(e.target.value, customDateTo)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-neutral-200 text-xs font-semibold text-neutral-800"
                  />
                  <span className="text-neutral-400">to</span>
                  <input
                    type="date"
                    value={customDateTo}
                    onChange={(e) => onCustomDateChange(customDateFrom, e.target.value)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-neutral-200 text-xs font-semibold text-neutral-800"
                  />
                </div>
              )}
            </div>
          )}

          {/* Module Dynamic Content */}
          <div className="min-w-0">{children}</div>
        </main>
      </div>

      {/* Global Command Palette / Search */}
      <AdminGlobalSearch
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onNavigate={handleSelectModule}
      />
    </div>
  );
}
