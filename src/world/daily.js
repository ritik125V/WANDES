// The day of the towns as it is lived: every household (agenda.js says what they mean to do, households.js where they live) goes out
// at its own door, along the road (ways.js) to work, to a shop, for tea, to the square, and home again. Whoever is indoors is one of
// those residents.js shows in the room, and nobody else. People are moved here only between places; standing at one is people.js's.
import { rng, clamp } from '../core/math.js';
import { hAt } from './data.js';
import { land } from './landscape.js';
import { town, townSolid, townFloor, townBlocked } from './town.js';
import { houses, toWorld, doorIs } from './houses.js';
import { shops } from './shops.js';
import { sky } from './sky.js';
import { weather } from './weather.js';
import { roomDay } from '../player/rest.js';
import { share, mine } from '../core/share.js';
import { goRound } from '../core/steer.js';
import { nowOf, lot } from './agenda.js';
import { houseThem } from './households.js';
import { gangHomes } from './wits.js';
import { wayTo, onRoad, findWay } from './ways.js';
import { shutNow } from './shutters.js';
import { sellsToAll, shopWays, boughtAt } from './errands.js';
import { yardWork } from './jobs.js';

const TOWNS = { Nainital: 0, Sankri: 1, Meghtal: 2 }, SQUARE = { Nainital: 'chowk', Sankri: 'trailhead', Meghtal: 'flats' };   // (which road is theirs; the small towns' roads say so themselves)
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), hyp = Math.hypot;
let K = null, places = {}; export const daily = { on: false, groups: [], trips: 0, hops: 0 };

/* ---------- once: who lives where, and where there is to go ---------- */
/** kit: { people, unseen(x, z, player), release(m), placeFixed(m, dt, player), playStep(m, dt), talking() } */
export function buildDays(kit) {
  K = kit; daily.groups = []; places = {}; const hl = land.hills; if (!hl || !houses.homes.length) return; hl.roads.forEach((r, i) => { if (r.town) TOWNS[r.town] = i; });
  const theirs = new Set(Object.keys(TOWNS).flatMap(t => gangHomes(houses.homes, t)));   // (a gang's house is nobody else's home)
  const L = K.people.groups.filter(g => g.where in TOWNS && /^(fixed|road)$/.test(g.kind) && g.members.length && g.nid != null && !g.guard && !g.members.some(m => m.cast || m.profile || m.lent || m.home));
  const at = houseThem(L.map(g => ({ nid: g.nid, town: g.where, n: g.members.length, child: g.members[0].role === 'child', extra: g.extra || 0 })), houses.homes.map(h => ({ town: theirs.has(h) ? '' : h.def.town, seed: h.def.seed })));
  for (const h of houses.homes) h.owners = null;
  for (const t in TOWNS) {
    const H = houses.homes.filter(h => h.def.town === t && !theirs.has(h)); if (!H.length) continue; const near = (x, z) => H.some(h => hyp(h.x - x, h.z - z) < 60), school = H.find(h => h.def.type === 'villa') || H[0];
    places[t] = { road: hl.roads[TOWNS[t]].pts, homes: H, shops: shops.list.filter(s => !s.tapri && s.spot && near(s.x, s.z)), tea: town.stalls.filter(s => near(s.x, s.z)), square: hl.pads.find(p => SQUARE[t] ? p.kind === SQUARE[t] : p.town === t), school };
  }
  for (const g of L) {
    const i = at.get(g.nid); if (i == null) continue; const h = houses.homes[i], m0 = g.members[0], child = m0.role === 'child';
    g.day = { h, town: g.where, child, u: (g.nid * 0.6180339) % 1, keeps: !child && !m0.fx && lot((g.nid * 0.6180339) % 1, 0, 77) < 0.5, at: '', key: '', in: false, path: null, t: 0, n: 0, tod: null };
    g.day.post = m0.fx ? g.members.map(m => ({ ...m.fx, rest: m.rest, seat: m.seat || null })) : null; g.rounds = !m0.fx; g.route = null; g.stops = []; g.posts = null; g.state = 'walk';
    for (const m of g.members) { m.fx ||= { x: h.x, z: h.z, yaw: 0 }; m.fx = { ...m.fx }; m.house0 = h; if (m.work) m.work.post = { ...g.day.post[0] }; }
    (h.owners ||= []).push(g); daily.groups.push(g);
  }
  const t0 = performance.now(); for (const h of houses.homes) if (places[h.def.town]) laneOf(h); daily.lanesMs = Math.round(performance.now() - t0);   // (now, while it loads: many at once in play were felt)
  daily.on = true;
}
/** what they mean to be doing at that hour */
export const meant = (g, day = roomDay(), tod = sky.tod, rain = weather.l?.rain || 0) => nowOf(g.day, day, tod, rain);
const about = g => share.on || !(g.extra > K.people.more);
/** who of a house is in, and up: now, or (day, tod given) by what they mean to do */
export function insideOf(h, day, tod) {
  const L = []; for (const g of h.owners || []) { if (!about(g)) continue; const q = meant(g, day, tod, day == null ? undefined : 0); if (day == null ? !g.day.in || !g.away : q.place !== 'home') continue; if (q.awake || day == null && (g.day.at !== 'home' || performance.now() - g.day.came < 6e4)) for (const m of g.members) if (!m.dead && !m.hid) L.push(m); } return L;
}

