// Which animals call, how often, and that a call can be followed (src/world/calls.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { hasVoice, share, turn } from '../../../src/world/calls.js';
const seeded = n => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; };
test('of a thousand animals about nine hundred have a voice by day and ten to twenty at night', () => {
  const n = (t, k) => { let s = 0; for (let i = 0; i < 1000; i++) s += hasVoice(i, t, k); return s; };
  for (let k = 0; k < 20; k++) { assert.ok(n(12, k) > 860 && n(12, k) < 940); assert.ok(n(1, k) >= 3 && n(1, k) <= 32, n(1, k)); } let s = 0; for (let k = 0; k < 50; k++) s += n(23, k) / 50; assert.ok(s > 10 && s < 20, s);
});
test('they fall silent through the evening, not all at once', () => { assert.ok(share(18) > 0.85); assert.ok(share(19.5) > 0.2 && share(19.5) < 0.7); assert.ok(share(21) < 0.02 && share(3) < 0.02); });
test('one of a herd leads for a while, so its call can be walked to; calls are seconds apart', () => {
  const R = seeded(5), u = { kind: 'sheep', members: Array.from({ length: 8 }, (_, id) => ({ id, pos: { x: id, z: 0 } })) }, L = []; for (let t = 0; t < 600; t += 0.1) { const m = turn(u, 0.1, 12, 0, { x: 20, z: 0 }, R); if (m) L.push([t, m.id]); }
  assert.ok(L.length > 50 && L.length < 125, L.length); for (let i = 1; i < L.length; i++) assert.ok(L[i][0] - L[i - 1][0] > 4.5); const same = L.filter((c, i) => i && c[1] === L[i - 1][1]).length / L.length; assert.ok(same > 0.5, same);
});
test('nothing is called from out of earshot', () => { const u = { kind: 'dog', members: [{ id: 1, pos: { x: 900, z: 0 } }] }, R = seeded(3); for (let t = 0; t < 900; t++) assert.equal(turn(u, 1, 12, 0, { x: 0, z: 0 }, R), null); });
