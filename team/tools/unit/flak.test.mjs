import { test } from 'node:test'; import assert from 'node:assert/strict'; import { FLAK, flakAim } from '../../../src/world/baseSite.js'; import { rng } from '../../../src/core/math.js';
// away over the end of the runway, up to sixty metres, until the guns no longer reach: how often it is shot down
function downed(holds, top, gain, busy, from) {
  const R = rng(7), N = 1500; let lost = 0;
  for (let k = 0; k < N; k++) { let v = 150, s = from, y = 5, hits = 0; const G = FLAK.map(at => ({ at, t: 1.6, n: 0 })); for (let far = false; !far;) { far = true; s = Math.min(top, s + gain * 0.05); v += s * 0.05 * (busy ? 0.9 : 1); y = Math.min(60, y + 0.3); for (const g of G) { const d = Math.hypot(-70 - g.at[0], v - g.at[1], y); if (d > 1000) continue; far = false; if ((g.t -= 0.05) > 0) continue; g.t = 0.75 + R() * 0.5; if (R() < flakAim(d, s, busy, ++g.n)) hits++; } } if (hits >= holds) lost++; }
  return lost / N;
}
test('the flak: straight on in the bomber is a gamble, weaving gets most away, a jet seldom falls', () => {
  const straight = downed(5, 41, 3, 0, 30), weaving = downed(5, 41, 3, 0.6, 30), jet = downed(4, 96, 8, 0.7, 42), idle = downed(4, 96, 8, 0, 42);
  assert.ok(straight > 0.4 && straight < 0.85, `straight ${straight}`); assert.ok(weaving > 0.05 && weaving < 0.35, `weaving ${weaving}`); assert.ok(jet < 0.1 && jet <= idle, `jet ${jet}, not turning ${idle}`);
});
