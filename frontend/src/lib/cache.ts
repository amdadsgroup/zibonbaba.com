/**
 * Lightweight, zero-dependency in-memory LRU + TTL server cache with
 * in-flight request coalescing (prevents cache stampedes on cold keys).
 *
 * SECURITY RULE:
 * - Public CDN headers (`public, s-maxage=...`) must ONLY be used for
 *   non-sensitive public catalog data (homepage, products, categories, shops, brands, offers).
 * - Never cache private user, financial, or admin data in public caches.
 */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const MAX_CACHE_ENTRIES = 500;

const globalForCache = globalThis as unknown as {
  __zbServerCache?: Map<string, CacheEntry<any>>;
  __zbInFlight?: Map<string, Promise<any>>;
};

const store: Map<string, CacheEntry<any>> =
  globalForCache.__zbServerCache ?? new Map<string, CacheEntry<any>>();
const inFlight: Map<string, Promise<any>> =
  globalForCache.__zbInFlight ?? new Map<string, Promise<any>>();

globalForCache.__zbServerCache = store;
globalForCache.__zbInFlight = inFlight;

function evictIfNeeded() {
  if (store.size <= MAX_CACHE_ENTRIES) return;
  const now = Date.now();
  // First pass: remove expired entries
  store.forEach((entry, k) => {
    if (entry.expiresAt <= now) store.delete(k);
  });
  // Second pass: LRU eviction (Map preserves insertion order)
  while (store.size > MAX_CACHE_ENTRIES) {
    const oldestKey = store.keys().next().value;
    if (oldestKey === undefined) break;
    store.delete(oldestKey);
  }
}

export function getCached<T>(key: string): T | undefined {
  const entry = store.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt <= Date.now()) {
    store.delete(key);
    return undefined;
  }
  // Touch for LRU ordering
  store.delete(key);
  store.set(key, entry);
  return entry.value as T;
}

export function setCached<T>(key: string, value: T, ttlMs: number): void {
  evictIfNeeded();
  store.set(key, { value, expiresAt: Date.now() + ttlMs });
}

export function deleteCached(key: string): void {
  store.delete(key);
}

export function invalidateCachePrefix(prefix: string): void {
  store.forEach((_entry, key) => {
    if (key.startsWith(prefix)) {
      store.delete(key);
    }
  });
}

/**
 * Immediately invalidates all public storefront catalog caches after any
 * product, category, banner, store, or coupon mutation.
 */
export function invalidatePublicCatalogCache(): void {
  const prefixes = [
    'homepage:',
    'products:',
    'product:',
    'categories:',
    'category:',
    'shops:',
    'brands:',
    'offers:',
    'store:'
  ];
  store.forEach((_entry, key) => {
    if (prefixes.some((p) => key.startsWith(p))) {
      store.delete(key);
    }
  });
}

/**
 * Fetches from cache or computes via `fetcher` with request coalescing
 * so concurrent requests for the same key only execute one DB query.
 */
export async function getOrSetCache<T>(
  key: string,
  ttlMs: number,
  fetcher: () => Promise<T>
): Promise<{ data: T; hit: boolean }> {
  const cached = getCached<T>(key);
  if (cached !== undefined) {
    return { data: cached, hit: true };
  }

  const existingPromise = inFlight.get(key);
  if (existingPromise) {
    const data = await existingPromise;
    return { data, hit: true };
  }

  const promise = fetcher()
    .then((result) => {
      setCached(key, result, ttlMs);
      return result;
    })
    .finally(() => {
      inFlight.delete(key);
    });

  inFlight.set(key, promise);
  const data = await promise;
  return { data, hit: false };
}

export function publicCacheHeaders(
  sMaxAgeSeconds: number,
  staleWhileRevalidateSeconds: number,
  hit: boolean,
  durationMs: number
): Record<string, string> {
  return {
    'Cache-Control': `public, s-maxage=${sMaxAgeSeconds}, stale-while-revalidate=${staleWhileRevalidateSeconds}`,
    'X-Cache': hit ? 'HIT' : 'MISS',
    'Server-Timing': `app;dur=${durationMs};desc="${hit ? 'cache-hit' : 'db-fetch'}"`
  };
}

export function privateNoStoreHeaders(durationMs: number, hit = false): Record<string, string> {
  return {
    'Cache-Control': 'private, no-store, max-age=0',
    'X-Cache': hit ? 'MEM-HIT' : 'MISS',
    'Server-Timing': `app;dur=${durationMs};desc="${hit ? 'mem-cache' : 'db-fetch'}"`
  };
}
