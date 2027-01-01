// The people of the hills: walkers on the road through Nainital and out to the junction and Sankri,
// people standing about the chowk and the shops, sitting on the benches, villagers and a porter in
// Sankri, and groups of hikers going up and down each trek (resting at the benches and stalls, looking
// out at the top). Every person is a cheap point on a route; only the nearest few get a real body
// (a pool of Rocketbox avatars, loaded after the start). They greet you when you stop and look at them (a bubble over
// the head), step aside on a narrow path, and stop to talk when you press E.
import { FAR_VILLAGES } from './outerLand.js';
import { wordsOf, happened } from './words.js';
import { BASE, GUARDS, BEATS, baseAt } from './baseSite.js';
import { BANKS, BANK, POSTS, bankAt } from './bankSite.js';
import { unjolt, joltPose } from './jolt.js';
import { startFall, stepFall, poseFall, liesAt, unpose } from './fall.js';
import * as THREE from 'three';
import { clamp, rng, lerp } from '../core/math.js';
import { hAt, mask, waterAt } from './data.js';
import { gAt } from './bridges.js';
import { land, pathAt } from './landscape.js';
import { town, townSolid, townFloor, townBlocked } from './town.js';
import { houses, houseFloor, indoors } from './houses.js';
import { pool as bloodPool, wash, washGround, bloodTick } from './blood.js';
import { on } from '../core/events.js';
import { days } from '../player/rest.js';
import { part } from '../core/save.js';
import { sky } from './sky.js';
import { weather } from './weather.js';
import { PEOPLE } from './peopleData.js';
import { applyLook, lookOf } from './looks.js';
import { SHOP_KINDS, SMALL_SHOPS } from './shopData.js';
import { loadClips, loadBody, cloneFolk, clipsFor } from './folk.js';
import { wear, outfitFor } from './clothes.js';
import { armsOf, handsUp } from './scared.js';
import { trace } from './ballistics.js';
import { Armed } from '../player/armed.js';
import { BodyLayer } from '../player/contact.js';
import { fightPose, fightBones, PUNCH_T, STRIKE_T } from './fight.js';
import { loadVoices, sayLine, footstep, punchHit, punchWhoosh, bodyFall } from '../audio/ambience.js';
import { inView } from '../core/facing.js';
import { share, mine, claim, follow } from '../core/share.js';
import { humanRig, restore, plantFeet, seatFeet, lookToward, crouch } from './humanIK.js';
import { shelter, guarded, heartOf } from '../player/shelter.js';
import { packs, fierce, rich, pickFierce, pickGangs, toughness, lame, doorNear, coverAt, leapOver, aimOf, strikes, gunOf } from './wits.js';
import { atWork, working, workPose, WORDS as JOB_WORDS } from './jobs.js';
import { errandsIn, holdPose } from './errands.js';
import { goRound } from '../core/steer.js';
import { doorSound } from '../audio/ambience.js';
import { faceRig, updateFace, restFace, faceEvery } from './face.js';
import { VIEW, LOAD } from '../core/viewdist.js';
import { isOut, partOf, playing } from './routine.js';
import { buildDays, dayTick, stepDay } from './daily.js';
import { holdIn } from './residents.js';
import { bodySources } from '../core/bodies.js';
import { Behaviour, levelAt } from '../characters/behaviour.js';
import { PROFILES, untouchable } from '../characters/profiles.js';
import { CAST } from '../characters/cast.js';
import { CROWD, GREET_KEY } from '../audio/lines.js';
import { buildLead } from '../player/leads.js';
import { LEAD_FACE } from '../player/leadData.js';
import { loadOwnClips, ownClips } from './folk.js';
import { CROWD_NAMES, TOWNS_FAR, place } from './names.js';
export { packs, fierce, toughness };

export const people = { cars: [], onHurt: null, onRun: null, list: [], groups: [], prompt: '', talking: null, ready: false, live: 0, max: 10, onToast: null, onAttack: null, onShoot: null, onKill: null, fighting: 0 };
let sceneRef = null, clips = null, R = rng(9137), shadowsNear = 35;
const bodies = {};          // id -> loaded body (template)
const pool = {};            // id -> free instances
const manly = id => PEOPLE.find(p => p.id === id)?.g === 'm';
const ROLE_IDS = r => PEOPLE.filter(p => p.role === r).map(p => p.id);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const pick = a => a[R() * a.length | 0];

/* ---------- routes: a polyline with distance along it ---------- */
class Route {
  constructor(pts, name = '') {
    this.p = pts; this.name = name; const n = pts.length; this.c = new Float32Array(n);
    for (let i = 1; i < n; i++) this.c[i] = this.c[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    this.len = this.c[n - 1];
  }
  at(s, o) {
    const c = this.c, n = c.length; s = clamp(s, 0, this.len);
    let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (c[m] <= s) lo = m; else hi = m; }
    const a = this.p[lo], b = this.p[hi], seg = (c[hi] - c[lo]) || 1, f = (s - c[lo]) / seg;
    o.x = a[0] + (b[0] - a[0]) * f; o.z = a[1] + (b[1] - a[1]) * f; o.tx = (b[0] - a[0]) / seg; o.tz = (b[1] - a[1]) / seg;
    o.y = a[2] != null ? a[2] + (b[2] - a[2]) * f : null; o.i = lo; return o;
  }
  nearest(x, z) { let bi = 0, bd = 1e18; for (let i = 0; i < this.p.length; i++) { const d = (this.p[i][0] - x) ** 2 + (this.p[i][1] - z) ** 2; if (d < bd) { bd = d; bi = i; } } return { s: this.c[bi], d: Math.sqrt(bd) }; }
}

/* ---------- who they are ---------- */
const NAMES = CROWD_NAMES, CITIES = TOWNS_FAR;
let avoid = new Set();   // the player's own face and outfit: nobody else wears them
const usedIds = new Map();
function chooseId(role, not = [], plain) {
  if (plain) { const l = ROLE_IDS(role).filter(i => !not.includes(i)); return pick(l); }   // (by the dice alone: the same in every game)
  let ids = ROLE_IDS(role).filter(i => !avoid.has(i) && !not.includes(i)); if (!ids.length) ids = ROLE_IDS(role);
  ids.sort((a, b) => (usedIds.get(a) || 0) - (usedIds.get(b) || 0) + (R() - 0.5) * 0.9);   // spread the faces about
  const id = ids[0]; usedIds.set(id, (usedIds.get(id) || 0) + 1); return id;
}
// how someone walks, for good: from who they are and their own number (not the shared dice, which place people)
function gaitOf(m) {
  const r = (m.seed * 0.6180339) % 1, man = m.info.g === 'm';
  if (m.role === 'porter') return 'walkHill';   // (bent under the load)
  if (m.role === 'town') return r < 0.18 ? 'walkFolded' : r < 0.4 ? 'walkHandsBack' : man && r < 0.6 ? 'walkPockets' : man && r < 0.72 ? 'walkHeavy' : null;
  if (m.role === 'village') return r < 0.35 ? 'walkHandsBack' : r < 0.5 ? 'walkTired' : null;
  return m.role === 'hiker' && r < 0.12 ? 'walkTired' : null;
}
function person(role, g, where, not, plain) {
  const id = chooseId(role, not, plain), info = PEOPLE.find(p => p.id === id);
  const child = role === 'child', names = child ? NAMES['c' + info.g] : NAMES[info.g];
  const m = { id, info, role, where, name: pick(names), from: role === 'hiker' ? pick(CITIES) : '', g, k: g.members.length, pos: new THREE.Vector3(), yaw: R() * 6.28, tyaw: 0,
    speed: 0, clip: 'idle', rest: 'idle', body: null, mixer: null, acts: null, cur: '', dist: 1e9, greetT: -1e9, mixT: 0, shadow: null, seed: R() * 1000 | 0 };
  m.gait = gaitOf(m); g.members.push(m); people.list.push(m); return m;
}
function group(kind, route, opts = {}) {
  const g = { kind, route, s: 0, dir: 1, speed0: 1.3, state: 'walk', t: 0, members: [], stops: [], lastStop: -1, ylat: 0, hold: 0, base: 0.3, ...opts };
  people.groups.push(g); return g;
}

// how many bodies at once: by the settings, fewer while the processor is short of time (never under four: whoever is near is real)
const crowd = () => Math.max(4, Math.round(people.max * LOAD.crowd)) + (people.guards || 0);   // (guards: room for a few more where a whole gang is out against you, gangs.js)

/* ---------- build ---------- */
// (bodies: the wanderer is pushed out of anyone standing, walking or sitting; not out of someone knocked down)
let going = null;   // (whoever is finding a way now: not in their own way)
bodySources.push((px, pz, fn) => { for (const m of people.list) if (m.body && m !== going && Math.abs(m.pos.x - px) < 2 && Math.abs(m.pos.z - pz) < 2 && m.fight?.mode !== 'down') fn(m.pos.x, m.pos.z, m.role === 'child' ? 0.2 : 0.26); });
// How many more people this computer can carry: 0, 1 or 2. By its processor (each body is moved by it), its memory, the room the
// browser has for the files, and the graphics chosen for its card. (Should the frames come late all the same, the governor draws fewer.)
export function strong(q) {
  const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory ?? 8, room = people.room ?? 4e9;
  return q < 1 || cores < 8 || mem < 8 || room < 2e9 ? 0 : q >= 2 && cores >= 12 ? 2 : 1;
}
export function buildPeople(scene, q = 1) {
  sceneRef = scene; const hl = land.hills; if (!hl) return;
  const more = people.more = strong(q); people.max = ([6, 10, 14, 16][q] ?? 10) + [0, 5, 10][more]; shadowsNear = q === 0 ? 16 : 20;   // (beyond: a soft disc at their feet, discs())
 
  avoid = new Set();
  const roads = hl.roads.map(r => r.pts.map(p => [p[0], p[1], p[2]]));
  const plots = hl.plots, near = (pts, town_) => pts.map((p, i) => plots.some(q => q.town === town_ && Math.hypot(q.x - p[0], q.z - p[1]) < 34) ? i : -1).filter(i => i >= 0);
  // the road through Nainital, the road out to the junction, the Sankri road and the stretch through the village
  const nIdx = near(roads[0], 'Nainital'), sIdx = near(roads[1], 'Sankri');
  const nTown = nIdx.length ? new Route(roads[0].slice(Math.max(0, nIdx[0] - 6), nIdx.at(-1) + 6), 'Nainital') : null;
  const nOut = new Route(roads[0].slice(0, Math.max(30, (nIdx[0] || 200) - 4)), 'Nainital Road');
  const sOut = new Route(roads[1].slice(0, Math.max(30, (sIdx[0] || 300) - 4)), 'Sankri Road');
  const sTown = sIdx.length ? new Route(roads[1].slice(Math.max(0, sIdx[0] - 10)), 'Sankri') : null;
  // Meghtal: the Mall, from its gateway to the Flats; and the top of its long road
  const mIdx = hl.roads[2]?.mall ?? -1;
  const mTown = mIdx > 0 ? new Route(roads[2].slice(Math.max(0, mIdx - 8)), 'Meghtal') : null;
  const mOut = mIdx > 0 ? new Route(roads[2].slice(Math.max(0, mIdx - 160), mIdx - 6), 'Meghtal Road') : null;
  const walk = (route, n, where, roles, pair = 0) => {
    for (let i = 0; i < n; i++) {
      const g = group('road', route, { s: R() * route.len, dir: R() < 0.5 ? 1 : -1, speed0: 1.15 + R() * 0.3, base: 2.5, where });
      const r0 = pick(roles), a = person(r0, g, where);
      if (i < pair) person(r0 === 'child' ? 'town' : R() < 0.35 && where === 'Nainital' ? 'child' : pick(roles), g, where, [a.id]);
      if (g.members.some(m => m.role === 'child')) g.speed0 = 1.0;
      if (route === nTown || route === mTown) addShopStops(g);
    }
  };
  if (nTown) walk(nTown, 6, 'Nainital', ['town', 'town', 'town', 'village'], 2);
  walk(nOut, 2, 'road', ['town', 'village']);
  walk(sOut, 2, 'road', ['village', 'town']);
  if (mTown) walk(mTown, 9, 'Meghtal', ['town', 'town', 'town', 'child'], 4);
  if (mOut) walk(mOut, 1, 'Meghtal Road', ['town']);
  if (sTown) { walk(sTown, 1, 'Sankri', ['village']); const g = group('road', sTown, { s: R() * sTown.len, dir: -1, speed0: 0.9, base: 2.4, where: 'Sankri' }); person('porter', g, 'Sankri'); }
  // standing about: the chowk, the shops, the benches in town, the trailhead in Sankri
  const fixed = (where, x, z, yaw, rest, role, not) => { const g = group('fixed', null, { where }); const m = person(role, g, where, not); m.fx = { x, z, yaw }; m.rest = rest; m.yaw = yaw; return m; };
  const pairAt = (where, x, z, role) => {   // two people talking, facing each other
    let a = R() * 6.28; for (let k = 0; k < 8 && [1, -1].some(e => townSolid(x + Math.sin(a) * 0.6 * e, z + Math.cos(a) * 0.6 * e)); k++) a += 0.4; const dx = Math.sin(a) * 0.55, dz = Math.cos(a) * 0.55;   // (turned until neither has their back in a wall)
    const g = group('fixed', null, { where }); const p1 = person(role, g, where), p2 = person(role === 'child' ? 'child' : pick([role, 'town']), g, where, [p1.id]);
    p1.fx = { x: x - dx, z: z - dz, yaw: a }; p2.fx = { x: x + dx, z: z + dz, yaw: a + Math.PI }; p1.rest = 'talk'; p2.rest = 'talk2';
  };
  // (never at a counter: the shops and the chai stalls are for the wanderer)
  const counters = [...town.shops.filter(s => s.spot).map(s => [s.spot.x, s.spot.z]), ...town.stalls.map(s => [s.x, s.z])];
  const atCounter = (x, z) => counters.some(c => Math.hypot(c[0] - x, c[1] - z) < 3.5);
  const freeSpot = (cx, cz, r, tries = 30) => { for (let i = 0; i < tries; i++) { const a = R() * 6.28, d = Math.sqrt(R()) * r, x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d; if (!townSolid(x, z) && !taken(x, z) && !atCounter(x, z)) return [x, z]; } return null; };
  const spots = []; const taken = (x, z) => spots.some(s => Math.hypot(s[0] - x, s[1] - z) < 2.2); const mark = s => (s && spots.push(s), s);
  const ch = hl.pads.find(p => p.kind === 'chowk');
  if (ch) {
    for (let i = 0; i < 2; i++) { const s = mark(freeSpot(ch.x, ch.z, Math.min(ch.hw, ch.hd) * 0.8)); if (s) pairAt('Nainital', s[0], s[1], 'town'); }
    const s = mark(freeSpot(ch.x, ch.z, Math.min(ch.hw, ch.hd) * 0.8)); if (s) fixed('Nainital', s[0], s[1], R() * 6.28, 'look', 'town');
    const s2 = mark(freeSpot(ch.x, ch.z, Math.min(ch.hw, ch.hd) * 0.8)); if (s2) fixed('Nainital', s2[0], s2[1], R() * 6.28, 'look', 'town');
  }
  // at two of the shops: one standing a little to the side of the counter, looking in
  const shopsN = town.shops.filter(s => !s.village && !s.far && !SMALL_SHOPS[s.town] && !s.tapri && s.spot);
  for (const sh of shopsN.sort(() => R() - 0.5).slice(0, 2)) {
    const fx = sh.spot.x - sh.x, fz = sh.spot.z - sh.z, l = Math.hypot(fx, fz) || 1, sx = fz / l, sz = -fx / l;
    const x = sh.spot.x + sx * 2.4, z = sh.spot.z + sz * 2.4;   // (aside, so the counter stays the shop's)
    if (townSolid(x, z) || taken(x, z) || counters.some(c => Math.hypot(c[0] - x, c[1] - z) < 2.2)) continue;
    mark([x, z]); const m = fixed('Nainital', x, z, Math.atan2(sh.x - x, sh.z - z), pick(['idle', 'idle2', 'look']), 'town'); m.fx.y = sh.spot.y;
  }
  // on benches in town (not the ones by the lake: those are the wanderer's)
  for (const seat of town.seats.filter(s => !s.home && !/lake/i.test(s.name || '') && !hl.pads.some(p => p.kind === 'square' && Math.hypot(p.x - s.x, p.z - s.z) < 16)).sort(() => R() - 0.5).slice(0, 2)) {
    const inTown = ch && Math.hypot(seat.x - ch.x, seat.z - ch.z) < 200;   // (in Nainital, or out on a trail above Sankri)
    const m = fixed(inTown ? 'Nainital' : 'Sankri', seat.x, seat.z, seat.yaw, 'sit', inTown && R() < 0.6 ? 'town' : 'village'); m.seat = seat;
  }
  // Meghtal's Flats: people about the square in the evening air, and at a couple of its shops
  const fl = hl.pads.find(p => p.kind === 'flats');
  if (fl) {
    for (let i = 0; i < 3; i++) { const s = mark(freeSpot(fl.x, fl.z, Math.min(fl.hw, fl.hd) * 0.85)); if (s) pairAt('Meghtal', s[0], s[1], i === 2 ? 'child' : 'town'); }
    for (const rest of ['idle2', 'look', 'look']) { const s = mark(freeSpot(fl.x, fl.z, Math.min(fl.hw, fl.hd) * 0.85)); if (s) fixed('Meghtal', s[0], s[1], R() * 6.28, rest, 'town'); }
    for (const sh of town.shops.filter(s => s.spot && !s.tapri && Math.hypot(s.x - fl.x, s.z - fl.z) < 320).sort(() => R() - 0.5).slice(0, 3)) {
      const fx = sh.spot.x - sh.x, fz = sh.spot.z - sh.z, l = Math.hypot(fx, fz) || 1, x = sh.spot.x + fz / l * 2.4, z = sh.spot.z - fx / l * 2.4;
      if (townSolid(x, z) || taken(x, z) || counters.some(c => Math.hypot(c[0] - x, c[1] - z) < 2.2)) continue;
      mark([x, z]); const m = fixed('Meghtal', x, z, Math.atan2(sh.x - x, sh.z - z), pick(['idle', 'idle2', 'look']), 'town'); m.fx.y = sh.spot.y;
    }
    for (const seat of town.seats.filter(q => Math.hypot(q.x - fl.x, q.z - fl.z) < 260).sort(() => R() - 0.5).slice(0, 2)) { const m = fixed('Meghtal', seat.x, seat.z, seat.yaw, 'sit', 'town'); m.seat = seat; }
  }
  const th = hl.pads.find(p => p.kind === 'trailhead');
  if (th) {
    const s = mark(freeSpot(th.x, th.z, 6)); if (s) pairAt('Sankri', s[0], s[1], 'village');
    const s2 = mark(freeSpot(th.x + 6, th.z + 4, 8)); if (s2) pairAt('Sankri', s2[0], s2[1], 'child');
  }
  // where the standing groups of Nainital are in the morning (by the chai stall) and the evening (out by the square's edge)
  if (ch) for (const g of people.groups.filter(g => g.kind === 'fixed' && g.where === 'Nainital' && !g.members[0].seat && g.members[0].fx.y == null)) {
    const near = town.stalls.map(s => [s.x, s.z]).filter(s => Math.hypot(s[0] - ch.x, s[1] - ch.z) < 120)[0], am = near && mark(freeSpot(near[0], near[1], 9)), pm = mark(freeSpot(ch.x, ch.z, Math.min(ch.hw, ch.hd) * 0.9)), at = s => s && { x: s[0], z: s[1] };
    setPosts(g, { morning: at(am), evening: at(pm) });
  }
  // hikers: groups of one to three on each trek, going up or down
  hl.treks.forEach((t, ti) => {
    const route = new Route(t.pts.map(p => [p[0], p[1], p[2]]), t.name); route.top = t.top; route.trek = ti;
    const stops = [];
    for (const b of hl.benches) if (b.where === 'trek' && b.trek === ti) { const n = route.nearest(b.x, b.z); if (n.d < 12) stops.push({ s: n.s, kind: 'bench', x: b.x, z: b.z }); }
    for (const p of hl.pads) if (p.kind === 'stall' || p.kind === 'viewpoint') { const n = route.nearest(p.x, p.z); if (n.d < 18) stops.push({ s: n.s, kind: p.kind, x: p.x, z: p.z }); }
    route.stops = stops.sort((a, b) => a.s - b.s);
    // the ends of the way, clear of anything built there (the summit cairn, the trailhead arch)
    const solidAt = s => { route.at(s, _o); return townSolid(_o.x, _o.z); };
    let s0 = 0, s1 = route.len; while (s0 < 25 && solidAt(s0)) s0 += 1; while (s1 > route.len - 25 && solidAt(s1)) s1 -= 1;
    route.s0 = s0 > 0 ? s0 + 1.5 : 0; route.s1 = s1 < route.len ? s1 - 1.5 : route.len;
    const nG = route.len > 1200 ? 5 : 3;
    for (let i = 0; i < nG; i++) {
      const g = group('trek', route, { s: route.s0 + (i + R() * 0.7) / nG * (route.s1 - route.s0), dir: R() < 0.55 ? 1 : -1, speed0: 0.9 + R() * 0.2, base: 0.3, where: t.name, stops: route.stops });
      const n = R() < 0.25 ? 1 : R() < 0.65 ? 2 : 3, ids = [];
      for (let k = 0; k < n; k++) ids.push(person('hiker', g, t.name, ids).id);
      if (n > 1) g.members.forEach(m => { m.from = g.members[0].from; });
    }
  });
  // a strong computer: more of them about, last in the list so that the others keep their places in it
  // (everybody has all of them, so that friends have the same valley; alone on a weaker computer they stay at home: daily)
  for (let lv = 1; lv <= 2; lv++) {
    const n0 = people.groups.length, role = ['town', 'town', 'village', 'town']; if (nTown) walk(nTown, 3, 'Nainital', role, 1); if (mTown) walk(mTown, 3, 'Meghtal', role, 1); if (sTown) walk(sTown, 1, 'Sankri', ['village'], 1); walk(nOut, 1, 'road', role); walk(sOut, 1, 'road', role);
    if (ch) { const s = mark(freeSpot(ch.x, ch.z, Math.min(ch.hw, ch.hd) * 0.85)); if (s) pairAt('Nainital', s[0], s[1], 'town'); }
    for (const g of people.groups.slice(n0)) { g.extra = lv; if (lv > more) g.away = true; }
  }
  // at work: by the shops of each town (at the side where nobody stands), and in the villages
  const busy = [['sweep', 'hawk', 'mend', 'sweep'], ['hawk', 'sweep', 'mend', 'chop', 'sweep'], ['chop', 'mend']], placed = [0, 0, 0];
  for (const sh of town.shops.filter(s => s.spot && !s.far && !s.tapri && !SMALL_SHOPS[s.town])) {
    const where = sh.village ? 'Sankri' : fl && Math.hypot(sh.x - fl.x, sh.z - fl.z) < 420 ? 'Meghtal' : 'Nainital', w = ['Nainital', 'Meghtal', 'Sankri'].indexOf(where), kind = busy[w][placed[w]]; if (!kind) continue;
    const ox = sh.spot.x - sh.x, oz = sh.spot.z - sh.z, l = Math.hypot(ox, oz) || 1, fx = ox / l, fz = oz / l, big = kind !== 'sweep'; let at = null;
    for (const [a, o] of [[-3.4, 0.6], [3.4, 0.6], [-4.4, 1.2], [4.4, 1.2], [-5.5, 0.4], [5.5, 0.4]]) { const x = sh.spot.x + fz * a + fx * o, z = sh.spot.z - fx * a + fz * o, yw = Math.atan2(fx, fz) + (big ? 0 : 0.8); if (townSolid(x, z) || big && townSolid(x + Math.sin(yw) * 1.1, z + Math.cos(yw) * 1.1) || taken(x, z) || counters.some(c => Math.hypot(c[0] - x, c[1] - z) < 2.6) || Math.abs(hAt(x, z) - hAt(x + Math.sin(yw), z + Math.cos(yw))) > 0.14 || Math.abs(hAt(x, z) - sh.spot.y) > 0.7) continue; at = [x, z, yw]; break; }
    if (!at) continue; placed[w]++; mark(at); const m = fixed(where, at[0], at[1], at[2], 'idle', w === 2 ? 'village' : 'town'); atWork(scene, m, kind);
  }
  // the small towns, after everybody else (so that all the others keep their numbers, and what is saved of them)
  for (const r of hl.roads) if (r.town) {
    const id = r.town, street = new Route(r.pts.slice(Math.max(0, r.street - 4)).map(p => [p[0], p[1], p[2]]), id), wild = id === 'Blackthorn', role = wild ? ['village', 'village', 'town'] : ['town', 'village', 'town', 'child'], sq = hl.pads.find(p => p.kind === 'square' && p.town === id);
    const n0 = people.groups.length; walk(street, 5, id, role, 2); for (const g of people.groups.slice(n0)) addShopStops(g); walk(new Route(r.pts.slice(0, r.street - 6).map(p => [p[0], p[1], p[2]]), id + ' Road'), 1, 'road', ['village']);
    if (sq) { const r0 = Math.min(sq.hw, sq.hd) * 0.85, at = () => mark(freeSpot(sq.x, sq.z, r0)); for (let i = 0; i < 2; i++) { const s = at(); if (s) pairAt(id, s[0], s[1], wild ? 'village' : 'town'); } const s = at(); if (s) fixed(id, s[0], s[1], R() * 6.28, 'look', 'town'); }
    for (const seat of town.seats.filter(q => sq && Math.hypot(q.x - sq.x, q.z - sq.z) < 16).slice(0, 1)) { const m = fixed(id, seat.x, seat.z, seat.yaw, 'sit', 'village'); m.seat = seat; }
    let k = 0; for (const sh of town.shops.filter(s => s.town === id && s.spot)) { if (k > 1) break; const ox = sh.spot.x - sh.x, oz = sh.spot.z - sh.z, l = Math.hypot(ox, oz) || 1, fx = ox / l, fz = oz / l; for (const [a, o] of [[-3.6, 0.6], [3.6, 0.6], [-4.8, 0.8], [4.8, 0.8]]) { const x = sh.spot.x + fz * a + fx * o, z = sh.spot.z - fx * a + fz * o; if (townSolid(x, z) || townSolid(x + fx, z + fz) || taken(x, z) || Math.abs(hAt(x, z) - sh.y) > 0.6) continue; mark([x, z]); const m = fixed(id, x, z, Math.atan2(fx, fz), 'idle', 'village'); atWork(scene, m, wild ? ['chop', 'mend'][k] : ['hawk', 'sweep'][k]); k++; break; } }
  }
  // the soldiers of Fort Ironmoor, by day and by night: at their posts, on the towers (post: they stay up there whatever happens), and two and two on their rounds
  { const others = ROLE_IDS('town').filter(i => !manly(i)), army = m => { m.army = m.armed = m.guard = m.g.guard = true; return m; };
    for (const [u, v, a, rest, up] of GUARDS) { const [x, z] = baseAt(u, v), m = army(fixed(BASE.name, x, z, BASE.yaw + a, rest, 'town', others)); if (up) { m.post = m.fx.y = BASE.y + up; m.pos.set(x, m.post, z); } }
    for (const B of BEATS) { const g = group('road', new Route(B.map(([u, v]) => [...baseAt(u, v), BASE.y]), BASE.name), { s: 10, dir: 1, speed0: 1.05, base: 0, where: BASE.name }); army(person('town', g, BASE.name, others)); army(person('town', g, BASE.name, others)); } }
  // (nobody with their back in a wall: a step out of it)
  for (const m of people.list) if (m.fx && !m.seat && !m.room && !m.job && SMALL_SHOPS[m.where] && townSolid(m.fx.x, m.fx.z)) out: for (let r = 0.4; r < 2.5; r += 0.4) for (let a = 0; a < 6.28; a += 0.52) { const x = m.fx.x + Math.sin(a) * r, z = m.fx.z + Math.cos(a) * r; if (!townSolid(x, z)) { m.fx.x = x; m.fx.z = z; m.pos.set(x, hAt(x, z), z); break out; } }
  // the villages far out: a few of them in the street of each (after everybody else, so the rest are who and where they were)
  for (const V of FAR_VILLAGES) { const c = Math.cos(V.yaw), s = Math.sin(V.yaw), at = (u, v) => [V.x + u * c + v * s, V.z - u * s + v * c]; pairAt(V.id, ...at(1.6, -9), 'village'); fixed(V.id, ...at(-2.2, 24), V.yaw + 2, 'look', 'village'); fixed(V.id, ...at(2.4, 33), V.yaw - 1.4, 'idle2', 'village'); const w = new Route(Array.from({ length: 25 }, (_, i) => { const [x, z] = at(0.4, -48 + i * 4); return [x, z, V.y]; }), V.id); walk(w, 2, V.id, ['village', 'village', 'town'], 1); }
  // the guards of the banks, and somebody at a window of each (last again, for the same reason)
  { const others = ROLE_IDS('town').filter(i => !manly(i)); for (const B of BANKS) { const y = B.y + BANK.up; for (const [u, v, a] of POSTS) { const [x, z] = bankAt(B, u, v), m = fixed(B.town, x, z, B.yaw + a, 'idle', 'town', others); m.army = m.armed = m.guard = m.g.guard = true; m.bank = B.id; m.fx.y = y; m.pos.set(x, y, z); } const [x, z] = bankAt(B, -2.9, -1.35), m = fixed(B.town, x, z, B.yaw, 'idle', 'town'); m.clerk = true; { const [rx, rz] = bankAt(B, -2.4, -1.6); m.room = { x: rx, z: rz, y, cs: Math.cos(B.yaw), sn: Math.sin(B.yaw), hw: 3.4, hd: 0.55 }; } m.fx.y = y; m.pos.set(x, y, z); m.g.guard = true; } }
  people.list.forEach((m, i) => { m.nid = i; }); people.groups.forEach((g, i) => { g.nid = i; });   // (what they are called in everybody's game)
  pickFierce(people.list); pickGangs(people.list); for (const m of people.list) if (m.gang || m.army) m.gait = 'walkHeavy';
  errandsIn(scene); buildDays({ people, unseen, release, placeFixed, playStep, holdIn, talking: () => people.talking, round: (m, fn) => { going = m; const o = fn(); going = null; return o; } });
  people.ready = true;
}
function addShopStops(g) {
  for (const sh of town.shops) if (!sh.village && sh.spot) { const n = g.route.nearest(sh.spot.x, sh.spot.z); if (n.d < 9) g.stops.push({ s: n.s, kind: 'shop', x: sh.x, z: sh.z }); }
}
// the bodies are brought in behind the loading screen, four at a time (nobody is walking yet, so nothing can stall)
export async function loadPeople(playerIds) {
  avoid = new Set(playerIds);
  try { clips = await loadClips(); } catch (e) { console.warn('people: no clips', e); return; }
  const ids = [...new Set(people.list.map(m => m.id))].sort((a, b) => nearestOf(a) - nearestOf(b));
  await Promise.all([0, 1, 2, 3].map(async () => { while (ids.length) { const id = ids.shift(); try { bodies[id] ||= await bodyOf(id); } catch (e) { console.warn('people: could not load', id, e); } } }));
}
const nearestOf = id => Math.min(...people.list.filter(m => m.id === id).map(m => m.dist));

