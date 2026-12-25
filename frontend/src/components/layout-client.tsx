'use client';

import React, { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { usePathname, useRouter } from 'next/navigation';
import Navbar from '@/components/navbar';
import Footer from '@/components/footer';
import { useIsMobile } from '@/hooks/useIsMobile';
import PWARegister from '@/components/pwa-register';
import MobileHeader from '@/components/mobile-header';
import MobileBottomNavigation from '@/components/mobile-bottom-navigation';
import { PlatformSyncProvider } from '@/components/providers/platform-sync-provider';
import WebVitalsReporter from '@/components/web-vitals-reporter';
import { useStore } from '@/store/useStore';
import { Bell, X } from 'lucide-react';
import { getDashboardForRole, isCustomerInterfaceRoute, shouldHideStorefrontHeader } from '@/utils/roleRoutes';

const CommandPalette = dynamic(() => import('@/components/command-palette'), { ssr: false });

export default function LayoutClient({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { isMobile, isMounted } = useIsMobile();
  const { isLoggedIn, role, initNotificationWebSocket } = useStore();
  const [toast, setToast] = useState<any | null>(null);

  const hideStorefront = shouldHideStorefrontHeader(pathname, role, isLoggedIn);
  const isStandaloneAuthRoute =
    pathname === '/customer/auth' ||
    pathname === '/login' ||
    pathname === '/register' ||
    pathname === '/customer/login' ||
    pathname === '/customer/register' ||
    pathname === '/forgot-password';

  // Strict Client-Side Role Isolation Guard
  useEffect(() => {
    if (isLoggedIn && typeof window !== 'undefined') {
      const storedUser = localStorage.getItem('zibonbaba_user');
      if (storedUser) {
        try {
          const u = JSON.parse(storedUser);
          const currentRole = u.role ? u.role.trim().toUpperCase() : 'CUSTOMER';
          if (currentRole !== 'CUSTOMER' && isCustomerInterfaceRoute(pathname)) {
            const targetDashboard = getDashboardForRole(currentRole);
            if (pathname !== targetDashboard) {
              router.replace(targetDashboard);
            }
          }
        } catch (_) {}
      }
    }
  }, [isLoggedIn, pathname, router]);

  // Subscribe to real-time WebSockets
  useEffect(() => {
    if (isLoggedIn) {
      const storedUser = localStorage.getItem('zibonbaba_user');
      if (storedUser) {
        try {
          const u = JSON.parse(storedUser);
          if (u.id) {
            const disconnect = initNotificationWebSocket(u.id);
            return () => disconnect();
          }
        } catch (_) {}
      }
    }
  }, [isLoggedIn, initNotificationWebSocket]);

  // Capture slide-up toasts
  useEffect(() => {
    const handleToast = (e: any) => {
      setToast(e.detail);
      const timer = setTimeout(() => {
        setToast(null);
      }, 5000);
      return () => clearTimeout(timer);
    };

    window.addEventListener('zibonbaba-notification-toast', handleToast);
    return () => window.removeEventListener('zibonbaba-notification-toast', handleToast);
  }, []);

  return (
    <>
      <WebVitalsReporter />
      <CommandPalette />
      {/* Real-time floating Notification Toast */}
      {toast && (
        <div className="fixed bottom-20 md:bottom-8 right-6 z-[99999] max-w-sm w-full glass-elevated rounded-2xl p-4 text-[#1F2937] flex gap-3 items-start animate-slide-up">
          <div className="w-9 h-9 rounded-xl bg-[#FFC107]/20 border border-[#FFC107]/40 text-amber-700 flex items-center justify-center shrink-0">
            <Bell className="w-4.5 h-4.5" />
          </div>
          <div className="flex-grow min-w-0 text-left">
            <span className="text-[9px] font-black text-amber-600 uppercase tracking-widest block">{toast.module}</span>
            <h4 className="text-xs font-black truncate mt-0.5 text-[#1F2937]">{toast.title}</h4>
            <p className="text-[11px] text-gray-600 mt-1 leading-snug">{toast.body}</p>
          </div>
          <button onClick={() => setToast(null)} className="text-gray-400 hover:text-[#1F2937] shrink-0">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Hide website storefront header & footer on admin, seller, staff, and management dashboards */}
      <PlatformSyncProvider>
        {isStandaloneAuthRoute ? (
          <div className="flex flex-col min-h-[100dvh] zb-ambient-bg text-[#1F2937] overflow-x-hidden">
            <PWARegister />
            <main className="flex-grow flex flex-col w-full relative">
              {children}
            </main>
          </div>
        ) : hideStorefront ? (
          <div className="flex flex-col min-h-screen zb-dashboard-bg text-[#1F2937] overflow-x-hidden">
            <PWARegister />
            <main className="flex-grow flex flex-col w-full relative">
              {children}
            </main>
          </div>
        ) : (
          <div className="flex flex-col min-h-screen bg-neutral-light text-neutral-dark overflow-x-hidden">
            <PWARegister />
            {/* Desktop Navbar - visible only on md+ screens */}
            <div className="hidden md:block">
              <Navbar />
            </div>
            {/* Mobile Header - visible only below md screens */}
            <div className="block md:hidden">
              <MobileHeader />
            </div>

            <main className="flex-grow flex flex-col w-full relative pb-16 md:pb-0">
              {children}
            </main>

            <Footer />

            {/* Mobile Bottom Navigation - visible only below md screens */}
            <div className="block md:hidden">
              <MobileBottomNavigation />
            </div>
          </div>
        )}
      </PlatformSyncProvider>
    </>
  );
}
