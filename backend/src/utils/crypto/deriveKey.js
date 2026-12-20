import { createHash } from 'node:crypto';

export function deriveKey(secret) {
  return createHash('sha256').update(`cloudbox:share:${secret}`).digest();
}
