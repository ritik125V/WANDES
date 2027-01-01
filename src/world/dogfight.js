// The guns in the nose of the army's aeroplanes, and the jets that come up after you when you take one of them, or a jeep, out of Fort Ironmoor.
// Two of them, and two more when those are down. They fly by dogAI.js: after you, past you, round again; away when you hit them. Roll and turn and they miss; get
// behind one and hold the left button. On the glass: a ring where your bullets go, a frame about each of them (an arrow when it is not in the picture),
// and a small ring ahead of it, which is where to aim. In a jeep you cannot fire back: they come over low, one after the other, until you have got away.
import * as THREE from 'three';
import { planes, drawJet, stripNear } from './planes.js';
import { AI, newJet, stepJet, struckJet, jetAim, leadTime } from './dogAI.js';
import { axes } from './flight.js';
import { fort } from './fort.js';
import { offFort } from './baseSite.js';
import { hAt, waterAt } from './data.js';
import { solidAt } from './ballistics.js';
import { people, hitPerson } from './people.js';
import { animals, hurtAnimal, oursAlone } from './animals.js';
import { untouchable } from '../characters/profiles.js';
import { puff, blast } from './bombs.js';
import { bit, ready, SMOKE, FIRE, SPARK } from './smoke.js';
import { gunshot, gunClick, jetAt } from '../audio/nature.js';
import { feel } from '../pad/feel.js';
import { share } from '../core/share.js';
import { emit, on } from '../core/events.js';
import { clamp } from '../core/math.js';

/** trigger: the button is held; down: how many you have shot down */
export const dogfight = { jets: [], trigger: false, down: 0, onToast: null, onHurt: null, shake: null };
const D = dogfight, SHOTS = 170, SPEED = 950, R = Math.random, tell = (t, ms = 4200) => D.onToast?.(t, ms), high = (x, z) => Math.max(hAt(x, z), waterAt(x, z));
let scene = null, rods = null, el = null, due = 0, wave = 0, spent = false, next = 0, gunT = 0, side = 0, told = false, flash = 0, lost = 0, pass = 0; const bullets = [], made = [], _v = new THREE.Vector3(), _w = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _z = new THREE.Vector3(0, 0, 1), NONE = new THREE.Matrix4().makeScale(0, 0, 0);
export function buildDogfight(sc) {
  scene = sc; rods = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.09, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 3.4, 1.3), transparent: true, opacity: 0.85, depthWrite: false, fog: false, toneMapped: false }), SHOTS); rods.frustumCulled = false; rods.visible = false; rods.name = 'tracers'; for (let i = 0; i < SHOTS; i++) rods.setMatrixAt(i, NONE); sc.add(rods);
}
const shoot = (x, y, z, d, mine, miss = null) => { if (bullets.length >= SHOTS) bullets.shift(); bullets.push({ x, y, z, d, mine, t: 0, miss }); };

