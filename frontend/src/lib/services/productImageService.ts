import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';
import { createClient } from '@supabase/supabase-js';

export const MAX_IMAGES_PER_PRODUCT = 12;
export const MAX_IMAGE_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif'
] as const;

export type ImageSourceType = 'UPLOAD' | 'URL_IMPORT' | 'EXTERNAL_URL' | 'LEGACY_MIGRATED';

export interface ProductImageInput {
  id?: string;
  imageUrl: string;
  storageKey?: string | null;
  originalFilename?: string | null;
  altText?: string | null;
  mimeType?: string | null;
  fileSize?: number | null;
  sortOrder?: number;
  isPrimary?: boolean;
  sourceType?: ImageSourceType | string;
}

export interface ProductImageDTO {
  id: string;
  productId?: string;
  imageUrl: string;
  storageKey: string | null;
  originalFilename: string | null;
  altText: string | null;
  mimeType: string | null;
  fileSize: number | null;
  sortOrder: number;
  isPrimary: boolean;
  sourceType: string;
}

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif'
};

/**
 * Inspects actual file magic bytes to verify genuine image content.
 * Never trusts file extensions or client-supplied Content-Type headers alone.
 */
export function detectImageSignature(buffer: Buffer): { valid: boolean; mimeType?: string; ext?: string } {
  if (!buffer || buffer.length < 12) return { valid: false };

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { valid: true, mimeType: 'image/jpeg', ext: 'jpg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { valid: true, mimeType: 'image/png', ext: 'png' };
  }

  // GIF: GIF87a or GIF89a
  const gifSig = buffer.subarray(0, 6).toString('ascii');
  if (gifSig === 'GIF87a' || gifSig === 'GIF89a') {
    return { valid: true, mimeType: 'image/gif', ext: 'gif' };
  }

  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { valid: true, mimeType: 'image/webp', ext: 'webp' };
  }

  // AVIF: ....ftypavif or ....ftypavis
  const ftyp = buffer.subarray(4, 12).toString('ascii');
  if (ftyp === 'ftypavif' || ftyp === 'ftypavis') {
    return { valid: true, mimeType: 'image/avif', ext: 'avif' };
  }

  return { valid: false };
}

/**
 * Blocks loopback, RFC1918 private networks, link-local / cloud metadata,
 * CGNAT, and IPv6 internal addresses to prevent SSRF.
 */
export function isPrivateOrBlockedIp(ip: string): boolean {
  const clean = ip.trim().toLowerCase();
  if (!clean) return true;

  // Handle IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1
  if (clean.startsWith('::ffff:')) {
    return isPrivateOrBlockedIp(clean.slice(7));
  }

  if (net.isIPv4(clean)) {
    const parts = clean.split('.').map((n) => parseInt(n, 10));
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    if (a >= 224) return true; // Multicast & reserved
    return false;
  }

  if (net.isIPv6(clean)) {
    if (clean === '::' || clean === '::1') return true;
    if (clean.startsWith('fc') || clean.startsWith('fd')) return true; // Unique local fc00::/7
    if (clean.startsWith('fe8') || clean.startsWith('fe9') || clean.startsWith('fea') || clean.startsWith('feb')) {
      return true; // Link-local fe80::/10
    }
    if (clean.startsWith('ff')) return true; // Multicast
    return false;
  }

  return true;
}

async function assertSafeExternalUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Invalid URL format.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only HTTP and HTTPS image URLs are allowed.');
  }

  if (parsed.username || parsed.password) {
    throw new Error('URLs containing embedded credentials are not allowed.');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new Error('Local or internal network URLs are not allowed.');
  }

  if (net.isIP(hostname)) {
    if (isPrivateOrBlockedIp(hostname)) {
      throw new Error('Private or restricted IP addresses are not allowed.');
    }
    return parsed;
  }

  const resolved = await dns.lookup(hostname, { all: true }).catch(() => []);
  if (!resolved || resolved.length === 0) {
    throw new Error('Could not resolve image host.');
  }

  for (const entry of resolved) {
    if (isPrivateOrBlockedIp(entry.address)) {
      throw new Error('Image host resolves to a restricted network address.');
    }
  }

  return parsed;
}

