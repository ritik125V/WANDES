// The shopkeepers and the tea sellers, when things turn ugly: each lives behind his own counter (shops.js, chaiwala.js) until a gun
// is pointed at him or goes off near by; then he is lent to people.js, which has him put his hands up, plead, or die, and gives
// him back when it is over. A shop whose keeper is dead stays shut until somebody else has taken it over, the second morning.
import * as THREE from 'three';
import { shops } from './shops.js';
import { chai } from './chaiwala.js';
import { lend, cower } from './people.js';
import { wear, outfitFor } from './clothes.js';
import { on } from '../core/events.js';
import { part } from '../core/save.js';
import { days } from '../player/rest.js';

const list = []; let seen = -1; const _p = new THREE.Vector3();
function all() {
  const n = shops.list.length + chai.stalls.length; if (n === seen) return list; seen = n; list.length = 0;
  for (const s of shops.list) if (s.keeper) list.push({ id: 'shop' + list.length, s, k: s.keeper, root: s.root, yaw: s.yaw });
  for (const s of chai.stalls) list.push({ id: 'chai' + list.length, s, k: s, root: s.root, yaw: s.st.yaw });
  for (const e of list) { e.at = e.k.body.position.clone(); e.root.updateMatrixWorld(true); e.pos = e.k.body.getWorldPosition(new THREE.Vector3()); if (gone.has(e.id)) e.k.lent = e.k.away = true; }
  return list;
}
const gone = new Map();   // id -> the day he died
/** those who can be seen now: { pos } */
export const keepers = () => all().filter(e => !e.k.lent && !e.k.away && e.k.body.visible && e.root.visible);
/** he is somebody now (people.js): the person, or null */
export function rouse(e) {
  if (e.k.lent) return e.m || null; const b = e.k.body, sc = b.scale.x; e.root.updateMatrixWorld(true); e.k.mixer.stopAllAction();
  const m = lend({ root: b, id: 'keeper:' + e.id, floor: e.pos.y, x: e.pos.x, z: e.pos.z, yaw: e.yaw, room: { x: e.pos.x, z: e.pos.z, cs: Math.cos(e.yaw), sn: Math.sin(e.yaw), hw: 0.5, hd: 0.12 }, back: (fresh, scar) => { e.k.scar = fresh ? null : scar || e.k.scar || null; b.scale.setScalar(sc); b.position.copy(e.at); b.rotation.set(0, 0, 0); b.visible = true; e.root.add(b); e.m = null; e.k.lent = e.k.away = false; e.k.cur = ''; e.k.mixer.stopAllAction(); gone.delete(e.id); const a = e.k.acts.idle; a?.reset().setEffectiveWeight(1).play(); e.k.cur = 'idle'; if (fresh) wear(b, outfitFor({ g: 'm', role: 'town', seed: 900 + days.n * 13 + list.indexOf(e), job: 'shop' }, {})); } });
  if (!m) return null; e.k.lent = true; e.m = m; return m;
}
/** a shot at `at`: those within r of it hear it over their counters */
export function rouseNear(at, r) { for (const e of keepers()) if (Math.hypot(e.pos.x - at.x, e.pos.z - at.z) < r) rouse(e); }
/** one whom you hurt, and you are in the shop again: hands up, and nothing is for sale (shops.js asks) */
shops.cower = (s, player) => { const e = all().find(e => e.s === s), m = e && !e.k.away && rouse(e); if (m) { m.scar ||= e.k.scar; cower(m, player); } };
/** he is not there to sell anything */
export const noKeeper = k => !!(k?.lent || k?.away);
/** the dead among them, by name; and one whom a friend's ball has killed */
export const keepersDead = () => { for (const e of list) if (e.m?.dead) gone.set(e.id, e.m.dead.day); return [...gone.keys()]; };
export function keeperDies(id) { const e = all().find(e => e.id === id); if (!e || e.m?.dead || gone.has(id)) return; gone.set(id, days.n); if (!e.m) e.k.lent = e.k.away = true; else if (e.m.fight) e.m.fight.hp = 0; }
on('dawn', ({ n }) => { for (const e of all()) { if (e.k.scar && n > e.k.scar.day + 3) e.k.scar = null; if (e.m?.dead) gone.set(e.id, e.m.dead.day); if (!e.m && gone.has(e.id) && n > gone.get(e.id) + 1) { gone.delete(e.id); e.k.lent = e.k.away = false; } } });
part('keepers', { get: () => { for (const e of list) if (e.m?.dead) gone.set(e.id, e.m.dead.day); return [...gone]; }, set: l => { for (const [id, d] of l || []) { gone.set(id, d); const e = list.find(e => e.id === id); if (e) e.k.lent = e.k.away = true; } } });
part('keeperscars', { get: () => list.filter(e => e.k.scar || e.m?.scar && !e.m.dead).map(e => [e.id, (e.k.scar || e.m.scar).day]), set: l => { const S = new Map(Array.isArray(l) ? l : []); for (const e of all()) e.k.scar = S.has(e.id) ? { day: S.get(e.id) } : null; } });
