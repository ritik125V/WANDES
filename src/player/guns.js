// The wanderer's guns: an old break-top revolver, a hammer shotgun, a bolt-action with a telescope, and a submachine gun, which goes
// on firing for as long as the button is held. Chosen as in GTA: Tab held
// opens the wheel (ui/wheel.js), the mouse wheel goes from one to the next, Q takes the last one out or puts it away; the right
// mouse button aims, the left fires (held: again and again), R loads, and an empty gun is loaded by itself. How it sits in the
// hands is armed.js; what a bullet meets, world/ballistics.js; what it does to somebody, world/people.js and world/blood.js.
// Children, the story's people and whoever else is kept out of fights cannot be shot at: the gun is lowered instead.
import { feel } from '../pad/feel.js';
import { sky } from '../world/sky.js';
import { jolt, meetsBody } from '../world/jolt.js';
import * as THREE from 'three';
import { clamp, lerp } from '../core/math.js';
import { emit } from '../core/events.js';
import { hAt } from '../world/data.js';
import { player, cam, hooks, moveName, bodyLayer, character } from './player.js';
import { modeOf } from './modes.js';
import { WEAPONS } from './weapons.js';
import { arms as mine, has, fillUp } from './arsenal.js';
import { Armed } from './armed.js';
import { heartOf } from './shelter.js';
import { trace, meets, solidAt } from '../world/ballistics.js';
import { glassShot } from '../world/glass.js';
import { people, hitPerson, scarePeople, aimedAt } from '../world/people.js';
import { keepers, rouse, rouseNear } from '../world/keepers.js';
import { animals, scareAnimals, hurtAnimal, oursAlone } from '../world/animals.js';
import { untouchable } from '../characters/profiles.js';
import { net, sendHit } from '../net/multiplayer.js';
import { gunshot, gunClick, gunWork } from '../audio/nature.js';
import { bleed } from '../world/blood.js';
import { town, townSolid } from '../world/town.js';
import { toWorld } from '../world/houses.js';
import { shelter } from './shelter.js';
import { vitals } from './combat.js';
import { partHit } from '../world/fall.js';
import { lens, cues, breathe, drawScope, kickScope, turnRing, scopeFov, scopeSlow, flyBall, BALL, RISE } from './scope.js';
import { input } from '../ui/input.js';
import { breath } from '../audio/ambience.js';
import { heartBeat } from '../audio/nature.js';

// (what somebody stands: wits.js. Two or three balls of the revolver, one in the head; one of the rifle anywhere)
// rounds: what it holds; gap: s between shots; load: s to load it; dmg: of one ball; cone: how wide it throws, rad (aimed, from the hip); far: m
export const GUNS = {
  revolver: { rounds: 6, gap: 0.5, load: 2.6, dmg: 38, balls: 1, cone: [0.004, 0.03], far: 220, kick: 1, fov: 44, vol: 0.8, tone: 'revolver' },
  shotgun: { rounds: 2, gap: 0.45, load: 2.4, dmg: 13, balls: 9, cone: [0.028, 0.045], far: 90, kick: 1.5, fov: 46, vol: 1.1, tone: 'shotgun' },
  rifle: { rounds: 5, gap: 1.5, load: 3.2, dmg: 170, balls: 1, cone: [0.00022, 0.04], far: 950, kick: 1.25, fov: 11, vol: 1, tone: 'rifle' },
  // (auto: ten a second while it is held; climb: how much of its kick lifts the view, which would else go through the roof)
  smg: { rounds: 32, gap: 0.1, load: 2.7, dmg: 24, balls: 1, cone: [0.009, 0.045], far: 160, kick: 0.45, climb: 0.42, fov: 46, vol: 0.7, tone: 'smg', auto: true },
};
const ORDER = ['revolver', 'shotgun', 'rifle', 'smg'], LIFE = { horse: [0.6, 1.9], yak: [0.8, 1.8], sheep: [0.42, 1], goat: [0.38, 1], dog: [0.3, 0.7] };
export const guns = { id: null, out: false, aiming: false, aim: 0, w: 0, loaded: mine.loaded, cool: 0, load: -1, seq: 0, tins: [], last: null, trigger: false, over: null, hitT: 0, killed: false, onToast: null, talking: () => false };
const WORKS = { revolver: [[0.02, 'Open'], [0.16, 'Eject'], [0.4, 'Round'], [0.5, 'Round'], [0.6, 'Round'], [0.7, 'Round'], [0.86, 'Shut']], shotgun: [[0.02, 'Open'], [0.38, 'Round'], [0.62, 'Round'], [0.84, 'Shut']], rifle: [[0.02, 'Open'], [0.24, 'Round'], [0.38, 'Round'], [0.52, 'Round'], [0.66, 'Round'], [0.82, 'Shut']], smg: [[0.14, 'Open'], [0.7, 'Round'], [0.86, 'Shut']] };   // (how far into the loading each is heard)
let arms = null, body = null, scene = null, raise = 0, fovWas = 0, scoped = false, kickV = 0, bloom = 0, T = 0, said = -99, hand = 'none';
let tightT = 0, side = 0.5;
const _g0 = new THREE.Vector3(), _g1 = new THREE.Vector3(), _o = new THREE.Vector3(), _d = new THREE.Vector3(), _p = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();

