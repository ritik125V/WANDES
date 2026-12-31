// What the wanderer is doing, as one thing at a time. Before, every part asked its own mix of player.mount, .drive, .sit,
// .busy..., and each new way of being had to be added to all of them. The flags stay where they are set (they carry the
// horse, the jeep, the seat); this reads them in one order, tells of each change once, and says what goes with each mode.
import { emit } from '../core/events.js';

// first that holds wins. change: [seconds the body takes to get into (or out of) it, how high it lifts on the way]
// use: E works; ride: F works; walk: the feet are his own
export const MODES = {
  vault: { when: p => p.vault, use: false, ride: false, walk: false },
  out: { when: p => p.knockedOut && !p.thrown, use: false, ride: false, walk: false },
  thrown: { when: p => p.thrown, use: false, ride: false, walk: false },   // (out of something that moved: bailout.js)
  mount: { when: p => p.mount, change: [1.45, 0.32], use: true, ride: true, walk: false },
  drive: { when: p => p.drive, change: [1.9, 0], use: false, ride: true, walk: false },
  carry: { when: p => p.carry, change: [1.05, 0.24], use: true, ride: true, walk: false },
  sit: { when: p => p.sit, change: [1.35, 0], use: true, ride: false, walk: false },
  busy: { when: p => p.busy, change: [0.35, 0], use: false, ride: false, walk: false },
  swim: { when: p => p.swimming, change: [0.6, 0], use: false, ride: false, walk: true },
  foot: { when: () => true, use: true, ride: true, walk: true },
};
const order = Object.entries(MODES);
export function modeOf(p) { for (let i = 0; i < order.length; i++) if (order[i][1].when(p)) return order[i][0]; }
export const can = (p, what) => MODES[modeOf(p)][what];
export const changeTime = m => MODES[m]?.change;
export const mode = { now: 'foot', was: 'foot', t: 0 };
// once a frame: the time spent in it, and word of a change
export function stepMode(p, dt) { const m = modeOf(p); mode.t += dt; if (m !== mode.now) { mode.was = mode.now; mode.now = m; mode.t = 0; emit('mode', { from: mode.was, to: m }); } return m; }
