// Asset preview (not part of the game): candidates from the asset research, shown before anything is put in.
// Data comes from assets_src/preview (gitignored), filled by scripts/preview-people.mjs and the scripts in
// assets_src/preview/tools.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { BVHLoader } from 'three/addons/loaders/BVHLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const P = '/assets_src/preview/';
const $ = id => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, 0.05, 200000);
const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true;
const sun = new THREE.DirectionalLight(0xfff1dc, 2.6); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);
const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x6b6a62, roughness: 0.95 }));
floor.receiveShadow = true; scene.add(floor);
new HDRLoader().load(P + 'sky.hdr', t => { t.mapping = THREE.EquirectangularReflectionMapping; scene.environment = t; scene.background = t; scene.backgroundBlurriness = 0.02; scene.environmentIntensity = 0.8; });
function resize() { const w = innerWidth - 320, h = innerHeight; renderer.setSize(w, h); renderer.domElement.style.marginLeft = '320px'; camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), bvh = new BVHLoader();
const load = url => new Promise((res, rej) => gltf.load(url, res, undefined, rej));
const json = url => fetch(url).then(r => r.ok ? r.json() : null).catch(() => null);
const msg = t => { $('msg').style.display = t ? 'block' : 'none'; $('msg').textContent = t || ''; };

/* ---------- the stage: whatever is shown now ---------- */
let stage = new THREE.Group(); scene.add(stage);
let mixers = [], tick = null, gen = 0;
// each new selection cancels a load still in progress (gen): its later steps see they are stale and stop
function clear() { gen++; scene.remove(stage); stage.traverse(o => { o.geometry?.dispose?.(); }); stage = new THREE.Group(); scene.add(stage); mixers = []; tick = null; $('bar').innerHTML = ''; return gen; }
function frame(obj, k = 1.4) {
  const b = new THREE.Box3().setFromObject(obj), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), r = Math.max(s.x, s.y, s.z) * k;
  controls.target.copy(c); camera.position.set(c.x + r * 0.6, c.y + r * 0.35, c.z + r * 0.9); camera.near = r / 500; camera.far = r * 60; camera.updateProjectionMatrix();
  sun.position.set(c.x + r * 0.8, c.y + r * 1.4, c.z + r * 0.5); sun.target.position.copy(c);
  const sc = sun.shadow.camera; sc.left = sc.bottom = -r; sc.right = sc.top = r; sc.near = r * 0.05; sc.far = r * 4; sc.updateProjectionMatrix();
}
function info(html) { $('info').innerHTML = html; }
function button(label, fn, on = false) { const b = document.createElement('button'); b.textContent = label; b.className = on ? 'on' : ''; b.onclick = () => fn(b); $('bar').append(b); return b; }
function select(opts, fn, value) { const s = document.createElement('select'); for (const [v, t] of opts) s.add(new Option(t, v)); if (value != null) s.value = value; s.onchange = () => fn(s.value); $('bar').append(s); return s; }
const ROCKETBOX = 'Microsoft Rocketbox · <span class="lic">MIT licence</span> · <a href="https://github.com/microsoft/Microsoft-Rocketbox" target="_blank">github</a>';

