import test from 'node:test'; import assert from 'node:assert/strict'; import { fastAt } from '../../../src/core/testSite.js';
test('fast travel only on the test address', () => {
  assert.ok(fastAt('test.lowkey74.r8r.in')); assert.ok(fastAt('localhost', '?fasttravel'));
  for (const h of ['lowkey74.r8r.in', 'wanderlust.r8r.in', 'test.lowkey74.r8r.in.example.com', 'xtest.lowkey74.r8r.in']) assert.equal(fastAt(h, '?fasttravel&test'), false, h); assert.equal(fastAt('localhost', '?test'), false);
});
