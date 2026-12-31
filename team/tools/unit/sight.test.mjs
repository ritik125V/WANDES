// The bombsight's hand on the stick (ui/bombsight.js helm), flown with the real flight (world/flight.js): it comes over the target, level.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { newFlight, fly } from '../../../src/world/flight.js';
const src = readFileSync(new URL('../../../src/ui/bombsight.js', import.meta.url), 'utf8'), a = src.indexOf('export function helm'), b = src.indexOf('planes.pilot =', a);   // (the page's own parts cannot be loaded here)
const helm = new Function('clamp', 'wrap', src.slice(a, b).replace('export ', '') + ';return helm')((v, a, b) => Math.min(b, Math.max(a, v)), a => Math.atan2(Math.sin(a), Math.cos(a)));
const KS = { old: { top: 36, stall: 13, pull: 5.2, turn: 1.75, sit: 0.2, rolls: 1.9, loops: 1.25 }, bomber: { top: 42, stall: 16, pull: 5, turn: 1.15, sit: 0.17, rolls: 0.75, loops: 0.6 }, jet: { top: 98, stall: 21, pull: 12, turn: 2.6, sit: 0, rolls: 3.2, loops: 1.45 }, black: { top: 82, stall: 22, pull: 9, turn: 1.8, sit: 0, rolls: 1.5, loops: 0.95 } };
for (const [n, K] of Object.entries(KS)) test('over the target from every side: ' + n, () => {
  for (const [x, z] of [[0, 1500], [900, 900], [1400, 0], [-700, -900], [0, -1500], [160, 60], [-60, 220]]) {
    const s = newFlight(K, { y: 200, speed: K.top * 0.8, thr: 0.7, air: true, pitch: 0 }); let away = false, best = 1e9, low = 1e9, high = 0, t = 0;
    for (; t < 170; t += 1 / 60) { const h = helm(s, { x, z }, 200, away); away = h.away; fly(s, K, { up: -h.f, side: h.side, rudder: 0 }, 1 / 60, () => 0); best = Math.min(best, Math.hypot(s.x - x, s.z - z)); low = Math.min(low, s.y); high = Math.max(high, s.y); if (best < 6) break; }
    assert.ok(best < 8, `${n} to ${x},${z}: ${best.toFixed(1)} m off after ${t.toFixed(0)} s`); assert.ok(low > 165 && high < 240, `${n}: between ${low.toFixed(0)} and ${high.toFixed(0)}`);
  }
});
