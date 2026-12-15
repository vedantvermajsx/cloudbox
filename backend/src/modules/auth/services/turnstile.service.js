import { fail } from '../../../shared/errors/AppError.js';

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/**
 * Validate a Cloudflare Turnstile token server-side via siteverify,
 * enforcing single-use success, expected action, and allowed frontend hostnames.
 */
export async function verifyTurnstile({ token, expectedAction, remoteip, secret, hostnames }) {
  if (!secret) return; // development/test only; production requires TURNSTILE_SECRET_KEY
  const allowedHostnames = new Set(hostnames);
  if (typeof token !== 'string' || token.length === 0 || token.length > 2048 || allowedHostnames.size === 0) {
    fail(400, 'CAPTCHA failed. Try again.');
  }

  let result;
  try {
    const res = await fetch(SITEVERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      signal: AbortSignal.timeout(10_000),
      body: new URLSearchParams({
        secret,
        response: token,
        ...(remoteip && { remoteip }),
      }),
    });
    if (!res.ok) throw new Error(`siteverify ${res.status}`);
    result = await res.json();
  } catch {
    fail(400, 'CAPTCHA failed. Try again.');
  }

  if (!result?.success || result.action !== expectedAction || !allowedHostnames.has(result.hostname)) {
    fail(400, 'CAPTCHA failed. Try again.');
  }
}