// a body by its name: one of the valley's, or 'cast:<who>', someone in characters/cast.js: a copy of their own, with the clips they bring
// (the same body may be walking about the town too, and must not start to walk like them)
async function bodyOf(id) {
  if (!id.startsWith('cast:')) return loadBody(id);
  const C = CAST[id.slice(5)], brought = C.clips ? await loadOwnClips(C.clips) : null; if (!C.body.lead) return { ...await loadBody(C.body.avatar), brought };
  const L = await buildLead({ lead: C.body.lead }); return { ...L.body, made: L.root, brought };
}

const _look = new THREE.Vector3();
/* ---------- bodies ---------- */
function acquire(m) {
  const b = bodies[m.id]; if (!b) return false;
  let inst = pool[m.id]?.pop(), inst0 = false;
  if (!inst) {
    const own = b.made ? { root: b.made, setLod: () => { } } : cloneFolk(b), root = own.root;
    if (!b.made) inst0 = dressUp({ root }, m);   // (before any clip moves it: the clothes are measured in the rest pose)
    const mixer = new THREE.AnimationMixer(root);
    inst = { root, setLod: own.setLod, mixer, acts: {}, clips: ownClips(clipsFor(clips, b), b.brought, PROFILES[m.profile], b), sitHip: 0.5, dressed: inst0, face: faceRig(root), lead: root.userData.lead || null };
    const st = inst.clips.sit?.tracks.find(t => /^Bip01\.position$/.test(t.name)); if (st) inst.sitHip = st.values[1];
  }
  if (m.profile && inst.beP !== m.profile) { inst.be = new Behaviour(inst.root, m.profile); inst.beP = m.profile; if (!inst.be.ok) inst.be = null; }   // (their own way of being: characters/)
  if (inst.dressed && inst0 === false) dressUp(inst, m);   // (a body used again: another person, or the same one in other weather)
  m.body = inst; m.cur = ''; m.shadow = null; inst.mixer.stopAllAction(); inst.acts = {};
  sceneRef.add(inst.root); people.live++;
  play(m, m.clip, 0); if (m.dead) lieDown(m, true); return true;
}
function release(m) {
  const inst = m.body; if (!inst) return; wash(m); if (inst.root.userData.dress?.mesh) inst.root.userData.dress.mesh.visible = true; if (inst.armed) { inst.armed.wear(null); inst.gunOn = false; }
  sceneRef.remove(inst.root); inst.mixer.stopAllAction(); unpose(inst); if (m.rag) m.rag.posed = null; (pool[m.id] ||= []).push(inst); m.body = null; m.act = null; people.live--;
}
// what somebody has on: by who they are, and by the weather and the height of the place as they come out of doors
const COLD = m => clamp(Math.max(0, (m.pos.y - 70) / 170) + sky.night * 0.25 + (weather.l?.snow || 0) * 0.8, 0, 1);
// (the dangerous ones go in black, with a red scarf: whoever looks can tell)
const DARK = { over: 2, outer: '#17171a', tails: { col: '#17171a', hem: 'knee' }, legs: '#1d1c1b', boots: '#0f0d0c', bootsHigh: true, hat: { kind: 'felt', col: '#121214', band: '#5a1512' }, scarf: true, accent: '#7a1f1a' };
// (and the well-off dress like it: a pale or a coloured suit with a hat to match, a good frock with a gold hem)
const SUITS = [['#d8c59a', '#8c2f22'], ['#74303a', '#d9b45a'], ['#7f9aa8', '#3a2a20'], ['#b9803a', '#4a1f1a']], FROCKS = [['#9c2f35', '#d9b45a'], ['#2f6b5c', '#e2c878'], ['#c98a2e', '#6a2a22'], ['#5a3f78', '#dcc38a']];
const fineOf = (m, F) => { const [c, a] = (m.info?.g === 'f' ? FROCKS : SUITS)[m.seed % 4], f = { ...F, over: 2, outer: c, shirt: '#f6eedb', accent: a, boots: '#4e2414', legs: c, tails: { col: c, hem: 'hip' }, hat: { kind: 'felt', col: c, band: a }, scarf: false, braces: false, breeches: false, bootsHigh: false, apron: null, shawl: false, pack: null, sack: null, basket: null }; return m.info?.g === 'f' ? { ...f, over: 3, tails: null, skirt: { col: c, long: 0.5, flare: 0.1, band: a } } : f; };
// (a gang goes rough: a black or tarred coat or waistcoat over a collarless shirt, high boots, a flat cap or a bent hat, and its own colour round the neck)
const ROUGH = [{ over: 1, outer: '#1d1b1a', shirt: '#8f8673', tails: null, braces: true }, { over: 2, outer: '#241f1b', shirt: '#5c5348', tails: { col: '#241f1b', hem: 'hip' }, braces: false }, { over: 1, outer: '#33241a', shirt: '#6f6a60', tails: null, braces: true }, { over: 2, outer: '#17181b', shirt: '#7b7263', tails: { col: '#17181b', hem: 'knee' }, braces: false }];
const COLOURS = { Harlow: '#a3211c', Ravensby: '#2c5a86', Crossley: '#c07a1c', Garrick: '#3f6b35', Mallory: '#6c2f74', Thorne: '#b8b0a0' };
const roughOf = (m, F) => { const c = COLOURS[m.gang] || '#8a1f1a', r = ROUGH[m.seed % 4]; return { ...F, ...r, legs: ['#1f1d1b', '#2b2620', '#262a2e'][m.seed % 3], boots: '#120f0d', bootsHigh: true, breeches: false, hat: { kind: m.seed % 5 < 3 ? 'flat' : 'felt', col: r.outer, band: c }, scarf: true, accent: c, apron: null, shawl: false, pack: null, sack: null, basket: null }; };
// (a soldier: a green blouse and trousers in high boots, a webbing belt's worth of buckles left to the mind, a beret or a cap; the men at the gate in a white one)
const soldierly = (m, F) => ({ ...F, over: 2, outer: '#4f5737', shirt: '#6a6d4a', accent: '#6a6d4a', legs: '#4a5135', boots: '#15130f', bootsHigh: true, breeches: false, tails: null, skirt: null, pat: [0, 0], hat: m.seed % 3 ? { kind: 'beret', small: true, col: m.post ? '#2f3626' : '#6a2622' } : { kind: 'flat', col: '#4a5135' }, scarf: false, braces: false, apron: null, shawl: false, pack: m.seed % 4 ? null : '#4d5236', sack: null, basket: null });
// (their own face and build, by their number; those of the story, and a head that is not one of the scans, stay as made)
const looksOf = m => m.cast || !m.info || m.id.startsWith('cast:') ? null : m.looks?.of === m.id + m.seed ? m.looks : (m.looks = { ...lookOf({ id: m.id, g: m.info.g, role: m.role, seed: m.seed ?? 1, gang: m.gang }), of: m.id + m.seed });
const dressUp = (inst, m) => { const L = looksOf(m), on = wear(inst.root, L ? { ...fitOf(m), ...(m.id === 'Female_Child_02' ? { hat: null } : {}), stout: L.stout, glasses: L.glasses || null } : fitOf(m)); if (on && L) applyLook(inst.root, L); return on; };
const NAVY = '#1f2a3a', bankly = (m, F) => ({ ...soldierly(m, F), outer: NAVY, shirt: '#cfd4d6', accent: '#1a1a1c', legs: '#1b2330', boots: '#0f0e0d', bootsHigh: false, hat: { kind: 'peaked', col: NAVY }, pack: null });
const fitOf = m => { const F = fitBy(m); return m.bank ? bankly(m, F) : m.army ? soldierly(m, F) : m.gang ? roughOf(m, F) : rich(m) ? fineOf(m, F) : fierce(m) ? { ...F, ...DARK, skirt: m.info?.g === 'f' ? { col: '#17171a', long: 0.5, flare: 0.07 } : F.skirt, crown: F.crown, apron: null, shawl: false, pack: null, sack: null, basket: null } : F; };
const fitBy = m => { const cold = Math.round(COLD(m) * 4) / 4, wet = (weather.l?.rain || 0) > 0.25 ? 0.6 : 0; return outfitFor({ lid: m.info?.lid, g: m.info?.g || 'm', role: m.role, seed: m.seed ?? 1 }, { cold, wet, sun: wet ? 0 : 1 - cold }); };
function play(m, name, fade = 0.35, once = false) {
  const inst = m.body; if (!inst) return;
  const clip = inst.clips[name] || inst.clips.idle; if (!clip) return;
  if (m.cur === name) return;
  let a = inst.acts[name]; if (!a) a = inst.acts[name] = inst.mixer.clipAction(clip);
  a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = once; a.timeScale = 1; a.time = once ? 0 : Math.random() * clip.duration;
  a.play();
  const prev = inst.acts[m.cur]; if (prev && fade > 0) prev.crossFadeTo(a, fade, false); else if (prev) prev.stop();
  m.cur = name;
}

// someone with a profile, this frame: what they feel, what is going on round them, and what their hands do about it
const LIVE = { speed: 0, ground: true, seated: false, busy: 0, talk: 0, still: false, effort: 0, noFeet: false, level: 0, watch: false, context: { rain: 0, cold: 0 } };
function live(m, inst, dt, walking, player) {
  const b = inst.be, d = m.dist; b.feel(m.mood);
  LIVE.speed = m.speed; LIVE.seated = m.clip === 'sit' && !walking; LIVE.talk = m.sayT > 0 ? 1 : 0; LIVE.level = levelAt(d) === 0 && !inView(m.pos.x, m.pos.z) ? 2 : levelAt(d); LIVE.watch = d < 7; LIVE.still = /^(talk|wave|phone)/.test(m.cur) && inst.clips[m.cur] !== inst.clips.idle; LIVE.noFeet = /^turn/.test(m.cur); LIVE.effort = m.speed > 2.6 ? 0.5 : 0;
  LIVE.context.rain = Math.max(weather.l.rain, weather.l.snow * 0.7); LIVE.context.cold = weather.l.snow;
  // things that happen near them: a blow struck, a fall, someone running up
  if (d < 9) { if (m.punches != null && player.punchSeq !== m.punches) b.react('startle'); m.punches = player.punchSeq; const near = d < 2.6 && player.speed > 3.6; if (near && !m.rushed) b.react('startle', 0.6); m.rushed = near; }
  b.apply(dt, LIVE, m.act ? 0 : 1);
}

