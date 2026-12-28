// The gangs, beyond the men who come for you on foot (revenge.js): the houses they keep in the towns, their black jeeps, and what they
// do once they are at war with you. Get into a jeep and they come after you in theirs, one at the wheel and the rest shooting. They find
// out where you live; then they drive up to the cottage, stand round it and fire at its windows, and at you if you come out. And if they
// find you gone and Lana there alone, they take her: you are told who has her and where, and have to go there and untie her. That is always
// Pike Hall, whichever of them took her: the big house past Wrenfield that all the gangs are run from, the Pikes' own, with a wall round it, men
// at the gate and in the yard, and the jeeps standing there (hallSite.js, manor.js).
// All of it is over when you black out, or when the days of the war are (revenge.js); only Lana stays where they put her until you come.
// In a room with friends there is none of this.
import * as THREE from 'three';
import { people, summon, rideIn, setOn, goTo, besiege, handGun, sendAway, fireOne, sayTo } from './people.js';
import { feuds, warriors, wars, lull, quiet, NEAR } from './revenge.js';
import { GANG_OF, gangHomes } from './wits.js';
import { jeeps, SEATS, stepOut, rollOn, placeJeep, jeepTouches, onRoad, TOP, upHill } from './jeeps.js';
import { seatedIn } from './traffic.js';
import { houses, toWorld, houseFloor } from './houses.js';
import { keptAt } from './residents.js';
import { together, hold, setFree } from './together.js';
import { trunksNear, rocksNear } from './flora.js';
import { townSolid } from './town.js';
import { waterAt } from './data.js';
import { gAt } from './bridges.js';
import { trace } from './ballistics.js';
import { panes } from './glass.js';
import { heartOf } from '../player/shelter.js';
import { inView } from '../core/facing.js';
import { on, emit } from '../core/events.js';
import { part } from '../core/save.js';
import { share } from '../core/share.js';
import { days } from '../player/rest.js';
import { nav, setTarget, clearTarget } from '../ui/nav.js';
import { place } from './names.js';
import { HALL, offFort } from './hallSite.js';
import { planes, ofGang } from './planes.js';

const R = Math.random, soon = (a, b) => a + R() * (b - a), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), far2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** list: { name, town, h: their house, main }; cars; held: who has Lana, { gang, who, day }; known: the gangs that know where you live */
export const gangs = { list: [], cars: [], held: null, known: new Set(), hot: 0, onToast: null, off: false, shots: 0 };
/** what a chase may be: so many jeeps in all; how fast they go, m/s, on a road and off it (yours does 20.8 with Shift and 16.7 without on a road;
 * off it theirs is exactly as fast as yours, whether you hold Shift or not: only a road gets you away);
 * so far off for so long, and they have lost you; after so long they give up anyway; and then they leave you be for so long */
export const CHASE = { jeeps: 2, road: 14.5, lost: 90, secs: 2.5, most: 110, rest: 240 };
const ARMS = 95;   // (m: at home, or about the place)
let player = null, crumbs = [], chaseT = 4, raidT = 20, kidT = 0, findT = null, houseT = 0, warned = false, restT = 0, waited = 0, sent = 0, after = null, shaken = false;
const tell = (t, ms = 5200) => gangs.onToast?.(t, ms);
/** the house where a gang keeps whoever it has taken */
export const mainOf = name => gangs.list.find(g => g.name === name && g.main) || null;
/** where somebody taken is kept, whichever of them did it: their big house (if there were none: the gang's own) */
export const keepOf = name => gangs.list.find(g => g.hall) || mainOf(name);

