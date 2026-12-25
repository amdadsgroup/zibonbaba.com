import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import {
  MAX_IMAGE_FILE_SIZE_BYTES,
  MAX_IMAGES_PER_PRODUCT,
  detectImageSignature,
  uploadImageBufferToStorage
} from '@/lib/services/productImageService';

const ALLOWED_BANNER_UPLOAD_ROLES = new Set([
  'ADMIN',
  'SUPER_ADMIN',
  'MANAGER',
  'MARKETING'
]);

const ALLOWED_UPLOAD_ROLES = new Set([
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
      return NextResponse.json({ error: 'Authentication required to upload files.' }, { status: 401 });
    }

    const bucket = request.headers.get('x-upload-bucket') || undefined;
    const formData = await request.formData();
    const formBucket = (formData.get('bucket') as string) || bucket || 'products';
    const customFolder = (formData.get('folder') as string) || 'products';

    // Banner uploads require Admin / Marketing privileges
    if (formBucket === 'banners' && !ALLOWED_BANNER_UPLOAD_ROLES.has(authUser.role.toUpperCase())) {
      return NextResponse.json(
        { error: 'Permission denied. Only authorized Administrators can upload homepage banners.' },
        { status: 403 }
      );
    }

    // Non-avatar uploads require Admin or Seller privileges
    if (formBucket !== 'avatars' && !ALLOWED_UPLOAD_ROLES.has(authUser.role.toUpperCase())) {
      return NextResponse.json(
        { error: 'Permission denied. Only authorized Administrators and Sellers can upload product assets.' },
        { status: 403 }
      );
    }

    // Support both single `file` and multiple `files` fields
    const collectedFiles: File[] = [];
    const multiFiles = formData.getAll('files');
    for (const entry of multiFiles) {
      if (entry instanceof File && entry.size > 0) collectedFiles.push(entry);
    }
    const singleFile = formData.get('file');
    if (singleFile instanceof File && singleFile.size > 0) {
      collectedFiles.push(singleFile);
    }

    if (collectedFiles.length === 0) {
      return NextResponse.json({ error: 'At least one image file is required.' }, { status: 400 });
    }

    if (collectedFiles.length > MAX_IMAGES_PER_PRODUCT) {
      return NextResponse.json(
        { error: `Maximum ${MAX_IMAGES_PER_PRODUCT} images can be uploaded per request.` },
        { status: 400 }
      );
    }

    const uploaded: Array<{
      url: string;
      imageUrl: string;
      storageKey: string;
      bucket: string;
      originalFilename: string;
      mimeType: string;
      fileSize: number;
      sourceType: 'UPLOAD';
    }> = [];

    const errors: Array<{ filename: string; error: string }> = [];

    for (const file of collectedFiles) {
      if (file.size > MAX_IMAGE_FILE_SIZE_BYTES) {
        errors.push({
          filename: file.name,
          error: 'File exceeds the 10 MB maximum size limit.'
        });
        continue;
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      const signature = detectImageSignature(buffer);

      if (!signature.valid || !signature.mimeType) {
        errors.push({
          filename: file.name,
          error: 'Unsupported or invalid image file signature. Allowed formats: JPEG, PNG, WebP, GIF, AVIF.'
        });
        continue;
      }

      try {
        const stored = await uploadImageBufferToStorage({
          buffer,
          mimeType: signature.mimeType,
          originalFilename: file.name,
          bucket: formBucket,
          folder: `${customFolder}/${authUser.id.slice(0, 8)}`
        });

        uploaded.push({
          url: stored.imageUrl,
          imageUrl: stored.imageUrl,
          storageKey: stored.storageKey,
          bucket: stored.bucket,
          originalFilename: stored.originalFilename,
          mimeType: stored.mimeType,
          fileSize: stored.fileSize,
          sourceType: 'UPLOAD'
        });
      } catch (uploadErr: any) {
        errors.push({
          filename: file.name,
          error: uploadErr?.message || 'Storage upload failed.'
        });
      }
    }

    if (uploaded.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: errors[0]?.error || 'All uploads failed.',
          errors
        },
        { status: 400 }
      );
    }

    const first = uploaded[0];
    return NextResponse.json({
      success: true,
      url: first.url,
      imageUrl: first.imageUrl,
      path: first.storageKey,
      storageKey: first.storageKey,
      bucket: first.bucket,
      name: first.originalFilename,
      size: first.fileSize,
      type: first.mimeType,
      sourceType: 'UPLOAD',
      files: uploaded,
      errors
    });
  } catch (err: any) {
    console.error('Upload API route error:', err);
    return NextResponse.json(
      { error: err?.message || 'Internal server error during upload.' },
      { status: 500 }
    );
  }
}