// A move (Mixamo motion capture): one clip over whatever they were doing, from a moment in it, at a pace, for a time.
// MOVES gives each: where to start, how fast, and (punches) when the fist lands, in seconds of the clip.
export const MOVES = {
  punchCross: { from: 0.55, ts: 1.35, hit: 1.15, end: 1.6 },
  punchHook: { from: 0.12, ts: 1.15, hit: 0.48, end: 1.05 },
  hitHead: { from: 0, ts: 1.2, end: 1.25 }, hitBody: { from: 0, ts: 1.2, end: 1.05 },
  dodge: { from: 0.05, ts: 1.3, end: 1.3 },
  knockedOut: { from: 0.9, ts: 1.25, end: 1e9 },   // (held, lying, till they come round)
  getUp: { from: 2.9, ts: 1.35, end: 8.3 },
  terrified: { from: 1.6, ts: 1.2, end: 3.4 },
  vault: { from: 0, ts: 1.15, end: 0.93 },
};
export const hasMoves = inst => !!inst?.clips?.fightIdle;
function move(m, name, end) {
  const M = MOVES[name]; if (!M || !m.body?.clips[name]) return 0;
  const len = ((end ?? M.end) - M.from) / M.ts;
  m.act = { name, t: len, fresh: true }; m.actN = (m.actN || 0) + 1; return len;
}
/* ---------- the dead ---------- */
// Whoever is killed stays where they fell until the morning after, and is then gone. The day after that somebody else has
// taken up their place in the valley, so it does not empty. (Children, the story's people and she who lives in the cottage
// cannot be hurt: hitPerson.)
function die(m, day = days.n, told = false) {
  if (share.on && !told) setTimeout(() => share.ev?.(m.lent ? { e: 'keeper', i: m.id.slice(7) } : { e: 'dead', i: m.nid, w: m.owner?.nid, x: +m.pos.x.toFixed(2), z: +m.pos.z.toFixed(2), y: +m.yaw.toFixed(2), s: m.dead?.shot ? 1 : 0 }), 0);
  m.rag = null; const sat = m.clip === 'sit' || !!m.seat || !!m.seatWas, g = m.g; m.dead = { at: clock, day, g, k: g.members.indexOf(m), shot: false, seen: new Set() }; g.members.splice(m.dead.k, 1); if (!g.members.length) { const i = people.groups.indexOf(g); if (i >= 0) people.groups.splice(i, 1); }
  m.g = group('dead', null); m.g.members.push(m); m.seat = m.seatWas = null; m.speed = 0; (m.fight ||= { hp: 0, home: { x: m.pos.x, z: m.pos.z, yaw: m.yaw }, guard: 0, p: -1, side: 'R', flinch: 0, t: 0, lineT: 9 }).mode = 'down';
  if (people.talking === m) people.talking = null; if (sat && !told && !m.body?.root.visible) tryMove(m, Math.sin(m.yaw) * 0.55, Math.cos(m.yaw) * 0.55);   // (off the seat, on to the floor before it)
}
// already lying (come back to, or from a saved game)
function lieDown(m, still) { m.fight.fall = 1; if (!hasMoves(m.body)) return; move(m, 'knockedOut'); if (still) m.act.at = 1e9; }
on('dawn', ({ n }) => {
  for (const m of people.list) if (m.dead && !m.dead.gone && n > m.dead.day) { m.dead.gone = n; if (m.body) release(m); m.g.away = true; m.dist = 1e9; }
  washGround(); for (const m of people.list) { m.stood = false; if (m.scar && n > m.scar.day + SCAR) m.scar = null; if (m.hurt && n > m.hurt.day + 1) m.hurt = null; }   // (mended, after a night or two)
  for (const m of people.list.filter(m => m.lent && m.dead?.gone && n > m.dead.gone)) { uncast(m); m.lent.back(true); }   // (a new face behind the counter)
  for (const m of people.list) if (m.dead?.gone && n > m.dead.gone && !m.home) {   // (somebody new)
    backAgain(m); }
});
// somebody new in the place of one who died
function backAgain(m) {
  if (m.body) release(m); const { g, k } = m.dead; people.groups.splice(people.groups.indexOf(m.g), 1); if (!g.members.length) people.groups.push(g); g.members.splice(Math.min(k, g.members.length), 0, m); m.g = g; m.dead = m.fight = m.act = m.pool = m.hurt = m.hid = m.grudge = m.scar = null; m.inside = !!g.day?.in; m.wp = undefined; m.fierce = undefined; m.placed = false; m.clip = m.rest = 'idle'; m.seed += 7; const N = NAMES[m.info?.g === 'f' ? 'f' : 'm']; if (!m.fixedName && N) m.name = N[m.seed % N.length];
}
/** somebody who died in a friend's game. day: when (as you count them); still: they lay there before you came */
const layAt = (m, x, z) => m.bank || m.clerk ? townFloor(x, z, hAt(x, z) + 0.6) ?? hAt(x, z) : hAt(x, z);   // (in a bank: on its floor)
export function diesToo(m, x, z, yaw, shot, day = days.n, still = false) {
  if (!m || m.dead || m.cast || m.role === 'child') return; if (people.talking === m) endTalk(); m.pos.x = x; m.pos.z = z; if (!m.room) m.pos.y = houses.shops.find(r => Math.abs((x - r.x) * r.cos - (z - r.z) * r.sin) < r.def.W / 2 - 0.2 && Math.abs((x - r.x) * r.sin + (z - r.z) * r.cos) < r.def.D / 2 - 0.2)?.floor ?? layAt(m, x, z); m.yaw = yaw; m.fight = m.act = m.net = null; die(m, day, true); m.fight.fall = still ? 1 : 0; m.dead.shot = !!shot;
  if (m.body) { if (still) lieDown(m, true); else { if (hasMoves(m.body)) move(m, 'knockedOut'); setTimeout(() => bodyFall(0.35, panOf(m)), 700); } }
}
/** the dead of the valley, for a friend who comes: [who, x, z, yaw, days since, shot, days since they were taken away or -1] */
export const deadNow = () => people.list.filter(m => m.dead && m.nid < 900).map(m => [m.nid, +m.pos.x.toFixed(2), +m.pos.z.toFixed(2), +m.yaw.toFixed(2), days.n - m.dead.day, m.dead.shot ? 1 : 0, m.dead.gone ? days.n - m.dead.gone : -1]);
/** exactly these are dead */
export function deadAre(l) {
  for (const m of people.list) if (m.dead && m.nid < 900 && !l.some(d => d[0] === m.nid)) backAgain(m);
  for (const [i, x, z, yaw, ago, shot, gone] of l) { const m = byNid(i); diesToo(m, x, z, yaw, shot, days.n - ago, true); if (m?.dead && gone >= 0 && !m.dead.gone) { m.dead.gone = days.n - gone; if (m.body) release(m); m.g.away = true; m.dist = 1e9; } }
}
export const byNid = i => people.list[i]?.nid === i ? people.list[i] : people.list.find(m => m.nid === i);
part('dead', { get: () => people.list.map((m, i) => m.dead && !m.lent && !m.home ? [i, m.id, +m.pos.x.toFixed(2), +m.pos.z.toFixed(2), +m.yaw.toFixed(2), m.dead.day, m.dead.gone || 0, m.dead.shot ? 1 : 0, m.dead.robbed ? 1 : 0] : null).filter(Boolean),
  set: l => { for (const [i, id, x, z, yaw, day, gone, shot, robbed] of l) { const m = people.list[i]; if (!m || m.dead || m.cast || m.role === 'child') continue; m.id = id; m.info = PEOPLE.find(p => p.id === id) || m.info; m.pos.set(x, hAt(x, z), z); m.yaw = yaw; die(m, day); m.pos.set(x, layAt(m, x, z), z); m.dead.shot = !!shot; m.dead.robbed = !!robbed; if (gone) { m.dead.gone = gone; m.g.away = true; } } } });
const moveHitAt = name => (MOVES[name].hit - MOVES[name].from) / MOVES[name].ts;   // seconds after it starts

// they fall by their own weight (fall.js): from = { x, z, at, d }: whence, and where the ball struck and which way it was going
function collapse(m, from, kind, l) {
  const inst = m.body; if (!inst?.root.visible || m.hold) return false; const dx = m.pos.x - from.x, dz = m.pos.z - from.z, d = from.d || new THREE.Vector3(dx / l, 0, dz / l), blast = from.blast, own = m.own ? houses.home?.floor : null;
  const floor = (x, z, y) => m.room ? m.room.y : Math.max(hAt(x, z), townFloor(x, z, y + 0.3) ?? -1e9, own ?? -1e9), wall = (x, z, y) => !m.room && townBlocked(x, z, y, 0.04);
  const R = startFall(inst, { hit: { at: from.at || (kind === 'fist' ? new THREE.Vector3(m.pos.x, m.pos.y + 1.55, m.pos.z) : null), d, k: blast ? 2 + blast * 5 : kind === 'car' ? 5 : kind === 'fist' ? 1.5 : from.k ?? 1.5, kind: blast ? 'blast' : kind, up: blast ? 1 + blast * 3.5 : kind === 'car' ? 1.6 : 0 }, speed: m.speed, yaw: m.yaw, floor, wall }); if (!R) return false;
  m.act = null; m.rag = R; R.cry = R.zone !== 'head' && !blast; return true;
}
function fallStep(m, inst, dt) {
  const R = m.rag; unjolt(m); if (R.inst !== inst) { R.inst = inst; inst.mixer.update(0); } if (stepFall(R, dt) || !R.posed || R.posed !== inst) { poseFall(R, inst); R.posed = inst; }
  if (!R.done) { const q = liesAt(R); m.pos.x = q.x; m.pos.z = q.z; }   // (they are where they lie)
  if (R.thud > 1.1 && !R.fell) { R.fell = true; const k = Math.min(1, 6 / Math.max(1, m.dist)); if (m.dist < 90) bodyFall(0.42 * k, panOf(m, lastCam)); } R.thud = 0; if (R.done && !R.moved) { R.moved = true; const p = liesAt(R); m.pos.x = p.x; m.pos.z = p.z; m.pos.y = R.floor(p.x, p.z, p.y); inst.root.position.copy(m.pos); inst.root.updateMatrixWorld(true); poseFall(R, inst); }
}

// through a telescope they are near who stand far off: how far somebody is, for the eye (people.lens: what it looks along, guns.js)
const seenAt = m => { const L = people.lens; if (!L || m.dist < 30) return m.dist; const dx = m.pos.x - L.x, dz = m.pos.z - L.z, d = Math.hypot(dx, dz); return d < 620 && (dx * L.dx + dz * L.dz) / d > L.cos ? Math.max(12, m.dist / L.k) : m.dist; };
/* ---------- each frame ---------- */
const _o = {}, _f = new THREE.Vector3();
let frame = 0, greetGap = 0, bubbles = null;
const steps = [], FACE_WANT = {}, ONLY_RICH = Object.keys(LEAD_FACE);
let pickGap = 0, want = [];
const alarmed = m => (m.net?.fight || m.fight && !m.dead) && m.dist < 60 ? 1 : 0;   // (whoever runs from something, or fights, is not gone from sight because others stand nearer)
export function updatePeople(dt, t, player, camera) {
  people.prompt = '';
  if (!people.ready) return;
  frame++; greetGap -= dt; bloodTick(dt);
  daily(dt, player); gather(dt, player); comeOut(player); discs(sky.day ?? 1); clock += dt;
  // (groups a long way off keep going, in longer steps taken in turn)
  people.groups.forEach((g, i) => {
    if (g.away) return; const near = g.near ?? 0; g.acc = (g.acc || 0) + dt;
    if (near > 220 && !people.lens && !g.members[0].cast && (frame + i) % 12) return;
    const d = g.acc; g.acc = 0; if (g.kind !== 'dead' && !mine(g) && g.members.some(m => m.net && share.now - m.net.at < 2.5)) for (const m of g.members) shown(m, d); else for (let q = d; q > 0; q -= 0.25) stepGroup(g, Math.min(q, 0.25), player);
    let n = 1e9; for (const m of g.members) { m.dist = Math.hypot(m.pos.x - player.pos.x, m.pos.z - player.pos.z); if (m.dist < n) n = m.dist; } g.near = n;
  });
  // (a few times a second, not every frame: Part C, T7, fewer short-lived arrays for the garbage collector)
  pickGap -= dt;
  if (pickGap <= 0) {
    pickGap = 0.2;
    want = people.list.filter(m => !m.g.away && !m.hid && !m.inside && (m.eye = seenAt(m)) < 110 * VIEW.small).sort((a, b) => !!b.house?.within - !!a.house?.within || !!(b.cast || b.grudge) - !!(a.cast || a.grudge) || lies(b) - lies(a) || (alarmed(b) - alarmed(a)) || a.eye - b.eye);   // (whoever is in the room with you, first of all; one in a fight with a friend of yours is seen, however few have a body)
    want.length = Math.min(want.length, Math.max(crowd(), want.filter(m => m.cast).length + 2));   // (the story's people always)
    const wantSet = new Set(want);
    for (const m of people.list) if (m.body && !wantSet.has(m) && m.fight?.mode !== 'ride' && ((m.g.away && !m.own) || m.dist > 125 * VIEW.small && seenAt(m) > 125 * VIEW.small || people.live >= crowd())) release(m);
    for (const m of want) if (!m.body && (m.cast || people.live < crowd())) { if (avoid.has(m.id) && !m.cast) swapAway(m); acquire(m); }
  }
  // the bodies: where they are, what they do
  let nearM = null, nd = 2.2, gl = null, gd = 5;
  people.fighting = 0; pacing(player, dt);
  for (const m of people.list) if (m.fight && !m.body && !m.dead && !(m.fight.mode === 'return' && m.dist < 110)) { if (m.scar && !m.room && !m.lent && !m.grudge && !share.on) gone(m, m.fight); else m.fight = null; }   // (too far off to keep it up)
  steps.length = 0;
  for (const m of want) {
    const inst = m.body; if (!inst) continue;
    if (!m.fight && !m.seated && fierce(m)) bristle(m, dt, player); if (m.scar && !m.fight && !m.seated) shy(m, dt, player); if (people.cars.length && !m.seated && (!m.fight || m.fight.mode === 'return') && !m.hold && !m.room) stepClear(m, dt); if (!m.fight && !m.seated && m.dist < 3) jostled(m, dt, player); if (m.g.kind === 'fixed' && !m.fight) makeWay(m, player);
    if (m.fight) { if (mine(m.g)) fightStep(m, dt, player, camera); else { m.fight.t += dt; m.fight.flinch = Math.max(0, m.fight.flinch - dt * 3.5); lastCam = camera; } people.fighting++; }
    const F = m.fight, down = F?.mode === 'down';
    inst.root.position.copy(m.pos);
    const mc = hasMoves(inst);
    if (down && !mc) { F.fall = Math.min(1, F.fall + dt * 2.6); inst.root.position.y += 0.1 * F.fall; inst.root.rotation.set(-Math.PI / 2 * F.fall, m.yaw, 0, 'YXZ'); }
    else inst.root.rotation.set(0, m.yaw, 0);
    m.hold?.(inst.root);   // (seated in the jeep or on the horse, or lying in bed: together.js)
    const walking = m.speed > 0.05;
    let clip = walking ? (m.speed > 2.6 ? 'run' : m.speed > 1.05 ? 'walk' : 'walkSlow') : (F ? (mc && F.mode === 'chase' ? 'fightIdle' : F.mode === 'look' ? F.clip || 'idle' : /^(aimed|shoot|stalk|ride|siege|go)$/.test(F.mode) ? 'idle' : inst.clips.idleAngry ? 'idleAngry' : 'idle') : m.clip);
    if (F && mc && F.mode === 'chase' && walking && m.speed < 2.6 && F.guard > 0.5) clip = 'fightIdle';   // (closing in, fists up)
    const sore = !down && lame(m); if (sore && walking) clip = m.speed > 2 && inst.clips.runHurt ? 'runHurt' : inst.clips.walkHurt ? 'walkHurt' : clip;   // (hit, and still going)
    // everyone has their own way of walking (100STYLE motion capture); trekkers bend to a steep climb
    if ((clip === 'walk' || clip === 'walkSlow') && !F && !sore) { const w = m.g.grade > 0.2 && m.role === 'hiker' ? 'walkHill' : m.gait; if (w && inst.clips[w]) clip = w; }
    if (m.waveT > 0 && !F) { m.waveT -= dt; clip = 'wave'; }
    // how they really move: setting off into a run and pulling up from one, stepping round when they turn on the spot
    const turn = wrap(m.yaw - (m.lastYaw ?? m.yaw)) / Math.max(dt, 1e-3); m.lastYaw = m.yaw;
    m.turnW = lerp(m.turnW || 0, !walking && !down && clip !== 'sit' && clip !== 'wave' && Math.abs(turn) > 0.9 ? 1 : 0, 1 - Math.exp(-6 * dt));
    if (m.transT > 0) { m.transT -= dt; if ((m.cur === 'runStart' && clip === 'run') || (m.cur === 'runStop' && !walking)) clip = m.cur; else m.transT = 0; }
    else if (inst.clips.runStart && !down) {
      if (clip === 'run' && /idle|talk|look/.test(m.cur || '')) { clip = 'runStart'; m.transT = inst.clips.runStart.duration * 0.8; }
      else if (!walking && m.cur === 'run' && clip !== 'sit') { clip = 'runStop'; m.transT = inst.clips.runStop.duration * 0.8; }
      else if (m.turnW > 0.5 && inst.clips.turnL90) clip = turn > 0 ? 'turnL90' : 'turnR90';
    }
    if (/^turn/.test(m.cur || '') && /^turn/.test(clip) && m.turnW > 0.3) clip = m.cur;   // (keep stepping the same way round)
    if (m.act) { m.act.t -= dt; if (m.act.t <= 0 && !(down && m.act.name === 'knockedOut')) m.act = null; }
    if (m.act) {   // a move: over everything else
      if (m.act.fresh) { m.act.fresh = false; const was = m.cur; m.cur = null; play(m, m.act.name, 0.12, true); if (was && was !== m.act.name) inst.acts[was]?.fadeOut(0.12); const a = inst.acts[m.act.name]; a.time = m.act.at ? a.getClip().duration - 0.01 : MOVES[m.act.name].from; a.timeScale = MOVES[m.act.name].ts; }
    } else play(m, clip, F ? 0.15 : /^run(Start|Stop)/.test(clip) ? 0.2 : 0.35, clip === 'wave' || /^run(Start|Stop)/.test(clip));
    const a = inst.acts[m.cur]; if (m.act) { /* (its own pace) */ } else if (a && walking && !/^run(Start|Stop)/.test(m.cur)) a.timeScale = clamp(m.speed / (PACE[m.cur] ?? (m.info?.g === 'f' ? 1.22 : 1.02)), 0.6, 1.55);
    else if (a && /^turn/.test(m.cur)) a.timeScale = clamp(Math.abs(turn) / 0.7, 0.8, 2.2); else if (a) a.timeScale = 1;
    // the mixer (Part B, animation LOD): every frame near and always in a fight (the fists are laid over it); further
    // off every 2nd, 4th, 8th frame; out of view beyond 25 m every 8th (the pose is ready when you turn)
    m.mixT += dt;
    const every = F || m.dist < 25 || people.lens && m.eye < m.dist ? 1 : !inView(m.pos.x, m.pos.z) ? 8 : m.dist < 50 ? 2 : m.dist < 100 ? 4 : 8;
    if (m.rag && down) { m.mixT = 0; fallStep(m, inst, dt); }
    else if (every === 1 || (frame + m.seed) % every === 0) {
      inst.rig ||= humanRig(inst.root); unjolt(m); restore(inst.rig); if (m.profile) inst.be?.before();
      const lived = m.mixT; inst.mixer.update(m.mixT); m.mixT = 0;
      if (m.profile && inst.be) live(m, inst, lived, walking, player);
      if (F && !down && !mc) { inst.fb ||= fightBones(inst.root); fightPose(inst.fb, inst.root, F.guard, F.p, F.side, F.flinch); }
      if (m.job && !F && !m.act && m.speed < 0.05 && m !== people.talking && working(m)) { inst.arms ||= armsOf(inst.root); workPose(m, inst.arms, inst.root, t); }
      else if ((m.bag || m.cup) && !F && !m.act && m !== people.talking) { inst.arms ||= armsOf(inst.root); holdPose(m, inst.arms, inst.root, t); }
      if (m.pose) { inst.arms ||= armsOf(inst.root); m.pose(inst, lived); }
      if (F?.up > 0.01 && !down) { inst.arms ||= armsOf(inst.root); handsUp(inst.arms, inst.root, F.up, t, m.seed); }
      if (F?.low > 0.01 && !down) { inst.arms ||= armsOf(inst.root); crouch(inst.rig, inst.root, F.low, inst.arms.spine); }
      if (inst.gunOn && inst.armed) { const f = F && !m.act && (/^(shoot|siege)$/.test(F.mode) || F.mode === 'ride' && F.armed) ? 1 : 0; inst.armed.pose(lived, { want: f, aim: f ? F.gaim : 0, yaw: F?.mode === 'ride' ? F.aimYaw : m.yaw, pitch: F?.pitch || 0, load: F?.load ?? -1 }); if (!F && !m.dead && !m.guard) { inst.gunOn = false; inst.armed.wear(null); } }
      // (human realism) near you: feet on the ground under each of them, and a look at you when you are close and in
      // front of them
      if (m.dist < 22 && !down && !m.hold) {
        const sitting = m.clip === 'sit' && !walking;
        if (sitting && !m.act && !F) seatFeet(inst.rig, inst.root, m.room ? () => m.room.y : m.own ? m.ground || (() => houses.home.floor) : (x, z) => Math.max(hAt(x, z), townFloor(x, z, m.pos.y + 0.5) ?? -1e9));
        plantFeet(inst.rig, inst.root, m.room ? () => m.room.y : m.own ? m.ground || (() => houses.home.floor) : (x, z) => Math.max(hAt(x, z), townFloor(x, z, m.pos.y + 0.5) ?? -1e9), !sitting && !m.act && m.speed < 2.6 && !F, dt, inst.ik ||= {});
        const at = F?.mode === 'look' && F.there ? F.b.pool || F.b.pos : null, wantLook = at || m.dist < 7 && !F && !m.act && Math.abs(player.pos.y - m.pos.y) < 2.5 ? 1 : 0; if (at) m.lookAt = at; else if (wantLook) m.lookAt = null;
        m.lookW = lerp(m.lookW || 0, wantLook, 1 - Math.exp(-(wantLook ? 2.5 : 4) * dt));
        if (m.lookW > 0.01) { if (m.lookAt) _look.set(m.lookAt.x, F?.b?.pos.y ?? m.pos.y, m.lookAt.z); else _look.set(player.pos.x, player.pos.y + 1.6, player.pos.z); lookToward(inst.rig, inst.root, _look, m.lookW * (walking ? 0.6 : 1), m.yaw); }
      }
    }
    if (m.jolts?.length || m.shove) joltPose(m, inst.root, dt);   // (struck by a ball, alive or dead)
    // the face, near enough to see one
    if (m.sayT > 0) m.sayT -= dt;
    if (inst.face) {
      if (m.dist < 14 && (m.asleep || inView(m.pos.x, m.pos.z))) {   // (asleep: her place is beside the bed, not where her face is; her eyes stay shut from every side)
        const chat = m.sayT > 0 || people.talking === m ? 1 : /^(talk|phone)/.test(m.cur) ? 0.8 : 0;   // (friends talking take turns: one of a pair at a time)
        const turn2 = chat === 1 || !/^talk/.test(m.cur) || Math.sin(t * 0.45 + m.k * Math.PI) > 0 ? 1 : 0, near = m.dist < 5 && !F ? 1 : 0;
        FACE_WANT.talk = chat * turn2; FACE_WANT.smile = F || down ? 0 : people.talking === m ? 0.55 : m.waveT > 0 ? 0.8 : near * 0.35 * (m.lookW || 0) + (m.role === 'child' ? 0.3 : 0);
        const sad = F && /^(aimed|look|flee)$/.test(F.mode); FACE_WANT.frown = F && !down ? sad ? 0.35 : 0.9 : 0; FACE_WANT.squint = Math.min(0.7, weather.l.rain * 0.6 + weather.l.snow * 0.5); FACE_WANT.open = F?.mode === 'aimed' ? 0.4 : m.speed > 2.6 ? 0.25 : 0; FACE_WANT.blink = down || m.asleep ? 1 : 0;
        FACE_WANT.brows = sad ? 0.8 : 0; FACE_WANT.level = m.sayLevel; for (const k of ONLY_RICH) FACE_WANT[k] = 0;
        if (m.profile && inst.be) { FACE_WANT.smile = FACE_WANT.frown = 0; const own = inst.be.face(inst.face.rich); for (const k in own) FACE_WANT[k] = Math.max(FACE_WANT[k] || 0, own[k]); }
        m.faceT = (m.faceT || 0) + dt; if ((frame + m.seed) % faceEvery(m.dist) === 0) { updateFace(inst.face, m.faceT, FACE_WANT); m.faceT = 0; }
      } else restFace(inst.face);
    }
    // their feet, heard when near
    if (walking && m.dist < 16) { m.stepAcc = (m.stepAcc || 0) + m.speed * dt; const stride = m.speed > 2.6 ? 1.5 : 0.72; if (m.stepAcc > stride) { m.stepAcc -= stride; steps.push(m); } }
    if (inst.lead) inst.lead.seen(camera.position.distanceTo(m.pos), dt);
    { const d = (people.lens ? m.eye : m.dist) / LOAD.far, l = inst.lod || 0; inst.setLod(inst.lod = d > 34 + (l > 1 ? -3 : 0) ? 2 : d > 12 + (l > 0 ? -2 : 0) ? 1 : 0); }   // (fewer triangles further off; a band, so nobody flickers)
    if (inst.gunOn && inst.armed?.gun) inst.armed.gun.obj.visible = (people.lens ? m.eye : m.dist) < 60 * LOAD.far;
    const sh = m.dist < shadowsNear + (m.shadow ? 1 : 0); if (sh !== m.shadow) { m.shadow = sh; inst.root.traverse(o => { if (o.isMesh && !o.userData.noShadow) o.castShadow = sh; }); }
    if (m.dist < gd && !down) { gd = m.dist; gl = m; }   // (who your wanderer might glance at)
    // you cannot walk through people
    if (m.dist < 0.55 && !player.mount && !player.sit && !player.carry && !down && !m.hold && !m.near1) { const k = (0.55 - m.dist) / Math.max(m.dist, 0.05); player.pos.x += (player.pos.x - m.pos.x) * k; player.pos.z += (player.pos.z - m.pos.z) * k; }
    if ((m.dist < nd || nearM?.ground && m.dist < 2.2) && !(m.ground && nearM) && !m.lent && !m.scar && !m.seated && !people.talking && !F && Math.abs(player.pos.y - m.pos.y) < 1.5 && inView(m.pos.x, m.pos.z)) { nd = m.dist; nearM = m; }
    // a greeting, only when you stop in front of someone and look at them for a moment (~1.3 s); walking past, they
    // walk on and say nothing
    const facing = m.dist < 3.2 && player.speed < 0.6 && inView(m.pos.x, m.pos.z) && Math.abs(player.pos.y - m.pos.y) < 1.5;
    m.lookT = facing ? (m.lookT || 0) + dt : 0;
    if (m.lookT > 1.3 && !m.scar && !m.gang && !m.army && !m.seated && t - m.greetT > 90 && greetGap <= 0 && !people.talking && !player.busy && !F && !people.fighting && !m.cast) {
      m.greetT = t; greetGap = 1.4; const line = greetLine(m, player); bubble(m, line); say(m, GREET_KEY[line], 0.55, camera);
      if (!walking && m.clip !== 'sit' && R() < 0.4) m.waveT = 2.2;
    }
  }
  // the nearest few feet only (a crowd is a murmur, not a drum roll)
  steps.sort((a, b) => a.dist - b.dist);
  for (const m of steps.slice(0, 4)) { footstep(underfoot(m), m.speed > 2.6, null, 0.8, { f: m.pos, dy: 0.1 }); }
  // (Lana, at your side all day, lets anybody else be spoken to first)
  people.near = nearM; player.glance = gl ? gl.pos : null;
  if (nearM && !player.busy && !player.mount && !player.sit) people.prompt = nearM.cast ? (nearM.onTalk ? nearM.label || `Talk to ${nearM.name}` : '') : (nearM.role === 'child' ? 'Say hello to ' : 'Talk to ') + roleName(nearM);
  updateBubbles(dt, camera);
  if (people.talking) updateTalk(dt, player);
}
// one that a friend's game moves (net/life.js): where, doing what, and if in a fight, how it goes
function shown(m, dt) {
  const n = m.net; if (!n) return; if (m === people.talking) return; follow(m, dt); m.clip = n.clip; m.placed = true; const F = n.fight, inst = m.body;
  if (!F) { if (m.fight) { m.fight = null; m.lookAt = null; } return; }
  const f = m.fight ||= { p: -1, side: 'R', cool: 1, flinch: 0, t: 0, lineT: 3, fall: 0, r: FIGHT_R, cx: m.pos.x, cz: m.pos.z }; if (F.hp < f.hp) f.flinch = 1;
  f.mode = F.mode; f.hp = F.hp; f.guard = F.guard; f.up = F.up; f.home = { x: F.x, z: F.z, yaw: m.yaw };
  if (F.n !== m.actSeen) { if (m.actSeen !== undefined && inst && MOVES[F.act]) move(m, F.act); m.actSeen = F.n; }
  if (inst && (F.mode === 'shoot') !== !!inst.gunOn) { if (F.mode === 'shoot') { inst.armed ||= new Armed(new BodyLayer(inst.root), inst.root); inst.armed.wear(gunOf(m), 'hand').catch(() => { }); inst.gunOn = true; } else { inst.gunOn = false; inst.armed?.wear(null); } } f.gaim = 1; f.load = -1;
}
function swapAway(m) {   // the player picked this body: wear another
  const ids = ROLE_IDS(m.role).filter(i => !avoid.has(i) && (!m.gang && !m.army || manly(i))); if (!ids.length) return;
  m.id = pick(ids); m.info = PEOPLE.find(p => p.id === m.id);
}
export function setPlayerBody(ids) { avoid = new Set(ids); for (const m of people.list) if (avoid.has(m.id) && m.body && !m.cast) release(m); }
const roleName = m => ({ hiker: 'the hiker', town: m.where === 'road' ? 'the walker' : 'the local', village: 'the villager', porter: 'the porter', child: 'the child' })[m.role];

