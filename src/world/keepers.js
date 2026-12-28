// The shopkeepers and the tea sellers, when things turn ugly: each lives behind his own counter (shops.js, chaiwala.js) until a gun
// is pointed at him or goes off near by; then he is lent to people.js, which has him put his hands up, plead, or die, and gives
// him back when it is over. A shop whose keeper is dead stays shut until somebody else has taken it over, the second morning.
import * as THREE from 'three';
import { shops } from './shops.js';
import { chai } from './chaiwala.js';
import { lend, cower, uncast } from './people.js';
import { wear, outfitFor } from './clothes.js';
import { on } from '../core/events.js';
import { part } from '../core/save.js';
import { days } from '../player/rest.js';
import { shutNow, hoursOf } from './shutters.js';
import { sky } from './sky.js';
import { roomDay } from '../player/rest.js';
import { keeperWay, keeperHome, goAlong, doorOf } from './daily.js';

const list = []; let seen = -1; const _p = new THREE.Vector3();
function all() {
  const n = shops.list.length + chai.stalls.length; if (n === seen) return list; seen = n; list.length = 0;
  for (const s of shops.list) if (s.keeper) list.push({ id: 'shop' + list.length, s, k: s.keeper, root: s.root, yaw: s.yaw });
  for (const s of chai.stalls) list.push({ id: 'chai' + list.length, s, k: s, root: s.root, yaw: s.st.yaw });
  for (const e of list) { e.at = e.k.body.position.clone(); e.root.updateMatrixWorld(true); e.pos = e.k.body.getWorldPosition(new THREE.Vector3()); if (gone.has(e.id)) e.k.lent = e.k.away = true; }
  return list;
}
const gone = new Map();   // id -> the day he died
/* ---------- home for the night, and back before the shop opens ---------- */
// k.home: gone home (away is dead). He comes out from behind his counter, stands by while the shutter falls, walks to his own door;
// in the morning the other way round. Only while you are near enough to see it: otherwise he is where the hour has him.
const NEARBY = 75; let tick = 0, clock = null;
const houseOf = e => e.house === undefined ? e.house = e.s.plan && e.s.shutter && e.s.room ? keeperHome(e.s) : null : e.house;
function homeNow(e, yes) { const w = e.walk; e.walk = null; if (w && e.m) { const m = e.m; e.leaving = true; m.lent.end(m); e.leaving = false; } e.k.home = yes; if (yes) e.k.body.visible = false; }
function setOut(e, inn) {
  const q = houseOf(e), L = q && keeperWay(e.s, q.h, q.town, inn); if (!L) { homeNow(e, !inn); return; } e.k.home = false; const m = rouse(e); if (!m) { homeNow(e, !inn); return; } if (inn) e.k.home = true;
  const D = { path: L, to: inn ? {} : { h: q.h }, opened: 0, who: m }; e.walk = { D, inn, t: 0 }; m.wp = inn ? 1 : 0; m.stuckT = 0; m.ghost = 0; m.done = false; m.room = inn ? null : m.room; m.walker = true; const p = L[0]; if (inn) { m.pos.set(p.x, q.h.floor, p.z); m.yaw = q.h.yaw; doorOf(q.h, D); }
  m.own = (m, dt, player) => {
    const W = e.walk; if (!W) return; if (m.fight || m.dead) { m.speed = 0; return; } W.t += dt; const at = m.wp, st = shutNow(e.s.shutter.i);
    if (!inn && at === L.spot + 1 && e.s.shutter.k < 1 && W.t < 60) { m.speed = 0; m.clip = 'idle'; m.room = null; e.s.shutter.pull = true; m.yaw += Math.atan2(Math.sin(e.yaw + Math.PI - m.yaw), Math.cos(e.yaw + Math.PI - m.yaw)) * Math.min(1, dt * 4); return; }
    if (inn && at === L.spot + 1) { e.s.shutter.pull = false; e.k.home = false; if (e.s.shutter.k > 0.02) { m.speed = 0; m.clip = 'idle'; if (!st) W.ready = true; return; } }
    goAlong(D, m, dt, player); if (m.done) { homeNow(e, !inn); }
  };
}
/** each frame (main.js) */
export function keepersTick(dt, player) {
  if ((tick -= dt) > 0) return; tick = 0.4; const tod = sky.tod, jump = clock == null || Math.min(Math.abs(tod - clock), 24 - Math.abs(tod - clock)) > 0.15; clock = tod;
  for (const e of all()) {
    if (!e.s.shutter || e.k.away || e.m?.dead) continue; const i = e.s.shutter.i, st = shutNow(i), d = Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z), far = d > NEARBY || !e.s.root.visible, w = e.walk;
    if (w) { if (!e.m?.fight && (jump || Math.hypot(e.m.pos.x - player.pos.x, e.m.pos.z - player.pos.z) > NEARBY + 25)) homeNow(e, !!st); continue; }
    if (e.k.lent) continue; const inside = !!e.s.room?.within || shops.open && shops.at === e.s;
    if (jump || far) { e.k.home = !!st && !inside; continue; }
    if (st && !e.k.home && !inside && st.opens != null) setOut(e, false);
    else if (e.k.home) { const q = houseOf(e), H = hoursOf(i, tod < 12 ? roomDay() - 1 : roomDay()); if (!st) setOut(e, true); else if (q && H && tod < 12 && tod > H.opens - ((e.long ??= keeperWay(e.s, q.h, q.town, true)?.long || 40) / 1.2 + 8) / 150) setOut(e, true); }
  }
}
/** those who can be seen now: { pos } */
export const keepers = () => all().filter(e => !e.k.lent && !e.k.away && !e.k.home && e.k.body.visible && e.root.visible);
/** he is somebody now (people.js): the person, or null */
export function rouse(e) {
  if (e.k.lent) return e.m || null; const b = e.k.body, sc = b.scale.x; e.root.updateMatrixWorld(true); e.k.mixer.stopAllAction();
  const m = lend({ root: b, id: 'keeper:' + e.id, floor: e.pos.y, x: e.pos.x, z: e.pos.z, yaw: e.yaw, room: { x: e.pos.x, z: e.pos.z, cs: Math.cos(e.yaw), sn: Math.sin(e.yaw), hw: 0.5, hd: 0.12 }, end: null, back: (fresh, scar) => { e.walk = null; e.k.scar = fresh ? null : scar || e.k.scar || null; b.scale.setScalar(sc); b.position.copy(e.at); b.rotation.set(0, 0, 0); b.visible = true; e.root.add(b); e.m = null; e.k.lent = e.k.away = false; e.k.cur = ''; e.k.mixer.stopAllAction(); gone.delete(e.id); const a = e.k.acts.idle; a?.reset().setEffectiveWeight(1).play(); e.k.cur = 'idle'; if (fresh) wear(b, outfitFor({ g: 'm', role: 'town', seed: 900 + days.n * 13 + list.indexOf(e), job: 'shop' }, {})); } });
  if (!m) return null; m.lent.end = m => { uncast(m, true); m.lent.back(false, m.scar); }; e.k.lent = true; e.m = m; return m;
}
/** a shot at `at`: those within r of it hear it over their counters */
export function rouseNear(at, r) { for (const e of keepers()) if (Math.hypot(e.pos.x - at.x, e.pos.z - at.z) < r) rouse(e); }
/** those behind their counters whom nobody has roused, within r of the great bomb. Says who */
export const keepersFall = (at, r) => all().filter(e => !e.m && !e.k.away && !gone.has(e.id) && Math.hypot(e.pos.x - at.x, e.pos.z - at.z) < r).map(e => { keeperDies(e.id); return e.id; });
/** one whom you hurt, and you are in the shop again: hands up, and nothing is for sale (shops.js asks) */
shops.cower = (s, player) => { const e = all().find(e => e.s === s), m = e && !e.k.away && rouse(e); if (m) { m.scar ||= e.k.scar; cower(m, player); } };
/** he is not there to sell anything */
export const noKeeper = k => !!(k?.lent || k?.away || k?.home);
/** the dead among them, by name; and one whom a friend's ball has killed */
export const keepersDead = () => { for (const e of list) if (e.m?.dead) gone.set(e.id, e.m.dead.day); return [...gone.keys()]; };
export function keeperDies(id) { const e = all().find(e => e.id === id); if (!e || e.m?.dead || gone.has(id)) return; gone.set(id, days.n); if (!e.m) e.k.lent = e.k.away = true; else if (e.m.fight) e.m.fight.hp = 0; }
on('dawn', ({ n }) => { for (const e of all()) { if (e.k.scar && n > e.k.scar.day + 3) e.k.scar = null; if (e.m?.dead) gone.set(e.id, e.m.dead.day); if (!e.m && gone.has(e.id) && n > gone.get(e.id) + 1) { gone.delete(e.id); e.k.lent = e.k.away = false; } } });
part('keepers', { get: () => { for (const e of list) if (e.m?.dead) gone.set(e.id, e.m.dead.day); return [...gone]; }, set: l => { for (const [id, d] of l || []) { gone.set(id, d); const e = list.find(e => e.id === id); if (e) e.k.lent = e.k.away = true; } } });
part('keeperscars', { get: () => list.filter(e => e.k.scar || e.m?.scar && !e.m.dead).map(e => [e.id, (e.k.scar || e.m.scar).day]), set: l => { const S = new Map(Array.isArray(l) ? l : []); for (const e of all()) e.k.scar = S.has(e.id) ? { day: S.get(e.id) } : null; } });