/* ---------- yours ---------- */
const noseOf = j => axes(j.S.yaw, j.S.pitch, j.S.roll)[2];
/** the one you most nearly point at, and where it will be when a bullet gets there */
function aimed(j, n) {
  let best = null, b = 0.94; const v0 = n.map(q => q * j.S.speed); for (const J of D.jets) if (J.hp > 0) { const r = [J.x - j.pos.x, J.y + 1.2 - j.pos.y - 1.4, J.z - j.pos.z], d = Math.hypot(...r); if (d > 1100) continue; const u = J.d.map((q, i) => q * J.v - v0[i]), t = leadTime(r, u, SPEED), a = r.map((q, i) => q + u[i] * t), l = Math.hypot(...a), c = (a[0] * n[0] + a[1] * n[1] + a[2] * n[2]) / l; J.lead = [j.pos.x + a[0], j.pos.y + 1.4 + a[1], j.pos.z + a[2]]; if (c > b) { b = c; best = { J, a: a.map(q => q / l), c, d }; } } return best;
}
function fire(dt, j, n, at) {
  const G = j.K.guns; j.rounds ??= G.holds; if (!j.S.air && j.speed < 0.5 && stripNear(j.pos.x, j.pos.z, 6) && j.rounds < G.holds) { j.rounds = Math.min(G.holds, j.rounds + dt * 90); }
  gunT = Math.max(gunT - dt, D.trigger ? -0.1 : 0); if (!D.trigger || j.dead) return; if (j.rounds < 1) { if (gunT <= 0) { gunT = 0.5; gunClick({ f: j.pos, dy: 1.5 }, 'dry'); tell('The guns are empty. Stand on a strip and they are filled again', 2600); } return; }
  for (let k = 0; gunT <= 0 && k < 4; k++) {
    gunT += 1 / G.rate; j.rounds--; side = (side + 1) % G.at.length; _v.set(...G.at[side]); j.body.localToWorld(_v); let d = n; if (at && at.c > 0.9965) d = at.a;   // (near enough: they are laid so that they meet there)
    const s = 0.0035; shoot(_v.x, _v.y, _v.z, unit([d[0] + (R() - 0.5) * s * 2, d[1] + (R() - 0.5) * s * 2, d[2] + (R() - 0.5) * s * 2]), true); if (ready()) bit([_v.x + n[0] * 0.8, _v.y + n[1] * 0.8, _v.z + n[2] * 0.8], n.map(q => q * j.S.speed), [1, 1, 1, 1], 0.9, 0.05, FIRE);
    if (side === 0 || G.at.length < 2) { gunshot({ f: j.pos, dy: 1.5 }, 0.75, 'smg'); feel('shot', 0.25); D.shake?.(0.09); }
  }
}
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(q => q / l); };
/** how near the line from a to b passes to q */
const passes = (b, l, q, r) => { const x = q[0] - b.x, y = q[1] - b.y, z = q[2] - b.z, t = clamp(x * b.d[0] + y * b.d[1] + z * b.d[2], 0, l); return (x - b.d[0] * t) ** 2 + (y - b.d[1] * t) ** 2 + (z - b.d[2] * t) ** 2 < r * r; };
function fly(dt) {
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i], l = SPEED * dt; b.t += dt; let gone = b.t > 1.5;
    if (b.mine && !gone) for (const J of D.jets) if (J.hp > 0 && passes(b, l, [J.x, J.y + 1.7, J.z], 4.2)) { gone = true; flash = 0.12; const x = J.x + (R() - 0.5) * 3, y = J.y + 1.7 + (R() - 0.5), z = J.z + (R() - 0.5) * 3; if (ready()) { bit([x, y, z], J.d.map(q => q * J.v), [1, 1, 1, 1], 2.2, 0.16, FIRE); bit([x, y, z], J.d.map(q => q * J.v * 0.8), [0.2, 0.2, 0.2, 0.5], 1.6, 0.8, SMOKE); } if (struckJet(J, 6.5)) downed(J); break; }
    if (!gone) { const n = Math.max(1, Math.ceil(l / 5)); for (let k = 0; k < n && !gone; k++) { b.x += b.d[0] * l / n; b.y += b.d[1] * l / n; b.z += b.d[2] * l / n; const g = high(b.x, b.z), over = b.y - g; if (over <= 0 || over < 14 && solidAt(b.x, b.y, b.z, over)) { gone = true; lands(b, Math.max(b.y, g)); } } }
    if (gone) bullets.splice(i, 1);
  }
  rods.visible = bullets.length > 0; if (!rods.visible) return; for (let i = 0; i < SHOTS; i++) { const b = bullets[i]; if (b) { _q.setFromUnitVectors(_z, _w.set(...b.d)); rods.setMatrixAt(i, _m.compose(_v.set(b.x, b.y, b.z), _q, _s)); } else rods.setMatrixAt(i, NONE); } rods.instanceMatrix.needsUpdate = true;
}
// into the ground: earth thrown up, and whoever stands there
function lands(b, y) {
  if (ready()) { bit([b.x, y + 0.2, b.z], [(R() - 0.5) * 2, 3 + R() * 3, (R() - 0.5) * 2], [0.42, 0.36, 0.28, 0.6], 1.2, 0.9, SMOKE); if (R() < 0.3) bit([b.x, y + 0.2, b.z], [(R() - 0.5) * 6, 5, (R() - 0.5) * 6], [1, 1, 1, 1], 0.3, 0.3, SPARK); } if (!b.mine) return;
  const near = (p, r) => Math.abs(p.x - b.x) < r && Math.abs(p.z - b.z) < r && Math.abs(p.y - y) < 3, from = { x: b.x - b.d[0] * 30, z: b.z - b.d[2] * 30 }; for (const m of people.list) if (m.body && !m.dead && !m.room && !m.cast && !untouchable(m) && near(m.pos, 1.5)) { hitPerson(m, 70, from, 'gun'); break; } for (const a of animals.list) if (!a.dead && !oursAlone(a) && near(a.pos, 1.5)) { hurtAnimal(a, 70, from); break; }
}

