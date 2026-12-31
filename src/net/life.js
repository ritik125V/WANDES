// The valley's life, the same for everybody in a room: its people, its animals, who is dead, which doors stand open, the sky.
// Each group of people and each animal is moved by one game, its owner (core/share.js): the nearest player's, or whoever has it in
// hand (a fight, a talk, a horse of theirs). The owner tells the others:
//   what is near them (NEAR)   8 times a second (4 through the room); what stands still, once a second
//   everything else            a few at a time, all of it in about four seconds
// and once, surely, through the room: a death, a door. The keeper of the room tells of the sky and the jeeps left standing too.
import { breakPane } from '../world/glass.js';
import { blast } from '../world/bombs.js';
import { ruinsNow, ruinsAre } from '../world/ruins.js';
import { share, yields } from '../core/share.js';
import { people, byNid, goneWith, diesToo, deadNow, deadAre } from '../world/people.js';
import { animals, fallsToo, beastsDead, beastsAre, ownHorse, proxyHorse } from '../world/animals.js';
import { houses, doorIs, doorsOpen, doorsAre } from '../world/houses.js';
import { keeperDies, keepersDead } from '../world/keepers.js';
import { spotOf, spotIs } from '../world/residents.js';
import { wifeAt, wifeIs } from '../world/wife.js';
import { weather, skyState, skyIs } from '../world/weather.js';
import { player } from '../player/player.js';
import { days } from '../player/rest.js';

const NEAR = 200, ROOM = 3400;   // (m; characters in one message: the straight links take 4096)
const CLIPS = ['idle', 'idle2', 'look', 'talk', 'talk2', 'sit', 'wave', 'phone'], MODES = ['chase', 'flee', 'return', 'aimed', 'shoot', 'look', 'calm', 'away', 'dodge', 'off', 'floored'], STATES = ['walk', 'summit', 'base', 'bench', 'stall', 'viewpoint', 'shop', 'end'], BEAST = ['graze', 'idle', 'walk', 'sit', 'lie', 'wag', 'greet'];
const r2 = v => Math.round(v * 100) / 100, num = Number.isFinite, nums = (l, n) => Array.isArray(l) && l.length >= n && l.slice(0, n).every(num);
let L = null;   // (this stay in the room)

/** into a room. me: my id; keeper(): whose it is; players(): [{ id, pos, active, at }] of the others; send(m, all): by whichever way; relayed(): does any of it go through the room? */
export function lifeStarts(o) {
  lifeEnds(); L = { ...o, n: 0, heard: new Map(), told: new Map(), t: 0, slowT: 0, pickT: 0, skyT: 0, slow: 0, horses: new Map(), since: performance.now() / 1000 }; share.on = true; share.me = o.me; share.day = 0; share.ev = m => L?.sure(m);
  for (const g of people.groups) if (g.nid != null) begin(g); for (const a of animals.list) if (a.nid != null) { begin(a); a.theirs = null; if (a.tamed) { a.own = share.me; a.claim = 1000; } }
}
const begin = e => { e.own = L.keeper(); e.claim = 0; e.hold = 0; e.netAway = undefined; };
export function lifeEnds() {
  if (!L) return; for (const id of [...L.horses.keys()]) noHorse(id); L = null;
  for (const m of people.list) { if (m.fight && !m.dead && m.net && m.g.own !== share.me) { m.fight = null; m.lookAt = null; } m.net = null; }
  for (const a of animals.list) { a.net = a.theirs = null; a.ridden = false; a.own = undefined; } for (const g of people.groups) { g.own = g.netAway = undefined; }
  share.on = false; share.ev = null; share.me = ''; share.day = 0; weather.led = false;
}
/** a player has gone: what was theirs is taken up by the nearest of the rest */
export function lifeWithout(id) { if (!L) return; noHorse(id); L.heard.delete(id); for (const a of animals.list) if (a.theirs === id) { a.theirs = null; a.ridden = false; } }
function noHorse(id) { const H = L.horses.get(id); if (H) { H.p.dispose(); L.horses.delete(id); } }

