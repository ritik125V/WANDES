import test from 'node:test'; import assert from 'node:assert/strict';
import { easeBanks } from '../../../src/world/easeBanks.js';
const N = 64, HALF = 32, make = f => { const H = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H[j * N + i] = f(i - HALF, j - HALF); return H; }, at = (H, x, z) => H[(z + HALF) * N + x + HALF];
const plot = { x: 0, z: 0, yaw: 0, hw: 4, hd: 4, y: 10 }, hill = (x, z) => Math.abs(x) <= 4 && Math.abs(z) <= 4 ? 9.9 : 10 + Math.max(0, -z - 3) * 0.9;
test('the hill is drawn back from the back of a house, and no wall has teeth', () => {
  const was = make(hill), H = make(hill); assert.ok(easeBanks(H, N, HALF, { plots: [plot], pads: [], roads: [] }) > 0.5);
  for (let x = -4; x <= 4; x++) assert.ok(at(H, x, -5) <= 10, 'no tooth at the wall'); for (let k = 0; k < H.length; k++) assert.ok(H[k] <= Math.max(was[k], 10) + 1e-6);
  for (let z = -5; z > -12; z--) assert.ok(at(H, 0, z - 1) - at(H, 0, z) < 1.9, 'a bank, not a cliff');
});
test('a road, and a house higher up, keep their ground', () => {
  const H = make(hill), was = make(hill), up = { x: 0, z: -11, yaw: 0, hw: 4, hd: 3.5, y: 15 }; easeBanks(H, N, HALF, { plots: [plot, up], pads: [], roads: [{ w: 4, pts: [[6, -20], [6, 20]] }] });
  for (let z = -8; z < 8; z++) assert.equal(at(H, 6, z), at(was, 6, z)); for (let x = -3; x <= 3; x++) for (let z = -13; z <= -9; z++) assert.ok(at(H, x, z) > 13, 'the one above is not undermined');
});