/* ---------- places ---------- */
// from the road to the door: up the stair of a raised plot and over its flags (as houses-check.mjs walks it); the last one is inside
function doorWay(h) {
  if (h.way) return h.way; const d = h.def, p = land.hills.plots.find(p => p.x === h.x && p.z === h.z), up = p ? p.y - p.road : 0, L = [];
  if (up > 0.3) { const W = 2 * p.hw - 0.5, k = Math.ceil(up / 0.2), st = Math.min(0.3, (W - 1) / k), sx = W / 2 - 0.2; L.push([sx - k * st - 0.25, p.hd + 0.975], [sx - 0.15, p.hd + 0.975], [sx - 0.2, p.hd + 0.35], [d.dx, p.hd + 0.35]); } else L.push([d.dx, d.D / 2 + 1.5]);
  L.push([d.dx, d.D / 2 + 0.45], [d.dx, d.D / 2 - 0.55]); return h.way = L.map(([u, v]) => toWorld(h, u, v));
}
// from the foot of that stair out to the road, through the gaps between the houses in front: looked for once
function laneOf(h) {
  if (h.lane) return h.lane; const road = places[h.def.town].road, s = doorWay(h)[0], q = onRoad(road, s[0], s[1]); if (q.d < 4) return h.lane = [];
  const lo = Math.max(0, Math.floor(q.i) - 40), part = road.slice(lo, Math.ceil(q.i) + 41), y0 = hAt(s[0], s[1]);
  const step = (ax, az, bx, bz) => { if (hyp(bx - s[0], bz - s[1]) > 1.2 && townBlocked(bx, bz, hAt(bx, bz), 0.36)) return Infinity; const l = hyp(bx - ax, bz - az) || 1, up = Math.abs(hAt(bx, bz) - hAt(ax, az)) / l; return up > 1.6 ? 6 * l : up > 0.7 ? (up - 0.7) * 2 * l : 0; };
  const W = findWay(s, (x, z) => onRoad(part, x, z).d < 2.8, step, { reach: Math.min(70, q.d + 26) }); if (!W) daily.noLane = (daily.noLane || 0) + 1; return h.lane = W ? W.slice(1) : [];
}
// two side by side: turned about the place till neither stands with their back in a wall
function pairFits(x, z, a0) { for (let i = 0; i < 12; i++) { const b = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.5, ok = e => !townSolid(x + Math.cos(b) * e, z - Math.sin(b) * e); if (ok(0.55) && ok(-0.55)) return b; } return null; }
const taken = (g, x, z) => daily.groups.some(o => o !== g && !o.day.in && o.day.spot && hyp(o.day.spot.x - x, o.day.spot.z - z) < 1.7);
function round(g, cx, cz, r0, r1, dice) { for (let i = 0; i < 40; i++) { const a = dice() * 6.283, r = r0 + dice() * (r1 - r0), x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r; if (!townSolid(x, z) && !taken(g, x, z) && Math.abs(hAt(x, z) - hAt(cx, cz)) < 1.6) if (g.members.length < 2 || pairFits(x, z, Math.atan2(cx - x, cz - z)) != null) return { x, z, look: { x: cx, z: cz } }; } return null; }
function byShop(g, s, dice) { const fx = s.spot.x - s.x, fz = s.spot.z - s.z, l = hyp(fx, fz) || 1; for (let i = 0; i < 8; i++) { const side = (i % 2 ? 1 : -1) * (1.5 + (i >> 1) * 0.8 + dice() * 0.3), x = s.spot.x + fz / l * side, z = s.spot.z - fx / l * side; if (!townSolid(x, z) && !taken(g, x, z) && (g.members.length < 2 || pairFits(x, z, Math.atan2(s.x - x, s.z - z)) != null)) return { x, z, y: s.spot.y, look: { x: s.x, z: s.z } }; } return null; }
/* in a shop: who stands at which of its places */
const inShop = s => daily.groups.flatMap(g => g.day.to?.shop === s && !g.away ? g.members.filter(m => !m.dead) : []);
const roomIn = (s, n) => sellsToAll(s) && !s.keeper?.lent && !s.keeper?.away && !shutNow(shops.list.indexOf(s)) && inShop(s).length + n <= shopWays(s).slots.length;
const freeSlot = (s, m) => { const L = inShop(s); return shopWays(s).slots.findIndex((_, i) => !L.some(o => o !== m && o.slot === i)); };
function toSlot(m, s, i) { const q = shopWays(s).slots[i] || shopWays(s).way[2]; m.slot = i; m.fx.x = q.x; m.fx.z = q.z; m.fx.y = shopWays(s).box.y; m.fx.yaw = q.yaw; m.rest = m.clip = i === 0 ? 'talk' : i === 1 ? 'idle' : 'look'; m.stuck = 0; m.slotT = 0; }
// the counter is free: the next steps up; and whoever has been served and is being waited for goes to look along the shelves
function turns(g, s, dt) { for (const m of g.members) { if (m.dead || m.fight || m.slot == null) continue; m.slotT += dt; const L = inShop(s), at = i => L.find(o => o.slot === i); if (m.slot === 1 && !at(0)) toSlot(m, s, 0); else if (m.slot === 2 && !m.g.bought && !at(0) && !at(1) && m.slotT > 4) toSlot(m, s, 0); else if (m.slot === 0 && m.slotT > 14) { if (!g.bought) { g.bought = true; if (s.root.visible) shops.serves?.(s); } if (at(1) && !at(2) && m.slotT > 18) toSlot(m, s, 2); } } }
// before their own door, clear of the road, with room for what they work at: looked for once
function yardOf(g) {
  const D = g.day; if (D.yard !== undefined) return D.yard; const h = D.h, road = places[D.town].road, w = doorWay(h)[0], dice = rng(77 + g.nid * 31); dice(); D.yard = null;
  for (let i = 0; i < 260 && !D.yard; i++) { const a = dice() * 6.283, r = 1.5 + i / 20, x = w[0] + Math.sin(a) * r, z = w[1] + Math.cos(a) * r, yaw = h.yaw + Math.round(dice() * 4) * Math.PI / 2, y = hAt(x, z), at = (u, v) => [x + u * Math.cos(yaw) + v * Math.sin(yaw), z - u * Math.sin(yaw) + v * Math.cos(yaw)]; if ([[0, 0], [-1.6, 0.6], [1.6, 0.6], [0, 1.7], [-1.2, 1.7], [1.2, 1.7]].every(([u, v]) => { const [p, q] = at(u, v); return !townSolid(p, q) && Math.abs(hAt(p, q) - y) < 0.3 && onRoad(road, p, q).d > 3.2 && laneOf(h).concat(doorWay(h)).every(l => hyp(l[0] - p, l[1] - q) > 1); }) && !daily.groups.some(o => o !== g && o.day.yard && hyp(o.day.yard.x - x, o.day.yard.z - z) < 4)) D.yard = { x, z, yaw, job: lot(D.u, 0, 60) < 0.55 ? 'hang' : 'dig' }; }
  return D.yard;
}
const near = (L, h, n) => [...L].sort((a, b) => hyp(a.x - h.x, a.z - h.z) - hyp(b.x - h.x, b.z - h.z)).slice(0, n);
function whereFor(g, place, day, i) {
  const D = g.day, P = places[D.town], dice = rng(1 + g.nid * 733 + day * 91 + i * 17 + D.n * 7), one = L => L[dice() * L.length | 0]; dice();
  if (place === 'home') return { h: D.h }; if (place === 'school') return { h: P.school };
  if (place === 'yard') { const q = !D.post && yardOf(g); return q ? { ...q } : { h: D.h }; }
  if (place === 'work' && !D.post && !D.child && lot(D.u, day, 73) < 0.45) { const q = yardOf(g); if (q && dice() < 0.6) return { ...q }; }
  if (place === 'work' && D.post) return { post: true, x: D.post[0].x, z: D.post[0].z };
  const sq = () => { const p = P.square; return p && round(g, p.x, p.z, 2, Math.min(p.hw || 8, p.hd || 8) * 0.8, dice); };
  let s = null; if (place === 'shop' && P.shops.length) { const L = near(P.shops, D.h, 5), k = L.indexOf(one(L)), q = L.map((_, i) => L[(k + i) % L.length]).find(s => roomIn(s, g.members.length)); s = q ? { shop: q, x: shopWays(q).way[2].x, z: shopWays(q).way[2].z } : byShop(g, L[k], dice); }
  else if (place === 'tea') { const t = near(P.tea, D.h, 1)[0], c = near(P.shops.filter(s => /^(cafe|momos|dhaba)$/.test(s.kind)), D.h, 2); const seat = t && g.members.length === 1 && town.seats.find(q => !q.home && hyp(q.x - t.x, q.z - t.z) < 8 && Math.abs(q.y - t.y) < 1.5 && !K.people.list.some(m => m.g !== g && m.seat === q) && !daily.groups.some(o => o !== g && o.day.to?.seat === q)); s = seat && { x: seat.x, z: seat.z, seat, yaw: seat.yaw } || t && round(g, t.x, t.z, 1.8, 4.5, dice) || c.length && byShop(g, one(c), dice) || null; }
  else if (place === 'work' || place === 'walk') { const near0 = K.people.list.length && g.members[0].pos, c = near(P.homes, near0, 14).slice(3), h = c.length ? one(c) : D.h, w = doorWay(h)[0]; s = P.shops.length && dice() < 0.45 ? byShop(g, one(near(P.shops, near0, 6)), dice) : round(g, w[0], w[1], 0.4, 2.2, dice); }
  return s || sq() || { h: D.h };
}
const restOf = (place, m, dice) => place === 'shop' ? (dice < 0.6 ? 'look' : 'idle') : m.g.members.length > 1 ? (m.k ? 'talk2' : 'talk') : dice < 0.4 ? 'look' : dice < 0.7 ? 'idle2' : 'idle';
// there: people.js has them stand (or sit, or work) at it
function settle(g, now) {
  const D = g.day, W = D.to, n = g.members.length; D.path = null; D.at = D.place; for (const m of g.members) { m.cup = !W.h && D.place === 'tea' && !D.child; m.room = null; m.slot = null; if (W.h || now) m.bag = null; } if (W.h || now) g.bought = false; D.spot = W.h ? null : W; D.stay = W.job ? 80 : 9 + ((D.n * 37 + g.nid * 11) % 23);
  g.play = false; if (W.h) { D.in = true; g.away = true; D.came = now ? -1e9 : performance.now(); for (const m of g.members) { m.inside = true; m.speed = 0; m.dist = 1e9; if (m.body) K.release(m); } return; }
  if (W.shop) { D.in = false; D.spot = null; const w = shopWays(W.shop); for (const m of g.members) { m.inside = false; m.room = w.box; m.seat = null; toSlot(m, W.shop, Math.max(0, freeSlot(W.shop, m))); if (now) m.placed = false; } return; }
  D.in = false; let a = W.yaw ?? (W.look ? Math.atan2(W.look.x - W.x, W.look.z - W.z) : lot(D.u, 1, D.n) * 6.28);
  if (n > 1 && !W.post) a = pairFits(W.x, W.z, a) ?? a;
  if (W.job) yardWork(g.members[0], W.job, { x: W.x, z: W.z, yaw: W.yaw, y: hAt(W.x, W.z) - 0.02 });
  g.members.forEach((m, k) => {
    m.inside = false; if (W.post) { const p = D.post[Math.min(k, D.post.length - 1)]; m.fx.x = p.x; m.fx.z = p.z; m.fx.y = p.y; m.fx.yaw = p.yaw; m.rest = p.rest; m.seat = p.seat; }
    else { const e = n > 1 ? (k ? 0.55 : -0.55) : 0; m.fx.x = W.x + Math.cos(a) * e; m.fx.z = W.z - Math.sin(a) * e; m.fx.y = W.y; m.rest = W.job && !k ? 'idle' : restOf(D.place, m, lot(D.u, D.n, 40 + k)); if (W.job && k) { m.fx.x = W.x - Math.cos(a) * 1.3 - Math.sin(a) * 0.5; m.fx.z = W.z + Math.sin(a) * 1.3 - Math.cos(a) * 0.5; } else if (W.job) { m.fx.x = W.x; m.fx.z = W.z; } if (W.seat) { m.seat = W.seat; m.rest = 'sit'; } m.fx.yaw = !W.job && n > 1 && /^talk/.test(m.rest) ? Math.atan2(-Math.cos(a) * e, Math.sin(a) * e) : a; }
    m.clip = m.rest; m.stuck = 0; if (now) m.placed = false; }); g.play = D.place === 'play';
}

