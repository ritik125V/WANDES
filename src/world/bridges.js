// The bridges a jeep can cross by: one beside each footbridge, wide enough for the wheels, with a ramp down to the ground at each
// end. Where they stand is settled with the paths (landscape.js), they are built with the town (town.js), and everything that stands
// or rolls on the ground asks here how high it is.
import { hAt } from './data.js';

/** { x, z, yaw, s, c, y: the deck, h: half its length, hw: half its width, r0, r1: how long the ramp is at its -z end and its +z end } */
export const carBridges = [];
export const SLOPE = 0.17;
/** the height of the planks at x, z, or null where there is no bridge */
export function deckAt(x, z) {
  for (const b of carBridges) {
    const dx = x - b.x, dz = z - b.z; if (Math.abs(dx) > 30 || Math.abs(dz) > 30) continue;
    const u = dx * b.c - dz * b.s, v = dx * b.s + dz * b.c, a = Math.abs(v) - b.h; if (Math.abs(u) > b.hw) continue;
    if (a <= 0) return b.y; if (a < (v < 0 ? b.r0 : b.r1)) return b.y - a * SLOPE;
  }
  return null;
}
/** what a wheel stands on: the ground, or the planks over it */
export const gAt = (x, z) => { const g = hAt(x, z), d = deckAt(x, z); return d !== null && d > g ? d : g; };
