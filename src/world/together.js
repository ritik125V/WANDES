// Lana and you. Ask her along and she walks at your side, at your pace, and finds her own way when you turn or go through a door;
// takes your hand; sits beside you in the jeep, on the bench, behind you on the horse; talks as you go. She is frightened by blood, and
// remembers it. She goes to bed and gets up at hours of her own, some days before you, some days after.
// What she says is in audio/lines.js (LANA; what he says to her: HIS). In a room with friends she stays at home (she is one for all).
import * as THREE from 'three';
import { LANA, HIS } from '../audio/lines.js';
import { speak, preload } from '../audio/voice.js';
import { people, showWords } from './people.js';
import { houses, houseFloor, houseCollide, toWorld, toLocal, roomNow } from './houses.js';
import { hoursOn, inBedAt, finder, openDoors, lieDown, hangFree, quiltTo, quiltAway, STAND, HIP } from './bedtime.js';
import { days, rest } from '../player/rest.js';
import { openEmoteWheel, closeEmoteWheel } from '../ui/emoteWheel.js';
import { townFloor, townBlocked } from './town.js';
import { hAt } from './data.js';
import { waterAt } from './data.js';
import { jeeps, seatOf, stepOut, jeepFoot } from './jeeps.js';
import { rearSeat } from './animals.js';
import { seats, spotPos } from '../net/seats.js';
import { solveLeg, turnWorld } from './humanIK.js';
import { bend } from './folk.js';
import { sideOf } from './fight.js';
import { hooks } from '../player/player.js';
import { sky } from './sky.js';
import { weather } from './weather.js';
import { part } from '../core/save.js';
import { on } from '../core/events.js';
import { share } from '../core/share.js';
import { getPurse, savePurse } from './shops.js';
import { town } from './town.js';
import { named } from './names.js';

const pick = l => l[Math.random() * l.length | 0], wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const together = { m: null, mode: 'home', love: 60, cross: 0, player: null, onToast: null, asleep: false, lines: 0,
  with: () => together.mode === 'with' || together.mode === 'seat',
  near: () => { const T = together, p = T.player; return !!T.m && !!p && !share.on && T.mode !== 'bed' && T.mode !== 'held' && !p.mount && Math.hypot(T.m.pos.x - p.pos.x, T.m.pos.z - p.pos.z) < 5 && Math.abs(T.m.pos.y - p.pos.y) < 1.6; },
  end() { T.mode = 'home'; free(); if (T.player?.hand?.lana) T.player.hand = null; T.m = null; closeMenu(); } };
const T = together; let trail = [], side = 1, talkT = 25, was = [], last = null, voice = null, bedS = null, lateSaid = -1, shotT = 0, sawT = 0;
seats.two = () => T.with() && !share.on;

/* ---------- what she says ---------- */
export function say(when, { quiet = false } = {}) {
  const m = T.m; if (!m) return; let L = LANA.filter(([k, t]) => k === when && !was.includes(t)); if (!L.length) L = LANA.filter(([k]) => k === when); if (!L.length) return; const [, text] = pick(L); was.push(text); if (was.length > 14) was.shift();
  voice?.stop(); const v = m.voice = voice = speak('wife', text, { at: { f: m.pos, dy: m.hold ? 0.8 : 1.5 }, vol: quiet ? 0.6 : 0.95 }), secs = v.T || 1.2 + text.length * 0.055; m.sayT = secs; m.turnT = secs + 1.5; showWords(m, text, secs + 1.2); T.line = text; T.lines++; talkT = secs + 28 + Math.random() * 40;
}
/** he says a few words, and then she answers */
function ask(his, hers, then) { const [text] = HIS[his], v = speak('husband', text, { vol: 0.85 }), secs = v.T || 1.4; T.player.sayT = secs; T.his = text; T.onToast?.(`\u201c${text}\u201d`, secs * 1000 + 500); setTimeout(() => { if (!T.m) return; if (hers) say(hers); then?.(); }, secs * 1000 + 250); }

