import test from 'node:test'; import assert from 'node:assert/strict';
import { spring, gaitBlend, makeArms, swingArms, clearOf } from '../../../src/player/motion.js';
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m || ''} ${a} not ${b}`);

test('a spring sets off gently, arrives, and is the same at 30, 60 and 144 frames a second', () => {
  const at = fps => { const o = {}; let first; for (let i = 0; i < fps / 5; i++) { spring(o, 1, 27, 1 / fps); first ??= o.x; } return [o.x, first]; };
  const [a] = at(30), [b, first] = at(60), [c] = at(144); near(a, b, 0.03); near(b, c, 0.03); assert.ok(b > 0.93 && b < 1.001); assert.ok(first < 0.15, 'first frame ' + first);
});
test('a long hitch does not blow a spring up', () => { const o = {}; for (const dt of [0.5, 2, 0.016, 1]) assert.ok(Math.abs(spring(o, 1, 38, dt)) < 1.5); });
const G = [['WalkSlow', 0.75], ['Walk', 1.4], ['Jog', 3], ['Run', 5]];
test('gaits: weights always add up to one, no jump anywhere in speed', () => {
  let was = null; for (let sp = 0.13; sp < 7; sp += 0.01) {
    const g = gaitBlend(sp, G), all = ['idle', ...G.map(x => x[0])].map(n => n === 'idle' ? g.idle : g.w[n] || 0); near(all.reduce((a, b) => a + b, 0), 1, 1e-9);
    if (was) all.forEach((x, i) => near(x, was[i], 0.02, 'at ' + sp)); was = all;
  }
});
test('gaits: each full at its own speed, standing below 0.12', () => { for (const [n, v] of G) near(gaitBlend(v, G).w[n], 1, 1e-6); assert.equal(gaitBlend(0.1, G).idle, 1); assert.equal(gaitBlend(9, G).dom, 'Run'); assert.equal(gaitBlend(2, []).idle, 1); });
test('jump arms: back, then up, then hanging again', () => {
  const A = makeArms(), dt = 1 / 60; for (let i = 0; i < 8; i++) swingArms(A, 'load', 0, 1, dt); assert.ok(A.L.s.x > 0.25, 'back ' + A.L.s.x);
  let top = 0, vy = 5.6; for (let i = 0; i < 32; i++, vy -= 21 * dt) { swingArms(A, 'air', vy, 0, dt); top = Math.min(top, A.L.s.x); } assert.ok(top < -0.9, 'up ' + top);
  let k = 0; while (swingArms(A, null, 0, 1, dt) && ++k < 600); assert.ok(k < 600); for (const s of ['L', 'R']) for (const j of ['s', 'o', 'e']) near(A[s][j].x, 0, 0.03, s + j);
});
test('over a box: never lifted under it when outside, enough when inside, no jump on the way', () => {
  const box = { enter: 1, exit: 1.5, top: 0.8 }; assert.equal(clearOf(-1, 0.3, 0.05, box).up, 0); assert.equal(clearOf(1.2, 1, 0.05, box).up, 0); assert.equal(clearOf(4, 0.3, 0.05, box).up, 0);
  for (let d = 1; d <= 1.5; d += 0.05) near(clearOf(d, 0.6, 0.05, box).up, 0.25, 1e-6);
  let was = null; for (let d = -1; d < 4; d += 0.01) { const u = clearOf(d, 0.5, 0.05, box).up; if (was != null) near(u, was, 0.02); was = u; }
});
test('climbing: a foot low on the face is held out in front of it, not lifted through', () => { const o = clearOf(1.1, 0.2, 0.05, { enter: 1, exit: 2, top: 1.6 }, true); near(o.up, 0, 1e-6); near(o.back, 0.15, 1e-6); });
