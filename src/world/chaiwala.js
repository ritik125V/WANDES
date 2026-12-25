// The chai stalls on the treks, done for real: photo-scanned props (Poly Haven, CC0), and an uncle
// behind the counter (Microsoft Rocketbox avatar, MIT) who calls out in Hindi when you come near,
// makes the chai when you ask (E), hands you the glass, and you drink it, in first person.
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
import { stallSound, pourSound, clinkSound, sipSound, loadVoices, sayLine, A } from '../audio/ambience.js';
import { inView } from '../core/facing.js';

export const chai = { prompt: '', stalls: [], ready: false };
const BASE = import.meta.env.BASE_URL + 'assets/';
const PROPS = ['small_lpg_tank', 'pot_enamel_01', 'metal_jug', 'plastic_monobloc_chair_01', 'plastic_crate_01', 'plastic_thermos', 'tea_set_01', 'food_ginger_01', 'wicker_basket_01', 'wooden_crate_01', 'Lantern_01', 'painted_wooden_bench', 'yellow_onion', 'metal_stool_01'];
const LINES = ['greet1', 'greet2', 'greet3', 'order', 'give', 'after1', 'after2', 'bye'];
let man = null, props = {};
export const keeperModel = () => man;   // (the shops borrow him for their shopkeepers)

export async function loadChai(onProgress) {
  const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder);
  const all = [['man', 'people/chaiwala.glb'], ...PROPS.map(p => [p, 'stall/' + p + '.glb'])];
  let n = 0;
  await Promise.all(all.map(([k, f]) => L.loadAsync(BASE + f).then(g => { if (k === 'man') man = g; else props[k] = g.scene; onProgress?.(++n / all.length); }).catch(e => console.warn('chai: could not load', f, e))));
}

