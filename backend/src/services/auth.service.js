import { createHmac, createHash, randomInt, randomUUID } from 'node:crypto';
import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { env, prod } from '../config/env.js';
import { fail } from '../errors/AppError.js';
import { authRepository } from '../repositories/auth.repository.js';
import { PENDING_SIGNUP_MS } from '../constants/limits.js';
import { isDuplicate } from '../utils/repositoryHelpers.js';
import { queueMail } from '../queue/sendMail.job.js';
import { otpEmail, passwordChangedEmail } from '../templates/authEmails.js';
import { userRepository } from '../repositories/user.repository.js';

const WEEK = 7 * 86400_000;
// Domain-separate the OTP key from the refresh-token key. OTP_SECRET is
// optional; without it the key is derived from JWT_REFRESH_SECRET.
const otpKey = createHmac('sha256', env.OTP_SECRET || env.JWT_REFRESH_SECRET).update('cloudbox:otp:v1').digest();
const MAX_TRIES = 3;
const LOCKED = 'Too many wrong codes. That code was deleted, so request a new code.';
export const cookieOptions = { httpOnly: true, secure: prod, sameSite: prod ? 'none' : 'lax', path: '/api/auth' };

export const sha = v => createHash('sha256').update(v).digest('hex');

export const hashPassword = p => argon2.hash(p, { type: argon2.argon2id });

export const passwordOf = v => typeof v === 'string' && v.length >= 8 && v.length <= 128 ? v : fail(400, 'Password needs 8 to 128 characters');

const otpHash = (email, purpose, code) => createHmac('sha256', otpKey).update(`otp:${email}:${purpose}:${code}`).digest('hex');

/** Creates or replaces the code (the old one stops working). At most one per minute. */
export async function issueOtp(email, purpose, deliver = true, name) {
  const code = String(randomInt(0, 100000)).padStart(5, '0'), now = Date.now();
  const hash = otpHash(email, purpose, code);
  try {
    await authRepository.saveOtp(email, purpose,
      { hash, attempts: 0, sentAt: new Date(now), expiresAt: new Date(now + 300_000), purgeAt: new Date(now + PENDING_SIGNUP_MS) }, new Date(now - 60_000));
  } catch (e) {
    if (isDuplicate(e)) fail(429, 'Wait a minute before requesting another code');
    throw e;
  }
  if (!deliver) return;
  // If every retry fails, allow an immediate resend. Keep the code itself
  // valid in case EmailJS accepted an attempt but the response was lost. The
  // hash check leaves a newer code untouched.
  const allowRetry = () => authRepository.releaseOtpCooldown(email, purpose, hash);
  try {
    queueMail(email, otpEmail(purpose, code, name), { onFailed: allowRetry });
  } catch (e) {
    console.error('Email queue unavailable:', e.message);
    // No send was attempted, so retire the code as well as the cooldown.
    await authRepository.retireOtp(email, purpose, hash)
      .catch(err => console.error('Could not retire OTP:', err.message));
    fail(503, 'We could not send the email. Try again.');
  }
}

/** Single use. The third wrong guess deletes the code. */
export async function consumeOtp(email, purpose, code) {
  // counting first, atomically, means parallel guesses cannot get extra tries
  const counted = await authRepository.countOtpAttempt(email, purpose, MAX_TRIES);
  if (!counted) fail(400, await authRepository.isOtpLocked(email, purpose, MAX_TRIES) ? LOCKED : 'Invalid or expired code. Request a new one.');
  const record = await authRepository.takeOtp(email, purpose, otpHash(email, purpose, code));
  if (record) return record;
  const left = MAX_TRIES - counted.attempts;
  if (left > 0) fail(400, `Wrong code. ${left} ${left === 1 ? 'try' : 'tries'} left.`);
  // remove only the code and allow a new one straight away
  await authRepository.lockOtp(counted.id, counted.hash);
  fail(400, LOCKED);
}

function issueTokens(res, user, sid, jti, remember) {
  res.cookie('refresh', jwt.sign({ sid, jti }, env.JWT_REFRESH_SECRET, { expiresIn: '7d' }), { ...cookieOptions, ...(remember && { maxAge: WEEK }) });
  return { accessToken: jwt.sign({ sub: user.id, sid }, env.JWT_ACCESS_SECRET, { expiresIn: '15m' }), user: { name: user.name, email: user.email, settings: user.settings } };
}

export async function startSession(res, user, remember) {
  const sid = randomUUID(), jti = randomUUID();
  await authRepository.createSession({ id: sid, jti, userId: user.id, remember, expiresAt: new Date(Date.now() + WEEK) });
  return issueTokens(res, user, sid, jti, remember);
}

const readRefresh = token => { try { return jwt.verify(token, env.JWT_REFRESH_SECRET, { algorithms: ['HS256'] }); } catch { return null; } };

export async function rotateSession(res, token) {
  const claims = readRefresh(token), jti = randomUUID();
  const session = claims && await authRepository.rotateSession(claims.sid, claims.jti, jti, new Date(Date.now() + WEEK));
  if (!session && claims) await authRepository.deleteSession(claims.sid); // an old token was replayed
  const user = session && await userRepository.findProfileById(session.userId);
  return user ? issueTokens(res, user, claims.sid, jti, session.remember) : fail(401, 'Session expired. Log in again.');
}

export async function endSession(token) {
  const claims = readRefresh(token);
  if (claims) await authRepository.deleteSession(claims.sid);
}

/** Used by reset and change: signs out every device and tells the owner. */
export async function setPassword(user, password) {
  await userRepository.updatePasswordHash(user.id, await hashPassword(password));
  await Promise.all([authRepository.deleteUserSessions(user.id), authRepository.deleteResetOtps(user.email)]);
  try { queueMail(user.email, passwordChangedEmail(user.name)); }
  catch (e) { console.error('Email queue unavailable:', e.message); }
}
