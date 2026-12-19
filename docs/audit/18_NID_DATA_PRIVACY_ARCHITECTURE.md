# 18 — NID / ID Card Data Privacy Architecture

## Implemented Privacy Controls
- **Explicit Consent Required:** `POST /api/ocr/extract` rejects requests unless `consentGiven === true` and records `consentTimestamp`.
- **Authenticated Encryption:** Raw ID numbers are encrypted with **AES-256-GCM** (`frontend/src/lib/services/encryptionService.ts`) and stored only in `IdentityDocument.encryptedNumber`.
- **Masked Display Only:** `OcrExtractionRecord.maskedIdNumber` and `IdentityDocument.maskedNumber` expose only the last 4 characters (e.g., `*********6789`).
- **Clear Non-Official Verification Status:** `verificationStatus` starts as `UNVERIFIED_OCR`, moves to `PENDING_REVIEW` only after explicit user confirmation (`POST /api/ocr/confirm`), and becomes `MANUAL_VERIFIED` or `REJECTED` only after authorized admin review. **Never represented as government NID verification.**
- **Private Storage Reference:** Stores `storageKey` only (no public URL).
- **Retention & Audit:** `retentionExpiresAt` defaults to 1 year; every privileged view or review decision in `/api/admin/identity` logs an `IdentityAccessLog` row.

## Pending Security Hardening
- Require dedicated 32-byte `IDENTITY_ENCRYPTION_KEY` in production (remove dev fallback).
- Wire private Supabase Storage bucket with short-lived signed URLs.
- Add automated deletion cron for expired retention records.