// may a gun be in the hands now? 'no': something else has them for good (a saddle, a wheel, water); 'wait': only for a moment (a wall climbed)
function free() {
  const m = modeOf(player); if (m === 'vault' || (m === 'foot' && (player.touch || moveName()))) return 'wait';
  return m === 'foot' && !player.hand && !player.emote && !guns.talking() ? 'yes' : 'no';
}
export function toggleGun() {
  if (guns.out) { putAway(); return; } if (free() === 'no') return;
  if (!has(guns.id)) guns.id = 'revolver'; guns.out = true; guns.cool = 0.45; gunClick({ f: player.pos, dy: 1.2 }, 'draw'); guns.onToast?.(WEAPONS[guns.id].name + '. Right mouse: aim, left: fire, R: load, Tab: choose another');
}
/** from the wheel: this one, or null for bare hands */
export function chooseGun(id) { if (!id) { putAway(); return; } if (!has(id)) { guns.onToast?.(`You have no ${WEAPONS[id].name.toLowerCase()}. The gunsmith sells one`); return; } if (guns.out && guns.id === id) return; if (free() === 'no') { guns.onToast?.('Not now'); return; } guns.id = id; guns.out = false; guns.load = -1; guns.aiming = guns.aiming && true; const aim = guns.aiming; toggleGun(); guns.aiming = aim; }
/** the mouse wheel: the next one round, bare hands among them */
export function turnGun(d) { const L = [null, ...ORDER.filter(has)], i = (L.indexOf(guns.out ? guns.id : null) + d + L.length) % L.length; chooseGun(L[i]); }
export function nextGun() { if (free() === 'no') return; const L = ORDER.filter(has); guns.id = L[(L.indexOf(guns.id) + 1) % L.length]; guns.out = false; guns.load = -1; toggleGun(); }
export function putAway() { if (!guns.out) return; guns.out = guns.aiming = false; guns.load = -1; gunClick({ f: player.pos, dy: 1 }, 'draw'); }
export function setAim(on) { const was = guns.aiming; guns.aiming = !!on && guns.out; if (guns.aiming && !was && guns.id === 'revolver' && guns.loaded.revolver) gunWork({ f: player.pos, dy: 1.35 }, 'revolver', 'Cock', 0.3); }
export function reloadGun() { const G = GUNS[guns.id]; if (!guns.out || guns.load >= 0 || guns.loaded[guns.id] >= G.rounds || free() !== 'yes') return; if (!mine.spare[guns.id]) { if (T - said > 4) { said = T; guns.onToast?.(guns.loaded[guns.id] ? 'These are your last bullets' : 'No bullets left. The gunsmith sells them'); } return; } feel('load'); guns.load = 0; }
/** how much slower the view turns, looking down a telescope */
export const gunSlow = () => scoped ? scopeSlow() : lerp(1, 0.62, guns.aim) * (guns.aim > 0.5 && guns.over ? 0.6 : 1);   // (slower again across somebody: easier to stay on them)

