import test from 'node:test'; import assert from 'node:assert/strict';
import { sweep, overGround, BALL } from '../../../src/core/arm.js';
const wall = d => (x, y, z, r) => z > d - r && z < d + 0.3 + r;
test('stops short of a wall by at least the ball', () => { for (const d of [0.6, 1, 2.3, 4.7]) { const s = sweep(0, 1.5, 0, 0, 0, 1, 5.2, wall(d)); assert.ok(s <= d - Math.min(BALL, 0.06 + s * 0.3) + 1e-9 && s > d - 0.75, `${d}: ${s}`); } });
test('nothing in the way: the whole arm', () => assert.equal(sweep(0, 0, 0, 1, 0, 0, 5.2, () => false), 5.2));
test('a thin wall is not stepped over', () => { for (let d = 0.5; d < 5; d += 0.07) assert.ok(sweep(0, 0, 0, 0, 0, 1, 6, (x, y, z, r) => Math.abs(z - d) < 0.05 + r) < d); });
test('back against a wall: not counted as inside it', () => assert.ok(sweep(0, 0, 0, 0, 0, 1, 5, wall(0.3)) >= 0));
test('lifts over a slope behind, and stays level on the flat', () => { const up = (x, z) => z * 0.7; const p = overGround(0, 1.5, 0, 0, 1, 0.18, 5.2, up); assert.ok(p > 0.4 && 1.5 + Math.sin(p) * 5.2 > up(0, Math.cos(p) * 5.2)); assert.equal(overGround(0, 1.5, 0, 0, 1, 0.18, 5.2, () => 0), 0.18); });
