// The sums behind how the body moves, apart from the game: no scene, no clips, so they can be tested by numbers
// (team/tools/unit/motion.test.mjs). What uses them: player.js (gaits, crouch), moves.js, contact.js (arms, limbs).
import { clamp, lerp } from '../core/math.js';

/* A value drawn to a target as a mass on a spring is: it sets off gently and settles gently. (An exponential ease starts at
   full speed in its first frame, and on a knee that is a snap.) o: { x, v }; w: how quick, rad/s; z: 1 no overshoot, less swings
   past. Steps of at most 1/120 s, so it is the same at 30 and at 144 frames a second. */
export function spring(o, target, w, dt, z = 1) {
  o.x ??= 0; o.v ??= 0; let left = Math.min(dt, 0.1);
  while (left > 1e-6) { const h = Math.min(left, 1 / 120); o.v += (w * w * (target - o.x) - 2 * z * w * o.v) * h; o.x += o.v * h; left -= h; }
  return o.x;
}

/* The gaits at a speed: each full at its own, a blend between two. anchors: [[name, speed]...] slowest first.
   Returns { idle, w: { name: weight }, dom: the leading one } */
export function gaitBlend(sp, anchors) {
  const w = {}; let idle = 0;
  if (sp <= 0.12 || !anchors.length) return { idle: 1, w, dom: null };
  if (sp >= anchors[anchors.length - 1][1]) w[anchors[anchors.length - 1][0]] = 1;
  else for (let i = 0; i < anchors.length; i++) {
    const [b, sb] = anchors[i], [a, sa] = i ? anchors[i - 1] : [null, 0]; if (sp > sb) continue;
    const t = (sp - sa) / Math.max(1e-3, sb - sa); if (a) w[a] = 1 - t; else idle = 1 - t; w[b] = t; break;
  }
  let dom = null; for (const [n] of anchors) if ((w[n] || 0) > (w[dom] || 0)) dom = n;
  return { idle, w, dom };
}

/* The arms in a jump from standing. They throw the body up: back as the knees bend, forward and up with the push, out for balance
   coming down, and down past the hips as the legs take the ground. The shoulder leads and the elbow trails it.
   phase: 'load' | 'air' | null (on the ground); vy m/s; near 0..1, the ground coming. Angles over the standing pose. */
export const makeArms = () => ({ L: { s: {}, o: {}, e: {} }, R: { s: {}, o: {}, e: {} }, on: 0 });
export function swingArms(A, phase, vy, near, dt) {
  if (phase) A.on = 1.2; else if (A.on > 0) A.on -= dt; else return false;   // (a while after landing, till they hang still)
  const up = clamp(vy / 4.5, 0, 1), down = clamp(-vy / 5, 0, 1);
  for (const [s, k] of [['L', 1], ['R', 0.82]]) {   // (never both alike)
    const a = A[s]; let sh = 0, out = 0, el = 0;
    if (phase === 'load') { sh = 0.75 * k; out = 0.12; el = -0.25; }
    else if (phase === 'air') { sh = -lerp(0.5, 1.35, up) * k + 0.25 * near * down; out = lerp(0.2, 0.75, down) * (1 - 0.45 * near) * (2 - k); el = -lerp(0.55, 0.95, up) * k; }
    spring(a.s, sh, phase === 'load' ? 24 : phase ? 15 : 10, dt, phase ? 0.8 : 0.62); spring(a.o, out, 10, dt, 0.8); spring(a.e, el, phase ? 11 : 9, dt, 0.7);
  }
  return true;
}

/* A limb and the thing being gone over. d: along the way he goes, y: height; box: from `enter` to `exit`, top at `top`; r: the
   limb's thickness. Going over it, a limb is lifted: from a little before the near edge to a little past the far one, so it comes
   up to the height it needs rather than being thrown there at the edge. Climbing up its face, one well below the top is kept
   out in front instead. Metres: { up, back } */
export function clearOf(d, y, r, { enter, exit, top }, face = false, out = { up: 0, back: 0 }) {
  out.up = out.back = 0; const up = top + r - y; if (up <= 0) return out;
  const LEAD = 0.6, PRE = 0.16, s = x => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
  const over = face ? 1 - s((up - 0.1) / 0.2) : 1;
  out.up = up * over * s((d - (enter - r - LEAD - PRE)) / LEAD) * s((exit + r + LEAD - d) / LEAD);
  if (face && d < exit) out.back = Math.max(0, d - (enter - r)) * (1 - over);
  return out;
}