cues.breath = (k, e) => breath(k === 'gasp' ? 1 : e, k === 'hold' ? 1.1 : 0.9); cues.heart = v => heartBeat(v);
/** the mouse wheel with the eye at the glass: its power; false if it is not */
export function ringTurned(s) { if (!scoped) return false; if (turnRing(s)) gunClick({ f: player.pos, dy: 1.5 }, 'round', 0.16); return true; }
/** how strongly the telescope draws near what lies along the view (people.js: who is seen there, far off) */
export const lensNow = () => scoped ? lens : null;
// the line of sight, from beside the player on: nothing between the camera and them counts
function sightLine(camera) { camera.getWorldDirection(_d); _o.copy(camera.position); return Math.max(0.2, (player.pos.x - _o.x) * _d.x + (player.pos.z - _o.z) * _d.z + 0.45); }
// the first living thing on the line, before `far`
function living(o, d, from, far) {
  let best = null, t; const see = (t, w) => { if (t != null && t > from && t < far) { far = t; best = { t, ...w }; } };
  // (one who is down is hit where the body lies: each limb of it)
  for (const m of people.list) if (m.body && m.fight?.mode === 'down') { if (Math.abs(m.pos.x - o.x) < 120 && Math.abs(m.pos.z - o.z) < 120 && !m.dead?.gone) see(meetsBody(m.body, m.pos, o, d), { m }); } else if (m.body) see(meets(o, d, m.pos, 0.3, m.clip === 'sit' || m.role === 'child' ? 1.38 : 1.78), { m });
  for (const k of keepers()) if (Math.abs(k.pos.x - o.x) < 90 && Math.abs(k.pos.z - o.z) < 90) see(meets(o, d, k.pos, 0.3, 1.78), { k });
  for (const r of net.remotes.values()) if (r.snaps.length && r.mode !== 'drive') see(meets(o, d, r.pos, 0.3, 1.78), { r });
  for (const a of animals.list) { const [r, h] = LIFE[a.kind] || [0.4, 0.8]; if (a.root?.visible !== false && !a.dead?.gone) see(a.dead ? meetsBody(a.body ||= { root: a.root }, a.pos, o, d, 1.5) : meets(o, d, a.pos, r, h), { a }); }
  for (const c of guns.tins) if (!c.v) see(meets(o, d, c.pos, 0.07, 0.17), { c });
  return best;
}
// (a shop is solid from wall to wall as far as walking goes, but its front stands open: over the counter, from before it, a ball goes in)
function openTo(w, wall, o) { const y = w.k?.yaw ?? (w.m?.lent ? w.m.lent.yaw : null), p = (w.k || w.m)?.pos; if (y == null || wall.kind === 'ground' || wall.y < p.y + 0.95 || wall.y > p.y + 2.5) return false; const dx = o.x - p.x, dz = o.z - p.z; return (dx * Math.sin(y) + dz * Math.cos(y)) / (Math.hypot(dx, dz) || 1) > 0.42; }
// (what they sit on or at does not save them: a bench, a chair or a table is a solid block for whoever walks, and lower than it for a ball)
function overLow(w, wall, d) { const m = w.m; if (!m || wall.kind === 'ground' || wall.kind === 'water' || m.clip !== 'sit' && !m.room || w.t - wall.t > (m.room ? 1.5 : 1.1)) return false; const y = m.pos.y + 1.75; for (let s = 0; s <= w.t - wall.t; s += 0.15) { const x = wall.x + d.x * s, z = wall.z + d.z * s; if (solidAt(x, y, z, y - hAt(x, z))) return false; } return true; }
// (a tea stall is boards at the back only: over its counter, from any other side, whoever sits or stands at it can be hit)
function acrossStall(w, wall, o) {
  const m = w.m || w.k; if (!m || wall.kind === 'ground' || wall.y < m.pos.y + 0.8) return false;
  const s = town.shops.find(s => s.tapri && s.spot && Math.abs(s.x - wall.x) < 2.6 && Math.abs(s.z - wall.z) < 2.6); if (!s) return false; const fx = s.spot.x - s.x, fz = s.spot.z - s.z, l = Math.hypot(fx, fz) || 1, side = p => ((p.x - s.x) * fx + (p.z - s.z) * fz) / l; return side(o) > -0.4 && side(m.pos) > -0.6;
}
// what the line meets first: { wall, who }
function sight(o, d, from, far) { const wall = trace(o, d, from, far); let who = living(o, d, from, wall ? wall.t : far); if (wall && !who) { who = living(o, d, from, Math.min(far, wall.t + 3.2)); if (who && !openTo(who, wall, o) && !overLow(who, wall, d) && !acrossStall(who, wall, o)) who = null; } return { wall, who: who || (wall ? pastThePost(o, d, from, far) : null) }; }
// (the camera looks over the shoulder: a door post, a corner or a wall can stand before it and not before the gun. Whoever is on the crosshair, and
// has nothing between them and the gun, is hit)
function pastThePost(o, d, from, far) { const w = living(o, d, from, Math.min(far, 60)); if (!w) return null; const x = o.x + d.x * w.t, y = o.y + d.y * w.t, z = o.z + d.z * w.t; for (const up of [0.12, 0.42]) { _g0.set(player.pos.x, player.pos.y + heartOf(player) + up, player.pos.z); _g1.set(x - _g0.x, y - _g0.y, z - _g0.z); const l = _g1.length(); if (l < 0.35) return w; const b = trace(_g0, _g1.divideScalar(l), 0.15, l - 0.1); if (!b || overLow({ ...w, t: l }, b, _g1)) return w; } return null; }
export const barred = m => m.role === 'child' || m.cast || untouchable(m);

