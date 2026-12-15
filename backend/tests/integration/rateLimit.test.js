import test from 'node:test';
import assert from 'node:assert/strict';
const uri = process.env.TEST_MONGODB_URI;
test('auth rate limits', { skip: !uri && 'set TEST_MONGODB_URI' }, async t => {
  Object.assign(process.env, { MONGODB_URI: uri, JWT_ACCESS_SECRET: 'a'.repeat(32), JWT_REFRESH_SECRET: 'r'.repeat(32), EMAILJS_PRIVATE_KEY: '', TURNSTILE_SECRET_KEY: '', NODE_ENV: 'test' });
  const { default: mongoose } = await import('mongoose');
  const { app } = await import('../../src/app.js');
  await mongoose.connect(uri, { dbName: 'cloudbox_test_limits' });
  await Promise.all(Object.values(mongoose.models).map(m => m.init()));
  const server = app.listen(0);
  t.after(async () => { server.close(); await mongoose.connection.dropDatabase(); await mongoose.disconnect(); });
  const post = async (path, body) => (await fetch(`http://localhost:${server.address().port}/api/auth${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).status;
  for (let i = 0; i < 5; i++) assert.equal(await post('/forgot-password', { email: 'a@example.com' }), 200);
  assert.equal(await post('/forgot-password', { email: 'a@example.com' }), 429, '6th code request');
  for (let i = 6; i < 20; i++) assert.equal(await post('/login', { email: `u${i}@example.com`, password: 'whatever-1' }), 400);
  assert.equal(await post('/login', { email: 'z@example.com', password: 'whatever-1' }), 429, '21st request from one IP');
  assert.equal(await post('/refresh', {}), 401, 'session refresh is not counted');
});
