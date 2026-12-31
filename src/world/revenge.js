// Blood for blood. Whoever you kill had somebody: a brother, a cousin, a daughter, one of the people of the same place. For two or
// three days they mean to make you pay. You are told who, when it is done, and no more: while you are anywhere about the place, they come out of somewhere you
// were not looking, walk up like anybody else, and shoot, and they shoot well. It ends when the days are over, or when they are dead
// too (that death is not avenged in its turn: nobody is left who would).
// Rob one of the well-off, and it is more than a matter of blood: the gang of that town is paid to find you, and for four days they
// come together. (On foot they are here; their jeeps, their houses, and what they do at yours: gangs.js.)
// It is over at once when you black out: they have had what they came for, and every one of them puts it away.
import { people, byNid, avenge, standDown } from './people.js';
import { GANG_OF } from './wits.js';
import { houseFloor } from './houses.js';
import { days } from '../player/rest.js';
import { on, emit } from '../core/events.js';
import { part } from '../core/save.js';

export const NEAR = 260;   // (m: about the place where it was done, or where they live: a whole town)
const FAR = 80;   // (m: shot from further off than this, nobody can say who it was)
export const feuds = { list: [], onToast: null, quiet: {} };
/** a gang that has lost you leaves you be for so long, s (hurt one of them, and it does not) */
export const lull = (name, s) => { feuds.quiet['gang:' + name] = s; }, quiet = name => (feuds.quiet['gang:' + name] || 0) > 0;
const GANGS = ['Harlow', 'Crossley', 'Ravensby', 'Tanner Street', 'Blackwater', 'Mill Lane'], tell = (t, wait = 900) => setTimeout(() => feuds.onToast?.(t, 5200), wait);
const WORDS = ['blood', 'found', 'pay', 'forthem'], soon = (a, b) => a + Math.random() * (b - a);