/**
 * Safely fetches and validates an external image URL (SSRF-safe, redirect-checked,
 * 10 MB cap, magic-byte signature verification).
 */
export async function validateAndDownloadExternalImage(rawUrl: string): Promise<{
  buffer: Buffer;
  mimeType: string;
  ext: string;
  fileSize: number;
  originalFilename: string;
  finalUrl: string;
}> {
  let currentUrl = await assertSafeExternalUrl(rawUrl);
  const maxRedirects = 3;

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    try {
      const response = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'ZibonbabaImageValidator/1.0',
          Accept: 'image/avif,image/webp,image/png,image/jpeg,image/gif,*/*;q=0.5'
        }
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location || hop === maxRedirects) {
          throw new Error('Image URL redirected too many times or lacked a valid destination.');
        }
        const nextUrl = new URL(location, currentUrl);
        currentUrl = await assertSafeExternalUrl(nextUrl.toString());
        continue;
      }

      if (!response.ok) {
        throw new Error(`Image URL returned HTTP ${response.status}.`);
      }

      const contentLengthHeader = response.headers.get('content-length');
      if (contentLengthHeader && parseInt(contentLengthHeader, 10) > MAX_IMAGE_FILE_SIZE_BYTES) {
        throw new Error('Image exceeds the 10 MB maximum file size limit.');
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('Unable to read image stream.');
      }

      const chunks: Uint8Array[] = [];
      let totalBytes = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          totalBytes += value.byteLength;
          if (totalBytes > MAX_IMAGE_FILE_SIZE_BYTES) {
            await reader.cancel().catch(() => {});
            throw new Error('Image exceeds the 10 MB maximum file size limit.');
          }
          chunks.push(value);
        }
      }

      const buffer = Buffer.concat(chunks);
      const sig = detectImageSignature(buffer);
      if (!sig.valid || !sig.mimeType || !sig.ext) {
        throw new Error('URL does not point to a valid supported image (JPEG, PNG, WebP, GIF, AVIF).');
      }

      const pathParts = currentUrl.pathname.split('/').filter(Boolean);
      const rawName = pathParts[pathParts.length - 1] || `imported.${sig.ext}`;
      const cleanName = rawName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);

      return {
        buffer,
        mimeType: sig.mimeType,
        ext: sig.ext,
        fileSize: buffer.byteLength,
        originalFilename: cleanName.includes('.') ? cleanName : `${cleanName}.${sig.ext}`,
        finalUrl: currentUrl.toString()
      };
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        throw new Error('Timed out while fetching image URL.');
      }
      throw err;
    } finally {
      clearTimeout(timeout);
    }
  }

  throw new Error('Unable to validate external image URL.');
}

function getStorageClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const storageKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !storageKey) {
    throw new Error('Supabase Storage environment variables are not configured.');
  }
  return createClient(supabaseUrl, storageKey);
}

/**
 * Permanently uploads an image buffer to Supabase Storage with a deterministic unique key.
 */
export async function uploadImageBufferToStorage(params: {
  buffer: Buffer;
  mimeType: string;
  originalFilename: string;
  bucket?: string;
  folder?: string;
}): Promise<{
  storageKey: string;
  imageUrl: string;
  bucket: string;
  mimeType: string;
  fileSize: number;
  originalFilename: string;
}> {
  const allowedBuckets = ['products', 'avatars', 'stores', 'documents', 'banners'];
  const bucket = params.bucket && allowedBuckets.includes(params.bucket) ? params.bucket : 'products';
  const safeFolder = (params.folder || 'gallery').replace(/[^a-zA-Z0-9/_-]/g, '').replace(/^\/+|\/+$/g, '') || 'gallery';
  const ext = MIME_TO_EXT[params.mimeType] || 'jpg';
  const uniqueName = `${Date.now()}_${crypto.randomUUID().slice(0, 12)}.${ext}`;
  const objectPath = `${safeFolder}/${uniqueName}`;

  const supabase = getStorageClient();
  const { data, error } = await supabase.storage.from(bucket).upload(objectPath, params.buffer, {
    contentType: params.mimeType,
    cacheControl: '31536000',
    upsert: false
  });

  if (error) {
    throw new Error(`Storage upload failed: ${error.message}`);
  }

  const { data: pub } = supabase.storage.from(bucket).getPublicUrl(data.path);
  return {
    storageKey: `${bucket}/${data.path}`,
    imageUrl: pub.publicUrl,
    bucket,
    mimeType: params.mimeType,
    fileSize: params.buffer.byteLength,
    originalFilename: params.originalFilename
  };
}

