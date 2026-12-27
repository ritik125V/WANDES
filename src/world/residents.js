// Who is at home in the town's houses: sometimes nobody, sometimes one, sometimes two. It is settled for each house by the day and
// the time of it (fewer by day, when they are out; most at night). They stand at the stove or the loom, sit, go across the room now
// and then, and look up and greet whoever comes in. Otherwise they are people like any other (people.js).
import { rng } from '../core/math.js';
import { resident, uncast, greetIn } from './people.js';
import { clear } from './homesIn.js';
import { houses, toWorld } from './houses.js';
import { sky } from './sky.js';
import { days, roomDay } from '../player/rest.js';
import { share, mine } from '../core/share.js';

const wrap = a => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI; };
/** how many are in, on that day at that hour: settled by dice, in blocks of three hours */
export function atHome(h, day = roomDay(), tod = sky.tod) {
  if (h.gang) return h.mourn >= day - (roomDay() - days.n) - 1 ? 0 : share.on ? 2 : 3;   // (a gang's house is never left alone)
  const b = tod < 5 ? 7 : Math.floor(tod / 3), n = tod < 5 ? day - 1 : day; if (h.mourn >= day - (roomDay() - days.n) - 1) return 0; const r = rng(h.def.seed * 7 + n * 101 + b * 13), night = tod >= 19 || tod < 6.5; r(); return r() < (night ? 0.82 : 0.45) ? (r() < 0.4 ? 2 : 1) : 0;
}
function place(h, m, s) { const [x, z] = toWorld(h, s.u, s.v); m.spot = s; m.path = null; if (s.clip === 'sit') { m.clip = m.rest = 'sit'; m.pos.set(x, h.floor + s.y + 0.08 - (m.body?.sitHip ?? 0.5), z); } else { m.clip = m.rest = s.clip; m.pos.set(x, h.floor, z); } m.yaw = h.yaw + s.ry; m.fx.x = x; m.fx.z = z; m.fx.yaw = m.yaw; m.stay = 18 + Math.random() * 45; }
/** the place in a gang's house that nobody of theirs takes: the furthest from the door, where they would keep somebody */
export const keptAt = h => h.spots.map(s => [Math.hypot(s.u - h.hub[0], s.v - h.hub[1]) - (s.clip === 'sit' ? 2 : 0), s]).sort((a, b) => b[0] - a[0])[0]?.[1] || null;
function comeHome(h, n) {
  h.kept = h.gang ? keptAt(h) : null;
  h.folk = []; const r = h.rooms[0], room = { x: h.x, z: h.z, cs: h.cos, sn: h.sin, hw: r[1] - 0.35, hd: r[3] - 0.35, y: h.floor }, dice = rng(h.def.seed * 13 + roomDay() * 31 + Math.floor(sky.tod / 3)), free = h.spots.filter(s => s !== h.kept).map(s => [dice(), s]).sort((a, b) => a[0] - b[0]).map(s => s[1]);   // (the same people in the same places for everybody)
  for (let i = 0; i < n && free.length; i++) {
    let k = 0; if (i) { const a = h.folk[0].spot, q = free.findIndex(s => Math.hypot(s.u - a.u, s.v - a.v) > 0.9); if (q < 0) break; k = q; } const s = free.splice(k, 1)[0], [x, z] = toWorld(h, s.u, s.v);
    const m = resident({ gang: h.gang, role: h.gang ? 'town' : h.def.town === 'Nainital' ? (dice() < 0.6 ? 'town' : 'village') : 'village', where: h.def.town, x, z, y: h.floor, yaw: h.yaw + s.ry, room, not: h.folk.map(q => q.id), dice, nid: i > 1 ? 3000 + houses.homes.indexOf(h) : 1000 + houses.homes.indexOf(h) * 2 + i }); m.own = (m, dt, player) => step(h, m, dt, player); m.house = h; h.folk.push(m); place(h, m, s);
  }
}
export function leaveHome(h) { for (const m of h.folk || []) if (!m.dead) uncast(m); h.folk = h.folk?.filter(m => m.dead) || null; if (h.folk && !h.folk.length) h.folk = null; h.asked = null; }
// their own steps, in place of those of the street
function step(h, m, dt, player) {
  m.speed = 0; if (!m.spot) return; const sits = m.spot.clip === 'sit', dx = player.pos.x - m.pos.x, dz = player.pos.z - m.pos.z, l = Math.hypot(dx, dz), turn = (y, k = 5) => { m.yaw += wrap(y - m.yaw) * (1 - Math.exp(-k * dt)); };
  if (m.path) {   // across the room: out to the middle, and in to the other place
    m.clip = 'idle'; const p = m.path[0]; if (!p) { place(h, m, m.next); return; } const ex = p[0] - m.pos.x, ez = p[1] - m.pos.z, d = Math.hypot(ex, ez); m.pos.y = h.floor; if (d < 0.1) { m.path.shift(); return; }
    if (h.within && l < 0.85 && (dx * ex + dz * ez) > 0) { turn(Math.atan2(dx, dz)); return; }   // (you are in the way: they wait)
    turn(Math.atan2(ex, ez), 7); const v = Math.min(0.85, d * 3 + 0.2) * Math.max(0.1, Math.cos(wrap(Math.atan2(ex, ez) - m.yaw))); m.pos.x += ex / d * v * dt; m.pos.z += ez / d * v * dt; m.speed = v; return;
  }
  if (sits) { m.clip = 'sit'; m.pos.y = h.floor + m.spot.y + 0.08 - (m.body?.sitHip ?? 0.5); }
  const heed = m.heed > 0 && h.within; if (m.heed > 0) m.heed -= dt; if (!sits) { m.clip = heed ? 'idle' : m.spot.clip; turn(heed ? Math.atan2(dx, dz) : h.yaw + m.spot.ry); }
  if (heed) return; m.stay -= dt; if (m.stay > 0) return; m.stay = 12;
  const o = h.spots.filter(s => s !== m.spot && s !== h.kept && !h.folk.some(q => q !== m && (Math.hypot((q.next || q.spot).u - s.u, (q.next || q.spot).v - s.v) < 0.9))), s = o[Math.random() * o.length | 0]; if (!s) return;
  const from = m.spot.out || [m.spot.u, m.spot.v], to = s.out || [s.u, s.v], way = clear(h, from, to, 0.2) ? [from, to] : [from, h.hub, to]; m.next = s; m.path = way.map(([u, v]) => toWorld(h, u, v));
}
/** where one of them is and is going, for the others in the room; and the same, heard from them */
export const spotOf = m => m.house.spots.indexOf(m.path ? m.next : m.spot);
export function spotIs(m, i) { const h = m.house, s = h.spots[i]; if (!s || s === (m.path ? m.next : m.spot)) return; m.next = s; m.path = [toWorld(h, s.u, s.v)]; }
/** each frame for a house whose room is made */
export function updateResidents(h, dt, player, open) {
  const key = roomDay() + ':' + Math.floor(sky.tod / 3);
  if (h.asked !== key && !h.within && !open) { h.asked = key; leaveHome(h); h.asked = key; const n = h.folk?.length ? 0 : atHome(h); if (n) comeHome(h, n); }
  if (!h.folk) return;
  for (let i = h.folk.length - 1; i >= 0; i--) { const m = h.folk[i]; if (m.dead) { h.mourn = m.dead.day + 1; if (m.dead.gone) { uncast(m); h.folk.splice(i, 1); continue; } }
    // (behind a shut door nobody is drawn, so they take nobody's place in the street)
    m.g.away = !(open || h.within || (m.fight && !m.dead)); if (m.g.away) m.dist = 1e9; }
  if (h.within && !h.was && !player.gunOut) { const m = h.folk.find(m => !m.dead && !m.fight && !m.scar); if (m && !(h.greeted > 0)) { h.greetIn = 0.7; h.greeted = 60; } for (const q of h.folk) q.heed = 7; }
  h.was = h.within; if (h.greeted > 0) h.greeted -= dt;
  if (h.greetIn > 0 && (h.greetIn -= dt) <= 0) { const m = h.folk.find(m => !m.dead && !m.fight && !m.scar && m.body); if (m && h.within) greetIn(m); else if (h.within) h.greetIn = 0.4; }
}