/** who takes it up: somebody grown, of the same place if there is anybody, the nearer the likelier */
export function kinOf(dead, list = people.list, men = false) {
  let best = null, bs = 1e9;
  for (const m of list) {
    if (m === dead || m === dead.owner || m.dead || m.cast || m.lent || m.home || m.guard || m.profile || m.role === 'child' || m.nid == null || m.grudge || m.seated || men && m.info?.g !== 'm' || m.g.extra > people.more) continue;
    const s = Math.hypot(m.pos.x - dead.pos.x, m.pos.z - dead.pos.z) + (m.where === dead.where ? 0 : 5000) + (m.id === dead.id ? 40 : 0); if (s < bs) { bs = s; best = m; }
  }
  return best;
}
people.onKill = (m, kind, d = 0) => {
  emit('killed', { x: m.pos.x, z: m.pos.z });
  const f = feuds.list.find(f => f.nid === m.nid && m.grudge); if (f) { end(f); return; }
  if (kind === 'gun' && d > FAR) { tell('Too far off: nobody saw who did it'); return; }
  if (m.army) return;   // (nobody but the army minds: fort.js)
  if (m.gang) { rouse(m); return; } if (feuds.list.filter(f => !f.gang).length >= 6) return; const k = kinOf(m); if (!k) return;   // (half a dozen after you at once is enough)
  const o = { nid: k.nid, x: m.pos.x, z: m.pos.z, until: days.n + 2 + (k.seed + m.seed) % 2, t: soon(25, 90) }; k.grudge = o; feuds.list.push(o); tell(`${k.name || 'Somebody'} will take revenge${m.name && m.name !== k.name ? ` for ${m.name}` : ''}`);
};
const GANG = 5, MOST = 16; let gangs = 0;
// one of a gang, hurt or killed: all the rest of them come, and only now do you learn whose people they were
function rouse(m) {
  const fresh = !feuds.list.some(f => f.gang === 'gang:' + m.gang), n = raise(m, m.gang, 3);
  if (n && fresh) { tell(`${m.name || 'That'}${m.name ? ' was' : ' was one'} of the ${m.gang} gang. All of them are coming for you`); emit('gang', { name: m.gang }); }
}
function raise(m, gang, more) {
  const id = 'gang:' + gang, t = soon(12, 30); let n = 0; delete feuds.quiet[id];
  for (const k of people.list) { if (k.gang !== gang || k.dead || k.home || k.guard) continue; if (k.grudge) { k.grudge.until = Math.max(k.grudge.until, days.n + more); n++; continue; } if (k === m && m.fight || feuds.list.length >= MOST) continue; const o = { nid: k.nid, x: m.pos.x, z: m.pos.z, until: days.n + more, t: t + n++ * 1.2, gang: id }; k.grudge = o; feuds.list.push(o); }
  return n;
}
people.onHurt = (m, kind, d = 0) => { if (m.gang && !(kind === 'gun' && d > FAR)) rouse(m); };
people.onRob = (m, sum) => {
  if (m.army || sum < 300) return; const theirs = GANG_OF[m.where]; if (theirs && raise(m, theirs, 4) > 1) { tell(`The ${theirs} gang will take revenge`, 3400); emit('gang', { name: theirs }); return; } const id = `${m.nid ?? 'g'}:${++gangs}`, t = soon(30, 80), name = GANGS[(m.seed + gangs) % GANGS.length]; let n = 0;
  for (let i = 0; i < GANG && feuds.list.length < MOST; i++) { const k = kinOf(m, people.list, true); if (!k) break; const o = { nid: k.nid, x: m.pos.x, z: m.pos.z, until: days.n + 4, t: t + i * 1.2, gang: id }; k.grudge = o; feuds.list.push(o); n++; }
  if (n > 1) { tell(`The ${name} gang will take revenge`, 3400); emit('gang', { name }); }   // (after what you took has been told)
};
/** those who are after you and about the place: a red zone round you on the map */
export const hunters = p => feuds.list.map(f => byNid(f.nid)).filter(m => m && !m.dead && !m.g.away && Math.hypot(m.pos.x - p.x, m.pos.z - p.z) < NEAR);
/** whoever of a town's gang is after you now, the living: [] when there is no war with it */
export const warriors = name => feuds.list.filter(f => f.gang === 'gang:' + name).map(f => byNid(f.nid)).filter(m => m && !m.dead);
/** the gangs you are at war with, by name */
export const wars = () => [...new Set(feuds.list.filter(f => f.gang?.startsWith('gang:')).map(f => f.gang.slice(5)))];
/** all of it over, everybody's */
export function peace() { for (const f of [...feuds.list]) end(f); for (const m of people.list) m.grudge = null; standDown(); }
on('blackout', () => { const n = feuds.list.length; peace(); if (n) tell('They leave you lying there. Nobody is after you any more', 3600); });
function end(f) { const m = byNid(f.nid); if (m?.grudge) m.grudge = null; feuds.list = feuds.list.filter(q => q !== f); }
let T = 0;
export function updateFeuds(dt, player) {
  if ((T -= dt) > 0) return; T = 0.3; const o0 = feuds.list.find(f => /^(stalk|shoot)$/.test(byNid(f.nid)?.fight?.mode)); let out = o0 ? o0.gang || o0.nid : null;
  for (const id in feuds.quiet) if ((feuds.quiet[id] -= 0.3) <= 0) delete feuds.quiet[id];
  for (const f of feuds.list) {
    const m = byNid(f.nid); if (!m) { end(f); continue; } if (m.dead) continue; m.grudge = f;
    if (m.fight?.feud && m.fight.mode !== 'return') { f.busy = true; continue; } if (f.busy) { f.busy = false; f.t = soon(20, 50); }   // (lost you: another time)
    if (feuds.quiet[f.gang]) continue;
    if (player.knockedOut || player.busy || Math.min(Math.hypot((f.x ?? 1e9) - player.pos.x, (f.z ?? 1e9) - player.pos.z), m.g.away ? 1e9 : Math.hypot(m.pos.x - player.pos.x, m.pos.z - player.pos.z)) > NEAR) continue;
    if ((f.t -= 0.3) > 0 || out && out !== f.gang || f.gang && player.drive && Math.abs(player.drive.speed) > 4 || houseFloor(player.pos.x, player.pos.z, player.pos.y) !== null) continue;   // (one at a time, or one gang, and they wait for you to come out of the house)
    if (avenge(m, player, f.gang ? ['found', 'pay'][Math.random() * 2 | 0] : WORDS[f.met ? 1 + Math.random() * 3 | 0 : 0], !!f.gang)) { out = f.gang || f.nid; f.met = f.busy = true; } else f.t = 2;
  }
}
on('dawn', ({ n }) => { for (const f of [...feuds.list]) if (n > f.until) end(f); });
part('feuds', { get: () => feuds.list.map(({ nid, x, z, until, met, gang }) => ({ nid, x, z, until, met: !!met, gang })), set: l => { for (const f of [...feuds.list]) end(f); feuds.list = (Array.isArray(l) ? l : []).filter(f => Number.isInteger(f?.nid) && Number.isFinite(f.until)).slice(0, MOST).map(({ nid, x, z, until, met, gang }) => ({ nid, x, z, until, met, gang: gang === 'gang:Pike' ? 'gang:Garrick' : gang, t: soon(20, 60) })); } });
