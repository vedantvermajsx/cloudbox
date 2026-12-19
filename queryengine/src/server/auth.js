import { timingSafeEqual } from 'node:crypto';
import { config } from '../config/env.js';

/** Constant-time compare; a missing or differently-sized token is never accepted. */
export function hasAiToken(header) {
  const expected = config.server.token;
  if (!expected || typeof header !== 'string') return false;
  const given = Buffer.from(header);
  const want = Buffer.from(expected);
  return given.length === want.length && timingSafeEqual(given, want);
}
