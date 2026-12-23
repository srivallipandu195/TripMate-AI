import crypto from 'node:crypto';

let cachedEphemeralKey: Buffer | null = null;

function getEncryptionKey(): Buffer {
  const configured = process.env['DOCUMENT_ENCRYPTION_KEY']?.trim();
  if (configured) {
    return crypto.createHash('sha256').update(configured).digest();
  }
  if (!cachedEphemeralKey) {
    cachedEphemeralKey = crypto.randomBytes(32);
    console.warn(
      'DOCUMENT_ENCRYPTION_KEY is not set; using an in-memory session key for document encryption. Set DOCUMENT_ENCRYPTION_KEY in Settings > Secrets for persistent decryption across restarts.',
    );
  }
  return cachedEphemeralKey;
}

export function encryptBuffer(plain: Buffer): {
  encryptedData: string;
  iv: string;
  authTag: string;
} {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    encryptedData: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
  };
}

export function decryptBuffer(
  encryptedDataB64: string,
  ivB64: string,
  authTagB64: string,
): Buffer {
  const key = getEncryptionKey();
  const iv = Buffer.from(ivB64, 'base64');
  const authTag = Buffer.from(authTagB64, 'base64');
  const encrypted = Buffer.from(encryptedDataB64, 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]);
}

export function maskIdNumber(raw?: string | null): string {
  if (!raw) return '';
  const cleaned = raw.replace(/[^a-zA-Z0-9]/g, '');
  if (!cleaned) return '';
  if (cleaned.length <= 4) return '•'.repeat(cleaned.length);
  return `${'•'.repeat(Math.min(cleaned.length - 4, 8))}${cleaned.slice(-4).toUpperCase()}`;
}

export function sanitizeFilename(raw: string): string {
  const base = raw.replace(/[/\\]/g, '_').replace(/[^\w.\- ]+/g, '').trim();
  if (!base) return 'document';
  return base.slice(0, 120);
}

export function verifyDocumentMagicBytes(
  buf: Buffer,
  mimeType: 'application/pdf' | 'image/jpeg' | 'image/png',
): boolean {
  if (buf.length < 4) return false;
  if (mimeType === 'application/pdf') {
    return buf.subarray(0, 4).toString('ascii') === '%PDF';
  }
  if (mimeType === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  return false;
}
