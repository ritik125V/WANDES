// The rifle's ball and the breath behind it (player/scope.js); the banks' ground (world/bankSite.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { lens, breathe, dropAt, timeTo, RISE, BALL, flyBall, turnRing, scopeFov, LEAST, MOST } from '../../../src/player/scope.js';
import { BANKS, BANK, bankAt, inBank, onBank, levelBank, POSTS } from '../../../src/world/bankSite.js';
const settle = (s, o) => { let m = 0; for (let i = 0; i < s * 60; i++) { breathe(1 / 60, { on: true, ...o }); if (i > 90) m = Math.max(m, Math.hypot(lens.x, lens.y)); } return m; };
test('the marks in the glass are where the ball goes', () => { for (const D of [100, 300, 500, 700]) { const p = { x: 0, y: 0, z: 0 }, v = { x: 0, y: Math.sin(RISE) * BALL.v0, z: Math.cos(RISE) * BALL.v0 }; while (p.z < D) flyBall(p, v, 0.012); assert.ok(Math.abs(-p.y / p.z * 1000 - dropAt(p.z)) < 0.05); } assert.ok(Math.abs(dropAt(200)) < 1e-9); assert.ok(timeTo(600) > 0.8 && timeTo(600) < 1); });
test('the breath held is steadier, and runs out; after a run it sways more; crouched less', () => {
  const rest = settle(20, {}); const held = settle(3.5, { hold: true }); assert.ok(held < rest * 0.45, held + ' ' + rest); settle(6, { hold: true }); assert.ok(lens.gasp > 0 || lens.air < 0.5); assert.ok(!lens.held); settle(12, {});
  const run = settle(20, { run: 1 }); settle(8, {}); const low = settle(20, { low: 1 }); assert.ok(run > rest * 1.6); assert.ok(low < rest * 0.8);
});
test('the ring of the glass', () => { for (let i = 0; i < 20; i++) turnRing(-1); assert.equal(lens.want, MOST); assert.equal(turnRing(-1), false); for (let i = 0; i < 20; i++) turnRing(1); assert.equal(lens.want, LEAST); assert.ok(scopeFov(3) > scopeFov(16) * 4); });
test('the banks: level ground, guards on it, far from one another', () => { for (const B of BANKS) { for (const [u, v] of POSTS) { const [x, z] = bankAt(B, u, v), q = inBank(B, x, z); assert.ok(Math.hypot(q[0] - u, q[1] - v) < 1e-6); assert.ok(onBank(x, z)); assert.equal(levelBank(x, z, B.y + 3), B.y); } const [x, z] = bankAt(B, 40, 0); assert.equal(levelBank(x, z, 9), 9); assert.ok(B.take >= 5000); assert.ok(BANKS.every(o => o === B || Math.hypot(o.x - B.x, o.z - B.z) > 200)); } assert.ok(BANK.hw > 5); });
