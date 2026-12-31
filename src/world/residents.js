// Who is at home in the town's houses: sometimes nobody, sometimes one, sometimes two. It is settled for each house by the day and
// the time of it (fewer by day, when they are out; most at night). They stand at the stove or the loom, sit, go across the room now
// and then, and look up and greet whoever comes in. Otherwise they are people like any other (people.js).
import { rng } from '../core/math.js';
import { resident, uncast, greetIn, goneWith, people } from './people.js';
import { insideOf } from './daily.js';
import { clear } from './homesIn.js';
import { houses, toWorld } from './houses.js';
import { sky } from './sky.js';
import { ruinedAt } from './ruins.js';
import { days, roomDay } from '../player/rest.js';
import { share, mine } from '../core/share.js';

const wrap = a => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI; };
// where the people of a house are all out, there is in some somebody who minds it: always the same one, and never seen in the street
const minded = (h, day, tod) => tod >= 7 && tod < 19 && rng(h.def.seed * 17 + day * 101 + Math.floor(tod / 3) * 13)() < 0.4;
/** how many are in, on that day at that hour: settled by dice, in blocks of three hours */
export function atHome(h, day = roomDay(), tod = sky.tod) {
  if (h.gang) return h.mourn >= day - (roomDay() - days.n) - 1 ? 0 : h.men || (share.on ? 2 : 3);   // (a gang's house is never left alone)
  const b = tod < 5 ? 7 : Math.floor(tod / 3), n = tod < 5 ? day - 1 : day; if (h.mourn >= day - (roomDay() - days.n) - 1) return 0; if (h.owners) { const k = insideOf(h, ...(day === roomDay() && tod === sky.tod ? [] : [n, tod])).length; return k ? Math.min(2, k) : minded(h, n, tod) ? 1 : 0; } const r = rng(h.def.seed * 7 + n * 101 + b * 13), night = tod >= 19 || tod < 6.5; r(); return r() < (night ? 0.82 : 0.45) ? (r() < 0.4 ? 2 : 1) : 0;
}
// from ten to six they lie in their beds, one in each; whoever has none sits up. A gang's house keeps watch
const night = () => sky.tod >= 22 || sky.tod < 5.9, bedFor = (h, m, up) => h.gang || !night() || m.woke === days.n ? null : (h.beds || []).find(b => (up || !b.up) && !h.folk.some(q => q !== m && !q.dead && (q.next === b || q.spot === b)));
const worn = (root, on) => { const w = root?.userData.dress?.mesh; if (w) w.visible = on; };   // (hat, apron, coat tails and skirt are off for the night)
const lying = root => { worn(root, false); const up = 1.74 - (root.userData.dress?.M.tall || 1.74), a = root.rotation.y; root.position.x -= Math.sin(a) * up; root.position.z -= Math.cos(a) * up;   // (the head on the pillow, however tall they are)
  root.rotation.set(-Math.PI / 2, root.rotation.y, 0, 'YXZ'); };
