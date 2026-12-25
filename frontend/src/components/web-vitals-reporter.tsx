'use client';

import { useReportWebVitals } from 'next/web-vitals';

declare global {
  interface Window {
    __ZIBONBABA_PERF__?: Record<
      string,
      { value: number; rating?: string; navigationType?: string; updatedAt: number }
    >;
  }
}

/**
 * Lightweight zero-dependency Core Web Vitals collector (LCP, INP, CLS, FCP, TTFB).
 * Records metrics on `window.__ZIBONBABA_PERF__` for local & browser-based verification
 * without adding third-party script overhead or blocking hydration.
 */
export default function WebVitalsReporter() {
  useReportWebVitals((metric) => {
    if (typeof window === 'undefined') return;
    if (!window.__ZIBONBABA_PERF__) {
      window.__ZIBONBABA_PERF__ = {};
    }
    window.__ZIBONBABA_PERF__[metric.name] = {
      value: Math.round(metric.value * 100) / 100,
      rating: (metric as any).rating,
      navigationType: (metric as any).navigationType,
      updatedAt: Date.now()
    };
  });

  return null;
}