/* ---------- whose is it? ---------- */
const inHand = g => people.talking?.g === g || g.members.some(m => m.fight && !m.dead);
const kept = a => a.tamed || a.calming || a === animals.ridden || a.guide?.who === 'player';
function choose(e, at, held, others, active) {
  const me = share.me, d = p => Math.hypot(p.pos.x - at.x, p.pos.z - at.z); if (e.own === me && (held || active)) return;
  const dMe = d(player), near = others.reduce((b, p) => { const v = d(p); return !b || v < b.v ? { v, id: p.id } : b; }, null), O = others.find(p => p.id === e.own);
  if (e.own !== me && O) { if (active && !e.hold && dMe < 0.7 * d(O) - 1 && dMe <= near.v) take(e); return; }
  // (nobody has it: its owner has gone, or looks away. The nearest takes it, and of two as near the one whose id sorts first)
  if (active && (!near || dMe < near.v - 0.5 || (dMe <= near.v + 0.5 && me < near.id))) take(e);
}
function take(e) {
  e.own = share.me; e.claim = (e.claim || 0) + 1; e.hold = 0; if (e.theirs) { e.theirs = null; e.ridden = false; }
  for (const m of e.members || []) { if (m.fight && !m.dead) { m.fight.mode = 'return'; m.fight.t = 0; } m.net = null; }   // (whoever they fought has gone)
}

