// The tea huts on the mountain paths: photo-scanned props (Poly Haven, CC0), a clay hearth with a wood fire, and an old
// man behind the counter (Microsoft Rocketbox avatar, MIT) who calls out when you come near, makes the tea when you ask
// (E), hands you the glass, and you drink it, in first person.
import * as THREE from 'three';
import { farCopy } from '../core/hlod.js';
import { VIEW } from '../core/viewdist.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { clamp, sm, lerp } from '../core/math.js';
import { hAt } from './data.js';
import { town, propSolid } from './town.js';
import { sky } from './sky.js';
import { input } from '../ui/input.js';
import { cam } from '../player/player.js';
import { CHAI } from '../audio/lines.js';
import { fireAt } from '../audio/nature.js';
import { pourSound, clinkSound, sipSound, loadVoices, sayLine, A } from '../audio/ambience.js';
import { inView } from '../core/facing.js';
import { wear, outfitFor } from './clothes.js';
import { applyLook, lookOf } from './looks.js';
import { loadBody } from './folk.js';

export const chai = { prompt: '', stalls: [], ready: false };
const BASE = import.meta.env.BASE_URL + 'assets/';
const PROPS = ['pot_enamel_01', 'metal_jug', 'tea_set_01', 'food_ginger_01', 'wicker_basket_01', 'wooden_crate_01', 'Lantern_01', 'painted_wooden_bench', 'yellow_onion', 'metal_stool_01'];
const LINES = Object.keys(CHAI);
let man = null, props = {};
export const keeperModel = () => man;   // (the shops borrow him for their shopkeepers)
// Behind the counters stand men of many kinds, not one man everywhere: bodies of the valley's people, with the shopkeeper's own
// gestures (the same skeleton; his is in centimetres, so only the turns are taken, and the height of the hips fitted)
const KEEPERS = ['Male_Adult_07', 'Male_Adult_01', 'Gardener_Male_01', 'Male_Adult_12', 'Male_Adult_14', 'Male_Adult_18', 'Male_Adult_06', 'Male_Adult_09', 'Male_Adult_10', 'Male_Adult_15'], keepers = [];
async function loadKeepers() { for (const [i, b] of (await Promise.all(KEEPERS.map(id => loadBody(id).catch(() => null)))).entries()) if (b) keepers.push({ id: KEEPERS[i], ...b }); }
/** the nth keeper: { id, scene, animations } */
export function keeperOf(n) {
  if (!keepers.length || !man) return { id: 'keeper', scene: man.scene, animations: man.animations }; const K = keepers[n % keepers.length];
  K.animations ||= man.animations.map(c => { const a = c.clone(); a.tracks = a.tracks.filter(t => /\.quaternion$/.test(t.name) || /^Bip01\.position$/.test(t.name)).map(t => { if (/\.position$/.test(t.name)) { t = t.clone(); const k = K.hip / (t.values[1] || 1); t.values = t.values.map(v => v * k); } return t; }); return a; });
  return K;
}

export async function loadChai(onProgress) {
  const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder);
  const all = [['man', 'people/chaiwala.glb'], ...PROPS.map(p => [p, 'stall/' + p + '.glb'])];
  let n = 0;
  await Promise.all([loadKeepers(), ...all.map(([k, f]) => L.loadAsync(BASE + f).then(g => { if (k === 'man') man = g; else props[k] = g.scene; onProgress?.(++n / all.length); }).catch(e => console.warn('chai: could not load', f, e)))]);
}