/* ---------- the day: who is out, and where they stand (routine.js) ---------- */
let dayT = 0;
const unseen = (x, z, player) => { const d = Math.hypot(x - player.pos.x, z - player.pos.z); return d > 95 || (d > 22 && !inView(x, z)); };   // (nobody appears or goes while you look)
function daily(dt, player) {
  dayT -= dt; if (dayT > 0) return; dayT = 0.5; const h = sky.tod, rain = weather.l.rain, part = partOf(h);
  people.groups.forEach((g, i) => {
    const m = g.members[0]; if (!m || m.cast || m.dead || m.driver) return; if (g.day) { dayTick(g, player); return; }
    g.u ??= ((g.nid ?? i) * 0.6180339) % 1; const kind = g.kind === 'fixed' && m.role === 'child' ? 'child' : g.kind;
    const out = g.guard ? !people.quiet : !mine(g) && g.nid < 900 && g.netAway !== undefined ? !g.netAway : !people.quiet && isOut(kind, g.u, h, rain) && (share.on || !(g.extra > people.more));
    if (g.members.some(q => q.grudge) && g.away !== true) return;   // (somebody waiting for you does not go home)
    if (out !== !g.away && !g.members.some(q => q === people.talking || q.fight || q.hid) && g.members.every(q => unseen(q.pos.x, q.pos.z, player))) {
      g.away = !out; for (const q of g.members) if (g.away) { if (q.body) release(q); q.dist = 1e9; } else q.placed = false;
    }
    g.play = m.role === 'child' && g.kind === 'fixed' && playing(h, rain);
    if (g.posts && g.part !== part) { g.part = part; const p = g.posts[part]; if (p) g.members.forEach(q => { q.fx.x = q.fx0.x + p.x - g.posts.x; q.fx.z = q.fx0.z + p.z - g.posts.z; }); }
  });
}
// a place for each part of the day: the group keeps its shape, its middle moves
function setPosts(g, posts) { let x = 0, z = 0; for (const m of g.members) { m.fx0 = { x: m.fx.x, z: m.fx.z }; x += m.fx.x / g.members.length; z += m.fx.z / g.members.length; } g.posts = { x, z, day: { x, z }, ...posts }; }
// children at their game: one chases the others round, then another
function playStep(m, dt) {
  const c = m.g.members[0].fx; m.pt = (m.pt || 0) - dt;
  if (m.pt <= 0) { const a = R() * 6.28, r = 1.5 + R() * 3.5; m.gx = c.x + Math.sin(a) * r; m.gz = c.z + Math.cos(a) * r; m.pt = 0.9 + R() * 1.6; m.ps = R() < 0.22 ? 0 : 2.6 + R() * 0.6; }
  const dx = m.gx - m.pos.x, dz = m.gz - m.pos.z, l = Math.hypot(dx, dz); if (!m.ps || l < 0.3) { m.speed = 0; m.clip = 'idle'; return; }
  m.speed = m.ps; const x0 = m.pos.x, z0 = m.pos.z; tryMove(m, dx / l * Math.min(l, m.ps * dt), dz / l * Math.min(l, m.ps * dt)); if (Math.hypot(m.pos.x - x0, m.pos.z - z0) < 0.2 * m.ps * dt) m.pt = 0;
  m.yaw += wrap(Math.atan2(dx, dz) - m.yaw) * (1 - Math.exp(-7 * dt));
}
/* ---------- moving along ---------- */
const DOWN8 = Array.from({ length: 8 }, (_, k) => [Math.sin(k * Math.PI / 4), Math.cos(k * Math.PI / 4)]);
function stepGroup(g, dt, player) {
  if (g.kind === 'dead') return; if (g.day) { stepDay(g, dt, player); return; }
  if (g.kind === 'fixed') { for (const m of g.members) placeFixed(m, dt, player); return; }
  if (g.members.some(m => m.fight && m.fight.mode !== 'away' || m.hid && !m.scar)) g.hold = Math.max(g.hold, 1.5);
  if (g.state !== 'walk' || g.hold > 0) g.v = 0;
  const r = g.route, talking = people.talking && people.talking.g === g;
  if (talking || g.hold > 0) { g.hold -= dt; for (const m of g.members) { m.speed = 0; if (m !== people.talking) m.clip = m.rest; } if (!talking && g.hold <= 0) g.hold = 0; placeAll(g, dt, g.state !== 'walk'); return; }
  if (g.state === 'walk') {
    r.at(g.s, _o); const y0 = _o.y ?? hAt(_o.x, _o.z); r.at(g.s + g.dir * 3, _o); const y1 = _o.y ?? hAt(_o.x, _o.z);
    const grade = (y1 - y0) / 3;
    let sp = g.speed0 * (1 + 0.3 * Math.min(1, weather.l.rain * 2)) * (grade > 0 ? clamp(1 - grade * 1.7, 0.5, 1) : clamp(1 + grade * 0.7, 0.72, 1));
    // the wanderer in the way: slow, stop, and step aside (on a trek, to the downhill side)
    if (g.pace === undefined) g.pace = Math.min(...g.members.map(m => (m.gait && PACE[m.gait] ? PACE[m.gait] : 1) * 1.45)); sp = Math.min(sp, g.pace);   // (no faster than the way they walk can take them)
    const yld = yieldTo(g, player); sp *= yld.k; g.grade = grade;
    if (g.members.some(lame)) sp *= 0.62;   // (they go at the pace of whoever limps)
    sp = g.v = Math.min(sp, (g.v || 0) + 1.6 * dt);   // (they gather pace over a step or two, not all at once)
    g.ylat += (yld.side - g.ylat) * (1 - Math.exp(-3 * dt));
    const s0 = g.s; g.s += g.dir * sp * dt;
    for (const m of g.members) m.speed = sp;
    // a stop on the way (a bench, a stall, a shop): perhaps
    for (let i = 0; i < g.stops.length; i++) {
      const st = g.stops[i]; if (i === g.lastStop) continue;
      if ((s0 - st.s) * (g.s - st.s) <= 0) { g.lastStop = i; if (R() < (st.kind === 'shop' ? 0.22 : 0.5)) startRest(g, st.kind, st); break; }
    }
    const e0 = r.s0 ?? 0, e1 = r.s1 ?? r.len;
    if (g.s >= e1 || g.s <= e0) {   // the end of the way: the top, the trailhead, the end of the road
      g.s = clamp(g.s, e0, e1); const top = g.s >= e1;
      startRest(g, g.kind === 'trek' ? (top ? 'summit' : 'base') : 'end', null); g.dir = top ? -1 : 1; g.lastStop = -1;
    }
  } else {
    g.t -= dt; for (const m of g.members) m.speed = 0;
    g.ylat *= 1 - Math.min(1, dt * 2);
    if (g.t <= 0) { g.state = 'walk'; for (const m of g.members) m.clip = m.rest = 'idle'; }
  }
  placeAll(g, dt, g.state !== 'walk');
}
function startRest(g, kind, st) {
  g.state = kind; g.stop = st;
  g.t = { summit: 40 + R() * 50, base: 25 + R() * 40, bench: 20 + R() * 30, stall: 30 + R() * 40, viewpoint: 25 + R() * 30, shop: 6 + R() * 10, end: 3 + R() * 8 }[kind] || 10;
  const opts = kind === 'summit' || kind === 'viewpoint' ? ['look', 'look', 'idle2', 'idle'] : kind === 'shop' ? ['idle', 'look'] : g.members.length > 1 ? ['talk', 'talk2', 'idle', 'look'] : ['idle', 'idle2', 'look'];
  g.members.forEach((m, k) => { m.rest = m.clip = g.members.length > 1 && k < 2 && R() < 0.6 ? (k ? 'talk2' : 'talk') : pick(opts); });
  // a lone hiker looks out at the view (the lowest ground round about)
  if (g.kind === 'trek') { const p = g.members[0].pos; let best = 1e9; for (const [dx, dz] of DOWN8) { const h = hAt(p.x + dx * 14, p.z + dz * 14); if (h < best) { best = h; g.view = Math.atan2(dx, dz); } } }
}
// How you are moving, on foot, on a horse or at the wheel: which way, how fast (over a few frames; a leap across the map is not a pace)
const pace = { x: 0, z: 0, v: 0, px: 0, pz: 0 };
function pacing(player, dt) {
  const dx = player.pos.x - pace.px, dz = player.pos.z - pace.pz, l = Math.hypot(dx, dz), k = 1 - Math.exp(-10 * dt); pace.px = player.pos.x; pace.pz = player.pos.z;
  if (l > 2.5 || !dt) { pace.x = pace.z = pace.v = 0; return; } pace.x = lerp(pace.x, dx / dt, k); pace.z = lerp(pace.z, dz / dt, k); pace.v = Math.hypot(pace.x, pace.z);
}
// is somebody at x, z in your way, and which way is it out of it: +1 to the left of the way you go, -1 to the right, 0 not in it
function inTheWay(x, y, z, player) {
  if (pace.v < 0.9 || Math.abs(player.pos.y - y) > 2) return 0; const s = pace.x / pace.v, c = pace.z / pace.v, dx = x - player.pos.x, dz = z - player.pos.z, f = dx * s + dz * c, u = dx * c - dz * s;
  return f > 0 && f < 0.9 + pace.v * 0.95 && Math.abs(u) < (player.drive ? 1.5 : player.mount ? 0.95 : 0.6) ? Math.sign(u) || 1 : 0;
}
// Somebody standing about, and you coming straight at them: a step or two to the side, and they stay there till you are by
function makeWay(m, player) {
  if (m.aside) { if (m.dist > 3.6 && Math.hypot(player.pos.x - m.fx.x, player.pos.z - m.fx.z) > 3.6) m.aside = null; return; }
  if (m.dist > 14 || m.seat || m.job || m.own || m.room || m.cast || m.lent || m.g.play || m === people.talking) return; const w = inTheWay(m.pos.x, m.pos.y, m.pos.z, player); if (!w) return;
  const s = pace.x / pace.v, c = pace.z / pace.v, far = player.drive ? 1.9 : player.mount ? 1.4 : 0.85;
  for (const k of [w, -w]) { const x = c * k * far, z = -s * k * far, tx = m.pos.x + x, tz = m.pos.z + z; if (townSolid(tx, tz) || townSolid(m.pos.x + x / 2, m.pos.z + z / 2) || waterAt(tx, tz) > hAt(tx, tz) + 0.1) continue; m.aside = { x, z }; people.stepped = (people.stepped || 0) + 1; return; }
}
// how fast each way of walking covers the ground by itself, metres a second (measured at the feet): played at any other rate they slide
const PACE = { run: 2.9, runHurt: 2.5, walkHurt: 0.49, walkSlow: 0.8, walkTired: 0.53, walkHeavy: 0.84, walkFolded: 0.75, walkHandsBack: 0.82, walkPockets: 0.88, walkHill: 0.85 };
function yieldTo(g, player) {
  if (g.state !== 'walk') return { k: 1, side: 0 };
  r_at(g, g.members[0]);
  for (const m of g.members) {
    const dx = player.pos.x - m.pos.x, dz = player.pos.z - m.pos.z, tx = _o.tx * g.dir, tz = _o.tz * g.dir;
    const along = dx * tx + dz * tz, lat = dx * tz - dz * tx;   // lat > 0: the player is to the left of the way
    if (along > -0.3 && along < 2.8 && Math.abs(lat) < (g.over > 0.7 ? 0.72 : 1.3) && Math.abs(player.pos.y - m.pos.y) < 1.5) {
      let side;
      if (g.kind === 'trek') { const lx = m.pos.x + tz * 1.2, lz = m.pos.z - tx * 1.2, rx = m.pos.x - tz * 1.2, rz = m.pos.z + tx * 1.2; side = hAt(lx, lz) < hAt(rx, rz) ? 0.75 : -0.75; }
      else side = g.overTo || (lat > 0 ? -1.4 : 1.4); g.overTo = side;
      g.over = (g.over || 0) + 0.02; return { k: along < 1.4 ? 0.15 : 0.45, side };
    }
    // you, coming up behind them or across their way: over to one side, or stop and let you by
    const w = inTheWay(m.pos.x, m.pos.y, m.pos.z, player); if (w) { const c = pace.z / pace.v * w, s = -pace.x / pace.v * w, on = c * tz - s * tx; return Math.abs(on) > 0.4 ? { k: 0.7, side: Math.sign(on) * (g.kind === 'trek' ? 0.75 : player.drive || player.mount ? 1.5 : 1) } : { k: 0, side: 0 }; }
  }
  g.over = 0; g.overTo = 0; return { k: 1, side: 0 };
}
const r_at = (g, m) => g.route.at(g.s, _o);
function placeAll(g, dt, resting) {
  const r = g.route, n = g.members.length;
  let cx = 0, cz = 0;
  g.members.forEach((m, k) => {
    if (m.fight || m.hid) { cx += m.pos.x; cz += m.pos.z; return; }
    const single = g.kind === 'trek';
    const s = clamp(g.s - g.dir * k * (single ? (resting ? 1.1 : 1.8) : 0), r.s0 ?? 0, r.s1 ?? r.len); r.at(s, _o);
    const tx = _o.tx * g.dir, tz = _o.tz * g.dir;             // the way they go
    let off = single ? (resting ? (k % 2 ? 0.95 : -0.15) : g.base + (k % 2) * 0.15) : g.base + (n > 1 ? (k ? 0.42 : -0.42) : 0);
    off += g.ylat;
    // never into a wall or a parapet: come in from the edge until clear
    let x = _o.x + tz * off, z = _o.z - tx * off;
    if (townSolid(x, z)) for (const o of [off * 0.5, 0, -0.5 * Math.sign(off || 1), -off, -1.2 * Math.sign(off || 1)]) { const qx = _o.x + tz * o, qz = _o.z - tx * o; if (!townSolid(qx, qz)) { x = qx; z = qz; break; } }
    m.pos.x = x; m.pos.z = z; m.pos.y = hAt(x, z);
    cx += x; cz += z;
  });
  cx /= n; cz /= n;
  for (const m of g.members) {
    if (m === people.talking || m.fight || m.hid) continue;
    let ty;
    if (m.turnTo && (m.turnTo.t -= dt) > 0) { m.yaw += wrap(Math.atan2(m.turnTo.x - m.pos.x, m.turnTo.z - m.pos.z) - m.yaw) * (1 - Math.exp(-6 * dt)); continue; }
    if (!resting) { r.at(clamp(g.s - g.dir * m.k * (g.kind === 'trek' ? 1.8 : 0), 0, r.len), _o); ty = Math.atan2(_o.tx * g.dir, _o.tz * g.dir); }
    else if (g.state === 'shop' && g.stop) ty = Math.atan2(g.stop.x - m.pos.x, g.stop.z - m.pos.z);
    else if (n > 1 && (m.clip === 'talk' || m.clip === 'talk2')) ty = Math.atan2(cx - m.pos.x, cz - m.pos.z);
    else ty = g.view != null ? g.view + (m.k - 1) * 0.4 : m.yaw;
    m.yaw += wrap(ty - m.yaw) * (1 - Math.exp(-5 * dt));
  }
}
function placeFixed(m, dt, player) {
  if (m.fight || m.hid) return;
  if (m.dead) return;
  if (m.own) { m.own(m, dt, player); return; }   // (she who lives in the cottage: wife.js)
  m.speed = 0;
  const f = m.fx; let x = f.x + (m.aside?.x || 0), z = f.z + (m.aside?.z || 0), yaw = f.yaw;
  if (m.seat) {
    // someone else wants the bench: get up and stand by it
    const ps = player.sit, away = ps && Math.hypot(ps.x - m.seat.x, ps.z - m.seat.z) < 1.2;
    if (away) { x = f.x + Math.sin(f.yaw) * 1.0 + Math.cos(f.yaw) * 0.9; z = f.z + Math.cos(f.yaw) * 1.0 - Math.sin(f.yaw) * 0.9; m.clip = 'idle'; m.pos.set(x, hAt(x, z), z); }
    else {
      m.clip = 'sit'; const hip = m.body?.sitHip ?? 0.5;
      m.pos.set(f.x - Math.sin(f.yaw) * 0.06, m.seat.y + 0.08 - hip, f.z - Math.cos(f.yaw) * 0.06);
    }
  } else if (m.g.play && m !== people.talking && m.placed) return playStep(m, dt);
  else {
    if (m !== people.talking) m.clip = m.rest;
    // somewhere else to be: walk there if you might see it (straight, round nothing: the squares are open), else there already
    const ex = x - m.pos.x, ez = z - m.pos.z, l = Math.hypot(ex, ez);
    if (m.placed && l > 0.25 && l < 90 && m !== people.talking && !unseen(m.pos.x, m.pos.z, player) && !((m.stuck || 0) > 3)) {
      const sp = m.pace || 1.2, x0 = m.pos.x, z0 = m.pos.z, st = Math.min(l, sp * dt); tryMove(m, ex / l * st, ez / l * st); m.speed = sp; m.clip = 'idle';
      m.stuck = Math.hypot(m.pos.x - x0, m.pos.z - z0) < st * 0.3 ? (m.stuck || 0) + dt : 0; m.yaw += wrap(Math.atan2(ex, ez) - m.yaw) * (1 - Math.exp(-6 * dt)); return;
    }
    if (l > 0.25 && m.placed && !unseen(m.pos.x, m.pos.z, player)) { m.pos.y = hAt(m.pos.x, m.pos.z); return; }   // (cannot get through: wait till nobody looks)
    m.stuck = 0; m.placed = true;
    let y = hAt(x, z);
    if (f.y != null) { const tf = townFloor(x, z, f.y + 0.3); if (tf != null) y = Math.max(y, tf); else y = Math.max(y, f.y); }
    m.pos.set(x, y, z);
  }
  if (m.turnTo) { if ((m.turnTo.t -= dt) > 0) yaw = Math.atan2(m.turnTo.x - m.pos.x, m.turnTo.z - m.pos.z); else m.turnTo = null; }
  if (m !== people.talking) m.yaw += wrap(yaw - m.yaw) * (1 - Math.exp(-4 * dt));
}

