// The ways people walk -> public/assets/people/gaits.glb + gaits.json, on the Bip01 skeleton, male and female.
//   node scripts/bake-gaits.mjs      (sources: scripts/preview-people.mjs and assets_src/preview/motion/100style)
//  - walkStart, walkStop: Microsoft Rocketbox (MIT), already on our skeleton. Their way forward is taken out of the
//    clip and kept in gaits.json (z, metres, 30 a second), so the game can move the body exactly as the feet do.
//  - the styles: 100STYLE (Mason, Starke, Komura 2022, CC BY 4.0). From each capture the one cycle that closes best
//    on itself is cut out, turned to face forward, put on our bones by matching where each limb points, and looped.
import { NodeIO, Document } from '@gltf-transform/core';
import * as THREE from 'three';
import { BVHLoader } from 'three/addons/loaders/BVHLoader.js';
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname, OUT = join(ROOT, 'public/assets/people/gaits.glb');
const RB = join(ROOT, 'assets_src/preview/rb/clips'), BASE = join(ROOT, 'assets_src/rocketbox/clips'), STY = join(ROOT, 'assets_src/preview/motion/100style');
const STYLES = { walkHill: 'BentForward', walkTired: 'Depressed', walkPockets: 'HandsInPockets', walkHandsBack: 'ArmsBehindBack',
  walkFolded: 'ArmsFolded', walkHeavy: 'Heavyset', walkHurt: 'LimpLeft' };
// (how far a style's stoop is straightened: BentForward is bent almost double, a climb needs less than half of it)
const UPRIGHT = { walkHill: 0.58 };
const FPS = 30, io = new NodeIO(), V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const wp = o => o.getWorldPosition(V()), wq = o => o.getWorldQuaternion(Q());

// a file's skeleton as plain objects, and its one animation, to be posed at any time
async function load(file) {
  const doc = await io.read(file), by = new Map(), root = new THREE.Object3D();
  const walk = n => { const o = new THREE.Object3D(); o.name = n.getName(); o.position.fromArray(n.getTranslation()); o.quaternion.fromArray(n.getRotation()); o.scale.fromArray(n.getScale()); by.set(o.name, o); n.listChildren().forEach(c => o.add(walk(c))); return o; };
  doc.getRoot().listScenes()[0].listChildren().forEach(c => root.add(walk(c)));
  const ch = doc.getRoot().listAnimations()[0].listChannels().map(c => ({ o: by.get(c.getTargetNode().getName()), p: c.getTargetPath(), i: c.getSampler().getInput().getArray(), v: c.getSampler().getOutput().getArray() }));
  const end = Math.max(...ch.map(c => c.i[c.i.length - 1]));
  const pose = t => {
    for (const c of ch) {
      let k = 0; while (k < c.i.length - 1 && c.i[k + 1] <= t) k++;
      const n = c.p === 'rotation' ? 4 : 3, k2 = Math.min(k + 1, c.i.length - 1), f = k2 > k ? Math.min(1, Math.max(0, (t - c.i[k]) / (c.i[k2] - c.i[k]))) : 0;
      const a = c.v.slice(k * n, k * n + n), b = c.v.slice(k2 * n, k2 * n + n);
      if (n === 4) c.o.quaternion.fromArray(a).slerp(Q().fromArray(b), f).normalize(); else if (c.p === 'translation') c.o.position.fromArray(a).lerp(V().fromArray(b), f);
    }
    root.updateMatrixWorld(true);
  };
  return { root, by, end, pose };
}
function turnWorld(o, q) { const p = wq(o.parent); o.quaternion.premultiply(p.clone().invert().multiply(q).multiply(p)).normalize(); o.updateMatrixWorld(true); }
const basis = (side, up) => { const x = side.clone().normalize(), z = V().crossVectors(x, up).normalize(), y = V().crossVectors(z, x); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); };

const out = new Document(), buf = out.createBuffer(), scene = out.createScene(), nodes = new Map(), meta = { m: {}, f: {} };
const isBone = n => /^Bip01/.test(n) && !/Footsteps|Nub/.test(n);
function write(name, frames, hipY) {   // frames: [Map(bone -> quaternion)], hipY: the height of Bip01 per frame
  const N = frames.length, A = out.createAnimation(name), tin = out.createAccessor().setType('SCALAR').setArray(Float32Array.from({ length: N }, (_, i) => i / FPS)).setBuffer(buf);
  const add = (node, path, arr, type) => { const s = out.createAnimationSampler().setInput(tin).setOutput(out.createAccessor().setType(type).setArray(arr).setBuffer(buf)).setInterpolation('LINEAR'); A.addSampler(s).addChannel(out.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(s)); };
  for (const b of frames[0].keys()) {
    if (!nodes.has(b)) continue;
    const arr = new Float32Array(N * 4); let last = null;
    for (let i = 0; i < N; i++) { const q = frames[i].get(b).clone(); if (last && last.dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w); last = q; q.toArray(arr, i * 4); }
    add(nodes.get(b), 'rotation', arr, 'VEC4');
  }
  add(nodes.get('Bip01'), 'translation', Float32Array.from(hipY.flatMap(y => [0, y, 0])), 'VEC3');
}
const grab = S => new Map([...S.by].filter(([n]) => isBone(n)).map(([n, o]) => [n, o.quaternion.clone()]));

