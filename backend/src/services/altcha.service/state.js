import { Cache } from '../cache.service.js';
import { env } from '../../config/env.js';

export const ALGORITHM = 'SHA-256';
export const COST = 1000;
export const KEY_LENGTH = 32;
export const CHALLENGE_TTL_MS = 10 * 60_000;
export const USABLE_MS = 5 * 60_000;
export const POOL_SIZE = 100;
export const hmacSecret = env.ALTCHA_HMAC_SECRET;
export const spentChallenges = new Cache(10_000);
export const challengePool = { entries: [], pending: 0 };
