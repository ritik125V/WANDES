// Mixamo motions onto the Rocketbox people: downloads/mixamo/*.fbx (FBX Binary, without skin, 30 fps, in place)
// -> public/assets/people/moves.glb, one clip per motion and body type (m_ / f_), on the Bip01 skeleton.
//
// How: both skeletons are first brought to the same rest pose (ours stands in an A pose, Mixamo's in a T pose):
// each of our bones is swung so it points where its Mixamo twin points. Then, frame by frame, each bone takes
// the turn its twin made in the world since that rest, and that is written back as a turn from its parent.
// The hips keep their height (scaled to our bodies) and their turning, not their wandering: the game moves people.
//
// Mixamo's licence lets these motions ship inside the game, not as files to download on their own: the raw FBX
// stay in downloads/ (not in git); only this converted clip set is published.
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression } from '@gltf-transform/extensions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three';
import { execFileSync } from 'node:child_process';
import { readdirSync, mkdirSync, existsSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { OWN, ownPose } from './own-moves.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const IN = join(ROOT, 'downloads/mixamo'), TMP = join(ROOT, 'assets_src/mixamo'), OUT = join(ROOT, 'public/assets/people/moves.glb');
const FBX = join(ROOT, 'node_modules/fbx2gltf/bin/Linux/FBX2glTF');
const BODIES = { m: 'assets_src/rocketbox/Male_Adult_03/raw.glb', f: 'assets_src/rocketbox/Female_Adult_04/raw.glb' };
// file name -> clip name (the first word that matches)
const NAMES = [[/fighting.?idle|boxing/i, 'fightIdle'], [/cross/i, 'punchCross'], [/hook/i, 'punchHook'], [/jab/i, 'punchJab'],
  [/receiv/i, 'hitBig'], [/uppercut/i, 'punchUpper'], [/head.?hit/i, 'hitHead'], [/stomach/i, 'hitBody'], [/knocked/i, 'knockedOut'],
  // (before the plain jump: a running jump, a landing, a jog)
  [/vault|over.?obstacle|jump.?over|hurdle/i, 'vault'], [/^jump\.fbx$/i, 'jumpRun'],   // ("Jump": Mixamo's running jump; "Jumping" is the standing one)
  [/running.?jump|run.?jump|jump.?run|long.?jump/i, 'jumpRun'], [/land(ing)?\b|hard.?land|fall.?to.?land/i, 'land'], [/^jog/i, 'jog'],
  // a run on its own ("Running", "Fast Run", "Sprint"): the wanderer's run (the villagers keep the everyday one)
  [/^(running|fast run|sprint|sprinting|run)\.fbx$/i, 'sprint'],
  [/^falling/i, 'fall'], [/^jump(ing)?\b/i, 'jump'],
  [/getting.?up|stand.?up/i, 'getUp'], [/dodg/i, 'dodge'], [/terrif|scared/i, 'terrified'],
  [/climb|braced|hang.?to/i, 'climb'],
  // emotes (shown in the X panel when present)
  [/wav/i, 'emWave'], [/bow/i, 'emBow'], [/pray|namaste/i, 'emNamaste'], [/clap/i, 'emClap'], [/cheer|victory/i, 'emCheer'],
  [/laugh/i, 'emLaugh'], [/kiss/i, 'emKiss'], [/salut/i, 'emSalute'], [/danc/i, 'emDance'], [/propos|kneel/i, 'emPropose'], [/sitting|sit/i, 'emSit']];
const clipName = f => (NAMES.find(([re]) => re.test(f)) || [null, f.replace(/\.fbx$/i, '').replace(/\W+(.)/g, (_, c) => c.toUpperCase()).replace(/^./, c => c.toLowerCase())])[1];

// Mixamo bone -> Rocketbox bone
const MAP = { Hips: 'Pelvis', Spine: 'Spine', Spine1: 'Spine1', Spine2: 'Spine2', Neck: 'Neck', Head: 'Head' };
for (const [s, t] of [['Left', 'L'], ['Right', 'R']]) {
  Object.assign(MAP, { [s + 'Shoulder']: t + ' Clavicle', [s + 'Arm']: t + ' UpperArm', [s + 'ForeArm']: t + ' Forearm', [s + 'Hand']: t + ' Hand',
    [s + 'UpLeg']: t + ' Thigh', [s + 'Leg']: t + ' Calf', [s + 'Foot']: t + ' Foot', [s + 'ToeBase']: t + ' Toe0' });
  ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'].forEach((f, i) => { for (let k = 1; k <= 3; k++) MAP[s + 'Hand' + f + k] = `${t} Finger${i}${k === 1 ? '' : k - 1}`; });
}
// which child gives a bone its direction (for lining up the rest poses)
const AIM = { Hips: null, Spine: 'Spine1', Spine1: 'Spine2', Spine2: 'Neck', Neck: 'Head', Head: null };
for (const s of ['Left', 'Right']) {
  Object.assign(AIM, { [s + 'Shoulder']: s + 'Arm', [s + 'Arm']: s + 'ForeArm', [s + 'ForeArm']: s + 'Hand', [s + 'Hand']: s + 'HandMiddle1',
    [s + 'UpLeg']: s + 'Leg', [s + 'Leg']: s + 'Foot', [s + 'Foot']: s + 'ToeBase', [s + 'ToeBase']: null });
  for (const f of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']) { AIM[s + 'Hand' + f + '1'] = s + 'Hand' + f + '2'; AIM[s + 'Hand' + f + '2'] = s + 'Hand' + f + '3'; AIM[s + 'Hand' + f + '3'] = null; }
}

await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions([EXTMeshoptCompression]).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const V = a => new THREE.Vector3(...a), Q = a => new THREE.Quaternion(...a);

// a skeleton: name -> { name, parent, t, r, s } in rest, and the world of each in a given pose
function skeleton(doc, strip) {
  const bones = new Map();
  const walk = (n, parent) => { const name = strip(n.getName()); bones.set(name, { name, parent, t: V(n.getTranslation()), r: Q(n.getRotation()), s: V(n.getScale()) }); n.listChildren().forEach(c => walk(c, name)); };
  for (const s of doc.getRoot().listScenes()) s.listChildren().forEach(c => walk(c, null));
  return bones;
}
function worldOf(bones, local) {   // local: name -> quaternion (else rest); returns name -> { p, q }
  const w = new Map();
  const get = name => {
    if (w.has(name)) return w.get(name);
    const b = bones.get(name), r = local?.get(name) || b.r, t = local?.get(name + '#t') || b.t;
    let p, q;
    if (b.parent) { const P = get(b.parent); q = P.q.clone().multiply(r); p = t.clone().multiply(P.sc).applyQuaternion(P.q).add(P.p); w.set(name, { p, q, sc: P.sc.clone().multiply(b.s) }); }
    else { q = r.clone(); p = t.clone(); w.set(name, { p, q, sc: b.s.clone() }); }
    return w.get(name);
  };
  for (const n of bones.keys()) get(n);
  return w;
}
// sample a channel at time t
function sample(ch, t) {
  const inp = ch.inp, out = ch.out, n = ch.n;
  if (t <= inp[0]) return out.slice(0, n); if (t >= inp[inp.length - 1]) return out.slice((inp.length - 1) * n, inp.length * n);
  let i = 0; while (inp[i + 1] < t) i++;
  const f = (t - inp[i]) / (inp[i + 1] - inp[i]), a = out.slice(i * n, i * n + n), b = out.slice((i + 1) * n, (i + 1) * n + n);
  if (n === 4) { const q = Q(a).slerp(Q(b), f); return [q.x, q.y, q.z, q.w]; }
  return a.map((v, k) => v + (b[k] - v) * f);
}

// our two bodies, with their rest poses lined up with Mixamo's T pose
const files = existsSync(IN) ? readdirSync(IN).filter(f => /\.fbx$/i.test(f)) : [];
if (!files.length) { console.log('no Mixamo files in downloads/mixamo'); process.exit(0); }
mkdirSync(TMP, { recursive: true });
const srcOf = f => { const g = join(TMP, f.replace(/\.fbx$/i, '').replace(/\W+/g, '_')); if (!existsSync(g + '.glb')) execFileSync(FBX, ['--binary', '--input', join(IN, f), '--output', g], { stdio: 'ignore' }); return g + '.glb'; };
const S0 = skeleton(await io.read(srcOf(files[0])), n => n.replace(/^mixamorig:/, ''));
const Sw = worldOf(S0);   // (the T pose: Mixamo files stand in it at rest)

const out = new (await import('@gltf-transform/core')).Document(); const buf = out.createBuffer(); const scene = out.createScene();
// our rest pose for one of theirs. (Mixamo's files come from characters of different sizes, one of them half as tall: measured by
// another's height, every punch and blow stood knee-deep in the ground.)
function alignTo(T, Sw) {
  const restT = new Map();   // our rest, swung to point where Mixamo's bones point
  const order = [...T.keys()];
  for (const name of order) {
    const sName = Object.keys(MAP).find(k => MAP[k] === name); if (!sName || !AIM[sName]) continue;
    const tChild = MAP[AIM[sName]]; if (!T.has(tChild)) continue;
    const w = worldOf(T, restT), dT = w.get(tChild).p.clone().sub(w.get(name).p).normalize(), dS = Sw.get(AIM[sName]).p.clone().sub(Sw.get(sName).p).normalize();
    const swing = new THREE.Quaternion().setFromUnitVectors(dT, dS), P = T.get(name).parent ? w.get(T.get(name).parent).q : new THREE.Quaternion();
    const q = swing.multiply(w.get(name).q);   // the new world turn; back to a turn from the parent
    restT.set(name, P.clone().invert().multiply(q));
  }
  return worldOf(T, restT);
}
const bodies = {};
for (const [g, file] of Object.entries(BODIES)) {
  const T = skeleton(await io.read(join(ROOT, file)), n => n.replace(/^Bip01 ?/, '') || 'Bip01');
  const Tw = alignTo(T, Sw);
  // a node tree for the clips to name (only the bones that move)
  // (one tree, the first body's, for both: the clips only name the bones, and two trees would rename the second)
  const nodes = bodies.m?.nodes || new Map();
  if (!bodies.m) {
    for (const name of ['Bip01', ...Object.values(MAP)]) if (T.has(name)) nodes.set(name, out.createNode(name === 'Bip01' ? 'Bip01' : 'Bip01 ' + name));
    for (const [name, n] of nodes) { const b = T.get(name); n.setTranslation(b.t.toArray()).setRotation(b.r.toArray()); const p = nodes.get(b.parent); if (p) p.addChild(n); else scene.addChild(n); }
  }
  bodies[g] = { T, Tw, nodes, hip: T.get('Bip01').t.y };
}

const ROOTED = /^(vault|climb|jumpRun)$/, root = {};
for (const f of files) {
  const name = clipName(f), own = OWN[name], doc = await io.read(srcOf(f)), anim = doc.getRoot().listAnimations()[0];
  if (!anim) { console.log('  (no motion in', f + ')'); continue; }
  const S = skeleton(doc, n => n.replace(/^mixamorig:/, ''));
  const chans = new Map();
  for (const ch of anim.listChannels()) {
    const s = ch.getSampler(); chans.set(ch.getTargetNode().getName().replace(/^mixamorig:/, '') + '#' + ch.getTargetPath(),
      { inp: s.getInput().getArray(), out: s.getOutput().getArray(), n: ch.getTargetPath() === 'rotation' ? 4 : 3 });
  }
  const end = own ? own.len : Math.max(...anim.listSamplers().map(s => s.getInput().getMax([])[0])), N = Math.max(2, Math.round(end * 30) + 1);
  const rest = worldOf(S), srcHip0 = rest.get('Hips').p.y;
  for (const [g, B0] of Object.entries(bodies)) {
    const B = { ...B0, Tw: alignTo(B0.T, rest) }, times = new Float32Array(N), rot = new Map(), hipT = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const t = i / 30; times[i] = t;
      const local = own ? ownPose(name, t, S, rest) : new Map();   // (posed by us: own-moves.mjs)
      if (!own) for (const bn of S.keys()) {
        const r = chans.get(bn + '#rotation'); if (r) local.set(bn, Q(sample(r, t)));
        const p = chans.get(bn + '#translation'); if (p && bn === 'Hips') local.set(bn + '#t', V(sample(p, t)));
      }
      const sw = worldOf(S, local), tw = new Map();
      // each bone: the turn its twin made since the T pose, on our lined-up rest
      for (const tName of ['Bip01', ...Object.values(MAP)]) {
        if (!B.T.has(tName)) continue;
        const sName = Object.keys(MAP).find(k => MAP[k] === tName), tb = B.T.get(tName);
        const parentQ = tb.parent && tw.has(tb.parent) ? tw.get(tb.parent) : (tb.parent ? B.Tw.get(tb.parent).q : new THREE.Quaternion());
        let wq;
        if (sName && sw.has(sName)) wq = sw.get(sName).q.clone().multiply(rest.get(sName).q.clone().invert()).multiply(B.Tw.get(tName).q);
        else wq = parentQ.clone().multiply(tName === 'Bip01' ? tb.r : (B.Tw.get(tName).q.clone().premultiply(B.Tw.get(tb.parent)?.q.clone().invert() || new THREE.Quaternion())));
        tw.set(tName, wq);
        if (!rot.has(tName)) rot.set(tName, new Float32Array(N * 4));
        const lq = parentQ.clone().invert().multiply(wq); lq.normalize();
        rot.get(tName).set([lq.x, lq.y, lq.z, lq.w], i * 4);
      }
      // the hips: their height, scaled to ours (in Bip01's parent: y is up)
      // a jump or a climb (downloaded in place: no rise in the hips): the lowest foot kept on the ground, so a crouch
      // crouches; the game lifts the body itself. A vault or a fall: the hips at standing height, the game moves them.
      const toe = Math.min(...['LeftToeBase', 'RightToeBase', 'LeftFoot', 'RightFoot'].filter(n => sw.has(n)).map(n => sw.get(n).p.y));
      const hy = /^(jump|jumpRun|land|climb|vault)$/.test(name) ? (sw.get('Hips').p.y - toe) / srcHip0 * B.hip : /^(vault|fall)$/.test(name) ? B.hip : sw.get('Hips').p.y / srcHip0 * B.hip;
      hipT.set([0, hy, 0], i * 3);
      // a move that travels (a vault, a climb, a running jump): where the body goes, for the game to follow: the hips'
      // way forward and the lowest foot's height, in our body's metres (the clip itself stays in place)
      if (ROOTED.test(name)) { const k = B.hip / srcHip0, r = (root[g] ||= {})[name] ||= { fps: 30, z: [], y: [] };
        if (i === 0) { r.z0 = sw.get('Hips').p.z; r.f0 = toe; }
        r.z.push(+((sw.get('Hips').p.z - r.z0) * k).toFixed(3)); r.y.push(+(Math.max(0, toe - r.f0) * k).toFixed(3)); }
    }
    // keep the quaternions on one side (no flips between frames)
    for (const a of rot.values()) for (let i = 1; i < N; i++) { let d = 0; for (let k = 0; k < 4; k++) d += a[i * 4 + k] * a[(i - 1) * 4 + k]; if (d < 0) for (let k = 0; k < 4; k++) a[i * 4 + k] *= -1; }
    const A = out.createAnimation(g + '_' + name);
    const tin = out.createAccessor().setType('SCALAR').setArray(times).setBuffer(buf);
    const add = (node, path, arr, type) => { const s = out.createAnimationSampler().setInput(tin).setOutput(out.createAccessor().setType(type).setArray(arr).setBuffer(buf)).setInterpolation('LINEAR'); A.addSampler(s).addChannel(out.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(s)); };
    for (const [tName, arr] of rot) if (tName !== 'Bip01' && B.nodes.has(tName)) add(B.nodes.get(tName), 'rotation', arr, 'VEC4');
    add(B.nodes.get('Bip01'), 'translation', hipT, 'VEC3');
  }
  console.log('  ', name.padEnd(12), end.toFixed(2) + 's', '<-', own ? 'own-moves.mjs' : f);
}
for (const g of Object.values(root)) for (const r of Object.values(g)) { delete r.z0; delete r.f0; }
writeFileSync(OUT.replace(/\.glb$/, '-root.json'), JSON.stringify(root));
const tmp = join(TMP, 'moves_raw.glb'); await io.write(tmp, out);
execFileSync(join(ROOT, 'node_modules/.bin/gltf-transform'), ['meshopt', tmp, OUT], { stdio: 'ignore' });
console.log('wrote', OUT.replace(ROOT + '/', ''));