export function fireGun(camera) {
  if (!guns.out || guns.load >= 0 || guns.cool > 0 || free() !== 'yes') return false; const G = GUNS[guns.id], at = { f: player.pos, dy: 1.4 };
  raise = 1.1;   // (from the hip: brought up as it fires, and kept up a moment)
  const from = sightLine(camera), seen = living(_o, _d, from, 60);
  if (seen?.m && barred(seen.m) || seen?.a && oursAlone(seen.a)) { if (T - said > 3) { said = T; guns.onToast?.('You lower the gun.'); } raise = 0; guns.aiming = false; guns.cool = 0.5; seen.m?.body.be?.react?.('startle'); return false; }
  if (!guns.loaded[guns.id]) { guns.cool = 0.35; feel('dry'); gunClick(at, 'dry'); if (mine.spare[guns.id] && T - said > 4) { said = T; guns.onToast?.('Empty: loading'); } reloadGun(); return false; }
  if (guns.aim < 0.5 && !guns.aiming) { guns.pending = 0.16; return true; }   // (up first)
  shoot(camera, G); return true;
}
function shoot(camera, G) {
  feel(guns.id); const from = sightLine(camera); guns.loaded[guns.id]--; guns.cool = G.auto ? Math.max(guns.cool, -0.04) + G.gap : G.gap; guns.seq++; player.gunSeq = guns.seq; arms?.kicked(G.kick); if (scoped) { kickScope(); kickV += 0.07; } else { kickV += G.kick * (G.climb ?? 1); cam.shake = Math.max(cam.shake || 0, 0.16 * G.kick); }
  _r.set(1, 0, 0).applyQuaternion(camera.quaternion); _u.set(0, 1, 0).applyQuaternion(camera.quaternion);
  const hurt = new Map(), d0 = _d.clone(), cone = lerp(G.cone[1], G.cone[0], guns.aim) + bloom * (scoped ? 0 : 0.012), hits = guns.last = [];
  if (guns.id === 'rifle') { const a = Math.random() * 6.283, k = Math.sqrt(Math.random()) * cone, v = d0.clone().addScaledVector(_r, Math.cos(a) * k).addScaledVector(_u, Math.sin(a) * k + RISE).normalize().multiplyScalar(BALL.v0), p = _o.clone().addScaledVector(d0, from), b = { p, v, o: _o.clone(), d0, gone: from, far: G.far, G, hits, first: true }; balls.push(b); b.done = !flyOn(b, 0.06); }
  else {
  for (let i = 0; i < G.balls; i++) {
    const a = Math.random() * 6.283, k = Math.sqrt(Math.random()) * cone, d = d0.clone().addScaledVector(_r, Math.cos(a) * k).addScaledVector(_u, Math.sin(a) * k).normalize();
    const { wall, who } = sight(_o, d, from, G.far);
    if (who) { const at = _o.clone().addScaledVector(d, who.t); hits.push({ ...who, at }); if (who.k) { who.m = rouse(who.k); if (!who.m) continue; } if (who.c) knock(who.c, d, at); else { const o = who.m || who.r || who.a, e = hurt.get(o) || { ...who, n: 0 }; e.n++; (e.d ||= []).push(d); hurt.set(o, e); } }
    else if (wall) { hits.push(wall); if (i < 5) strike(wall, d); }
  }
  land(hurt, G, _o);
  }
  bloom = Math.min(1, bloom + (G.auto ? 0.24 : 0.45));
  body?.updateMatrixWorld(true); const z = arms?.muzzle(_p.clone()) || _p.copy(player.pos).setY(player.pos.y + 1.4).clone(); flash(z, d0, G); report(z, G); if (guns.id === 'rifle' && guns.loaded.rifle) setTimeout(() => { if (guns.out && guns.id === 'rifle') gunWork({ f: player.pos, dy: 1.35 }, 'rifle', 'Bolt', 0.5); }, 430);
}
const balls = [];
const HURTS = { head: 3, body: 1, arm: 0.33, leg: 0.37 };   // (a rifle's ball through an arm or a leg: they live, unless it is the second)
// what it has struck, and what that does (o: whence the ball came last)
function land(hurt, G, o) {
  for (const e of hurt.values()) {
    if (e.m) { const was = e.m.dead, at = bleed(e.m, o, e.d[0]) || e.at || _p.copy(e.m.pos).setY(e.m.pos.y + 1.2); for (const d of e.d.slice(1, 5)) bleed(e.m, o, d, false); mist(at, e.d[0]); jolt(e.m, e.m.body, at, e.d[0], Math.min(1.7, 0.8 + 0.16 * e.n)); const part = partHit(e.m.body, at), k = G === GUNS.rifle ? HURTS[part] : at.y - e.m.pos.y > 1.52 && e.m.clip !== 'sit' || part === 'head' ? 3 : 1; hitPerson(e.m, G.dmg * e.n * k, { x: player.pos.x, z: player.pos.z, at: new THREE.Vector3(at.x, at.y, at.z), d: e.d[0], k: { rifle: 1.9, shotgun: 0.9 + 0.3 * e.n, revolver: 1.2, smg: 0.9 }[G.tone] }, 'gun'); guns.part = part; if (e.m.dead) e.m.dead.shot = true; guns.hitT = 0.28; guns.killed = !was && !!e.m.dead; }
    else if (e.a) { if (oursAlone(e.a)) continue; const at = bleed({ body: { root: e.a.root }, pos: e.a.pos, beast: true }, o, e.d[0]) || e.at; if (at) { mist(at, e.d[0]); jolt(e.a, e.a.body ||= { root: e.a.root }, at, e.d[0], 0.6); } guns.killed = hurtAnimal(e.a, G.dmg * e.n * 1.25, player.pos); guns.hitT = 0.28; }
    else if (e.r) { for (let q = Math.min(75, G.dmg * e.n); q > 0; q -= 25) sendHit(e.r.id, Math.min(25, q)); e.r.flinch = 1; guns.hitT = 0.28; guns.killed = false; }
  }
}
/** a ball on its way: through the air for dt, a few metres at a time */
function flyOn(b, dt) {
  const h = 0.012; for (; dt > 1e-5; dt -= h) {
    const o = b.p.clone(), l = flyBall(b.p, b.v, Math.min(h, dt)), d = b.p.clone().sub(o).divideScalar(l || 1); let { wall, who } = sightOn(o, d, l, b.first && b.gone < 30);
    if (who) { const at = o.clone().addScaledVector(d, who.t); b.hits.push({ ...who, t: b.gone + who.t, at }); if (who.k) { who.m = rouse(who.k); if (!who.m) return false; } if (who.c) knock(who.c, d, at); else land(new Map([[0, { ...who, at, n: 1, d: [d] }]]), b.G, o.clone().addScaledVector(d, -1.5)); return false; }
    if (wall) { wall.t += b.gone; b.hits.push(wall); strike(wall, d); return false; }
    b.gone += l; if (b.gone > b.far) return false;
  } b.first = false; return true;
}
function sightOn(o, d, l, near) { const wall = trace(o, d, 0, l); let who = living(o, d, 0, wall ? wall.t : l); if (wall && !who) { who = living(o, d, 0, wall.t + 3.2); if (who && !openTo(who, wall, o) && !overLow(who, wall, d) && !acrossStall(who, wall, o)) who = null; if (!who && near) who = pastThePost(o, d, 0, 30); } return { wall, who }; }
/** what everyone near makes of a shot: the sound of it, and who runs */
export function report(at, G) { rouseNear(at, 24); gunshot({ x: at.x, y: at.y, z: at.z }, G.vol, G.tone); scareAnimals(at, 130); scarePeople(at, 42); emit('gunshot', { x: at.x, y: at.y, z: at.z }); }

