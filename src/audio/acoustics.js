// The numbers of the spatial sound, with no audio in them (so they can be tested): how loud, how dull, how late.
import { clamp, sm } from '../core/math.js';
export const SOUND_SPEED = 343;
// what a kind of sound is like: ref the distance (m) it is as loud as it was made, max where it is gone, roll how fast it
// falls between (1: half as loud at twice the distance), air the distance over which the air itself takes the treble
export const KIND = {
  near: { ref: 3, max: 40 }, step: { ref: 1.6, max: 24 }, voice: { ref: 2.4, max: 48 }, call: { ref: 5, max: 110 }, small: { ref: 1.4, max: 16 }, tick: { ref: 1.1, max: 20 },
  house: { ref: 4, max: 36 }, door: { ref: 3, max: 55 }, blow: { ref: 2.5, max: 40 }, hoof: { ref: 4, max: 75 }, beast: { ref: 5, max: 100 }, bark: { ref: 6, max: 135 }, whinny: { ref: 7, max: 155 },
  bird: { ref: 9, max: 100 }, wings: { ref: 6, max: 70 }, bell: { ref: 26, max: 900, air: 700 }, shot: { ref: 30, max: 2200, air: 900 }, thunder: { ref: 220, max: 3000, air: 2600, roll: 1.5 },
  jet: { ref: 42, max: 1500, air: 1100 }, fire: { ref: 1.6, max: 20 }, stream: { ref: 7, max: 90 }, falls: { ref: 16, max: 420, air: 420 }, lap: { ref: 6, max: 60 }, eaves: { ref: 3, max: 26 }, curtain: { ref: 120, max: 400 }, motor: { ref: 6, max: 260 },
};
/** 0..1 at d metres: an inverse law past ref, eased to nothing over the last third before max, so nothing ever cuts off */
export function fall(d, k) { const r = k.ref; return d >= k.max ? 0 : Math.pow(r / Math.max(r, d), k.roll || 1) * (1 - sm(k.max * 0.62, k.max, d)); }
/** the cutoff (Hz) of the low-pass a sound comes through: distance, and w (0..1) of wall, earth or closed door between */
export function dull(d, k, w = 0) { return clamp(20000 * Math.exp(-d / (k.air || 260)), 260, 20000) * Math.pow(0.03, clamp(w, 0, 1)); }
export const through = w => 1 - 0.62 * clamp(w, 0, 1);
/** pitch by movement: closing (m/s, + when the two come nearer), kept within what a voice or an engine can bear */
export const doppler = closing => clamp(SOUND_SPEED / (SOUND_SPEED - clamp(closing, -90, 90)), 0.78, 1.3);
/** how much earth stands in the straight line from a to b, 0..1. hAt: the ground's height */
export function hillBetween(a, b, hAt, n = 14) {
  let over = 0; for (let i = 1; i < n; i++) { const k = i / n, y = a.y + (b.y - a.y) * k; over = Math.max(over, hAt(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k) - y); } return 0.85 * sm(0.3, 14, over);
}
/** a thunderclap at d metres: when it arrives, how sharp, how long it rolls, how loud before distance is counted */
export function clap(d) { const near = 1 - sm(250, 1900, d); return { delay: d / SOUND_SPEED, near, len: 3.2 + 2.2 * near + Math.min(6, d / 700), top: 90 + 1500 * near * near + 160 * (1 - sm(1500, 6000, d)) }; }