/* ---------- telling ---------- */
const c2 = (e, hold) => (e.claim || 0) * 2 + (hold ? 1 : 0);
function tellPerson(m, held) {
  const clip = CLIPS.indexOf(m.waveT > 0 ? 'wave' : m.clip), o = [m.nid, c2(m.g, held), r2(m.pos.x), r2(m.pos.y), r2(m.pos.z), r2(m.yaw % 6.2832), r2(m.speed), clip < 0 ? m.clip : clip], F = m.fight;
  if (F) o.push([Math.max(0, MODES.indexOf(F.mode)), r2(F.guard || 0), Math.round(F.hp), r2(F.up || 0), r2(F.home.x), r2(F.home.z), m.act?.name || '', m.actN || 0]); return o;
}
function tellGroup(g, held) { const o = [g.nid, c2(g, held), r2(g.s), g.dir, Math.max(0, STATES.indexOf(g.state)), r2(g.t), g.away ? 1 : 0, g.lastStop]; if (g.nid === 900) o.push(...wifeAt()); else if (g.nid >= 1000 && g.members[0].spot) o.push(spotOf(g.members[0]), 0); return o; }
const tellBeast = a => [a.nid, c2(a, kept(a)), r2(a.pos.x), r2(a.pos.y), r2(a.pos.z), r2(a.yaw % 6.2832), r2(a.speed), Math.max(0, BEAST.indexOf(a.state)), Math.max(0, a.K.idles.indexOf(a.idle)), (a.flee > 0 ? 1 : 0) | (a.tamed ? 2 : 0) | (a === animals.ridden ? 4 : 0) | (a.gone ? 8 : 0), a.rears || 0, a.life === undefined ? -1 : Math.round(a.life)];
const tellHorse = () => { const a = ownHorse(); return !a || a === animals.ridden ? 0 : [a.variant || 'bay', r2(a.pos.x), r2(a.pos.y), r2(a.pos.z), r2(a.yaw % 6.2832), r2(a.speed), Math.max(0, BEAST.indexOf(a.state))]; };
// (nothing is said again within a second that has not changed)
function news(key, o, t) { const s = JSON.stringify(o), w = L.told.get(key); if (w && w.s === s && t - w.t < 1) return null; L.told.set(key, { s, t }); return s; }
function post(parts, more = {}) {   // parts: [['P', '[..]'], ..]; in as many messages as it takes
  let b = {}, len = 0; const go = () => { if (!len && !Object.keys(more).length) return; L.send({ k: 'l', n: ++L.n, ...more, ...Object.fromEntries(Object.entries(b).map(([k, l]) => [k, l.map(s => JSON.parse(s))])) }); b = {}; len = 0; more = {}; };
  for (const [k, s] of parts) { if (len + s.length > ROOM) go(); (b[k] ||= []).push(s); len += s.length + 1; } go();
}
const owned = () => people.groups.filter(g => g.nid != null && g.own === share.me && g.members.length);
export function lifeTick(dt, active) {
  if (!L) return; const t = share.now = performance.now() / 1000, others = L.players().filter(p => p.active), known = L.players();
  if ((L.pickT -= dt) <= 0) {
    L.pickT = 0.25; for (const g of people.groups) if (g.nid != null && g.members.length) { if (g.own === undefined) begin(g); choose(g, g.members[0].pos, inHand(g), others, active); }
    for (const a of animals.list) if (a.nid != null && !a.dead) choose(a, a.pos, kept(a), others, active);
  }
  for (const [id, H] of L.horses) { if (t - H.at > 5) { noHorse(id); continue; } const n = H.net, d = Math.hypot(n.x - H.pos.x, n.z - H.pos.z), k = d > 7 ? 1 : 1 - Math.exp(-8 * dt); H.pos.x += (n.x - H.pos.x) * k; H.pos.y += (n.y - H.pos.y) * k; H.pos.z += (n.z - H.pos.z) * k; H.yaw += Math.atan2(Math.sin(n.yaw - H.yaw), Math.cos(n.yaw - H.yaw)) * k; H.p.a.state = n.state; const far = Math.hypot(H.pos.x - player.pos.x, H.pos.z - player.pos.z) > 300; H.p.a.root.visible = !far; if (!far) H.p.update(dt, H.pos.x, H.pos.y, H.pos.z, H.yaw, n.sp); }
  weather.led = L.keeper() !== share.me;
  if (!known.length) return; const slow = L.relayed();
  if ((L.t -= dt) <= 0) {
    L.t = slow ? 0.25 : 0.125; const out = [], close = p => known.some(q => Math.hypot(q.pos.x - p.x, q.pos.z - p.z) < NEAR);
    for (const g of owned()) if (!g.away) { const held = inHand(g); for (const m of g.members) if (close(m.pos)) { const s = news('p' + m.nid, tellPerson(m, held), t); if (s) out.push(['P', s]); } }
    for (const a of animals.list) if (a.nid != null && a.own === share.me && !a.dead && close(a.pos)) { const s = news('a' + a.nid, tellBeast(a), t); if (s) out.push(['A', s]); }
    const h = ownHorse(); if (h && (h === animals.ridden || close(h.pos))) { const s = news('h', tellHorse(), t); if (s) out.push(['O', s]); }
    if (out.length) post(out);
  }
  if ((L.slowT -= dt) <= 0) {   // round and round through all of them
    L.slowT = slow ? 1 : 0.5; const all = [...owned().map(g => ['G', tellGroup(g, inHand(g))]), ...animals.list.filter(a => a.nid != null && a.own === share.me && !a.dead).map(a => ['A', tellBeast(a)]), ...animals.herds.map((H, i) => [H, i]).filter(([H]) => H.members[0]?.own === share.me).map(([H, i]) => ['H', [i, r2(H.x), r2(H.z)]])];
    const n = Math.min(all.length, Math.ceil(all.length / (slow ? 5 : 8))), some = []; for (let i = 0; i < n; i++) some.push(all[(L.slow + i) % all.length]); L.slow = all.length ? (L.slow + n) % all.length : 0;
    post(some.map(([k, o]) => [k, JSON.stringify(o)]));
  }
  if (!weather.led && (L.skyT -= dt) <= 0) { L.skyT = 4; L.send({ k: 'l', n: ++L.n, W: [days.n, ...skyState()], J: L.jeeps() }); }
}