/** one of the valley's people has fired at you (people.js) */
people.onShoot = (m, at, d, hit) => { const G = GUNS.revolver; flash(at, d, G); gunshot({ x: at.x, y: at.y, z: at.z }, G.vol, G.tone); scareAnimals(at, 90); scarePeople(at, 30, true); if (hit) return; const w = trace(at, d, 0.4, 60); if (w) strike(w, d); };

/** a friend in the room has fired: seen and heard here, from their gun */
export function friendShot(arms, id, pos, yaw, pitch) { const G = GUNS[id]; if (!G) return; const at = arms?.muzzle(new THREE.Vector3()) || new THREE.Vector3(pos.x, pos.y + 1.4, pos.z), cp = Math.cos(pitch); arms?.kicked(G.kick); flash(at, new THREE.Vector3(Math.sin(yaw) * cp, -Math.sin(pitch), Math.cos(yaw) * cp), G); report(at, G); }

/* ---- what is seen of a shot: the flash, the smoke, what is thrown up where it lands ---- */
const puffs = [], marks = []; let puffI = 0, markI = 0, flashT = 0, flare = null;
const soft = (hard, spikes = 0) => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.translate(32, 32); for (let i = 0; i < spikes; i++) { g.rotate(6.283 / spikes + (i % 3) * 0.2); const l = 18 + (i * 7) % 13, k = g.createLinearGradient(0, 0, l, 0); k.addColorStop(0, 'rgba(255,220,150,.9)'); k.addColorStop(1, 'rgba(255,140,40,0)'); g.fillStyle = k; g.beginPath(); g.moveTo(0, -4); g.lineTo(l, 0); g.lineTo(0, 4); g.fill(); } const r = g.createRadialGradient(0, 0, 0, 0, 0, spikes ? 15 : 31); r.addColorStop(0, `rgba(255,255,255,${hard})`); r.addColorStop(0.45, `rgba(255,255,255,${hard * 0.45})`); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(-32, -32, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
export function buildGuns(sc, home) {
  scene = sc; const smoke = soft(0.75);
  for (let i = 0; i < 26; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smoke, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; sc.add(s); puffs.push({ s, v: new THREE.Vector3(), t: 1, T: 1 }); }
  flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft(1, 9), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, color: new THREE.Color(4, 2.8, 1.5) })); flare.visible = false; sc.add(flare);
  const hole = new THREE.CircleGeometry(0.022, 8), hm = new THREE.MeshBasicMaterial({ color: '#14100c', transparent: true, opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -2 }); for (let i = 0; i < 24; i++) { const h = new THREE.Mesh(hole, hm); h.visible = false; sc.add(h); marks.push(h); }
  if (home) buildTins(home);
}
function puff(at, v, size, grow, T, color, op) { const p = puffs[puffI++ % puffs.length]; p.s.position.copy(at); p.v.copy(v); p.size = size; p.grow = grow; p.t = 0; p.T = T; p.op = op; p.s.material.color.set(color).multiplyScalar(1 - 0.88 * sky.night); p.s.material.rotation = Math.random() * 6; p.s.visible = true; }
// (a breath of it in the air, gone at once; what is seen of it is the drops: blood.js)
const mist = (at, d) => { for (let i = 0; i < 2; i++) puff(at.clone ? at.clone() : new THREE.Vector3(at.x, at.y, at.z), _u.copy(d).multiplyScalar(1.6 + i).add({ x: 0, y: 0.2, z: 0 }), 0.03, 0.2, 0.14 + i * 0.05, '#4a0506', 0.5); };
export function flash(at, d, G) {
  if (!flare) return; flare.position.copy(at).addScaledVector(d, 0.05); flare.scale.setScalar(0.42 * Math.sqrt(G.kick)); flare.material.rotation = Math.random() * 6; flare.visible = true; flashT = 0.045;
  if (scoped && G.tone === 'rifle') { puff(_p.copy(at).addScaledVector(d, 1.2), _u.copy(d).multiplyScalar(3).add({ x: 0, y: 0.5, z: 0 }), 0.1, 0.5, 0.5, '#d9d6cf', 0.14); return; }   // (the eye looks over it, through the glass)
  for (let i = 0; i < (G.auto ? 1 : 4); i++) puff(_p.copy(at).addScaledVector(d, 0.1 + i * 0.14), _u.copy(d).multiplyScalar(2.6 - i * 0.5).add({ x: 0, y: 0.25, z: 0 }), 0.12, 0.9 * G.kick, 1.3 + i * 0.25, '#d9d6cf', 0.3);
}
function strike(h, d) {
  if (h.t < 400 && glassShot(h, d)) return;   // (a window: the glass goes, and the ball with it)
  const at = _p.set(h.x, h.y, h.z).clone(), C = { ground: ['#8a7455', 3], stone: ['#a9a59c', 2.2], wood: ['#8b6a45', 1.6], water: ['#dfeaf0', 3.4] }[h.kind], n = h.kind === 'ground' ? new THREE.Vector3(hAt(h.x - 0.4, h.z) - hAt(h.x + 0.4, h.z), 0.8, hAt(h.x, h.z - 0.4) - hAt(h.x, h.z + 0.4)).normalize() : h.kind === 'water' ? new THREE.Vector3(0, 1, 0) : d.clone().negate();
  const far = Math.sqrt(Math.max(1, h.t / 25));   // (a long way off, enough of it to be seen by)
  for (let i = 0; i < 3; i++) puff(at, _u.copy(n).multiplyScalar(C[1] * (0.35 + 0.35 * i)).add({ x: (Math.random() - 0.5) * 0.5, y: 0.2, z: (Math.random() - 0.5) * 0.5 }), 0.06 * far, 0.75 * far, 0.7 + i * 0.25, C[0], 0.55);
  if (h.kind !== 'water' && h.t < 60) { const m = marks[markI++ % marks.length]; m.position.copy(at).addScaledVector(h.kind === 'ground' ? n : d, h.kind === 'ground' ? 0.012 : 0.0); m.quaternion.setFromUnitVectors(_r.set(0, 0, 1), n); m.visible = h.kind === 'ground'; }
  gunClick({ x: h.x, y: h.y, z: h.z }, h.kind);
}