/* ---------- voices ---------- */
const VOICE_KEYS = Object.keys(CROWD.adult), CHILD_KEYS = Object.keys(CROWD.child);   // (the words: audio/lines.js)
let voicesAsked = false;
const voiceOf = m => m.role === 'child' ? 'c1' : m.info?.g === 'f' ? 'f1' : (m.seed % 2 ? 'm1' : 'm2');
const underfoot = m => mask(m.pos.x, m.pos.z, 3) > 120 ? 'snow' : townFloor?.(m.pos.x, m.pos.z, m.pos.y) != null ? 'gravel' : pathAt(m.pos.x, m.pos.z) > 0.3 || m.where === 'road' || m.role === 'town' ? 'gravel' : 'grass';
const panOf = m => ({ x: m.pos.x, y: m.pos.y + (m.clip === 'sit' ? 1.1 : 1.5), z: m.pos.z });
// a line from this person, as loud as they are near; returns its length (0 if none)
function say(m, key, vol, camera) { const len = sayIt(m, key, vol, camera); if (key) m.sayT = Math.max(len, 1.1); return len; }   // (the mouth moves as long as the line)
function sayIt(m, key, vol, camera) {
  if (!key) return 0;
  if (!voicesAsked) { voicesAsked = true; const base = import.meta.env.BASE_URL + 'assets/audio/folk/'; loadVoices([...['m1', 'm2', 'f1'].flatMap(v => VOICE_KEYS.map(k => v + '_' + k)), ...CHILD_KEYS.map(k => 'c1_' + k)], base); }
  const v = voiceOf(m); if (v === 'c1' && !CHILD_KEYS.includes(key)) return 0;
  if (m.dist > 46) return 0; return sayLine(v + '_' + key, vol, { f: m.pos, dy: m.clip === 'sit' ? 1.1 : m.role === 'child' ? 1.15 : 1.55 });   // (it goes with them)
}

/* ---------- a fight: hit someone and they hit back, as long as you stay near where it started ---------- */
// m.fight = { mode: chase | flee | return | down, hp, cx, cz (where it started), r, home, guard, p (into a punch),
//   side, cool, flinch, t, lineT, fall }
const FIGHT_R = 22;
let lastCam = null;
export function hitPerson(m, dmg, from, kind = 'fist') {
  if (m.body && m.dead && kind === 'gun') punchHit(0.2, panOf(m, lastCam), false);   // (one already dead: the ball is felt all the same, jolt.js)
  if (!m.body || m.dead) return false;
  // the story's people, and whoever's profile keeps them out of it (the daughter): nothing lands, nothing is counted, no fight begins
  if (m.role !== 'child' && untouchable(m) || m.cast || m.profile && untouchable(m)) { m.body.be?.react('startle'); return false; }
  claim(m.g);   // (whoever strikes them has them: they turn on you)
  if (m.seated?.hit(dmg, kind)) return true;   // (at the wheel, and still driving: traffic.js)
  // a child is never hit: they are gone before it lands
  if (m.role === 'child') { if (!m.fight) { m.fight = { mode: 'flee', hp: 30, home: { x: m.pos.x, z: m.pos.z, yaw: m.yaw }, cx: from.x, cz: from.z, r: FIGHT_R, guard: 0, p: -1, side: 'R', cool: 1, flinch: 0, t: 0, lineT: 3, fall: 0 }; say(m, 'mama', 0.7, lastCam); } return false; }
  const fresh = !m.fight, mc = hasMoves(m.body);
  // a fist seen coming, now and then, by someone already fighting: they sway out of it
  if (mc && kind === 'fist' && m.fight?.mode === 'chase' && !m.act && R() < 0.22) { move(m, 'dodge'); punchWhoosh(0.05, panOf(m, lastCam)); return 'dodge'; }
  const F = m.fight ||= { mode: 'calm', hp: m.hurt?.hp ?? toughness(m), home: { x: m.pos.x, z: m.pos.z, yaw: m.yaw }, guard: 0, p: -1, side: 'R', cool: 0.7, flinch: 0, t: 0, lineT: 0, fall: 0 };
  F.cx = from.x; F.cz = from.z; F.r = FIGHT_R;   // the fight's ground: around where you struck
  F.hp -= dmg; F.flinch = 1; F.t = 0; F.plan = undefined; struckAt = clock; if (F.hp > 0 && (kind !== 'fist' || F.hp < toughness(m) * 0.45)) m.hurt = { hp: F.hp, day: days.n };   // (and they go lame: a ball in them, or badly beaten)
  if (F.hp > 0) m.scar = { day: days.n, gun: kind === 'gun' || !!m.scar?.gun };   // (and do not forget it)
  // knocked back a step
  const dx = m.pos.x - from.x, dz = m.pos.z - from.z, l = Math.hypot(dx, dz) || 1, push = kind === 'car' ? 2.5 : 0.3;
  if (kind !== 'gun' || F.hp > 0) tryMove(m, dx / l * push, dz / l * push);
  if (kind === 'gun' && l > 25) setTimeout(() => punchHit(0.32 * 25 / l, panOf(m, lastCam), F.hp <= 0), l / 0.343); else punchHit(kind === 'car' ? 0.5 : 0.32, panOf(m, lastCam), kind === 'car' || F.hp <= 0);   // (a long way off: later, and softer)
  if (m.seat) { m.seatWas = m.seat; m.seat = null; }   // (up off the bench, for now)
  if (F.hp <= 0) {
    die(m); happened('killing', m.where, performance.now() / 1000); people.onKill?.(m, kind, l); alarm(m, from, 'dead'); F.fall = 0; F.p = -1;   // (from where they stand, as they stand)
    if (collapse(m, from, kind, l)) { if (m.rag.cry && R() < 0.75) say(m, pick(['ah', 'agony']), 0.9, lastCam); return true; }
    m.yaw = Math.atan2(from.x - m.pos.x, from.z - m.pos.z);   // (facing the blow: they fall away from it)
    if (mc) move(m, 'knockedOut');
    setTimeout(() => bodyFall(0.35, panOf(m, lastCam)), mc ? 900 : 280); say(m, pick(['ah', 'agony']), 0.9, lastCam); return true;
  }
  if (dmg > 1) people.onHurt?.(m, kind, l);
  if (fresh) alarm(m, from, 'blow');
  if (mc) { F.p = -1; move(m, kind === 'car' || R() < 0.55 ? 'hitHead' : 'hitBody'); }
  if (m.hurt && F.mode === 'chase' && !fierce(m) && !m.room) { F.mode = share.on ? 'flee' : 'away'; F.guard = 0; F.p = -1; }   // (they have had enough)
  if (F.mode === 'flee' && !share.on && !m.room && !m.lent) { F.mode = 'away'; F.hid = false; }
  if (F.mode === 'flee' || F.mode === 'away') { say(m, kind === 'gun' ? pick(['hit', 'leg', 'agony']) : 'help', 0.95, lastCam); return true; }
  if (F.feud && F.mode !== 'shoot') { drawGun(m); return true; }   // (found out on the way)
  if (kind === 'gun' && F.mode !== 'shoot' && packs(m)) { drawGun(m); return true; } if (F.mode === 'shoot') return true;
  const runs = kind === 'gun' || (fresh && R() < (m.info?.g === 'f' ? 0.35 : 0.15));
  if (F.mode !== 'chase') {
    F.mode = runs ? share.on || m.room || m.lent ? 'flee' : 'away' : 'chase';
    if (runs && mc) { F.cower = move(m, 'terrified'); }   // (a moment frozen, hands up, before they run)
    say(m, runs ? pick(kind === 'gun' ? ['hit', 'agony', 'leg'] : ['help', 'scream']) : pick(kind === 'car' ? ['blind', 'watch', 'mad'] : ['oi', 'mad', 'stop', 'hitme', 'shame']), 0.9, lastCam);
    F.lineT = 4 + R() * 3;
    // their friends join in
    if (!runs) for (const o of m.g.members) if (o !== m && o.body && !o.fight && !untouchable(o) && Math.hypot(o.pos.x - m.pos.x, o.pos.z - m.pos.z) < 10) {
      o.fight = { mode: 'chase', hp: o.hurt?.hp ?? toughness(o), home: { x: o.pos.x, z: o.pos.z, yaw: o.yaw }, cx: F.cx, cz: F.cz, r: FIGHT_R, guard: 0, p: -1, side: 'L', cool: 1.2 + R(), flinch: 0, t: 0, lineT: 1 + R() * 2, fall: 0 };
      if (o.seat) { o.seatWas = o.seat; o.seat = null; }
    }
  } else if (R() < 0.5) say(m, pick(['ah', 'oof', 'ow']), 0.75, lastCam);
  return true;
}
// Somebody is set upon, or killed, in front of others: they cry out, and most of them run; a few only back away and shout at you.
let struckAt = -1e9;
function alarm(v, from, kind) {
  const dead = kind === 'dead'; let n = 0;
  for (const m of people.list) {
    if (m === v || !m.body || m.dead || m.fight || m.seated || m.cast || m.lent || !mine(m.g) || m.army && !share.on || m.role !== 'child' && untouchable(m)) continue; const d = Math.hypot(m.pos.x - v.pos.x, m.pos.z - v.pos.z); if (d > (dead ? 34 : 20) || m.room && d > 7) continue;
    const child = m.role === 'child', p = R(); if (!child && !dead && p > 0.6) { m.turnTo = { x: from.x, z: from.z, t: 3 + R() * 3 }; if (R() < 0.6) later(m, pick(['stopit', 'leave', 'heavens']), 0.3 + R() * 1.6); continue; }
    newFight(m, 'flee', { pos: from }, { t: -R() * 3, lineT: 0.15 + n++ * 0.35 + R() * 0.7, first: child ? 'mama' : dead ? pick(['murder', 'scream', 'killed', 'run']) : pick(['scream', 'stopit', 'help']), src: { x: from.x, z: from.z } }); if (dead && !child && hasMoves(m.body) && R() < 0.3) move(m, 'terrified', 2.6);
  }
}
const later = (m, key, secs) => setTimeout(() => { if (m.body && !m.dead) say(m, key, 0.9, lastCam); }, secs * 1000);
/** a shot: strangers within r of it run, the story's people start */
export function scarePeople(from, r, byThem = false) {
  shotAt = clock;
  for (const m of people.list) {
    if (!m.body || Math.hypot(m.pos.x - from.x, m.pos.z - from.z) > r) continue;
    if (m.cast || m.role !== 'child' && untouchable(m)) { m.body.be?.react('startle'); continue; }
    if (m.seated) { m.seated.scared(); continue; }
    if (m.dead || !mine(m.g) || m.army && !share.on) continue;   // (a soldier, or a guard, does not run from a shot; those whom a friend's game moves run there: it hears the shot too)
    // (somebody has just been hurt, and they have a gun of their own: some stand up to you; the dangerous ones always)
    if (packs(m) && !byThem && clock - struckAt < 12 && !m.stood && m.fight?.mode !== 'shoot' && (fierce(m) || R() < 0.35)) { m.stood = true; newFight(m, 'aimed', { pos: from }); drawGun(m); continue; }
    if (m.fight) { if (/^(chase|return|look|aimed|off)$/.test(m.fight.mode)) { m.fight.mode = 'flee'; m.fight.t = 0; m.fight.plan = undefined; } else if (m.fight.mode === 'flee') m.fight.t = Math.min(m.fight.t, 3); continue; }
    m.fight = { mode: 'flee', hp: m.hurt?.hp ?? toughness(m), home: { x: m.pos.x, z: m.pos.z, yaw: m.yaw }, cx: from.x, cz: from.z, src: share.on ? { x: from.x, z: from.z } : null, r: FIGHT_R, guard: 0, p: -1, side: 'R', cool: 1, flinch: 0, t: -R() * 3, lineT: 0.2 + R() * 2.5, first: m.role === 'child' ? 'mama' : pick(['run', 'scream', 'shots', 'inside', 'help']), fall: 0 }; if (m.seat) { m.seatWas = m.seat; m.seat = null; }
    if (hasMoves(m.body) && R() < 0.3) move(m, 'terrified', 2.6);
  }
}

