// What the wanderer has of guns and bullets. The old revolver is theirs from the first; the others, and everything they fire, are
// bought at the gunsmith's (world/shops.js). There is only so much one can carry: MOST counts what is in the gun too.
import { part } from '../core/save.js';
import { FAST } from '../core/testSite.js';

export const MOST = FAST ? { revolver: 600, shotgun: 400, rifle: 300, smg: 3000 } : { revolver: 60, shotgun: 24, rifle: 30, smg: 120 };
export const HOLDS = { revolver: 6, shotgun: 2, rifle: 5, smg: 32 };
const FIRST = { revolver: 24 }, IDS = Object.keys(MOST);
/** vest: how much of a steel vest is left, 0 to 100 (0: none). While there is any, VEST.takes of every ball, blow and blast is stopped by it: you stand four times as
    much. It wears as it does so, and is used up when it has stopped three times what a body bears */
export const VEST = { takes: 0.75, holds: 300 };
export const arms = { have: {}, loaded: {}, spare: {}, vest: 0 };
/** what gets through of a hit this hard (in hundredths of a body) */
export function throughVest(dmg) { if (!(arms.vest > 0)) return dmg; const most = arms.vest / 100 * VEST.holds, stops = Math.min(dmg * VEST.takes, most); arms.vest = Math.max(0, arms.vest - stops / VEST.holds * 100); if (arms.vest < 0.5) arms.vest = 0; return dmg - stops; }
export function newArms() { for (const id of IDS) { const own = FIRST[id] || 0; arms.have[id] = own > 0; arms.loaded[id] = own ? HOLDS[id] : 0; arms.spare[id] = own; } arms.vest = 0; if (FAST) allArms(); }
export const has = id => !!arms.have[id];
/** all the bullets there are for it, in the gun and out of it */
export const count = id => arms.loaded[id] + arms.spare[id];
export const roomFor = id => Math.max(0, MOST[id] - count(id));
/** a gun, loaded; false if there is one already */
export function gain(id) { if (has(id)) return false; arms.have[id] = true; arms.loaded[id] = HOLDS[id]; arms.spare[id] = Math.min(arms.spare[id], MOST[id] - HOLDS[id]); return true; }
/** bullets into the pocket: how many went in */
export function stock(id, n) { const k = Math.min(n, roomFor(id)); arms.spare[id] += k; return k; }
/** from the pocket into the gun: how many */
export function fillUp(id) { const k = Math.min(HOLDS[id] - arms.loaded[id], arms.spare[id]); arms.loaded[id] += k; arms.spare[id] -= k; return k; }
/** every gun, and all one can carry (for the checks, and where the game is tried out: core/testSite.js) */
export function allArms() { for (const id of IDS) { gain(id); arms.loaded[id] = HOLDS[id]; stock(id, 1e3); } }
const whole = (v, most) => Math.max(0, Math.min(most, Math.floor(+v) || 0));
part('guns', { get: () => ({ have: { ...arms.have }, loaded: { ...arms.loaded }, spare: { ...arms.spare }, vest: Math.round(arms.vest) }),
  set: v => { newArms(); for (const id of IDS) { if (v?.have?.[id]) arms.have[id] = true; if (v?.loaded?.[id] != null) arms.loaded[id] = whole(v.loaded[id], HOLDS[id]); if (v?.spare?.[id] != null) arms.spare[id] = whole(v.spare[id], MOST[id] - arms.loaded[id]); } arms.vest = whole(v?.vest, 100); if (FAST) allArms(); } });
newArms();

export const VEST_ART = 'M32 6c2 9 6 13 18 13S66 15 68 6l12 5c-1 11 1 18 7 25v34c-12 5-62 5-74 0V36c6-7 8-14 7-25zM26 42v20h21V42zM53 42v20h21V42z';
export const ART = {   // (outlines, 100 across)
  fists: 'M30 38c0-7 9-8 11-3 1-8 12-8 13 0 2-7 12-6 12 2 3-5 11-3 11 4v14c0 12-8 19-22 19S30 68 30 56l-4-6c-4-6 1-11 6-7z',
  revolver: 'M8 34h52v-3h4l2 3h10c4 0 6 3 5 7l-2 4c5 6 9 16 10 25 0 5-13 6-15 2-3-9-7-16-13-19-3 4-9 6-14 4-3-1-4-5-3-8H34l-3-5H8zM52 50c0 4 5 5 8 2z',
  shotgun: 'M2 42h56l3-3 4 1 1 3 8 2 24 5v13c0 2-2 3-4 2L70 54c-3 4-9 5-12 3-2-2-2-5-1-7H38l-4 3H20l-3-4H2z',
  smg: 'M2 41h8v-3h26v-3h31v4l7 2 23 4v13c0 2-2 3-4 2L71 53c-3 4-8 5-11 3-2-2-2-4-1-6H47l5 24-9 2-6-26H10v-5H2z',
  rifle: 'M1 45h34v-3h4v-3h-3v-6h30v6h-3v3h4l4 3 27 4v13c0 2-2 3-4 2L70 55c-3 4-8 5-11 3-2-2-2-4-1-6H30l-4 3H14l-2-5H1z',
};
