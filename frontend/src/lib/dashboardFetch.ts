'use client';

/**
 * Shared client-side dashboard data-fetching utility:
 * - Scopes in-memory SWR cache to the active auth token (never leaks across accounts)
 * - Deduplicates concurrent identical GET requests
 * - Enforces a strict timeout (default 12s) via AbortController so UI never hangs indefinitely
 * - Preserves existing data during background refreshes
 */

interface ClientCacheEntry<T = any> {
  data: T;
  fetchedAt: number;
  expiresAt: number;
}

const DEFAULT_TTL_MS = 20_000;
const DEFAULT_TIMEOUT_MS = 12_000;
const MAX_CLIENT_CACHE = 150;

const clientCache = new Map<string, ClientCacheEntry>();
const inFlightRequests = new Map<string, Promise<any>>();

function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('zibonbaba_token');
}

function getCacheKey(url: string): string {
  const token = getAuthToken() || 'anon';
  // Scope key by last 12 chars of token so switching accounts never reads another user's cache
  const scope = token.slice(-12);
  return `${scope}::${url}`;
}

export function getAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const token = getAuthToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(extra || {})
  };
}

export function getCachedDashboardData<T = any>(url: string): T | null {
  const key = getCacheKey(url);
  const entry = clientCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    clientCache.delete(key);
    return null;
  }
  return entry.data as T;
}

export function invalidateDashboardClientCache(urlPrefix?: string): void {
  if (!urlPrefix) {
    clientCache.clear();
    return;
  }
  clientCache.forEach((_v, key) => {
    const sep = key.indexOf('::');
    const url = sep >= 0 ? key.slice(sep + 2) : key;
    if (url.startsWith(urlPrefix)) {
      clientCache.delete(key);
    }
  });
}

export interface DashboardFetchOptions {
  ttlMs?: number;
  timeoutMs?: number;
  forceRefresh?: boolean;
  signal?: AbortSignal;
}

/**
 * Fetches JSON from a private dashboard endpoint with timeout, in-flight deduplication,
 * and optional short-lived client memory caching.
 */
export async function dashboardFetch<T = any>(
  url: string,
  options: DashboardFetchOptions = {}
): Promise<T> {
  const {
    ttlMs = DEFAULT_TTL_MS,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    forceRefresh = false,
    signal
  } = options;

  const key = getCacheKey(url);

  if (!forceRefresh) {
    const cached = getCachedDashboardData<T>(url);
    if (cached !== null) {
      return cached;
    }
    const existing = inFlightRequests.get(key);
    if (existing) {
      return existing as Promise<T>;
    }
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timeoutId);
      throw new DOMException('Request aborted', 'AbortError');
    }
    signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  const requestPromise = (async () => {
    try {
      const res = await fetch(url, {
        headers: getAuthHeaders(),
        signal: controller.signal
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const message =
          (data && (data.error || data.message)) ||
          `Request failed with status ${res.status}`;
        throw new Error(message);
      }

      if (ttlMs > 0) {
        if (clientCache.size >= MAX_CLIENT_CACHE) {
          const oldest = clientCache.keys().next().value;
          if (oldest) clientCache.delete(oldest);
        }
        clientCache.set(key, {
          data,
          fetchedAt: Date.now(),
          expiresAt: Date.now() + ttlMs
        });
      }

      return data as T;
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        if (signal?.aborted) throw err;
        throw new Error('Request timed out. Please try again.');
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
      if (signal) signal.removeEventListener('abort', onExternalAbort);
      inFlightRequests.delete(key);
    }
  })();

  if (!forceRefresh) {
    inFlightRequests.set(key, requestPromise);
  }

  return requestPromise;
}