/* ---------- a gun: nobody minds one that is out; one pointed at them is another matter ---------- */
let clock = 0, shotAt = -1e9, gatherT = 0;
const PLEAS = ['sorry', 'dont', 'nothing', 'easy', 'takeit', 'family'], AT_BODY = ['body', 'poor', 'who', 'heavens', 'doctor', 'away'];
const holds = m => gunOf(m) === 'smg' ? 16 : 6;   // (shots before they must load)
const newFight = (m, mode, player, o = {}) => { claim(m.g); if (m.seat) { m.seatWas = m.seat; m.seat = null; } if (people.talking === m) endTalk(); return m.fight = { mode, hp: m.fight?.hp ?? m.hurt?.hp ?? toughness(m), home: m.fight?.home || { x: m.pos.x, z: m.pos.z, yaw: m.yaw }, cx: player.pos.x, cz: player.pos.z, r: FIGHT_R, guard: 0, p: -1, side: 'R', cool: 1, flinch: 0, t: 0, lineT: 0, fall: 0, up: 0, ...o }; };
/** called while your sights are on somebody (guns.js); dt since the last time */
export function aimedAt(m, player, dt) {
  if (!m.body || m.dead || m.dist > 30 || m.cast || untouchable(m)) return; if (m.seated) { m.seated.aimed(); return; } const F = m.fight; if (F && /^(down|shoot|flee|stalk)$/.test(F.mode)) return;
  if (F?.mode === 'aimed') { F.hold = 1.6; return; }
  if (clock - (m.aimAt ?? -9) > 0.6) m.aimT = 0; m.aimAt = clock; m.aimT += dt; if (m.aimT < 0.22) return;
  newFight(m, 'aimed', player, { hold: 1.6, lineT: 0.15 + R() * 0.4, draws: fierce(m) ? 0.15 : packs(m) ? 0.9 + R() * 1.4 : 0 });
}
/** they turn their back on you and go, for a while */
export function walkOff(m, player) { if (m.room) { m.turnTo = { x: 2 * m.pos.x - player.pos.x, z: 2 * m.pos.z - player.pos.z, t: 5 }; return; } newFight(m, 'off', player, { left: 6 + R() * 5, lean: (R() - 0.5) * 1.2 }); }
/** they come at you with their fists */
export function setUpon(m, player) { if (untouchable(m)) { walkOff(m, player); return; } newFight(m, 'chase', player, { cool: 0.5, lineT: 3 + R() * 2 }); }
/** thrown to the ground, where they are; hurt by so much; then: what they do once they are up ('return', 'chase', 'away', 'shoot') */
export function floorThem(m, player, dmg, then = 'return') {
  if (!m.body || m.dead) return; const hp = Math.max(8, (m.hurt?.hp ?? toughness(m)) - dmg), lie = 1.8 + R() * 1.6; if (dmg > 15) { m.hurt = { hp, day: days.n }; m.scar = { day: days.n, gun: false }; if (then === 'return') then = 'away'; }
  newFight(m, 'floored', player, { hp, lie, then }); if (hasMoves(m.body)) move(m, 'knockedOut', MOVES.knockedOut.from + (lie + 1) * MOVES.knockedOut.ts); say(m, pick(['ah', 'agony']), 0.95, lastCam); setTimeout(() => bodyFall(0.35, panOf(m, lastCam)), 500); if (dmg > 15) people.onHurt?.(m, 'car', m.dist);
}
export const sayTo = (m, key) => say(m, key, 0.95, lastCam);
/** a gun drawn on you, a moment from now */
export function gunsUp(m, player, wait) { newFight(m, 'aimed', player, { hold: wait + 1.5, draws: 99, lineT: 9 }); say(m, 'oi', 0.95, lastCam); setTimeout(() => { if (m.fight && !m.dead && m.body) drawGun(m); }, wait * 1000); }
function drawGun(m) {
  const F = m.fight, inst = m.body; if (!inst) return; inst.armed ||= new Armed(new BodyLayer(inst.root), inst.root); inst.armed.wear(gunOf(m), 'hand').catch(() => { }); inst.gunOn = true;
  Object.assign(F, { mode: 'shoot', t: 0, up: 0, gaim: 0, cool: F.feud ? 0.55 + R() * 0.25 : fierce(m) ? 0.45 : 0.9 + R() * 0.5, left: holds(m), load: -1, lost: 0, guard: 0, p: -1 }); if (!F.feud) say(m, pick(['wrong', 'asked', 'drop']), 0.95, lastCam);   // (an avenger says why with the first shot, not before)
}
/** somebody who has a score to settle with you sets out (revenge.js): from somewhere near that you do not see, and without a word */
export function avenge(m, player, says, gang = false) {
  const F0 = m.fight, d0 = Math.hypot(m.pos.x - player.pos.x, m.pos.z - player.pos.z); if (m.dead || m.room || m.seated || m === people.talking || !mine(m.g) || F0 && !/^(flee|look|return)$/.test(F0.mode)) return false;
  const seen = m.body && !m.hid && !unseen(m.pos.x, m.pos.z, player);
  if (seen ? d0 > 70 : d0 > 45 || d0 < 18 || m.hid || m.g.away) { if (seen) return false; const at = hidingBy(player); if (!at) return false;
    if (m.g.away) { if (!m.g.members.every(q => q === m || unseen(q.pos.x, q.pos.z, player))) return false; m.g.away = false; for (const q of m.g.members) q.placed = false; }
    F0 && (m.fight = null); m.hid = null; m.pos.set(at[0], hAt(at[0], at[1]), at[1]); m.placed = true; m.yaw = Math.atan2(player.pos.x - at[0], player.pos.z - at[1]); }
  m.dist = m.g.near = Math.hypot(m.pos.x - player.pos.x, m.pos.z - player.pos.z); if (!m.body && !acquire(m)) return false;
  const home = m.fx && !m.seat ? { x: m.fx.x, z: m.fx.z, yaw: m.fx.yaw } : null; newFight(m, 'stalk', player, { says, feud: true, gang, sightT: 0, ...(home && { home }) }); return true;
}
/** all of it is over: whoever was after you, or drew on you, puts it away and goes about their day (revenge.js, when you black out) */
export function standDown() {
  for (const m of people.list) { const F = m.fight; if (!F || m.dead || !/^(stalk|shoot|chase|siege|go|aimed|floored)$/.test(F.mode)) continue; if (m.body?.gunOn) { m.body.gunOn = false; m.body.armed?.wear(null); } if (F.mode === 'floored') { F.then = 'return'; continue; } Object.assign(F, { mode: 'return', feud: false, gang: false, draws: 0, t: 0, guard: 0, p: -1, duck: false, best: undefined, far: 0 }); m.scar = null; }
  shotAt = -1e9;
}
/** one of a gang fetched to a place where you do not see them come: with a body, at x, z; false if they cannot be had */
export function summon(m, player, x, z, yaw = 0) {
  const F0 = m.fight; if (m.dead || m.room || m.seated || m === people.talking || !mine(m.g) || F0 && !/^(flee|look|return|off|away|stalk)$/.test(F0.mode)) return false; if (!m.g.away && !m.hid && m.body && !unseen(m.pos.x, m.pos.z, player)) return false;
  if (m.g.away) { if (!m.g.members.every(q => q === m || unseen(q.pos.x, q.pos.z, player))) return false; m.g.away = false; for (const q of m.g.members) q.placed = false; }
  if (m.g.day) { m.inside = false; m.g.day.path = null; }
  m.homeWas = m.fx && !m.seat ? { x: m.fx.x, z: m.fx.z, yaw: m.fx.yaw } : F0?.home || { x: m.pos.x, z: m.pos.z, yaw: m.yaw }; m.fight = null; m.hid = null; m.pos.set(x, gAt(x, z), z); m.yaw = yaw; m.placed = true; m.dist = m.g.near = Math.hypot(x - player.pos.x, z - player.pos.z); return !!m.body || acquire(m);
}
const homeOf = m => m.homeWas ? { home: m.homeWas } : {};
/** seated in their jeep: what they do there is told by ride(m, dt, player), each frame */
export const rideIn = (m, player, ride) => newFight(m, 'ride', player, { ride, feud: true, gang: true, gaim: 0, aimYaw: m.yaw, pitch: 0, armed: false, load: -1, ...homeOf(m) });
/** out of it, and at you, the gun in the hand already */
export function setOn(m, player, says = null) { if (m.dead || !m.body) return false; newFight(m, 'shoot', player, { feud: true, gang: true, says, sightT: 0, ...homeOf(m) }); drawGun(m); return true; }
/** off at a run to x, z, and then `then(m)` (there, or as near as they could get) */
export const goTo = (m, player, x, z, then) => { if (m.body?.gunOn) { m.body.gunOn = false; m.body.armed?.wear(null); } return newFight(m, 'go', player, { feud: true, gang: true, to: { x, z }, then, ...homeOf(m) }); };
/** a soldier goes to have a look at x, z, at so many m/s, and looks about there for so long; the gun stays in his hands */
export const lookInto = (m, player, x, z, sp, stay = 4) => newFight(m, 'go', player, { to: { x, z }, sp, stay, ...homeOf(m) });
/** they stand at x, z and fire at what target() gives (a window), or at you if you show yourself */
export const besiege = (m, player, x, z, target) => newFight(m, 'siege', player, { feud: true, gang: true, to: { x, z }, target, gaim: 0, left: 6, load: -1, cool: 0.6 + R(), sightT: R() * 0.2, ...homeOf(m) });
// a soft dark place under each of those too far off for a shadow of their own: one draw for all of them
let disc = null; const _dm = new THREE.Matrix4(), _dq = new THREE.Quaternion(), _ds = new THREE.Vector3(), _dp = new THREE.Vector3(), _dn = new THREE.Vector3(), UPY = new THREE.Vector3(0, 1, 0);
function discs(day) {
  if (!disc) { if (!sceneRef) return; const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, 'rgba(0,0,0,.62)'); q.addColorStop(0.45, 'rgba(0,0,0,.34)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); disc = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.15, 1.15).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), 48); disc.frustumCulled = false; disc.renderOrder = 1; disc.name = 'people'; sceneRef.add(disc); }
  let n = 0; for (const m of people.list) { if (n >= 48) break; if (!m.body || m.shadow || m.dist > 70 || m.room || m.seated || !m.body.root.visible) continue; const x = m.pos.x, z = m.pos.z, up = m.pos.y - hAt(x, z) > 0.12; _dn.set(up ? 0 : hAt(x - 0.4, z) - hAt(x + 0.4, z), 0.8, up ? 0 : hAt(x, z - 0.4) - hAt(x, z + 0.4)).normalize(); disc.setMatrixAt(n++, _dm.compose(_dp.set(x, m.pos.y + 0.03, z), _dq.setFromUnitVectors(UPY, _dn), _ds.set(1, 1, 1))); }
  disc.count = n; disc.visible = n > 0; disc.instanceMatrix.needsUpdate = true; disc.material.opacity = 0.35 + 0.65 * day;
}
export const isShooting = m => m.fight?.mode === 'shoot';
/** arms: the revolver into the hand */
export function handGun(m) { const inst = m.body; if (!inst || inst.gunOn) return; inst.armed ||= new Armed(new BodyLayer(inst.root), inst.root); inst.armed.wear(gunOf(m), 'hand').catch(() => { }); inst.gunOn = true; }
/** back to where they belong, unseen, as if nothing had been */
export function sendAway(m) { if (m.dead) return; if (m.body) { m.body.gunOn = false; m.body.armed?.wear(null); release(m); } m.fight = m.act = null; m.speed = 0; const h = m.homeWas; if (h) m.pos.set(h.x, hAt(h.x, h.z), h.z); m.homeWas = null; m.placed = false; m.dist = 1e9; if (m.g.day) Object.assign(m.g.day, { key: '', at: '', path: null, off: true }); }   // (their day has them again, wherever it says)
/** a ball from their gun, towards where `at` is; true if it hit you */
export function fireOne(m, at, p, player, dmg) {
  if (safe(m, player)) p = 0;
  const inst = m.body, muz = inst.armed?.muzzle(new THREE.Vector3()) || new THREE.Vector3(m.pos.x, m.pos.y + 1.4, m.pos.z), hit = p > 0 && R() < p, dir = new THREE.Vector3().subVectors(at, muz).normalize(); inst.armed?.kicked(1); if (!hit) { const k = p > 0 ? 0.05 : 0.02; dir.x += (R() - 0.5) * k * 2; dir.y += (R() - 0.5) * k; dir.z += (R() - 0.5) * k * 2; dir.normalize(); }
  people.onShoot?.(m, muz, dir, hit); if (hit) people.onAttack?.(m, dmg, 'gun'); return hit;
}
function goStep(m, F, dt, toward) { const l = Math.hypot(F.to.x - m.pos.x, F.to.z - m.pos.z); if (l < 0.9 || F.t > (F.sp ? 26 : 9)) { if (F.stay > 0 && l < 3) { F.stay -= dt; m.speed = 0; m.yaw += Math.sin(F.t * 1.3 + m.seed) * 1.1 * dt; return; } const f = F.then; F.mode = 'return'; f?.(m); return; } if (leaping(m, F, dt, 3.8)) return; const sp = F.sp || (lame(m) ? 1.9 : 3.8); along(m, F, dt, F.to.x, F.to.z, sp, toward); m.speed = sp; }
function siegeStep(m, F, dt, player, d, face, toward) {
  const l = Math.hypot(F.to.x - m.pos.x, F.to.z - m.pos.z); if (!F.there && l > 0.8 && F.t < 9) { if (leaping(m, F, dt, 3.6)) return; along(m, F, dt, F.to.x, F.to.z, 3.6, toward); m.speed = 3.6; return; } F.there = true; handGun(m);
  if (d < 48 && !player.knockedOut && sees(m, F, dt, player, d) && houseFloor(player.pos.x, player.pos.z, player.pos.y) === null) { drawGun(m); return; }   // (you have come out: you are what they came for)
  if (F.load >= 0) { F.gaim *= Math.exp(-5 * dt); if ((F.load += dt / 2.8) >= 1) { F.load = -1; F.left = 6; F.at = null; } return; }
  const at = F.at ||= F.target(m); if (!at) return; const dx = at.x - m.pos.x, dz = at.z - m.pos.z; face(Math.atan2(dx, dz), 8); F.pitch = -Math.atan2(at.y - m.pos.y - 1.45, Math.hypot(dx, dz)); F.gaim += (1 - F.gaim) * (1 - Math.exp(-6 * dt));
  if ((F.cool -= dt) > 0 || F.gaim < 0.9) return; fireOne(m, at, 0, player, 0); F.cool = 0.7 + R() * 1.3; F.at = null; if (--F.left <= 0) F.load = 0; if (R() < 0.14) say(m, pick(['comeon', 'asked', 'found', 'pay', 'more']), 0.95, lastCam);
}
// a place to come from: round you, 28 to 60 m off, not where you are looking, the likelier behind something
function hidingBy(player) {
  let best = null, bs = -1; for (let i = 0; i < 40; i++) {
    const a = R() * 6.28, r = 28 + R() * 32, x = player.pos.x + Math.sin(a) * r, z = player.pos.z + Math.cos(a) * r, y = hAt(x, z);
    if (Math.abs(y - player.pos.y) > 9 || townSolid(x, z) || waterAt(x, z) > y + 0.15) continue;
    _g.set(x, y + 1.45, z); _gd.set(player.pos.x - x, player.pos.y + 1.4 - _g.y, player.pos.z - z); const l = _gd.length(), hidden = !!trace(_g, _gd.divideScalar(l), 0.5, l - 0.6); if (inView(x, z) && !hidden) continue;
    const s = (hidden ? 1 : 0) + (inView(x, z) ? 0 : 0.5) + R() * 0.4; if (s > bs) { bs = s; best = [x, z]; }
  } return best;
}
const sees = (m, F, dt, player, d) => {   // (looked up five times a second)
  const y = m.pos.y + 1.45, ty = player.pos.y + heartOf(player); _g.set(m.pos.x, y, m.pos.z); _gd.set(player.pos.x - m.pos.x, ty - y, player.pos.z - m.pos.z).normalize();
  F.sightT = (F.sightT || 0) - dt; if (F.sightT <= 0) { F.sightT = 0.2; F.clear = !safe(m, player) && !guarded(player, m.pos.x, m.pos.z) && !trace(_g, _gd, 0.5, d - 0.4); } return F.clear;
};
// on their way to you, the gun still under the coat: running while far off, walking like anybody else once you could see them
function stalkStep(m, F, dt, player, d, toward) {
  if (player.knockedOut || d > 120 || F.t > 75) { F.mode = 'return'; return; } if (leaping(m, F, dt, 3.4)) return;
  // (held up somewhere for ten seconds, and nobody looking: they try it from another side)
  if (d < (F.close ?? 1e9) - 2) { F.close = d; F.closeT = F.t; } else if (F.t - F.closeT > 10 && !sees(m, F, dt, player, d) && unseen(m.pos.x, m.pos.z, player)) { const at = hidingBy(player); F.close = 1e9; F.closeT = F.t; if (at) { m.pos.set(at[0], hAt(at[0], at[1]), at[1]); F.round = null; F.stuck = 0; return; } }
  if (sees(m, F, dt, player, d) && d < 21 && Math.abs(m.pos.y - player.pos.y) < 9) { drawGun(m); return; }
  if (F.gang && d > 16) { const k = m.seed % 3 - 1, a = Math.atan2(player.pos.x - m.pos.x, player.pos.z - m.pos.z), w = Math.min(14, d * 0.4) * k; _side.pos.x = player.pos.x + Math.cos(a) * w; _side.pos.z = player.pos.z - Math.sin(a) * w; player = _side; }   // (a gang comes from more sides than one)
  closeIn(m, F, dt, player, lame(m) ? 1.9 : F.clear && d < 34 && inView(m.pos.x, m.pos.z) ? 1.9 : 3.6, toward);
}
// Under a roof you are safe from whoever is outside: they do not come in after you, and they cannot hit you there. (Somebody whose own
// room you stand in is another matter.)
const safe = (m, p) => !m.room && !!indoors(p.pos.x, p.pos.z, p.pos.y);
const HUNTS = /^(stalk|shoot|chase|siege|go)$/;
const _g = new THREE.Vector3(), _gd = new THREE.Vector3(), _side = { pos: { x: 0, z: 0 } };
// towards you, round or over what is in the way (true: they are in the air)
function closeIn(m, F, dt, player, go, toward) {
  // (held up by a wall: over it, or else round it, one way for a while and then the other)
  const x0 = m.pos.x, z0 = m.pos.z, to = Math.atan2(player.pos.x - x0, player.pos.z - z0), W = F.round; if (W && (W.t -= dt) <= 0) F.round = null;
  if (F.round) { const a = to + W.side * 1.45; along(m, F, dt, x0 + Math.sin(a) * 4, z0 + Math.cos(a) * 4, go, toward); } else along(m, F, dt, player.pos.x, player.pos.z, go, toward); m.speed = go;
  F.stuck = Math.hypot(m.pos.x - x0, m.pos.z - z0) < go * dt * 0.45 ? (F.stuck || 0) + dt : Math.max(0, (F.stuck || 0) - dt * 0.5);
  if (F.stuck > 0.25 && !lame(m) && m.body.clips.vault && (F.leapT = (F.leapT || 0) - dt) <= 0) { F.leapT = 0.3; if (leapAt(m, F, to)) return true; }
  if (F.stuck > 0.7) { F.stuck = 0; F.turns = (F.turns || 0) + 1; F.side2 = F.round ? -W.side : F.side2 || (m.seed % 2 ? 1 : -1); F.round = { side: F.side2, t: 1.6 + Math.min(4, F.turns) * 0.9 }; }
}
function shootStep(m, F, dt, player, d, face, toward) {
  const inst = m.body; if (d > (F.feud ? 80 : 60) || player.knockedOut || F.t > (F.feud ? 120 : 45) || F.lost > (F.feud ? 25 : 12)) { inst.gunOn = false; inst.armed?.wear(null); F.mode = 'return'; return; }
  face(Math.atan2(player.pos.x - m.pos.x, player.pos.z - m.pos.z), 9); const y = m.pos.y + 1.45, ty = player.pos.y + heartOf(player); F.pitch = -Math.atan2(ty - y, Math.max(d, 0.5));
  _g.set(m.pos.x, y, m.pos.z); _gd.set(player.pos.x - m.pos.x, ty - y, player.pos.z - m.pos.z).normalize(); F.sightT = (F.sightT || 0) - dt; if (F.sightT <= 0) { F.sightT = 0.2; const w = (F.shut = safe(m, player)) || guarded(player, m.pos.x, m.pos.z) || trace(_g, _gd, 0.5, d - 0.4); F.clear = !w; } F.lost = F.clear ? 0 : F.lost + dt;
  if (F.load >= 0) { F.load += dt / 2.8; if (F.load >= 1) { F.load = -1; F.left = holds(m); } }
  // (an empty gun: behind something, if there is anything near, and out again when it is loaded)
  if (F.load >= 0 && !m.room && !m.post && !lame(m)) { if (!F.hole && (F.tryK = (F.tryK ?? 0) + 1) < 24) F.hole = coverAt(m, player.pos, F.tryK); if (F.hole && Math.hypot(F.hole.x - m.pos.x, F.hole.z - m.pos.z) > 0.4) { toward(F.hole.x, F.hole.z, 3.2); m.speed = 3.2; F.gaim *= 0.8; return; } F.duck = true; if (F.hole) { m.speed = 0; return; } } else if (F.duck) { F.duck = false; F.hole = null; F.tryK = 0; F.lost = 0; }
  // (closer if they cannot see you or are far off, a step back if you come at them, and still to fire)
  if (leaping(m, F, dt, 3.2)) return; if (F.shut && d < 17) { F.gaim *= Math.exp(-4 * dt); return; }   // (you are in a house: they wait outside for a while, and then they go)
  const go = !m.room && !m.post && (!F.clear || d > (F.feud ? 24 : 19)) ? lame(m) ? 1.9 : 3.2 : 0; if (go) { if (closeIn(m, F, dt, player, go, toward)) return; } else if (d < 4 && !m.room) { tryMove(m, (m.pos.x - player.pos.x) / d * dt, (m.pos.z - player.pos.z) / d * dt); }
  F.gaim += ((go || F.load >= 0 ? 0 : 1) - F.gaim) * (1 - Math.exp(-6 * dt)); F.cool -= dt;
  if (F.cool > 0 || F.load >= 0 || F.gaim < 0.9 || !F.clear) return;
  if (F.left <= 0) { F.load = 0; return; } F.left--; const A = aimOf(m); F.cool = A.wait[0] + R() * (A.wait[1] - A.wait[0]); if (F.says) { say(m, F.says, 0.95, lastCam); F.says = null; } const muz = inst.armed?.muzzle(new THREE.Vector3()) || _g.clone(); inst.armed?.kicked(1);
  // (how good they are goes by who they are: rank in wits.js)
  const p = strikes(m, d, { run: player.speed > 2.6, drive: !!player.drive, low: shelter.low }) * (player.drive?.plane ? 0.5 : 1), hit = R() < p && !safe(m, player) && !guarded(player, m.pos.x, m.pos.z), dir = new THREE.Vector3(player.pos.x - muz.x, ty - muz.y, player.pos.z - muz.z).normalize(); if (!hit) { const a = R() * 6.28, k = 0.035 + R() * 0.05; dir.x += Math.cos(a) * k; dir.y += Math.sin(a) * k * 0.7; dir.z -= Math.sin(a) * k; dir.normalize(); }
  people.onShoot?.(m, muz, dir, hit); if (hit) people.onAttack?.(m, A.hurt[0] + R() * (A.hurt[1] - A.hurt[0]), 'gun'); if (R() < 0.2) say(m, pick(['asked', 'drop']), 0.9, lastCam);
}
// Somebody lies dead: once the shooting has stopped, whoever is about comes over, one by one, to stand round and look, and after
// a while goes on. While you are there with a gun in your hands they keep well off, and watch from where they are.
function gather(dt, player) {
  gatherT -= dt; if (gatherT > 0) return; gatherT = 0.5; if (clock - shotAt < 6) return;
  for (const b of people.list) {
    if (!b.dead || b.dead.gone || b.dist > 90) continue; const at = b.pool || b.pos, round = people.list.filter(m => m.fight?.mode === 'look' && m.fight.b === b); if (round.length >= 8) continue;
    let best = null, bd = 48; for (const m of people.list) { if (!m.body || m.dead || m.cast || m.own || m.army || m.seated || m.lent || m.grudge || !mine(m.g) || m.role === 'child' || m === people.talking || untouchable(m) || b.dead.seen.has(m) || (player.gunOut && b.dead.far?.has(m)) || (m.fight && !(m.fight.mode === 'return' || (m.fight.mode === 'flee' && m.fight.t > 4)))) continue; const d = Math.hypot(m.pos.x - at.x, m.pos.z - at.z); if (d < bd && Math.abs(m.pos.y - b.pos.y) < 9) { bd = d; best = m; } }
    if (!best || R() < 0.4) continue;
    const a0 = Math.atan2(best.pos.x - at.x, best.pos.z - at.z), free = [0, 1, -1, 2, -2, 3, -3, 4].map(k => a0 + k * Math.PI / 4).find(a => round.every(m => Math.abs(wrap(m.fight.ang - a)) > 0.6) && !townSolid(at.x + Math.sin(a) * 2.2, at.z + Math.cos(a) * 2.2)); if (free === undefined) continue;
    newFight(best, 'look', player, { b, ang: free, rad: 1.75 + R() * 0.55, stay: 9 + R() * 12, lineT: 2 + R() * 5, clip: pick(['idle', 'idle2', 'look', 'idle']) });
  }
}
function lookStep(m, F, dt, player, d, face, toward) {
  const at = F.b.pool || F.b.pos, armed = !!player.gunOut && Math.hypot(player.pos.x - at.x, player.pos.z - at.z) < 24; if (!F.b.dead || F.b.dead.gone) { F.mode = 'return'; return; }
  if (armed && d < 7.5) { (F.b.dead.far ||= new Set()).add(m); F.mode = 'flee'; F.t = 3; F.lineT = 0; return; }   // (you came at them with it)
  const rad = armed ? 13 + (m.seed % 5) * 0.6 : F.rad, ang = armed ? (F.back ??= Math.atan2(m.pos.x - player.pos.x, m.pos.z - player.pos.z) + (R() - 0.5) * 0.9) : F.ang; if (!armed) F.back = null; if (armed !== F.was) { F.was = armed; F.there = false; F.stuck = 0; if (armed && F.t > 1 && hasMoves(m.body) && R() < 0.6) move(m, 'terrified'); }
  const tx = at.x + Math.sin(ang) * rad, tz = at.z + Math.cos(ang) * rad, l = Math.hypot(tx - m.pos.x, tz - m.pos.z), off = Math.hypot(at.x - m.pos.x, at.z - m.pos.z);
  if (!F.there) { const x0 = m.pos.x, z0 = m.pos.z, sp = armed && off < 10 ? 3.4 : l > 9 ? 2.1 : 1.3; if (l > 0.25) { toward(tx, tz, sp); m.speed = sp; } if (l <= 0.35 || (F.stuck = Math.hypot(m.pos.x - x0, m.pos.z - z0) < sp * dt * 0.3 ? (F.stuck || 0) + dt : 0) > 1.2) { F.there = true; m.speed = 0; } if (armed && off > 11) F.there = true; return; }
  face(Math.atan2(at.x - m.pos.x, at.z - m.pos.z), 4); F.stay -= dt * (armed ? 0.5 : 1); if (F.lineT <= 0) { F.lineT = 5 + R() * 8; if (R() < 0.75) say(m, armed ? pick(['heavens', 'away', 'who']) : pick(AT_BODY), 0.6, lastCam); }
  if (F.stay <= 0) { F.mode = 'return'; F.t = 0; (armed ? (F.b.dead.far ||= new Set()) : F.b.dead.seen).add(m); }   // (kept off by you: they have still to see it, and will when the gun is gone)
}
// a step, unless it would go into a wall (then along it)
function tryMove(m, dx, dz) {
  if (m.post) { m.pos.y = m.post; return; }   // (on a tower)
  const x = m.pos.x + dx, z = m.pos.z + dz;
  if (m.room) {   // (indoors: within the room, on its floor)
    const q = m.room, ex = x - q.x, ez = z - q.z, u = clamp(ex * q.cs - ez * q.sn, -q.hw, q.hw), v = clamp(ex * q.sn + ez * q.cs, -q.hd, q.hd); m.pos.set(q.x + u * q.cs + v * q.sn, q.y, q.z - u * q.sn + v * q.cs); return;
  }
  if (m.fight && HUNTS.test(m.fight.mode) && indoors(x, z, m.pos.y + 0.5, 0.5)) return;   // (never in at a door, open or not, nor through a wall)
  // (somebody already close by a wall, on a stair or a doorstep: out of there any way that no wall stops)
  const y = m.pos.y, tight = townSolid(m.pos.x, m.pos.z), caught = tight && townBlocked(m.pos.x, m.pos.z, y), free = (x, z) => !townSolid(x, z) || tight && (caught || !townBlocked(x, z, y));
  if (free(x, z)) { m.pos.x = x; m.pos.z = z; }
  else if (free(m.pos.x + dx, m.pos.z)) m.pos.x += dx;
  else if (free(m.pos.x, m.pos.z + dz)) m.pos.z += dz;
  m.pos.y = m.g.day || m.bank || m.clerk ? Math.max(gAt(m.pos.x, m.pos.z), townFloor(m.pos.x, m.pos.z, y + 0.5) ?? -1e9) : gAt(m.pos.x, m.pos.z);
}
// in a house where they have no business: out by the nearest way
function putOut(m) { for (let r = 1; r < 14; r += 0.7) for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, x = m.pos.x + Math.sin(a) * r, z = m.pos.z + Math.cos(a) * r; if (!indoors(x, z, m.pos.y + 0.5, 0.8) && !townSolid(x, z)) { m.pos.set(x, gAt(x, z), z); if (m.fight) m.fight.leap = null; return; } } }
function fightStep(m, dt, player, camera) {
  lastCam = camera;
  const F = m.fight; F.t += dt; F.flinch = Math.max(0, F.flinch - dt * 3.5); F.lineT -= dt;
  const dx = player.pos.x - m.pos.x, dz = player.pos.z - m.pos.z, d = Math.hypot(dx, dz);
  const face = (ty, k = 10) => { m.yaw += wrap(ty - m.yaw) * (1 - Math.exp(-k * dt)); };
  const toward = (tx, tz, sp) => { const ex = tx - m.pos.x, ez = tz - m.pos.z, l = Math.hypot(ex, ez); if (l < 1e-3) return l; const st = Math.min(l, sp * dt); tryMove(m, ex / l * st, ez / l * st); face(Math.atan2(ex, ez)); return l; };
  if (!m.room && HUNTS.test(F.mode) && indoors(m.pos.x, m.pos.z, m.pos.y + 0.5)) putOut(m);
  m.speed = 0; F.low = (F.low || 0) + (((F.mode === 'flee' && F.hid || F.mode === 'shoot' && F.duck) && !m.act ? 1 : 0) - (F.low || 0)) * (1 - Math.exp(-6 * dt));
  F.up = (F.up || 0) + ((F.mode === 'aimed' && !m.act ? 1 : 0) - (F.up || 0)) * (1 - Math.exp(-7 * dt));
  if (F.mode === 'dodge') { const v = 3.4; tryMove(m, F.dx * v * dt, F.dz * v * dt); m.speed = v; face(Math.atan2(F.dx, F.dz), 14); if ((F.left -= dt) <= 0) { const J = F.car; if (J && Math.abs(J.speed) > 1 && (F.held = (F.held || 0) + dt) < 5 && Math.hypot(J.pos.x - m.pos.x, J.pos.z - m.pos.z) < 7 && (m.pos.x - J.pos.x) * Math.sin(J.yaw) * Math.sign(J.speed) + (m.pos.z - J.pos.z) * Math.cos(J.yaw) * Math.sign(J.speed) > -2.5) { m.speed = 0; face(Math.atan2(J.pos.x - m.pos.x, J.pos.z - m.pos.z), 6); return; } F.mode = 'return'; F.t = 0; } return; }   // (out of a jeep's way, and there until it has gone by)
  if (F.mode === 'ride') { F.ride(m, dt, player); return; }   // (in a gang's jeep: gangs.js)
  if (F.mode === 'floored') {   // (thrown from a cart or a jeep: they lie there, get up, and what comes of it)
    if (!F.rose) { if (F.t < F.lie) return; F.rose = true; F.end = F.t + (move(m, 'getUp') || 0.4); }
    if (F.t < F.end) return; F.t = 0; F.cx = player.pos.x; F.cz = player.pos.z; if (F.then === 'shoot') drawGun(m); else { F.mode = F.then; F.lineT = 3; if (F.then === 'chase') say(m, pick(['mad', 'blind', 'pay']), 0.95, camera); } return;
  }
  if (F.mode === 'off') {   // (they have had enough of your company)
    if ((F.left -= dt) <= 0) { F.mode = 'return'; F.t = 0; return; } const a = Math.atan2(-dx, -dz) + F.lean; m.speed = 1.4; along(m, F, dt, m.pos.x + Math.sin(a) * 5, m.pos.z + Math.cos(a) * 5, 1.4, toward); return;
  }
  if (F.mode === 'down') { if (!m.pool && F.t > 1.9 && m.dead?.shot) bloodPool(m); return; }   // (dead: they lie where they fell)
  if (m.act && /^hit|dodge|terrified/.test(m.act.name) && !F.leap) { if (m.act.name === 'terrified') face(Math.atan2(dx, dz), 6); return; }   // (taking it, or swaying out of it)
  if (F.mode === 'go') { goStep(m, F, dt, toward); return; } if (F.mode === 'siege') { siegeStep(m, F, dt, player, d, face, toward); return; }
  if (F.mode === 'stalk') { stalkStep(m, F, dt, player, d, toward); return; } if (F.mode === 'shoot') { shootStep(m, F, dt, player, d, face, toward); return; } if (F.mode === 'look') { lookStep(m, F, dt, player, d, face, toward); return; }
  if (F.mode === 'aimed') {   // hands up, facing you, pleading, for as long as you point it at them; then away, or back to what they did
    face(Math.atan2(dx, dz), 6); F.hold -= dt; if (F.lineT <= 0) { F.lineT = 3 + R() * 2.5; say(m, F.said ? pick(PLEAS) : pick(['sorry', 'dont', 'dont', 'easy']), 0.95, camera); F.said = true; }
    if (F.draws && F.t > F.draws) { drawGun(m); return; } if (F.hold <= 0) { F.t = m.room || R() < 0.3 ? 9 : 2 + R() * 3; F.mode = 'flee'; F.lineT = 1 + R() * 2; } return;
  }
  const inside = Math.hypot(player.pos.x - F.cx, player.pos.z - F.cz) < F.r && !player.knockedOut && !safe(m, player);
  if (F.mode === 'chase') {
    if (!inside) { F.mode = 'return'; F.guard = 0; F.p = -1; if (R() < 0.6) say(m, 'goaway', 0.9, camera); return; }
    if (F.lineT <= 0) { F.lineT = 4 + R() * 4; say(m, d > 4 ? 'running' : pick(['take', 'more', 'comeon']), 0.8, camera); }
    if (d > 0.85 && F.p < 0) {   // after them: running if far, closing in if near
      const sp = (d > 3 ? 4.3 : 1.8) * (lame(m) ? 0.55 : 1); toward(player.pos.x, player.pos.z, sp); m.speed = sp;
      F.guard += ((d < 3 ? 1 : 0) - F.guard) * (1 - Math.exp(-6 * dt));
    } else {
      face(Math.atan2(dx, dz), 12); F.guard += (1 - F.guard) * (1 - Math.exp(-8 * dt));
      F.cool -= dt;
      if (F.cool <= 0 && F.p < 0 && !player.drive && !player.mount) {
        F.p = 0; F.side = F.side === 'R' ? 'L' : 'R'; F.cool = 0.9 + R() * 0.8;
        if (hasMoves(m.body)) { const name = R() < 0.6 ? 'punchCross' : 'punchHook'; F.pLen = move(m, name); F.strike = moveHitAt(name); F.wh = F.strike - 0.12; }
        else { F.pLen = PUNCH_T; F.strike = STRIKE_T; F.wh = 0; }
      }
    }
    if (F.p >= 0) {
      const p0 = F.p; F.p += dt;
      if (p0 < F.wh && F.p >= F.wh) punchWhoosh(0.06, panOf(m, camera));
      if (p0 < F.strike && F.p >= F.strike && d < 1.4 && Math.abs(player.pos.y - m.pos.y) < 1.2 && !player.drive && !player.mount) people.onAttack?.(m, 6 + R() * 4);
      if (F.p > F.pLen) F.p = -1;
    }
  } else if (F.mode === 'flee') {
    F.guard = 0;
    if (m.room) { F.up = Math.max(F.up, 0.9); face(Math.atan2(dx, dz), 5); if (F.lineT <= 0) { F.lineT = 4 + R() * 3; say(m, pick(['help', 'sorry', 'takeit']), 0.8, camera); } if (F.t > 7) F.mode = 'return'; return; }   // (nowhere to run to: hands up where they stand)
    fleeStep(m, F, dt, player, d, face, toward, camera);
  } else if (F.mode === 'away') awayStep(m, F, dt, player, d, toward, camera);
  else if (m.scar && !m.room && !m.grudge && !share.on) { F.mode = 'away'; F.t = 0; F.plan = undefined; F.stuck = 0; F.guard = 0; F.p = -1; F.src = null; }   // (one you hurt does not go back to what they were doing)
  else {   // back to where they were, and on with their day
    F.guard = Math.max(0, F.guard - dt * 2); F.p = -1;
    if ((F.rest = (F.rest || 0) - dt) > 0) { m.speed = 0; return; }   // (no way through just now: they stand, and try again)
    const l = along(m, F, dt, F.home.x, F.home.z, 1.4, toward); m.speed = 1.4; if (noWay(m, F, dt, 1.4) && (F.stops = (F.stops || 0) + 1) > 2) { F.rest = 2.5 + R() * 3; F.off = 0; F.stops = 1; m.speed = 0; if ((F.tries = (F.tries || 0) + 1) > 3 && !m.room && m.fx) { m.fx.x = F.home.x = m.pos.x; m.fx.z = F.home.z = m.pos.z; } }
    if (m.room || (F.far = l < (F.best ?? 1e9) - 0.05 ? 0 : (F.far || 0) + dt) > 5) F.t += 1e3; F.best = Math.min(F.best ?? 1e9, l); if (l < 0.4 || (F.t > 1e3 && (m.room || m.dist > 25))) { m.speed = 0; m.yaw = F.home.yaw; m.fight = null; m.lookAt = null; if (m.seatWas) { m.seat = m.seatWas; m.seatWas = null; } }
  }
}
// Running for it: indoors if there is a door to be had, else behind something, else simply away; round what is in the way, and over
// what is low enough. Behind it they crouch, and wait; found there, they are off again.
function along(m, F, dt, x, z, sp, toward) {
  const want = Math.atan2(x - m.pos.x, z - m.pos.z); if (m.dist < 60 && (F.lookT = (F.lookT || 0) + dt) > 0.07) { going = m; F.off = goRound(F.way ||= {}, { x: m.pos.x, y: m.pos.y, z: m.pos.z, r: 0.27, speed: sp, leap: true, leapTo: 1.1 }, want, F.lookT); going = null; F.lookT = 0; }
  const a = want + (F.off || 0), l = Math.hypot(x - m.pos.x, z - m.pos.z), r = Math.min(l, 2); toward(m.pos.x + Math.sin(a) * r, m.pos.z + Math.cos(a) * r, sp); return l;
}
// over a wall or a fence: on the way (true), and whether there is one to be got over
function leaping(m, F, dt, sp) {
  const V = F.leap; if (!V) return false; V.t += dt; const k = Math.min(1, V.t / V.T); m.pos.x = lerp(V.x0, V.x, k); m.pos.z = lerp(V.z0, V.z, k); m.pos.y = lerp(V.y0, V.y, k) + Math.sin(k * Math.PI) * Math.max(0.12, V.top - Math.max(V.y0, V.y) - 0.42); m.speed = sp; if (k >= 1) { F.leap = null; m.pos.y = hAt(m.pos.x, m.pos.z); } return true;
}
function leapAt(m, F, yaw) {
  const V = leapOver(m, Math.sin(yaw), Math.cos(yaw)); if (!V) return false; F.leap = { ...V, x0: m.pos.x, z0: m.pos.z, y0: m.pos.y, t: 0, T: Math.max(0.62, V.s / 4.2) }; F.stuck = 0; m.act = null; move(m, 'vault'); m.act.t = F.leap.T; people.leaps = (people.leaps || 0) + 1; return true;
}
// (shuffling to and fro in a corner is no better than standing still)
function noWay(m, F, dt, sp) { const A = F.was0 ||= { x: m.pos.x, z: m.pos.z, t: 0 }; if ((A.t += dt) < 0.9) return false; const l = Math.hypot(m.pos.x - A.x, m.pos.z - A.z); A.x = m.pos.x; A.z = m.pos.z; A.t = 0; return l < sp * 0.22; }
function fleeStep(m, F, dt, player, d, face, toward, camera) {
  const S = F.src || player.pos, sd = Math.hypot(S.x - m.pos.x, S.z - m.pos.z), hurt = lame(m), sp = (m.role === 'child' ? 3.6 : 4.5) * (hurt ? 0.55 : 1);
  if (F.lineT <= 0) { F.lineT = (F.hid ? 6 : 3) + R() * 4; say(m, F.first || (m.role === 'child' ? 'mama' : F.hid ? pick(['nothing', 'heavens', 'family']) : hurt ? pick(['leg', 'help', 'doctor']) : pick(['help', 'run', 'scream', 'somebody'])), F.hid ? 0.5 : 0.95, camera); F.first = null; }
  if (leaping(m, F, dt, sp)) return;
  if (F.plan === undefined) { F.plan = null; F.hid = false; F.scan = 0; const door = !share.on && m.g.kind !== 'trek' && R() < 0.65 ? doorNear(m, S) : null; if (door) { F.plan = { door, x: door.x, z: door.z }; if (R() < 0.4) F.first ||= 'inside'; } else if (R() < 0.15) F.scan = 32; }   // (and some only run)
  if (!F.plan && F.scan < 32 && F.t > -2.6) for (let i = 0; i < 2 && F.scan < 32 && !F.plan; i++) { const c = coverAt(m, S.y == null ? { x: S.x, z: S.z } : S, F.scan++); if (c) F.plan = c; }
  if (F.hid) {
    face(Math.atan2(S.x - m.pos.x, S.z - m.pos.z), 5); F.hidT -= dt; if (d < 5 && player.speed > 0.4 || d < 3.2) { F.hid = false; F.plan = null; F.scan = 32; F.src = null; F.t = 2; F.first = 'dont'; F.lineT = 0; } else if (F.hidT <= 0) { F.hid = false; F.mode = 'return'; } return;
  }
  if (!F.plan && (d > 42 || F.t > 11)) { F.mode = 'return'; return; }
  const P = F.plan, x0 = m.pos.x, z0 = m.pos.z; let l = 9; m.speed = sp;
  if (P) l = along(m, F, dt, P.x, P.z, sp, toward); else { const a = Math.atan2(m.pos.x - S.x, m.pos.z - S.z) + ((m.seed % 9) - 4) * 0.09; along(m, F, dt, m.pos.x + Math.sin(a) * 4, m.pos.z + Math.cos(a) * 4, sp, toward); }
  if (P && l < (P.door ? 1.3 : 0.5)) { if (P.door) goIn(m, F, P.door); else { F.hid = true; F.hidT = 9 + R() * 12; m.speed = 0; } return; }
  // hardly getting on: over it, if it can be got over; else another idea
  F.stuck = Math.hypot(m.pos.x - x0, m.pos.z - z0) < sp * dt * 0.45 ? (F.stuck || 0) + dt : Math.max(0, (F.stuck || 0) - dt);
  if (noWay(m, F, dt, sp)) F.stuck = 1;
  if ((F.leapT = (F.leapT || 0) - dt) <= 0 && !hurt && m.role !== 'child' && m.body.clips.vault) { F.leapT = F.stuck > 0.05 ? 0.1 : 0.3; if (leapAt(m, F, m.yaw)) return; }
  if (P?.door && l < 2.9 && F.stuck > 0.25) { goIn(m, F, P.door); return; }   // (at the steps, or behind somebody who is going in as well: near enough)
  if (F.stuck > 0.9 && P) { F.stuck = 0; F.plan = null; F.scan = 0; return; }   // (no way there: somewhere to hide instead, still away from the shot)
  if (F.stuck > 0.9) { F.stuck = 0; F.plan = null; F.scan = F.scan >= 32 ? 0 : 32; F.src = { x: m.pos.x + Math.sin(m.yaw + R() - 0.5), y: undefined, z: m.pos.z + Math.cos(m.yaw + R() - 0.5) }; }
}
// in at a door, and it is shut behind them: not seen again until it has been quiet for a while
function goIn(m, F, o) {
  o.d.target = 1; o.d.wait = 0; const at = { f: { x: o.x, y: o.h.floor, z: o.z }, dy: 1 }; doorSound(false, 0.45, at); setTimeout(() => { if (!o.h.within) { o.d.target = 0; doorSound(true, 0.6, at); } }, 700);
  m.hid = { till: m.scar ? longIn() : clock + 50 + R() * 90, x: o.x, z: o.z, home: F.home }; m.pos.set(o.x, hAt(o.x, o.z), o.z); m.speed = 0; m.act = null; m.fight = null; if (m.body) release(m); people.hidden = (people.hidden || 0) + 1;
}
// One whom you hurt: off home, or to any house that will have them; out in the country, away and out of sight. They run while you are
// near and walk, or limp, when you are not; and stay in for a good while.
const SCAR = 3;   // (days they remember it)
function awayStep(m, F, dt, player, d, toward, camera) {
  const hurt = lame(m), sp = (d < 26 ? 4.5 : 2.6) * (hurt ? 0.55 : 1); if (F.lineT <= 0) { F.lineT = 5 + R() * 5; if (d < 30) say(m, F.first || (hurt ? pick(['leg', 'help', 'doctor']) : pick(['help', 'somebody'])), 0.9, camera); F.first = null; }
  if (leaping(m, F, dt, sp)) return; if (F.plan === undefined) { const door = m.g.kind === 'trek' ? null : doorNear(m, player.pos, 110, F.t > 5, F.bad); F.plan = door ? { door, x: door.x, z: door.z } : null; F.again = 2.5; }
  if (!F.plan && (F.again -= dt) <= 0) F.plan = undefined;   // (none to be had this way: further on there may be)
  if (F.t > 5 && d > 24 && unseen(m.pos.x, m.pos.z, player) && (!F.plan || F.t > 30)) { gone(m, F); return; }
  const P = F.plan, x0 = m.pos.x, z0 = m.pos.z; let l = 9; m.speed = sp;
  if (P) l = along(m, F, dt, P.x, P.z, sp, toward); else { F.off0 ??= ((m.seed % 9) - 4) * 0.09; const a = Math.atan2(m.pos.x - player.pos.x, m.pos.z - player.pos.z) + F.off0; along(m, F, dt, m.pos.x + Math.sin(a) * 4, m.pos.z + Math.cos(a) * 4, sp, toward); }
  F.stuck = Math.hypot(m.pos.x - x0, m.pos.z - z0) < sp * dt * 0.45 ? (F.stuck || 0) + dt : Math.max(0, (F.stuck || 0) - dt);
  if (noWay(m, F, dt, sp)) F.stuck = 1;
  if (P && (l < 1.3 || l < 2.9 && F.stuck > 0.25)) { goIn(m, F, P.door); return; }
  if ((F.leapT = (F.leapT || 0) - dt) <= 0 && !hurt && m.body.clips.vault) { F.leapT = F.stuck > 0.05 ? 0.1 : 0.3; if (leapAt(m, F, m.yaw)) return; }
  if (F.stuck > 0.9) { F.stuck = 0; if (P) (F.bad ||= new Set()).add(P.door.h); F.plan = null; F.again = 1.6; F.off0 = (F.off0 > 0 ? -1 : 1) * (0.6 + R() * 1.4); }
}
const longIn = () => clock + 200 + R() * 260;
function gone(m, F) { m.hid = { till: longIn(), x: m.pos.x, z: m.pos.z, home: F.home }; m.speed = 0; m.act = m.fight = m.lookAt = null; if (m.body) release(m); }
// You again: they know you. The dangerous stand their ground (bristle); the rest are off before you can say a word, or put up their hands
// if there is nowhere to go.
function shy(m, dt, player) {
  if (!mine(m.g) || m.lent || fierce(m) && !m.room || player.knockedOut) return; const seen = m.dist < (player.gunOut ? 18 : 12) && Math.abs(player.pos.y - m.pos.y) < 4; m.shyT = seen ? (m.shyT || 0) + dt : 0; if (m.shyT < 0.4) return; m.shyT = -4;
  if (m.room) { cower(m, player); return; } newFight(m, share.on ? 'flee' : 'away', player, { lineT: 0.05, first: pick(m.scar.gun || player.gunOut ? ['dont', 'help', 'scream', 'run'] : ['help', 'scream', 'somebody']) }); if (hasMoves(m.body) && R() < 0.35) move(m, 'terrified', 2.2); people.shied = (people.shied || 0) + 1;
}
/** hands up, and pleading: somebody you have hurt, who cannot get away from you */
export function cower(m, player) { if (!m.fight) newFight(m, 'aimed', player, { hold: 5, said: true }); }
part('scars', { get: () => people.list.filter(m => m.scar && !m.dead && !m.lent && m.nid != null).map(m => [m.nid, m.scar.day, m.scar.gun ? 1 : 0]), set: l => { for (const m of people.list) m.scar = null; for (const [nid, day, gun] of Array.isArray(l) ? l : []) { const m = byNid(nid); if (m) m.scar = { day, gun: !!gun }; } } });
// (out again, and back to where they were; or there already, if nobody can see)
function comeOut(player) {
  for (const m of people.list) { const H = m.hid; if (!H || clock < H.till) continue;
    // (one whom you hurt is simply there again, when nobody is looking)
    if (m.scar) { let x = m.fx?.x, z = m.fx?.z; if (m.g.route) { m.g.route.at(m.g.s, _o); x = _o.x; z = _o.z; } if (!unseen(H.x, H.z, player) || !unseen(x, z, player)) { H.till = clock + 4; continue; } m.hid = null; m.placed = false; if (m.seatWas) { m.seat = m.seatWas; m.seatWas = null; } continue; }
    if (Math.hypot(H.x - player.pos.x, H.z - player.pos.z) < 14 && (player.gunOut || clock - shotAt < 30)) { H.till = clock + 12; continue; } m.hid = null; m.placed = true; if (m.g.kind === 'dead') continue; m.fight = { mode: 'return', hp: m.hurt?.hp ?? toughness(m), home: H.home, cx: H.x, cz: H.z, r: FIGHT_R, guard: 0, p: -1, side: 'R', cool: 1, flinch: 0, t: 0, lineT: 9, fall: 0 }; }
}
// One of the dangerous ones does not care to have a gun waved about near them: a warning, and then theirs is out as well.
function bristle(m, dt, player) {
  if (!(player.gunOut || m.scar) || m.dist > 9 || m.room || !mine(m.g)) { m.brs = Math.max(0, (m.brs || 0) - dt); return; } const b = m.brs || 0; m.brs = b + dt; m.turnTo = { x: player.pos.x, z: player.pos.z, t: 0.5 };
  if (b < 1.2 && m.brs >= 1.2) { say(m, pick(['warn', 'putaway']), 0.95, lastCam); showWords(m, 'Walk away. I won\u2019t say it twice.', 3); } if (m.brs > 5) { m.brs = 0; newFight(m, 'aimed', player); drawGun(m); }
}
// your jeep running into people: knocked down if it was fast
// a jeep coming at them, near and fast: out of its way, sideways, and a word after it
// somebody comes at them at a run, or against them: they start back a step, turn, and say so
function jostled(m, dt, player) {
  m.jostT = Math.max(0, (m.jostT || 0) - dt); if (m.jostT > 0 || player.drive || player.mount || m.cast || m.own || player.speed < 0.8 || Math.abs(player.pos.y - m.pos.y) > 1.2 || people.talking === m) return;
  const dx = m.pos.x - player.pos.x, dz = m.pos.z - player.pos.z, d = Math.hypot(dx, dz) || 1, on = (dx * pace.x + dz * pace.z) / d; if (!(d < 0.62 && on > 0.5 || d < 2.1 && player.speed > 3.4 && on > 2.8)) return;
  m.jostT = 5; people.jostled = (people.jostled || 0) + 1; m.body.be?.react('startle', d < 0.62 ? 1 : 0.7); if (R() < 0.85) { const w = m.army ? pick(['Watch yourself.', 'Hands where I can see them.']) : m.gang ? pick(['Watch it.', 'You want trouble?', 'Do that again. Go on.']) : m.role === 'child' ? pick(['Hey!', 'You nearly knocked me over!']) : pick(['Mind where you are going!', 'Steady!', 'Careful, now!', 'Oh! You gave me a start.', 'What is the hurry?']); showWords(m, w, 2.4); }
  const x = dx / d * 0.5, z = dz / d * 0.5; if (m.g.kind === 'fixed' && !m.aside && !m.seat && !m.room && !m.job && !townSolid(m.pos.x + x, m.pos.z + z) && mine(m.g)) m.aside = { x, z };
}
/** the horn: heads turn, and whoever stands before the jeep goes aside */
export function heedHorn(j) { for (const m of people.list) if (m.body && !m.dead && !m.fight && !m.seated && !m.room && !m.army) { const d = Math.hypot(m.pos.x - j.pos.x, m.pos.z - j.pos.z); if (d < 16 && d > 1) { m.body.be?.react('startle', 0.5); if (d < 8 && mine(m.g)) { const s = Math.sin(j.yaw), c = Math.cos(j.yaw), dx = m.pos.x - j.pos.x, dz = m.pos.z - j.pos.z, f = dx * s + dz * c, u = dx * c - dz * s; if (f > 0 && Math.abs(u) < 1.6) { const k = Math.sign(u || 1); newFight(m, 'dodge', { pos: j.pos }, { dx: c * k, dz: -s * k, left: 0.5, car: j }); } } } } }
function stepClear(m, dt) {
  for (const j of people.cars) {
    const v = Math.abs(j.speed); if (v < 2.5) continue; const sg = Math.sign(j.speed), s = Math.sin(j.yaw) * sg, c = Math.cos(j.yaw) * sg, dx = m.pos.x - j.pos.x, dz = m.pos.z - j.pos.z, f = dx * s + dz * c, u = dx * c - dz * s;
    if (f < 0 || f > 2 + v * 1.3 || Math.abs(u) > (j.wide ?? 1.7) || Math.abs(m.pos.y - j.pos.y) > 2) continue;
    if (!mine(m.g)) continue; let side = Math.sign(u || (m.seed % 2 ? 1 : -1)); if (townSolid(m.pos.x + c * side * 1.5, m.pos.z - s * side * 1.5) && !townSolid(m.pos.x - c * side * 1.5, m.pos.z + s * side * 1.5)) side = -side; newFight(m, 'dodge', { pos: j.pos }, { dx: c * side, dz: -s * side, left: 0.75 + R() * 0.25, car: j, ...(m.fight ? { home: m.fight.home } : {}) }); people.stepped = (people.stepped || 0) + 1; if (R() < 0.5) say(m, pick(['watch', 'blind', 'mad']), 0.85, lastCam); return;
  }
}
// (somebody who lies there dead, near you, does not go because the living are many)
const lies = m => (m.dead && m.dist < 30 ? 1 : 0);
export function jeepHits(j, touches) {
  if (Math.abs(j.speed) < 2.5) return;
  for (const m of people.list) if (m.body && !m.dead && m.seated?.j !== j && touches(j, m.pos.x, m.pos.z, 0.25) && Math.abs(m.pos.y - j.pos.y) < 2) hitPerson(m, Math.abs(j.speed) * 9, { x: j.pos.x, z: j.pos.z }, 'car');
}

