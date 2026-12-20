import { createChallenge } from './createChallenge.js';
import { challengePool, POOL_SIZE } from './state.js';

export function refill() {
  while (challengePool.entries.length + challengePool.pending < POOL_SIZE) {
    challengePool.pending += 1;
    createChallenge()
      .then((challenge) => challengePool.entries.push({ createdAt: Date.now(), challenge }))
      .catch(() => {})
      .finally(() => {
        challengePool.pending -= 1;
      });
  }
}
