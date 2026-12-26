// The people's bodies: Rocketbox avatars (public/assets/people/<id>.glb) and the clips they share
// (clips.glb, one Bip01 skeleton for all), loaded once and copied for each person. Also the hiking
// gear (a rucksack, a cap, a pole), put on the bones, and a bend for any limb about the body's own axes.
import { takeLods, ownLods } from '../core/lodmesh.js';
import * as THREE from 'three';
import { humanShade, shadeKind } from './humanShade.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PEOPLE } from './peopleData.js';
import { candleLit } from './houses.js';

const BASE = import.meta.env.BASE_URL + 'assets/people/';
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();
// (Low and Lowest go without the relief maps on skin and cloth: less to load on the graphics chip, one texture read fewer)
// (softHair: the strands' edges dithered and smoothed over frames, where temporal smoothing is on)
export const FOLK = { relief: true, softHair: false };
let clipsP = null;
export const personInfo = id => PEOPLE.find(p => p.id === id);
export const portraitUrl = id => BASE + 'portraits/' + id + '.jpg';

// every clip by its name in the game ('m_walk', 'f_talk', ...)
export function loadClips() {
  // the everyday clips (Rocketbox), and the fighting and climbing ones (Mixamo motion capture, fitted to the same bones)
  if (!clipsP) clipsP = Promise.all([loader.loadAsync(BASE + 'clips.glb'), loader.loadAsync(BASE + 'moves.glb').catch(() => ({ animations: [] })), loader.loadAsync(BASE + 'gaits.glb').catch(() => ({ animations: [] }))]).then(([g, mv, gt]) => {
    // (gaits.glb: setting off, stopping, and the ways of walking; scripts/bake-gaits.mjs)
    const all = [...g.animations, ...mv.animations, ...gt.animations], m = {}; for (const c of all) m[c.name] = c;
    // the height of the hips in each clip, to fit the clips to shorter bodies
    // (standing, for that build: taken from the idle. It was each clip's own first frame, so a clip that begins low, a
    // climb, a hard landing, sitting, was stretched up to 2.6 times and floated)
    const hipOf = c => c?.tracks.find(t => /^Bip01\.position$/.test(t.name))?.values[1] ?? 0.9, stand = { m: hipOf(m.m_idle), f: hipOf(m.f_idle) };
    for (const c of all) c.userData = { hip: stand[c.name[0]] ?? 0.9 };
    for (const c of all) if (/_turn[LR]\d/.test(c.name)) unturn(c);
    return m;
  });
  return clipsP;
}
// The turning clips carry the turn itself in the root bone. The game turns the body, so it is taken out of the clip
// (left in, people went round twice as far as they should) and kept beside it: clip.yaw = { t, a }, radians by time.
function unturn(c) {
  const tr = c.tracks.find(t => /^Bip01\.quaternion$/.test(t.name)); if (!tr) return;
  const v = tr.values = tr.values.slice(), q0 = new THREE.Quaternion().fromArray(v).invert(), q = new THREE.Quaternion(), r = new THREE.Quaternion(), a = []; let last = 0;
  for (let i = 0; i < v.length; i += 4) {
    q.fromArray(v, i); r.copy(q).multiply(q0); let y = 2 * Math.atan2(r.y, r.w); y = last + Math.atan2(Math.sin(y - last), Math.cos(y - last)); a.push(last = y);
    r.set(0, Math.sin(-y / 2), 0, Math.cos(-y / 2)).multiply(q).toArray(v, i);
  }
  c.yaw = { t: tr.times, a };
}
// The strips of hair stand off the head like fins; lit by their own flat sides they showed as pale bars. They take the
// light as the round of the head does: every normal points away from the middle of the skull.
function roundHair(scene) {
  scene.updateMatrixWorld(true);
  const eyes = ['LEye', 'REye'].map(e => findBone(scene, new RegExp(e + '$'))), P = new THREE.Vector3(), M = new THREE.Matrix4();
  if (!eyes[0] || !eyes[1]) return;
  const mid = eyes[0].getWorldPosition(new THREE.Vector3()).add(eyes[1].getWorldPosition(P)).multiplyScalar(0.5).add(P.set(0, 0.01, -0.085));
  scene.traverse(m => {
    if (!m.isSkinnedMesh || shadeKind(m.material.name) !== 'hair') return;
    const h = m.skeleton.bones.findIndex(b => /Head$/.test(b.name)); if (h < 0) return;
    // the middle of the skull, in the mesh's own space
    M.copy(m.matrixWorld).multiply(m.bindMatrixInverse).multiply(m.skeleton.bones[h].matrixWorld).multiply(m.skeleton.boneInverses[h]).multiply(m.bindMatrix).invert();
    const c = mid.clone().applyMatrix4(M), p = m.geometry.attributes.position, n = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) P.fromBufferAttribute(p, i).sub(c).normalize().toArray(n, i * 3);
    m.geometry.setAttribute('normal', new THREE.BufferAttribute(n, 3)); delete m.geometry.morphAttributes.normal;
  });
}
// one avatar, loaded once; returns { scene, info, hip (rest height of the hips) }
export function loadBody(id) {
  if (!cache.has(id)) cache.set(id, loader.loadAsync(BASE + id + '.glb').then(g => {
    const s = g.scene; let hip = 0.9;
    s.traverse(o => {
      if (o.name === 'Bip01') hip = o.position.y;
      // (the shorter lists of triangles, for people far off, sit after the full one: kept aside, so that whoever takes this
      // mesh, the wardrobe too, has the full one; cloneFolk uses them)
      if (o.isMesh) takeLods(o);
      if (o.isMesh) { o.frustumCulled = false; const m = o.material; m.envMapIntensity = 0.7; if (!FOLK.relief && m.normalMap) { m.normalMap.dispose(); m.normalMap = null; } if (!m.userData.lit) { candleLit(m); m.userData.lit = true; } if (FOLK.softHair && shadeKind(m.name) === 'hair') { m.alphaHash = true; m.alphaTest = 0; } humanShade(m, shadeKind(m.name)); }
    });
    roundHair(s);
    return { scene: s, info: personInfo(id), hip };
  }));
  return cache.get(id);
}
// A walk or run whose last frame is not its first: at every turn of the loop a foot hopped (10 cm, in the wanderer's walk), a
// hitch in each stride. What the end misses the start by is spread over the last third of the cycle.
export function closeLoop(clip) {
  if (!clip || clip.userData?.closed) return clip; (clip.userData ||= {}).closed = true;
  const D = clip.duration, qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qd = new THREE.Quaternion(), id = new THREE.Quaternion();
  for (const t of clip.tracks) {
    const n = t.times.length, z = t.getValueSize(); if (n < 4 || t.times[n - 1] < D * 0.9) continue; const V = t.values = t.values.slice(), e = (n - 1) * z, w = i => { const x = Math.max(0, (t.times[i] / t.times[n - 1] - 0.65) / 0.35); return x * x * (3 - 2 * x); };
    if (z === 4) {
      qa.fromArray(V, 0); qb.fromArray(V, e); qd.copy(qa).multiply(qb.invert()); if (qd.w < 0) qd.set(-qd.x, -qd.y, -qd.z, -qd.w);
      for (let i = 1; i < n; i++) { const k = w(i); if (k > 0) qb.fromArray(V, i * z).premultiply(qa.copy(id).slerp(qd, k)).toArray(V, i * z); }
    } else { const d = Array.from({ length: z }, (_, j) => V[j] - V[e + j]); for (let i = 1; i < n; i++) { const k = w(i); for (let j = 0; j < z; j++) V[i * z + j] += d[j] * k; } }
  }
  return clip;
}
// a person's own copy, and their clips (by short name: walk, run, idle, talk, ...), fitted to their height
const fitted = new Map();
export function clipsFor(clips, body) {
  const g = body.info?.g || 'm', key = g + (body.hip * 50 | 0);
  if (fitted.has(key)) return fitted.get(key);
  const out = {};
  for (const [name, c] of Object.entries(clips)) {
    if (!name.startsWith(g + '_')) continue;
    let clip = c; const k = body.hip / c.userData.hip;
    if (Math.abs(k - 1) > 0.04) {   // (a child: the hips sit lower)
      clip = c.clone(); const t = clip.tracks.find(t => /^Bip01\.position$/.test(t.name));
      if (t) { t.values = t.values.slice(); for (let i = 0; i < t.values.length; i++) t.values[i] *= k; }
    }
    out[name.slice(2)] = /walk|run|sprint|jog/i.test(name) && !/start|stop|jump|turn/i.test(name) ? closeLoop(clip) : clip;
  }
  fitted.set(key, out); return out;
}
// a character's own clips in place of the everyday ones: from a file of theirs (assets/people/anim, cast.js `clips`), or others of
// the game's (profile.clips). What they do not bring stays as it is
const own = new Map();
export function loadOwnClips({ file, map }) {
  if (!own.has(file)) own.set(file, loader.loadAsync(BASE + (file.includes('/') ? file : 'anim/' + file)).then(g => g.animations).catch(e => { console.warn('own clips', file, e); return []; }));
  return own.get(file).then(list => { const o = {}; for (const [k, n] of Object.entries(map)) { const c = list.find(a => a.name === n); if (c) o[k] = c; else console.warn(`own clips: ${file} has no "${n}" (for ${k})`); } return o; });
}
export function ownClips(c, brought, profile, body) {
  const swap = profile?.clips; if (!brought && !swap) return c; const o = { ...c };
  for (const k in swap || {}) if (c[swap[k]]) o[k] = c[swap[k]];
  for (const k in brought || {}) {
    let clip = brought[k].clone(); const t = clip.tracks.find(t => /^Bip01\.position$/.test(t.name)), r = body.hip / (t?.values[1] || body.hip); if (/turn[LR]\d/.test(k)) unturn(clip);
    // (a clip made on a taller or shorter body, standing: its hips brought to this one's)
    if (t && /^(idle|walk|run|look|talk)/.test(k) && Math.abs(r - 1) > 0.04 && Math.abs(r - 1) < 0.5) { t.values = t.values.slice(); for (let i = 0; i < t.values.length; i++) t.values[i] *= r; }
    o[k] = /walk|run|sprint|jog/i.test(k) && !/start|stop|jump/i.test(k) ? closeLoop(clip) : clip;
  }
  return o;
}
export function cloneBody(body, shadows = true) {
  const o = SkeletonUtils.clone(body.scene);
  o.traverse(m => { if (m.isMesh) { if (shadeKind(m.material.name) === 'hair') m.userData.noShadow = true; m.castShadow = shadows && !m.userData.noShadow; m.receiveShadow = true;   // (loose strands threw blocky shadows on the face; the head casts its own)
    m.frustumCulled = false; } });
  return o;
}
// one of the townspeople: as cloneBody, with levels of detail (setLod 0..2) and left out of every view, the sun's cascades
// too, that they are not in (skinned meshes were drawn always: behind you, and in all the shadow maps)
const BALL = new THREE.Vector3(0, 0.95, 0), _im = new THREE.Matrix4(), _sc = new THREE.Vector3();
export function cloneFolk(body) {
  const o = cloneBody(body, false), sets = []; o.updateMatrixWorld(true);
  o.traverse(m => {
    if (!m.isMesh) return; const set = ownLods(m); if (set) sets.push(set);
    _im.copy(m.matrixWorld).invert(); m.boundingSphere = new THREE.Sphere(BALL.clone().applyMatrix4(_im), 1.7 * _sc.setFromMatrixScale(_im).x); m.frustumCulled = true;
  });
  return { root: o, setLod(n) { for (const set of sets) set(n); } };
}
export function findBone(root, re) { let b = null; root.traverse(o => { if (!b && o.isBone && re.test(o.name)) b = o; }); return b; }

