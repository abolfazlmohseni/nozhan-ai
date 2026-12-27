import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

function deriveKey(secretOverride?: string): Buffer {
  const source = secretOverride ?? process.env.STORAGE_ENCRYPTION_KEY?.trim() ?? process.env.OTP_SECRET?.trim() ?? '';
  if (!source) {
    throw new Error('STORAGE_ENCRYPTION_SECRET_MISSING');
  }
  return createHash('sha256').update(`noujan-storage-v1:${source}`).digest();
}

export function encryptStorageCredentials(
  credentials: Record<string, string>,
  secretOverride?: string,
): string {
  const key = deriveKey(secretOverride);
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_LENGTH });
  const plaintext = Buffer.from(JSON.stringify(credentials), 'utf8');
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `v1:${iv.toString('base64')}:${authTag.toString('base64')}:${ciphertext.toString('base64')}`;
}

export function decryptStorageCredentials(
  encryptedPayload: string | null | undefined,
  secretOverride?: string,
): Record<string, string> {
  if (!encryptedPayload) return {};
  const parts = encryptedPayload.split(':');
  if (parts.length !== 4 || parts[0] !== 'v1') {
    throw new Error('INVALID_ENCRYPTED_STORAGE_CREDENTIALS');
  }
  const key = deriveKey(secretOverride);
  const iv = Buffer.from(parts[1], 'base64');
  const authTag = Buffer.from(parts[2], 'base64');
  const ciphertext = Buffer.from(parts[3], 'base64');

  const decipher = createDecipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_LENGTH });
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  const parsed: unknown = JSON.parse(decrypted);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('INVALID_DECRYPTED_STORAGE_CREDENTIALS');
  }
  const result: Record<string, string> = {};
  for (const [k, v] of Object.entries(parsed)) {
    if (typeof v === 'string') result[k] = v;
  }
  return result;
}
