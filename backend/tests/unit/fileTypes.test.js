import test from 'node:test';
import assert from 'node:assert/strict';
import { typeOf } from '../../src/shared/constants/fileTypes.js';
test('documents are rejected', () => { assert.equal(typeOf('a.pdf'), null); assert.equal(typeOf('a.constructor'), null); });
test('content must match the extension', () => {
  assert.ok(typeOf('a.PNG')[2](Buffer.from('\x89PNG....', 'latin1')));
  assert.ok(!typeOf('a.png')[2](Buffer.from('%PDF-1.7')));
});