/* ---- the hiking gear: put on in the rest pose (the T pose), so it moves with its bone ---- */
const GEAR = (() => {
  const std = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 });
  return {
    packs: [0xb3402a, 0x2f5d8a, 0x4f6b35, 0xd49a2a, 0x37373b, 0x7a2f55].map(std),
    trim: std(0x1c1c1e), mat: [std(0x3f8f8c), std(0xc9a13a), std(0x8a3b3b)].map(m => m),
    caps: [0x24364f, 0x9a2b2b, 0x3c3c3c, 0xc7b48c, 0x6b4b8a, 0x2e6b4a].map(std),
    pole: new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.6, roughness: 0.4 }),
    box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 10),
    dome: new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
  };
})();
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _pm = new THREE.Matrix4();
const VC = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
// the pieces, placed in the body's space (rest pose), become one mesh on the bone (one draw, coloured per vertex)
function bake(bone, parts, root, shadow = true) {
  if (!bone || !parts.length) return;
  root.updateMatrixWorld(true);
  _m.copy(bone.matrixWorld).invert().multiply(root.matrixWorld);   // body space -> bone space
  const geos = parts.map(m => {
    m.updateMatrix(); const g = m.geometry.clone().applyMatrix4(_pm.multiplyMatrices(_m, m.matrix));
    const c = m.material.color, n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
  });
  const mesh = new THREE.Mesh(mergeGeometries(geos), VC); mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.userData.gear = true; mesh.userData.noShadow = !shadow;
  bone.add(mesh); geos.forEach(g => g.dispose());
}
const part = (geo, mat, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz); return m; };
// seed picks the colours and which pieces
export function addGear(root, seed = 0, { pack = true, cap = true, pole = true } = {}) {
  const r = k => ((Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1;
  const spine = findBone(root, /Spine2$/) || findBone(root, /Spine1$/), head = findBone(root, /Head$/), hand = findBone(root, /R_Hand$|RightHand$/);
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), at = b => _p.setFromMatrixPosition(b.matrixWorld).applyMatrix4(inv).clone();
  if (pack && spine) {   // behind the shoulders: the bag, its lid and pocket, a rolled mat under it on some
    const c = at(spine), mat = GEAR.packs[r(1) * GEAR.packs.length | 0], P = [];
    P.push(part(GEAR.box, mat, c.x, c.y - 0.07, c.z - 0.17, 0.28, 0.42, 0.16));
    P.push(part(GEAR.box, mat, c.x, c.y + 0.15, c.z - 0.165, 0.26, 0.06, 0.15, 0.12));
    P.push(part(GEAR.box, GEAR.trim, c.x, c.y - 0.14, c.z - 0.255, 0.19, 0.17, 0.03));
    if (r(2) < 0.6) P.push(part(GEAR.cyl, GEAR.mat[r(3) * 3 | 0], c.x, c.y - 0.32, c.z - 0.17, 0.055, 0.32, 0.055, 0, 0, Math.PI / 2));
    bake(spine, P, root, true);
  }
  if (cap && head) {   // a cap with its peak, or a woollen beanie
    const c = at(head), top = c.y + 0.11, mat = GEAR.caps[r(4) * GEAR.caps.length | 0];
    bake(head, r(5) < 0.55 ? [part(GEAR.dome, mat, c.x, top, c.z + 0.015, 0.108, 0.085, 0.118), part(GEAR.cyl, mat, c.x, top + 0.004, c.z + 0.115, 0.085, 0.008, 0.065)]
      : [part(GEAR.dome, mat, c.x, top - 0.005, c.z + 0.01, 0.11, 0.11, 0.118), part(GEAR.cyl, mat, c.x, top, c.z + 0.01, 0.112, 0.03, 0.12)], root, false);
  }
  if (pole && hand && r(6) < 0.7) {   // a trekking pole in the right fist, along the arm and a little forward (down by the side when walking)
    const c = at(hand), d = new THREE.Vector3(c.x < 0 ? -0.82 : 0.82, 0, 0.57).normalize(), L = 1.05;
    const m = part(GEAR.cyl, GEAR.pole, c.x + d.x * L * 0.42, c.y - 0.02, c.z + 0.04 + d.z * L * 0.42, 0.011, L, 0.011);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
    const grip = part(GEAR.cyl, GEAR.trim, c.x + d.x * 0.03, c.y - 0.02, c.z + 0.04 + d.z * 0.03, 0.02, 0.13, 0.02); grip.quaternion.copy(m.quaternion);
    bake(hand, [m, grip], root, false);
  }
}

// bend a bone about an axis of the body (x: across, z: forward), after the clip has posed it
const _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _bq = new THREE.Quaternion();
export function bend(bone, root, ax, ay, az, angle) {
  bone.parent.updateWorldMatrix(true, false);
  bone.updateMatrixWorld(false);
  _a.set(ax, ay, az).applyQuaternion(root.getWorldQuaternion(_q)).applyQuaternion(bone.getWorldQuaternion(_bq).invert());
  bone.rotateOnAxis(_a.normalize(), angle);
}