/* ---------- people ---------- */
let LIST = null, CLIPS = null;
async function clipsGlb() { if (!CLIPS) CLIPS = await load(P + 'people/clips.glb').then(g => g.animations, () => null); return CLIPS || []; }   // (none until the download finishes)
const bodyCache = {};
async function body(url) { const g = await load(url); g.scene.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } }); return g.scene; }
function play(root, clip) {
  const m = new THREE.AnimationMixer(root); m.clipAction(clip).play(); mixers.push(m); return m;
}
async function showPerson(id) {
  const my = clear(); msg('Loading ' + id + '…');
  const root = await body(P + 'people/' + id + '.glb'); if (my !== gen) return; stage.add(root);
  const clips = await clipsGlb(); if (my !== gen) return; let mixer = clips.length ? play(root, clips.find(c => c.name === 'idle_breathe_01') || clips[0]) : new THREE.AnimationMixer(root);
  let cmp = null;
  if (clips.length) select(clips.map(c => [c.name, c.name.replace(/_/g, ' ')]), async v => { mixers = mixers.filter(m => m !== mixer); mixer.stopAllAction(); mixer = play(root, clips.find(c => c.name === v)); if (cmp) { cmp.m.stopAllAction(); cmp.m = play(cmp.root, clips.find(c => c.name === v)); } }, 'idle_breathe_01');
  if (/Male_Adult_04|Female_Adult_04/.test(id)) button('Compare with the game’s version (left)', async b => {
    if (cmp) { stage.remove(cmp.root); mixers = mixers.filter(m => m !== cmp.m); cmp = null; b.className = ''; return; }
    const r2 = await body('/assets/people/' + id + '.glb'); r2.position.x = -0.9; stage.add(r2); cmp = { root: r2, m: clips.length ? play(r2, clips.find(c => c.name === 'idle_breathe_01')) : new THREE.AnimationMixer(r2) }; b.className = 'on';
  });
  // the facial version carries 175 expression shapes; their names come from the source file (people/<id>.faces.json)
  const face = []; root.traverse(o => { if (o.morphTargetInfluences && o.morphTargetInfluences.length > 100) face.push(o); });
  const names = face.length ? await fetch(P + 'people/' + id + '.faces.json').then(r => r.json(), () => null) : null;
  if (my !== gen) return;
  if (names && names.length === face[0].morphTargetInfluences.length) {
    const ix = n => names.indexOf(n);
    // expressions built from the ARKit-style shapes (AK_), the way a game would drive them
    const EXPR = {
      'Smile': { AK_44_MouthSmileLeft: 0.9, AK_45_MouthSmileRight: 0.9, AK_07_CheekSquintLeft: 0.5, AK_08_CheekSquintRight: 0.5, AK_19_EyeSquintLeft: 0.25, AK_20_EyeSquintRight: 0.25 },
      'Big laugh': { AK_44_MouthSmileLeft: 1, AK_45_MouthSmileRight: 1, AK_25_JawOpen: 0.45, AK_07_CheekSquintLeft: 0.8, AK_08_CheekSquintRight: 0.8, AK_19_EyeSquintLeft: 0.5, AK_20_EyeSquintRight: 0.5 },
      'Surprised': { AK_03_BrowInnerUp: 1, AK_04_BrowOuterUpLeft: 1, AK_05_BrowOuterUpRight: 1, AK_21_EyeWideLeft: 0.8, AK_22_EyeWideRight: 0.8, AK_25_JawOpen: 0.35 },
      'Sad': { AK_03_BrowInnerUp: 0.8, AK_30_MouthFrownLeft: 0.7, AK_31_MouthFrownRight: 0.7, AK_42_MouthShrugLower: 0.4, AK_11_EyeLookDownLeft: 0.3, AK_12_EyeLookDownRight: 0.3 },
      'Angry': { AK_01_BrowDownLeft: 1, AK_02_BrowDownRight: 1, AK_19_EyeSquintLeft: 0.6, AK_20_EyeSquintRight: 0.6, AK_50_NoseSneerLeft: 0.5, AK_51_NoseSneerRight: 0.5, AK_36_MouthPressLeft: 0.6, AK_37_MouthPressRight: 0.6 },
      'Tired (cold wind, squinting)': { AK_19_EyeSquintLeft: 0.8, AK_20_EyeSquintRight: 0.8, AK_01_BrowDownLeft: 0.4, AK_02_BrowDownRight: 0.4, AK_36_MouthPressLeft: 0.3, AK_37_MouthPressRight: 0.3 },
      'Out of breath': { AK_25_JawOpen: 0.3, AK_03_BrowInnerUp: 0.5, AK_06_CheekPuff: 0.2 },
    };
    const VIS = ['AA_VI_10_aa', 'AA_VI_01_PP', 'AA_VI_11_E', 'AA_VI_07_SS', 'AA_VI_13_O', 'AA_VI_02_FF', 'AA_VI_12_I', 'AA_VI_08_nn', 'AA_VI_14_U', 'AA_VI_00_Sil'].map(ix);
    let cur = '';
    select([['', 'Face: calm (blinks)'], ...Object.keys(EXPR).map(k => [k, 'Face: ' + k]), ['talk', 'Face: talking (speech shapes)'], ['look', 'Face: looking around']], v => { cur = v; }, '');
    button('Close-up on the face', b => { const h = new THREE.Vector3(); root.getObjectByName('Bip01_Head')?.getWorldPosition(h); controls.target.copy(h); camera.position.set(h.x + 0.15, h.y + 0.03, h.z + 0.55); });
    const blinkL = ix('AK_09_EyeBlinkLeft'), blinkR = ix('AK_10_EyeBlinkRight'), lookL = ix('AK_15_EyeLookOutLeft'), lookR = ix('AK_16_EyeLookOutRight'), inL = ix('AK_13_EyeLookInLeft'), inR = ix('AK_14_EyeLookInRight');
    let w = new Float32Array(names.length), tgt = new Float32Array(names.length);
    tick = t => {
      tgt.fill(0);
      if (EXPR[cur]) for (const [n, v] of Object.entries(EXPR[cur])) if (ix(n) >= 0) tgt[ix(n)] = v;
      if (cur === 'talk') { const k = t * 7, a = Math.floor(k) % VIS.length, f = k % 1; tgt[VIS[a]] = 1 - f; tgt[VIS[(a + 1) % VIS.length]] = f; }
      if (cur === 'look') { const s = Math.sin(t * 0.8); if (s > 0) { tgt[lookL] = s; tgt[inR] = s; } else { tgt[lookR] = -s; tgt[inL] = -s; } }
      for (let i = 0; i < w.length; i++) w[i] += (tgt[i] - w[i]) * 0.15;   // ease between faces
      const b = (t % 3.7) < 0.16 ? Math.sin((t % 3.7) / 0.16 * Math.PI) : 0;
      for (const f of face) { for (let i = 0; i < w.length; i++) f.morphTargetInfluences[i] = w[i]; f.morphTargetInfluences[blinkL] = Math.max(w[blinkL], b); f.morphTargetInfluences[blinkR] = Math.max(w[blinkR], b); }
    };
  }
  frame(root, 1.1); controls.target.y = 1.1; camera.position.set(0.4, 1.45, 2.6);
  info(`<b>${id.replace(/_/g, ' ')}</b><br>${ROCKETBOX}<br><br>Full 2048 px colour, <b>normal</b> and <b>specular</b> maps (the game ships colour only at 512–1024 px today) and the facial version with ${face.length ? Object.keys(face[0].morphTargetDictionary).length : 0} expression shapes.<br><br>Pick a movement below: these are from Rocketbox’s set of 471 clips (the game uses 42).`);
  msg('');
}

