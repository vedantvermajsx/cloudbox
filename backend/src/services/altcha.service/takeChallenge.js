import { createChallenge } from './createChallenge.js';
import { refill } from './refill.js';
import { challengePool, USABLE_MS } from './state.js';

export async function takeChallenge() {
  const now = Date.now();
  let entry;
  while ((entry = challengePool.entries.shift())) {
    if (now - entry.createdAt <= USABLE_MS) break;
  }
  refill();
  return entry ? entry.challenge : createChallenge();
}