const body = {};
for (const g of ['m', 'f']) {
  const S = body[g] = await load(join(BASE, `${g}_walk_neutral_01.max.glb`).replace('.max.glb', '.glb'));
  if (g === 'm') {   // one tree for both: the clips only name the bones
    const mk = o => { const n = out.createNode(o.name).setTranslation(o.position.toArray()).setRotation(o.quaternion.toArray()); nodes.set(o.name, n); for (const c of o.children) if (isBone(c.name)) n.addChild(mk(c)); return n; };
    scene.addChild(mk(S.by.get('Bip01')));
  }
  S.pose(0); S.base = new Map([...S.by].map(([n, o]) => [n, o.quaternion.clone()])); S.y0 = S.by.get('Bip01').position.y;
  // the ankle height of a planted foot in the ordinary walk: what every other walk is set down to
  S.ankle = 9; for (let t = 0; t < S.end; t += 1 / 30) { S.pose(t); S.ankle = Math.min(S.ankle, wp(S.by.get('Bip01 L Foot')).y, wp(S.by.get('Bip01 R Foot')).y); }
  for (const [name, file] of [['walkStart', 'walk_start'], ['walkStop', 'walk_stop']]) {
    const C = await load(join(RB, `${g}_${file}.glb`)), fr = [], hy = [], z = [], N = Math.round(C.end * FPS);
    for (let i = 0; i <= N; i++) { C.pose(Math.min(C.end, i / FPS)); fr.push(grab(C)); const p = wp(C.by.get('Bip01')); hy.push(p.y); z.push(+p.z.toFixed(4)); }
    write(`${g}_${name}`, fr, hy); meta[g][name] = { z };
    console.log(g, name, C.end.toFixed(2) + 's', 'travels', (z[N] - z[0]).toFixed(2), 'm');
  }
}

// the capture's bones -> ours: [ours, our child, theirs, their child]
const PAIR = [['Spine', 'Neck', 'Spine', 'Neck'], ['Neck', 'Head', 'Neck', 'Head']];
for (const [s, L] of [['L', 'Left'], ['R', 'Right']]) PAIR.push([s + ' Clavicle', s + ' UpperArm', L + 'Shoulder', L + 'Arm'], [s + ' UpperArm', s + ' Forearm', L + 'Arm', L + 'ForeArm'], [s + ' Forearm', s + ' Hand', L + 'ForeArm', L + 'Hand'],
  [s + ' Thigh', s + ' Calf', L + 'UpLeg', L + 'Leg'], [s + ' Calf', s + ' Foot', L + 'Leg', L + 'Foot'], [s + ' Foot', s + ' Toe0', L + 'Foot', L + 'ToeBase']);