/* ---------- their houses: the furthest out of each town, two of them where there are many ---------- */
export function buildGangs(scene, toast) {
  gangs.onToast = toast; gangs.list.length = 0; gangs.cars = jeeps.list.filter(j => j.gang).map(j => ({ j, crew: [], mode: null, home: { x: j.pos.x, z: j.pos.z, yaw: j.yaw }, out: null, knocked: null }));
  for (const T of gangs.cars) { T.out = () => { const m = T.crew.find(c => c.seat === 0)?.m; if (m) { alight(T, T.crew.find(c => c.m === m)); } }; T.knocked = () => { T.halt = 0.8; const m = T.crew[0]?.m; if (m) sayTo(m, 'mad'); }; }
  const hall = houses.homes.find(h => h.def.type === 'manor');   // (first in the list: it is the Pikes' own)
  if (hall) { hall.gang = HALL.gang; hall.men = 6; gangs.list.push({ name: HALL.gang, town: HALL.name, h: hall, main: true, hall: true, x: hall.x, z: hall.z }); board(scene, hall); }
  for (const town in GANG_OF) {
    gangHomes(houses.homes, town).forEach((h, i) => { h.gang = GANG_OF[town]; gangs.list.push({ name: h.gang, town, h, main: !i && !(hall && GANG_OF[town] === HALL.gang), x: h.x, z: h.z }); board(scene, h); });
  }
}
// what tells you whose it is: a black board by the door with their name daubed on it in red, and a lamp over it
function board(scene, h) {
  const o = h.def, c = Object.assign(document.createElement('canvas'), { width: 256, height: 176 }), g = c.getContext('2d'); g.fillStyle = '#191513'; g.fillRect(0, 0, 256, 176); for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${60 + R() * 40 | 0},${46 + R() * 26 | 0},36,.22)`; g.fillRect(0, R() * 176, 256, 1 + R() * 3); }
  g.strokeStyle = g.fillStyle = '#b3261d'; g.lineCap = 'round'; g.lineWidth = 9; g.beginPath(); g.moveTo(92, 28); g.lineTo(164, 88); g.moveTo(164, 28); g.lineTo(92, 88); g.stroke(); g.lineWidth = 5; g.strokeRect(9, 9, 238, 158); g.textAlign = 'center'; g.font = '700 46px "Barlow Condensed", Impact, sans-serif'; g.fillText(h.gang.toUpperCase(), 128, 146);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.54, 0.035), [0, 0, 0, 0, 1, 0].map(k => new THREE.MeshStandardMaterial(k ? { map: t, roughness: 0.85 } : { color: '#191513', roughness: 0.9 })));
  const s = o.dx > 0 ? -1 : 1, u = clamp(o.dx + s * (o.dw / 2 + 0.62), -o.W / 2 + 0.45, o.W / 2 - 0.45), [x, z] = toWorld(h, u, o.D / 2 + 0.06); m.position.set(x, h.floor + 1.72, z); m.rotation.y = h.yaw; m.castShadow = true; m.name = 'gang board'; scene.add(m); h.board = m;
}

/* ---------- in and out of a jeep ---------- */
const usable = T => !(player.drive === T.j || T.j.mine || T.j.stolen || T.j.remote || T.j.fall || T.j.push || T.j.charred), alive = T => T.crew.filter(c => c.m.fight?.mode === 'ride' && !c.m.dead);
const _g = new THREE.Vector3(), _d = new THREE.Vector3(), _s = new THREE.Vector3();
function seat(T, m, k) {
  const c = { m, seat: k, cool: 1 + R() * 2, left: 6 }, F = rideIn(m, player, (m, dt) => aboard(T, c, m, dt)); m.seated = { j: T.j, hit: (dmg, kind) => struck(T, c, dmg, kind), aimed() { }, scared() { } }; m.clip = m.rest = 'idle'; m.speed = 0; m.act = null; seatedIn(m, T.j, k, () => !!m.fight?.armed); T.crew.push(c); if (!k) { T.j.npc = T; T.m = m; } if (k) handGun(m); return F;
}
function unseat(m) { m.seated = null; m.hold = m.pose = null; if (m.fight) m.fight.armed = false; }
function alight(T, c, then = true) {
  const m = c.m, [x, z] = stepOut(T.j, c.seat); T.crew.splice(T.crew.indexOf(c), 1); if (!c.seat) { T.j.npc = null; T.m = null; } unseat(m); m.pos.set(x, gAt(x, z), z); m.yaw = T.j.yaw + (c.seat % 2 ? -1 : 1) * 1.2; T.last = [...new Set([...(T.last || []), m])]; if (then) setOn(m, player, R() < 0.5 ? 'found' : 'pay');
}
// shot at where they sit
function struck(T, c, dmg, kind) {
  if (kind === 'car') return true; const m = c.m, F = m.fight; if (F && F.hp - dmg > 0) { F.hp -= dmg; F.flinch = 1; m.hurt = { hp: F.hp, day: days.n }; sayTo(m, 'agony'); return true; }
  alight(T, c, false); m.seated = null; if (!c.seat) { T.halt = 9; } return false;   // (and falls out of it: hitPerson does the rest)
}
function aboard(T, c, m, dt) {
  const j = T.j, F = m.fight; _s.copy(SEATS[c.seat]).applyMatrix4(j.body.matrixWorld); m.pos.set(_s.x, j.pos.y + 0.35, _s.z); m.yaw = j.yaw; m.speed = 0; if (!c.seat) return;
  const dx = player.pos.x - m.pos.x, dz = player.pos.z - m.pos.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz), ty = player.pos.y + heartOf(player); F.aimYaw = a;
  const can = T.mode === 'chase' && !T.quit && d < 46 && Math.abs(wrap(a - j.yaw)) < 1.5 && !player.knockedOut; if ((c.lookT = (c.lookT || 0) - dt) <= 0) { c.lookT = 0.25; _g.set(m.pos.x, j.pos.y + 1.55, m.pos.z); _d.set(dx, ty - _g.y, dz).normalize(); c.clear = can && !trace(_g, _d, 0.4, d - 1.2); }
  F.armed = can; F.pitch = -Math.atan2(ty - j.pos.y - 1.5, Math.max(d, 1)); F.gaim += ((can && c.clear && c.load === undefined ? 1 : 0) - F.gaim) * (1 - Math.exp(-5 * dt)); if (c.load !== undefined && (c.load += dt) > 3) { c.load = undefined; c.left = 6; }
  if ((c.cool -= dt) > 0 || F.gaim < 0.85 || !c.clear) return; c.cool = 1.3 + R() * 1.5; gangs.shots++; _g.set(player.pos.x, ty, player.pos.z); fireOne(m, _g, clamp(0.34 - d * 0.006, 0.07, 0.3) * (Math.abs(player.speed) > 9 ? 0.75 : 1), player, 6 + R() * 5); if (--c.left <= 0) c.load = 0;
}
/** everybody of it gone home and the jeep back where it stands, if nobody is looking */
function dissolve(T) { for (const c of [...T.crew]) { unseat(c.m); sendAway(c.m); } T.crew = []; T.last = null; T.mode = null; T.path = null; T.j.npc = null; T.m = null; T.j.speed = 0; if (!inView(T.j.pos.x, T.j.pos.z) || far2(T.j.pos, player.pos) > 150) placeJeep(T.j, T.home.x, T.home.z, T.home.yaw); }
/** some of them into a jeep that stands at x, z; true if there is one to drive it */
function man(T, men, n, x, z, yaw) {
  let k = 0; for (const m of men) { if (k >= n) break; if (m.seated || !summon(m, player, x, z, yaw)) continue; if (!k) placeJeep(T.j, x, z, yaw); seat(T, m, k++); } T.last = null; return k > 0;
}

/* ---------- along a way: your own tracks, or a line to the cottage ---------- */
// (one spot every two metres and a half of wherever you have driven: a way that a jeep can go, for certain)
function track() { const l = crumbs.at(-1); if (!player.drive) return; if (l && Math.hypot(player.pos.x - l[0], player.pos.z - l[1]) > 25) crumbs.length = 0; if (!l || Math.hypot(player.pos.x - l[0], player.pos.z - l[1]) > 2.5) { crumbs.push([player.pos.x, player.pos.z]); if (crumbs.length > 260) { crumbs.splice(0, 60); for (const T of gangs.cars) if (T.path === crumbs) T.i = Math.max(0, T.i - 60); } } }
// back along it from its end: where a jeep may come from, unseen
function behind(gap) { let l = 0; for (let i = crumbs.length - 1; i > 0; i--) { l += Math.hypot(crumbs[i][0] - crumbs[i - 1][0], crumbs[i][1] - crumbs[i - 1][1]); if (l > gap && !(inView(crumbs[i][0], crumbs[i][1]) && l < 95)) return i; } return -1; }
const open_ = (x, z) => { let hit = townSolid(x, z) || waterAt(x, z) > gAt(x, z) + 0.4 || houseFloor(x, z, gAt(x, z) + 1) !== null; if (!hit) trunksNear(x, z, 1.35, () => { hit = true; }); if (!hit) rocksNear(x, z, gAt(x, z), 0.4, (a, b, r) => { if (Math.hypot(a - x, b - z) < r + 1.1) hit = true; }); return !hit; };
/** a straight way in to somewhere that a jeep can take, from r0 off to r1 off: [[x, z]...], or null. unseen: that you do not see where it begins */
export function wayIn(c, r0, r1, not = null, like = null) {
  const best = []; for (let k = 0; k < 40; k++) { const a = k / 40 * Math.PI * 2 + 0.05, s = Math.sin(a), q = Math.cos(a), P = []; let y = null, ok = true; for (let r = r0; r >= r1 && ok; r -= 2) { const x = c.x + s * r, z = c.z + q * r, g = gAt(x, z); if (y !== null && Math.abs(g - y) > 0.95 || !open_(x, z)) { ok = false; break; } y = g; P.push([x, z]); } if (!ok || not && Math.abs(wrap(a - not)) < 0.5) continue; best.push([(inView(P[0][0], P[0][1]) ? 1 : 0) + R() * 0.5 + (like === null ? 0 : Math.abs(wrap(a - like)) * 1.5), P, a]); }
  best.sort((a, b) => a[0] - b[0]); return best[0] ? Object.assign(best[0][1], { a: best[0][2] }) : null;
}
// at the wheel: on along the way, so fast; true when the end of it is reached
function follow(T, dt, want) {
  const j = T.j, P = T.path, v = j.speed; while (T.i < P.length - 1 && Math.hypot(P[T.i][0] - j.pos.x, P[T.i][1] - j.pos.z) < 2.6 + Math.abs(v) * 0.12) T.i++;
  let near = T.i, nd = 1e9; for (let i = Math.max(0, T.i - 3); i < Math.min(P.length, T.i + 12); i++) { const d = Math.hypot(P[i][0] - j.pos.x, P[i][1] - j.pos.z); if (d < nd) { nd = d; near = i; } } T.i = Math.max(T.i, near);
  const L = 3.4 + Math.abs(v) * 0.5; let i = T.i, l = Math.hypot(P[i][0] - j.pos.x, P[i][1] - j.pos.z); while (i < P.length - 1 && l < L) { l += Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); i++; }
  const to = P[i], al = wrap(Math.atan2(to[0] - j.pos.x, to[1] - j.pos.z) - j.yaw), b = P[Math.min(P.length - 1, i + 4)], turn = Math.abs(wrap(Math.atan2(b[0] - to[0], b[1] - to[1]) - j.yaw)); let steer = Math.abs(al) > 1.5 ? Math.sign(al) * 0.7 : clamp(Math.atan(2 * 2.03 * Math.sin(al) / L), -0.66, 0.66);
  want = Math.min(want, clamp(18.5 - turn * 7, 7, 17)); if (Math.abs(al) > 1.5) want = Math.min(want, 2.4); if ((T.halt = (T.halt || 0) - dt) > 0) want = 0; if ((T.backT = (T.backT || 0) - dt) > 0) { want = -2.6; steer = -steer; }
  const x = j.pos.x, z = j.pos.z; rollOn(j, dt, want, steer, true, true); const got = Math.hypot(j.pos.x - x, j.pos.z - z); T.stuck = Math.abs(want) > 1 && got < 0.25 * dt ? (T.stuck || 0) + dt : Math.max(0, (T.stuck || 0) - dt * 2); if (T.stuck > 0.9) { T.stuck = 0; T.tries = (T.tries || 0) + 1; T.backT = 1.1 + R() * 0.6; } if (got > 5 * dt) T.tries = 0;
  people.cars.push(j); return T.i >= P.length - 1 && Math.hypot(P.at(-1)[0] - j.pos.x, P.at(-1)[1] - j.pos.z) < 5;
}

/* ---------- after you, in their jeeps ---------- */
/** the most a gang's jeep does where it is now: on open ground what yours would do there */
export const pace = (j, run = true) => onRoad(j.pos.x, j.pos.z) ? CHASE.road : upHill(j.pitch, run ? TOP.roughRun : TOP.rough);
function startChase(name) {
  if (sent >= CHASE.jeeps) return false; let men = warriors(name).filter(m => !m.room && !m.seated); const first = gangs.cars.filter(T => T.mode === 'chase').length; let n = first; const free = gangs.cars.filter(T => !T.mode && usable(T)); if (!men.length || !free.length) return false;
  for (const T of free) { if (!men.length || n > first) break; const i = behind(48 + n * 16); let x, z, yaw, path = crumbs, at = i; if (i >= 0) { [x, z] = crumbs[i]; const b = crumbs[Math.min(crumbs.length - 1, i + 2)]; yaw = Math.atan2(b[0] - x, b[1] - z); } else { if (waited < 7) continue; path = wayIn(player.pos, 72, 26, null, player.yaw + Math.PI); if (!path) continue;   // (your tracks are too short yet to come along)
       [x, z] = path[0]; yaw = Math.atan2(player.pos.x - x, player.pos.z - z); at = 0; }
    if (gangs.cars.some(o => o !== T && far2(o.j.pos, { x, z }) < 7)) continue; if (!man(T, men, n ? 3 : Math.min(3, Math.ceil(men.length / Math.min(2, free.length))), x, z, yaw)) continue; T.mode = 'chase'; T.path = path; T.i = at; T.far = 0; T.t = 0; T.stood = 0; T.tries = 0; T.rank = n++; T.quit = false; sent++; after = name; T.gang = name; T.j.speed = 7; men = men.filter(m => !m.seated); }
  if (n && !first) { tell(`The ${name} gang are after your ${player.drive?.cart ? 'cart' : 'jeep'}`, 3800); emit('chase', { name }); } return n > first;
}
function chase(T, dt) {
  const j = T.j, d = far2(j.pos, player.pos); T.t += dt; const crew = alive(T);
  if (!crew.length) { if (d > 60 && player.drive) { shaken = true; dissolve(T); return; } T.crew.length = 0; T.j.npc = null; T.mode = 'left'; return; } if (!crew.some(c => c.seat === 0)) { rollOn(j, dt, 0, 0.2, true, false); if (Math.abs(j.speed) < 0.4) getOut(T); return; }   // (nobody at the wheel)
  // too far behind for a while, stuck, or at it too long: they let you go, stop, and are gone once you do not see them
  T.far = d > CHASE.lost ? T.far + dt : 0; if (T.far > CHASE.secs || T.tries > 5 || T.t > CHASE.most && d > 24) T.quit = true;
  if (T.quit) { shaken = true; rollOn(j, dt, 0, 0, true, false); if (d > 95 || !inView(j.pos.x, j.pos.z)) dissolve(T); else if (d < 20 && !(player.drive && Math.abs(player.drive.speed) > 3)) getOut(T); return; }
  if (T.path !== crumbs && player.drive && crumbs.length > 8 && T.i > T.path.length - 4) { T.path = crumbs; T.i = 0; }   // (from the line it came in by, on to your tracks)
  const still = !player.drive || Math.abs(player.drive.speed) < 1.2; T.stood = still ? T.stood + dt : 0; const stop = 12 + T.rank * 7, pv = Math.abs(player.speed) * (player.drive ? 1 : 0), end = follow(T, dt, still ? clamp((d - stop) * 0.8, 0, 14) : clamp(pv + (d - 9 - T.rank * 9) * 0.45, 0, pace(j, !player.drive || player.drive.speed > TOP.rough + 0.1 || !!player.drive.run)));
  if (T.stood > (player.drive ? 2.2 : 0.3) && (d < stop + 8 || end || T.tries > 2) || end && !player.drive) { rollOn(j, dt, 0, 0, true, false); if (Math.abs(j.speed) < 1.2) getOut(T); }
}
function getOut(T) { T.j.speed = 0; T.last = null; for (const c of [...T.crew]) alight(T, c); T.crew = []; T.j.npc = null; T.mode = 'out'; T.t = 0; }
// got down, and you drive on: back to it, all who can, and after you again
function outStep(T, dt) {
  T.t += dt; const men = (T.last || []).filter(m => !m.dead && m.body); if (!men.length) { T.mode = 'left'; return; } if (player.drive === T.j) { T.mode = null; return; }
  const gone = player.drive && Math.abs(player.drive.speed) > 4 && far2(player.pos, T.j.pos) > 26; if (gone && usable(T)) { T.mode = 'board'; T.t = 0; T.path = crumbs; let k = 0; for (const m of men.slice(0, 4)) { const s = k++, [x, z] = stepOut(T.j, s); goTo(m, player, x, z, m => { if (T.mode === 'board' && usable(T) && far2(m.pos, T.j.pos) < 6) seat(T, m, T.crew.some(c => c.seat === 0) ? [1, 2, 3].find(q => !T.crew.some(c => c.seat === q)) ?? 3 : 0); }); } T.last = men; return; }
  if (men.every(m => !m.fight || m.fight.mode === 'return')) T.mode = 'left';
}
function boardStep(T, dt) {
  T.t += dt; const all = T.last.filter(m => !m.dead), waiting = all.filter(m => m.fight?.mode === 'go'); if (T.t < 10 && waiting.length && !(T.crew.length && T.t > 5)) return; if (!T.crew.length) { T.mode = 'left'; return; }
  let i = 0, b = 1e9; crumbs.forEach((c, k) => { const d = Math.hypot(c[0] - T.j.pos.x, c[1] - T.j.pos.z); if (d < b) { b = d; i = k; } }); if (b > 40) { dissolve(T); return; } T.path = crumbs; T.i = i; T.mode = 'chase'; T.t = T.far = T.stood = 0; T.last = null;
}

/* ---------- at your door ---------- */
const spotsAt = (H, n, side) => { const L = []; for (let k = 0; k < 40 && L.length < n; k++) { const a = side + ((k % 2 ? 1 : -1) * Math.ceil(k / 2)) * 0.24, r = 15 + (k * 7) % 6, x = H.x + Math.sin(a) * r, z = H.z + Math.cos(a) * r; if (open_(x, z) && L.every(q => Math.hypot(q.x - x, q.z - z) > 3)) L.push({ x, z }); } return L; };
// one of the cottage's windows, of those on the side where they stand
function windowFor(m) {
  const H = houses.home, L = []; for (const p of panes) { if (p.in || Math.hypot(p.x - H.x, p.z - H.z) > 13) continue; const d = Math.hypot(p.x - m.pos.x, p.z - m.pos.z); if (d < 30) L.push([d, p]); } L.sort((a, b) => a[0] - b[0]); const q = L[Math.min(L.length - 1, R() * Math.min(8, L.length) | 0)]?.[1]; return q ? new THREE.Vector3(q.x + (R() - 0.5) * 0.5, q.y + (R() - 0.5) * 0.4, q.z + (R() - 0.5) * 0.5) : new THREE.Vector3(H.x, H.floor + 1.4 + R(), H.z);
}
export function startRaid(name) {
  const H = houses.home; let men = warriors(name).filter(m => !m.room && !m.seated), n = 0, not = null; const free = gangs.cars.filter(T => !T.mode && usable(T)).slice(0, CHASE.jeeps); if (!H || !men.length || !free.length) return false;
  for (const T of free) { if (!men.length) break; const P = wayIn(H, 74, 25, not) || wayIn(H, 54, 27, not); if (!P) continue; not = P.a; const [x, z] = P[0]; if (!man(T, men, n ? 3 : Math.ceil(men.length / Math.min(2, free.length)), x, z, Math.atan2(H.x - x, H.z - z))) continue; T.mode = 'come'; T.path = P; T.i = 0; T.t = 0; T.tries = 0; T.a = P.a; T.gang = name; T.j.speed = 6; n++; men = men.filter(m => !m.seated); }
  if (n) { tell(`The ${name} gang are at your house. Stay down, or fight them off`, 6000); emit('raid', { name }); } return n > 0;
}
function comeStep(T, dt) { T.t += dt; if (!alive(T).length) { T.mode = 'left'; return; } if (follow(T, dt, 9.5) || T.tries > 2 || T.t > 22) { rollOn(T.j, dt, 0, 0, true, false); T.halt = 1; if (Math.abs(T.j.speed) < 0.8) { const men = T.crew.map(c => c.m), S = spotsAt(houses.home, men.length, T.a); for (const c of [...T.crew]) alight(T, c, false); T.last = men.filter(m => !m.dead); T.mode = 'siege'; T.t = 0; T.last.forEach((m, i) => { const s = S[i] || T.j.pos; besiege(m, player, s.x, s.z, windowFor); }); T.spots = S; } } }
function siegeStep(T, dt) {
  T.t += dt; const men = (T.last || []).filter(m => !m.dead && m.body); if (!men.length) { T.mode = 'left'; if (!gangs.cars.some(o => o.mode && o.mode !== 'left')) tell('It is quiet round the house again', 3600); return; }
  men.forEach((m, i) => { if (T.t < 62 && (!m.fight || m.fight.mode === 'return')) { const s = T.spots[i] || T.j.pos; besiege(m, player, s.x, s.z, windowFor); } });
  if (T.t > 70 || far2(player.pos, houses.home) > 150) { if (!usable(T)) { T.mode = 'left'; return; } T.mode = 'away'; T.t = 0; men.forEach((m, k) => { const [x, z] = stepOut(T.j, k); goTo(m, player, x, z, m => { if (T.mode === 'away' && usable(T)) seat(T, m, k); }); }); }
}
// done: back to the jeep, and out the way they came
function awayStep(T, dt) { T.t += dt; if ((T.last || []).some(m => !m.dead && m.fight?.mode === 'go') && T.t < 11) return; if (!T.crew.length) { T.mode = 'left'; return; } if (T.crew.some(c => !c.seat)) rollOn(T.j, dt, -5.5, 0, true, false); if (far2(T.j.pos, player.pos) > 90 || T.t > 20 && !inView(T.j.pos.x, T.j.pos.z) || T.t > 34) dissolve(T); }

/* ---------- Lana ---------- */
/** they have her; `who`: the one you are told of */
export function takeLana(name) {
  const g = keepOf(name), m = together.m; if (!g || !m) return false; const where = g.hall ? `${HALL.name}, past ${place(HALL.town)}` : `their house in ${place(g.town)}`; const L = warriors(name), who = L[R() * L.length | 0]?.name || null; gangs.held = { gang: name, who, day: days.n }; keepHer(); const by = who ? `${who} of the ${name} gang` : `The ${name} gang`;
  tell(`${by} ${who ? 'has' : 'have'} taken Lana. They are holding her at ${where}`, 9000); emit('taken', { name, who, where }); { const o = g.h.def, [x, z] = toWorld(g.h, o.dx, o.D / 2 + 3.5); setTarget(x, z, g.hall ? `Lana, at ${HALL.name}` : `Lana, at the ${name} house`); } return true;   // (the street before their door)
}
function keepHer() {
  const g = keepOf(gangs.held.gang), h = g?.h; if (!h) { gangs.held = null; return; } const s = h.spots.length && h.hub ? keptAt(h) : null, r = h.rooms[0], [u, v] = s ? [s.u, s.v] : [r[0] * 0.35 + r[1] * 0.65, r[2] + 1.1], [x, z] = toWorld(h, u, v), hub = h.hub || [0, r[3]]; h.keptS = s;
  hold({ x, z, y: h.floor, floor: h.floor, sit: s?.clip === 'sit' && s === h.cell, yaw: h.yaw + (s && s === h.cell ? s.ry : Math.atan2(hub[0] - u, hub[1] - v)) }); if (together.m) together.onFree = freeHer;
}
export function freeHer() { const g = gangs.held; if (!g) return; const h = keepOf(g.gang)?.h; if (h?.folk?.some(m => !m.dead && m.body && m.fight?.mode === 'shoot')) { tell('Not while they are shooting at you', 2600); return; } gangs.held = null; gangs.hot = 150; gangs.freed = days.n; setFree(); if (/^Lana,/.test(nav.target?.name || '')) clearTarget(); tell('Lana is free. Get her home', 4200); emit('freed', { name: g.gang }); }

/* ---------- each frame ---------- */
export function updateGangs(dt, p, busy) {
  player = p; if (!people.ready || !gangs.list.length) return; if (busy || share.on || gangs.off) { for (const T of gangs.cars) if (T.mode) dissolve(T); return; }
  track(); const H = houses.home, W = wars(), name = W[0] || null, home = H ? far2(p.pos, H) : 1e9;
  if (gangs.held && together.m) { const h = keepOf(gangs.held.gang)?.h; if (together.mode !== 'held') keepHer(); else if (h && h.spots.length && h.hub && h.keptS !== keptAt(h)) keepHer(); }   // (come back to; or their room has just been made)
  for (const T of gangs.cars) {
    if (T.mode && T.mode !== 'left' && !W.includes(T.gang) && T.mode !== 'away') { if (T.crew.length) { if (far2(T.j.pos, p.pos) > 60 || !inView(T.j.pos.x, T.j.pos.z) || (T.fade = (T.fade || 0) + dt) > 14) { T.fade = 0; dissolve(T); } else rollOn(T.j, dt, T.crew.some(c => !c.seat) ? -4 : 0, 0, true, false); } else T.mode = 'left'; continue; }   // (it is over: off with them)
    if (T.mode === 'chase') chase(T, dt); else if (T.mode === 'out') outStep(T, dt); else if (T.mode === 'board') boardStep(T, dt); else if (T.mode === 'come') comeStep(T, dt); else if (T.mode === 'siege') siegeStep(T, dt); else if (T.mode === 'away') awayStep(T, dt);
    else if (T.mode === 'left') { T.last = null; if (T.j.stolen || p.drive === T.j) T.mode = null; else if (far2(T.j.pos, p.pos) > 120 && !inView(T.j.pos.x, T.j.pos.z)) { placeJeep(T.j, T.home.x, T.home.z, T.home.yaw); T.mode = null; } else T.mode = far2(T.j.pos, p.pos) > 40 ? null : 'left'; }
    if (Math.abs(T.j.speed) > 3 && !p.drive && !p.mount && T.crew.length && Math.abs(p.pos.y - T.j.pos.y) < 2 && jeepTouches(T.j, p.pos.x, p.pos.z, 0.3)) people.onRun?.(T.j);
  }
  // the last of their jeeps out of it: so many and no more, and then some peace
  if (sent && !gangs.cars.some(T => /^(chase|out|board)$/.test(T.mode))) { if (shaken) tell('You have got away. They have lost you, for now', 3800); lull(after, CHASE.rest); sent = 0; shaken = false; emit('lost', { name: after }); }
  gangs.hot = Math.max(0, gangs.hot - dt); inTheirs(dt, p, W); yardStep(dt, p, W); if (!name || p.knockedOut) { findT = null; kidT = 0; chaseT = Math.max(chaseT, 3); return; }
  const busyCars = gangs.cars.some(T => T.mode && T.mode !== 'left');
  // where you live: they follow you there, or ask about
  if (!gangs.known.has(name)) { findT ??= soon(100, 170); findT -= dt; if (findT <= 0 || home < 80 && gangs.cars.some(T => T.crew.length)) { gangs.known.add(name); raidT = Math.min(raidT, soon(18, 35)); tell(`The ${name} gang have found out where you live`, 5200); } }
  // you drive off: they come after you
  if (p.drive && !p.drive.plane && !quiet(name) && Math.abs(p.drive.speed) > 3 && !gangs.cars.some(T => T.mode && !/^(chase|left)$/.test(T.mode))) { if ((chaseT -= dt) <= 0) { const on = startChase(name); waited = on ? 0 : waited + 1; chaseT = on ? 25 : 1.3; } }   // (and a second jeep, a little later)
  if (gangs.known.has(name) && H) {   // (you have just had her out of there: they do not try it again before the day after next)
    if (home < ARMS) { kidT = 0; if (!busyCars && !p.drive && !quiet(name) && (raidT -= dt) <= 0) raidT = startRaid(name) ? soon(170, 260) : 6; }
    else if (home > 140 && !gangs.held && !(days.n < (gangs.freed ?? -9) + 2) && together.m && /^(home|wait|bed)$/.test(together.mode) && Math.hypot(together.m.pos.x - H.x, together.m.pos.z - H.z) < 40) { if ((kidT += dt) > (gangs.kidAfter ?? 55)) { kidT = 0; takeLana(name); } }
  }
}
// in one of their houses: they want to know what you are after, then they want you out; and if there is war, or they have Lana there, they shoot
function inTheirs(dt, p, W) {
  const g = gangs.list.find(g => g.h.within); if (!g) { houseT = 0; warned = false; return; } houseT += dt; const h = g.h, foes = W.includes(g.name) || (g.hall ? gangs.held || gangs.hot > 0 : gangs.held && keepOf(gangs.held.gang) === g); if (p.knockedOut) return;
  const L = (h.folk || []).filter(m => !m.dead && m.body && (!m.fight || !/^(shoot|down|floored)$/.test(m.fight.mode)));
  if (foes) { if (houseT > 0.9) for (const m of L) if ((m.drawT = (m.drawT ?? soon(0.1, 1.3)) - dt) <= 0) { m.drawT = undefined; setOn(m, p, R() < 0.5 ? 'who' : 'asked'); } return; }
  if (!warned && houseT > 1.2 && L.length) { warned = true; tell(`This is a house of the ${g.name} gang. They do not want you here`, 4600); sayTo(L[0], 'leave'); } if (houseT > 16 && L.length && (restT -= dt) <= 0) { restT = 8; for (const m of L) setOn(m, p, 'asked'); }
}
// The yard of the big house. The men there have their guns in their hands. Come in at the gate and you are told to go; stay, or take one of
// their jeeps, and they shoot. At war with the Pikes, or with Lana held there (and for a while after you have her out), they shoot on sight.
// No other place is watched like it: a gun in your hand, or a hand on one of the aeroplanes, and there is no telling you to go. They all shoot.
// Outside the wall you are told to turn back; inside it, on foot or on wheels, you have a few seconds. Nor may you fly low over it.
const onGround = p => offFort(p.pos.x, p.pos.z) < 3, LOW = 55;
on('bomb', at => { if (!share.on && offFort(at.x, at.z) < 25) alarm(player, 'A bomb on Pike land. Every man of them is shooting'); });
let yardT = 0, lookT = 0, told = 0, tooFar = true, nearT = 0, headless = false, turned = false, flownT = 0;
function alarm(p, why) { const was = gangs.hot > 0; gangs.hot = Math.max(gangs.hot, 100); if (!was) { tell(why, 4200); emit('alarm', { at: HALL.name }); } }
planes.onTake = j => { if (ofGang(j) && !share.on) alarm(player, 'They have seen you at the aeroplane. Every man of them is shooting'); };
const sees = (m, p, d) => { _g.set(m.pos.x, m.pos.y + 1.5, m.pos.z); _d.set(p.pos.x - m.pos.x, p.pos.y + heartOf(p) - _g.y, p.pos.z - m.pos.z).normalize(); return !trace(_g, _d, 0.5, d - 1.0); };
function yardStep(dt, p, W) {
  if ((lookT -= dt) > 0) return; lookT = 0.35; const chief = people.list.find(m => m.chief); if (chief) { if (chief.dead && !headless) { headless = true; if (!chief.dead.gone) { lull(HALL.gang, 5400); if (days.n === chief.dead.day) tell(`${HALL.chief} is dead. The ${HALL.gang} gang have nobody to send them after you for a while`, 7000); } } else if (!chief.dead) headless = false; }
  const off = offFort(p.pos.x, p.pos.z); people.guards = off < 70 ? 15 : 0; if (off > 130) { if (!tooFar) { tooFar = true; yardT = told = 0; } return; } tooFar = false;
  const L = people.list.filter(m => m.guard && !m.dead && m.body), free = m => !m.fight || /^(return|look)$/.test(m.fight.mode), air = !!p.drive?.S?.air, inside = off === 0 && !air && houseFloor(p.pos.x, p.pos.z, p.pos.y) === null, foes = W.includes(HALL.gang) || !!gangs.held || gangs.hot > 0;
  for (const m of L) if (free(m) && m.dist < 60) handGun(m); if (p.knockedOut || share.on) return;
  if (air) { flownT = off < 4 && p.drive.alt < LOW ? flownT + 0.35 : 0; if (flownT > 2.4) alarm(p, 'You are too low over Pike land. They are shooting at the aeroplane'); } else flownT = 0;
  if (L.length && !air) {
    if (p.gunOut && (onGround(p) || off < 30 && L.some(m => m.dist < 22 && sees(m, p, m.dist)))) alarm(p, 'They have seen the gun. Every man of them is shooting');
    const at = !p.drive && planes.list.find(j => ofGang(j) && Math.hypot(j.pos.x - p.pos.x, j.pos.z - p.pos.z) < j.K.half + 3); nearT = at ? nearT + 0.35 : 0; if (at && !(gangs.hot > 0)) { if (nearT > 0.3 && nearT < 0.8) { const m = L.filter(free).sort((a, b) => a.dist - b.dist)[0]; if (m) sayTo(m, 'oi'); tell('Get away from that aeroplane', 2600); } if (nearT > 2) alarm(p, 'They have seen you at the aeroplane. Every man of them is shooting'); } }
  const theirs = p.drive && p.drive.gang && gangs.cars.some(T => T.j === p.drive) && inside; yardT = inside ? yardT + 0.35 : Math.max(0, yardT - 0.7);
  if (!foes && !theirs) { const m = L.filter(m => free(m) && m.dist < 26).sort((a, b) => a.dist - b.dist)[0]; if (!inside && !air && off < 16 && m && !turned) { turned = true; tell('This is Pike land. Turn back. Inside the wall they shoot', 5000); sayTo(m, 'leave'); } if (off > 45) turned = false;
    if (inside && m && told < 1 && yardT > 0.6) { told = 1; tell(`This is ${HALL.name}. Out, now, or they shoot`, 4600); sayTo(m, 'leave'); } else if (told === 1 && yardT > 4.5 && m) { told = 2; tell('They will not tell you again', 2600); sayTo(m, 'oi'); } if (told < 2 || yardT < 7.5) { if (!inside && yardT <= 0) told = 0; return; } }
  for (const m of L) if (free(m) && m.dist < (gangs.hot > 0 ? 75 : foes ? 48 : 34) && (m.drawT = (m.drawT ?? soon(0, 0.9)) - 0.35) <= 0 && sees(m, p, m.dist)) { m.drawT = undefined; setOn(m, p, R() < 0.5 ? 'who' : 'asked'); }
}
on('blackout', () => { gangs.hot = 0; yardT = told = 0; sent = 0; shaken = false; setTimeout(() => { for (const T of gangs.cars) if (T.mode) dissolve(T); }, 2600); chaseT = 6; raidT = 40; kidT = 0; findT = null; });
part('gangs', { get: () => ({ held: gangs.held, freed: gangs.freed ?? null, known: [...gangs.known] }), set: v => { gangs.freed = Number.isFinite(v?.freed) ? v.freed : undefined; gangs.held = v?.held && GANG_OF && Object.values(GANG_OF).includes(v.held.gang) ? v.held : null; gangs.known = new Set((v?.known || []).filter(n => Object.values(GANG_OF).includes(n))); } });
/** for the vision: everybody who means you harm, near enough */
export function foesNear(p, r) {
  const L = [], ff = new Set(feuds.list.map(f => f.nid)); for (const m of people.list) { if (!m.body || m.dead || m.cast || Math.hypot(m.pos.x - p.pos.x, m.pos.z - p.pos.z) > r) continue; const F = m.fight, at = F && /^(shoot|stalk|chase|siege|ride|go)$/.test(F.mode); if (at || ff.has(m.nid) || m.gang) L.push({ m, hot: !!at || ff.has(m.nid) }); } return L;
}
