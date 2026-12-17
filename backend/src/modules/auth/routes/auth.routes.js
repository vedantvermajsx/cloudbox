import { Router } from 'express';
import argon2 from 'argon2';
import { userRepository } from '../../users/repositories/user.repository.js';
import { isDuplicate } from '../../../shared/repository/helpers.js';
import { pendingSignups } from '../../cache/cache.service.js';
import { PENDING_SIGNUP_MS } from '../../../shared/constants/limits.js';
import { issueOtp, consumeOtp, startSession, rotateSession, endSession, setPassword, hashPassword, passwordOf, cookieOptions } from '../services/auth.service.js';
import { authIpLimit, authEmailLimit, loginEmailIpLimit, otpSendLimit, logoutLimit, challengeLimit } from '../../gateway/middleware/rateLimit.js';
import { takeChallenge, verifyPayload } from '../services/altcha.service.js';
import { env } from '../../../config/env.js';
import { fail, str } from '../../../shared/errors/AppError.js';
const r = Router();
const emailOf = b => { const v = str(b.email, 'email', 254).toLowerCase(); return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? v : fail(400, 'Invalid email'); };
const codeOf = b => { const v = str(b.otp, 'code', 5); return /^\d{5}$/.test(v) ? v : fail(400, 'Invalid code'); };
const rawPassword = (v, max = 128) => typeof v === 'string' && v.length <= max ? v : '';
const dummyHash = await hashPassword('timing-equaliser'); // unknown emails take as long as wrong passwords
const captcha = req => verifyPayload(req.body?.altcha ?? req.body?.captcha);
// refresh and logout rely on a cookie, so reject other origins
r.use((req, res, next) => { if (req.headers.origin && req.headers.origin !== env.CLIENT_URL) fail(403, 'Origin not allowed'); next(); });

// the widget fetches this, solves it in the browser, and submits the answer with the form
r.get('/challenge', challengeLimit, async (req, res) => { res.set('Cache-Control', 'no-store').json(await takeChallenge()); });

r.post('/register', authIpLimit, authEmailLimit, otpSendLimit, async (req, res) => {
  await captcha(req);
  const email = emailOf(req.body), name = str(req.body.name, 'name', 80), password = passwordOf(req.body.password);
  if (await userRepository.existsByEmail(email)) fail(409, 'That email is already registered. Log in or reset your password.');
  const pending = { name, passwordHash: await hashPassword(password) };
  await issueOtp(email, 'verify', true, name);
  pendingSignups.set(email, pending, PENDING_SIGNUP_MS);
  res.status(202).json({});
});
r.post('/verify-otp', authIpLimit, authEmailLimit, async (req, res) => {
  const email = emailOf(req.body);
  await consumeOtp(email, 'verify', codeOf(req.body));
  const data = pendingSignups.get(email);
  if (!data) fail(410, 'Your sign-up expired. Please register again.');
  await userRepository.create({ email, ...data }).catch(e => { if (isDuplicate(e)) fail(409, 'That email is already registered'); throw e; });
  pendingSignups.delete(email);
  res.status(201).json({});
});
r.post('/resend-otp', authIpLimit, authEmailLimit, otpSendLimit, async (req, res) => {
  const email = emailOf(req.body);
  const pending = pendingSignups.get(email);
  if (!pending) fail(410, 'Your sign-up expired. Please register again.');
  await issueOtp(email, 'verify', true, pending.name);
  res.json({});
});
r.post('/login', authIpLimit, loginEmailIpLimit, async (req, res) => {
  await captcha(req);
  const user = await userRepository.findByEmail(emailOf(req.body));
  // Never pass a non-string to argon2: that throws and turns a bad request into a 500.
  // Passwords are compared untrimmed because register stores them exactly as typed.
  const password = rawPassword(req.body.password);
  const ok = await argon2.verify(user?.passwordHash || dummyHash, password);
  if (!user || !password || !ok) fail(400, 'Email or password is incorrect');
  req.userId = user.id; // for the audit log
  res.json(await startSession(res, user, req.body.remember === true));
});
r.post('/refresh', async (req, res) => res.json(await rotateSession(res, req.cookies.refresh)));
// without a valid signed cookie this touches no database
r.post('/logout', logoutLimit, async (req, res) => { await endSession(req.cookies.refresh); res.clearCookie('refresh', cookieOptions).json({}); });
r.post('/forgot-password', authIpLimit, authEmailLimit, otpSendLimit, async (req, res) => {
  await captcha(req);
  const email = emailOf(req.body);
  // identical response and timing whether or not the account exists
  // unknown emails get a silent decoy code, so wrong guesses answer the same way for everyone
  void userRepository.findNameByEmail(email).then(user => issueOtp(email, 'reset', Boolean(user), user?.name)).catch(e => console.error('Reset code:', e.message));
  res.json({});
});
r.post('/reset-password', authIpLimit, authEmailLimit, async (req, res) => {
  const email = emailOf(req.body), password = passwordOf(req.body.password); // validate before spending the code
  await consumeOtp(email, 'reset', codeOf(req.body));
  const user = await userRepository.findByEmail(email);
  if (user) await setPassword(user, password);
  res.clearCookie('refresh', cookieOptions).json({});
});
export default r;