/**
 * Canonical product image resolver.
 * Strictly reads real database ProductImage records first, then legacy variant JSON.
 * NEVER returns Unsplash, placeholder, AI-generated, or unrelated product images.
 */
export function resolveProductImages(product: {
  id?: string;
  name?: string;
  images?: Array<{
    id: string;
    productId?: string;
    imageUrl: string;
    storageKey?: string | null;
    originalFilename?: string | null;
    altText?: string | null;
    mimeType?: string | null;
    fileSize?: number | null;
    sortOrder?: number;
    isPrimary?: boolean;
    sourceType?: string;
  }>;
  variants?: Array<{ attributes?: string | Record<string, any> | null }>;
}): { primaryImage: string; images: string[]; gallery: ProductImageDTO[] } {
  const dbRows = Array.isArray(product.images) ? [...product.images] : [];

  if (dbRows.length > 0) {
    dbRows.sort((a, b) => {
      if (Boolean(a.isPrimary) !== Boolean(b.isPrimary)) return a.isPrimary ? -1 : 1;
      return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
    });

    const gallery: ProductImageDTO[] = dbRows.map((row, idx) => ({
      id: row.id,
      productId: row.productId || product.id,
      imageUrl: row.imageUrl,
      storageKey: row.storageKey ?? null,
      originalFilename: row.originalFilename ?? null,
      altText: row.altText ?? product.name ?? null,
      mimeType: row.mimeType ?? null,
      fileSize: row.fileSize ?? null,
      sortOrder: row.sortOrder ?? idx,
      isPrimary: idx === 0 ? true : Boolean(row.isPrimary),
      sourceType: row.sourceType || 'UPLOAD'
    }));

    return {
      primaryImage: gallery[0]?.imageUrl || '',
      images: gallery.map((g) => g.imageUrl),
      gallery
    };
  }

  // Backward-compatible fallback to legacy ProductVariant.attributes JSON (still genuine saved URLs only)
  const urls: string[] = [];
  for (const v of product.variants || []) {
    if (!v?.attributes) continue;
    try {
      const parsed = typeof v.attributes === 'string' ? JSON.parse(v.attributes) : v.attributes;
      if (typeof parsed?.image === 'string' && parsed.image.trim() && !urls.includes(parsed.image.trim())) {
        urls.push(parsed.image.trim());
      }
      if (Array.isArray(parsed?.images)) {
        for (const u of parsed.images) {
          if (typeof u === 'string' && u.trim() && !urls.includes(u.trim())) {
            urls.push(u.trim());
          }
        }
      }
    } catch (_) {}
  }

  const gallery: ProductImageDTO[] = urls.map((url, idx) => ({
    id: `legacy-${product.id || 'p'}-${idx}`,
    productId: product.id,
    imageUrl: url,
    storageKey: null,
    originalFilename: null,
    altText: product.name || null,
    mimeType: null,
    fileSize: null,
    sortOrder: idx,
    isPrimary: idx === 0,
    sourceType: 'LEGACY_MIGRATED'
  }));

  return {
    primaryImage: urls[0] || '',
    images: urls,
    gallery
  };
}

/**
 * Normalizes incoming image inputs (strings or ProductImageInput objects),
 * deduplicates by URL, enforces max count, and ensures exactly one primary image.
 */
