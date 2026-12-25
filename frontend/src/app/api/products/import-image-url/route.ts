import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import {
  MAX_IMAGES_PER_PRODUCT,
  validateAndDownloadExternalImage,
  uploadImageBufferToStorage
} from '@/lib/services/productImageService';

const ALLOWED_BANNER_ROLES = new Set([
  'ADMIN',
  'SUPER_ADMIN',
  'MANAGER',
  'MARKETING'
]);

const ALLOWED_ROLES = new Set([
  'ADMIN',
  'SUPER_ADMIN',
  'MANAGER',
  'MARKETING',
  'INVENTORY_MANAGER',
  'WAREHOUSE_MANAGER',
  'VENDOR_ADMIN',
  'VENDOR_STAFF',
  'SELLER'
]);

export async function POST(request: Request) {
  try {
    const authUser = await getAuthUser(request);
    if (!authUser) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    if (!ALLOWED_ROLES.has(authUser.role.toUpperCase())) {
      return NextResponse.json(
        { error: 'Only authorized Administrators and Sellers can import image URLs.' },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => null);
    const requestedBucket = typeof body?.bucket === 'string' ? body.bucket.trim().toLowerCase() : 'products';
    const targetBucket = requestedBucket === 'banners' ? 'banners' : 'products';

    if (targetBucket === 'banners' && !ALLOWED_BANNER_ROLES.has(authUser.role.toUpperCase())) {
      return NextResponse.json(
        { error: 'Only authorized Administrators can import homepage banner URLs.' },
        { status: 403 }
      );
    }

    const rawList: string[] = [];

    if (typeof body?.url === 'string' && body.url.trim()) {
      rawList.push(body.url.trim());
    }
    if (Array.isArray(body?.urls)) {
      for (const u of body.urls) {
        if (typeof u === 'string' && u.trim()) rawList.push(u.trim());
      }
    }

    const uniqueUrls = Array.from(new Set(rawList)).slice(0, MAX_IMAGES_PER_PRODUCT);
    if (uniqueUrls.length === 0) {
      return NextResponse.json({ error: 'Provide at least one image URL to import.' }, { status: 400 });
    }

    const imported: Array<{
      sourceUrl: string;
      imageUrl: string;
      storageKey: string | null;
      originalFilename: string;
      mimeType: string;
      fileSize: number;
      sourceType: 'URL_IMPORT' | 'EXTERNAL_URL';
      persistedInStorage: boolean;
      storageNote?: string;
    }> = [];

    const errors: Array<{ url: string; error: string }> = [];

    for (const rawUrl of uniqueUrls) {
      try {
        const downloaded = await validateAndDownloadExternalImage(rawUrl);

        try {
          const stored = await uploadImageBufferToStorage({
            buffer: downloaded.buffer,
            mimeType: downloaded.mimeType,
            originalFilename: downloaded.originalFilename,
            bucket: targetBucket,
            folder: `imported/${authUser.id.slice(0, 8)}`
          });

          imported.push({
            sourceUrl: rawUrl,
            imageUrl: stored.imageUrl,
            storageKey: stored.storageKey,
            originalFilename: stored.originalFilename,
            mimeType: stored.mimeType,
            fileSize: stored.fileSize,
            sourceType: 'URL_IMPORT',
            persistedInStorage: true
          });
        } catch (storageErr: any) {
          // Image URL was validated as a real image; retain canonical external URL transparently
          imported.push({
            sourceUrl: rawUrl,
            imageUrl: downloaded.finalUrl,
            storageKey: null,
            originalFilename: downloaded.originalFilename,
            mimeType: downloaded.mimeType,
            fileSize: downloaded.fileSize,
            sourceType: 'EXTERNAL_URL',
            persistedInStorage: false,
            storageNote: storageErr?.message || 'Retained validated external URL'
          });
        }
      } catch (err: any) {
        errors.push({
          url: rawUrl,
          error: err?.message || 'Unable to validate image URL.'
        });
      }
    }

    if (imported.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: errors[0]?.error || 'No valid images could be imported.',
          imported: [],
          errors
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      imported,
      errors
    });
  } catch (err: any) {
    console.error('Import Image URL API Error:', err);
    return NextResponse.json({ error: 'Unable to process image URL import.' }, { status: 500 });
  }
}
