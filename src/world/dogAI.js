// How the army's jets fly after you. Pure (no three.js): the tests use it too. A jet has a place, a way it points (d, a unit vector) and a speed; each step says
// where it would like to point, and it turns there no faster than it can. Yours turns quicker than theirs: that is how you get behind them.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
/** how hard they turn, rad/s: after you; getting away; how near before they pull off; how high they keep over the ground; how fast */
export const AI = { turn: 0.55, dodge: 0.85, near: 105, clear: 38, slow: 52, fast: 104, roof: 690, bullet: 900, range: 480, cone: 0.075 };
export const newJet = o => ({ x: 0, y: 0, z: 0, d: [0, 0, 1], v: 90, roll: 0, hp: 100, mode: 'chase', t: 0, side: 1, rest: 1.5, burst: 0, ...o });
const norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** T: { x, y, z, v: [vx, vy, vz], ground: it is on wheels }; high(x, z): the ground there; others: the other jets. Says whether it has you in front of its guns */
export function stepJet(J, T, dt, high, others = [], random = Math.random) {
  J.t += dt; const dx = T.x - J.x, dy = T.y - J.y, dz = T.z - J.z, dist = Math.hypot(dx, dy, dz) || 1, lead = Math.min(1.2, dist / AI.bullet), way = norm([dx + T.v[0] * lead, dy + T.v[1] * lead, dz + T.v[2] * lead]), on = way[0] * J.d[0] + way[1] * J.d[1] + way[2] * J.d[2];
  const go = (mode, t) => { J.mode = mode; J.t = 0; J.left = t; J.side = random() < 0.5 ? -1 : 1; }; let want = way, rate = AI.turn, v = AI.fast;
  if (J.mode === 'chase') {
    const level = Math.hypot(dx, dz);
    if (T.ground ? dist < 230 || J.y - high(J.x, J.z) < 42 && level < 420 : dist < AI.near) go('pass', T.ground ? 7 : 2.6 + random() * 1.6);
    else if (!T.ground && J.t > 16 + 6 * J.side) go('pass', 3);   // (they do not sit behind you for ever)
    v = T.ground ? 84 : clamp(Math.hypot(...T.v) + (dist - 240) * 0.1, AI.slow, AI.fast);
  }
  // on past you, up and to one side, and round again
  if (J.mode === 'pass') { const s = J.side, l = Math.hypot(J.d[0], J.d[2]) || 1, away = T.ground && dist < 700; want = norm([J.d[0] / l + s * J.d[2] / l * (away ? 0.18 : 0.75), T.ground ? J.y < T.y + 190 ? 0.5 : 0.05 : 0.32, J.d[2] / l - s * J.d[0] / l * (away ? 0.18 : 0.75)]); v = AI.fast; if (J.t > J.left) go('chase', 0); }
  // you are hitting it: hard round, and down or up
  if (J.mode === 'break') { const s = J.side, l = Math.hypot(J.d[0], J.d[2]) || 1; want = norm([s * J.d[2] / l + 0.3 * J.d[0], J.dive ?? 0.25, -s * J.d[0] / l + 0.3 * J.d[2]]); rate = AI.dodge; v = 88; if (J.t > J.left) go('chase', 0); }
  // done: home, and out of sight
  if (J.mode === 'home') { const l = Math.hypot(dx, dz) || 1; want = norm([-dx / l, 0.22, -dz / l]); v = AI.fast; }
  for (const o of others) if (o !== J && o.hp > 0) { const ex = J.x - o.x, ey = J.y - o.y, ez = J.z - o.z, e = Math.hypot(ex, ey, ez) || 1; if (e < 70) { const k = (70 - e) / 70 * 1.3 / e; want = norm([want[0] + ex * k, want[1] + ey * k, want[2] + ez * k]); } }
  // the ground ahead of it, and the top of the sky, before anything else
  let up = 0; for (const s of [0, 0.7, 1.5, 2.6, 4]) { const l = J.v * s, y = J.y + J.d[1] * l, need = high(J.x + J.d[0] * l, J.z + J.d[2] * l) + AI.clear; if (y < need) up = Math.max(up, clamp((need - y) / 40, 0.25, 1.6)); } if (up) { want = norm([want[0], Math.max(want[1], 0) + up, want[2]]); rate = Math.max(rate, 1.15); } else if (J.y > AI.roof && want[1] > -0.05) want = norm([want[0], -0.12, want[2]]);
  // round towards it
  const c = clamp(J.d[0] * want[0] + J.d[1] * want[1] + J.d[2] * want[2], -1, 1), a = Math.acos(c), h0 = Math.atan2(J.d[0], J.d[2]); if (a > 1e-4) { let side = [want[0] - J.d[0] * c, want[1] - J.d[1] * c, want[2] - J.d[2] * c], l = Math.hypot(...side); if (l < 1e-3) { side = [J.d[2], 0, -J.d[0]]; l = Math.hypot(...side) || 1; } J.w = ease(J.w || 0, Math.min(rate, a * 2.2), 4, dt); const q = Math.min(a, J.w * dt); J.d = norm(J.d.map((e, i) => e * Math.cos(q) + side[i] / l * Math.sin(q))); } else J.w = 0;
  J.d[1] = clamp(J.d[1], -0.9, 0.9); J.d = norm(J.d); const turn = Math.atan2(Math.sin(Math.atan2(J.d[0], J.d[2]) - h0), Math.cos(Math.atan2(J.d[0], J.d[2]) - h0)) / Math.max(dt, 1e-3);
  J.roll = ease(J.roll, clamp(-Math.atan(turn * J.v / 9.8 * 0.9), -1.4, 1.4), 3.2, dt); J.v = clamp(ease(J.v, v, 0.7, dt) - J.d[1] * 5 * dt, AI.slow, AI.fast + 8); J.x += J.d[0] * J.v * dt; J.y += J.d[1] * J.v * dt; J.z += J.d[2] * J.v * dt; const g = high(J.x, J.z) + 8; if (J.y < g) { J.y = g; J.d[1] = Math.max(J.d[1], 0.1); }
  J.dist = dist; return J.mode === 'chase' && dist < (T.ground ? 620 : AI.range) && on > Math.cos(AI.cone);
}
/** one of your bullets in it: it breaks off, as a rule. True if that was the end of it */
export function struckJet(J, dmg, random = Math.random) { if (J.hp <= 0) return false; J.hp -= dmg; if (J.hp <= 0) { J.hp = 0; J.mode = 'fall'; J.t = 0; return true; } if (J.mode !== 'break' && J.mode !== 'home' && random() < 0.3) { J.mode = 'break'; J.t = 0; J.left = 1.6 + random() * 1.4; J.side = random() < 0.5 ? -1 : 1; J.dive = random() < 0.5 ? 0.45 : -0.3; } return false; }
/** how likely one of theirs is a hit: d (m) away; busy 0-1: how hard you turn and roll */
export const jetAim = (d, busy) => 0.17 * Math.exp(-d / 420) * (1 - 0.8 * clamp(busy, 0, 1));
/** where to point to hit something at r (from you) moving at v (against your own way) with a bullet this fast: seconds ahead */
export function leadTime(r, v, speed) { let t = Math.hypot(...r) / speed; for (let i = 0; i < 3; i++) t = Math.hypot(r[0] + v[0] * t, r[1] + v[1] * t, r[2] + v[2] * t) / speed; return t; }