/* ---------- asking her ---------- */
const GIFTS = /candle|shawl|muffler|fudge|sweet|postcard|tile|bead|toy|bell|jam|cap|gloves/i;
let chat = null, opts = [];
function options() {
  const p = T.player, o = []; if (T.asleep) return [['Wake her', 'wake'], ['Let her sleep', 'no']];
  o.push([`Talk with ${T.m.name}`, 'chat']); if (share.on) return o;
  if (T.cross > 0) o.push(['Say you are sorry', 'sorry']); else o.push(['Say something kind', 'kind']);
  if (T.mode !== 'with') o.push(['Ask her along', 'follow']); else o.push(['Ask her to wait here', 'wait'], ['Send her home', 'home']);
  o.push([p.hand?.lana ? 'Let go of her hand' : 'Take her hand', 'hand']); if (getPurse().bag.some(b => GIFTS.test(b))) o.push([`Give her: ${getPurse().bag.find(b => GIFTS.test(b))}`, 'gift']); return o;
}
const ICON = { chat: '\ud83d\udcac', sorry: '\ud83d\ude4f', kind: '\u2764\ufe0f', follow: '\ud83d\udeb6', wait: '\u270b', home: '\ud83c\udfe1', hand: '\ud83e\udd1d', gift: '\ud83c\udf81', wake: '\u23f0', no: '\ud83c\udf19' };
export function openMenu(m, talk) {
  const p = T.player; if (!p || p.busy) return; if (T.mode === 'held') { T.onFree?.(); return; } chat = talk; opts = options(); T.open = true; m.turnT = 6; if (!T.asleep) p.yaw = Math.atan2(m.pos.x - p.pos.x, m.pos.z - p.pos.z);
  openEmoteWheel(opts.map(([t, k], i) => ({ icon: ICON[k], label: t, go: () => choose(i) })), { title: m.name, sub: T.asleep ? 'Asleep' : T.cross > 0 ? 'Upset with you' : T.love > 85 ? 'Very much in love' : T.love > 45 ? 'Happy to see you' : 'A little distant', onClose: () => { T.open = false; } });
}
export function closeMenu() { if (T.open) closeEmoteWheel(false); T.open = false; }
const love = d => { T.love = clamp(T.love + d, 0, 100); };
export function choose(i) {
  const o = opts[i]; if (!o || o[1] === 'no') { closeMenu(); return; } closeMenu(); const k = o[1], p = T.player;
  if (k === 'chat') { if (T.cross > 0) { ask('chat', 'cross'); return; } love(1); T.mode === 'home' && Math.random() < 0.5 ? chat?.() : ask('chat', 'chat'); }
  else if (k === 'kind') { love(2); ask(Math.random() < 0.5 ? 'kind' : 'kind2', 'kind'); }
  else if (k === 'sorry') { T.cross = Math.max(0, T.cross - 1); love(3); ask('sorry', T.cross > 0 ? 'cross' : 'hurt'); }
  else if (k === 'follow') { if (T.cross > 1) { ask('follow', 'cross'); return; } ask('follow', 'follow', join); }
  else if (k === 'wait') { ask('wait', 'wait'); if (p.hand?.lana) p.hand = null; T.mode = 'wait'; }
  else if (k === 'home') { ask('home', 'home'); if (p.hand?.lana) p.hand = null; T.mode = 'away'; }
  else if (k === 'hand') lanaHand(p); else if (k === 'wake') { ask('wake', 'wake', () => getUp(true)); }
  else if (k === 'gift') { const B = getPurse().bag, n = B.findIndex(b => GIFTS.test(b)); if (n >= 0) { B.splice(n, 1); savePurse(); love(8); T.cross = 0; ask('gift', 'gift'); } }
}
/** the same from further off (the wheel on E): 'wait' or 'follow' */
export function tell(k) { if (!T.m || T.open || T.mode === 'held') return; chat = null; opts = [['', k]]; choose(0); }
// the rope round her and the chair, only while she is in it
let rope = null;
function tie(A) {
  rope?.removeFromParent(); rope = null; if (!A?.sit || !houses.home?.group?.parent) return; rope = new THREE.Group(); const mat = new THREE.MeshStandardMaterial({ color: '#7d6842', roughness: 1 });
  for (const [y, r, sx, sz] of [[0.75, 0.162, 1.04, 0.86], [0.79, 0.166, 1.05, 0.88], [0.83, 0.168, 1.06, 0.9], [0.3, 0.17, 1.1, 0.8]]) { const g = new THREE.TorusGeometry(r, 0.011, 6, 30); g.rotateX(Math.PI / 2); g.scale(sx, 1, sz); const q = new THREE.Mesh(g, mat); q.position.set(0, y, y < 0.5 ? 0.27 : -0.06); q.rotation.set(0.05, 0, (y * 37 % 1 - 0.5) * 0.12); rope.add(q); }
  rope.position.set(A.x, A.floor, A.z); rope.rotation.y = A.yaw; houses.home.group.parent.add(rope);
}
const bound = inst => { for (const [n, g] of [['L', 1], ['R', -1]]) { bend(inst.arms[n][0], inst.root, 1, 0, 0, 0.62); bend(inst.arms[n][0], inst.root, 0, 0, 1, g * -0.05); bend(inst.arms[n][1], inst.root, 0, 1, 0, g * -0.5); } };
const CRIES = [named('{raghav}? Is that you? In here!'), 'Over here, in the back! Be careful, there are more of them!', 'I am in here! They have tied me!'];
/** taken from the house, and kept somewhere: { x, y, z, yaw }, and sit, floor: tied on a chair there */
export function hold(at) { const m = T.m; if (!m) return; if (T.mode === 'bed') { quiltAway(); bedS = null; } closeMenu(); free(); if (T.player?.hand?.lana) T.player.hand = null; T.mode = 'held'; T.held = at; m.path = []; m.at = null; m.label = 'Untie Lana'; m.clip = m.rest = 'idle'; m.ground = () => T.held.y; m.pos.set(at.x, at.y, at.z); m.yaw = at.yaw; if (at.sit) { m.clip = m.rest = 'sit'; m.pose = bound; } tie(at); }
/** untied: she goes with you */
export function setFree() { const m = T.m; if (!m || T.mode !== 'held') return; const A = T.held; m.label = null; T.held = null; tie(null); if (A?.sit) { m.pos.set(A.x + Math.sin(A.yaw) * 0.55, A.floor, A.z + Math.cos(A.yaw) * 0.55); } T.mode = 'wait'; T.cross = 0; love(10); join(); showWords(m, 'You came. I knew you would. Quick, let us get away from here!', 5.5); }
/** she comes along */
export function join() { const m = T.m, p = T.player; if (!m || share.on) return; if (T.mode === 'home') { m.at = null; m.path = []; if (m.clip === 'sit') { m.pos.x += Math.sin(m.yaw) * 0.5; m.pos.z += Math.cos(m.yaw) * 0.5; } } free(); T.mode = 'with'; m.clip = m.rest = 'idle'; m.ground = ground; m.pos.y = ground(m.pos.x, m.pos.z, m.pos.y); trail = [[p.pos.x, p.pos.z, p.pos.y]]; Object.assign(G, { go: false, sp: 0, lx: null, slotT: 0, idle: 3 }); preload(LANA.filter(([k]) => /walk|hand|jeep|town/.test(k)).map(([, t]) => ['wife', t])); }
/** hand in hand, or let go */
export function lanaHand(p) {
  if (p.hand?.lana) { p.hand = null; if (Math.random() < 0.5) say('unhand'); return; } if (!T.m || !T.near() && T.mode !== 'seat') return; if (T.cross > 0) { say('cross'); return; } if (p.carry || p.mount || p.swimming) return;
  if (T.mode !== 'with' && T.mode !== 'seat') join(); side = sideOf(p.pos.x, p.pos.z, p.yaw, T.m.pos.x, T.m.pos.z) === 'L' ? 1 : -1; p.hand = { lana: true }; love(2); if (Math.random() < 0.5) ask('hand', 'hand'); else say('hand');
}