/* ---------- greetings ---------- */
const hour = () => sky.tod;
function greetLine(m, player) {
  const h = hour(), trek = m.role === 'hiker';
  const time = h < 11.5 ? 'Good morning!' : h > 17 ? 'Good evening!' : 'Hello!';
  const A = {
    hiker: ['Hello there!', time, m.g.dir > 0 ? 'Up we go!' : 'Almost down!'],
    town: ['Good day to you!', time, 'Hello there!'],
    village: ['Welcome, friend.', time, 'Good day to you!'],
    porter: ['Good day to you!', time],
    child: ['Hello! Hello!', 'Bye bye!', 'Hi!'],
  }[m.role] || [time];
  if (trek && player.speed > 0.5 && m.g.dir < 0) A.push('Keep going, it\u2019s worth it!');
  return pick(A);
}
let playerF = false;
export const setPlayerGender = f => { playerF = f; };
const playerIsF = () => playerF;   // (the children say sister or brother)
export const showWords = (m, text, secs) => bubble(m, text, secs);
function bubble(m, text, secs = 3) {
  if (!bubbles) {
    const hud = document.getElementById('hud') || document.body;
    bubbles = Array.from({ length: 3 }, () => { const d = document.createElement('div'); d.className = 'bubble'; d.hidden = true; hud.appendChild(d); return { el: d, m: null, t: 0 }; });
  }
  const b = bubbles.find(b => !b.m) || bubbles.reduce((a, c) => (a.t < c.t ? a : c));
  b.m = m; b.t = secs; b.el.textContent = text; b.el.hidden = false;
}
const _v = new THREE.Vector3();
function updateBubbles(dt, camera) {
  if (!bubbles) return;
  for (const b of bubbles) {
    if (!b.m) continue;
    b.t -= dt;
    if (b.t <= 0 || !b.m.body) { b.m = null; b.el.hidden = true; continue; }
    _v.copy(b.m.pos); _v.y += b.m.clip === 'sit' && !b.m.speed ? 1.55 : b.m.role === 'child' ? 1.55 : 2.05; _v.project(camera);
    if (_v.z > 1 || Math.abs(_v.x) > 1.1 || Math.abs(_v.y) > 1.1) { b.el.style.opacity = 0; continue; }
    b.el.style.opacity = Math.min(1, b.t * 2.5);
    b.el.style.left = ((_v.x + 1) / 2 * innerWidth) + 'px'; b.el.style.top = ((1 - _v.y) / 2 * innerHeight) + 'px';
  }
}