const KEY = ['Head', 'LeftHand', 'RightHand', 'LeftFoot', 'RightFoot', 'LeftLeg', 'RightLeg', 'LeftForeArm', 'RightForeArm'];
for (const [name, style] of Object.entries(STYLES)) {
  const b = new BVHLoader().parse(readFileSync(join(STY, style + '_FW.bvh'), 'utf8')), src = b.skeleton.bones[0], hold = new THREE.Object3D(); hold.add(src);
  const bone = Object.fromEntries(b.skeleton.bones.filter(x => x.name !== 'ENDSITE').map(x => [x.name, x])), mx = new THREE.AnimationMixer(src); mx.clipAction(b.clip).play();
  const rate = (b.clip.tracks[0].times.length - 1) / b.clip.duration, n = b.clip.tracks[0].times.length - 1;
  const at = i => { mx.setTime(Math.min(b.clip.duration - 1e-4, i / rate)); hold.updateMatrixWorld(true); };
  hold.updateMatrixWorld(true); const leg = 87;   // (thigh 44 + shin 43, in the capture's centimetres)
  const P = []; for (let i = 0; i < n; i++) { at(i); P.push(Object.fromEntries(['Hips', ...KEY].map(k => [k, wp(bone[k])]))); }
  const H = i => P[i].Hips, rel = (i, k, a) => P[i][k].clone().sub(H(i)).applyAxisAngle(new THREE.Vector3(0, 1, 0), -a);
  const speeds = []; for (let i = 0; i + 30 < n; i += 10) speeds.push(Math.hypot(H(i + 30).x - H(i).x, H(i + 30).z - H(i).z)); speeds.sort((x, y) => x - y); const typ = speeds[speeds.length * 0.6 | 0];
  let best = null;
  for (let i = 45; i < n - 100; i++) for (let N = 24; N <= 75; N++) {
    const j = i + N; if (j + 3 >= n) break;
    const dx = H(j).x - H(i).x, dz = H(j).z - H(i).z, d = Math.hypot(dx, dz); if (d / N * 30 < typ * 0.8) continue;
    const a = Math.atan2(dx, dz), m = i + (N >> 1), a1 = Math.atan2(H(m).x - H(i).x, H(m).z - H(i).z); let da = a - a1; da = Math.abs(Math.atan2(Math.sin(da), Math.cos(da))); if (da > 0.12) continue;   // (a straight stretch)
    let c = da * 40; for (const k of KEY) { c += rel(i, k, a).distanceTo(rel(j, k, a)); c += 0.5 * rel(i + 3, k, a).distanceTo(rel(j + 3, k, a)); if (best && c > best.c) break; }
    if (!best || c < best.c) best = { i, N, a, c, d };
  }
  const { i: i0, N, a: head, c, d } = best, face = Q().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -head);
  for (const g of ['m', 'f']) {
    const S = body[g], T = k => S.by.get('Bip01 ' + k), R = S.by.get('Bip01'), fr = [], hy = [];
    for (const [k, q] of S.base) S.by.get(k).quaternion.copy(q);
    S.root.updateMatrixWorld(true);
    const tLeg = wp(T('L Thigh')).distanceTo(wp(T('L Calf'))) + wp(T('L Calf')).distanceTo(wp(T('L Foot'))), k = tLeg / leg;
    let low = 9;
    for (let f = 0; f <= N; f++) {
      at(i0 + f); const dir = (x, y) => { const v = wp(bone[y]).sub(wp(bone[x])).applyQuaternion(face).normalize(); if (UPRIGHT[name] && /^(Neck|Head)$/.test(y)) v.lerp(new THREE.Vector3(0, 1, 0), UPRIGHT[name]).normalize(); return v; };
      for (const [q0, q] of S.base) S.by.get(q0).quaternion.copy(q);
      R.position.set(0, S.y0 + (H(i0 + f).y - H(i0).y) * k, 0); S.root.updateMatrixWorld(true);
      const headRest = wq(T('Head'));
      const qs = basis(dir('LeftUpLeg', 'RightUpLeg'), dir('Hips', 'Neck')), qt = basis(wp(T('R Thigh')).sub(wp(T('L Thigh'))), wp(T('Neck')).sub(wp(T('Pelvis'))));
      turnWorld(T('Pelvis'), qs.multiply(qt.invert()));
      for (const [o, oc, s, sc] of PAIR) turnWorld(T(o), Q().setFromUnitVectors(wp(T(oc)).sub(wp(T(o))).normalize(), dir(s, sc)));
      // the head looks where theirs looks (their rest faces forward, unturned)
      const hw = face.clone().multiply(wq(bone.Head)).multiply(headRest); if (UPRIGHT[name]) hw.slerp(headRest, 0.75); turnWorld(T('Head'), hw.multiply(wq(T('Head')).invert()));
      low = Math.min(low, wp(T('L Foot')).y, wp(T('R Foot')).y); fr.push(grab(S)); hy.push(R.position.y);
    }
    for (let f = 0; f <= N; f++) hy[f] += S.ankle - low;
    // close the loop: the little that the last frame misses the first by is spread over the cycle
    const gap = new Map(); for (const [bn, q] of fr[0]) gap.set(bn, fr[N].get(bn).clone().invert().multiply(q)); const gy = hy[0] - hy[N];
    for (let f = 0; f <= N; f++) { for (const [bn, q] of fr[f]) q.multiply(Q().slerp(gap.get(bn), f / N)).normalize(); hy[f] += gy * f / N; }
    write(`${g}_${name}`, fr, hy); meta[g][name] = { speed: +(d * k / (N / rate)).toFixed(3) };
    if (g === 'm') console.log(name.padEnd(14), style.padEnd(18), 'cycle', (N / rate).toFixed(2) + 's', 'speed', meta.m[name].speed, 'm/s', 'gap', (c / 13.5).toFixed(1) + ' cm', 'hip', Math.min(...hy).toFixed(2) + '-' + Math.max(...hy).toFixed(2));
  }
}
const tmp = join(ROOT, 'assets_src/preview/gaits_raw.glb'), CLI = join(ROOT, 'node_modules/.bin/gltf-transform'); await io.write(tmp, out);
execFileSync(CLI, ['resample', tmp, tmp], { stdio: 'ignore' }); execFileSync(CLI, ['meshopt', tmp, OUT], { stdio: 'ignore' });
writeFileSync(OUT.replace('.glb', '.json'), JSON.stringify(meta)); console.log('wrote public/assets/people/gaits.glb');