/* ---------- at your side ---------- */
export const ground = (x, z, y = T.m?.pos.y ?? 0) => { const h = houseFloor(x, z, y + 0.6); return h != null && Math.abs(h - y) < 1.4 ? h : Math.max(hAt(x, z), townFloor(x, z, y + 0.5) ?? -1e9); };
const clear = (x, z, y) => { if (townBlocked(x, z, y, 0.22) || waterAt(x, z) > ground(x, z, y) + 0.5) return false; _c.set(x, y, z); houseCollide(_c, 0.22); return Math.hypot(_c.x - x, _c.z - z) < 0.05; };
const _c = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _Y = new THREE.Vector3(0, 1, 0);
const free = () => { const m = T.m; if (!m) return; m.hold = m.pose = null; m.asleep = T.asleep = false; m.near1 = false; if (m.body) hangFree(m.body); };
function beside(p, gap) { const a = p.yaw; return [p.pos.x + Math.cos(a) * side * gap - Math.sin(a) * 0.06, p.pos.z - Math.sin(a) * side * gap - Math.cos(a) * 0.06]; }
export function stepTogether(m, dt, p) {
  m.speed = 0; const turn = (y, k = 6) => { m.yaw += wrap(y - m.yaw) * (1 - Math.exp(-k * dt)); }; if (m.turnT > 0) m.turnT -= dt;
  if (T.mode === 'bed') { stepBed(m, dt, turn); return; } m.near1 = !!p.hand?.lana;
  if (T.mode === 'seat') return;
  if (T.mode === 'held') { const A = T.held; if (!A) return; const d = Math.hypot(p.pos.x - A.x, p.pos.z - A.z); if (d < 11 && houseFloor(p.pos.x, p.pos.z, p.pos.y) !== null && !((A.cryT = (A.cryT ?? 0.5) - dt) > 0)) { A.cryT = 14 + Math.random() * 10; A.n = (A.n ?? -1) + 1; showWords(m, CRIES[A.n % 3], 4); } if (A.sit) { m.pos.set(A.x, A.floor + 0.54 - (m.body?.sitHip ?? 0.5), A.z); m.clip = 'sit'; m.yaw = A.yaw; return; } m.pos.set(A.x, A.y, A.z); m.clip = 'idle'; turn(d < 7 ? Math.atan2(p.pos.x - m.pos.x, p.pos.z - m.pos.z) : A.yaw, 3); return; }   // (kept at a gang's house: gangs.js)
  if (T.mode === 'wait' || T.mode === 'away') {
    const d = Math.hypot(p.pos.x - m.pos.x, p.pos.z - m.pos.z); m.clip = 'idle'; if (T.mode === 'wait') { if (d < 6) turn(Math.atan2(p.pos.x - m.pos.x, p.pos.z - m.pos.z), 3); if (d > 90) goHome('Lana has gone home'); }
    else { if (d > 45) { goHome(); return; } const a = Math.atan2(m.pos.x - p.pos.x, m.pos.z - p.pos.z); walk(m, dt, m.pos.x + Math.sin(a) * 3, m.pos.z + Math.cos(a) * 3, 1.35, turn); if (T.awayT > 25) goHome(); T.awayT = (T.awayT || 0) + dt; } return;
  }
  // with you: to the place at your side if the way is clear, else along your own footsteps
  const l = trail.at(-1); if (!l || Math.hypot(p.pos.x - l[0], p.pos.z - l[1]) > 0.45) { trail.push([p.pos.x, p.pos.z, p.pos.y]); if (trail.length > 160) trail.shift(); }
  const d = Math.hypot(p.pos.x - m.pos.x, p.pos.z - m.pos.z), held = !!p.hand?.lana; if (d > 40 || d > 9 && Math.abs(p.pos.y - m.pos.y) > 9) { arrive(p); return; }
  if (!held) { loose(m, dt, p, d, turn); return; }
  // hand in hand: at your side, step for step
  const gap = 0.52, [bx, bz] = beside(p, gap), ok = Math.abs(p.pos.y - m.pos.y) < 1 && clear(bx, bz, p.pos.y), [tx, tz] = !ok || d > 3.2 ? footsteps(m) || [bx, bz] : [bx, bz], far = Math.hypot(tx - m.pos.x, tz - m.pos.z), still = p.speed < 0.15;
  if (ok && d <= 3.2) trail.length = Math.min(trail.length, 1); else if (!ok && d < 0.9) { m.clip = 'idle'; return; }
  const sp = far < 0.07 && still ? 0 : clamp(p.speed + far * 5, 0, d > 4 ? 6.4 : Math.max(1.7, p.speed * 1.25)); if (sp < 0.08) { m.clip = 'idle'; turn(p.yaw, 4); return; } walk(m, dt, tx, tz, sp, turn, p.speed > 0.4 && far < 0.5 ? p.yaw : null);
}
// your own footsteps, from the one nearest to her on
function footsteps(m) {
  while (trail.length > 1 && Math.hypot(trail[0][0] - m.pos.x, trail[0][1] - m.pos.z) < 0.5) trail.shift(); let near = 0, nd = 1e9;
  for (let i = 0; i < trail.length; i++) { const q = Math.hypot(trail[i][0] - m.pos.x, trail[i][1] - m.pos.z) + Math.abs(trail[i][2] - m.pos.y) * 2; if (q <= nd) { nd = q; near = i; } } if (near) trail.splice(0, near); return trail[0];
}
// Along with you, but not your shadow: somewhere within a few steps of you, in a place of her own that she changes now and then. She sets
// off a moment after you and at her own pace, does not stir for a step or a turn of yours, and when you stand she stops where she
// is, looks about, at you, or strolls a little.
const NEAR = 1.7, FAR = 4.4, rnd = (a, b) => a + Math.random() * (b - a), G = { go: false, wait: 0, delay: 0.6, sp: 0, h: 0, a: 1.6, r: 2.3, slotT: 0, idle: 3, face: null, lx: null, lz: 0, stroll: false };
function place(m, p, any) {   // (a place round you, by the way you are going: at either side, a little behind, now and then ahead)
  for (let i = 0; i < 9; i++) { const sd = i < 5 ? Math.sign(wrap(Math.atan2(m.pos.x - p.pos.x, m.pos.z - p.pos.z) - G.h)) || 1 : Math.random() < 0.5 ? 1 : -1; G.a = any ? rnd(-Math.PI, Math.PI) : sd * (Math.random() < 0.2 ? rnd(0.55, 1) : rnd(1.1, 2.5)); G.r = rnd(NEAR, any ? 3.4 : 3); const [x, z] = slot(p); if (clear(x, z, p.pos.y)) return true; } return false;
}
const slot = p => [p.pos.x + Math.sin(G.h + G.a) * G.r, p.pos.z + Math.cos(G.h + G.a) * G.r];
function loose(m, dt, p, d, turn) {
  // the way you are going, as it has been for the last second or two; not the way you look
  if (G.lx == null) { G.lx = p.pos.x; G.lz = p.pos.z; G.h = p.yaw; } const mx = p.pos.x - G.lx, mz = p.pos.z - G.lz; if (mx * mx + mz * mz > 0.09) { G.h += wrap(Math.atan2(mx, mz) - G.h) * 0.22; G.lx = p.pos.x; G.lz = p.pos.z; }
  const sat = p.drive || p.mount || p.sit, moving = !sat && p.speed > 0.4, level = Math.abs(p.pos.y - m.pos.y) < 1.2;
  if (!G.go) {
    G.sp = 0; m.clip = 'idle'; G.wait = sat ? 9 : d > FAR || !level || moving && d > 3.1 ? G.wait + dt : 0;
    if (G.wait > G.delay) { G.go = true; G.stroll = false; G.wait = 0; G.delay = rnd(0.35, 1.1); G.slotT = rnd(6, 14); place(m, p); }
    else {
      if ((G.idle -= dt) <= 0) { const q = Math.random(); G.idle = rnd(4, 10); if (q < 0.25 && !moving) { if (place(m, p, true)) { G.go = G.stroll = true; } } else G.face = q < 0.6 ? 'you' : m.yaw + rnd(-1.5, 1.5); }
      if (m.turnT > 0 || T.open || G.face === 'you') turn(Math.atan2(p.pos.x - m.pos.x, p.pos.z - m.pos.z), 3); else if (G.face != null) turn(G.face, 2); return;
    }
  }
  if (G.stroll && (moving || d > FAR)) G.stroll = false; if (moving && (G.slotT -= dt) <= 0) { G.slotT = rnd(6, 14); place(m, p); }
  let [x, z] = sat ? [p.pos.x, p.pos.z] : slot(p); const far = Math.hypot(x - m.pos.x, z - m.pos.z);
  if (!moving && (sat ? d < 1.7 : far < 0.35 || !G.stroll && d < 2.6)) { G.go = G.stroll = false; G.idle = rnd(2, 6); G.face = Math.random() < 0.5 ? 'you' : null; return; }
  // (as you walk she makes for a point a little further on, so she keeps her line and does not circle her place)
  if (moving) { const k = Math.min(2.2, p.speed) * 0.9; x += Math.sin(G.h) * k; z += Math.cos(G.h) * k; }
  let want = G.stroll ? 0.85 : moving ? clamp(p.speed * 0.9 + (d - 2.6) * 0.5, 0.7, 6.3) : clamp(0.9 + (d - 2) * 0.35, 0.9, 4.6); if (sat) want = 2.4;
  // the way barred, or another floor, or far behind: along your own footsteps
  const l = Math.hypot(x - m.pos.x, z - m.pos.z) || 1, nx = m.pos.x + (x - m.pos.x) / l * 0.7, nz = m.pos.z + (z - m.pos.z) / l * 0.7;
  if (!sat && (!level || d > 9 || !clear(nx, nz, m.pos.y))) { const f = d > 1.4 && footsteps(m); if (!f) { G.go = false; return; } [x, z] = f; want = Math.max(want, 1.3); if (d < 2.2 && !moving) { G.go = false; return; } } else if (d < 5) trail.splice(0, Math.max(0, trail.length - 14));
  // (never through you: past, at the side)
  if (d < 1.2 && !sat) { const ux = (m.pos.x - p.pos.x) / (d || 1), uz = (m.pos.z - p.pos.z) / (d || 1); x = m.pos.x + (x - m.pos.x) / l + ux * 1.1; z = m.pos.z + (z - m.pos.z) / l + uz * 1.1; }
  G.sp += clamp(want - G.sp, -2.6 * dt, 2.1 * dt * (d > 7 ? 2 : 1)); walk(m, dt, x, z, Math.max(0.25, G.sp), (y, k) => turn(y, Math.min(k, 4)));
}
function walk(m, dt, x, z, sp, turn, face = null) {
  const dx = x - m.pos.x, dz = z - m.pos.z, l = Math.hypot(dx, dz); if (l < 0.01) return; const st = Math.min(l, sp * dt); m.pos.x += dx / l * st; m.pos.z += dz / l * st; const y = ground(m.pos.x, m.pos.z); m.pos.y += (y - m.pos.y) * (1 - Math.exp(-14 * dt));
  m.v = (m.v || 0) + (st / Math.max(dt, 1e-3) - (m.v || 0)) * (1 - Math.exp(-9 * dt)); m.speed = m.v; m.clip = 'idle'; turn(face ?? Math.atan2(dx, dz), 8);
}
// (left behind: she has caught up, where you are not looking)
function arrive(p) { const m = T.m; for (const [b, s] of [[2.2, 0], [1.6, 1], [1.6, -1], [0.9, 1], [0.9, -1]]) { const a = p.yaw, x = p.pos.x - Math.sin(a) * b + Math.cos(a) * s, z = p.pos.z - Math.cos(a) * b - Math.sin(a) * s; if (clear(x, z, p.pos.y) || b === 0.9 && s < 0) { m.pos.set(x, 0, z); m.pos.y = ground(x, z, p.pos.y); m.yaw = a; trail = []; return; } } }
export function goHome(toast) { const m = T.m; if (!m) return; free(); T.mode = 'home'; T.awayT = 0; m.at = null; m.ground = null; m.clip = m.rest = 'idle'; if (T.player?.hand?.lana) T.player.hand = null; if (toast) T.onToast?.(toast); }