/* ---- small built pieces: the stove, the glass of chai, the steam ---- */
const steel = new THREE.MeshStandardMaterial({ color: '#8a8c90', metalness: 0.85, roughness: 0.35 });
const black = new THREE.MeshStandardMaterial({ color: '#1c1c1e', metalness: 0.6, roughness: 0.55 });
const teaMat = new THREE.MeshStandardMaterial({ color: '#6e3f1c', roughness: 0.2 });
const glassMat = new THREE.MeshStandardMaterial({ color: '#dfe8e8', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.18, depthWrite: false, envMapIntensity: 1.5 });
const rimMat = new THREE.MeshStandardMaterial({ color: '#e8f0ee', roughness: 0.05, transparent: true, opacity: 0.5, depthWrite: false });
const clay = new THREE.MeshStandardMaterial({ color: '#8d6a4c', roughness: 0.95 }), ember = new THREE.MeshStandardMaterial({ color: '#2a0d04', emissive: '#ff5a18', emissiveIntensity: 1.6, roughness: 1 }), log = new THREE.MeshStandardMaterial({ color: '#5a4634', roughness: 0.95 });
function stove() {   // a low hearth of clay: embers in its mouth, an iron grate the pot stands on
  const g = new THREE.Group(), add = (geo, m, x, y, z, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(0, ry, rz); g.add(o); return o; };
  add(new THREE.BoxGeometry(0.46, 0.03, 0.36), clay, 0, 0.015, 0); for (const x of [-0.18, 0.18]) add(new THREE.BoxGeometry(0.1, 0.12, 0.34), clay, x, 0.075, 0); add(new THREE.BoxGeometry(0.3, 0.12, 0.08), clay, 0, 0.075, -0.13);
  add(new THREE.BoxGeometry(0.24, 0.025, 0.2), ember, 0, 0.04, 0.02); for (const [x, a] of [[-0.05, 0.3], [0.04, -0.25], [0.0, 0.05]]) { const o = add(new THREE.CylinderGeometry(0.016, 0.02, 0.3, 6), log, x, 0.065, 0.1, a); o.rotation.x = Math.PI / 2; }
  for (let k = 0; k < 4; k++) add(new THREE.BoxGeometry(0.3, 0.008, 0.012), black, 0, 0.138, -0.08 + k * 0.055);
  return g;
}
// a small tea glass: thick, milky tea inside; `level` 0..1
function chaiGlass() {
  const g = new THREE.Group(), pts = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector2(0.026 + 0.009 * t, t * 0.085)); }
  const glass = new THREE.Mesh(new THREE.LatheGeometry(pts, 14), glassMat); g.add(glass);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.008, 14), rimMat); base.position.y = 0.004; g.add(base);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.0022, 6, 20), rimMat); rim.rotation.x = Math.PI / 2; rim.position.y = 0.085; g.add(rim);
  const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.025, 1, 14), teaMat); g.add(tea);
  g.userData.level = l => { const h = Math.max(0.002, 0.066 * l); tea.scale.y = h; tea.position.y = 0.006 + h / 2; tea.visible = l > 0.02; };
  g.userData.level(1);
  return g;
}
const steamTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
function steam(n, spread) {
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) seed[i] = Math.random();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: steamTex, size: 0.09, transparent: true, opacity: 0.5, depthWrite: false, sizeAttenuation: true, color: '#f2f2f2' }));
  pts.frustumCulled = false;
  pts.userData.tick = (t, amt) => {
    for (let i = 0; i < n; i++) { const a = (t * 0.35 + seed[i]) % 1; pos[i * 3] = Math.sin(seed[i] * 40 + t * 0.8) * spread * (0.3 + a); pos[i * 3 + 1] = a * 0.45; pos[i * 3 + 2] = Math.cos(seed[i] * 31 + t * 0.6) * spread * (0.3 + a); }
    geo.attributes.position.needsUpdate = true; pts.material.opacity = 0.42 * amt;
  };
  return pts;
}
/* ---- setting out a stall ---- */
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _Y = new THREE.Vector3(0, 1, 0), _box = new THREE.Box3();
// a copy of a prop, scaled so its largest side is `size` m, its base on y = 0
function prop(name, size) {
  const src = props[name]; if (!src) return new THREE.Group();
  const o = src.clone(true); _box.setFromObject(o); const s = _box.getSize(_v), k = size / Math.max(s.x, s.y, s.z);
  o.scale.multiplyScalar(k); _box.setFromObject(o); o.position.y -= _box.min.y;
  const g = new THREE.Group(); g.add(o);
  o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return g;
}
export function buildChai(scene) {
  if (!man) return;
  loadVoices(LINES, BASE + 'audio/chai/');
  for (const st of town.stalls) {
    if (st.ox == null) continue;
    const root = new THREE.Group(); root.position.set(st.ox, st.y, st.oz); root.rotation.y = st.yaw; scene.add(root);
    const W = st.W, D = st.D, cx = -W * 0.2, cz = D / 2 - 0.4, top = 0.95;
    // local -> world, and ground height there (for things standing off the pad)
    const put = (o, x, y, z, ry = 0, onGround = false) => {
      if (onGround) { const c = Math.cos(st.yaw), s = Math.sin(st.yaw), wx = st.ox + x * c + z * s, wz = st.oz - x * s + z * c; y = hAt(wx, wz) - st.y - 0.02; }
      o.position.set(x, y, z); o.rotation.y = ry; root.add(o); return o;
    };
    // on the counter: the stove with the pot of chai on the flame, milk, a flask, ginger, onions, the glasses
    const sx = cx - W * 0.17;
    put(stove(), sx, top, cz);
    const pot = put(prop('pot_enamel_01', 0.27), sx, top + 0.14, cz, 0.4);
    root.updateMatrixWorld(true); const potTop = _box.setFromObject(pot).max.y - st.y;        // steam escaping round the lid
    const potSteam = steam(18, 0.05); potSteam.position.set(sx, potTop, cz); root.add(potSteam);
    put(prop('metal_jug', 0.22), cx - 0.25, top, cz + 0.12, 2.1);
    put(prop('food_ginger_01', 0.1), cx - 0.42, top, cz + 0.2, 1.0);
    const basket = put(prop('wicker_basket_01', 0.34), cx + 0.95, top, cz, 0.2);
    for (let k = 0; k < 5; k++) put(prop('yellow_onion', 0.075), cx + 0.88 + (k % 3) * 0.07, top + 0.06, cz - 0.04 + (k >> 1) * 0.06, k);
    for (let k = 0; k < 4; k++) { const g = chaiGlass(); g.userData.level(0); put(g, cx + 0.15 + (k % 2) * 0.08, top, cz + 0.12 + (k >> 1) * 0.07); }
    // behind: crates, one of them a shelf; the lantern hanging at the front
    put(prop('wooden_crate_01', 0.6), W / 2 - 0.5, 0, -D / 2 + 0.5, 0.15); put(prop('wicker_basket_01', 0.42), W / 2 - 0.5, 0.3, -D / 2 + 0.5, 0.5);
    put(prop('wooden_crate_01', 0.8), cx - 0.2, 0, -D / 2 + 0.4, 0);
    put(prop('tea_set_01', 0.42), cx - 0.2, 0.36, -D / 2 + 0.4, 0.5);
    const lantern = put(prop('Lantern_01', 0.3), cx + 0.6, 1.62, D / 2 - 0.05);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.55, 4), black); rope.position.set(cx + 0.6, 2.18, D / 2 - 0.05); root.add(rope);
    const glow = []; lantern.traverse(m => { if (m.isMesh && /glass/i.test(m.material.name + m.name)) { m.material = m.material.clone(); m.material.emissive = new THREE.Color('#ffb060'); glow.push(m.material); } });
    // for the customers: two benches and stools; each as solid as it is big
    const set = (o, x, z, ry, k = 1, post = true) => {
      o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o); put(o, x, 0, z, ry, true); root.updateMatrixWorld(true);
      const c = b.getCenter(new THREE.Vector3()).applyMatrix4(o.matrixWorld); propSolid(c.x, c.z, st.yaw + ry, (b.max.x - b.min.x) / 2 * k, (b.max.z - b.min.z) / 2 * k, c.y - (b.max.y + b.min.y) / 2, c.y + (b.max.y - b.min.y) / 2, post);
    };
    set(prop('painted_wooden_bench', 1.2), W * 0.22, D / 2 + 1.5, Math.PI, 1, false);
    set(prop('painted_wooden_bench', 1.1), -W * 0.32, D / 2 + 1.7, Math.PI + 0.4, 1, false);
    set(prop('wooden_crate_01', 0.55), W * 0.02, D / 2 + 2.3, Math.PI - 0.5, 0.9);
    set(prop('metal_stool_01', 0.68), cx + 0.5, D / 2 + 0.35, 0, 0.8);
    // the uncle, behind the counter, facing out
    const seed = 11 + chai.stalls.length * 9, who = keeperOf(seed + 3), body = SkeletonUtils.clone(who.scene); body.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; } });
    { const L = lookOf({ id: who.id, seed }); wear(body, { ...outfitFor({ g: 'm', role: 'town', seed, job: 'tea' }, { cold: 0.6 }), stout: L.stout, glasses: L.glasses || null }); applyLook(body, L); }
    put(body, cx - 0.1, 0, cz - 0.62, 0);
    const mixer = new THREE.AnimationMixer(body), acts = {};
    for (const c of who.animations) { acts[c.name] = mixer.clipAction(c); }
    acts.idle?.play();
    let head = null; const hands = []; body.traverse(b => { if (b.isBone) { if (/Head$/.test(b.name)) head = b; if (/_[LR]_Hand$/.test(b.name)) hands.push(b); } });
    const cup = chaiGlass(); cup.visible = false; scene.add(cup);
    const cupSteam = steam(10, 0.02); cup.add(cupSteam); cupSteam.position.y = 0.08;
    const toWorld = (x, y, z) => { root.updateMatrixWorld(); return new THREE.Vector3(x, y, z).applyMatrix4(root.matrixWorld); };
    const far = farCopy(root, { at: 40 * VIEW.small, shadowAt: 30, skip: [body, potSteam] });
    fireAt({ x: root.position.x, y: root.position.y + 1.1, z: root.position.z }, 0.8);
    chai.stalls.push({
      far,      st, root, body, mixer, acts, cur: 'idle', head, hands, cup, cupSteam, potSteam, glow, label: st.label,
      spot: toWorld(cx, 0, D / 2 + 0.75), counter: toWorld(cx + 0.25, top, cz + 0.15), front: toWorld(cx, top + 0.12, cz + 0.42), face: toWorld(cx - 0.1, 1.62, cz - 0.62),
      state: 'idle', t: 0, greetT: 0, idleT: 6 + Math.random() * 6, served: -1e9, byeSaid: true, look: 0,
    });
  }
  chai.ready = chai.stalls.length > 0;
}

