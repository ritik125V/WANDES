// Other people on the roads: a few jeeps and a horse cart or two, each with somebody at the wheel. They keep to their own side, slow
// down for the bends, stop for whoever is in the way (and sound the horn), and turn round at the end of the road. They can be stopped,
// and taken: some of them have a gun, and want it back. One who still finds it standing there gets in again and drives on.
// In a room with friends nobody drives them: they stand at the roadside, the same in everybody's game.
import * as THREE from 'three';
import { jeeps, SEATS, stepOut, jeepFoot, wheelGrip, rollOn, jeepTouches, placeJeep as standAt } from './jeeps.js';
import { land } from './landscape.js';
import { hAt } from './data.js';
import { rng } from '../core/math.js';
import { inView } from '../core/facing.js';
import { people, resident, uncast, hitPerson, gunsUp, packs, toughness, sayTo } from './people.js';
import { animals } from './animals.js';
import { bend } from './folk.js';
import { armsOf, point } from './scared.js';
import { humanRig, solveLeg } from './humanIK.js';
import { horn } from '../audio/ambience.js';
import { days } from '../player/rest.js';
import { share } from '../core/share.js';
import { on } from '../core/events.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), R = Math.random;
jeeps.snatch = j => { if (j.npc) pullOut(j.npc, 'taken'); };
export const traffic = { list: [], off: false, taken: 0, onToast: null };
let ways = null, player = null, hornT = 0;

/* ---- the ways they go: each a road, or two that meet end to end ---- */
function makeWays() {
  const roads = land.hills?.roads || [], P = n => roads.find(r => r.name === n), N = P('Nainital Road'), S = P('Sankri Road'), M = P('Meghtal Road'), L = [];
  const add = (pts, w, a, b) => { const c = [0]; for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); L.push({ p: pts, c, len: c[c.length - 1], off: w > 6 ? 1.7 : 1.0, a, b }); };
  if (N && S && Math.hypot(N.pts[0][0] - S.pts[0][0], N.pts[0][1] - S.pts[0][1]) < 30) add([...S.pts].reverse().concat(N.pts.slice(3)), Math.min(N.w, S.w), 45, 45); else for (const r of [N, S]) if (r) add(r.pts, r.w, 30, 45);
  if (M) add(M.pts, M.w, 40, 60); for (const r of roads) if (r.traffic) add(r.pts, r.w, 30, 30); return L;
}
function at(W, s, o) { const c = W.c; s = clamp(s, 0, W.len); let lo = 0, hi = c.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (c[m] <= s) lo = m; else hi = m; } const a = W.p[lo], b = W.p[hi], l = c[hi] - c[lo] || 1, f = (s - c[lo]) / l; o.x = a[0] + (b[0] - a[0]) * f; o.z = a[1] + (b[1] - a[1]) * f; o.tx = (b[0] - a[0]) / l; o.tz = (b[1] - a[1]) / l; return o; }
const _o = {}, _q = {}, lane = (T, s, side = 1) => { at(T.way, s, _o); const d = T.dir, off = (T.way.off + (T.skirt || 0)) * side; _o.x += -_o.tz * d * off; _o.z += _o.tx * d * off; return _o; };   // (on the right of the way they go)