/* ---------- seated beside you ---------- */
const LEGS = { jeep: [-1.45, 0.1, 1.35], ride: [-1.35, 0.42, 1.55] };
const legs = (inst, [t, s, k]) => { for (const [n, g] of [['L', 1], ['R', -1]]) { const [up, low] = inst.rig.legs[n]; bend(up, inst.root, 1, 0, 0, t); bend(up, inst.root, 0, 0, 1, g * s); bend(low, inst.root, 1, 0, 0, k); } };
function sitWith(p) {
  const m = T.m;
  if (p.drive) {
    const j = p.drive; T.mode = 'seat'; T.on = j; m.near1 = true; m.clip = m.rest = 'idle'; m.speed = 0; say(p.hand?.lana ? 'hand' : 'jeep');
    m.hold = root => { j.body.updateMatrixWorld(true); root.position.copy(seatOf(j, 1)).applyMatrix4(j.body.matrixWorld); root.position.y -= (m.body.sitHip0 ??= hipOf(m.body.root)) - 0.12; j.body.getWorldQuaternion(root.quaternion); m.pos.set(j.pos.x, j.pos.y, j.pos.z); m.yaw = j.yaw; };
    m.pose = inst => { legs(inst, LEGS.jeep); for (const [n, g] of [['L', 1], ['R', -1]]) { bend(inst.arms[n][0], inst.root, 1, 0, 0, -0.35); bend(inst.arms[n][0], inst.root, 0, 0, 1, g * -0.18); bend(inst.arms[n][1], inst.root, 1, 0, 0, -0.9); } if (p.hand?.lana) reach(inst.arms.L, inst.root, jeepHand(j)); inst.root.updateMatrixWorld(true); for (const s of ['L', 'R']) solveLeg(...inst.rig.legs[s], inst.rig.feet[s === 'L' ? 0 : 1], jeepFoot(j, 1, s, _v).clone(), _w.set(-1, 0, 0).applyQuaternion(inst.root.quaternion).clone()); };
  } else if (p.mount) {
    const a = p.mount; T.mode = 'seat'; T.on = a; m.near1 = true; m.clip = m.rest = 'idle'; say('ride');
    m.hold = root => { rearSeat(a, root.position); root.position.y -= 0.98; root.rotation.set(a.rp ?? a.pitch ?? 0, a.yaw, 0, 'YXZ'); m.pos.set(a.pos.x, a.pos.y, a.pos.z); m.yaw = a.yaw; };
    m.pose = inst => { legs(inst, LEGS.ride); for (const [n, g] of [['L', 1], ['R', -1]]) { bend(inst.arms[n][0], inst.root, 1, 0, 0, -0.95); bend(inst.arms[n][0], inst.root, 0, 0, 1, g * -0.25); bend(inst.arms[n][1], inst.root, 1, 0, 0, -0.75); } };
  } else if (p.sit && p.sit.si != null && p.sit.sp != null) {
    const s = town.seats[p.sit.si], o = spotPos(s, 1 - p.sit.sp); T.mode = 'seat'; T.on = p.sit; m.near1 = true; m.clip = m.rest = 'sit'; m.pos.set(o.x - Math.sin(s.yaw) * 0.05, s.y + 0.08 - (m.body?.sitHip ?? 0.5), o.z - Math.cos(s.yaw) * 0.05); m.yaw = s.yaw; m.ground = (x, z) => Math.max(hAt(x, z), townFloor(x, z, s.y) ?? -1e9); say('bench');
  }
}
const hipOf = root => { let y = 0.9; root.traverse(q => { if (q.name === 'Bip01') y = q.position.y; }); return y; };
function standWith(p) {
  const m = T.m, on = T.on; free(); T.mode = 'with'; m.clip = m.rest = 'idle'; m.ground = ground; trail = []; let x, z; if (on?.body) [x, z] = stepOut(on, 1); else { [x, z] = beside(p, 0.85); if (!clear(x, z, p.pos.y)) { side = -side; [x, z] = beside(p, 0.85); } } m.pos.set(x, ground(x, z, p.pos.y), z); T.on = null;
}