/* ---- each frame ---- */
function play(s, name, fade = 0.45, once = false) {
  const a = s.acts[name]; if (!a || s.cur === name) return;
  a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = once; a.play();
  const prev = s.acts[s.cur]; if (prev) prev.crossFadeTo(a, fade, false);
  s.cur = name;
}
const say = (s, line) => sayLine(line, 1.1, { x: s.face.x, y: s.root.position.y + 1.55, z: s.face.z });
let active = null, saved = null, hint = 0;
const _cp = new THREE.Vector3(), _hp = new THREE.Vector3(), _f = new THREE.Vector3();
export function updateChai(dt, t, player, camera) {
  chai.prompt = ''; chai.now = t; camRef = camera;
  if (!chai.ready) return;
  const p = player.pos;
  let near = null, nd = 1e9;
  for (const s of chai.stalls) {
    const d = Math.hypot(s.spot.x - p.x, s.spot.z - p.z);
    s.root.visible = d < 160; s.cup.visible = s.cup.visible && d < 160;
    if (s.root.visible) s.far.update(Math.hypot(s.spot.x - camera.position.x, s.spot.z - camera.position.z));
    if (s.away) s.body.visible = false; if (d > 70 || s.lent) continue;   // (lent: keepers.js has him)
    s.mixer.update(dt);
    // the uncle turns his head to the wanderer when close
    if (s.head && d < 13) {
      const want = Math.atan2(p.x - s.face.x, p.z - s.face.z) - s.st.yaw; let a = Math.atan2(Math.sin(want), Math.cos(want));
      a = clamp(a, -1.0, 1.0); s.look += (a - s.look) * Math.min(1, dt * 3);
    } else s.look *= 1 - Math.min(1, dt * 2);
    if (s.head && Math.abs(s.look) > 0.01) { s.head.updateWorldMatrix(true, false); s.head.getWorldQuaternion(_q); _q2.setFromAxisAngle(_Y, s.look * 0.8).multiply(_q); s.head.parent.getWorldQuaternion(_q).invert(); s.head.quaternion.copy(_q.multiply(_q2)); }
    const cook = s.state === 'making' ? 1 : 0.55;
    s.potSteam.userData.tick(t, (0.6 + 0.4 * cook) * (1 - 0.6 * sky.night));
    for (const m of s.glow) m.emissiveIntensity = 2.5 * sm(0.1, 0.6, sky.night + (1 - sky.day) * 0.4);
    // greeting: a wave and a call when someone comes up the path
    if (s.state === 'idle') {
      s.idleT -= dt;
      if (s.idleT <= 0 && s.cur === 'idle') { play(s, 'idle2', 0.6, true); s.idleT = 9 + Math.random() * 8; setTimeout(() => { if (s.cur === 'idle2') play(s, 'idle', 0.6); }, 4400); }
      if (d < 10 && t - s.greetT > 75 && t - s.served > 60) { s.greetT = t; play(s, 'wave', 0.35, true); say(s, ['greet1', 'greet2', 'greet3'][Math.random() * 3 | 0]); setTimeout(() => { if (s.cur === 'wave') play(s, 'idle', 0.5); }, 2600); }
      if (!s.byeSaid && d > 13 && t - s.served < 180) { s.byeSaid = true; say(s, 'bye'); play(s, 'wave', 0.35, true); setTimeout(() => { if (s.cur === 'wave') play(s, 'idle', 0.5); }, 2600); }
      if (d < nd && inView(s.root.position.x, s.root.position.z)) { nd = d; near = s; }
    }
  }
  if (near && nd < 3.2 && !active && !player.mount && !player.sit) chai.prompt = 'Ask for a glass of tea';
  if (active) runOrder(dt, t, player, camera);
}
// a glass a hand's length from the eye is inside the usual near plane: pull it in while the order runs
let camRef = null, oldNear = 0.3;
function nearFix(on) { if (!camRef) return; if (on) { oldNear = camRef.near; camRef.near = 0.04; } else camRef.near = oldNear; camRef.updateProjectionMatrix(); }
export function chaiInteract(player) {
  if (active || player.mount || player.sit) return false;
  const s = chai.stalls.find(s => s.state === 'idle' && !s.lent && Math.hypot(s.spot.x - player.pos.x, s.spot.z - player.pos.z) < 3.2 && inView(s.root.position.x, s.root.position.z));
  if (!s) return false;
  if (A.ctx) loadVoices(LINES, BASE + 'audio/chai/');
  active = s; s.state = 'making'; s.t = 0; s.step = 0; nearFix(true);
  // face him, in first person, and wait
  saved = { fpv: cam.fpv };
  player.yaw = Math.atan2(s.face.x - player.pos.x, s.face.z - player.pos.z); cam.yaw = player.yaw + Math.PI; cam.pitch = 0.16; cam.fpv = true;
  player.busy = { cancel: () => endOrder(player, true) };
  play(s, 'talk', 0.3); say(s, 'order');
  return true;
}
function endOrder(player, cancelled) {
  const s = active; if (!s) return;
  s.cup.visible = false; s.state = 'idle'; play(s, 'idle', 0.5);
  if (!cancelled) { s.served = chai.now; s.byeSaid = false; }
  cam.fpv = saved?.fpv ?? false; player.busy = null; active = null; nearFix(false);
}
// the order, step by step: he makes it, pours it, hands it over; you drink, three sips, put it back
function runOrder(dt, t, player, camera) {
  const s = active; s.t += dt;
  const T = s.t;
  if (s.step === 0 && T > 1.6) { s.step = 1; play(s, 'work', 0.5); }
  if (s.step === 1 && T > 4.2) { s.step = 2; pourSound(0.9, 0, 1.8); }
  if (s.step === 2 && T > 6.3) { s.step = 3; clinkSound(0.9); s.cup.visible = true; s.cup.userData.level(1); }
  if (s.step === 3 && T > 7.3) { s.step = 4; play(s, 'offer', 0.4); say(s, 'give'); }
  if (s.step === 4 && T > 10.2) { s.step = 5; s.handT = 0; }
  // where the glass is: on the counter, then in his hand, then coming to you, then yours
  if (s.step === 3) s.cup.position.copy(s.counter);
  if (s.step === 4) { const k = sm(7.4, 8.6, T); s.cup.position.lerpVectors(s.counter, s.front, k); s.cup.position.y += Math.sin(k * Math.PI) * 0.08; }
  camera.updateMatrixWorld();
  const view = (x, y, z) => _cp.set(x, y, z).applyQuaternion(camera.quaternion).add(camera.position);
  if (s.step === 5) {
    s.handT += dt; const k = sm(0, 0.8, s.handT);
    s.cup.position.lerpVectors(s.front, view(0.17, -0.19, -0.5), k);
    s.cup.quaternion.slerp(camera.quaternion, k);
    if (s.handT > 0.9) { s.step = 6; s.drinkT = 0; s.sips = 0; play(s, 'idle', 0.6); }
  }
  if (s.step === 6) {
    s.drinkT += dt; const D = s.drinkT;
    // three sips: up to the lips, tilt, a sip, back down
    let lift = 0; for (const t0 of [1.0, 3.6, 6.2]) lift = Math.max(lift, sm(t0, t0 + 0.55, D) * (1 - sm(t0 + 1.2, t0 + 1.7, D)));
    view(lerp(0.17, 0.02, lift), lerp(-0.19, -0.2, lift), lerp(-0.5, -0.22, lift));
    s.cup.position.copy(_cp);
    s.cup.quaternion.copy(camera.quaternion); s.cup.rotateX(0.6 * lift);
    const sipAt = [1.6, 4.2, 6.8];
    if (s.sips < 3 && D > sipAt[s.sips]) { sipSound(0.9); s.sips++; s.cup.userData.level(1 - s.sips / 3.2); }
    if (D > 8.4) { s.step = 7; clinkSound(0.7); s.cup.visible = false; say(s, Math.random() < 0.6 ? 'after1' : 'after2'); town.onToast?.('Hot ginger tea from a steel kettle, three sips and the cold is gone.'); endOrder(player, false); return; }
  }
  if (s.cup.visible) s.cupSteam.userData.tick(t, s.step >= 5 ? 0.7 : 1);
  // the glass and his hand are inches from the eye: keep the near view clear of the counter's clutter
  if (input.forward() !== 0 || input.strafe() !== 0) { endOrder(player, true); return; }
  chai.prompt = '';
}
