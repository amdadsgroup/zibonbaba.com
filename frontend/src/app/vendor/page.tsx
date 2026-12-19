'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function LegacyVendorRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/seller');
  }, [router]);

  return (
    <div className="min-h-screen zb-dashboard-bg flex items-center justify-center p-4">
      <div className="text-center text-gray-500 text-xs font-bold animate-pulse">
        Redirecting to Seller Portal...
      </div>
    </div>
  );
}