/* ---- something to shoot at: old tins along a log, on the level ground by the cottage ---- */
function buildTins(h) {
  let best = null; for (let r = 13; r < 34; r += 1.5) for (let a = 0; a < 6.283; a += 0.26) {
    const x = h.x + Math.cos(a) * r, z = h.z + Math.sin(a) * r, g = hAt(x, z); if (townSolid(x, z)) continue; const sl = Math.max(Math.abs(hAt(x + 2, z) - g), Math.abs(hAt(x - 2, z) - g), Math.abs(hAt(x, z + 2) - g), Math.abs(hAt(x, z - 2) - g)), hx = (h.x - x) / r, hz = (h.z - z) / r;
    // (stood by the house, one shoots away from it; and there is ground behind them)
    const s = sl * 2 + Math.abs(r - 17) * 0.05 + Math.abs(g - h.floor) * 0.25 + (hAt(x - hx * 9, z - hz * 9) < g - 1.5 ? 0.4 : 0); if (!best || s < best.s) best = { s, x, z, yaw: Math.atan2(hx, hz) };
  }
  if (!best) return; const g = new THREE.Group(), y = Math.max(hAt(best.x, best.z), hAt(best.x + Math.cos(best.yaw), best.z - Math.sin(best.yaw)), hAt(best.x - Math.cos(best.yaw), best.z + Math.sin(best.yaw))) + 0.62, wood = new THREE.MeshStandardMaterial({ color: '#5b4630', roughness: 0.95 }), stone = new THREE.MeshStandardMaterial({ color: '#7d786d', roughness: 1 });
  const put = (geo, mat, x, yy, z, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, yy, z); m.rotation.z = rz; m.castShadow = m.receiveShadow = true; g.add(m); return m; }; g.position.set(best.x, y, best.z); g.rotation.y = best.yaw;
  put(new THREE.CylinderGeometry(0.11, 0.13, 2.5, 9), wood, 0, -0.11, 0, Math.PI / 2); for (const s of [-1, 1]) { const b = put(new THREE.DodecahedronGeometry(0.3, 0), stone, s * 0.9, -0.5, 0); b.scale.set(1, 1.15, 0.8); } scene.add(g);
  const tin = new THREE.CylinderGeometry(0.045, 0.045, 0.13, 14, 1), rust = ['#a9a69c', '#8e4b34', '#b7b2a6', '#7a6a48', '#9aa39a', '#a05a3a'].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, metalness: 0.7 }));
  for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(tin, rust[i]); m.castShadow = true; const c = Math.cos(best.yaw), s = Math.sin(best.yaw), u = (i - 2.5) * 0.36, pos = new THREE.Vector3(best.x + u * c, y - 0.005, best.z - u * s); scene.add(m); guns.tins.push({ m, pos, home: pos.clone(), v: null, t: 0 }); stand(guns.tins[i]); }
  guns.range = { x: best.x, z: best.z, yaw: best.yaw, home: h.kind };
}
const stand = c => { c.v = null; c.down = false; c.pos.copy(c.home); c.m.position.copy(c.home).y += 0.065; c.m.rotation.set(0, c.home.x * 9 % 6, 0); };
function knock(c, d, at) { c.v = new THREE.Vector3(d.x * 5 + (Math.random() - 0.5) * 2, 2.4 + Math.random() * 1.6, d.z * 5 + (Math.random() - 0.5) * 2); c.w = [8 + Math.random() * 14, Math.random() * 8]; c.t = 0; gunClick({ x: at.x, y: at.y, z: at.z }, 'tin'); }
function tinTick(dt) {
  if (!guns.range) return; const near = Math.hypot(player.pos.x - guns.range.x, player.pos.z - guns.range.z); let up = 0;
  for (const c of guns.tins) {
    if (!c.v) { up++; continue; } c.t += dt;
    if (!c.down) { c.v.y -= 9.8 * dt; c.m.position.addScaledVector(c.v, dt); c.m.rotation.x += c.w[0] * dt; c.m.rotation.z += c.w[1] * dt; const g = hAt(c.m.position.x, c.m.position.z) + 0.045; if (c.m.position.y < g) { c.m.position.y = g; if (c.v.y < -1.2) { gunClick({ x: c.m.position.x, y: g, z: c.m.position.z }, 'tin', 0.4); c.v.y *= -0.35; c.v.x *= 0.5; c.v.z *= 0.5; } else { c.down = true; c.m.rotation.set(Math.PI / 2, c.m.rotation.y, 0); } } }
  }
  if (!up && guns.tins.every(c => c.down)) { guns.clear = (guns.clear || 0) + dt; if (guns.clear > 3) { guns.clear = 0; guns.tins.forEach(stand); guns.onToast?.('You set the tins up again.'); } }
  else if (near > 60 && up < 6) guns.tins.forEach(stand);
}

