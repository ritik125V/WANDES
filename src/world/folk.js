// The people's bodies: Rocketbox avatars (public/assets/people/<id>.glb) and the clips they share
// (clips.glb, one Bip01 skeleton for all), loaded once and copied for each person. Also a bend
// for any limb about the body's own axes. (What they wear: clothes.js.)
import { takeLods, ownLods } from '../core/lodmesh.js';
import * as THREE from 'three';
import { humanShade, shadeKind } from './humanShade.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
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
  if (!clipsP) clipsP = Promise.all([loader.loadAsync(BASE + 'clips.glb'), loader.loadAsync(BASE + 'moves.glb').catch(() => ({ animations: [] })), loader.loadAsync(BASE + 'gaits.glb').catch(() => ({ animations: [] })), loader.loadAsync(BASE + 'emotes.glb').catch(() => ({ animations: [] }))]).then(([g, mv, gt, em]) => {
    // (gaits.glb: setting off, stopping, and the ways of walking; scripts/bake-gaits.mjs. emotes.glb: scripts/bake-emotes.mjs)
    const all = [...g.animations, ...mv.animations, ...gt.animations, ...em.animations], m = {}; for (const c of all) m[c.name] = c;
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

// bend a bone about an axis of the body (x: across, z: forward), after the clip has posed it
const _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _bq = new THREE.Quaternion();
export function bend(bone, root, ax, ay, az, angle) {
  bone.parent.updateWorldMatrix(true, false);
  bone.updateMatrixWorld(false);
  _a.set(ax, ay, az).applyQuaternion(root.getWorldQuaternion(_q)).applyQuaternion(bone.getWorldQuaternion(_bq).invert());
  bone.rotateOnAxis(_a.normalize(), angle);
}
