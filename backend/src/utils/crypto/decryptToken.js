import { createDecipheriv } from 'node:crypto';
import { deriveKey } from './deriveKey.js';

export function decryptToken(payload, secret) {
  if (typeof payload !== 'string') return null;
  const parts = payload.split('.');
  if (parts.length !== 3) return null;

  try {
    const [iv, authTag, encrypted] = parts.map((part) => Buffer.from(part, 'base64url'));
    const decipher = createDecipheriv('aes-256-gcm', deriveKey(secret), iv);
    decipher.setAuthTag(authTag);
    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}
