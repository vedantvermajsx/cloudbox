import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
const uri = process.env.TEST_MONGODB_URI;
test('captcha, pending sign-up, uploads, public IDs, logout limit, logs', { skip: !uri && 'set TEST_MONGODB_URI' }, async t => {
  const objects = new Map(); // a minimal stand-in for Filebase (signatures are not checked)
  const s3 = http.createServer((req, res) => {
    const key = new URL(req.url, 'http://x').pathname, chunks = [];
    req.on('data', c => chunks.push(c)).on('end', () => {
      const from = req.headers['x-amz-copy-source'];
      if (req.method === 'PUT') { objects.set(key, from ? objects.get('/' + decodeURIComponent(from).replace(/^\//, '')) : Buffer.concat(chunks)); return res.end(from ? '<CopyObjectResult/>' : ''); }
      if (req.method === 'DELETE') { objects.delete(key); return res.writeHead(204).end(); }
      const body = objects.get(key);
      if (!body) return res.writeHead(404).end();
      res.writeHead(200, { 'content-length': body.length }).end(req.method === 'HEAD' ? undefined : body);
    });
  });
  await new Promise(ok => s3.listen(0, ok));
  Object.assign(process.env, { MONGODB_URI: uri, JWT_ACCESS_SECRET: 'a'.repeat(32), JWT_REFRESH_SECRET: 'r'.repeat(32), NODE_ENV: 'test', TRUST_PROXY: '1', EMAILJS_PRIVATE_KEY: '',
    ALTCHA_HMAC_SECRET: 'h'.repeat(32), FILEBASE_ENDPOINT: `http://127.0.0.1:${s3.address().port}`, FILEBASE_ACCESS_KEY: 'k', FILEBASE_SECRET_KEY: 's', FILEBASE_BUCKET: 'b' });
  const realFetch = globalThis.fetch, realLog = console.log;
  let code;
  console.log = (...a) => { code = String(a[0]).match(/ is (\d{5})/)?.[1] || code; };
  const { default: mongoose } = await import('mongoose');
  const { app } = await import('../../src/app.js');
  const { flushLogs } = await import('../../src/modules/gateway/middleware/requestLogger.js');
  const { sweep } = await import('../../src/modules/uploads/services/upload.service.js');
  const { pendingSignups, Cache } = await import('../../src/modules/cache/cache.service.js');
  const { solveChallenge } = await import('altcha-lib');
  const { deriveKey } = await import('altcha-lib/algorithms/sha');
  await mongoose.connect(uri, { dbName: 'cloudbox_test_security' });
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map(m => m.init()));
  const server = app.listen(0), base = `http://localhost:${server.address().port}/api`;
  t.after(async () => { console.log = realLog; server.close(); s3.close(); await mongoose.connection.dropDatabase(); await mongoose.disconnect(); });
  const call = async (path, body, { token, method = body ? 'POST' : 'GET' } = {}) => {
    const res = await realFetch(base + path, { method, body: body && JSON.stringify(body), headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) } });
    return { ...await res.json(), status: res.status };
  };
  // solve a fresh proof-of-work challenge exactly like the browser widget does
  const solve = async () => {
    const { parameters, signature } = await call('/auth/challenge');
    const challenge = { parameters, signature };
    const solution = await solveChallenge({ challenge, deriveKey });
    return Buffer.from(JSON.stringify({ challenge, solution })).toString('base64');
  };
  const count = name => mongoose.model(name).countDocuments();
  const email = 'kim@example.com', password = 'first-password';

  assert.equal((await call('/auth/forgot-password', { email })).status, 400, 'forgot needs captcha');
  assert.equal((await call('/auth/register', { name: 'Kim', email, password, captcha: await solve() })).status, 202);
  assert.equal(await count('User'), 0, 'nothing stored before verification');
  assert.equal((await call('/auth/resend-otp', { email })).status, 429, 'resend needs no captcha, only the 1-minute cooldown');
  const pending = pendingSignups.get(email);
  pendingSignups.set(email, pending, -1);
  assert.equal((await call('/auth/verify-otp', { email, otp: code })).status, 410, 'sign-up window passed');
  assert.equal(await count('User'), 0);
  await mongoose.model('OTPRecord').updateMany({}, { sentAt: new Date(0) });
  await call('/auth/register', { name: 'Kim', email, password, captcha: await solve() });
  assert.equal((await call('/auth/verify-otp', { email, otp: code })).status, 201);
  const { accessToken: token } = await call('/auth/login', { email, password, captcha: await solve() });

  const png = Buffer.concat([Buffer.from('\x89PNG', 'latin1'), Buffer.alloc(100)]);
  const init = await call('/uploads/init', { name: 'a.png', size: png.length }, { token });
  await realFetch(init.url, { method: 'PUT', body: png });
  assert.equal((await call(`/uploads/${init.uploadId}/complete`, {}, { token })).status, 201);
  assert.equal(objects.size, 1, 'temporary object removed');
  await realFetch(init.url, { method: 'PUT', body: png }); // the URL is reused
  assert.equal(objects.size, 2);
  assert.equal((await call(`/uploads/${init.uploadId}/complete`, {}, { token })).status, 404, 'cannot complete twice');
  await mongoose.model('UploadReservation').updateMany({}, { purgeAt: new Date(0) });
  await sweep();
  assert.equal(objects.size, 1, 'reused upload removed');
  assert.equal(await count('UploadReservation'), 0);

  const [asset] = (await call('/assets', null, { token })).items;
  const made = await call(`/assets/${asset._id}`, { visibility: 'public' }, { token, method: 'PATCH' });
  const publicId = made.publicUrl.split('/p/')[1];
  assert.equal(publicId.length, 22);
  assert.equal((await call(`/shared/${publicId}`)).status, 200);
  assert.equal((await call(`/shared/${asset._id}`)).status, 404, 'database ID no longer works');
  await call(`/assets/${asset._id}`, { visibility: 'private' }, { token, method: 'PATCH' });
  assert.equal((await call(`/shared/${publicId}`)).status, 404);

  await mongoose.model('Asset').updateOne({ _id: asset._id }, { size: 500 * 1024 ** 2 });
  assert.equal((await call('/uploads/init', { name: 'b.png', size: 1 }, { token })).status, 413, '500 MB cap');

  let status = 200;
  for (let i = 0; i < 31; i++) status = (await call('/auth/logout', {})).status;
  assert.equal(status, 429, 'logout is limited');

  await flushLogs();
  const logs = await mongoose.model('AuditLog').find().lean(), dump = JSON.stringify(logs);
  assert.ok(logs.some(l => l.path === '/api/auth/login' && l.status === 200 && l.userId && l.email === 'ki***@example.com'));
  assert.ok(logs.some(l => l.path === '/api/shared/:key'));
  assert.equal(logs.filter(l => l.status === 429).length, 1);
  for (const secret of [password, publicId, token, `"${code}"`]) assert.ok(!dump.includes(secret), 'no secrets in logs');

  const small = new Cache(2);
  small.set('a', 1, 1000); small.set('b', 2, 1000); small.get('a'); small.set('c', 3, 1000);
  assert.deepEqual([small.get('a'), small.get('b'), small.get('c')], [1, undefined, 3]);
});