/* ---------- talking (E) ---------- */
let panel = null, lines = [], li = 0, playerRef = null;
const km = m => m >= 950 ? (m / 1000).toFixed(1).replace(/\.0$/, '') + ' km' : Math.max(50, Math.round(m / 50) * 50) + ' m';
function makeLines(m) {
  const h = hour(), w = weather.to, wet = weather.l.rain > 0.2 || /rain|storm/.test(w), snow = weather.l.snow > 0.2 || /snow/.test(w), fog = weather.l.fog > 0.3 || /fog|mist/.test(w);
  const L = [];
  const own = wordsOf(m, { h, wet, snow, fog, pick }); if (own) return own;   // (soldiers, gang men, the villages far out: words.js)
  if (m.job) { L.push(...JOB_WORDS[m.job], pick(['Well, this won\u2019t do itself. Good day!', 'Right. Back to it.'])); return L; }
  if (m.role === 'hiker') {
    const g = m.g, r = g.route, left = Math.max(0, r.len - g.s), up = climbLeft(r, g.s), top = place(r.top) || 'the top';
    const first = g.members.length > 1 ? 'we' : 'I', our = g.members.length > 1 ? 'Our' : 'My';
    if (g.state === 'summit') L.push(pick([`We made it! ${top}, finally.`, 'Look at those peaks! Worth every step.']), 'The snow peaks are clearest in the morning, before the clouds come up from the valleys.');
    else if (g.dir > 0) L.push(pick([`Hello! I'm ${m.name}, from ${m.from}. ${first === 'we' ? 'We are' : 'I am'} going up to ${top}.`, `Hi! ${m.name}, from ${m.from}. Heading up to ${top} too?`]),
      left > 60 ? `From here it's about ${km(left)} to the top, and ${Math.round(up / 10) * 10} m more of climbing.` : 'The top is just there. Nearly done!',
      left < 400 ? 'The view from the top is unreal. Keep going.' : up > 300 ? 'The last part is steep. Go slow, small steps, and drink water.' : 'Steady pace. The mountain is not going anywhere.');
    else L.push(pick([`Hello! We've just come down from ${top}.`, `Hi! ${m.name}, from ${m.from}. Coming down from ${top}.`]),
      `If you're going up: about ${km(left)} more to the top from here, ${Math.round(up / 10) * 10} m of climb.`, 'Save some energy for the way down. It is harder on the knees than going up!');
    if (g.state === 'stall' || r.stops?.some(s => s.kind === 'stall')) L.push('There is a tea stall on the way. Hot noodles and tea up here taste like the best thing in the world.');
    if (snow) L.push('There is snow higher up. Careful on the ridge, it gets slippery.');
    else if (wet) L.push('The stones get slippery in the rain. Take it easy.');
    else if (fog) L.push('The clouds are coming in. Stay on the trail, it is easy to lose in the fog.');
    if (h > 15.5 && g.dir > 0) L.push('It gets dark quickly in the hills. Don\u2019t stay up there too long.');
    if (R() < 0.6) L.push(pick([`A dog from ${place('Sankri')} walked with ${first === 'we' ? 'us' : 'me'} half the way, then just wandered off on its own!`, 'The village dogs know the trail better than the guides. One showed us the way for an hour.']));
    L.push(pick(['Well, see you around! Enjoy the walk.', 'All the best! Take your time up there.', `${our} legs say rest, but the peaks say go. Bye!`]));
  } else if (m.role === 'child') {
    const bd = playerIsF() ? 'sister' : 'brother';
    L.push(`Hello, big ${bd}! My name is ${m.name}.`, pick(['Is that your bag? What is in it?', 'Are you going up the mountain? I went up with my papa once!', 'Do you have a toffee? ...No? All right.']), 'Bye bye!');
  } else if (m.role === 'porter') {
    L.push('Good day! This load is for the camp up the trail.', 'I go up and down two, three times a week. The mountain is my office!', 'Follow the stone steps past the village. And keep a stick, it helps on the snow.', 'Well, I must be going. Safe journey!');
  } else if (m.where === 'Wrenfield') {
    L.push(pick([`Welcome to ${place('Wrenfield')}. Market days are best, but any day will do.`, `Good day, I'm ${m.name}. You came down off the high road? Then you are hungry.`, 'The meadows flood in spring. The rest of the year, there is no better ground.']));
    L.push(pick([`${SHOP_KINDS.bakery.name} bake twice a day. Go when you smell it.`, `If you hunt, ${SHOP_KINDS.butcher.name} will pay you fairly for the meat.`, 'The carts come through most mornings. Slow, but they get here.', 'Watch your purse and your tongue on the square. Some people here do not forget.']));
    if (h > 19 || h < 5) L.push('Late to be out. The river mist gets into your bones.'); L.push('Mind how you go.');
  } else if (m.where === 'Blackthorn') {
    L.push(pick([`You found ${place('Blackthorn')}, then. Not many do.`, 'One road in, and the same road out. We like it so.', `I'm ${m.name}. You passed the old house? And you did not stop. Wise.`]));
    L.push(pick(['We cut timber, we keep goats, and we ask no questions.', `${SHOP_KINDS.gunsmith.name}, by the road. Guns and bullets. He asks no questions either.`, 'There was light in the windows of the old house again last night. Nobody lives there.', `${SHOP_KINDS.kirana2.name} has lamp oil and rope. You will want both up here.`, 'Do not raise a hand to anyone here. You would not be fighting only one of them.']));
    if (h > 19 || h < 5) L.push('Do not take the road down in the dark. Not past that house.'); L.push('Go well, stranger.');
  } else if (m.where === 'Cedarfell') {
    L.push(pick([`This is ${place('Cedarfell')}. Forest on one side, ${place('Naina Peak')} on the other, and us in between.`, `I'm ${m.name}. You can smell the cedar, can't you? You stop noticing after a year.`, 'Quiet place, this. You can hear a cart half an hour before it gets here.']));
    L.push(pick(['The butcher buys whatever you bring out of the forest. Pays fairly, too.', 'My grandfather built half these roofs. The other half fell in.', `When the snow comes off ${place('Naina Peak')}, the road goes under for a week.`, 'There are people here who smile at you and count your money. You will not know which ones.']));
    if (h > 19 || h < 5) L.push('Stay on the road after dark. The trees all look alike.'); L.push('Safe road to you.');
  } else if (m.where === 'Sankri' || m.role === 'village') {
    L.push(pick([`Good day! Going up ${place('Kedarkantha')}?`, 'Welcome! Come for the climb?']), 'The trail starts just above the village. Follow the stone steps, then the path through the forest.');
    L.push(`Eat at ${SHOP_KINDS.dhaba.name} before you climb. Lentils and rice, butter on top. It will carry you to the top.`);
    L.push('Our dogs will walk up with you. They know the way better than anyone. Then one day, they just turn around and come home!');
    if (snow) L.push('With this snow, wear good shoes. And go slow above the meadows.'); else if (h > 16) L.push('It is late to start up now. Stay the night, go early in the morning.');
    L.push('The mountain keep you. Have a good climb!');
  } else if (m.where === 'Meghtal' || m.where === 'Meghtal Road') {
    L.push(pick([`Hello! You came all the way up? Welcome to ${place('Meghtal')}.`, `Good day, I'm ${m.name}. Up here we live above the clouds!`, 'Hello! The road up is frightening the first time, isn\u2019t it? You get used to it.']));
    L.push(pick([`${SHOP_KINDS.momos.name} on ${place('The Mall')} has the best dumplings in the hills. Ask for the red sauce.`, `Have a coffee at ${SHOP_KINDS.cafe.name}. Sit by the window, watch the clouds come over the lake.`, `If your hair wants cutting, go and see ${SHOP_KINDS.barber.name}. He talks, but he cuts straight.`, `Try the rhododendron juice at ${SHOP_KINDS.fruits.name}. The flowers come from the forest above the town.`]));
    L.push(pick([`In the morning the clouds sit on ${place('Megh Tal')} like a blanket. That is why it has the name.`, `Walk the whole of ${place('The Mall')}, from the gate to ${place('The Flats')}. Every lamp along the lake is lit at dusk.`, `${place('Nainital')}? Down there, far below. Here it is quieter, and colder.`]));
    if (snow) L.push('With snow the road down closes some days. Drive slowly on the bends.'); else if (h > 19 || h < 5) L.push('At night the road down is pitch dark. Keep your headlights on, and go slow on the bends.'); else if (fog) L.push('In this fog, stay on the inside of the road. The drop on the other side is very deep.');
    L.push('Well, enjoy the hills!');
  } else if (m.where === 'road') {
    L.push(pick(['Hello! Walking all the way? Good, good.', 'Good day. Long walk, but the views are worth it.']), 'Keep to the edge of the road. The buses take the bends fast.',
      pick([`${place('Nainital')} is up that way. ${place('Sankri')}, and the mountain, the other way.`, `The junction has the bus shelter. The bus for ${place('city')} goes in the morning.`]), 'Take care, now!');
  } else {
    L.push(pick([`Hello! First time in ${place('Nainital')}?`, `Good day. I'm ${m.name}. Come for the hills?`]));
    L.push(pick([`Try the honey fritters at ${SHOP_KINDS.mithai.name}. Hot in the morning, and the fudge is famous.`, `The tea at the stall by the square is the best in town. Ask for it strong.`, `Shot something up on the hill? ${SHOP_KINDS.butcher.name} will give you a fair price for it.`, `It gets cold after sunset. ${SHOP_KINDS.tailor.name} has good coats, off the rail.`]));
    L.push(pick(['Take a boat out on the lake from the jetty. In the evening it is beautiful.', 'Walk up to Snow View in the morning. On a clear day you can see the whole range.']));
    if (wet) L.push('This rain will pass. Up here it always does.'); else if (h > 19 || h < 5) L.push('Late for a walk! Careful on the road in the dark.'); else if (!fog) L.push('Such a clear day today. Enjoy it!');
    L.push('Well, I must be off. Enjoy it!');
  }
  return L;
}
function climbLeft(r, s) { let up = 0; for (let i = 1; i < r.p.length; i++) if (r.c[i] > s) up += Math.max(0, r.p[i][2] - r.p[i - 1][2]); return up; }
function buildPanel() {
  panel = document.createElement('div'); panel.id = 'talk'; panel.className = 'glass'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-live', 'polite'); panel.hidden = true;
  (document.getElementById('hud') || document.body).appendChild(panel);
  panel.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a === 'bye') endTalk(); else nextLine(); });
}
function renderTalk() {
  const m = people.talking, sub = m.role === 'hiker' ? `Hiker from ${m.from} \u00b7 ${m.g.dir > 0 && m.g.state !== 'summit' ? 'going up' : 'coming down'}` : m.role === 'porter' ? 'Porter \u00b7 ' + place('Sankri') : m.bank ? 'Guard of the bank' : m.clerk ? 'Clerk of the bank' : m.army ? 'Soldier' : m.role === 'child' ? place(m.where === 'road' ? 'Nainital' : m.where) : m.where === 'road' ? 'On the road' : place(m.where);
  const last = li >= lines.length - 1;
  panel.innerHTML = `<header><b>${m.name}</b><small>${sub}</small></header><p>${lines[li]}</p><footer><button data-a="next"><kbd>E</kbd> ${last ? 'Bye' : 'Next'}</button>${last ? '' : '<button data-a="bye"><kbd>Esc</kbd> Bye</button>'}<span>${li + 1}/${lines.length}</span></footer>`;
}
function onKey(e) {
  if (!people.talking || e.target.tagName === 'INPUT') return;
  if (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') nextLine();
  else if (e.code === 'Escape' || e.code === 'KeyQ') endTalk();
  else if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) { endTalk(); return; }
  else return;
  e.preventDefault(); e.stopImmediatePropagation();
}
/* ---------- the story's people (src/story): placed by it, always given a body, and E goes to it ---------- */
// who: one of characters/cast.js ('wife', 'daughter'): their body, their manner and their voice; else id, and a profile if any
export function castPerson({ who, id, profile, name, x, z, yaw = 0, rest = 'idle', role = 'village', label, onTalk }) {
  const C = CAST[who]; if (C) { id = 'cast:' + who; profile = C.profile; if (PROFILES[profile].child) role = 'child'; }
  const g = group('fixed', null, { where: 'story' }), info = PEOPLE.find(p => p.id === (C ? C.body.avatar : id)) || { id, g: PROFILES[profile]?.g || 'm', role };
  const m = { id, info, role, where: 'story', name, label, from: '', g, k: 0, pos: new THREE.Vector3(x, hAt(x, z), z), yaw, tyaw: 0, speed: 0, clip: rest, rest, body: null, mixer: null, acts: null, cur: '', dist: 1e9, greetT: -1e9, mixT: 0, shadow: null, seed: people.list.length * 97, cast: true, onTalk, fx: { x, z, yaw }, who: C ? who : null, profile: PROFILES[profile] ? profile : null };
  m.gait = null; g.members.push(m); people.list.push(m);
  if (!bodies[id] && clips) bodyOf(id).then(b => { bodies[id] = b; }).catch(e => console.warn('cast', id, e));
  return m;
}
// Somebody of another file's for a while: a shopkeeper, when a gun is pointed at them or a shot goes off. Their body is taken as it
// stands and does what anybody's does; given back when it is over. o: { root, id, floor, x, z, yaw, room, back(new) }
export function lend(o) {
  if (!clips) return null; let hip = 0.9; o.root.traverse(q => { if (q.name === 'Bip01') hip = q.position.y; }); const g = group('fixed', null, { where: 'shop' }), info = { id: o.id, g: o.g || 'm', role: 'town' };
  const m = { id: o.id, info, role: 'town', where: 'shop', name: '', from: '', g, k: 0, pos: new THREE.Vector3(o.x, o.floor, o.z), yaw: o.yaw, tyaw: 0, speed: 0, clip: 'idle', rest: 'idle', body: null, mixer: null, acts: null, cur: '', dist: 0, greetT: 1e9, mixT: 0, shadow: null, seed: 3 + people.list.length * 31, fx: { x: o.x, z: o.z, yaw: o.yaw }, gait: null, lent: o, room: { ...o.room, y: o.floor }, calm: 0 };
  m.own = (m, dt) => { m.speed = 0; if (!m.fight && (m.calm += dt) > 2.5) { uncast(m, true); o.back(false, m.scar); } else if (m.fight) m.calm = 0; };
  const mixer = new THREE.AnimationMixer(o.root); o.root.scale.setScalar(o.root.scale.x); m.body = { root: o.root, setLod: () => { }, mixer, acts: {}, clips: clipsFor(clips, { info, hip }), sitHip: 0.5, dressed: false, face: faceRig(o.root), lead: null };
  bodies[o.id] = { made: o.root, info, hip }; sceneRef.add(o.root); people.live++; g.members.push(m); people.list.push(m); play(m, 'idle', 0); return m;
}
/** somebody at home in a house of the town (residents.js): a person like any other, but kept to their room, with steps of their own */
export function resident({ role, where, x, z, y, yaw, room, not = [], dice, nid, gang = null }) {
  if (gang) not = [...not, ...ROLE_IDS(role).filter(i => !manly(i))];   // (men, all of them)
  const g = group('fixed', null, { where }), was = R; R = dice; let m; try { m = person(role, g, where, not, true); } finally { R = was; } if (gang) { m.gang = gang; m.gait = 'walkHeavy'; } g.nid = m.nid = nid; m.fx = { x, z, yaw, y }; m.pos.set(x, y, z); m.yaw = yaw; m.room = room; m.home = true; g.away = true; return m;
}
export function greetIn(m) { if (m.gang) { say(m, 'who', 0.95, lastCam); return; } const h = hour(); say(m, h >= 17 && h < 22 && R() < 0.5 ? 'evening' : R() < 0.6 ? 'welcome' : 'hello', 0.8, lastCam); m.greetT = clock; }
/** somebody shown in their own room has died there: they are not in the street either, until somebody new has come */
export function goneWith(m, day = days.n) { if (!m || m.dead) return; if (m.body) release(m); die(m, day, true); m.dead.gone = day; m.g.away = true; m.dist = 1e9; }
export function uncast(m) { release(m); if (m.lent) { delete pool[m.id]; delete bodies[m.id]; } people.list.splice(people.list.indexOf(m), 1); people.groups.splice(people.groups.indexOf(m.g), 1); if (people.near === m) people.near = null; }
export function castClip(m, name, secs) { if (m.body?.clips[name]) { m.rest = name; if (secs) setTimeout(() => { if (m.rest === name) m.rest = 'idle'; }, secs * 1000); } }
export function peopleInteract(player, m = people.near) {
  if (!m || people.talking || player.mount || player.sit || player.busy) return false;
  if (m.cast) { m.onTalk?.(m); return true; }
  if (!panel) buildPanel();
  claim(m.g); people.talking = m; playerRef = player; lines = makeLines(m); li = 0; renderTalk(); panel.hidden = false;
  window.addEventListener('keydown', onKey, true);
  player.busy = { cancel: () => endTalk() };
  player.yaw = Math.atan2(m.pos.x - player.pos.x, m.pos.z - player.pos.z);
  if (m.clip !== 'sit') m.clip = R() < 0.5 ? 'talk' : 'talk2';
  return true;
}
function nextLine() { if (++li >= lines.length) endTalk(); else renderTalk(); }
function endTalk() {
  const m = people.talking; if (!m) return;
  people.talking = null; panel.hidden = true; window.removeEventListener('keydown', onKey, true);
  if (playerRef) playerRef.busy = null;
  if (m.clip !== 'sit') { m.waveT = 2.2; m.clip = m.rest === 'talk' || m.rest === 'talk2' ? m.rest : 'idle'; }
  if (m.g.kind !== 'fixed') m.g.hold = 2.5;
}
function updateTalk(dt, player) {
  const m = people.talking;
  if (!m || m.dist > 4) { endTalk(); return; }
  m.yaw += wrap(Math.atan2(player.pos.x - m.pos.x, player.pos.z - m.pos.z) - m.yaw) * (1 - Math.exp(-6 * dt));
}

// (tests) run the walks forward: how often anyone stands in a solid, and how far the hikers get
export function simPeople(secs, player) {
  const far = { pos: new THREE.Vector3(1e5, 0, 1e5), speed: 0 }, out = { solid: 0, samples: 0, tops: 0, bases: 0, maxSolid: [], by: {} };
  const st = new Map(people.groups.map(g => [g, g.state]));
  for (let t = 0; t < secs; t += 0.2) {
    for (const g of people.groups) {
      stepGroup(g, 0.2, player || far);
      if (g.state !== st.get(g)) { if (g.state === 'summit') out.tops++; if (g.state === 'base') out.bases++; st.set(g, g.state); }
    }
    for (const m of people.list) { if (m.seat) continue; out.samples++; if (townSolid(m.pos.x, m.pos.z)) { out.solid++; const k = m.where + ':' + m.g.kind + ':' + m.g.state; out.by[k] = (out.by[k] || 0) + 1; if (out.maxSolid.length < 4) out.maxSolid.push([k, Math.round(m.pos.x), Math.round(m.pos.z)]); } }
  }
  return out;
}