/* ---------- motion: Rocketbox clips, CMU and 100STYLE mocap on a Rocketbox body ---------- */
// bone pairs: [target bone, target child, source bone(s), source child(ren)] (source names: CMU and 100STYLE BVH)
const MAP = [
  ['Spine$', 'Neck$', /^(LowerBack|Spine)$/, /^Neck$/],
  ['Neck$', 'Head$', /^Neck$/, /^Head$/],
  ['L_Clavicle$', 'L_UpperArm$', /^(LeftShoulder|LeftCollar)$/, /^LeftArm$|^LeftUpArm$/],
  ['R_Clavicle$', 'R_UpperArm$', /^(RightShoulder|RightCollar)$/, /^RightArm$|^RightUpArm$/],
  ['L_UpperArm$', 'L_Forearm$', /^(LeftArm|LeftUpArm)$/, /^(LeftForeArm|LeftLowArm)$/],
  ['R_UpperArm$', 'R_Forearm$', /^(RightArm|RightUpArm)$/, /^(RightForeArm|RightLowArm)$/],
  ['L_Forearm$', 'L_Hand$', /^(LeftForeArm|LeftLowArm)$/, /^LeftHand$/],
  ['R_Forearm$', 'R_Hand$', /^(RightForeArm|RightLowArm)$/, /^RightHand$/],
  ['L_Thigh$', 'L_Calf$', /^(LeftUpLeg|LeftHip)$/, /^(LeftLeg|LeftKnee|LeftLowLeg)$/],
  ['R_Thigh$', 'R_Calf$', /^(RightUpLeg|RightHip)$/, /^(RightLeg|RightKnee|RightLowLeg)$/],
  ['L_Calf$', 'L_Foot$', /^(LeftLeg|LeftKnee|LeftLowLeg)$/, /^(LeftFoot|LeftAnkle)$/],
  ['R_Calf$', 'R_Foot$', /^(RightLeg|RightKnee|RightLowLeg)$/, /^(RightFoot|RightAnkle)$/],
  ['L_Foot$', 'L_Toe0$', /^(LeftFoot|LeftAnkle)$/, /^(LeftToeBase|LeftToe)$/],
  ['R_Foot$', 'R_Toe0$', /^(RightFoot|RightAnkle)$/, /^(RightToeBase|RightToe)$/],
];
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _m = new THREE.Matrix4();
function turnWorld(bone, q) { bone.parent.getWorldQuaternion(_pq); const inv = _pq.clone().invert(); bone.quaternion.premultiply(inv.multiply(q).multiply(_pq)).normalize(); bone.updateMatrixWorld(true); }   // (normalised: small errors would otherwise pile up frame after frame)
const wp = (o, v) => o.getWorldPosition(v);
function basis(side, up) { const x = side.clone().normalize(), z = new THREE.Vector3().crossVectors(x, up).normalize(), y = new THREE.Vector3().crossVectors(z, x); return new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(x, y, z)); }
function retargeter(target, srcRoot) {
  const tb = re => { let r = null; target.traverse(o => { if (!r && (o.isBone || /^Bip01/.test(o.name)) && !o.isMesh && new RegExp(re).test(o.name)) r = o; }); return r; };   // (the root, Bip01, is a plain node, not a bone)
  const sb = re => { let r = null; srcRoot.traverse(o => { if (!r && o.isBone && re.test(o.name)) r = o; }); return r; };
  const pairs = MAP.map(([t, tc, s, sc]) => [tb('Bip01_' + t), tb('Bip01_' + tc), sb(s), sb(sc)]).filter(p => p.every(Boolean));
  const tRoot = tb('^Bip01$'), tPel = tb('Pelvis$'), tL = tb('L_Thigh$'), tR = tb('R_Thigh$'), tNeck = tb('Neck$');
  const sHips = srcRoot.isBone ? srcRoot : sb(/^Hips$/), sL = sb(/^(LeftUpLeg|LeftHip)$/), sR = sb(/^(RightUpLeg|RightHip)$/), sNeck = sb(/^Neck$/);
  // sizes: hip height of each, from the first pose
  target.updateMatrixWorld(true); srcRoot.updateMatrixWorld(true);
  const tFoot = tb('L_Foot$'), sFoot = sb(/^(LeftFoot|LeftAnkle)$/);
  const tHip = wp(tL, _a).y - wp(tFoot, _b).y, sHip = wp(sL, _a).y - wp(sFoot, _b).y, k = tHip / Math.max(sHip, 1e-3);
  const start = wp(sHips, new THREE.Vector3()), tRest = wp(tRoot, new THREE.Vector3());
  const footY0 = Math.min(wp(sFoot, _a).y, wp(sb(/^(RightFoot|RightAnkle)$/), _b).y);
  return () => {
    srcRoot.updateMatrixWorld(true);
    // the whole body: placed where the source hips are (scaled), turned as the source hips are
    const h = wp(sHips, _a);
    // (the source hips above its first-frame ankles, scaled, is where the target's hips go above its own ankles)
    const want = new THREE.Vector3((h.x - start.x) * k, (h.y - footY0) * k + (tRest.y - tHip), (h.z - start.z) * k);
    tRoot.parent.updateMatrixWorld(true); tRoot.position.copy(tRoot.parent.worldToLocal(want.clone())); tRoot.updateMatrixWorld(true);
    const qs = basis(wp(sR, _a).sub(wp(sL, _b)), wp(sNeck, _c).sub(wp(sHips, _d)));
    const qt = basis(wp(tR, _a).sub(wp(tL, _b)), wp(tNeck, _c).sub(wp(tPel, _d)));
    turnWorld(tPel, qs.multiply(qt.invert()));
    for (const [t, tc, s, sc] of pairs) {
      const sd = wp(sc, _a).sub(wp(s, _b)).normalize(), td = wp(tc, _c).sub(wp(t, _d)).normalize();
      if (sd.lengthSq() < 1e-6 || td.lengthSq() < 1e-6) continue;
      turnWorld(t, _q.setFromUnitVectors(td, sd));
    }
  };
}
let motionBody = 'Male_Adult_06';
async function showBvh(item) {
  const my = clear(); msg('Loading ' + item.name + '…');
  const text = await (await fetch(P + item.file)).text(); if (my !== gen) return;
  const res = bvh.parse(text);
  const src = res.skeleton.bones[0], holder = new THREE.Group(); holder.add(src); stage.add(holder);
  const helper = new THREE.SkeletonHelper(src); helper.visible = false; stage.add(helper);
  // (the mixer is bound to the bones themselves: the tracks are named by bone)
  const sm = new THREE.AnimationMixer(src); sm.clipAction(res.clip).play(); mixers.push(sm); sm.update(0);
  const root = await body(P + 'people/' + motionBody + '.glb'); if (my !== gen) return; stage.add(root);
  holder.updateMatrixWorld(true);
  const rt = retargeter(root, src); window.__dbg = { root, src, THREE, sm };
  let showSrc = false;
  // the camera follows the walker (long captures cover tens of metres)
  const follow = new THREE.Vector3(), last = new THREE.Vector3(), pel = root.getObjectByName('Bip01_Pelvis'); pel.getWorldPosition(last);
  tick = () => { rt(); pel.getWorldPosition(follow); const dx = follow.x - last.x, dz = follow.z - last.z; if (Math.abs(dx) + Math.abs(dz) < 3) { controls.target.x += dx; controls.target.z += dz; camera.position.x += dx; camera.position.z += dz; } last.copy(follow); };
  button('Show the captured skeleton', b => { showSrc = !showSrc; helper.visible = showSrc; b.className = showSrc ? 'on' : ''; });
  select((LIST?.avatars || []).map(a => [a, 'On: ' + a.replace(/_/g, ' ')]), v => { motionBody = v; showBvh(item); }, motionBody);
  button('Slow motion', b => { const s = mixers[0].timeScale === 1 ? 0.35 : 1; mixers.forEach(m => m.timeScale = s); b.className = s < 1 ? 'on' : ''; });
  frame(root, 2.2); controls.target.y = 1; camera.position.set(4.5, 2.2, 6);
  info(`<b>${item.name}</b><br>${item.src}<br><br>${item.note || ''}<br><br><small>Shown on a Rocketbox body by matching each bone’s direction every frame (a quick preview retarget: fingers and forearm twist are not carried over; the final version is baked offline).</small>`);
  msg('');
}
async function showRbClip(name) {
  const my = clear(); msg('Loading…');
  const root = await body(P + 'people/' + motionBody + '.glb'); if (my !== gen) return; stage.add(root);
  const clips = await clipsGlb(); if (my !== gen) return; play(root, clips.find(c => c.name === name));
  select((LIST?.avatars || []).map(a => [a, 'On: ' + a.replace(/_/g, ' ')]), v => { motionBody = v; showRbClip(name); }, motionBody);
  frame(root, 1.6); controls.target.y = 1; camera.position.set(2.2, 1.6, 3.6);
  info(`<b>${name.replace(/_/g, ' ')}</b><br>${ROCKETBOX}<br><br>Made for these bodies, so it fits exactly (fingers too).`);
  msg('');
}

