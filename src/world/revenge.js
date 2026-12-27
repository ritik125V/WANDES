// Blood for blood. Whoever you kill had somebody: a brother, a cousin, a daughter, one of the people of the same place. For two or
// three days they mean to make you pay. Nothing tells you so: while you are anywhere about the place, they come out of somewhere you
// were not looking, walk up like anybody else, and shoot, and they shoot well. It ends when the days are over, or when they are dead
// too (that death is not avenged in its turn: nobody is left who would).
import { people, byNid, avenge } from './people.js';
import { houseFloor } from './houses.js';
import { days } from '../player/rest.js';
import { on, emit } from '../core/events.js';
import { part } from '../core/save.js';

export const NEAR = 260;   // (m: about the place where it was done, or where they live: a whole town)
export const feuds = { list: [] };
const WORDS = ['blood', 'found', 'pay', 'forthem'], soon = (a, b) => a + Math.random() * (b - a);

/** who takes it up: somebody grown, of the same place if there is anybody, the nearer the likelier */
export function kinOf(dead, list = people.list) {
  let best = null, bs = 1e9;
  for (const m of list) {
    if (m === dead || m.dead || m.cast || m.lent || m.home || m.profile || m.role === 'child' || m.nid == null || m.grudge || m.g.extra > people.more) continue;
    const s = Math.hypot(m.pos.x - dead.pos.x, m.pos.z - dead.pos.z) + (m.where === dead.where ? 0 : 5000) + (m.id === dead.id ? 40 : 0); if (s < bs) { bs = s; best = m; }
  }
  return best;
}
people.onKill = m => {
  emit('killed', { x: m.pos.x, z: m.pos.z });
  const f = feuds.list.find(f => f.nid === m.nid && m.grudge); if (f) { end(f); return; }
  if (feuds.list.length >= 6) return; const k = kinOf(m); if (!k) return;   // (half a dozen after you at once is enough)
  const o = { nid: k.nid, x: m.pos.x, z: m.pos.z, until: days.n + 2 + (k.seed + m.seed) % 2, t: soon(25, 90) }; k.grudge = o; feuds.list.push(o);
};
function end(f) { const m = byNid(f.nid); if (m?.grudge) m.grudge = null; feuds.list = feuds.list.filter(q => q !== f); }
let T = 0;
export function updateFeuds(dt, player) {
  if ((T -= dt) > 0) return; T = 0.3; let out = feuds.list.some(f => /^(stalk|shoot)$/.test(byNid(f.nid)?.fight?.mode));
  for (const f of feuds.list) {
    const m = byNid(f.nid); if (!m) { end(f); continue; } if (m.dead) continue; m.grudge = f;
    if (m.fight?.feud && m.fight.mode !== 'return') { f.busy = true; continue; } if (f.busy) { f.busy = false; f.t = player.knockedOut ? soon(120, 240) : soon(20, 50); }   // (lost you, or left you lying: another time)
    if (player.knockedOut || player.busy || Math.min(Math.hypot((f.x ?? 1e9) - player.pos.x, (f.z ?? 1e9) - player.pos.z), m.g.away ? 1e9 : Math.hypot(m.pos.x - player.pos.x, m.pos.z - player.pos.z)) > NEAR) continue;
    if ((f.t -= 0.3) > 0 || out || houseFloor(player.pos.x, player.pos.z, player.pos.y) !== null) continue;   // (one at a time, and they wait for you to come out of the house)
    if (avenge(m, player, WORDS[f.met ? 1 + Math.random() * 3 | 0 : 0])) out = f.met = f.busy = true; else f.t = 2;
  }
}
on('dawn', ({ n }) => { for (const f of [...feuds.list]) if (n > f.until) end(f); });
part('feuds', { get: () => feuds.list.map(({ nid, x, z, until, met }) => ({ nid, x, z, until, met: !!met })), set: l => { for (const f of [...feuds.list]) end(f); feuds.list = (Array.isArray(l) ? l : []).filter(f => Number.isInteger(f?.nid) && Number.isFinite(f.until)).slice(0, 6).map(({ nid, x, z, until, met }) => ({ nid, x, z, until, met, t: soon(20, 60) })); } });
