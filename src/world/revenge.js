// Blood for blood. Whoever you kill had somebody: a brother, a cousin, a daughter, one of the people of the same place. They swear to
// make you pay, and for two or three days they mean it: come near where they are and they come for you, with a gun. It ends when the
// days are over, or when they are dead too (that death is not avenged in its turn: nobody is left who would).
import { people, byNid, avenge, showWords } from './people.js';
import { days } from '../player/rest.js';
import { on, emit } from '../core/events.js';
import { part } from '../core/save.js';
import { place } from './names.js';

export const NEAR = 48;   // (m: this near, they have seen you)
export const feuds = { list: [], onToast: null };
const KIN = { m: ['brother', 'cousin', 'son', 'father', 'uncle', 'old friend'], f: ['sister', 'cousin', 'daughter', 'mother', 'aunt', 'old friend'] };
const WORDS = [['blood', 'You killed my own blood!'], ['found', 'There you are. I\u2019ve been looking for you.'], ['pay', 'You\u2019ll pay for what you did!'], ['forthem', 'This is for my family!']];
const first = n => String(n || '').split(' ')[0], whereOf = m => !m.where || /road/i.test(m.where) ? 'the road' : place(m.where);
export const daysLeft = f => f.until - days.n;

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
  const f = feuds.list.find(f => f.nid === m.nid && m.grudge); if (f) { end(f); feuds.onToast?.(`${f.name} is dead. Nobody is left to avenge ${f.dead}.`); return; }
  if (feuds.list.length >= 6) return; const k = kinOf(m); if (!k) return;   // (half a dozen after you at once is enough)
  const g = k.info?.g === 'f' ? 'f' : 'm', o = { nid: k.nid, name: k.name, rel: KIN[g][(k.seed + m.seed) % KIN[g].length], dead: m.name ? first(m.name) : 'the shopkeeper', until: days.n + 2 + (k.seed + m.seed) % 2, where: whereOf(k), t: 14 };
  k.grudge = o; feuds.list.push(o); setTimeout(() => feuds.onToast?.(`${o.name}, ${o.dead}\u2019s ${o.rel}, has sworn to make you pay. Keep away from ${o.where} for ${daysLeft(o)} days.`), 3500);
};
function end(f) { const m = byNid(f.nid); if (m?.grudge) m.grudge = null; feuds.list = feuds.list.filter(q => q !== f); }
let T = 0;
export function updateFeuds(dt, player) {
  if ((T -= dt) > 0) return; T = 0.3;
  for (const f of feuds.list) {
    const m = byNid(f.nid); if (!m) { end(f); continue; } if (!m.dead) m.grudge = f; f.t -= 0.3; if (m.dead || f.t > 0 || !m.body || m.fight || m.hid || player.knockedOut) continue;
    const d = Math.hypot(m.pos.x - player.pos.x, m.pos.z - player.pos.z); if (d > NEAR || Math.abs(m.pos.y - player.pos.y) > 14) continue;
    const [key, words] = WORDS[f.met ? 1 + Math.random() * 3 | 0 : 0]; if (avenge(m, player, key)) { f.t = 25; showWords(m, words, 3.5); if (!f.met) feuds.onToast?.(`${f.name} has seen you. Shoot back, or run!`); f.met = true; }
  }
}
on('dawn', ({ n }) => { for (const f of [...feuds.list]) if (n > f.until) { end(f); feuds.onToast?.(`${f.name} has let it go. You can show yourself in ${f.where} again.`); } });
part('feuds', { get: () => feuds.list.map(({ nid, name, rel, dead, until, where, met }) => ({ nid, name, rel, dead, until, where, met: !!met })), set: l => { for (const f of [...feuds.list]) end(f); feuds.list = (Array.isArray(l) ? l : []).filter(f => Number.isInteger(f?.nid) && Number.isFinite(f.until)).slice(0, 6).map(f => ({ ...f, t: 3 })); } });