/* ---- who drives ---- */
function hire(T) {
  const j = T.j, dice = rng(T.i * 97 + days.n * 13 + 5), m = resident({ role: T.j.cart ? 'village' : dice() < 0.6 ? 'town' : 'village', where: 'road', x: j.pos.x, z: j.pos.z, y: j.pos.y, yaw: j.yaw, dice, nid: 950 + T.i }); m.g.away = false; m.driver = true; m.ground = (x, z) => hAt(x, z); m.armed = !j.cart && T.i % 2 === 0 || dice() < 0.3;
  m.own = (m, dt, p) => afoot(T, m, dt, p); T.m = m; sitIn(T); return m;
}
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _u = new THREE.Vector3();
function sitIn(T) {
  const m = T.m, j = T.j; j.npc = T; m.seated = T; T.want = 0; T.fear = 0; m.fight = null; m.speed = 0; m.clip = m.rest = 'idle';
  m.hold = root => { j.body.updateMatrixWorld(true); root.position.copy(SEATS[0]).applyMatrix4(j.body.matrixWorld); if (!m.body.sitHip0) { let b = null; m.body.root.traverse(o => { if (!b && o.name === 'Bip01') b = o; }); m.body.sitHip0 = b ? b.position.y : 0.95; } root.position.y -= m.body.sitHip0 - 0.12; j.body.getWorldQuaternion(root.quaternion); };
  m.pose = inst => {
    inst.rig ||= humanRig(inst.root); inst.arms ||= armsOf(inst.root); const r = inst.root; for (const [n, g] of [['L', 1], ['R', -1]]) { const L = inst.rig.legs[n]; bend(L[0], r, 1, 0, 0, -1.45); bend(L[0], r, 0, 0, 1, g * 0.12); bend(L[1], r, 1, 0, 0, 1.35); }
    if (j.lean) bend(inst.arms.spine, r, 0, 0, 1, clamp(-(j.gx || 0) * 0.012, -0.12, 0.12)); r.updateMatrixWorld(true);
    for (const [n, k] of [['L', 0], ['R', 1]]) solveLeg(...inst.rig.legs[n], inst.rig.feet[k], jeepFoot(j, 0, n, _v).clone(), _w.set(-1, 0, 0).applyQuaternion(r.quaternion).clone());
    for (const n of ['L', 'R']) { const A = inst.arms[n]; if (!A[2]) continue; const to = wheelGrip(j, n, _v).clone(), s = A[0].getWorldPosition(_u).clone(), e = A[1].getWorldPosition(new THREE.Vector3()), h = A[2].getWorldPosition(new THREE.Vector3()), a = s.distanceTo(e), b = e.distanceTo(h), d = to.clone().sub(s), l = clamp(d.length(), 0.1, (a + b) * 0.995); d.normalize();
      // (two bones to the rim: the elbow down and out)
      const x = (a * a - b * b + l * l) / (2 * l), y = Math.sqrt(Math.max(0, a * a - x * x)), out = new THREE.Vector3(n === 'L' ? 0.5 : -0.5, -1, 0).applyQuaternion(r.quaternion); out.addScaledVector(d, -out.dot(d)).normalize(); const el = s.clone().addScaledVector(d, x).addScaledVector(out, y), iq = r.quaternion.clone().invert(), up = el.clone().sub(s).applyQuaternion(iq), fo = to.sub(el).applyQuaternion(iq);
      point(A[0], A[1], up.x, up.y, up.z, r, 1); point(A[1], A[2], fo.x, fo.y, fo.z, r, 1); }
  };
}
function leave(T, side = 0) {
  const m = T.m, j = T.j, [x, z] = stepOut(j, side); m.seated = null; m.hold = m.pose = null; j.npc = null; m.pos.set(x, hAt(x, z), z); m.yaw = j.yaw + Math.PI / 2; m.fx = { x, z, yaw: m.yaw, y: null }; T.back = 6 + R() * 6; T.walk = null; m.speed = 0;
}
/** you pull them out of it, or they get out by themselves; `why`: 'taken' | 'aimed' | 'hit' */
export function pullOut(T, why) {
  const m = T.m; if (!m?.seated) return; const j = T.j; leave(T); if (why === 'taken') { const c = Math.cos(j.yaw), s = Math.sin(j.yaw); m.pos.x -= s * 1.5 - c * 0.5; m.pos.z -= c * 1.5 + s * 0.5; m.pos.y = hAt(m.pos.x, m.pos.z); traffic.taken++; }
  if (why === 'hit' || m.dead || !m.body) return;
  if (packs(m)) gunsUp(m, player, why === 'taken' ? 1.1 : 0.3); else if (why === 'taken' && R() < 0.4) { hitPerson(m, 0.01, player.pos, 'fist'); } else { hitPerson(m, 0.01, player.pos, 'gun'); m.hurt = null; }
}
// shot at in the seat: true if that is all there is to it (they put their foot down); else they come out of it, and what follows is people.js's
function struck(T, dmg, kind) {
  const m = T.m, hp = (m.hurt?.hp ?? toughness(m)) - dmg; if (hp > 0 && kind === 'gun' && !packs(m)) { m.hurt = { hp, day: days.n }; m.scar = { day: days.n, gun: true }; T.fear = 25; sayTo(m, 'agony'); people.onHurt?.(m, kind); return true; }
  pullOut(T, 'hit'); return false;
}
function aimed(T) { if (T.fear > 0 || T.j.speed > 7) { T.fear = Math.max(T.fear, 6); return; } if ((T.aimT = (T.aimT || 0) + 0.07) < 0.7) { T.halt = 1; return; } T.aimT = 0; if (packs(T.m) && Math.abs(T.j.speed) < 3) pullOut(T, 'aimed'); else { T.halt = 2.5; if (R() < 0.05) sayTo(T.m, 'dont'); } }
const scared = T => { if (!(T.halt > 0)) T.fear = Math.max(T.fear || 0, 9 + R() * 6); };
// on foot, and nobody's quarrel: back to it if it still stands there; else off along the road, and home as soon as nobody looks
function afoot(T, m, dt, p) {
  m.speed = 0; if (m.seated) { const j = T.j; _v.copy(SEATS[0]).applyMatrix4(j.body.matrixWorld); m.pos.set(_v.x, j.pos.y + 0.35, _v.z); m.yaw = j.yaw; return; }
  if (m.dead) return; const j = T.j, mineNow = p.drive === j || j.remote || j.mine || j.npc, d = Math.hypot(j.pos.x - m.pos.x, j.pos.z - m.pos.z); m.clip = 'idle';
  const walk = (x, z, v) => { const dx = x - m.pos.x, dz = z - m.pos.z, l = Math.hypot(dx, dz) || 1, st = Math.min(l, v * dt); m.pos.x += dx / l * st; m.pos.z += dz / l * st; m.pos.y = hAt(m.pos.x, m.pos.z); m.yaw += wrap(Math.atan2(dx, dz) - m.yaw) * (1 - Math.exp(-7 * dt)); m.speed = v; return l; };
  if ((T.back -= dt) > 0) return;
  if (!mineNow && d < 90 && Math.abs(j.speed) < 0.3) { const [x, z] = stepOut(j, 0); if (walk(x, z, d > 12 ? 2.9 : 1.4) < 0.5) { T.dirSet = false; sitIn(T); } return; }
  at(T.way, T.s + T.dir * 8, _o); if ((T.walk ||= { x: _o.x - _o.tz * 3, z: _o.z + _o.tx * 3 }) && walk(T.walk.x, T.walk.z, 1.35) < 1) { T.s += T.dir * 8; T.walk = null; }
  if (m.dist > 70 && !inView(m.pos.x, m.pos.z)) { uncast(m); T.m = null; T.again = days.n + 1; }
}

