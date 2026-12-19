/**
 * Zibonbaba.com — Sensitive Identity Data Encryption & Masking Service
 * Uses AES-256-GCM authenticated encryption.
 * Never logs or exposes plaintext NID / ID numbers.
 */

import crypto from 'crypto';

function getEncryptionKey(): Buffer {
  const raw =
    process.env.IDENTITY_ENCRYPTION_KEY ||
    process.env.JWT_SECRET ||
    'zibonbaba-default-dev-key-must-be-set-in-production';
  return crypto.createHash('sha256').update(raw).digest();
}

export function encryptSensitiveValue(plainText: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSensitiveValue(cipherPayload: string): string {
  const parts = cipherPayload.split(':');
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted payload format.');
  }
  const [ivHex, authTagHex, encryptedHex] = parts;
  const key = getEncryptionKey();
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const encrypted = Buffer.from(encryptedHex, 'hex');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return decrypted.toString('utf8');
}

/**
 * Mask an ID number so only the last 4 characters are visible.
 * Example: "1990123456789" -> "********6789"
 */
export function maskIdNumber(value: string | null | undefined): string | null {
  if (!value) return null;
  const cleaned = value.trim();
  if (cleaned.length <= 4) return '****';
  return `${'*'.repeat(Math.max(4, cleaned.length - 4))}${cleaned.slice(-4)}`;
}
