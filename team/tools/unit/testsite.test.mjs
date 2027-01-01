import test from 'node:test'; import assert from 'node:assert/strict'; import { fastAt } from '../../../src/core/testSite.js';
test('fast travel and all the guns where the game is tried out, and never in the real one', () => {
  for (const [h, q, dev] of [['test.lowkey74.r8r.in'], ['lowkey74-test.pages.dev'], ['localhost'], ['127.0.0.1', '?test'], ['localhost', '?real&fasttravel'], ['192.168.1.5', '', true]]) assert.ok(fastAt(h, q, dev), h);
  for (const h of ['lowkey74.r8r.in', 'wanderlust.r8r.in', 'latest.r8r.in', 'contest.r8r.in']) assert.equal(fastAt(h, '?fasttravel&test'), false, h); assert.equal(fastAt('localhost', '?real&test'), false);
});