/* ---- each of them, each frame ---- */
export function buildTraffic(toast) {
  traffic.onToast = toast; ways = makeWays(); if (!ways.length) return;
  jeeps.list.filter(j => j.other).forEach((j, i) => { const W = ways[j.cart ? (i * 2 + 1) % ways.length : i % ways.length], T = { i, j, way: W, dir: i % 2 ? -1 : 1, s: W.len * ((i * 0.37 + 0.18) % 0.8 + 0.1), v: 0, m: null, hit: null }; Object.assign(T, { hit: (d, k) => struck(T, d, k), aimed: () => aimed(T), scared: () => scared(T) }); traffic.list.push(T); if (!j.stolen) { lane(T, T.s); standAt(j, _o.x, _o.z, Math.atan2(_o.tx * T.dir, _o.tz * T.dir)); } });
}
function ahead(T, j, v) {   // how far to the nearest thing in the way, bumper to it
  const s = Math.sin(j.yaw), c = Math.cos(j.yaw), n = (j.nose ?? 1.65), far = 5 + v * 1.7; let best = 99, who = null; const see = (x, z, y, wide, k, len = 0) => { const dx = x - j.pos.x, dz = z - j.pos.z, f = dx * s + dz * c - n - len, u = dx * c - dz * s; if (f > -0.6 && f < far && Math.abs(u - f * Math.tan(j.steer) * 0.35) < wide && Math.abs(y - j.pos.y) < 2.5 && f < best) { best = f; who = k; } };
  if (!player.drive) see(player.pos.x, player.pos.z, player.pos.y, 1.3, 'you'); for (const m of people.list) if (m.body && !m.seated && !m.dead && !m.g.away) see(m.pos.x, m.pos.z, m.pos.y, 1.2, 'm'); for (const o of jeeps.list) if (o !== j) see(o.pos.x, o.pos.z, o.pos.y, 1.75, 'j', 1.6); for (const a of animals.list) if (!a.dead && a.root?.visible !== false) see(a.pos.x, a.pos.z, a.pos.y, 1.3, 'a', 0.5);
  T.who = who; return best;
}
function toot(j) { if (hornT > 0 || player.drive || j.cart) return; hornT = 5 + R() * 5; horn(true, { f: j.pos, dy: 1 }); setTimeout(() => { if (!player.drive) horn(false); }, 260 + R() * 300); }
export function updateTraffic(dt, p, busy) {
  player = p; hornT -= dt; people.cars.length = 0; if (p.drive) people.cars.push(p.drive); if (!ways || !people.ready) return;
  const quiet = busy || share.on || traffic.off;
  for (const T of traffic.list) {
    const j = T.j; T.m && !T.m.dead && (T.m.g.away = false); if (quiet) { if (T.m) { const m = T.m; m.seated = null; j.npc = null; if (!m.dead) uncast(m); T.m = null; j.speed = 0; if (share.on && !j.stolen && !j.mine && !j.remote && p.drive !== j) standAt(j, j.homeAt.x, j.homeAt.z, j.homeAt.yaw); } continue; }
    if (T.m?.dead) { if (T.m.dead.gone) { uncast(T.m); T.m = null; T.again = days.n + 1; } }
    const far = Math.hypot(j.pos.x - p.pos.x, j.pos.z - p.pos.z);
    if (T.m?.hid && !T.m.dead) { uncast(T.m); T.m = null; T.again = days.n + 1; }   // (run off, indoors)
    // somebody new, a day later, if you have not kept it
    if (!T.m) { if (j.mine || j.remote || p.drive === j) continue; if (j.stolen) T.again ??= days.n + 1; if (T.again && (days.n < T.again || far < 90)) continue; T.again = undefined; if (j.stolen) { j.stolen = false; T.s = near(T, j.pos.x, j.pos.z).s; lane(T, T.s); standAt(j, _o.x, _o.z, Math.atan2(_o.tx * T.dir, _o.tz * T.dir)); } hire(T); }
    if (j.npc !== T) { if (p.drive === j || j.remote) j.stolen = true; continue; }
    drive(T, j, dt, far); people.cars.push(j); if (far < 6 && Math.abs(j.speed) > 3 && !p.drive && !p.mount && !p.carry && Math.abs(p.pos.y - j.pos.y) < 2 && jeepTouches(j, p.pos.x, p.pos.z, 0.3)) people.onRun?.(j);
  }
}
function near(T, x, z) { let b = 0, bd = 1e18; const P = T.way.p; for (let i = 0; i < P.length; i++) { const d = (P[i][0] - x) ** 2 + (P[i][1] - z) ** 2; if (d < bd) { bd = d; b = i; } } return { s: T.way.c[b], d: Math.sqrt(bd) }; }
function drive(T, j, dt, far) {
  const W = T.way, v = j.speed; T.fear = Math.max(0, (T.fear || 0) - dt); T.halt = Math.max(0, (T.halt || 0) - dt); T.skirtT = (T.skirtT || 0) - dt; T.skirt = (T.skirt || 0) + ((T.skirtT > 0 ? -W.off * 1.9 : 0) - (T.skirt || 0)) * (1 - Math.exp(-1.5 * dt));
  // where along the way it is: from where it was, on or back a little
  for (let k = 0; k < 4; k++) { at(W, T.s, _q); const on = (j.pos.x - _q.x) * _q.tx + (j.pos.z - _q.z) * _q.tz; T.s = clamp(T.s + clamp(on, -6, 6), 0, W.len); if (Math.abs(on) < 0.2) break; }
  const end = T.dir > 0 ? W.len - W.b : W.a, left = (end - T.s) * T.dir;
  if (left <= 0.5) { if (T.rest === undefined) T.rest = 7 + R() * 14; T.rest -= dt; if (T.rest <= 0) { T.dir = -T.dir; T.rest = undefined; T.wait = 0; } }
  const L = 3.2 + Math.abs(v) * 0.55, to = lane(T, T.s + T.dir * L), al = wrap(Math.atan2(to.x - j.pos.x, to.z - j.pos.z) - j.yaw), lost = Math.abs(al) > 1.4; let steer = lost ? Math.sign(al) * 0.7 : clamp(Math.atan(2 * 2.03 * Math.sin(al) / L), -0.62, 0.62);
  // slower for the bend that is coming
  at(W, T.s + T.dir * 3, _o); const a0 = Math.atan2(_o.tx, _o.tz); at(W, T.s + T.dir * (9 + v), _o); const turn = Math.abs(wrap(Math.atan2(_o.tx, _o.tz) - a0)) / (6 + v); let want = j.cart ? T.fear ? 5.5 : 2.3 : clamp(Math.sqrt(2.4 / Math.max(turn, 0.012)), 3, T.fear ? 13.5 : 8.5);
  if (lost) want = 1.8; want = Math.min(want, Math.max(0, Math.sqrt(Math.max(0, left) * 2.4))); if (T.rest !== undefined && T.rest > 0) want = 0; if (T.halt > 0) want = 0;
  if (far < 160) { if ((T.lookT = (T.lookT || 0) - dt) <= 0) { T.lookT = 0.12; T.gap = ahead(T, j, v); } if (T.gap < 98) { const stop = T.who === 'you' ? 2.2 : 1.6; want = Math.min(want, Math.max(0, (T.gap - stop) * 0.9)); if (want < 0.4) { T.wait = (T.wait || 0) + dt; if (T.wait > 1.4) { toot(j); if (T.who === 'you' && T.wait < 1.4 + dt * 1.5) sayTo(T.m, 'watch'); } if (T.wait > 5 && (T.who !== 'you' || T.wait > 14)) { T.skirtT = 5; T.wait = 0; T.creep = 2.5; } } } else T.wait = 0; } else T.gap = 99;
  if ((T.creep = (T.creep || 0) - dt) > 0 && T.gap > 0.4) want = Math.max(want, 1.6);
  // held up by something it cannot see round: back a little, the other way
  if ((T.backT = (T.backT || 0) - dt) > 0) { want = -1.7; steer = -steer; }
  const x0 = j.pos.x, z0 = j.pos.z; rollOn(j, dt, want, steer, far < 120, T.fear > 0); const got = Math.hypot(j.pos.x - x0, j.pos.z - z0); T.stuck = Math.abs(want) > 0.8 && got < 0.25 * dt ? (T.stuck || 0) + dt : Math.max(0, (T.stuck || 0) - dt * 2);
  if (T.stuck > 1.2) { T.stuck = 0; T.tries = (T.tries || 0) + 1; T.backT = T.backT > 0 ? -1 : 1.5 + R(); }
  at(W, T.s, _q); const away = Math.hypot(j.pos.x - _q.x, j.pos.z - _q.z); if ((T.tries > 3 || away > 14) && far > 40 && !inView(j.pos.x, j.pos.z) || far > 260 && (away > 6 || T.tries > 1)) { T.tries = 0; lane(T, T.s); standAt(j, _o.x, _o.z, Math.atan2(_o.tx * T.dir, _o.tz * T.dir)); } if (got > 3 * dt) T.tries = 0;
}
on('gunshot', at => { for (const T of traffic.list) if (T.m?.seated && Math.hypot(T.j.pos.x - at.x, T.j.pos.z - at.z) < 60) scared(T); });
