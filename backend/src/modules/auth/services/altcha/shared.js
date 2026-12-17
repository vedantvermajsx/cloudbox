import { Cache } from '../../../cache/cache.service.js';
import { env } from '../../../../config/env.js';

// Self-hosted proof of work: the widget solves this in the browser and the check
// runs here, so nothing depends on a third-party domain. SHA-256 ships with the
// widget, so the browser needs no extra worker import.
export const ALGORITHM = 'SHA-256';
export const COST = 1000;
export const KEY_LENGTH = 32;
export const CHALLENGE_TTL_MS = 10 * 60_000;
export const hmacSecret = env.ALTCHA_HMAC_SECRET;
// A challenge may be solved once; a replay is rejected until its record expires.
export const spentChallenges = new Cache(10_000);
