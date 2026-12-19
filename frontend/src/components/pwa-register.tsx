'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

declare global {
  interface Window {
    deferredPrompt: any;
  }
}

export default function PWARegister() {
  const pathname = usePathname();
  const [showInstallBanner, setShowInstallBanner] = useState(false);

  useEffect(() => {
    // 1. Register Service Worker in production/build environments
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker
          .register('/sw.js')
          .then((reg) => {
            console.log('Zibonbaba Service Worker registered: ', reg.scope);
          })
          .catch((err) => {
            console.error('Service Worker registration failed: ', err);
          });
      });
    }

    // 2. Listen for BeforeInstallPromptEvent
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      // Store event on window for global trigger
      window.deferredPrompt = e;
      setShowInstallBanner(true);
      
      // Dispatch custom event to notify other components (e.g. settings page)
      window.dispatchEvent(new CustomEvent('pwa-installable'));
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = () => {
    const promptEvent = window.deferredPrompt;
    if (!promptEvent) return;

    promptEvent.prompt();
    promptEvent.userChoice.then((choiceResult: { outcome: string }) => {
      if (choiceResult.outcome === 'accepted') {
        console.log('User accepted PWA installation');
      } else {
        console.log('User dismissed PWA installation');
      }
      window.deferredPrompt = null;
      setShowInstallBanner(false);
      window.dispatchEvent(new CustomEvent('pwa-installed'));
    });
  };

  if (!showInstallBanner || pathname?.startsWith('/customer/auth')) return null;

  return (
    <div className="fixed bottom-20 left-3 right-3 z-[60] glass-elevated text-[#1F2937] p-3 rounded-2xl flex items-center justify-between border border-[#FFC107]/40 animate-slide-up md:hidden">
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-[#FFC107] flex items-center justify-center font-extrabold text-[#1F2937] text-lg shadow-xs">
          Z
        </div>
        <div>
          <h4 className="text-xs font-bold leading-tight text-[#1F2937]">Install Zibonbaba App</h4>
          <p className="text-[10px] text-gray-500 mt-0.5 leading-tight">Fast load &amp; offline access</p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setShowInstallBanner(false)}
          className="text-xs text-gray-500 px-2.5 py-1.5 hover:text-[#1F2937] font-semibold"
        >
          Later
        </button>
        <button
          type="button"
          onClick={handleInstallClick}
          className="bg-[#FFC107] hover:bg-[#FFB800] text-[#1F2937] text-xs font-extrabold px-4 py-1.5 rounded-xl shadow-xs transition-colors"
        >
          Install
        </button>
      </div>
    </div>
  );
}
