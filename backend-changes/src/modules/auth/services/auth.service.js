import { revokeCachedSessions } from '../../cache/cache.service.js';
import { createHash, createHmac, randomInt, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import argon2 from 'argon2';
import OTPRecord from '../models/OTPRecord.js';
import RefreshSession from '../models/RefreshSession.js';
import User from '../../users/models/User.js';
import { env, prod } from '../../../config/env.js';
import { queueMail } from '../../queue/jobs/sendMail.job.js';
import { otpEmail, passwordChangedEmail } from '../../notifications/templates/otpEmail.js';
import { PENDING_SIGNUP_MS } from '../../../shared/constants/limits.js';
import { fail } from '../../../shared/errors/AppError.js';
const WEEK = 7 * 86400_000;
export const sha = v => createHash('sha256').update(v).digest('hex');
// Domain-separate the OTP key from the refresh-token key. OTP_SECRET is
// optional; without it the key is derived from JWT_REFRESH_SECRET.
const otpKey = createHmac('sha256', env.OTP_SECRET || env.JWT_REFRESH_SECRET).update('cloudbox:otp:v1').digest();
const otpHash = (email, purpose, code) => createHmac('sha256', otpKey).update(`otp:${email}:${purpose}:${code}`).digest('hex');
export const hashPassword = p => argon2.hash(p, { type: argon2.argon2id });
export const passwordOf = v => typeof v === 'string' && v.length >= 8 && v.length <= 128 ? v : fail(400, 'Password needs 8 to 128 characters');

/** Creates or replaces the code (the old one stops working). At most one per minute. */
export async function issueOtp(email, purpose, deliver = true, name) {
  const code = String(randomInt(0, 100000)).padStart(5, '0'), now = Date.now();
  const hash = otpHash(email, purpose, code);
  try {
    await OTPRecord.updateOne({ email, purpose, sentAt: { $lt: new Date(now - 60_000) } },
      { hash, attempts: 0, sentAt: new Date(now), expiresAt: new Date(now + 300_000), purgeAt: new Date(now + PENDING_SIGNUP_MS) }, { upsert: true });
  } catch (e) {
    if (e.code === 11000) fail(429, 'Wait a minute before requesting another code');
    throw e;
  }
  if (!deliver) return;
  // If every retry fails, allow an immediate resend. Keep the code itself
  // valid in case EmailJS accepted an attempt but the response was lost. The
  // hash check leaves a newer code untouched.
  const allowRetry = () => OTPRecord.updateOne({ email, purpose, hash }, { sentAt: new Date(0) });
  try {
    queueMail(email, otpEmail(purpose, code, name), { onFailed: allowRetry });
  } catch (e) {
    console.error('Email queue unavailable:', e.message);
    // No send was attempted, so retire the code as well as the cooldown.
    await OTPRecord.updateOne({ email, purpose, hash }, { $unset: { hash: 1 }, sentAt: new Date(0) })
      .catch(err => console.error('Could not retire OTP:', err.message));
    fail(503, 'We could not send the email. Try again.');
  }
}
const MAX_TRIES = 3;
const LOCKED = 'Too many wrong codes. That code was deleted, so request a new code.';
/** Single use. The third wrong guess deletes the code. */
export async function consumeOtp(email, purpose, code) {
  const live = { email, purpose, expiresAt: { $gt: new Date() } };
  // counting first, atomically, means parallel guesses cannot get extra tries
  const counted = await OTPRecord.findOneAndUpdate({ ...live, hash: { $exists: true }, attempts: { $lt: MAX_TRIES } }, { $inc: { attempts: 1 } }, { new: true });
  if (!counted) fail(400, await OTPRecord.exists({ ...live, attempts: { $gte: MAX_TRIES } }) ? LOCKED : 'Invalid or expired code. Request a new one.');
  const record = await OTPRecord.findOneAndDelete({ ...live, hash: otpHash(email, purpose, code) });
  if (record) return record;
  const left = MAX_TRIES - counted.attempts;
  if (left > 0) fail(400, `Wrong code. ${left} ${left === 1 ? 'try' : 'tries'} left.`);
  // remove only the code and allow a new one straight away
  await OTPRecord.updateOne({ _id: counted._id, hash: counted.hash }, { $unset: { hash: 1 }, sentAt: new Date(0) });
  fail(400, LOCKED);
}

export const cookieOptions = { httpOnly: true, secure: prod, sameSite: prod ? 'none' : 'lax', path: '/api/auth' };
function issueTokens(res, user, sid, jti, remember) {
  res.cookie('refresh', jwt.sign({ sid, jti }, env.JWT_REFRESH_SECRET, { expiresIn: '7d' }), { ...cookieOptions, ...(remember && { maxAge: WEEK }) });
  return { accessToken: jwt.sign({ sub: user.id, sid }, env.JWT_ACCESS_SECRET, { expiresIn: '15m' }), user: { name: user.name, email: user.email } };
}
const readRefresh = token => { try { return jwt.verify(token, env.JWT_REFRESH_SECRET, { algorithms: ['HS256'] }); } catch { return null; } };
export async function startSession(res, user, remember) {
  const sid = randomUUID(), jti = randomUUID();
  await RefreshSession.create({ _id: sid, jti, userId: user.id, remember, expiresAt: new Date(Date.now() + WEEK) });
  return issueTokens(res, user, sid, jti, remember);
}
export async function rotateSession(res, token) {
  const claims = readRefresh(token), jti = randomUUID();
  const session = claims && await RefreshSession.findOneAndUpdate({ _id: claims.sid, jti: claims.jti }, { jti, expiresAt: new Date(Date.now() + WEEK) });
  if (!session && claims) { await RefreshSession.deleteOne({ _id: claims.sid }); revokeCachedSessions(); } // an old token was replayed
  const user = session && await User.findById(session.userId);
  return user ? issueTokens(res, user, claims.sid, jti, session.remember) : fail(401, 'Session expired. Log in again.');
}
export async function endSession(token) {
  const claims = readRefresh(token);
  if (claims) { await RefreshSession.deleteOne({ _id: claims.sid }); revokeCachedSessions(); }
}
/** Used by reset and change: signs out every device and tells the owner. */
export async function setPassword(user, password) {
  await User.updateOne({ _id: user.id }, { passwordHash: await hashPassword(password) });
  await Promise.all([RefreshSession.deleteMany({ userId: user.id }), OTPRecord.deleteMany({ email: user.email, purpose: 'reset' })]);
  revokeCachedSessions();
  try { queueMail(user.email, passwordChangedEmail(user.name)); }
  catch (e) { console.error('Email queue unavailable:', e.message); }
}
