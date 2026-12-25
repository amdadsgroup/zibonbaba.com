import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { prisma } from '@/lib/prisma';
import { requireSeller } from '@/lib/auth';
import {
  calculateSellerProfileCompletion,
  ensureSellerBusinessProfile
} from '@/lib/services/sellerProfileService';

const MAX_DOC_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_DOC_TYPES = new Set([
  'TRADE_LICENSE',
  'BUSINESS_REGISTRATION',
  'IDENTITY_DOCUMENT',
  'OTHER'
]);

function detectAllowedDocMime(buf: Buffer): string | null {
  if (buf.length < 4) return null;
  // PDF: %PDF
  if (buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46) {
    return 'application/pdf';
  }
  // JPEG
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return 'image/png';
  }
  // WebP
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

function getPrivateDocsRoot(): string {
  return path.join(process.cwd(), '.private-storage', 'seller-docs');
}

export async function POST(request: Request) {
  try {
    const { context, error, status } = await requireSeller(request);
    if (error || !context || !context.store) {
      return NextResponse.json(
        { error: error || 'Store not found for this seller.' },
        { status: status || 404 }
      );
    }

    const formData = await request.formData();
    const file = formData.get('file');
    const rawDocType = String(formData.get('documentType') || 'OTHER').toUpperCase().trim();
    const title = String(formData.get('title') || '').trim() || null;

    if (!ALLOWED_DOC_TYPES.has(rawDocType)) {
      return NextResponse.json(
        { error: 'Invalid document type.' },
        { status: 400 }
      );
    }

    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: 'A document file is required.' }, { status: 400 });
    }

    if (file.size > MAX_DOC_BYTES) {
      return NextResponse.json(
        { error: 'Document exceeds the 10 MB maximum file size limit.' },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const mimeType = detectAllowedDocMime(buffer);
    if (!mimeType) {
      return NextResponse.json(
        { error: 'Unsupported document format. Allowed: PDF, JPEG, PNG, WebP.' },
        { status: 400 }
      );
    }

    const ext =
      mimeType === 'application/pdf'
        ? '.pdf'
        : mimeType === 'image/png'
          ? '.png'
          : mimeType === 'image/webp'
            ? '.webp'
            : '.jpg';

    const storeId = context.store.id;
    const profile = await ensureSellerBusinessProfile(storeId);
    const randomName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
    const storageKey = `${storeId}/${randomName}`;

    // Store strictly outside /public in private storage
    const destDir = path.join(getPrivateDocsRoot(), storeId);
    fs.mkdirSync(destDir, { recursive: true });
    fs.writeFileSync(path.join(destDir, randomName), buffer);

    const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);

    const doc = await prisma.sellerDocument.create({
      data: {
        storeId,
        profileId: profile?.id || null,
        documentType: rawDocType,
        title,
        fileName: safeFileName,
        storageKey,
        mimeType,
        fileSize: buffer.length,
        status: 'PENDING',
        uploadedById: context.user.id
      },
      select: {
        id: true,
        documentType: true,
        title: true,
        fileName: true,
        mimeType: true,
        fileSize: true,
        status: true,
        createdAt: true
      }
    });

    // Recompute completion percentage
    if (profile) {
      const allDocs = await prisma.sellerDocument.findMany({
        where: { storeId },
        select: { documentType: true, status: true }
      });
      const completion = calculateSellerProfileCompletion(profile, context.store, allDocs);
      await prisma.sellerBusinessProfile.update({
        where: { id: profile.id },
        data: { completionPercent: completion.percentage }
      });
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Verification document uploaded securely to private storage.',
        document: doc
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error('Seller Document Upload Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { context, error, status } = await requireSeller(request);
    if (error || !context || !context.store) {
      return NextResponse.json({ error: error || 'Unauthorized' }, { status: status || 401 });
    }

    const { searchParams } = new URL(request.url);
    const docId = searchParams.get('id');
    if (!docId) {
      return NextResponse.json({ error: 'Document id is required.' }, { status: 400 });
    }

    const doc = await prisma.sellerDocument.findUnique({ where: { id: docId } });
    if (!doc || doc.storeId !== context.store.id) {
      return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
    }

    // Delete file from private storage if present
    const fullPath = path.join(getPrivateDocsRoot(), doc.storageKey);
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }

    await prisma.sellerDocument.delete({ where: { id: doc.id } });

    return NextResponse.json({ success: true, message: 'Document removed.' });
  } catch (err: any) {
    console.error('Seller Document DELETE Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