export function normalizeImageInputs(
  rawImages: Array<string | ProductImageInput> | undefined | null,
  fallbackSingleImage?: string | null,
  defaultAltText?: string
): ProductImageInput[] | undefined {
  if (rawImages === undefined && fallbackSingleImage === undefined) {
    return undefined; // Explicitly signals: DO NOT touch existing product images
  }

  const list: ProductImageInput[] = [];
  const seen = new Set<string>();

  const pushItem = (item: string | ProductImageInput) => {
    const obj: ProductImageInput =
      typeof item === 'string' ? { imageUrl: item } : item;
    const url = String(obj.imageUrl || '').trim();
    if (!url || seen.has(url)) return;
    if (list.length >= MAX_IMAGES_PER_PRODUCT) return;
    seen.add(url);
    list.push({
      id: obj.id,
      imageUrl: url,
      storageKey: obj.storageKey ?? null,
      originalFilename: obj.originalFilename ?? null,
      altText: obj.altText ?? defaultAltText ?? null,
      mimeType: obj.mimeType ?? null,
      fileSize: typeof obj.fileSize === 'number' ? obj.fileSize : null,
      isPrimary: Boolean(obj.isPrimary),
      sourceType: obj.sourceType || (url.includes('.supabase.co/storage/') ? 'UPLOAD' : 'EXTERNAL_URL')
    });
  };

  if (Array.isArray(rawImages)) {
    rawImages.forEach(pushItem);
  }
  if (typeof fallbackSingleImage === 'string' && fallbackSingleImage.trim()) {
    if (!seen.has(fallbackSingleImage.trim())) {
      list.unshift({
        imageUrl: fallbackSingleImage.trim(),
        altText: defaultAltText ?? null,
        isPrimary: true,
        sourceType: fallbackSingleImage.includes('.supabase.co/storage/') ? 'UPLOAD' : 'EXTERNAL_URL'
      });
    }
  }

  if (list.length > 0) {
    const primaryIdx = list.findIndex((i) => i.isPrimary);
    const chosen = primaryIdx >= 0 ? primaryIdx : 0;
    return list.map((item, idx) => ({
      ...item,
      sortOrder: idx,
      isPrimary: idx === chosen
    }));
  }

  return [];
}

/**
 * Atomically syncs ProductImage records for a product and keeps primary variant JSON aligned.
 * If normalizedImages is undefined, existing images are preserved untouched.
 */
export async function syncProductImages(
  tx: any,
  productId: string,
  normalizedImages: ProductImageInput[] | undefined,
  productName?: string
): Promise<ProductImageDTO[] | null> {
  if (normalizedImages === undefined) {
    return null;
  }

  await tx.productImage.deleteMany({ where: { productId } });

  const createdRows: ProductImageDTO[] = [];
  for (let idx = 0; idx < normalizedImages.length; idx++) {
    const item = normalizedImages[idx];
    const row = await tx.productImage.create({
      data: {
        productId,
        imageUrl: item.imageUrl,
        storageKey: item.storageKey ?? null,
        originalFilename: item.originalFilename ?? null,
        altText: item.altText || productName || null,
        mimeType: item.mimeType ?? null,
        fileSize: item.fileSize ?? null,
        sortOrder: idx,
        isPrimary: Boolean(item.isPrimary),
        sourceType: String(item.sourceType || 'UPLOAD')
      }
    });
    createdRows.push(row);
  }

  // Keep primary variant JSON attributes synced for any legacy consumers
  const primaryVariant = await tx.productVariant.findFirst({
    where: { productId },
    orderBy: { createdAt: 'asc' }
  });

  if (primaryVariant) {
    let attrs: Record<string, any> = {};
    try {
      attrs =
        typeof primaryVariant.attributes === 'string'
          ? JSON.parse(primaryVariant.attributes)
          : primaryVariant.attributes || {};
    } catch (_) {}

    const primaryRow = createdRows.find((r) => r.isPrimary) || createdRows[0];
    attrs.image = primaryRow?.imageUrl || null;
    attrs.images = createdRows.map((r) => r.imageUrl);

    await tx.productVariant.update({
      where: { id: primaryVariant.id },
      data: { attributes: JSON.stringify(attrs) }
    });
  }

  return createdRows;
}
