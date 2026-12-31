// The phone and the controller (src/pad/layout.js): every button on the phone does something, and the stick is what it should be.
import test from 'node:test'; import assert from 'node:assert/strict';
import { NAMES, DEEDS, MAP, FACE, MORE, stickFor, stickArm } from '../../../src/pad/layout.js';
test('every button of every face has a deed, and every deed is known', () => {
  assert.deepEqual(Object.keys(FACE).sort(), Object.keys(MAP).sort());
  for (const [m, F] of Object.entries(FACE)) for (const [n] of F) { assert.ok(NAMES.includes(n), n); assert.ok(MAP[m][n], `${m} ${n}`); }
  for (const [n] of MORE) assert.ok(MAP.foot[n], n);
  for (const M of Object.values(MAP)) for (const [n, d] of Object.entries(M)) { assert.ok(NAMES.includes(n), n); assert.ok(DEEDS.includes(d) || /^(Key[A-Z]|Digit\d|Arrow(Up|Down|Left|Right)|Space|Tab|Enter|Escape|ShiftLeft|Equal|Minus)$/.test(d), d); }
});
test('no two buttons of a face lie on each other', () => { for (const [m, F] of Object.entries(FACE)) for (let i = 0; i < F.length; i++) for (let j = 0; j < i; j++) { const [a, , s, x, y, d] = F[i], [b, , t, u, v, e] = F[j]; if (s === t) assert.ok(Math.hypot(x + d / 2 - u - e / 2, y + d / 2 - v - e / 2) >= (d + e) / 2, `${m}: ${a} and ${b}`); } });
test('a way out of everything', () => { for (const [m, M] of Object.entries(MAP)) assert.ok(M.start, m); for (const m of ['jeep', 'cart', 'tank', 'plane', 'horse']) assert.equal(MAP[m].y, 'KeyF', m); });
test('the stick: dead in the middle, whole at the rim, only steers at the wheel, a cross in lists', () => {
  assert.deepEqual(stickFor('foot', 0.1, 0.05), { x: 0, y: 0, run: false }); assert.ok(Math.abs(stickFor('foot', 0, 1).y - 1) < 1e-9);
  assert.equal(stickFor('jeep', 0.7, 0.7).y, 0); assert.ok(stickFor('jeep', -1, 0).x === -1); assert.equal(stickFor('menu', 1, 0).x, 0);
  assert.equal(stickArm('menu', 0, 1), 'up'); assert.equal(stickArm('map', -0.9, 0.2), 'left'); assert.equal(stickArm('foot', 0, 1), null); assert.equal(stickArm('menu', 0.2, 0.2), null);
});
import { FEELS, feel, onFeel, buzzOf, engineFeel } from '../../../src/pad/feel.js';
test('what is felt: every feeling is within what a motor and a phone can do', () => {
  for (const [n, F] of Object.entries(FEELS)) { for (const [ms, s, w] of F.p) assert.ok(ms > 0 && ms <= 600 && s >= 0 && s <= 1 && w >= 0 && w <= 1, n); const b = buzzOf(n, 1, 1); if (F.fine) assert.equal(b, null); else assert.ok(b.length && b.every(v => v > 0 && v < 900), n + ' ' + b); }
  assert.ok(buzzOf('shotgun')[0] > buzzOf('smg')[0]); assert.ok(buzzOf('blast', 1, 0.55)[0] < buzzOf('blast')[0]); assert.equal(buzzOf('heart').length, 3);
  for (const m of ['foot', 'jeep', 'tank', 'plane']) { const e = engineFeel(m, 20, 1); assert.ok(e.s <= 0.5 && e.w <= 0.5); } assert.equal(engineFeel('foot', 5).gap, 0);
});
test('what happens to others far off is not felt', () => { const got = []; onFeel(n => got.push(n), () => ({ x: 0, z: 0 })); feel('bump', 1, { x: 40, z: 0 }); feel('bump', 1, { x: 1, z: 0 }); feel('land', 0); assert.deepEqual(got, ['bump']); onFeel(null, null); });