/* ---- small built pieces: the stove, the glass of chai, the steam, the packet strips ---- */
const steel = new THREE.MeshStandardMaterial({ color: '#8a8c90', metalness: 0.85, roughness: 0.35 });
const black = new THREE.MeshStandardMaterial({ color: '#1c1c1e', metalness: 0.6, roughness: 0.55 });
const teaMat = new THREE.MeshStandardMaterial({ color: '#6e3f1c', roughness: 0.2 });
const glassMat = new THREE.MeshStandardMaterial({ color: '#dfe8e8', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.18, depthWrite: false, envMapIntensity: 1.5 });
const rimMat = new THREE.MeshStandardMaterial({ color: '#e8f0ee', roughness: 0.05, transparent: true, opacity: 0.5, depthWrite: false });
function stove() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.32), black); body.position.y = 0.045; g.add(body);
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.012, 0.34), steel); top.position.y = 0.095; g.add(top);
  const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.03, 18), black); burner.position.y = 0.115; g.add(burner);
  for (let k = 0; k < 3; k++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.015, 0.02), black); s.position.y = 0.135; s.rotation.y = k * Math.PI / 3; g.add(s); }
  for (const x of [-0.17, 0.17]) { const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 10), steel); knob.rotation.x = Math.PI / 2; knob.position.set(x, 0.05, 0.17); g.add(knob); }
  // the blue flame under the pot
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.035, 18, 1, true), new THREE.MeshBasicMaterial({ color: '#4a7aff', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  flame.position.y = 0.14; g.add(flame);
  return g;
}
// a cutting-chai glass: thick fluted glass, milky tea inside; `level` 0..1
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
// strips of snack sachets, the way they hang at every hill stall (made-up names, no brands)
const PACKS = [['MASALA', '#e8301e', '#ffd21e'], ['NAMKEEN', '#f2c21e', '#a8180e'], ['CHIPS', '#2a7ad8', '#ffffff'], ['NOODLES', '#ffcf1e', '#c8180e'], ['BISCUIT', '#e86a10', '#ffffff'], ['PEANUTS', '#3aa04a', '#fff3c0'], ['MATHRI', '#8a3ac8', '#ffffff'], ['CANDY', '#ff4a8a', '#ffffff']];
const packTex = (() => {
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const x = c.getContext('2d');
  x.clearRect(0, 0, 512, 1024);
  for (let col = 0; col < 4; col++) for (let row = 0; row < 6; row++) {
    const [name, bg, fg] = PACKS[(col * 3 + row) % PACKS.length], px = col * 128 + 8, py = row * 170 + 6, w = 112, h = 158;
    const gr = x.createLinearGradient(px, 0, px + w, 0); gr.addColorStop(0, bg); gr.addColorStop(0.45, '#ffffff55'); gr.addColorStop(0.5, bg); gr.addColorStop(1, bg);
    x.fillStyle = bg; x.fillRect(px, py, w, h); x.fillStyle = gr; x.globalAlpha = 0.35; x.fillRect(px, py, w, h); x.globalAlpha = 1;
    x.fillStyle = '#00000022'; for (let k = 0; k < 6; k++) x.fillRect(px, py + k * 3, w, 1);                 // the crimped top
    x.save(); x.translate(px + w / 2, py + h / 2); x.rotate(-0.12); x.fillStyle = fg; x.font = '900 22px Manrope, sans-serif'; x.textAlign = 'center'; x.fillText(name, 0, -6);
    x.font = '700 13px Manrope, sans-serif'; x.fillText('Rs 10', 0, 18); x.beginPath(); x.arc(0, 46, 18, 0, 7); x.fillStyle = '#ffffffaa'; x.fill(); x.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const packMat = new THREE.MeshStandardMaterial({ map: packTex, roughness: 0.35, metalness: 0.15, side: THREE.DoubleSide, alphaTest: 0.5 });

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
    put(prop('plastic_thermos', 0.3), cx + 0.55, top, cz + 0.05, 0.3);
    put(prop('food_ginger_01', 0.1), cx - 0.42, top, cz + 0.2, 1.0);
    const basket = put(prop('wicker_basket_01', 0.34), cx + 0.95, top, cz, 0.2);
    for (let k = 0; k < 5; k++) put(prop('yellow_onion', 0.075), cx + 0.88 + (k % 3) * 0.07, top + 0.06, cz - 0.04 + (k >> 1) * 0.06, k);
    for (let k = 0; k < 4; k++) { const g = chaiGlass(); g.userData.level(0); put(g, cx + 0.15 + (k % 2) * 0.08, top, cz + 0.12 + (k >> 1) * 0.07); }
    // the gas cylinder by the counter, a hose to the stove
    put(prop('small_lpg_tank', 0.62), cx - W * 0.275 - 0.3, 0, cz - 0.2);
    const hose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(cx - W * 0.275 - 0.3, 0.62, cz - 0.2), new THREE.Vector3(cx - W * 0.275 - 0.15, 0.85, cz - 0.1), new THREE.Vector3(sx - 0.2, top + 0.05, cz)]), 12, 0.011, 6), new THREE.MeshStandardMaterial({ color: '#c8281e', roughness: 0.6 }));
    root.add(hose);
    // behind: crates of bottles and a wooden crate as a shelf, the lantern hanging at the front
    put(prop('plastic_crate_01', 0.48), W / 2 - 0.45, 0, -D / 2 + 0.45, 0.1); put(prop('plastic_crate_01', 0.48), W / 2 - 0.45, 0.26, -D / 2 + 0.45, 0.25);
    put(prop('wooden_crate_01', 0.8), cx - 0.2, 0, -D / 2 + 0.4, 0);
    put(prop('tea_set_01', 0.42), cx - 0.2, 0.36, -D / 2 + 0.4, 0.5);
    const lantern = put(prop('Lantern_01', 0.3), cx + 0.6, 1.62, D / 2 - 0.05);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.55, 4), black); rope.position.set(cx + 0.6, 2.18, D / 2 - 0.05); root.add(rope);
    const glow = []; lantern.traverse(m => { if (m.isMesh && /glass/i.test(m.material.name + m.name)) { m.material = m.material.clone(); m.material.emissive = new THREE.Color('#ffb060'); glow.push(m.material); } });
    // the packet strips hanging from the front beam
    for (let k = 0; k < 3; k++) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.0), packMat); pl.material = packMat; const geo = pl.geometry, uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.5 + (k % 2) * 0.5); put(pl, W / 2 - 0.4 - k * 0.55, 1.85, D / 2 + 0.03, (k - 1) * 0.06); }
    // for the customers: a bench, two plastic chairs, a stool at the counter; each as solid as it is big
    const set = (o, x, z, ry, k = 1, post = true) => {
      o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o); put(o, x, 0, z, ry, true); root.updateMatrixWorld(true);
      const c = b.getCenter(new THREE.Vector3()).applyMatrix4(o.matrixWorld); propSolid(c.x, c.z, st.yaw + ry, (b.max.x - b.min.x) / 2 * k, (b.max.z - b.min.z) / 2 * k, c.y - (b.max.y + b.min.y) / 2, c.y + (b.max.y - b.min.y) / 2, post);
    };
    set(prop('painted_wooden_bench', 1.2), W * 0.22, D / 2 + 1.5, Math.PI, 1, false);
    set(prop('plastic_monobloc_chair_01', 0.86), -W * 0.32, D / 2 + 1.7, Math.PI + 0.4, 0.85);
    set(prop('plastic_monobloc_chair_01', 0.86), W * 0.02, D / 2 + 2.3, Math.PI - 0.5, 0.85);
    set(prop('metal_stool_01', 0.68), cx + 0.5, D / 2 + 0.35, 0, 0.8);
    // the uncle, behind the counter, facing out
    const body = SkeletonUtils.clone(man.scene); body.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; } });
    put(body, cx - 0.1, 0, cz - 0.62, 0);
    const mixer = new THREE.AnimationMixer(body), acts = {};
    for (const c of man.animations) { acts[c.name] = mixer.clipAction(c); }
    acts.idle?.play();
    let head = null; const hands = []; body.traverse(b => { if (b.isBone) { if (/Head$/.test(b.name)) head = b; if (/_[LR]_Hand$/.test(b.name)) hands.push(b); } });
    const cup = chaiGlass(); cup.visible = false; scene.add(cup);
    const cupSteam = steam(10, 0.02); cup.add(cupSteam); cupSteam.position.y = 0.08;
    const toWorld = (x, y, z) => { root.updateMatrixWorld(); return new THREE.Vector3(x, y, z).applyMatrix4(root.matrixWorld); };
    const far = farCopy(root, { at: 40 * VIEW.k, shadowAt: 30, skip: [body, potSteam] });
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
const say = (s, line, dist, pan) => sayLine(line, clamp(1.4 - dist / 14, 0.15, 1.2), pan);
let active = null, saved = null, hint = 0;
const _cp = new THREE.Vector3(), _hp = new THREE.Vector3(), _f = new THREE.Vector3();
export function updateChai(dt, t, player, camera) {
  chai.prompt = ''; chai.now = t; camRef = camera;
  if (!chai.ready) return;
  const p = player.pos;
  let near = null, nd = 1e9, bedVol = 0, bedPan = 0;
  for (const s of chai.stalls) {
    const d = Math.hypot(s.spot.x - p.x, s.spot.z - p.z);
    s.root.visible = d < 160; s.cup.visible = s.cup.visible && d < 160;
    if (s.root.visible) s.far.update(Math.hypot(s.spot.x - camera.position.x, s.spot.z - camera.position.z));
    if (d > 70) continue;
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
    if (d < 22) { const v = Math.pow(1 - d / 22, 1.6) * (0.5 + 0.5 * cook); if (v > bedVol) { bedVol = v; camera.getWorldDirection(_f); bedPan = clamp(-(_f.z * (s.spot.x - p.x) - _f.x * (s.spot.z - p.z)) / Math.max(d, 1), -0.8, 0.8); } }
    const pan = bedPan;
    // greeting: a wave and a call when someone comes up the path
    if (s.state === 'idle') {
      s.idleT -= dt;
      if (s.idleT <= 0 && s.cur === 'idle') { play(s, 'idle2', 0.6, true); s.idleT = 9 + Math.random() * 8; setTimeout(() => { if (s.cur === 'idle2') play(s, 'idle', 0.6); }, 4400); }
      if (d < 10 && t - s.greetT > 75 && t - s.served > 60) { s.greetT = t; play(s, 'wave', 0.35, true); say(s, ['greet1', 'greet2', 'greet3'][Math.random() * 3 | 0], d, pan); setTimeout(() => { if (s.cur === 'wave') play(s, 'idle', 0.5); }, 2600); }
      if (!s.byeSaid && d > 13 && t - s.served < 180) { s.byeSaid = true; say(s, 'bye', d, pan); play(s, 'wave', 0.35, true); setTimeout(() => { if (s.cur === 'wave') play(s, 'idle', 0.5); }, 2600); }
      if (d < nd && inView(s.root.position.x, s.root.position.z)) { nd = d; near = s; }
    }
  }
  stallSound(bedVol, bedPan);
  if (near && nd < 3.2 && !active && !player.mount && !player.sit) chai.prompt = 'Ask uncle for a chai';
  if (active) runOrder(dt, t, player, camera);
}
// a glass a hand's length from the eye is inside the usual near plane: pull it in while the order runs
let camRef = null, oldNear = 0.3;
function nearFix(on) { if (!camRef) return; if (on) { oldNear = camRef.near; camRef.near = 0.04; } else camRef.near = oldNear; camRef.updateProjectionMatrix(); }
export function chaiInteract(player) {
  if (active || player.mount || player.sit) return false;
  const s = chai.stalls.find(s => s.state === 'idle' && Math.hypot(s.spot.x - player.pos.x, s.spot.z - player.pos.z) < 3.2 && inView(s.root.position.x, s.root.position.z));
  if (!s) return false;
  if (A.ctx) loadVoices(LINES, BASE + 'audio/chai/');
  active = s; s.state = 'making'; s.t = 0; s.step = 0; nearFix(true);
  // face him, in first person, and wait
  saved = { fpv: cam.fpv };
  player.yaw = Math.atan2(s.face.x - player.pos.x, s.face.z - player.pos.z); cam.yaw = player.yaw + Math.PI; cam.pitch = 0.16; cam.fpv = true;
  player.busy = { cancel: () => endOrder(player, true) };
  play(s, 'talk', 0.3); say(s, 'order', 2, 0);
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
  if (s.step === 3 && T > 7.3) { s.step = 4; play(s, 'offer', 0.4); say(s, 'give', 2, 0); }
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
    if (D > 8.4) { s.step = 7; clinkSound(0.7); s.cup.visible = false; say(s, Math.random() < 0.6 ? 'after1' : 'after2', 2, 0); town.onToast?.('Hot adrak chai from a steel kettle, three sips and the cold is gone.'); endOrder(player, false); return; }
  }
  if (s.cup.visible) s.cupSteam.userData.tick(t, s.step >= 5 ? 0.7 : 1);
  // the glass and his hand are inches from the eye: keep the near view clear of the counter's clutter
  if (input.forward() !== 0 || input.strafe() !== 0) { endOrder(player, true); return; }
  chai.prompt = '';
}
