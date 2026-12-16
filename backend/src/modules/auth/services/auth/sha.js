import { createHash } from 'node:crypto';

export const sha = v => createHash('sha256').update(v).digest('hex');
