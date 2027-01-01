// What somebody is made of and what they do when it goes wrong: how many rounds they stand, who carries a gun, the one or two in a
// hundred who are truly dangerous; and where to run to: indoors, behind something that stops a bullet, or simply away.
// Who is what comes from their own number, never from dice: it is the same for good, and the same in every game of a room.
import { hAt } from './data.js';
import { town, townSolid, townVaultScan, townBlocked } from './town.js';
import { houses, toWorld } from './houses.js';
import { trace } from './ballistics.js';

const grown = m => !!m && !m.lent && m.role !== 'child' && !m.cast && !m.profile;
/** one or two in a hundred: they carry a revolver, shoot straight, do not put their hands up and do not run */
export const fierce = m => grown(m) && (m.fierce ?? hash(m) < 3);
const hash = m => (m.seed * 7919 + 13) % 200;
/** once everybody is there: the first of them by their numbers are the dangerous ones, so that there is always one, and never a gang */
export function pickFierce(list) { const L = list.filter(m => grown(m) && !m.guard).sort((a, b) => (a.role === 'hiker') - (b.role === 'hiker') || !!a.g.extra - !!b.g.extra || hash(a) - hash(b) || a.nid - b.nid), n = Math.max(1, Math.round(L.length * 0.018)); L.forEach((m, i) => { m.fierce = i < n; }); }
/** who has a revolver on them: about one in seven (the dangerous ones among them, and all of a gang) */
export const packs = m => grown(m) && (fierce(m) || !!m.armed || !!m.gang || hash(m) < 25);   // (of 200)
/** each town has its gang: up to five of the men you pass in the street, and some more at the house they keep (gangs.js). Only men, and you can
 * tell them by their looks: ROUGH in people.js */
export const GANG_OF = { Nainital: 'Harlow', Meghtal: 'Ravensby', Sankri: 'Crossley', Wrenfield: 'Garrick', Blackthorn: 'Mallory', Cedarfell: 'Thorne' };
/** the houses they keep: the furthest out of each town, two of them where there are many (known before anybody is given a house: daily.js) */
export function gangHomes(homes, town) {
  const L = homes.filter(h => h.def.town === town); if (!L.length) return []; const cx = L.reduce((s, h) => s + h.x, 0) / L.length, cz = L.reduce((s, h) => s + h.z, 0) / L.length;
  return L.map(h => [Math.hypot(h.x - cx, h.z - cz) + h.def.W * h.def.D * 0.5, h]).sort((a, b) => b[0] - a[0]).map(a => a[1]).slice(0, L.length >= 8 ? 2 : 1);
}
export function pickGangs(list) {
  for (const w in GANG_OF) { const L = list.filter(m => grown(m) && !m.army && m.info?.g === 'm' && m.where === w && !m.fierce && m.nid != null).sort((a, b) => (!!a.job || a.role === 'porter') - (!!b.job || b.role === 'porter') || !!a.g.extra - !!b.g.extra || (a.seed * 3571 + 101) % 997 - (b.seed * 3571 + 101) % 997 || a.nid - b.nid); if (L.length >= 3) L.slice(0, 5).forEach(m => { m.gang = GANG_OF[w]; }); }
}
/** the well-off, about one in seven of the townspeople: you can tell by the suit or the frock (FINE in people.js) */
export const rich = m => grown(m) && !m.job && !m.gang && !m.army && m.role === 'town' && !fierce(m) && (m.seed * 5081 + 7) % 100 < 26;
/** what somebody has in their pockets */
export const pocket = m => m.role === 'child' || m.cast || m.profile ? 0 : 5 * (rich(m) ? 90 + (m.seed * 31) % 111 : m.lent ? 24 + (m.seed || 0) % 20 : 2 + (m.seed || 0) % 10);
/** how good they are, in four steps. 0: bare hands. 1: the one in seven with a revolver in the pocket, who has hardly ever fired it. 2: the gangs, and the few truly
 * dangerous ones: they know how. 3: the guards of a bank: every other shot of theirs is meant to be the last. 4: the soldiers of the fort, who do not miss */
export const rank = m => m.bank ? 3 : m.army ? 4 : m.gang || fierce(m) ? 2 : packs(m) ? 1 : 0;
// hit: how often, close by; off: less for each metre past eight; least; wait: s from shot to shot, from and to; hurt: of one ball (a wanderer stands 220); run, drive: what is left of their aim if you run, or drive
const AIM = [null,
  { hit: 0.36, off: 0.016, least: 0.05, wait: [1.1, 2.2], hurt: [12, 20], run: 0.5, drive: 0.4 },
  { hit: 0.7, off: 0.009, least: 0.22, wait: [1, 1.9], hurt: [20, 30], run: 0.65, drive: 0.5 },
  { hit: 0.86, off: 0.007, least: 0.4, wait: [0.8, 1.3], hurt: [28, 38], run: 0.75, drive: 0.55 },
  { hit: 0.95, off: 0.004, least: 0.6, wait: [0.5, 0.85], hurt: [32, 46], run: 0.82, drive: 0.55 }];
