import { createChallenge as altchaChallenge, verifySolution } from "altcha-lib";
import { deriveKey } from "altcha-lib/algorithms/sha";
import { Cache } from "./cache.service.js";
import { env } from "../config/env.js";
import { fail } from "../errors/AppError.js";

const ALGORITHM = "SHA-256";
const COST = 1000;
const KEY_LENGTH = 32;
const CHALLENGE_TTL_MS = 10 * 60_000;
const hmacSecret = env.ALTCHA_HMAC_SECRET;
const spentChallenges = new Cache(10_000);
const STORE = 100;
const USABLE_MS = 5 * 60_000; // a challenge lives 10 minutes;
const store = [];
let pending = 0;

function createChallenge() {
  return altchaChallenge({
    algorithm: ALGORITHM,
    cost: COST,
    keyLength: KEY_LENGTH,
    ...(hmacSecret && { hmacSignatureSecret: hmacSecret }),
    expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS),
  });
}

function refill() {
  while (store.length + pending < STORE) {
    pending++;
    createChallenge()
      .then((challenge) => store.push({ at: Date.now(), challenge }))
      .catch(() => {})
      .finally(() => {
        pending--;
      });
  }
}

export async function takeChallenge() {
  const now = Date.now();
  let entry;
  while ((entry = store.shift())) if (now - entry.at <= USABLE_MS) break;
  refill();
  return entry ? entry.challenge : createChallenge();
}

refill();

const decode = (value) => {
  if (typeof value !== "string" || value.length === 0 || value.length > 4096)
    return null;
  try {
    return JSON.parse(Buffer.from(value, "base64").toString("utf8"));
  } catch {
    return null;
  }
};

export async function verifyPayload(value) {
  if (!hmacSecret) return;
  const { challenge, solution } = decode(value) ?? {};
  const id = challenge?.parameters?.nonce;
  if (!id || !solution) fail(400, "CAPTCHA failed. Try again.");

  let result;
  try {
    result = await verifySolution({
      challenge,
      solution,
      deriveKey,
      hmacSignatureSecret: hmacSecret,
    });
  } catch {
    result = null;
  }
  if (!result?.verified || spentChallenges.get(id))
    fail(400, "CAPTCHA failed. Try again.");
  spentChallenges.set(id, true, CHALLENGE_TTL_MS);
}
