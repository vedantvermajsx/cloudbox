import { createChallenge } from './createChallenge.js';

// Making a challenge is cheap but it does not belong on the request path: keep
// a store of ready ones (up to STORE) and refill it as fast as we can, so a
// burst is answered instantly. A stored challenge is discarded once it has aged
// past USABLE_MS, so a client is never handed one that is about to expire.
const STORE = 100;
const USABLE_MS = 5 * 60_000; // a challenge lives 10 minutes; keep served ones well inside that
const store = [];
let pending = 0;

/** Top the store back up to STORE, generating as many at once as it can. */
function refill() {
  while (store.length + pending < STORE) {
    pending++;
    createChallenge()
      .then(challenge => store.push({ at: Date.now(), challenge }))
      .catch(() => {})
      .finally(() => { pending--; });
  }
}

/** Hand out a ready challenge, then start refilling the store. */
export async function takeChallenge() {
  const now = Date.now();
  let entry;
  while ((entry = store.shift())) if (now - entry.at <= USABLE_MS) break; // shift() drops aged-out ones as it goes
  refill();
  return entry ? entry.challenge : createChallenge();
}

refill(); // fill the store at startup