/* ---------- hearing ---------- */
const later = (o, x, y, z, yaw, sp) => { o.net = { ...o.net, x, y, z, yaw, sp: Math.max(-20, Math.min(20, sp)), at: share.now }; };
function person(from, p) {
  if (!nums(p, 7)) return; const m = byNid(p[0]); if (!m || m.dead || m.cast && p[0] !== 900 || !yields(m.g, from, p[1] >> 1, p[1] & 1)) return;
  later(m, p[2], p[3], p[4], p[5], p[6]); m.net.clip = typeof p[7] === 'string' ? p[7].slice(0, 20) : CLIPS[p[7]] || 'idle'; const f = p[8];
  m.net.fight = Array.isArray(f) && nums(f, 6) ? { mode: MODES[f[0]] || 'calm', guard: f[1], hp: f[2], up: f[3], x: f[4], z: f[5], act: String(f[6]), n: f[7] } : null;
}
function group(from, p, whole) {
  if (!nums(p, 8)) return; const g = people.groups.find(g => g.nid === p[0]); if (!g?.members.length || !whole && !yields(g, from, p[1] >> 1, p[1] & 1)) return;
  g.netAway = !!p[6]; if (g.nid >= 1000) { g.netAway = undefined; if (num(p[8])) spotIs(g.members[0], p[8]); return; } if (g.nid === 900) { if (num(p[8])) wifeIs(p[8], p[9]); return; }
  if (!g.route) return; g.dir = p[3] < 0 ? -1 : 1; g.state = STATES[p[4]] || 'walk'; g.t = p[5]; g.lastStop = p[7]; if (g.stops[p[7]]) g.stop = g.stops[p[7]]; if (Math.abs(g.s - p[2]) > 2.5 || whole) g.s = p[2]; else g.s += (p[2] - g.s) * 0.4;
}
function beast(from, p, whole) {
  if (!nums(p, 12)) return; const a = animals.list[p[0]]; if (!a || a.nid !== p[0] || a.dead || a.tamed && a.own === share.me || !whole && !yields(a, from, p[1] >> 1, p[1] & 1)) return;
  later(a, p[2], p[3], p[4], p[5], p[6]); a.net.rear = p[10]; a.state = BEAST[p[7]] || 'idle'; a.idle = a.K.idles[p[8]] || a.K.idles[0]; a.flee = p[9] & 1 ? 1 : 0; a.gone = !!(p[9] & 8); a.life = p[11] < 0 ? undefined : p[11]; if (a.calming || a.guide) { a.calming = false; if (a.guide?.g) a.guide.g.dog = null; a.guide = null; }
  if (!whole) { a.theirs = p[9] & 2 ? from : null; a.ridden = !!(p[9] & 4); } if (whole || Math.hypot(a.pos.x - p[2], a.pos.z - p[4]) > 30) { a.pos.set(p[2], p[3], p[4]); a.yaw = p[5]; }
}
function horse(from, p) {
  if (!Array.isArray(p)) { noHorse(from); return; } if (!nums(p.slice(1), 6)) return; let H = L.horses.get(from), net = { x: p[1], y: p[2], z: p[3], yaw: p[4], sp: p[5], state: BEAST[p[6]] || 'idle' };
  if (!H) { const q = proxyHorse(String(p[0])); if (!q) return; H = { p: q, pos: { x: net.x, y: net.y, z: net.z }, yaw: net.yaw }; L.horses.set(from, H); } H.net = net; H.at = share.now;
}
/** a word of it from a friend */
export function lifeHeard(from, m) {
  if (!L || !num(m.n)) return; share.now = performance.now() / 1000; const was = L.heard.get(from) || 0; if (m.n < was && was - m.n < 1000) return; L.heard.set(from, m.n);   // (overtaken on the way)
  const each = (l, fn) => { if (Array.isArray(l)) for (const p of l.slice(0, 200)) fn(from, p); }; each(m.P, person); each(m.G, group); each(m.A, beast); each(m.O, horse);
  each(m.H, (_, h) => { const H = nums(h, 3) && animals.herds[h[0]]; if (H && H.members[0]?.own === from) { H.x = h[1]; H.z = h[2]; } });
  if (from === L.keeper()) { if (Array.isArray(m.W) && num(m.W[0])) { share.day = m.W[0] - days.n; skyIs(m.W.slice(1)); } if (Array.isArray(m.J)) L.jeepsAre(m.J); }
}
/** something that happened, surely told */
export function lifeEvent(m) {
  if (!L || !num(m.i) && !num(m.h) && typeof m.i !== 'string') return;
  if (m.e === 'door') doorIs(m.h, m.d, !!m.o);
  else if (m.e === 'dead' && nums([m.x, m.z, m.y], 3)) { const p = byNid(m.i); if (p) diesToo(p, m.x, m.z, m.y, m.s); if (m.i >= 1000) { const h = houses.homes[(m.i - 1000) >> 1]; if (h) h.mourn = days.n + 1; goneWith(num(m.w) ? byNid(m.w) : null); } }
  else if (m.e === 'beast' && nums([m.x, m.z, m.y, m.s], 4)) fallsToo(m.i, m.x, m.z, m.y, m.s);
  else if (m.e === 'keeper') keeperDies(String(m.i));
  else if (m.e === 'bomb' && nums([m.x, m.y, m.z], 3)) blast(m.x, m.y, m.z, false, player, !!m.g, num(m.w) && m.w > 0 ? { wide: Math.min(12, m.w) } : null);
  else if (m.e === 'glass' && Number.isInteger(m.i)) breakPane(m.i, null, true);
}
/** all of it, for one who comes and for the room to keep; and the same, taken as it is */
export const lifeAll = () => ({ d: days.n, dead: deadNow(), beasts: beastsDead(), keepers: keepersDead(), mourn: houses.homes.map((h, i) => h.mourn >= days.n - 1 ? [i, h.mourn - days.n] : 0).filter(Boolean), doors: doorsOpen(), ruins: ruinsNow(), G: people.groups.filter(g => g.nid < 900 && g.members.length).map(g => tellGroup(g)), A: animals.list.filter(a => a.nid != null && !a.dead).map(a => tellBeast(a)), W: skyState() });
export function lifeIs(o) {
  if (!L || !o || !num(o.d)) return; share.now = performance.now() / 1000; share.day = o.d - days.n; const list = (l, n) => (Array.isArray(l) ? l : []).filter(p => nums(p, n)).slice(0, 300);
  deadAre(list(o.dead, 7)); beastsAre(list(o.beasts, 7)); for (const k of Array.isArray(o.keepers) ? o.keepers : []) keeperDies(String(k)); for (const [i, n] of list(o.mourn, 2)) if (houses.homes[i]) houses.homes[i].mourn = days.n + n; doorsAre(list(o.doors, 2)); if (o.ruins) ruinsAre(o.ruins);
  if (share.now - L.since < 10) { for (const p of list(o.G, 8)) group('', p, true); for (const p of list(o.A, 12)) beast('', p, true); }   // (just come: everybody where they are now)
  if (Array.isArray(o.W)) skyIs(o.W);
}
/** for the tests: what is where, by name */
export const lifeSeen = () => ({ people: people.list.filter(m => m.nid != null && !m.g.away).map(m => [m.nid, r2(m.pos.x), r2(m.pos.z), m.g.own ?? '', !!m.dead, m.fight?.mode || '']), beasts: animals.list.filter(a => a.nid != null && !a.gone).map(a => [a.nid, r2(a.pos.x), r2(a.pos.z), a.own ?? '', !!a.dead, a.kind]) });