/* ---- each frame ---- */
/** before the body moves: whether he walks as one does behind a gun (player.js reads player.aimYaw) */
export function gunsBefore(dt) {
  T += dt; const f = free(); if (guns.out && f === 'no') { guns.out = guns.aiming = false; guns.load = -1; }
  raise = Math.max(0, raise - dt); guns.cool -= dt; bloom = Math.max(0, bloom - dt * 1.6);
  const up = guns.out && f === 'yes' && (guns.aiming || raise > 0) && guns.load < 0; guns.aim += ((up ? 1 : 0) - guns.aim) * (1 - Math.exp(-(up ? 13 : 9) * dt)); if (guns.aim < 0.002) guns.aim = 0; if (guns.aim > 0.998) guns.aim = 1;
  player.aimYaw = up ? cam.yaw + Math.PI : null; if (!up) player.legYaw = lerp(player.legYaw || 0, 0, 1 - Math.exp(-10 * dt)); player.gunOut = guns.out ? guns.id : null; player.gunLoad = guns.load;
  if (guns.load >= 0) { const G = GUNS[guns.id], was = guns.load; guns.load += dt / G.load; const p = { f: player.pos, dy: 1.2 }, past = k => was < k && guns.load >= k; for (const [k, w] of WORKS[guns.id]) if (past(k)) gunWork(p, guns.id, w, 0.5); if (guns.load >= 1) { guns.load = -1; fillUp(guns.id); } }
}
hooks.hands = (layer, model, dt) => {
  if (body !== model) { arms?.dispose(); arms = new Armed(layer, model); body = model; hand = 'none'; }
  // in the hand; on the back once it has been out (the revolver goes under the coat)
  const f = free(), slot = guns.out ? 'hand' : arms.w > 0.25 && f !== 'no' && arms.slot === 'hand' ? 'hand' : guns.id && guns.id !== 'revolver' && !character.look?.pack ? 'back' : null, key = guns.id + '/' + slot; if (key !== hand) { hand = key; arms.wear(slot ? guns.id : null, slot).catch(() => { hand = 'none'; }); }
  const G = GUNS[guns.id]; arms.pose(dt, { want: guns.out && f === 'yes' ? 1 : 0, aim: guns.aim, yaw: player.aimYaw ?? player.yaw, pitch: cam.pitch, load: guns.load, cock: G && guns.cool > 0 && guns.seq ? clamp(1 - guns.cool / G.gap, 0, 1) : guns.aim > 0.6 ? 1e-3 : 0, sway: -(player.legYaw || 0), own: cam.fpv });
};
/** after the camera is placed: over the shoulder, or to the sights; the telescope; what a shot leaves in the air; the marks on screen */
export function gunsAfter(dt, camera) {
  kickV *= Math.exp(-9 * dt); cam.pitch = clamp(cam.pitch - kickV * dt * 0.55, cam.fpv ? -1.3 : -0.5, 1.25); cam.yaw += kickV * dt * 0.1;
  const a = guns.aim, G = GUNS[guns.id], long = guns.id === 'rifle', cp = Math.cos(cam.pitch); scoped = !!(long && guns.out && guns.aiming && a > 0.86);
  breathe(dt, { on: scoped, run: 1 - Math.min(1, vitals.en / 100), low: shelter.low, rest: !!shelter.at, hold: scoped && input.run(), moving: Math.min(1, player.speed / 1.4), yaw: cam.yaw, pitch: cam.pitch }); player.steady = scoped;
  if (a > 0 && G) {
    fovWas ||= camera.fov; _d.set(-Math.sin(cam.yaw) * cp, -Math.sin(cam.pitch), -Math.cos(cam.yaw) * cp); _r.set(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw));
    if (scoped) { _p.copy(player.pos); _p.y += 1.62 - 0.5 * shelter.low; camera.position.copy(_p); _d.addScaledVector(_r, lens.x).addScaledVector(_u.set(0, 1, 0), lens.y).normalize(); if (body) body.visible = false; }
    else if (cam.fpv) { const s = arms?.sight(_p); if (s && arms.w > 0.5) camera.position.lerp(s.addScaledVector(_d, guns.id === 'revolver' ? -0.46 : -0.2).add(_u.set(0, 0.006, 0)), a); }
    else {   // closer, and to the right, so the crosshair is past the shoulder; not into a wall or the ground
      const at = cam.tgt, len = camera.position.distanceTo(at), want = Math.min(len, 1.75); _p.copy(at).addScaledVector(_d, -want).addScaledVector(_r, 0.5).add(_u.set(0, 0.12, 0));
      // (no room at the shoulder: behind the head instead, and there it stays until there has been room for a while, or the crosshair would leap about)
      if (townSolidAt(_p)) tightT = 0.7; else tightT -= dt; side += ((tightT > 0 ? 0.05 : 0.5) - side) * (1 - Math.exp(-9 * dt)); _p.addScaledVector(_r, side - 0.5); _p.y = Math.max(_p.y, hAt(_p.x, _p.z) + 0.25); camera.position.lerp(_p, a);
    }
    camera.getWorldDirection(_u); _u.lerp(_d, a).add(camera.position); camera.lookAt(_u); if (scoped) camera.rotateZ(lens.roll);
  }
  const fov = scoped ? scopeFov() : fovWas ? lerp(fovWas, long ? 40 : G?.fov ?? fovWas, a) : 0; if (fovWas && Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); } if (!a) fovWas = 0;
  // first person: his own arms and the gun, the head left out of it
  const inView = cam.fpv && guns.out && !scoped, L = bodyLayer(); if (body && L?.head && !!L.head.userData.off !== inView) { L.head.userData.off = inView; L.head.scale.setScalar(inView ? 0.001 : 1); camera.near = inView ? 0.05 : 0.3; camera.updateProjectionMatrix(); } if (body && inView) body.visible = true;
  camera.updateMatrixWorld();
  // (only now is the line that of the crosshair: before this the camera stood further back)
  if (guns.pending > 0) { guns.pending -= dt; if (guns.pending <= 0 && guns.out && free() === 'yes' && guns.loaded[guns.id]) shoot(camera, GUNS[guns.id]); }
  // (held down, it goes on firing as fast as it can be fired)
  if (guns.trigger && guns.out && guns.cool <= 0 && !(guns.pending > 0) && guns.load < 0) fireGun(camera);
  guns.hitT = Math.max(0, guns.hitT - dt); overT -= dt; if (overT <= 0) { overT = 0.07; guns.over = null; if (guns.out && guns.aim > 0.3) { const from = sightLine(camera), w = sight(_o, _d, from, GUNS[guns.id].far * 0.6).who; if (w && !w.c && !(w.m && barred(w.m)) && !(w.a && oursAlone(w.a))) { guns.over = w.m || w.r || w.a || w.k; const m = w.m || (w.k && guns.aim > 0.6 && w.t < 32 ? rouse(w.k) : null); if (m && guns.aim > 0.6) aimedAt(m, player, 0.07); } } }
  if (flashT > 0 && (flashT -= dt) <= 0) flare.visible = false;
  for (const p of puffs) if (p.t < p.T) { p.t += dt; const k = p.t / p.T; p.v.multiplyScalar(Math.exp(-3.2 * dt)); p.s.position.addScaledVector(p.v, dt); p.s.scale.setScalar(p.size + p.grow * Math.sqrt(k)); p.s.material.opacity = p.op * (1 - k) * Math.min(1, k * 12); if (k >= 1) p.s.visible = false; }
  for (let i = balls.length; i-- > 0;) { const b = balls[i]; if (b.fresh === undefined) { b.fresh = false; if (b.done) balls.splice(i, 1); continue; } if (!flyOn(b, Math.min(dt, 0.1))) balls.splice(i, 1); }
  tinTick(dt); draw(); if (scoped) drawScope(el);
}
const townSolidAt = p => { const h = trace(p, _u.set(0, 1, 0), 0, 0.21); return !!h && h.kind !== 'water'; };
export const armsNow = () => arms;