/* ---------- hand in hand ---------- */
// the arm put so that the wrist is at a place in the world: the shoulder turned towards it, the elbow bent as much as is left over
const _s = new THREE.Vector3(), _e = new THREE.Vector3(), _h = new THREE.Vector3(), _t = new THREE.Vector3(), _i = new THREE.Quaternion();
function reach([up, low, hand], root, at, w = 1) {
  if (!up || !low || !hand) return; root.updateMatrixWorld(true); up.getWorldPosition(_s); low.getWorldPosition(_e); hand.getWorldPosition(_h); const a = _s.distanceTo(_e), b = _e.distanceTo(_h); _t.copy(at).sub(_s); const d = clamp(_t.length(), 0.12, a + b - 0.004); _t.normalize();
  const back = _w.set(0, -0.35, -1).applyQuaternion(root.quaternion); back.addScaledVector(_t, -back.dot(_t)).normalize(); const c = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), el = _v.copy(_s).addScaledVector(_t, a * c).addScaledVector(back, a * Math.sqrt(1 - c * c));
  _i.setFromUnitVectors(_e.sub(_s).normalize(), el.clone().sub(_s).normalize()); turnWorld(up, _q.identity().slerp(_i, w)); low.getWorldPosition(_e); hand.getWorldPosition(_h); _i.setFromUnitVectors(_h.sub(_e).normalize(), _s.copy(at).sub(_e).normalize()); turnWorld(low, _q.identity().slerp(_i, w));
}
const HP = new THREE.Vector3(); const jeepHand = j => j.body.localToWorld(HP.set((seatOf(j, 0).x + seatOf(j, 1).x) / 2 + 0.02, seatOf(j, 0).y + 0.32, seatOf(j, 0).z + 0.2));
// where the two hands are: between you, a little ahead, swinging with the step
function handPoint(p, m) { const k = clamp(p.speed / 1.6, 0, 1), sw = Math.sin((T.ph = (T.ph || 0)) * 1) * 0.07 * k; return HP.set((p.pos.x + m.pos.x) / 2 + Math.sin(p.yaw) * (0.05 + sw), (p.pos.y + m.pos.y) / 2 + 0.83 + 0.015 * k, (p.pos.z + m.pos.z) / 2 + Math.cos(p.yaw) * (0.05 + sw)); }
const armOf = (body, s) => { const A = body.arms?.[s]; if (!A) return []; A.hand ||= A[1]?.children.find(c => c.isBone && /Hand/.test(c.name)); return [A[0], A[1], A.hand]; };
/** your own arm (player.js hooks), and hers */
export function handsMeet(body, model, p) { const m = T.m; if (!m?.body || T.mode !== 'with' || Math.hypot(m.pos.x - p.pos.x, m.pos.z - p.pos.z) > 1.15) return; reach(armOf(body, side > 0 ? 'L' : 'R'), model, handPoint(p, m)); }
hooks.drive = (body, model) => { const p = T.player; if (p?.hand?.lana && T.mode === 'seat' && p.drive && Math.abs(p.drive.steer) < 0.35) reach(armOf(body, 'R'), model, jeepHand(p.drive)); };

