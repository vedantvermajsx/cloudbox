import { createHash } from 'node:crypto';

export function sha(value) {
  return createHash('sha256').update(value).digest('hex');
}
