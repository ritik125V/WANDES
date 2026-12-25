import test from 'node:test'; import assert from 'node:assert/strict';
import { makeGovernor } from '../../../src/core/governor.js';
const G = 1 / 60, make = () => makeGovernor({ gpuSteps: 8, cpuSteps: 5 });
// run for `s` seconds; load(g) -> { cpu, gpu } in ms, as the steps taken change it
const run = (g, s, load, t0 = 0, goal = G) => { let moves = 0; for (let t = t0; t < t0 + s; t += 0.75) { const l = load(g), avg = Math.max(goal, l.cpu / 1000, l.gpu / 1000, (l.hold || 0) / 1000); if (g.step(t, { avg, goal, cpu: l.cpu / 1000, gpu: l.gpu / 1000 })) moves++; } return moves; };

test('slow graphics chip: only the graphics ladder moves', () => { const g = make(); run(g, 30, g => ({ cpu: 6, gpu: 26 - g.gpu.k * 2 })); assert.ok(g.gpu.k >= 4); assert.equal(g.cpu.k, 0); });
test('slow processor: sharpness is left alone', () => { const g = make(); run(g, 30, g => ({ cpu: 22 - g.cpu.k * 3, gpu: 8 })); assert.ok(g.cpu.k >= 2); assert.equal(g.gpu.k, 0); });
test('held back from outside (a 30 Hz screen): nothing moves', () => { const g = make(); assert.equal(run(g, 300, () => ({ cpu: 5, gpu: 6, hold: 33 })), 0); });
test('comes back up when the load goes', () => { const g = make(); run(g, 30, () => ({ cpu: 6, gpu: 30 })); assert.ok(g.gpu.k > 0); run(g, 400, () => ({ cpu: 4, gpu: 5 }), 30); assert.equal(g.gpu.k, 0); });
test('does not swing: a step that never holds is tried less and less often', () => {
  const g = make(), load = g => ({ cpu: 5, gpu: g.gpu.k ? 8 : 19 }); const first = run(g, 300, load), later = run(g, 1800, load, 300);
  assert.ok(first <= 9, `${first} moves in 5 min`); assert.ok(later <= 12, `${later} moves in 30 min`);
});
test('steady load inside the budget: no moves at all', () => { for (const [cpu, gpu] of [[10, 12], [14, 9], [5, 14]]) { const g = make(); assert.equal(run(g, 600, () => ({ cpu, gpu })), 0); } });
test('follows the target: the same load is fine at 30 fps and too much at 120', () => { const load = () => ({ cpu: 7, gpu: 14 }); const a = make(), b = make(); run(a, 60, load, 0, 1 / 30); run(b, 60, load, 0, 1 / 120); assert.equal(a.gpu.k, 0); assert.ok(b.gpu.k > 3); });
test('no timer on the chip: late frames with an idle processor count as the chip', () => { const g = make(); run(g, 20, () => ({ cpu: 4, gpu: 0, hold: 25 })); assert.ok(g.gpu.k > 0); assert.equal(g.cpu.k, 0); });
