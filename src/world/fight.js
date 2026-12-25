// A fight, laid over whatever clip is playing (there are no fighting clips): fists up in a guard, a punch
// thrown from the shoulder with the body turning into it, a flinch when hit, and a fall to the ground.
// Used for the wanderer, the people and friends in a room alike. Angles are in the body's own frame:
// about x, − raises an arm forward and + leans the body forward; about z, + moves the left arm out (right in).
import { bend } from './folk.js';

export const FIGHT = {
  guardUp: -0.8, guardOut: 0.2, guardLow: -1.75,    // fists up in front of the chin, elbows down
  punchUp: -1.5, punchIn: 0.32, strikeLow: -0.12,   // the arm out straight at shoulder height, toward the middle
  twist: 0.42, lean: 0.12,                          // the shoulders turn into the punch
  flinch: 0.38,                                     // knocked back at the waist and the neck
};
export const PUNCH_T = 0.42, STRIKE_T = 0.15;   // a punch: out by 0.15 s (the blow lands), back by 0.42 s
const ease = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
// how far out the punching arm is, p seconds into a punch (0 none)
export const reach = p => p < 0 || p > PUNCH_T ? 0 : p < STRIKE_T ? ease(p / STRIKE_T) : 1 - ease((p - STRIKE_T - 0.04) / (PUNCH_T - STRIKE_T - 0.04));

// b: { arms: { L: [upper, fore], R: [upper, fore] }, spine, head }; guard 0..1; p: seconds into a punch (-1:
// none); side: 'R' or 'L' (the punching arm); flinch 0..1
export function fightPose(b, root, guard, p, side, flinch) {
  const e = reach(p), F = FIGHT;
  if (guard > 0.01 || e > 0) for (const [s, sg] of [['L', 1], ['R', -1]]) {
    const [up, low] = b.arms?.[s] || []; if (!up) continue;
    const hit = s === side ? e : 0, g = guard * (1 - hit);
    const rise = F.guardUp * g + F.punchUp * hit, out = sg * (F.guardOut * g - F.punchIn * hit), bendLow = F.guardLow * g + F.strikeLow * hit;
    if (rise) bend(up, root, 1, 0, 0, rise);
    if (out) bend(up, root, 0, 0, 1, out);
    if (low && bendLow) bend(low, root, 1, 0, 0, bendLow);
  }
  if (b.spine && e > 0) { bend(b.spine, root, 0, 1, 0, (side === 'R' ? 1 : -1) * F.twist * e); bend(b.spine, root, 1, 0, 0, F.lean * e); }
  if (flinch > 0.01) { if (b.spine) bend(b.spine, root, 1, 0, 0, -F.flinch * flinch); if (b.head) bend(b.head, root, 1, 0, 0, -F.flinch * 0.8 * flinch); }
}
// the bones a fight moves, found by name on a Rocketbox (Bip01) or Mixamo skeleton
export function fightBones(root) {
  const bone = re => { let f = null; root.traverse(o => { if (!f && o.isBone && re.test(o.name)) f = o; }); return f; };
  return {
    arms: { L: [bone(/L_UpperArm$|LeftArm$/), bone(/L_Forearm$|LeftForeArm$/)], R: [bone(/R_UpperArm$|RightArm$/), bone(/R_Forearm$|RightForeArm$/)] },
    spine: bone(/Spine1$/), head: bone(/Head$/),
  };
}

// The wanderer's punches (motion capture, from moves.glb), quicker than the people's: a right cross, then a left hook.
// from/ts: where in the clip to start and how fast; hit: when the fist lands; end: where to leave it (seconds of the clip)
export const PUNCHES = { R: { name: 'punchCross', from: 0.68, ts: 1.7, hit: 1.15, end: 1.55 }, L: { name: 'punchHook', from: 0.15, ts: 1.4, hit: 0.48, end: 1.0 } };

// which side someone stands on: 'L' or 'R' of a body at (x, z) facing yaw
export function sideOf(x, z, yaw, ox, oz) { const dx = ox - x, dz = oz - z; return dx * Math.cos(yaw) - dz * Math.sin(yaw) > 0 ? 'L' : 'R'; }
// the arm on the friend's side reaching down and across for their hand (laid over whatever the body is doing)
export function handPose(arms, root, side, reach = 1) {
  const sg = side === 'L' ? 1 : -1, [up, low] = arms[side] || [];
  if (up) { bend(up, root, 0, 0, 1, sg * 0.32 * reach); bend(up, root, 1, 0, 0, -0.18 * reach); }
  if (low) bend(low, root, 1, 0, 0, -0.22 * reach);
}