/* ---------- terrain: real elevation (Copernicus GLO-30) ---------- */
let exag = 1;
async function showTerrain(p) {
  const my = clear(); msg('Building ' + p.name + '…');
  const buf = await (await fetch(P + 'terrain/' + p.id + '.f32')).arrayBuffer(), H = new Float32Array(buf); if (my !== gen) return;
  // fill the few gaps in the data (stored as 0) from their neighbours
  for (let pass = 0; pass < 4; pass++) for (let i = 0; i < H.length; i++) if (H[i] < 1) { const n = [H[i - 1], H[i + 1], H[i - p.w], H[i + p.w]].filter(v => v > 1); if (n.length) H[i] = n.reduce((a, b) => a + b) / n.length; }
  let mn = 1e9, mx = -1e9; for (const v of H) if (v > 1) { mn = Math.min(mn, v); mx = Math.max(mx, v); }
  const g = new THREE.PlaneGeometry(p.sizeX, p.sizeZ, p.w - 1, p.h - 1).rotateX(-Math.PI / 2);
  const pos = g.attributes.position, col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) pos.setY(i, (H[i] - mn) * exag);
  g.computeVertexNormals();
  const nrm = g.attributes.normal, c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const h = H[i], sl = 1 - nrm.getY(i), snowLine = 4300 + (sl * 2500);
    const S = THREE.SRGBColorSpace;
    if (h > snowLine) c.setRGB(0.92, 0.93, 0.95, S);
    else if (sl > 0.32) c.setRGB(0.45, 0.42, 0.38, S);                 // bare rock on steep faces
    else if (h > 3600) c.setRGB(0.52, 0.55, 0.34, S);                  // alpine meadow
    else if (h > 2400) c.setRGB(0.2, 0.3, 0.16, S);                    // fir and birch forest
    else c.setRGB(0.27, 0.36, 0.19, S);                                // oak, deodar and terraces
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: false }));
  mesh.castShadow = mesh.receiveShadow = true; stage.add(mesh); floor.visible = false;
  if (p.lake) {   // the lake at its real level
    // only over the lake itself (29.392 N, 79.456 E), not every low valley around: an ellipse along its length
    const w = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x24404a, roughness: 0.08, metalness: 0.1 }));
    const ex = (79.456 - p.lon) * 111320 * Math.cos(p.lat * Math.PI / 180), ez = -(29.392 - p.lat) * 111320;
    w.scale.set(420, 1, 820); w.rotation.y = 0.5; w.position.set(ex, (p.lake - mn) * exag + 0.5, ez); stage.add(w);
  }
  button(exag === 1 ? 'True height' : 'Height × ' + exag, () => { exag = exag === 1 ? 1.5 : 1; showTerrain(p); }, exag !== 1);
  frame(mesh, 0.75);
  info(`<b>${p.name}</b><br>Copernicus DEM GLO-30 · <span class="lic">free licence, credit required</span> · <a href="https://registry.opendata.aws/copernicus-dem/" target="_blank">source</a><br><br>
    Real ground, ${(p.sizeX / 1000).toFixed(0)} × ${(p.sizeZ / 1000).toFixed(0)} km, one point every ~30 m (${p.w} × ${p.h}).<br>
    Height ${Math.round(mn)}–${Math.round(mx)} m: <b>${Math.round(mx - mn)} m of relief</b> (the game’s hills today: 300 m).<br><br>
    Colours here are a quick guess by height and steepness (snow, rock, meadow, forest). In the game this would get our textures, erosion detail every metre, and real forest and snow from satellite land cover.`);
  msg('');
}