/* ---------- theirs ---------- */
function jetOf(i) { if (!made[i]) { const m = drawJet(i); m.root.visible = false; if (m.under) m.under.visible = false; scene.add(m.root); made[i] = m; } return made[i]; }
function scramble(n, T, ground) {
  const back = T.v[0] || T.v[2] ? Math.atan2(-T.v[0], -T.v[2]) : R() * 6.28; for (let i = 0; i < n; i++) { const a = back + (i ? -0.55 : 0.45) + (ground ? (R() - 0.5) * 2 : 0), r = ground ? 1000 : 850 + i * 130, x = T.x + Math.sin(a) * r, z = T.z + Math.cos(a) * r, y = Math.min(AI.roof - 30, Math.max(high(x, z) + 110, T.y + (ground ? 170 : 50))), J = newJet({ x, y, z, d: unit([T.x - x, 0, T.z - z]), v: 95, side: i ? -1 : 1, M: jetOf(D.jets.length % 4) }); J.at = { x, y, z }; J.hum = jetAt(J.at, () => J.hp > 0 || J.mode === 'fall' ? 1 : 0); J.M.root.visible = true; D.jets.push(J); pose(J, 0); }
}
function pose(J, dt) { const m = J.M, pitch = Math.asin(clamp(J.d[1], -1, 1)); m.root.position.set(J.x, J.y, J.z); m.root.rotation.set(0, Math.atan2(J.d[0], J.d[2]), 0); m.body.rotation.set(-pitch, 0, J.roll, 'YXZ'); for (const f of m.fires) f.set(J.hp > 0 ? 0.8 : 0, J.t, 1); J.at.x = J.x; J.at.y = J.y; J.at.z = J.z; }
const away = J => { J.M.root.visible = false; J.hum?.(); D.jets.splice(D.jets.indexOf(J), 1); };
function downed(J) { D.down++; J.vy = J.d[1] * J.v; puff(J.x, J.y + 1.5, J.z, 5, true); gunshot({ x: J.x, y: J.y, z: J.z }, 1.4, 'shotgun'); D.shake?.(0.5); emit('jetdown', { x: J.x, z: J.z }); const n = D.jets.filter(o => o.hp > 0 && o.mode !== 'home').length; tell(n ? 'You have got one. There is another still up' : wave < 2 ? 'You have got them both. Keep your eyes open' : 'That was the last of them. The sky is yours', 4600); if (!n) next = 13; }
// burning, over on one wing and down
function falls(J, dt) { J.t += dt; J.vy -= 9 * dt; J.roll += 2.6 * J.side * dt; const v = J.v * Math.exp(-0.06 * J.t), l = Math.hypot(J.d[0], J.d[2]) || 1; J.x += J.d[0] / l * v * dt * 0.9; J.z += J.d[2] / l * v * dt * 0.9; J.y += J.vy * dt; J.d = unit([J.d[0] / l * v, J.vy, J.d[2] / l * v]); smoke(J, dt, 1); const g = high(J.x, J.z); if (J.y <= g + 0.6 || J.t > 25) { blast(J.x, g, J.z, false, me, false, { wide: 6 }); for (let i = 0; i < 6; i++) puff(J.x + (R() - 0.5) * 8, g + 1 + R() * 4, J.z + (R() - 0.5) * 8, 4 + R() * 3, i < 3); away(J); } }
function smoke(J, dt, k) { J.sm = (J.sm || 0) - dt; if (J.sm > 0 || !ready()) return; J.sm = 0.014; const g = 0.06 + R() * 0.06, p = [J.x - J.d[0] * 6, J.y + 1.7 - J.d[1] * 6, J.z - J.d[2] * 6]; bit(p, [0, 0.6, 0], [g, g, g, 0.55 * k], 2.6 + R() * 2, 2.6 + R() * 1.6, SMOKE); if (k > 0.8) bit(p, J.d.map(q => q * J.v * 0.5), [1, 1, 1, 1], 2.4 + R() * 1.4, 0.3, FIRE); }
// a burst at you: seen as it comes, and now and then it strikes
function theirs(J, dt, p, T, busy, sees) {
  J.rest -= dt; if (J.burst <= 0) { if (!sees || J.rest > 0) return; J.burst = 0.9 + R() * 0.7; J.rest = 0; J.gun = 0; }
  J.burst -= dt; if (J.burst <= 0) { J.rest = T.ground ? 1 : 1.5 + R() * 1.6; return; } if ((J.gun -= dt) > 0) return; J.gun = 0.085; const hit = sees && R() < jetAim(J.dist, busy) * (T.ground ? 1.5 : 1), off = hit ? 1 : 3 + R() * 7, a = R() * 6.28, t = J.dist / SPEED;
  const d = unit([T.x + T.v[0] * t + Math.cos(a) * off - J.x, T.y + 1 + T.v[1] * t + Math.sin(a) * off * (T.ground ? 0.3 : 1) - J.y - 1.3, T.z + T.v[2] * t + Math.sin(a + 1) * off - J.z]); shoot(J.x + J.d[0] * 6, J.y + 1.3 + J.d[1] * 6, J.z + J.d[2] * 6, d, false); gunshot({ x: J.x, y: J.y, z: J.z }, 0.8, 'smg'); if (hit) setTimeout(() => struck(p, J), t * 1000);
}
function struck(p, J) {
  if (p.knockedOut) return; const q = p.drive; if (!q?.plane) { if (q) D.onHurt?.(13, { x: J.x, z: J.z }); return; } if (!q.S.air) return; gunClick({ f: q.pos, dy: 1.3 }, 'tin', 1.1); D.shake?.(0.45); feel('crash', 0.4); const holds = fort.holds + (q.K.great ? 1 : 0), was = q.hits || 0; q.hits = was + 0.22; const left = holds - q.hits;
  if (left <= 0) { if (!q.dead) { q.dead = true; tell('The engine is gone. Bring it down somewhere flat, or F to jump', 5000); } } else if (Math.ceil(was / holds * 3) !== Math.ceil(q.hits / holds * 3)) tell(left > holds * 0.5 ? 'They are hitting you. Turn hard, and keep turning' : 'It will not stand much more. Shake them off', 3000);
}