/* ---------- to bed ---------- */
// She keeps her own hours (bedtime.js): up the stairs, sits down on the bed, lies down, draws up the quilt and sleeps; and in the
// morning the same the other way round, and down to the kitchen. Nobody waits for anybody: you may be there before her or after.
export const hoursNow = (n = days.n) => hoursOn(n);
const day = () => days.n, late = () => !share.on && inBedAt(sky.tod, day());
/** in: she is in it already (you were not there to see her come) */
function toBed(H, there) {
  const m = T.m, p = T.player; if (p.hand?.lana) p.hand = null; if (T.open) closeMenu(); T.H = H; if (m.clip === 'sit') { m.pos.x += Math.sin(m.yaw) * 0.55; m.pos.z += Math.cos(m.yaw) * 0.55; m.pos.y = ground(m.pos.x, m.pos.z, H.floor); }
  free(); T.mode = 'bed'; m.ground = null; m.path = []; m.at = null; m.clip = m.rest = 'idle'; m.pose = null; const [x, z] = toWorld(H, ...STAND), seek = there ? null : finder(H, m.pos, { x, z, y: H.bed.y });
  if (there) { m.pos.set(x, H.bed.y, z); m.yaw = H.yaw + Math.PI / 2; bedS = { step: 'in', t: 9, k: 1, r: 1, q: 1 }; m.asleep = T.asleep = true; inBed(); return; }
  bedS = { step: 'go', t: 0, k: 0, r: 0, q: 0, seek };
}
// (under the quilt the frock and the legs are drawn in to nothing, for their stiff folds would come through it; its own shape is what is seen)
function tuck(inst, on) { if (!!inst.tucked === on) return; inst.tucked = on; inst.skirts ||= (() => { const l = []; inst.root.traverse(q => { if (q.isBone && /^skirt\d_0$/.test(q.name)) l.push(q); }); return l; })(); for (const b of [...inst.skirts, inst.rig?.legs.L[0], inst.rig?.legs.R[0]]) b?.scale.setScalar(on ? 0.01 : 1); }
function inBed() { const m = T.m; m.near1 = true; m.hold = () => { }; m.pose = inst => { const B = bedS; if (!B) return; tuck(inst, B.q > 0.93); lieDown(inst, T.H, B.k, B.r, B.k > 0.9 ? Math.sin(performance.now() / 1000 * 1.35) * 0.014 : 0); }; }
function follow(m, dt, turn, B) {   // (true: she is there)
  const w = B.way[0]; if (!w) return true; const dx = w[0] - m.pos.x, dz = w[1] - m.pos.z, l = Math.hypot(dx, dz); if (l < 0.08) { B.way.shift(); return !B.way.length; } openDoors(T.H, m.pos);
  const p = T.player, block = !p.busy && Math.hypot(p.pos.x - m.pos.x, p.pos.z - m.pos.z) < 0.7 && Math.abs(p.pos.y - m.pos.y) < 1 && (dx * (p.pos.x - m.pos.x) + dz * (p.pos.z - m.pos.z)) > 0; if (block && (B.held = (B.held || 0) + dt) < 2.5) { m.clip = 'idle'; return false; } if (!block) B.held = 0;
  const st = Math.min(l, 1.1 * dt); m.pos.x += dx / l * st; m.pos.z += dz / l * st; const y = houseFloor(m.pos.x, m.pos.z, m.pos.y + 0.3) ?? m.pos.y; m.pos.y += (y - m.pos.y) * (1 - Math.exp(-14 * dt)); m.speed = 1.1; m.clip = 'idle'; turn(Math.atan2(dx, dz), 8); return false;
}
function stepBed(m, dt, turn) {
  const B = bedS, H = T.H; if (!B) return; B.t += dt; m.speed = 0; const next = s => { B.step = s; B.t = 0; }, out = H.yaw + Math.PI / 2, near = Math.hypot(T.player.pos.x - m.pos.x, T.player.pos.z - m.pos.z) < 7 && Math.abs(T.player.pos.y - m.pos.y) < 1.5;
  if (B.seek) { m.clip = 'idle'; const w = B.seek(); if (!w) return; B.seek = null; B.way = w; if (!w.length && B.step === 'go') { toBed(H, true); return; } }   // (she thinks for a moment which way to go)
  if (B.step === 'go') { if (follow(m, dt, turn, B)) { next('turn'); if (near) say('bed', { quiet: true }); } }
  else if (B.step === 'turn') { turn(out, 5); if (B.t > 0.8) { m.clip = m.rest = 'sit'; inBed(); next('sit'); } }
  else if (B.step === 'sit') { turn(out, 9); B.r = Math.min(1, B.t / 0.9); if (B.t > 1.7) next('down'); }
  else if (B.step === 'down') { B.k = Math.min(1, B.t / 2.9); if (B.t > 2.9) next('in'); }
  else if (B.step === 'in') { B.k = 1; B.r = 1; B.q = Math.min(1, Math.max(B.q, (B.t - 0.2) / 1.3)); if (B.t > 1.6) m.asleep = T.asleep = true; if (B.t > 2 && !late() && !rest.on) getUp(false); else if (B.t > 2 && !late() && rest.wait && B.t > (B.wakes || 2)) getUp(false); }
  else if (B.step === 'up') { if (B.t > 0.5) m.asleep = T.asleep = false; B.q = Math.max(0, 1 - Math.max(0, B.t - 0.5) / 0.9); B.k = 1 - Math.min(1, Math.max(0, B.t - 1.3) / 2.8); if (B.t > 4.1) { next('sat'); m.yaw = out; } }
  else if (B.step === 'sat') { B.k = 0; if (B.t > 1.3) { next('rise'); m.clip = m.rest = 'idle'; } }
  else if (B.step === 'rise') { B.r = Math.max(0, 1 - B.t / 0.9); if (B.t > 0.95) {
    const mine = B.mine; quiltAway(); free(); const [x, z] = toWorld(H, ...STAND); m.pos.set(x, H.bed.y, z); m.yaw = out; if (mine) { bedS = null; T.mode = 'with'; m.ground = ground; trail = []; Object.assign(G, { go: false, sp: 0, lx: null, slotT: 0, idle: 3 }); } else { B.seek = finder(H, m.pos, H.spots.range); B.way = null; next('off'); } } }
  else if (B.step === 'off') { if (!B.way.length || follow(m, dt, turn, B)) { bedS = null; const y = m.pos.y; goHome(); m.at = 'range'; m.path = []; m.there = true; if (Math.abs(y - H.floor) > 1) m.at = null; } }
  if (bedS === B && B.k > 0) quiltTo(H, m.body?.root.parent, B.q, rest.on); else if (bedS === B) quiltAway();
}
/** where your eyes go in the morning, if she lies there still; null: she is up */
export function lookTo() { const m = T.m; if (T.mode !== 'bed' || !m || !bedS || bedS.step === 'off') return null; if (bedS.k < 0.6) return new THREE.Vector3(m.pos.x, T.H.bed.y + 1.15, m.pos.z); const [x, z] = toWorld(T.H, HIP[0], HIP[1] - 0.72); return new THREE.Vector3(x, T.H.bed.pillow.y + 0.08, z); }
/** she lies on that side of the bed: E there is for her, not for the bed */
export const hers = p => { if (T.mode !== 'bed' || !T.H || !T.asleep) return false; const [u] = toLocal(T.H, p.pos.x, p.pos.z); return u > 5; };
/** mine: you woke her, and she stays with you; else she goes down to the kitchen */
export function getUp(mine = true) { if (!bedS || !/^(in|down)$/.test(bedS.step)) return; bedS.mine = mine; if (mine) T.woken = late(); bedS.step = 'up'; bedS.t = 0; }
/** (for pictures: her held at one moment of it) */
export function lieAt(k, q) { if (T.mode !== 'bed') toBed(houses.home, true); bedS.step = 'held'; T.m.clip = T.m.rest = 'sit'; Object.assign(bedS, { k, q, r: 1 }); T.m.asleep = T.asleep = q >= 1; }
/** the first morning: she lies beside you, and wakes when she is told to (player/opening.js) */
export function liesThere() { const H = houses.home; if (!T.m || T.mode === 'held' || share.on || !H?.bed) return; toBed(H, true); bedS.wakes = 1e9; }
export function wakesNow() { if (T.asleep) { say('wake'); getUp(false); T.woken = late(); } }
/** you have slept, and it is morning: is she up before you, just waking, or asleep still? */
export function nightPassed() {
  const m = T.m, H = houses.home; if (!m || T.mode === 'held' || share.on || !H?.bed) return; T.cross = Math.max(0, T.cross - 1); love(2); T.woken = false; const up = hoursOn(day()).up;
  if (up < sky.tod - 0.3) { quiltAway(); bedS = null; if (T.mode !== 'home') goHome(); m.at = 'range'; m.path = []; m.there = true; m.pos.set(H.spots.range.x, H.floor, H.spots.range.z); return; }
  toBed(H, true); if (up <= sky.tod) bedS.wakes = 9 + 3 + Math.random() * 2;
}

