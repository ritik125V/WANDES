// How sound behaves with distance, walls, hills and movement (src/audio/acoustics.js), and how late thunder is.
import test from 'node:test';
import assert from 'node:assert/strict';
import { KIND, fall, dull, through, doppler, hillBetween, clap, SOUND_SPEED } from '../../../src/audio/acoustics.js';
test('every kind of sound fades smoothly from full to nothing, and never rises with distance', () => {
  for (const [n, k] of Object.entries(KIND)) { assert.equal(fall(0, k), 1, n); assert.equal(fall(k.max, k), 0, n); let p = 1, step = 0; for (let i = 1; i <= 400; i++) { const v = fall(k.max * i / 400, k); assert.ok(v <= p + 1e-9, n); step = Math.max(step, p - v); p = v; } assert.ok(step < 0.2, n + ' jumps by ' + step); assert.ok(fall(k.max * 0.995, k) < 0.002, n); }
});
test('a voice across a street is far quieter than one beside you', () => { const v = KIND.voice; assert.ok(fall(2, v) > 0.95); assert.ok(fall(12, v) < 0.25); assert.ok(fall(40, v) < 0.03); });
test('a wall takes treble and loudness; distance takes treble', () => { const v = KIND.voice; assert.ok(dull(5, v, 1) < 700); assert.ok(dull(5, v, 0) > 15000); assert.ok(dull(500, v) < dull(50, v)); assert.ok(through(1) < 0.45 && through(0) === 1); });
test('coming nearer raises the pitch, going away lowers it, within bounds', () => { assert.ok(doppler(20) > 1.05 && doppler(-20) < 0.95); assert.equal(doppler(0), 1); assert.ok(doppler(1e4) <= 1.3 && doppler(-1e4) >= 0.78); });
test('a hill between hides a sound; flat ground does not', () => { const a = { x: 0, y: 2, z: 0 }, b = { x: 100, y: 2, z: 0 }; assert.equal(hillBetween(a, b, () => 0), 0); assert.ok(hillBetween(a, b, x => x > 40 && x < 60 ? 20 : 0) > 0.8); });
test('thunder: late by its distance; sharp near, long and low far away', () => { assert.ok(Math.abs(clap(1029).delay - 1029 / SOUND_SPEED) < 1e-9); assert.ok(clap(200).near > 0.99 && clap(3000).near === 0); assert.ok(clap(200).top > 5 * clap(4000).top); assert.ok(clap(4500).len > clap(2000).len); assert.ok(fall(300, KIND.thunder) > 6 * fall(5000, KIND.thunder)); assert.ok(fall(1000, KIND.thunder) > 0.05 && fall(1000, KIND.thunder) < 0.15); assert.equal(fall(3000, KIND.thunder), 0); });