/* ---- on the screen: the crosshair, the telescope, what is loaded ---- */
let el = null, shown = '', overT = 0;
function draw() {
  if (!el) { el = document.getElementById('gunui'); if (!el) return; el.x = el.querySelector('.xh'); el.n = el.querySelector('.rounds'); }
  const on = guns.out, gap = on ? Math.round(6 + (1 - guns.aim) * 12 + bloom * 9) : 0, k = [on, scoped, gap, guns.loaded[guns.id], mine.spare[guns.id], guns.load >= 0, guns.id, !!guns.over, guns.hitT > 0, guns.killed].join(); if (k === shown) return; shown = k;
  el.hidden = !on; document.body.classList.toggle('armed', on); el.classList.toggle('scope', scoped); document.body.classList.toggle('scoped', scoped); el.classList.toggle('on', !!guns.over); el.classList.toggle('hit', guns.hitT > 0); el.classList.toggle('kill', guns.hitT > 0 && guns.killed); el.x.style.setProperty('--g', gap + 'px'); if (on) { const n = GUNS[guns.id].rounds, l = guns.loaded[guns.id]; el.n.textContent = guns.load >= 0 ? 'Loading' : (n > 10 ? l : '\u25cf'.repeat(l) + '\u25cb'.repeat(n - l)) + ' / ' + mine.spare[guns.id]; el.n.classList.toggle('low', l + mine.spare[guns.id] <= n); el.n.setAttribute('aria-label', `${l} of ${n} loaded, ${mine.spare[guns.id]} more`); }
}