/* ---------- a trip ---------- */
const floorAt = (x, z, y) => Math.max(hAt(x, z), townFloor(x, z, y + 0.5) ?? -1e9);
function setOff(g) {
  const D = g.day, m0 = g.members[0], h0 = D.inAt || D.h, sh = D.from?.shop, W2 = D.to.shop && shopWays(D.to.shop).way, out = sh ? [...shopWays(sh).way].reverse().map(q => [q.x, q.z, q.y]) : D.in ? [...[...doorWay(h0)].reverse(), ...laneOf(h0)] : [], inn = W2 ? W2.map(q => [q.x, q.z, q.y, q.inside ? shopWays(D.to.shop).box : null]) : D.to.h ? [...[...laneOf(D.to.h)].reverse(), ...doorWay(D.to.h)] : [[D.to.x, D.to.z]], road = places[D.town].road;
  const a = out.length ? { x: out.at(-1)[0], z: out.at(-1)[1] } : { x: m0.pos.x, z: m0.pos.z }, b = { x: inn[0][0], z: inn[0][1] }, L = [];
  for (const p of out) L.push({ x: p[0], z: p[1], y: p[2], door: true, out: !!sh });
  const way = side => wayTo(road, a, b, side), W = way(2.4), alt = [way(1.4), way(0.3)]; W.slice(0, -1).forEach((p, i) => { const q = !townSolid(p[0], p[1]) ? p : alt.map(w => w[i]).find(q => q && !townSolid(q[0], q[1])); if (q) L.push({ x: q[0], z: q[1] }); });
  inn.forEach((p, i) => L.push({ x: p[0], z: p[1], y: p[2], box: p[3], door: !!(D.to.h || W2) && i > 0 })); let s = 0; for (let i = L.length - 1; i >= 0; i--) { L[i].left = s; if (i) s += hyp(L[i].x - L[i - 1].x, L[i].z - L[i - 1].z); }
  D.path = L; D.at = 'way'; D.spot = D.to.h ? null : D.to; D.opened = 0; daily.trips++; g.play = false; g.hold = 0; g.near = 0; g.acc = 0;
  g.members.forEach((m, k) => { m.wp = 0; m.stuckT = 0; m.ghost = 0; m.wait = k * 1.1; m.seat = null; m.slot = null; m.cup = false; yardWork(m, null); if (sh && !k && g.bought) m.bag = boughtAt(sh, lot(D.u, D.n, 71)); else if (!k && !m.bag && D.place === 'work' && !D.post && !D.child && lot(D.u, roomDay(), 72) < 0.4) m.bag = 'pails'; m.done = false; m.clip = m.rest = 'idle'; if (D.in) { m.pos.set(out[0][0], (D.inAt || D.h).floor, out[0][1]); m.yaw = (D.inAt || D.h).yaw; m.wp = 1; m.placed = true; } m.inside = false; });
  D.from = null; if (D.in) { swing(D.inAt || D.h, D); g.away = false; } D.in = false; D.inAt = null;
}
// the door, opened for them and shut behind them (left as it is if it stood open already)
function swing(h, D) {
  const d = h.doors[0]; if (!d || d.target > 0.5) return; const hi = 100 + houses.homes.indexOf(h), tell = o => { doorIs(hi, 0, o, false); if (share.on) share.ev?.({ e: 'door', h: hi, d: 0, o: o ? 1 : 0 }); };
  tell(true); const shut = n => setTimeout(() => { if (h.within) return; if (n && D.path && K.people.groups.some(g => g.day === D && g.members.some(m => !m.inside && hyp(m.pos.x - h.way.at(-2)[0], m.pos.z - h.way.at(-2)[1]) < 1.3))) shut(n - 1); else tell(false); }, 1500); shut(6);
}
/** a way for somebody who is not of these households (a shopkeeper): out of a shop and home, or from home into the shop */
export function keeperWay(s, home, townId, inn) {
  const road = places[townId]?.road; if (!road) return null; const w = shopWays(s), S = [...w.keep, w.way[2], w.way[1], w.way[0]].map(q => ({ x: q.x, z: q.z, y: q.y, box: q.inside ? w.box : null, door: true })), H = [[...laneOf(home)].reverse(), doorWay(home)];
  const lane = H[0].map(p => ({ x: p[0], z: p[1] })), door = H[1].map((p, i) => ({ x: p[0], z: p[1], door: i > 0 })), a = S.at(-1), b = lane[0] || door[0], mid = (p, q) => wayTo(road, p, q, 2.4).slice(0, -1).filter(p => !townSolid(p[0], p[1])).map(p => ({ x: p[0], z: p[1] }));
  const L = inn ? [...door.reverse().map(p => ({ ...p, door: true })), ...lane.reverse(), ...mid(b, a), ...S.reverse()] : [...S, ...mid(a, b), ...lane, ...door]; let n = 0; for (let i = L.length - 1; i >= 0; i--) { L[i].left = n; if (i) n += hyp(L[i].x - L[i - 1].x, L[i].z - L[i - 1].z); } return Object.assign(L, { long: n, spot: inn ? L.length - S.length : S.length - 1 });
}
/** the houses of a town a shopkeeper may live in: the nearest nobody else has, or the nearest */
export function keeperHome(s) { let t = null, b = null, d = 1e9; for (const k in places) for (const h of places[k].homes) { const e = hyp(h.x - s.x, h.z - s.z) + (h.owners ? 45 : 0) + (h.keeper ? 25 : 0); if (e < d) { d = e; b = h; t = k; } } if (b) b.keeper = true; return b && { h: b, town: t }; }
export const doorOf = (h, D) => swing(h, D);
/** one step along it: { path, to, opened } as a day has it */
export const goAlong = (D, m, dt, player) => walk(m.g, m, dt, player, D);
function walk(g, m, dt, player, D = g.day) {
  const L = D.path, q = L[m.wp ??= 0]; m.speed = 0; if (m.done || m.fight || m.hid || m === K.talking()) return; if (m.wait > 0) { m.wait -= dt; return; }
  const last = m.wp === L.length - 1, prev = L[m.wp - 1] || { x: m.pos.x, z: m.pos.z }, sl = hyp(q.x - prev.x, q.z - prev.z) || 1, side = g.members.length > 1 && !q.door && !last ? (m.k ? 0.42 : -0.42) : 0, tx = q.x + (q.z - prev.z) / sl * side, tz = q.z - (q.x - prev.x) / sl * side;
  const dx = tx - m.pos.x, dz = tz - m.pos.z, l = hyp(dx, dz); m.left = l + q.left;
  if (q.door && m.wp >= L.length - 2 && D.to.h && !D.opened && l < 1.6) { D.opened = 1; swing(D.to.h, D); }
  if (l < (q.door ? 0.12 : last ? 0.25 : 0.7)) { if (q.box) m.room = q.box; else if (q.y == null) m.room = null; if (last) { m.done = true; if (D.to.h) { m.inside = true; if (!m.lent) { m.dist = 1e9; if (m.body) K.release(m); } } } else m.wp++; return; }
  let sp = (g.speed0 || 1.25) * (1 + 0.35 * Math.min(1, (weather.l?.rain || 0) * 2)) * (q.door ? 0.8 : 1) * (m.hurt ? 0.62 : 1); const mate = g.members.find(o => o !== m && !o.done && !o.fight && o.left != null); if (mate) sp *= 1 + clamp((m.left - mate.left - (q.door ? (m.k ? 1 : -1) : 0)) * 0.25, -0.45, 0.2);
  let a = Math.atan2(dx, dz); const px = player.pos.x - m.pos.x, pz = player.pos.z - m.pos.z, ahead = px * Math.sin(a) + pz * Math.cos(a), lat = px * Math.cos(a) - pz * Math.sin(a), by = Math.abs(player.pos.y - m.pos.y) < 1.6 && ahead > 0 && ahead < 1.7 && Math.abs(lat) < 0.75;
  if (by && !(q.door && last)) { if (q.door && (m.held = (m.held || 0) + dt) < 4) return; a += (lat > 0 ? -1 : 1) * 0.75; sp *= 0.7; }   // (you are in the way: they wait on a stair, and step aside on the road)
  else if (!by) m.held = 0;
  if (!q.door && m.ghost <= 0 && m.dist < 45) { if ((m.steerT = (m.steerT ?? m.k * 0.05) + dt) > (m.dist < 14 ? 0.1 : m.dist < 28 ? 0.2 : 0.35)) { m.off = K.round(m, () => goRound(m.steer ||= {}, { x: m.pos.x, y: m.pos.y, z: m.pos.z, r: 0.27, speed: sp }, a, m.steerT)); m.steerT = 0; } a += m.off || 0; }
  sp = m.v = Math.min(sp, (m.v || 0) + 1.8 * dt); const st = Math.min(l, sp * dt), x = m.pos.x + Math.sin(a) * st, z = m.pos.z + Math.cos(a) * st, free = q.door || m.ghost > 0 || m.dist > 45 || !townBlocked(x, z, m.pos.y);
  if (m.ghost > 0) m.ghost -= dt; if (free) { m.pos.x = x; m.pos.z = z; m.speed = sp; m.clip = 'idle'; } m.pos.y += ((q.y ?? (m.room && l > 0.6 ? m.room.y : floorAt(m.pos.x, m.pos.z, m.pos.y))) - m.pos.y) * (m.dist > 60 ? 1 : 1 - Math.exp(-14 * dt)); m.yaw += wrap(a - m.yaw) * (1 - Math.exp(-6 * dt));
  // hardly nearer than some seconds ago: on past it, unseen if that can be
  if (l < (m.best ?? 1e9) - 0.12 || m.bestAt !== m.wp) { m.best = l; m.bestAt = m.wp; m.stuckT = 0; } else if ((m.stuckT += dt) > 3) { if (K.unseen(m.pos.x, m.pos.z, player)) { m.pos.set(q.x, floorAt(q.x, q.z, m.pos.y + 3), q.z); m.stuckT = 0; daily.hops++; } else if (m.stuckT > 5) { m.ghost = 1.6; m.stuckT = 1; daily.ghosts = (daily.ghosts || 0) + 1; } }
}

