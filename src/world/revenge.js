// Blood for blood. Whoever you kill had somebody: a brother, a cousin, a daughter, one of the people of the same place. For two or
// three days they mean to make you pay. You are told who, when it is done, and no more: while you are anywhere about the place, they come out of somewhere you
// were not looking, walk up like anybody else, and shoot, and they shoot well. It ends when the days are over, or when they are dead
// too (that death is not avenged in its turn: nobody is left who would).
// Rob one of the well-off, and it is more than a matter of blood: a gang is paid to find you, and for four days they come together.
import { people, byNid, avenge } from './people.js';
import { houseFloor } from './houses.js';
import { days } from '../player/rest.js';
import { on, emit } from '../core/events.js';
import { part } from '../core/save.js';

export const NEAR = 260;   // (m: about the place where it was done, or where they live: a whole town)
const FAR = 80;   // (m: shot from further off than this, nobody can say who it was)
export const feuds = { list: [], onToast: null };
const GANGS = ['Harlow', 'Crossley', 'Ravensby', 'Tanner Street', 'Blackwater', 'Mill Lane'], tell = (t, wait = 900) => setTimeout(() => feuds.onToast?.(t, 5200), wait);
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
people.onKill = (m, kind, d = 0) => {
  emit('killed', { x: m.pos.x, z: m.pos.z });
  const f = feuds.list.find(f => f.nid === m.nid && m.grudge); if (f) { end(f); return; }
  if (kind === 'gun' && d > FAR) { tell('Too far off: nobody saw who did it'); return; }
  if (m.gang) { rouse(m); return; } if (feuds.list.filter(f => !f.gang).length >= 6) return; const k = kinOf(m); if (!k) return;   // (half a dozen after you at once is enough)
  const o = { nid: k.nid, x: m.pos.x, z: m.pos.z, until: days.n + 2 + (k.seed + m.seed) % 2, t: soon(25, 90) }; k.grudge = o; feuds.list.push(o); tell(`${k.name || 'Somebody'} will take revenge${m.name && m.name !== k.name ? ` for ${m.name}` : ''}`);
};
const GANG = 5, MOST = 16; let gangs = 0;
// one of a gang, hurt or killed: all the rest of them come, and only now do you learn whose people they were
function rouse(m) {
  const id = 'gang:' + m.gang, t = soon(12, 30), fresh = !feuds.list.some(f => f.gang === id); let n = 0;
  for (const k of people.list) { if (k.gang !== m.gang || k.dead) continue; if (k.grudge) { k.grudge.until = Math.max(k.grudge.until, days.n + 3); n++; continue; } if (k === m && m.fight || feuds.list.length >= MOST) continue; const o = { nid: k.nid, x: m.pos.x, z: m.pos.z, until: days.n + 3, t: t + n++ * 1.2, gang: id }; k.grudge = o; feuds.list.push(o); }
  if (n && fresh) { tell(`${m.name || 'That'}${m.name ? ' was' : ' was one'} of the ${m.gang} gang. All of them are coming for you`); emit('gang', { name: m.gang }); }
}
people.onHurt = (m, kind, d = 0) => { if (m.gang && !(kind === 'gun' && d > FAR)) rouse(m); };
people.onRob = (m, sum) => {
  if (sum < 60) return; const id = `${m.nid ?? 'g'}:${++gangs}`, t = soon(30, 80), name = GANGS[(m.seed + gangs) % GANGS.length]; let n = 0;
  for (let i = 0; i < GANG && feuds.list.length < MOST; i++) { const k = kinOf(m); if (!k) break; const o = { nid: k.nid, x: m.pos.x, z: m.pos.z, until: days.n + 4, t: t + i * 1.2, gang: id }; k.grudge = o; feuds.list.push(o); n++; }
  if (n > 1) { tell(`The ${name} gang will take revenge`, 3400); emit('gang', { name }); }   // (after what you took has been told)
};
/** those who are after you and about the place: a red zone round you on the map */
export const hunters = p => feuds.list.map(f => byNid(f.nid)).filter(m => m && !m.dead && !m.g.away && Math.hypot(m.pos.x - p.x, m.pos.z - p.z) < NEAR);
function end(f) { const m = byNid(f.nid); if (m?.grudge) m.grudge = null; feuds.list = feuds.list.filter(q => q !== f); }
let T = 0;
export function updateFeuds(dt, player) {
  if ((T -= dt) > 0) return; T = 0.3; const o0 = feuds.list.find(f => /^(stalk|shoot)$/.test(byNid(f.nid)?.fight?.mode)); let out = o0 ? o0.gang || o0.nid : null;
  for (const f of feuds.list) {
    const m = byNid(f.nid); if (!m) { end(f); continue; } if (m.dead) continue; m.grudge = f;
    if (m.fight?.feud && m.fight.mode !== 'return') { f.busy = true; continue; } if (f.busy) { f.busy = false; f.t = player.knockedOut ? soon(120, 240) : soon(20, 50); }   // (lost you, or left you lying: another time)
    if (player.knockedOut || player.busy || Math.min(Math.hypot((f.x ?? 1e9) - player.pos.x, (f.z ?? 1e9) - player.pos.z), m.g.away ? 1e9 : Math.hypot(m.pos.x - player.pos.x, m.pos.z - player.pos.z)) > NEAR) continue;
    if ((f.t -= 0.3) > 0 || out && out !== f.gang || houseFloor(player.pos.x, player.pos.z, player.pos.y) !== null) continue;   // (one at a time, or one gang, and they wait for you to come out of the house)
    if (avenge(m, player, f.gang ? ['found', 'pay'][Math.random() * 2 | 0] : WORDS[f.met ? 1 + Math.random() * 3 | 0 : 0], !!f.gang)) { out = f.gang || f.nid; f.met = f.busy = true; } else f.t = 2;
  }
}
on('dawn', ({ n }) => { for (const f of [...feuds.list]) if (n > f.until) end(f); });
part('feuds', { get: () => feuds.list.map(({ nid, x, z, until, met, gang }) => ({ nid, x, z, until, met: !!met, gang })), set: l => { for (const f of [...feuds.list]) end(f); feuds.list = (Array.isArray(l) ? l : []).filter(f => Number.isInteger(f?.nid) && Number.isFinite(f.until)).slice(0, MOST).map(({ nid, x, z, until, met, gang }) => ({ nid, x, z, until, met, gang, t: soon(20, 60) })); } });