function rise(h, m) { if (m.asleep) worn(m.body?.root, true); m.hold = null; m.asleep = false; if (m.spot?.cover) m.spot.cover.visible = false; }
function place(h, m, s) { const [x, z] = toWorld(h, s.u, s.v); if (m.asleep) rise(h, m); m.spot = s; m.next = s; m.path = null; if (s.clip === 'lie') { m.clip = m.rest = 'idle'; m.pos.set(x, h.floor + s.y, z); m.hold = lying; m.asleep = true; s.cover.visible = true; } else if (s.clip === 'sit') { m.clip = m.rest = 'sit'; m.pos.set(x, h.floor + s.y + 0.08 - (m.body?.sitHip ?? 0.5), z); } else { m.clip = m.rest = s.clip; m.pos.set(x, h.floor, z); } m.yaw = h.yaw + s.ry; m.fx.x = x; m.fx.z = z; m.fx.yaw = m.yaw; m.stay = 18 + Math.random() * 45; }
/** the place in a gang's house that nobody of theirs takes: the furthest from the door, where they would keep somebody */
export const keptAt = h => h.cell || h.spots.map(s => [Math.hypot(s.u - h.hub[0], s.v - h.hub[1]) - (s.clip === 'sit' ? 2 : 0), s]).sort((a, b) => b[0] - a[0])[0]?.[1] || null;
function comeHome(h, n, who = null) {
  h.kept = h.gang ? keptAt(h) : null;
  h.folk = []; const r = h.rooms[0], room = { x: h.x, z: h.z, cs: h.cos, sn: h.sin, hw: r[1] - 0.35, hd: r[3] - 0.35, y: h.floor }, dice = rng(h.owners && !who ? h.def.seed * 13 + 5 : h.def.seed * 13 + roomDay() * 31 + Math.floor(sky.tod / 3)), free = h.spots.filter(s => s !== h.kept).map(s => [dice(), s]).sort((a, b) => a[0] - b[0]).map(s => s[1]);   // (the same people in the same places for everybody)
  for (let i = 0; i < n && free.length; i++) {
    let k = 0; if (i) { const a = h.folk[0].spot, q = free.findIndex(s => Math.hypot(s.u - a.u, s.v - a.v) > 0.9); if (q < 0) break; k = q; } const s = free.splice(k, 1)[0], [x, z] = toWorld(h, s.u, s.v);
    const m = who ? asThey(h, who[i], i, x, z, s, room, dice) : resident({ gang: h.gang, role: h.gang ? 'town' : h.def.town === 'Nainital' ? (dice() < 0.6 ? 'town' : 'village') : 'village', where: h.def.town, x, z, y: h.floor, yaw: h.yaw + s.ry, room, not: h.folk.map(q => q.id), dice, nid: i > 1 ? 3000 + houses.homes.indexOf(h) + (i - 2) * 200 : 1000 + houses.homes.indexOf(h) * 2 + i }); m.own = (m, dt, player) => step(h, m, dt, player); m.house = h; h.folk.push(m); place(h, m, bedFor(h, m, true) || s);
  }
}
// one of the house's own people (daily.js), in the room: the same face, name and memory of you as in the street
function asThey(h, o, i, x, z, s, room, dice) {
  const m = resident({ role: o.role, where: h.def.town, x, z, y: h.floor, yaw: h.yaw + s.ry, room, dice, nid: 1000 + houses.homes.indexOf(h) * 2 + i });
  for (const k of ['id', 'info', 'name', 'seed', 'gait', 'fierce', 'scar', 'hurt', 'greetT']) m[k] = o[k]; m.owner = o; return m;
}
const known = m => { const o = m.owner; if (o && !o.dead) { o.scar = m.scar; o.hurt = m.hurt; o.greetT = m.greetT; } };
const inDoor = h => toWorld(h, h.def.dx, h.def.D / 2 - 0.55);
/** they mean to go out: has anybody still to cross the room to the door? (only while it is looked at) */
export function holdIn(h, g) { const L = (h.folk || []).filter(m => m.owner && !m.dead && g.members.includes(m.owner)); if (!L.length) return false; if (!h.within && h.doors[0].open < 0.015) { for (const m of L) out(h, m); return false; } for (const m of L) m.goOut = true; return true; }
function out(h, m) { rise(h, m); known(m); uncast(m); h.folk.splice(h.folk.indexOf(m), 1); }
export function leaveHome(h) { for (const m of h.folk || []) if (!m.dead) { rise(h, m); known(m); uncast(m); } h.folk = h.folk?.filter(m => m.dead) || null; if (h.folk && !h.folk.length) h.folk = null; h.asked = null; }
const talkedTo = m => people.talking === m;
// their own steps, in place of those of the street
function step(h, m, dt, player) {
  m.speed = 0; if (!m.spot) return;
  // asleep: till morning, or till a gun, a hand on the shoulder (E) or a shot in the house
  if (m.asleep) { if (m.dead || m.fight || talkedTo(m) || !night()) { if (!night()) m.woke = null; else m.woke = days.n; const o = m.spot.out; rise(h, m); if (m.dead) return; const s = h.spots.find(s => s !== h.kept && !h.folk.some(q => q !== m && (q.next || q.spot) === s)); if (s && (m.spot.up || !h.within)) { place(h, m, s); return; } const [x, z] = toWorld(h, ...o); m.pos.set(x, h.floor, z); if (s) { m.next = s; m.path = [toWorld(h, ...h.hub), ...(s.out ? [toWorld(h, ...s.out)] : []), toWorld(h, s.u, s.v)]; } return; } m.pos.y = h.floor + m.spot.y; return; }
  const sits = m.spot.clip === 'sit', dx = player.pos.x - m.pos.x, dz = player.pos.z - m.pos.z, l = Math.hypot(dx, dz), turn = (y, k = 5) => { m.yaw += wrap(y - m.yaw) * (1 - Math.exp(-k * dt)); };
  if (m.path) {   // across the room: out to the middle, and in to the other place
    m.clip = 'idle'; const p = m.path[0]; if (!p && m.goOut) { m.path = null; m.left = true; return; } if (!p) { place(h, m, m.next); return; } const ex = p[0] - m.pos.x, ez = p[1] - m.pos.z, d = Math.hypot(ex, ez); m.pos.y = h.floor; if (d < 0.1) { m.path.shift(); return; }
    if (h.within && l < 0.85 && (dx * ex + dz * ez) > 0) { turn(Math.atan2(dx, dz)); return; }   // (you are in the way: they wait)
    if (h.folk.some(q => q !== m && !q.dead && q.path && Math.hypot(q.pos.x - m.pos.x, q.pos.z - m.pos.z) < 0.72 && (([a, b]) => a < b || a === b && q.nid < m.nid)([Math.hypot(p[0] - q.pos.x, p[1] - q.pos.z), d]))) { turn(Math.atan2(ex, ez)); return; }   // (two on the one way: whoever is nearer goes first)
    turn(Math.atan2(ex, ez), 7); const v = Math.min(0.85, d * 3 + 0.2) * Math.max(0.1, Math.cos(wrap(Math.atan2(ex, ez) - m.yaw))); m.pos.x += ex / d * v * dt; m.pos.z += ez / d * v * dt; m.speed = v; return;
  }
  if (m.goOut && !m.fight) { m.path = [toWorld(h, ...h.hub), inDoor(h)]; return; }
  if (sits) { m.clip = 'sit'; m.pos.y = h.floor + m.spot.y + 0.08 - (m.body?.sitHip ?? 0.5); }
  const heed = m.heed > 0 && h.within; if (m.heed > 0) m.heed -= dt; if (!sits) { m.clip = heed ? 'idle' : m.spot.clip; turn(heed ? Math.atan2(dx, dz) : h.yaw + m.spot.ry); }
  if (heed) return; m.stay -= dt; if (m.stay > 0) return; m.stay = 12;
  const bed = bedFor(h, m, !h.within); if (bed) { if (!h.within) { place(h, m, bed); return; } m.next = bed; m.path = [toWorld(h, ...h.hub), toWorld(h, ...bed.out)]; return; }
  const o = h.spots.filter(s => s !== m.spot && s !== h.kept && !h.folk.some(q => q !== m && (Math.hypot((q.next || q.spot).u - s.u, (q.next || q.spot).v - s.v) < 0.9))), s = o[Math.random() * o.length | 0]; if (!s) return;
  const from = m.spot.out || [m.spot.u, m.spot.v], to = s.out || [s.u, s.v], way = clear(h, from, to, 0.2) ? [from, to] : [from, h.hub, to]; m.next = s; m.path = way.map(([u, v]) => toWorld(h, u, v));
}
/** where one of them is and is going, for the others in the room; and the same, heard from them */
export const spotOf = m => m.house.spots.indexOf(m.path ? m.next : m.spot);
export function spotIs(m, i) { const h = m.house, s = h.spots[i]; if (!s || s === (m.path ? m.next : m.spot)) return; m.next = s; m.path = [toWorld(h, s.u, s.v)]; }
/** each frame for a house whose room is made */
export function updateResidents(h, dt, player, open) {
  const own = h.owners && !(h.mourn >= days.n) ? insideOf(h).slice(0, 2) : null, minds = own && !own.length && minded(h, roomDay(), sky.tod), key = own ? 'o' + (minds ? 'm' : own.map(m => m.nid)) : roomDay() + ':' + Math.floor(sky.tod / 3);
  if (h.folk) for (const m of [...h.folk]) if (m.left) out(h, m);
  if (ruinedAt(h.x, h.z)?.great) { if (!h.within && h.folk?.length) leaveHome(h); return; }   // (it has fallen in: nobody lives there till it is built up again)
  if (own) {
    if (h.asked !== key && !h.within && !open) { leaveHome(h); h.asked = key; if (own.length && !h.folk?.length) comeHome(h, own.length, own); else if (minds && !h.folk?.length) comeHome(h, 1); }
    else if (h.within && h.asked !== key) {   // (somebody comes home while you are in the room: in at the door)
      h.asked = key; for (const o of own) { const L = h.folk ||= [], i = [0, 1].find(i => !L.some(m => m.nid === 1000 + houses.homes.indexOf(h) * 2 + i)); if (i === undefined || L.some(m => m.owner === o)) continue; const s = h.spots.find(s => !L.some(q => Math.hypot((q.next || q.spot).u - s.u, (q.next || q.spot).v - s.v) < 0.9)); if (!s) continue;
        const r = h.rooms[0], [x, z] = inDoor(h), m = asThey(h, o, i, x, z, s, { x: h.x, z: h.z, cs: h.cos, sn: h.sin, hw: r[1] - 0.35, hd: r[3] - 0.35, y: h.floor }, Math.random); m.own = (m, dt, player) => step(h, m, dt, player); m.house = h; m.spot = m.next = s; m.stay = 20; m.path = [toWorld(h, ...h.hub), ...(s.out ? [toWorld(h, ...s.out)] : []), toWorld(h, s.u, s.v)]; L.push(m); }
    }
  } else if (h.asked !== key && !h.within && !open) { h.asked = key; leaveHome(h); h.asked = key; const n = h.folk?.length ? 0 : atHome(h); if (n) comeHome(h, n); }
  if (!h.folk) return;
  for (let i = h.folk.length - 1; i >= 0; i--) { const m = h.folk[i]; if (!m.dead) known(m); if (m.dead) { h.mourn = m.dead.day + 1; goneWith(m.owner, m.dead.day); if (m.dead.gone) { uncast(m); h.folk.splice(i, 1); continue; } }
    // (behind a shut door nobody is drawn, so they take nobody's place in the street)
    m.g.away = !(open || h.within || (m.fight && !m.dead)); if (m.g.away) m.dist = 1e9; }
  if (h.within && !h.was && !player.gunOut) { const m = h.folk.find(m => !m.dead && !m.asleep && !m.fight && !m.scar); if (m && !(h.greeted > 0)) { h.greetIn = 0.7; h.greeted = 60; } for (const q of h.folk) q.heed = 7; }
  h.was = h.within; if (h.greeted > 0) h.greeted -= dt;
  if (h.greetIn > 0 && (h.greetIn -= dt) <= 0) { const m = h.folk.find(m => !m.dead && !m.asleep && !m.fight && !m.scar && m.body); if (m && h.within) greetIn(m); else if (h.within) h.greetIn = 0.4; }
}
