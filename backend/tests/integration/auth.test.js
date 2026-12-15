// Run: TEST_MONGODB_URI=mongodb://127.0.0.1:27017/cloudbox_test npm test   (the database is dropped)
import test from 'node:test';
import assert from 'node:assert/strict';
const uri = process.env.TEST_MONGODB_URI;
test('authentication, email and password reset', { skip: !uri && 'set TEST_MONGODB_URI' }, async t => {
  const inbox = [], realFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => { // capture EmailJS calls, pass everything else through
    if (url !== 'https://api.emailjs.com/api/v1.0/email/send') return realFetch(url, options);
    const body = JSON.parse(options.body);
    assert.equal(body.accessToken, 'private');
    assert.ok(body.template_params.to_email);
    inbox.push(body.template_params.message);
    return new Response('OK');
  };
  Object.assign(process.env, { MONGODB_URI: uri, JWT_ACCESS_SECRET: 'a'.repeat(32), JWT_REFRESH_SECRET: 'r'.repeat(32), EMAILJS_SERVICE_ID: 's', EMAILJS_TEMPLATE_ID: 't', EMAILJS_PUBLIC_KEY: 'public', EMAILJS_PRIVATE_KEY: 'private', TURNSTILE_SECRET_KEY: '', NODE_ENV: 'test', TRUST_PROXY: '1' });
  let ip = '10.0.0.1'; // changed between sections to stay under the hourly limit
  const { default: mongoose } = await import('mongoose');
  const { app } = await import('../../src/app.js');
  await mongoose.connect(uri); await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map(m => m.init()));
  const server = app.listen(0), base = `http://localhost:${server.address().port}/api`;
  t.after(async () => { server.close(); globalThis.fetch = realFetch; await mongoose.disconnect(); });

  const call = async (path, body, { cookie, token, method = body ? 'POST' : 'GET' } = {}) => {
    const res = await fetch(base + path, { method, body: body && JSON.stringify(body), headers: { 'content-type': 'application/json', 'x-forwarded-for': ip, ...(cookie && { cookie }), ...(token && { authorization: `Bearer ${token}` }) } });
    return { status: res.status, cookie: res.headers.get('set-cookie')?.split(';')[0], ...await res.json() };
  };
  const nextMail = async n => { for (let i = 0; i < 100 && inbox.length < n; i++) await new Promise(ok => setTimeout(ok, 50)); assert.equal(inbox.length, n); return inbox[n - 1]; };
  const codeIn = mail => mail.match(/ is (\d{5})\./)[1];
  const cooled = () => mongoose.model('OTPRecord').updateMany({}, { sentAt: new Date(0) });
  const email = 'sam@example.com';

  assert.equal((await call('/auth/register', { name: 'Sam', email, password: 'first-password' })).status, 202);
  const first = codeIn(await nextMail(1));
  assert.equal((await call('/auth/resend-otp', { email })).status, 429, 'resend cooldown');
  await mongoose.model('OTPRecord').updateMany({}, { expiresAt: new Date(0), sentAt: new Date(0) });
  assert.equal((await call('/auth/verify-otp', { email, otp: first })).status, 400, 'expired code');
  assert.equal((await call('/auth/resend-otp', { email })).status, 200);
  const code = codeIn(await nextMail(2));
  assert.equal((await call('/auth/verify-otp', { email, otp: code })).status, 201);
  assert.equal((await call('/auth/verify-otp', { email, otp: code })).status, 400, 'single use');
  assert.equal((await call('/auth/register', { name: 'Sam', email, password: 'first-password' })).status, 409);
  assert.equal((await call('/auth/login', { email, password: 'wrong-password' })).status, 400);

  const login = await call('/auth/login', { email: ' SAM@example.com ', password: 'first-password', remember: true });
  assert.equal(login.status, 200);
  const rotated = await call('/auth/refresh', {}, { cookie: login.cookie });
  assert.equal(rotated.status, 200);
  assert.equal((await call('/auth/refresh', {}, { cookie: login.cookie })).status, 401, 'old refresh token');
  assert.equal((await call('/links', null, { token: rotated.accessToken })).status, 401, 'replay ends the session');

  const session = await call('/auth/login', { email, password: 'first-password' });
  assert.equal((await call('/links', null, { token: session.accessToken })).status, 200);
  assert.equal((await call('/auth/forgot-password', { email: 'nobody@example.com' })).status, 200);
  await cooled();
  assert.equal((await call('/auth/forgot-password', { email })).status, 200);
  const resetCode = codeIn(await nextMail(3));
  assert.equal((await call('/auth/reset-password', { email, otp: resetCode, password: 'short' })).status, 400);
  assert.equal((await call('/auth/reset-password', { email, otp: resetCode, password: 'second-password' })).status, 200);
  assert.match(await nextMail(4), /password was changed/);
  assert.equal((await call('/links', null, { token: session.accessToken })).status, 401, 'reset signs out');
  assert.equal((await call('/auth/login', { email, password: 'first-password' })).status, 400);

  const fresh = await call('/auth/login', { email, password: 'second-password' });
  const changed = await call('/users/me/password', { currentPassword: 'second-password', newPassword: 'third-password' }, { token: fresh.accessToken });
  assert.equal(changed.status, 200);
  const last = await call('/auth/login', { email, password: 'third-password' });
  assert.equal((await call('/auth/logout', {}, { cookie: last.cookie })).status, 200);
  assert.equal((await call('/links', null, { token: last.accessToken })).status, 401, 'logout is immediate');

  // three wrong codes delete the code; unknown emails answer identically
  const { authEmailLimit, otpSendLimit } = await import('../../src/modules/gateway/middleware/rateLimit.js');
  authEmailLimit.resetKey(email); otpSendLimit.resetKey(email); ip = '10.0.0.2';
  await cooled();
  await call('/auth/forgot-password', { email });
  const guarded = codeIn(await nextMail(6));
  const wrong = guarded === '00000' ? '11111' : '00000';
  const guess = (to, otp) => call('/auth/reset-password', { email: to, otp, password: 'fourth-password' });
  await call('/auth/forgot-password', { email: 'ghost@example.com' });
  await new Promise(ok => setTimeout(ok, 300));
  for (const expected of [/2 tries left/, /1 try left/, /request a new code/]) {
    assert.match((await guess(email, wrong)).message, expected);
    assert.match((await guess('ghost@example.com', wrong)).message, expected);
  }
  assert.match((await guess(email, guarded)).message, /request a new code/, 'deleted code stays dead');
  assert.equal((await call('/auth/forgot-password', { email })).status, 200);
  assert.equal((await guess(email, codeIn(await nextMail(7)))).status, 200, 'new code needs no waiting');

  ip = '10.0.0.3';
  const newcomer = 'new@example.com';
  await call('/auth/register', { name: 'New', email: newcomer, password: 'first-password' });
  const lost = codeIn(await nextMail(9)); // 8 is the password-changed notice
  const bad = lost === '00000' ? '11111' : '00000';
  for (let i = 0; i < 3; i++) await call('/auth/verify-otp', { email: newcomer, otp: bad });
  assert.equal((await call('/auth/verify-otp', { email: newcomer, otp: lost })).status, 400);
  assert.equal((await call('/auth/resend-otp', { email: newcomer })).status, 200);
  assert.equal((await call('/auth/verify-otp', { email: newcomer, otp: codeIn(await nextMail(10)) })).status, 201, 'sign-up survives');
});