/* ---------- on the glass ---------- */
function glass(camera, j, n, at) {
  if (!el) { el = document.createElement('div'); el.id = 'dogui'; el.innerHTML = '<i class="nose"></i>' + '<div class="foe"><b></b><em></em></div><i class="lead"></i>'.repeat(4); el.hidden = true; document.body.append(el); el.nose = el.firstChild; el.foes = [...el.querySelectorAll('.foe')]; el.leads = [...el.querySelectorAll('.lead')]; }
  const show = !!j?.K.guns && (j.S.air || D.jets.length > 0) && !document.body.classList.contains('sighting') || D.jets.some(J => J.hp > 0); if (el.hidden === show) el.hidden = !show; if (!show) return; const W = innerWidth, H = innerHeight, put = (e, x, y, r = 0) => { e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)${r ? ` rotate(${r.toFixed(2)}rad)` : ''}`; }, spot = (x, y, z) => { _v.set(x, y, z).applyMatrix4(camera.matrixWorldInverse); const back = _v.z > -0.1, cx = _v.x, cy = _v.y; if (!back) _v.applyMatrix4(camera.projectionMatrix); return { back, cx, cy, x: (_v.x + 1) / 2 * W, y: (1 - _v.y) / 2 * H }; };
  const armed = !!j?.K.guns && j.S.air; el.nose.hidden = !armed; if (armed) { const q = spot(j.pos.x + n[0] * 500, j.pos.y + 1.4 + n[1] * 500, j.pos.z + n[2] * 500); if (q.back) el.nose.hidden = true; else put(el.nose, q.x, q.y); el.nose.className = 'nose' + (flash > 0 ? ' hit' : at && at.c > 0.9965 && at.d < 900 ? ' on' : ''); }
  for (let i = 0; i < 4; i++) {
    const J = D.jets[i], e = el.foes[i], l = el.leads[i]; if (!J || J.hp <= 0 || J.mode === 'home') { e.hidden = true; l.hidden = true; continue; } const q = spot(J.x, J.y + 1.7, J.z), out = q.back || q.x < 30 || q.x > W - 30 || q.y < 30 || q.y > H - 30; e.hidden = false; e.classList.toggle('out', out); e.classList.toggle('hot', J.burst > 0);
    if (out) { const a = Math.atan2(-q.cy, q.cx), rx = W / 2 - 60, ry = H / 2 - 70, k = Math.min(rx / Math.max(1e-3, Math.abs(Math.cos(a))), ry / Math.max(1e-3, Math.abs(Math.sin(a)))); put(e, W / 2 + Math.cos(a) * k, H / 2 + Math.sin(a) * k); e.firstChild.style.transform = `rotate(${a.toFixed(2)}rad)`; } else { put(e, q.x, q.y); const s = clamp(9000 / Math.max(60, camera.position.distanceTo(_w.set(J.x, J.y, J.z))), 22, 90); e.style.setProperty('--s', s.toFixed(0) + 'px'); e.firstChild.style.transform = ''; }
    const m = `${Math.round(J.dist / 10) * 10} m`; if (e.m !== m) { e.m = m; e.lastChild.textContent = m; } const a = armed && !out && J.lead && J.dist < 900 ? spot(...J.lead) : null; l.hidden = !a || a.back; if (a && !a.back) put(l, a.x, a.y);
  }
}

/* ---------- each frame ---------- */
let me = null; const T = { x: 0, y: 0, z: 0, v: [0, 0, 0], ground: false };
const stop = () => { for (const J of D.jets) if (J.hp > 0) { J.mode = 'home'; J.t = 0; } next = 0; }; on('blackout', () => { stop(); spent = true; });
/** is there something up there that you could be shot down by? */
export const hunted = () => D.jets.some(J => J.hp > 0 && J.mode !== 'home');
export function updateDogfight(dt, p, camera, busy) {
  if (!scene || dt <= 0) return; me = p; flash = Math.max(0, flash - dt); const q = p.drive, j = q?.plane ? q : null, flying = !!j?.S.air; if (!q || busy) D.trigger = false;
  // whose it is: one of the army's, or of Fort Ironmoor's own
  const army = q && (j ? j.home.S.of === 'army' : q.army), off = offFort(p.pos.x, p.pos.z), out = army && (j ? flying && j.alt > 20 : off > 45);
  if (!out) due = 0; if (fort.hot <= 0 && !D.jets.length && !next && !due) { spent = false; wave = 0; }   // (once they are called they come, however fast you got away)
  if (out && (fort.hot > 0 || due > 0) && !spent && !wave && !busy && !share.on && !p.knockedOut) { due += dt; if (due > (j ? 6 : 8)) { due = 0; wave = 1; set(p, j); scramble(j ? 2 : 1, T, !j); tell(j ? 'Two jets have come up after you. Turn hard, get behind them, and hold the left button' : 'A jet has come up after you. Keep moving, and turn when it dives', 6000); } }
  if (next > 0 && (next -= dt) <= 0) { next = 0; if (wave === 1 && flying && army && !busy && !share.on) { wave = 2; set(p, j); scramble(2, T, false); tell('Two more of them, behind you', 4200); } else spent = true; }
  const n = j ? noseOf(j) : null, at = flying && j.K.guns ? aimed(j, n) : null; if (j?.K.guns) { fire(dt, j, n, at); if (flying && !told) { told = true; tell('Hold the left button for the machine guns. The right button, or R, lets a bomb go', 6500); } }
  if (D.jets.length) {
    set(p, j); const gone = busy || share.on || p.knockedOut || (wave && !(j ? flying || j.speed > 8 : q)); lost = gone ? lost + dt : 0; if (lost > 3) { stop(); spent = true; } if (!j && q && hunted()) { pass += dt; if (pass > 75 || off > 1500) { stop(); spent = true; pass = 0; tell('The jet has turned for home', 3600); } } else pass = 0;
    const s = j?.S, turn = j ? Math.min(1, Math.abs(s.wp || 0) * 0.75 + Math.abs(s.wr || 0) * 0.3 + Math.abs(Math.sin(s.roll)) * 0.4) : Math.min(1, Math.abs(p.speed || 0) / 26 * 0.5 + Math.abs(q?.steer || 0) * 0.8);
    for (const J of [...D.jets]) { if (J.hp <= 0) { falls(J, dt); if (J.hp <= 0 && D.jets.includes(J)) pose(J, dt); continue; } let sees = false; for (let k = Math.max(1, Math.ceil(dt * 30)), i = 0; i < k; i++) sees = stepJet(J, T, dt / k, high, D.jets); if (!gone) theirs(J, dt, p, T, turn, sees); if (J.hp < 55) smoke(J, dt, J.hp < 28 ? 0.8 : 0.35); pose(J, dt); if (J.mode === 'home' && (J.t > 22 || J.dist > 1900)) away(J); }
  }
  fort.chased = hunted(); if (bullets.length || rods.visible) fly(dt); glass(camera, j, n, at);
}
function set(p, j) { T.x = p.pos.x; T.y = p.pos.y; T.z = p.pos.z; T.ground = !j || !j.S.air; if (j) { const n = noseOf(j); T.v = n.map(q => q * j.S.speed); } else { const v = p.drive?.speed || 0; T.v = [Math.sin(p.yaw) * v, 0, Math.cos(p.yaw) * v]; } }
