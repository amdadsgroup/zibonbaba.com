import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireCustomer } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rateLimit';
import { encryptSensitiveValue, maskIdNumber } from '@/lib/services/encryptionService';

/**
 * Consent-gated NID / ID card OCR extraction endpoint.
 * SECURITY RULES:
 *  - OCR extraction is NOT official government NID verification.
 *  - Explicit user consent is mandatory before storing any document metadata.
 *  - Raw ID numbers are AES-256-GCM encrypted and never returned in plaintext or logged.
 *  - verificationStatus is always set to UNVERIFIED_OCR.
 */
export async function POST(request: Request) {
  const rateLimitRes = checkRateLimit(request, 'ocr-extract', { limit: 10, windowSeconds: 60 });
  if (rateLimitRes) return rateLimitRes;

  const auth = await requireCustomer(request);
  if (auth.error || !auth.user) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const {
      documentType = 'NID',
      storageKey,
      consentGiven,
      extractedFullName,
      extractedDob,
      extractedAddress,
      idNumber
    } = body;

    if (consentGiven !== true) {
      return NextResponse.json(
        { error: 'Explicit user consent is required before processing identity documents.' },
        { status: 400 }
      );
    }

    if (!storageKey || typeof storageKey !== 'string') {
      return NextResponse.json(
        { error: 'Private document storageKey is required.' },
        { status: 400 }
      );
    }

    const masked = maskIdNumber(idNumber);
    const encrypted = idNumber ? encryptSensitiveValue(String(idNumber).trim()) : null;
    const retentionExpiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000); // 1 year retention policy

    const result = await prisma.$transaction(async (tx) => {
      const doc = await tx.identityDocument.create({
        data: {
          userId: auth.user!.id,
          documentType: String(documentType).toUpperCase(),
          storageKey: storageKey.trim(),
          encryptedNumber: encrypted,
          maskedNumber: masked,
          consentGiven: true,
          consentTimestamp: new Date(),
          verificationStatus: 'UNVERIFIED_OCR',
          retentionExpiresAt
        }
      });

      const ocrRecord = await tx.ocrExtractionRecord.create({
        data: {
          userId: auth.user!.id,
          identityDocumentId: doc.id,
          provider: 'OCR_ASSIST_UNVERIFIED',
          extractedFullName: extractedFullName ? String(extractedFullName).trim() : null,
          extractedDob: extractedDob ? String(extractedDob).trim() : null,
          extractedAddress: extractedAddress ? String(extractedAddress).trim() : null,
          maskedIdNumber: masked,
          confidenceScore: extractedFullName && masked ? 85.0 : 50.0,
          userReviewed: false,
          userConfirmed: false
        }
      });

      return { doc, ocrRecord };
    });

    return NextResponse.json(
      {
        success: true,
        disclaimer:
          'OCR extraction only assists form entry and is NOT official government NID verification. Please review and confirm your information.',
        identityDocumentId: result.doc.id,
        verificationStatus: result.doc.verificationStatus,
        ocrRecord: {
          id: result.ocrRecord.id,
          extractedFullName: result.ocrRecord.extractedFullName,
          extractedDob: result.ocrRecord.extractedDob,
          extractedAddress: result.ocrRecord.extractedAddress,
          maskedIdNumber: result.ocrRecord.maskedIdNumber,
          userConfirmed: result.ocrRecord.userConfirmed
        }
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error('OCR Extract Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
