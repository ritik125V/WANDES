import test from 'node:test';
import assert from 'node:assert/strict';
import { normCode, inviteLink, okState, Pace } from '../../../src/net/code.js';

test('a code as typed, or out of a link', () => {
  assert.equal(normCode(' abc-234 '), 'ABC234'); assert.equal(normCode('ABC2345'), 'ABC234'); assert.equal(normCode(null), '');
  const l = inviteLink('ABC234', 'https://game.example/play/?fresh=1#x'); assert.equal(l, 'https://game.example/play/?room=ABC234'); assert.equal(normCode(l), 'ABC234');
});
test('a state with anything wrong in it is not shown', () => {
  const s = { t: 1, p: [1, 2, 3], yaw: 0, sp: 0, m: 'walk' };
  assert.ok(okState(s)); assert.ok(okState({ ...s, m: 'drive', j: 0, js: Array(8).fill(0) }));
  for (const bad of [null, {}, { ...s, p: [1, 2] }, { ...s, p: [1, null, 3] }, { ...s, yaw: 'x' }, { ...s, j: 1.5 }, { ...s, js: [1] }, { ...s, t: NaN }]) assert.ok(!okState(bad));
});
test('the delay: short on a steady link, longer on a rough one, and back', () => {
  const p = new Pace(), run = (n, gap, late) => { for (let i = 0; i < n; i++) { p.got(gap, late(i)); p.tick(gap); } return p.delay; };
  const calm = run(400, 0.05, () => 0.003); assert.ok(calm < 0.08, 'calm ' + calm);
  const rough = run(200, 0.05, i => (i % 2 ? 0.06 : -0.06)); assert.ok(rough > 0.15 && rough <= 0.4, 'rough ' + rough);
  assert.ok(run(1200, 0.05, () => 0.003) < 0.08); assert.ok(run(400, 0.1, () => 0.005) > 0.1);
});