/* ---------- each frame, and twice a second ---------- */
/** twice a second: is it time for something else? */
export function dayTick(g, player) {
  const D = g.day, day = roomDay(), tod = sky.tod, jump = D.tod == null || Math.min(Math.abs(tod - D.tod), 24 - Math.abs(tod - D.tod)) > 0.15; D.tod = tod;
  if (K.people.quiet || !about(g)) { if (!g.away && (jump || g.members.every(m => K.unseen(m.pos.x, m.pos.z, player)))) { g.away = true; D.in = D.off = true; D.at = D.key = ''; D.path = null; for (const m of g.members) { m.inside = true; m.dist = 1e9; if (m.body) K.release(m); } } else if (g.away) { D.off = true; for (const m of g.members) m.inside = true; } return; }
  if (!mine(g) && g.netAway !== undefined) { D.path = null; D.key = ''; for (const m of g.members) { m.room = null; m.cup = false; m.bag = null; m.slot = null; } if (g.netAway !== !!g.away) { g.away = D.in = g.netAway; D.at = g.netAway ? 'home' : 'way'; for (const m of g.members) { m.inside = g.netAway; if (g.netAway) { if (m.body) K.release(m); m.dist = 1e9; } } } return; }
  for (const m of g.members) if (m.bag === 'pails' && D.place !== 'work' && K.unseen(m.pos.x, m.pos.z, player)) m.bag = null;   // (set down somewhere)
  if (g.members.some(m => m.grudge && !D.in || m.fight || m === K.talking())) return;
  const w = meant(g, day), first = D.key === '' && D.at === '' || D.off, key = `${tod < 5 ? 'n' : day}:${w.place}:${w.place === 'home' ? '' : w.i}`;
  if (key === D.key && !(D.at === 'way')) { if ((D.place === 'walk' || D.place === 'work' && !D.post) && (D.stay -= 0.5) <= 0) D.n++; else return; } else if (key === D.key) return;
  if (D.in && w.place === 'home' && !D.inAt) { D.key = key; D.place = D.at = 'home'; D.off = false; if (first) { D.to = { h: D.h }; settle(g, true); } return; }
  const to = whereFor(g, w.place, day, w.i); if (D.in && !D.off && to.h === (D.inAt || D.h)) { D.key = key; D.place = w.place; return; } const h0 = D.inAt || D.h; if (D.in && !D.off && K.holdIn?.(h0, g)) return;   // (somebody is still crossing the room to the door)
  D.key = key; D.place = w.place; D.from = D.at === 'shop' ? D.to : null; D.to = to; const seen = !g.members.every(m => m.inside || K.unseen(m.pos.x, m.pos.z, player)) || (to.h ? to.h.within || to.h.doors[0].open > 0.015 : !K.unseen(to.x, to.z, player));   // (behind a shut door nobody sees them arrive)
  if (first || D.off || jump && !seen) { D.off = false; g.away = !!to.h; settle(g, true); D.inAt = to.h && to.h !== D.h ? to.h : null; return; } setOff(g);
}
export function stepDay(g, dt, player) {
  const D = g.day; if (g.away) return;
  if (!D.path) { if (D.to?.shop && D.at === 'shop' && (D.turnT = (D.turnT || 0) + dt) > 0.5) { turns(g, D.to.shop, D.turnT); D.turnT = 0; } for (const m of g.members) { if (g.play && m !== K.talking() && m.placed && !m.fight && !m.hid) K.playStep(m, dt); else K.placeFixed(m, dt, player); } return; }
  if (g.hold > 0) { g.hold -= dt; for (const m of g.members) m.speed = 0; return; } if (K.talking()?.g === g || g.members.some(m => m.fight || m.hid)) { for (const m of g.members) if (!m.fight) m.speed = 0; return; }
  for (const m of g.members) walk(g, m, dt, player); if (g.members.every(m => m.done)) { const h = D.to.h; settle(g, false); D.inAt = h && h !== D.h ? h : null; for (const m of g.members) { m.placed = true; m.speed = 0; } }
}
