import test from 'node:test'; import assert from 'node:assert/strict';
import { makeGovernor, makeTarget, even } from '../../../src/core/governor.js';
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

// Auto, end to end: a chip that needs `full` ms at full quality, the ladder taking it down to `least` of that
const auto = (full, least, s, { cpu = 6, hz = 143, top = 60, later } = {}) => {
  const g = make(), T = makeTarget(g), log = []; let moves = 0;
  for (let t = 0; t < s; t += 0.75) {
    const f = later && t > later[0] ? later[1] : full, gpu = f * (1 - (1 - least) * g.gpu.k / 7) / 1000, goal = 1 / even(T.fps, hz), c = cpu * (1 - 0.1 * g.cpu.k) / 1000, m = { avg: Math.max(goal, gpu, c) * 1.01, goal, cpu: c, gpu };
    if (T.step(t, m, top, hz)) { moves++; log.push([t, T.fps]); } else if (g.step(t, m)) moves++;
  }
  return { g, T, moves, log };
};
test('auto: 60 when the ladder reaches it', () => { const r = auto(20, 0.6, 300); assert.equal(r.T.fps, 60); assert.ok(r.g.gpu.k > 0); });
test('auto: 45 when 60 is out of reach, and sharp again there', () => { const r = auto(20, 0.83, 600); assert.equal(r.T.fps, 45); assert.ok(r.g.gpu.k < 7, 'step ' + r.g.gpu.k); });
test('a cost learned while loading is forgotten', () => {
  const g = make(); let t = 0; for (; t < 20; t += 0.75) g.step(t, { avg: 0.03, goal: 0.021, cpu: 0.006, gpu: 0.03 });   // (all the way down while the place loads)
  for (let k = 1; k <= 7; k++) g.gpu.cost[k] = 1.6; for (; t < 400; t += 0.75) g.step(t, { avg: 0.021, goal: 0.021, cpu: 0.008, gpu: 0.0145 * 1.03 ** (7 - g.gpu.k) }); assert.ok(g.gpu.k <= 4, 'step ' + g.gpu.k);
});
test('auto: 30 at full quality rather than 30 at the least', () => { const r = auto(26, 0.9, 600, { hz: 60 }); assert.equal(r.T.fps, 30); assert.equal(r.g.gpu.k, 0); });
test('auto: no swinging, whatever the chip', () => { for (let f = 8; f <= 80; f += 3) for (const l of [0.5, 0.65, 0.8, 0.9]) for (const hz of [60, 143]) { const r = auto(f, l, 1800, { hz }); assert.ok(r.log.length <= 9, `${f} ms, ${l}, ${hz} Hz: ${r.log.length} changes of rate`); assert.ok(r.moves <= 46, `${f} ms, ${l}, ${hz} Hz: ${r.moves} moves in 30 min`); } });
test('auto: back to 60 when the heavy place is left behind', () => { const r = auto(30, 0.8, 600, { later: [200, 9] }); assert.equal(r.T.fps, 60); assert.equal(r.g.gpu.k, 0); });
test('auto: never above the battery limit', () => { const r = auto(5, 0.6, 200, { top: 30 }); assert.equal(r.T.fps, 30); });
test('limits the screen can show evenly', () => { assert.ok(Math.abs(even(45, 143) - 47.67) < 0.1); assert.equal(even(60, 60), 60); assert.equal(even(60, 143), 60); assert.ok(Math.abs(even(30, 143) - 28.6) < 0.1); assert.equal(even(45, 60), 45); assert.equal(even(0, 60), 0); });
test('no limit: the picture is cut only for a rate within reach, and frames stay free', () => {
  const play = full => { const g = make(), T = makeTarget(g, [240, 165, 120, 90, 60, 45, 30]); for (let t = 0; t < 900; t += 0.75) { const gpu = full * (1 - 0.35 * g.gpu.k / 7) / 1000, m = { avg: Math.max(1 / 143, gpu), goal: 1 / Math.min(143, T.fps), cpu: 0.005, gpu }; if (!T.step(t, m, 143, 143)) g.step(t, m); } return [T.fps, g.gpu.k]; };
  const slow = play(17); assert.equal(slow[0], 60); assert.ok(slow[1] <= 4, 'step ' + slow[1]); const fast = play(6); assert.ok(fast[0] >= 120); assert.equal(fast[1], 0);
});