export const aimOf = m => AIM[Math.max(1, rank(m))];
/** the chance that this shot of theirs strikes you, d metres off; low: how far you crouch */
export function strikes(m, d, { run = false, drive = false, low = 0 } = {}) { const A = aimOf(m); return Math.max(A.least, A.hit - Math.max(0, d - 8) * A.off) * (run ? A.run : 1) * (drive ? A.drive : 1) * (lame(m) ? 0.75 : 1) * (1 - 0.25 * low); }
/** the gun they carry */
export const gunOf = m => m.army && !m.bank ? m.post ? 'rifle' : 'smg' : 'revolver';
/** what they stand: two or three rounds of the revolver (38 each), one of the rifle or of the shotgun close by */
export const toughness = m => m.army ? 110 : fierce(m) ? 150 : m.gang ? 100 + (m.seed * 37) % 14 : m.role === 'porter' ? 112 : 64 + (m.seed * 37) % 36;
/** hit, and still on their feet: they go lame until the morning after next */
export const lame = m => !!m.hurt || !!m.net?.fight && m.net.fight.hp < toughness(m) * 0.7;

/* ---------- where to run to ---------- */
/** the door of a house near by that can be reached without running at whoever is feared: { h, d, x, z } or null */
export function doorNear(m, from, far = 46, any = false, not = null) {
  let best = null, bd = far; const fx = from.x - m.pos.x, fz = from.z - m.pos.z, fl = Math.hypot(fx, fz) || 1;
  for (const h of houses.homes) {
    if (Math.abs(h.x - m.pos.x) > far + 8 || Math.abs(h.z - m.pos.z) > far + 8) continue; const d = h.doors[0]; if (!d || h.within || h.mourn || h.gang || not?.has(h)) continue;
    const u = d.u + d.ex * d.w / 2, v = d.v + d.ez * d.w / 2, [x, z] = toWorld(h, u, v + Math.sign(v || 1) * 0.9), dx = x - m.pos.x, dz = z - m.pos.z, l = Math.hypot(dx, dz);
    if (l > bd || Math.abs(h.floor - m.pos.y) > (any ? 14 : 5) || !any && h.floor - m.pos.y < -1.8 || !any && Math.hypot(x - from.x, z - from.z) < l * 0.8 || (!any && l > 3 && (dx * fx + dz * fz) / (l * fl) > 0.55)) continue; bd = l; best = { h, d, x, z };
  }
  return best;
}
const _o = { x: 0, y: 0, z: 0 }, _d = { x: 0, y: 0, z: 0 };
/** place k (0..31) of those round about: is it behind something, seen from `from`? { x, z } or null. A few are asked each frame, not all at once */
export function coverAt(m, from, k) {
  const a = Math.atan2(m.pos.x - from.x, m.pos.z - from.z) + ((k % 8) - 3.5) * 0.4, r = 3.5 + (k >> 3) * 4 + (m.seed + k * 7) % 4, x = m.pos.x + Math.sin(a) * r, z = m.pos.z + Math.cos(a) * r;
  if (townSolid(x, z)) return null; const y = hAt(x, z); if (Math.abs(y - m.pos.y) > 4) return null; const fy = (from.y ?? hAt(from.x, from.z)) + 1.5, dx = x - from.x, dy = y + 0.75 - fy, dz = z - from.z, l = Math.hypot(dx, dy, dz); if (l < 7 || l > 60) return null;
  _o.x = from.x; _o.y = fy; _o.z = from.z; _d.x = dx / l; _d.y = dy / l; _d.z = dz / l; const w = trace(_o, _d, 0.6, l - 0.4); return w && l - w.t < 3 ? { x, z } : null;   // (right behind it, not a street away from it)
}
/** a low wall, rail or fence just ahead of somebody running along (dx, dz), with ground to land on beyond: { x, z, top } or null */
export function leapOver(m, dx, dz) {
  const v = townVaultScan(m.pos.x, m.pos.z, m.pos.y, dx, dz, 2.6, 1.15); if (!v || v.top - m.pos.y < 0.3 || v.top - m.pos.y > 1.15 || v.exit - v.enter > 0.75) return null;
  const s = v.exit + 0.75, x = m.pos.x + dx * s, z = m.pos.z + dz * s, y = hAt(x, z); return Math.abs(y - m.pos.y) > 1.3 || townBlocked(x, z, y) ? null : { x, z, y, top: v.top, s };
}
export const anyHomes = () => town.homes.length > 0;