/* ---------- materials and models (Poly Haven, CC0) ---------- */
const texL = new THREE.TextureLoader();
async function showMaterial(m) {
  const my = clear(); msg('Loading ' + m.id + '…'); floor.visible = false;
  const t = k => { if (!m.maps[k]) return null; const x = texL.load(P + m.maps[k]); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 16; if (k === 'diff') x.colorSpace = THREE.SRGBColorSpace; return x; };
  const mat = new THREE.MeshStandardMaterial({ map: t('diff'), normalMap: t('nor'), roughnessMap: t('rough'), displacementMap: t('disp'), displacementScale: 0.12, roughness: 1 });
  const tile = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 512, 512).rotateX(-Math.PI / 2), mat); tile.receiveShadow = tile.castShadow = true;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.45, 256, 128), mat.clone()); ball.material.displacementScale = 0.04; ball.position.set(0, 0.55, 0); ball.castShadow = true;
  stage.add(tile, ball);
  let lowSun = false;
  button('Low sun (shows relief)', b => { lowSun = !lowSun; sun.position.set(lowSun ? 3 : 1.2, lowSun ? 0.6 : 2.2, lowSun ? 0.4 : 0.7); b.className = lowSun ? 'on' : ''; });
  frame(tile, 0.9); camera.position.set(1.3, 1.1, 1.7);
  info(`<b>${m.id.replace(/_/g, ' ')}</b><br>Poly Haven · <span class="lic">CC0</span> · <a href="https://polyhaven.com/a/${m.id}" target="_blank">page</a><br><br>Photoscanned: colour, normal, roughness and height maps (2K here; 4K and 8K exist). On the ground tile the height map really raises the surface.`);
  msg('');
}
async function showModel(m) {
  const my = clear(); msg('Loading ' + m.id + '…'); floor.visible = true;
  const g = await load(P + m.file); if (my !== gen) return; g.scene.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); stage.add(g.scene);
  const b = new THREE.Box3().setFromObject(g.scene); g.scene.position.y -= b.min.y;
  frame(g.scene, 1.3);
  let tris = 0; g.scene.traverse(o => { if (o.isMesh) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
  const s = b.getSize(new THREE.Vector3());
  info(`<b>${m.id.replace(/_/g, ' ')}</b><br>Poly Haven · <span class="lic">CC0</span> · <a href="https://polyhaven.com/a/${m.id}" target="_blank">page</a><br><br>Photoscanned or modelled from scans. ${(tris / 1000).toFixed(0)}k triangles, about ${s.x.toFixed(1)} × ${s.y.toFixed(1)} × ${s.z.toFixed(1)} m.`);
  msg('');
}

/* ---------- the lists ---------- */
const TABS = {};
function item(list, label, sub, img, fn) {
  const d = document.createElement('div'); d.className = 'it'; d.innerHTML = (img ? `<img src="${img}" loading="lazy">` : '') + `<div>${label}${sub ? `<small>${sub}</small>` : ''}</div>`;
  d.onclick = () => { list.querySelectorAll('.it').forEach(x => x.classList.remove('on')); d.classList.add('on'); floor.visible = true; fn(); };
  list.append(d); return d;
}
const grp = (list, t) => { const g = document.createElement('div'); g.className = 'grp'; g.textContent = t; list.append(g); };
TABS.People = async L => {
  if (!LIST) return grp(L, 'Not downloaded yet');
  grp(L, 'Rocketbox avatars, full quality');
  for (const a of LIST.avatars) item(L, a.replace(/_/g, ' '), /Male_Adult_04|Female_Adult_04/.test(a) ? 'in the game now: compare' : 'not in the game yet', P + 'people/' + a + '.png', () => showPerson(a));
};
TABS.Motion = async L => {
  const M = await json(P + 'motion/list.json');
  if (LIST) { grp(L, 'Rocketbox movements (fit exactly)'); for (const c of LIST.clips) item(L, c.replace(/_/g, ' '), 'Rocketbox · MIT', null, () => showRbClip(c)); }
  for (const g of M?.groups || []) { grp(L, g.name); for (const it of g.items) item(L, it.name, it.short, null, () => showBvh(it)); }
};
TABS.Terrain = async L => {
  const T = await json(P + 'terrain/list.json'); grp(L, 'Real elevation, Copernicus 30 m');
  for (const p of T || []) item(L, p.name, `${p.km} km · ${p.min}–${p.max} m`, null, () => showTerrain(p));
};
TABS['Ground & rock'] = async L => {
  const D = await json(P + 'polyhaven.json'); grp(L, 'Scanned materials (Poly Haven, CC0)');
  for (const m of D?.materials || []) item(L, m.id.replace(/_/g, ' '), 'material', m.maps.diff ? P + m.maps.diff : null, () => showMaterial(m));
};
TABS['Rocks, plants, trees'] = async L => {
  const D = await json(P + 'polyhaven.json'); grp(L, 'Scanned models (Poly Haven, CC0)');
  for (const m of D?.models || []) item(L, m.id.replace(/_/g, ' '), 'model', null, () => showModel(m));
};
async function openTab(name) {
  document.querySelectorAll('#tabs button').forEach(b => b.className = b.textContent === name ? 'on' : '');
  const L = $('list'); L.innerHTML = ''; await TABS[name](L); L.querySelector('.it')?.click();
}
LIST = await json(P + 'people/list.json');
for (const t of Object.keys(TABS)) { const b = document.createElement('button'); b.textContent = t; b.onclick = () => openTab(t); $('tabs').append(b); }
openTab('People');

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  for (const m of mixers) m.update(dt);
  tick?.(clock.elapsedTime);
  controls.update(); renderer.render(scene, camera);
});
window.__pv = { get mixers() { return mixers; }, get gen() { return gen; }, get stage() { return stage; }, camera, controls, THREE };   // (for checking from the console)