/* ---------- each frame ---------- */
export function tickTogether(dt, p, H) {
  T.player = p; const m = T.m; if (!m) return; T.ph = (T.ph || 0) + dt * (p.speed > 2.6 ? 9 : 5.4) * clamp(p.speed, 0, 1.3); if (m.body?.tucked && !m.hold) tuck(m.body, false); if (!late()) T.woken = false;
  if (T.mode === 'held') { last = null; m.sayLevel = voice && !voice.over && m.sayT > 0 ? voice.level() : -1; if (share.on) { m.label = null; tie(null); goHome(); } return; }
  // (her bedtime: at home, or in the house with you; not while you sleep yourself, that is settled in the morning)
  if (H?.bed && H.rooms && !rest.on && !T.woken && late() && (T.mode === 'home' || T.mode === 'with' && !!roomNow(H, p.pos) && !p.sit && !p.hand?.lana)) { if (T.mode === 'with') say('coming'); toBed(H, T.mode === 'home' && !(roomNow(H, p.pos) || Math.hypot(p.pos.x - H.x, p.pos.z - H.z) < 16)); return; }
  if (T.mode === 'home') { last = null; return; } m.sayLevel = voice && !voice.over && m.sayT > 0 ? voice.level() : -1;
  if (share.on) { quiltAway(); bedS = null; goHome(); return; }
  if (T.mode === 'bed') return;
  if (!T.with()) return; const sat = p.drive || p.mount || (p.sit?.sp != null ? p.sit : null);
  if (p.drive?.plane) { if (T.mode === 'seat') standWith(p); T.wait = 0; T.mode = 'with'; m.speed = 0; m.clip = 'idle'; return; }   // (there is one seat in it: she waits where she is)
  if (T.mode === 'with' && sat) { const d = Math.hypot(m.pos.x - p.pos.x, m.pos.z - p.pos.z); T.wait = (T.wait || 0) + dt; if (p.mount ? T.wait > 1.2 && d < 6 || T.wait > 4 : T.wait > 1 && d < 3.4 || T.wait > 3.5) { if (d < 60) { T.wait = 0; sitWith(p); } } } else if (T.mode === 'seat' && sat !== T.on) { if (sat) { T.on = null; standWith(p); } else standWith(p); } else T.wait = 0;
  if (p.pos && last && T.mode === 'with' && Math.hypot(p.pos.x - last.x, p.pos.z - last.z) > 12) arrive(p); last = { x: p.pos.x, z: p.pos.z };
  // what there is to say on the way
  shotT -= dt; sawT -= dt; if (p.knockedOut || T.open || people.talking) return; if ((talkT -= dt) > 0) return; const h = sky.tod, inTown = town.shops.some(s => Math.hypot(s.x - p.pos.x, s.z - p.pos.z) < 22), day = Math.floor(h);
  if (T.cross > 0) { talkT = 60; return; }
  if (T.mode === 'seat') { if (p.drive) say(Math.abs(p.drive.speed) > 13 ? 'fast' : 'jeep'); else if (p.sit) say('chat'); else talkT = 40; }
  else if ((h > 19.5 || h < 4) && lateSaid !== day) { lateSaid = day; say('late'); } else if (weather.l.rain > 0.35 && Math.random() < 0.6) say('wet'); else if (weather.l.snow > 0.3 && Math.random() < 0.6) say('cold'); else if (inTown && Math.random() < 0.6) say('town'); else if (p.speed > 0.4) say('walk'); else say(Math.random() < 0.5 ? 'chat' : 'walk');
}
// blood, and shots: she sees it, and it is not forgotten at once
on('killed', ({ x, z }) => { const m = T.m; if (!m || !T.with() || Math.hypot(m.pos.x - x, m.pos.z - z) > 45 || sawT > 0) return; sawT = 6; T.cross = Math.min(3, T.cross + 1); love(-12); if (T.player.hand?.lana) T.player.hand = null; setTimeout(() => say('fear'), 700); if (T.love < 15 && T.mode === 'with') { T.mode = 'away'; T.awayT = 0; } });
on('gunshot', from => shotNear(from));
function shotNear(from) { const m = T.m; if (!m || !T.with() || shotT > 0 || sawT > 0 || Math.hypot(m.pos.x - from.x, m.pos.z - from.z) > 40) return; shotT = 14; say('shots'); }
part('lana', { get: () => ({ love: T.love, cross: T.cross, with: T.with() }), set: v => { T.love = clamp(+v?.love || 60, 0, 100); T.cross = clamp(v?.cross | 0, 0, 3); T.again = !!v?.with; } });
export function comeAgain() { if (T.again && T.m && T.mode === 'home' && !share.on) { T.again = false; join(); arrive(T.player); } }
