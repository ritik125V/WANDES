// Sheep, goats, yaks and horses on the mountain meadows: a few small flocks and herds, wandering, grazing, shy
// of a running wanderer. A wild horse can be calmed (E, then stand quietly by it); after that it
// follows, comes to a whistle (C), and can be ridden (E to get on and off). One saddled horse
// starts with the wanderer.
// Dogs: one with each flock, one by each cabin; E pets a dog and it follows (E again: stay).
// Models: the dog is "Barry" by the PetFlow team, the University of Hong Kong (CC BY 4.0, made
// from photographs); sheep, goat and yak are mint.gg's free realistic models (CC0), still models
// rigged and animated here in code (autorig.js); horses are Quaternius (CC0), each merged into a
// single skinned mesh (one draw call) with vertex colours, and its normals softened.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, rng, sm } from '../core/math.js';
import { hAt, waterAt, mask } from './data.js';
import { treeColliders } from './flora.js';
import { houseCollide, houseFloor } from './houses.js';
import { townCollide, townSolid } from './town.js';
import { land, nearBuilt } from './landscape.js';
import { hoof, bleat, whinny, snort, whistle, bark, grunt } from '../audio/ambience.js';
import { rigQuadruped, makeQuad, poseQuad } from './autorig.js';

export const animals = { list: [], herds: [], prompt: '', ridden: null, onToast: null, ready: false };

// metres per model unit, how they move, and which clips do what
const KIND = {
  horse: { S: 0.44, r: 0.6, L: 1.0, walk: 1.6, run: 8, runAt: 4.2, idles: ['Idle', 'Idle_2', 'Idle_Headlow'], graze: 'Eating', walkClip: 'Walk', runClip: 'Gallop' },
  dog: { S: 1.25, r: 0.3, L: 0.35, walk: 1.1, trot: 2.8, run: 6.5, trotAt: 1.9, runAt: 4.6, idles: ['Fafa_v004_Idle', 'Fafa_v004_Look_At_Owner', 'look_left', 'look_right', 'Fafa_v004_Curious', 'pant'], walkClip: 'Fafa_v012_Walk', trotClip: 'Fafa_v012_Trot', runClip: 'Fafa_v012_Gallop', sit: 'Fafa_v009_Sit', lie: 'Fafa_v009_Sleep', wag: 'tail_wag' },
  // rigged in code: real length (m); below walkAt they walk, then trot, and above runAt they run
  sheep: { proc: true, len: 1.35, r: 0.4, L: 0.6, walk: 0.9, run: 3.4, walkAt: 1.4, runAt: 2.6, idles: ['idle'], gap: 0.95, herdR: 9 },
  goat: { proc: true, len: 1.25, r: 0.35, L: 0.55, walk: 1.0, run: 4.2, walkAt: 1.6, runAt: 3.0, idles: ['idle'], gap: 0.9, herdR: 10 },
  yak: { proc: true, len: 2.4, r: 0.8, L: 1.1, walk: 1.0, run: 4.5, walkAt: 1.9, runAt: 3.4, idles: ['idle'], gap: 2.1, herdR: 14 },
};
// horse coats (linear colours for the model's parts)
const COATS = {
  bay: {},
  chestnut: { Main: [0.3, 0.11, 0.035], Main_Dark: [0.2, 0.07, 0.025], Main_Light: [0.42, 0.18, 0.06], Hair: [0.26, 0.09, 0.03] },
  black: { Main: [0.022, 0.018, 0.015], Main_Dark: [0.012, 0.01, 0.009], Main_Light: [0.045, 0.035, 0.028], Hair: [0.01, 0.01, 0.01], Muzzle: [0.03, 0.025, 0.02] },
  palomino: { Main: [0.52, 0.33, 0.12], Main_Dark: [0.4, 0.24, 0.08], Main_Light: [0.68, 0.5, 0.25], Hair: [0.78, 0.72, 0.55], Muzzle: [0.12, 0.09, 0.07] },
};
const GRAZER = k => k === 'sheep' || k === 'goat' || k === 'yak';

const src = {};   // per kind: { gltf, geos: {variant: geometry}, mat, seatOff, torsoName }
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// one geometry for the whole animal: every part's colour baked into the vertices, normals
// smoothed below a crease angle so the facets soften
function mergeModel(root, recolor) {
  const parts = []; root.updateMatrixWorld(true); root.traverse(o => { if (o.isSkinnedMesh) parts.push(o); });
  const geos = parts.map(m => {
    let g = m.geometry.clone();
    const c = recolor[m.material.name] ? new THREE.Color(...recolor[m.material.name]) : m.material.color.clone();
    if (/white/i.test(m.material.name) && !recolor[m.material.name] && root.userData.dim) c.multiplyScalar(root.userData.dim);
    const n = g.attributes.position.count, col = new Float32Array(n * 3), ex = g.attributes.color;
    for (let i = 0; i < n; i++) { const k = ex ? [ex.getX(i), ex.getY(i), ex.getZ(i)] : [1, 1, 1]; col[i * 3] = c.r * k[0]; col[i * 3 + 1] = c.g * k[1]; col[i * 3 + 2] = c.b * k[2]; }
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'skinIndex', 'skinWeight'].includes(k)) g.deleteAttribute(k);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g = toCreasedNormals(g, 1.0);
    return g;
  });
  return mergeGeometries(geos);
}

export async function buildAnimals(scene, places) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), base = import.meta.env.BASE_URL + 'assets/animals/';
  const [horse, horseW, dog, sheepW, sheepB, goat, yak] = await Promise.all(['Horse.glb', 'Horse_White.glb', 'Dog.glb', 'Sheep_Woolly.glb', 'Sheep_White.glb', 'Goat.glb', 'Yak.glb'].map(f => loader.loadAsync(base + f)));
  // the still models get a skeleton and their weights here; wool and the yak's coat get a soft sheen
  const fur = (m, sheen) => { const p = new THREE.MeshPhysicalMaterial({ map: m.map, normalMap: m.normalMap, roughnessMap: m.roughnessMap, metalnessMap: m.metalnessMap, aoMap: m.aoMap, roughness: 1, metalness: 0, sheen: 0.6, sheenRoughness: 0.9, sheenColor: new THREE.Color(sheen), envMapIntensity: 0.6 }); return p; };
  const rig = (g, kind, sheen) => { const r = rigQuadruped(g.scene, KIND[kind].len); r.mat = sheen ? fur(r.material, sheen) : r.material; r.mat.envMapIntensity = 0.7; return r; };
  src.sheep = { rigs: { woolly: rig(sheepW, 'sheep', '#d8d0c0'), white: rig(sheepB, 'sheep', '#d8d0c0') } };
  for (const r of Object.values(src.sheep.rigs)) r.mat.color.setRGB(0.8, 0.77, 0.7);   // real fleece is never paper white
  src.goat = { rigs: { white: rig(goat, 'goat', null) } }; src.goat.rigs.white.mat.color.setRGB(0.78, 0.76, 0.72);
  src.yak = { rigs: { brown: rig(yak, 'yak', '#8a6a52') } };
  dog.scene.traverse(o => { if (o.isMesh) o.material.envMapIntensity = 0.7; });
  src.dog = { gltf: dog };
  const mat = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, envMapIntensity: 0.7 });
  const hm = mat();
  horseW.scene.userData.dim = 0.8;
  src.horse = { gltf: horse, mat: hm, geos: {} };
  for (const [k, c] of Object.entries(COATS)) src.horse.geos[k] = mergeModel(horse.scene, c);
  src.horse.geos.grey = mergeModel(horseW.scene, {});
  // the saddle sits on the back just behind the withers: find how high the back is over the torso bone
  // (a third of the way back from the shoulders to the hips, on top of the back), riding on the
  // nearest torso bone so it rises and falls with the gait
  const hs = horse.scene, wp = n => hs.getObjectByName(n)?.getWorldPosition(new THREE.Vector3());
  const fs = wp('FrontShoulderL'), bs = wp('BackShoulderL'), seatZ = fs.z - 0.33 * (fs.z - bs.z), bone0 = () => [fs.y.toFixed(2), bs.y.toFixed(2)];
  // (the compressed file keeps vertices in a quantised space and folds the scale into the
  // skeleton's bind matrices, so measure each vertex through its bones)
  let top = -1e9; const v = new THREE.Vector3();
  hs.traverse(m => {
    if (!m.isSkinnedMesh) return;
    const pa = m.geometry.attributes.position;
    for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i); m.applyBoneTransform(i, v); v.applyMatrix4(m.matrixWorld); if (Math.abs(v.z - seatZ) < 0.3 && Math.abs(v.x) < 0.3) top = Math.max(top, v.y); }
  });
  animals.seatInfo = [bone0(), +seatZ.toFixed(2), +top.toFixed(2)];
  let bone = 'Torso', bd = 1e9; for (const n of ['Body', 'Back', 'Torso', 'Torso2', 'Torso3']) { const q = wp(n); if (q && Math.abs(q.z - seatZ) < bd) { bd = Math.abs(q.z - seatZ); bone = n; } }
  src.horse.seatBone = bone; src.horse.boneRest = wp(bone); src.horse.seatRest = new THREE.Vector3(0, top, seatZ);
  src.scene = scene;

  // flocks and bands on open grassy ground, well apart; one flock not far from the start
  const R = rng(location.search.includes('test') ? 11 : (Math.random() * 1e6) | 0);
  const centres = [];
  const pick = (kind, r0, r1, ox = 0, oz = 0) => {
    for (let i = 0; i < 600; i++) {
      const a = R() * Math.PI * 2, r = r0 + R() * (r1 - r0), x = ox + Math.cos(a) * r, z = oz + Math.sin(a) * r;
      if (!meadow(x, z, kind) || mask(x, z, 5) > 90) continue;
      if (centres.some(c => Math.hypot(c[0] - x, c[1] - z) < 140)) continue;
      centres.push([x, z]); return [x, z];
    }
    return null;
  };
  const p0 = places[0];
  // sheep in the valley meadows, goats on the steeper slopes, yaks on the high pastures, a few horses
  const plan = [['sheep', pick('sheep', 70, 150, p0.x, p0.z)]];
  for (let i = 0; i < 2; i++) plan.push(['sheep', pick('sheep', 150, 700)]);
  for (let i = 0; i < 2; i++) plan.push(['goat', pick('goat', 150, 750)]);
  for (let i = 0; i < 2; i++) plan.push(['yak', pick('yak', 150, 800)]);
  for (let i = 0; i < 3; i++) plan.push(['horse', pick('horse', 150, 700)]);
  for (const [kind, c] of plan) {
    if (!c) continue;
    const herd = { kind, x: c[0], z: c[1], r: KIND[kind].herdR || 14, moveT: 30 + R() * 60, members: [], callT: 3 + R() * 10 };
    const n = kind === 'sheep' ? 5 + (R() * 4 | 0) : kind === 'goat' ? 4 + (R() * 3 | 0) : kind === 'yak' ? 3 + (R() * 2 | 0) : 2 + (R() * 2 | 0);
    const breed = R() < 0.5 ? 'woolly' : 'white';   // a flock is mostly one breed
    for (let i = 0; i < n; i++) {
      const x = herd.x + (R() - 0.5) * herd.r, z = herd.z + (R() - 0.5) * herd.r;
      const variant = kind === 'sheep' ? (R() < 0.8 ? breed : breed === 'woolly' ? 'white' : 'woolly') : kind === 'goat' ? 'white' : kind === 'yak' ? 'brown' : ['bay', 'chestnut', 'black', 'palomino', 'grey'][R() * 5 | 0];
      const a = spawn(kind, variant, x, z, R() * 6.28); a.herd = herd; herd.members.push(a);
    }
    animals.herds.push(herd);
    if (kind === 'sheep' || kind === 'goat') { const d = spawn('dog', null, herd.x + herd.r, herd.z, R() * 6.28); d.herd = herd; d.home = { x: herd.x, z: herd.z, r: herd.r + 6 }; }
  }
  // a dog by each cabin, in the yard before the door
  for (const hs of land.houses) if (hs.kind === 'cabin') {
    const x = hs.x + Math.sin(hs.yaw) * 7, z = hs.z + Math.cos(hs.yaw) * 7;
    const d = spawn('dog', null, x, z, hs.yaw); d.home = { x, z, r: 6 }; d.state = 'lie'; d.timer = 20 + R() * 30; d.village = true;
  }
  animals.ready = true;
}

// open ground an animal can stand on: dry, not too steep, not snow, not in a house's yard
// (goats take steeper and higher ground; yaks keep to the high pastures)
function meadow(x, z, kind) {
  const h = hAt(x, z), goat = kind === 'goat', yak = kind === 'yak';
  if (h < (yak ? 90 : 3) || h > (goat || yak ? 215 : 175) || Math.hypot(x, z) > 860) return false;
  if (waterAt(x, z) > h + 0.05 || mask(x, z, 7) > (goat ? 65 : 40) || mask(x, z, 3) > (goat || yak ? 90 : 40)) return false;
  return !nearBuilt(x, z) && !land.houses.some(hs => Math.hypot(hs.x - x, hs.z - z) < 14);
}

let nextId = 0;
function spawn(kind, variant, x, z, yaw) {
  const K = KIND[kind], S = src[kind];
  if (K.proc) {   // a still model with a skeleton made in code
    const rg = S.rigs[variant], q = makeQuad(rg, rg.mat), sc = 0.93 + Math.random() * 0.14;
    q.group.scale.setScalar(sc);
    const a = {
      id: nextId++, kind, K, root: q.group, mesh: q.mesh, quad: q, rig: rg, sc, prevYaw: yaw, turn: 0,
      pos: new THREE.Vector3(x, hAt(x, z), z), yaw, pitch: 0, speed: 0, state: 'graze', timer: Math.random() * 6, tgt: null,
      idle: 'idle', flee: 0, blocked: 0, acc: 0, tamed: false, calming: false, calm: 0, stepT: 0, callT: 5 + Math.random() * 20,
      torso: null, seat: new THREE.Vector3(), saddle: null, herd: null, called: 0,
    };
    src.scene.add(q.group); animals.list.push(a);
    return a;
  }
  const root = skClone(S.gltf.scene);
  const old = []; root.traverse(o => { if (o.isSkinnedMesh) old.push(o); });
  let mesh = old[0];
  if (S.geos) {   // swap the model's parts for the one merged, coloured mesh
    mesh = new THREE.SkinnedMesh(S.geos[variant], S.mat);
    mesh.position.copy(old[0].position); mesh.quaternion.copy(old[0].quaternion); mesh.scale.copy(old[0].scale);
    old[0].parent.add(mesh); mesh.bind(old[0].skeleton, old[0].bindMatrix);
    for (const o of old) o.parent.remove(o);
  }
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = 'animals';
  const sc = K.S * (0.94 + Math.random() * 0.12); root.scale.setScalar(sc); root.rotation.order = 'YXZ';
  const mixer = new THREE.AnimationMixer(root), acts = {};
  for (const c of S.gltf.animations) acts[c.name] = mixer.clipAction(c);
  const a = {
    id: nextId++, kind, K, root, mesh, mixer, acts, cur: null, curAct: null, sc,
    pos: new THREE.Vector3(x, hAt(x, z), z), yaw, pitch: 0, speed: 0, state: 'graze', timer: Math.random() * 6, tgt: null,
    idle: K.idles[0], flee: 0, blocked: 0, acc: 0, tamed: false, calming: false, calm: 0, stepT: 0, callT: 5 + Math.random() * 20,
    torso: kind === 'horse' ? root.getObjectByName(S.seatBone) : null, seat: new THREE.Vector3(), saddle: null, herd: null, called: 0,
  };
  play(a, K.idles[0]); a.curAct.time = Math.random() * 3;
  src.scene.add(root); animals.list.push(a);
  return a;
}

function play(a, name, ts = 1) {
  const act = a.acts[name] || a.acts[a.K.idles[0]];
  act.timeScale = ts;
  if (a.cur === name) return;
  act.reset().setEffectiveWeight(1).fadeIn(a.cur ? 0.35 : 0).play();
  if (a.curAct) a.curAct.fadeOut(0.35);
  a.cur = name; a.curAct = act;
}

/* ---------- moving ---------- */
const _f = new THREE.Vector3();
// one step forward along the heading; refuses deep water, cliffs and house floors
function move(a, dt) {
  if (a.speed < 0.01) return true;
  const sx = Math.sin(a.yaw), sz = Math.cos(a.yaw), nx = a.pos.x + sx * a.speed * dt, nz = a.pos.z + sz * a.speed * dt;
  const h0 = hAt(a.pos.x, a.pos.z), ahead = hAt(a.pos.x + sx * 1.2, a.pos.z + sz * 1.2), h1 = hAt(nx, nz);
  const deep = waterAt(nx, nz) - h1 > (a.kind === 'horse' ? 0.95 : 0.3), steep = ahead - h0 > 1.0;
  if (deep || steep || houseFloor(nx, nz, h1 + 1) != null || townSolid(nx, nz) || Math.hypot(nx, nz) > 880) { a.speed *= 0.4; a.blocked += dt; return false; }
  a.blocked = Math.max(0, a.blocked - dt);
  // substeps (<= 0.15 m) so a galloping horse cannot pass through a wall in one frame
  const ox = a.pos.x, oz = a.pos.z, nSub = Math.max(1, Math.ceil(a.speed * dt / 0.15));
  for (let i = 1; i <= nSub; i++) {
    a.pos.x += (nx - ox) / nSub; a.pos.z += (nz - oz) / nSub;
    treeColliders(a.pos, a.K.r); houseCollide(a.pos, a.K.r); townCollide(a.pos, a.K.r);
  }
  a.pos.y = hAt(a.pos.x, a.pos.z);
  return true;
}
function steer(a, tx, tz, want, dt) {
  const dy = wrap(Math.atan2(tx - a.pos.x, tz - a.pos.z) - a.yaw), turn = (a.kind === 'horse' ? 1.7 : 2.4) * dt;
  a.yaw += clamp(dy, -turn, turn);
  want *= Math.max(0.15, Math.cos(dy));
  a.speed = lerp(a.speed, want, 1 - Math.exp(-(want > a.speed ? 1.6 : 3) * dt));
  return move(a, dt);
}
function brake(a, dt) { a.speed = lerp(a.speed, 0, 1 - Math.exp(-3 * dt)); move(a, dt); }
// a random reachable spot within r of (x, z)
function spotNear(x, z, r, kind) {
  for (let i = 0; i < 12; i++) { const a = Math.random() * 6.28, d = Math.random() * r, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (meadow(px, pz, kind)) return [px, pz]; }
  return null;
}

/* ---------- wild ---------- */
function wild(a, dt, player) {
  const K = a.K, dp = Math.hypot(a.pos.x - player.pos.x, a.pos.z - player.pos.z), pace = player.speed;
  const scare = a.kind === 'yak' ? (dp < 2.5 || (dp < 6 && pace > 3.5)) : GRAZER(a.kind) ? (dp < 3 || (dp < 8 && pace > 3)) : (dp < 10 && pace > 3.6) || (dp < 1.6 && !a.calming);
  if (a.calming) {
    brake(a, dt); a.yaw += clamp(wrap(Math.atan2(player.pos.x - a.pos.x, player.pos.z - a.pos.z) - a.yaw), -dt * 0.6, dt * 0.6);
    a.idle = 'Idle_Headlow';
    if (pace > 3.6) { a.calming = false; a.calm = 0; a.flee = 4; snort(0.15, 0); return; }
    if (dp > 4.5) { a.calming = false; a.calm = 0; return; }
    a.calm += dt / 4;
    if (a.calm >= 1) tame(a);
    return;
  }
  if (scare && a.flee <= 0) { a.flee = 3 + Math.random() * 3; if (GRAZER(a.kind) && Math.random() < 0.5) voice(a, 0.06, 0); if (a.kind === 'horse') snort(0.1, 0); }
  if (a.flee > 0) {
    a.flee -= dt;
    let ax = a.pos.x - player.pos.x, az = a.pos.z - player.pos.z; const l = Math.hypot(ax, az) || 1;
    if (a.blocked > 0.5) { const t = ax; ax = -az; az = t; }
    steer(a, a.pos.x + ax / l * 20, a.pos.z + az / l * 20, K.run * (GRAZER(a.kind) ? 0.95 : 1.05), dt);
    if (a.flee <= 0 && a.herd) { a.herd.x = a.pos.x; a.herd.z = a.pos.z; }   // the flock settles where it ran to
    return;
  }
  const H = a.herd;
  a.timer -= dt;
  if (a.state === 'walk') {
    if (!a.tgt || Math.hypot(a.tgt[0] - a.pos.x, a.tgt[1] - a.pos.z) < 0.8 || a.timer < 0 || a.blocked > 1) { a.state = Math.random() < 0.65 ? 'graze' : 'idle'; a.timer = 5 + Math.random() * 12; a.idle = K.idles[Math.random() * K.idles.length | 0]; }
    else steer(a, a.tgt[0], a.tgt[1], K.walk * (GRAZER(a.kind) ? 0.9 : 0.85), dt);
  } else {
    if (GRAZER(a.kind) && a.state === 'graze') { a.speed = lerp(a.speed, a.kind === 'yak' ? 0.18 : 0.22, 1 - Math.exp(-2 * dt)); a.yaw += Math.sin(a.timer * 0.7 + a.id) * dt * 0.4; move(a, dt); }
    else brake(a, dt);
    if (a.timer <= 0) {
      const far = Math.hypot(H.x - a.pos.x, H.z - a.pos.z) > H.r;
      if (far || Math.random() < 0.4) { a.tgt = spotNear(H.x, H.z, H.r * 0.8, a.kind); if (a.tgt) { a.state = 'walk'; a.timer = 25; } }
      else { a.state = Math.random() < 0.6 ? 'graze' : 'idle'; a.timer = 5 + Math.random() * 12; a.idle = K.idles[Math.random() * K.idles.length | 0]; }
    }
  }
}

/* ---------- dogs ---------- */
const DOG_REST = ['sit', 'lie', 'idle', 'idle', 'wag'];
function dogAI(a, dt, player, idx, camera) {
  const K = a.K, dp = Math.hypot(a.pos.x - player.pos.x, a.pos.z - player.pos.z);
  a.timer -= dt;
  const rest = () => { if (a.state === 'walk' || a.state === 'greet' || a.timer <= 0) { a.state = DOG_REST[Math.random() * DOG_REST.length | 0]; a.timer = a.state === 'lie' ? 15 + Math.random() * 25 : 5 + Math.random() * 9; a.idle = K.idles[Math.random() * K.idles.length | 0]; } };
  if (a.tamed) {   // walk at heel, trot to catch up, run when left far behind
    const back = -2.2 - idx * 1.4, side = idx % 2 ? -1.6 : 1.6, s = Math.sin(player.yaw), c = Math.cos(player.yaw);
    const tx = player.pos.x + s * back + c * side, tz = player.pos.z + c * back - s * side, dd = Math.hypot(tx - a.pos.x, tz - a.pos.z);
    if (dd > 150) { const p = groundNear(player, 40, Math.PI); if (p) a.pos.set(p[0], hAt(p[0], p[1]), p[1]); return; }
    if (dd > 1.6) { a.state = 'walk'; steer(a, tx, tz, dd > 14 || player.speed > 4 ? Math.max(K.run, player.speed * 1.05) : dd > 5 ? K.trot : K.walk * 1.2, dt); }
    else { brake(a, dt); rest(); }
    return;
  }
  if (a.herd) { a.home.x = a.herd.x; a.home.z = a.herd.z; }
  // someone coming: go and see, bark (village dogs more), then wag
  if (dp < 14 && !(player.mount && player.speed > 5)) {
    if (!a.met) { a.met = true; bark(0.1 * sm(30, 3, dp), panOf(a.pos, camera), a.village ? 3 : 1); }
    if (dp > 2.6) { a.state = 'greet'; steer(a, player.pos.x, player.pos.z, dp > 6 ? K.trot : K.walk, dt); }
    else { brake(a, dt); a.yaw += clamp(wrap(Math.atan2(player.pos.x - a.pos.x, player.pos.z - a.pos.z) - a.yaw), -dt * 2, dt * 2); if (a.state !== 'wag' && a.state !== 'sit') { a.state = 'wag'; a.timer = 4; } else if (a.timer <= 0) { a.state = 'sit'; a.timer = 20; } }
    return;
  }
  if (dp > 30) a.met = false;
  // otherwise keep near home: round the flock, or about the yard
  const dh = Math.hypot(a.home.x - a.pos.x, a.home.z - a.pos.z);
  if (a.state === 'walk') {
    if (!a.tgt || Math.hypot(a.tgt[0] - a.pos.x, a.tgt[1] - a.pos.z) < 0.8 || a.blocked > 1) { a.state = 'idle'; a.timer = 0; rest(); }
    else steer(a, a.tgt[0], a.tgt[1], dh > a.home.r * 2 ? K.trot : K.walk, dt);
  } else {
    brake(a, dt);
    if (a.timer <= 0 || dh > a.home.r * 1.5) {
      if (dh > a.home.r || Math.random() < 0.45) { const ang = Math.random() * 6.28, r = a.home.r * (a.herd ? 0.9 + Math.random() * 0.3 : Math.random()); a.tgt = [a.home.x + Math.cos(ang) * r, a.home.z + Math.sin(ang) * r]; a.state = 'walk'; }
      else rest();
    }
  }
}

/* ---------- tamed ---------- */
function tame(a) {
  a.tamed = true; a.calming = false; a.flee = 0;
  if (a.herd) { a.herd.members = a.herd.members.filter(m => m !== a); a.herd = null; }
  addSaddle(a); whinny(0.12, 0);
  animals.onToast?.('The horse trusts you now. E to ride it, C to call it.');
}
function follow(a, dt, player, idx) {
  if (a.called > 0) a.called -= dt;
  const back = -3.2 - idx * 2.2, side = idx % 2 ? 2.2 : -2.2, s = Math.sin(player.yaw), c = Math.cos(player.yaw);
  const tx = player.pos.x + s * back + c * side, tz = player.pos.z + c * back - s * side;
  const dd = Math.hypot(tx - a.pos.x, tz - a.pos.z);
  if (dd > 170) { const p = groundNear(player, 60, Math.PI + (Math.random() - 0.5)); if (p) { a.pos.set(p[0], hAt(p[0], p[1]), p[1]); a.called = 8; } return; }
  if (dd > 2.2) { a.state = 'walk'; steer(a, tx, tz, dd > 20 || (a.called > 0 && dd > 6) ? 8.5 : dd > 7 ? 3.4 : 1.4, dt); }
  else {
    brake(a, dt); a.timer -= dt;
    if (a.state === 'walk' || a.timer <= 0) { a.state = Math.random() < 0.5 ? 'graze' : 'idle'; a.timer = 6 + Math.random() * 10; a.idle = a.K.idles[Math.random() * 3 | 0]; }
  }
}
function groundNear(player, dist, rel) {
  for (let i = 0; i < 16; i++) {
    const ang = player.yaw + rel + (i ? (Math.random() - 0.5) * 2 : 0), d = dist * (i ? 0.6 + Math.random() * 0.6 : 1);
    const x = player.pos.x + Math.sin(ang) * d, z = player.pos.z + Math.cos(ang) * d;
    if (waterAt(x, z) <= hAt(x, z) + 0.05 && houseFloor(x, z, hAt(x, z) + 1) == null) return [x, z];
  }
  return null;
}

// the companion: a saddled bay that starts beside the wanderer; tamed horses come along on travel
let companion = null;
export function bringHorses(player) {
  if (!animals.ready) return;
  if (player.mount) { player.mount.pos.copy(player.pos); return; }
  if (!companion) {
    const p = groundNear(player, 3.5, Math.PI / 2) || [player.pos.x + 3, player.pos.z];
    companion = spawn('horse', 'bay', p[0], p[1], player.yaw); companion.tamed = true; addSaddle(companion);
    return;
  }
  animals.list.filter(a => a.tamed).forEach((a, i) => {   // (horses and dogs)
    if (Math.hypot(a.pos.x - player.pos.x, a.pos.z - player.pos.z) < 30) return;
    const p = groundNear(player, 3.5 + i * 2, Math.PI / 2 + i * 0.8); if (p) { a.pos.set(p[0], hAt(p[0], p[1]), p[1]); a.speed = 0; }
  });
}
export function callHorses(player) {
  const mine = animals.list.filter(a => a.tamed && a.kind === 'horse' && a !== player.mount);
  whistle();
  if (!mine.length) { animals.onToast?.(player.mount ? 'Your horse is already with you' : 'No horse of yours to call. Calm a wild one first.'); return; }
  for (const a of mine) {
    if (Math.hypot(a.pos.x - player.pos.x, a.pos.z - player.pos.z) > 120) { const p = groundNear(player, 70, Math.PI); if (p) a.pos.set(p[0], hAt(p[0], p[1]), p[1]); }
    a.called = 10;
    setTimeout(() => whinny(0.08, 0), 700);
  }
}

/* ---------- the saddle: a red Indian blanket with a woven border, leather, stirrups ---------- */
let saddleProto = null;
function addSaddle(a) {
  if (!saddleProto) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#9a1c1a'; g.fillRect(0, 0, 128, 128);
    for (const [w, col] of [[14, '#d8a020'], [6, '#1e6a3a'], [3, '#e8dcc0']]) { g.strokeStyle = col; g.lineWidth = w; g.strokeRect(10 + w / 2, 10 + w / 2, 108 - w, 108 - w); }
    g.fillStyle = '#e8dcc0'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.save(); g.translate(40 + i * 16, 40 + j * 16); g.rotate(Math.PI / 4); g.fillRect(-3, -3, 6, 6); g.restore(); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const blanket = new THREE.MeshStandardMaterial({ map: tex, roughness: 1, side: THREE.DoubleSide }), leather = new THREE.MeshStandardMaterial({ color: '#4a2a16', roughness: 0.55 }), iron = new THREE.MeshStandardMaterial({ color: '#3a3836', roughness: 0.4, metalness: 0.9 });
    const grp = new THREE.Group(), add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; grp.add(o); };
    // the blanket drapes over the back and down both sides
    add(new THREE.BoxGeometry(0.4, 0.02, 0.8), blanket, 0, 0.01, 0);
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.02, 0.36, 0.8), blanket, s * 0.27, -0.14, 0, 0, 0, s * -0.35);
    add(new THREE.BoxGeometry(0.34, 0.08, 0.5), leather, 0, 0.06, 0);
    add(new THREE.CylinderGeometry(0.05, 0.07, 0.14, 10), leather, 0, 0.14, 0.24);
    add(new THREE.BoxGeometry(0.3, 0.14, 0.05), leather, 0, 0.14, -0.24, -0.3);
    for (const s of [-1, 1]) { add(new THREE.BoxGeometry(0.025, 0.55, 0.04), leather, s * 0.24, -0.2, 0.04, 0, 0, s * -0.2); add(new THREE.TorusGeometry(0.06, 0.012, 6, 14), iron, s * 0.3, -0.5, 0.04, 0, Math.PI / 2, 0); }
    add(new THREE.BoxGeometry(0.62, 0.04, 0.06), leather, 0, -0.42, -0.02);   // girth under the belly
    grp.traverse(o => { if (o.isMesh) o.name = 'animals'; });
    saddleProto = grp;
  }
  a.saddle = saddleProto.clone(); src.scene.add(a.saddle);
}

/* ---------- drawing and sound ---------- */
function voice(a, vol, pan) { if (a.kind === 'yak') grunt(vol * 1.4, pan); else bleat(vol, pan, a.kind === 'goat' ? 1.35 : 1); }
function animate(a, dt, upd) {
  const K = a.K;
  if (a.quad) {
    a.turn += (wrap(a.yaw - a.prevYaw) / Math.max(dt, 1e-3) - a.turn) * Math.min(1, dt * 5); a.prevYaw = a.yaw;
    const sx = Math.sin(a.yaw), sz = Math.cos(a.yaw), hf = hAt(a.pos.x + sx * K.L, a.pos.z + sz * K.L), hb = hAt(a.pos.x - sx * K.L, a.pos.z - sz * K.L);
    a.pitch = lerp(a.pitch, -Math.atan2(hf - hb, 2 * K.L), 1 - Math.exp(-6 * dt));
    a.root.position.copy(a.pos); a.root.rotation.set(a.pitch, a.yaw, 0);
    const graze = a.state === 'graze' && a.speed < 0.45 && a.flee <= 0 ? 1 : 0;
    a.acc += dt;
    poseQuad(a.rig, a.quad, dt, a.speed / a.sc, K.walkAt, K.runAt, graze, a.turn, performance.now() / 1000, upd);
    return;
  }
  if (a.kind === 'dog') {
    if (a.speed > (a.cur === K.runClip ? K.runAt * 0.85 : K.runAt)) play(a, K.runClip, clamp(a.speed / K.run, 0.65, 1.5));
    else if (a.speed > K.trotAt) play(a, K.trotClip, clamp(a.speed / K.trot, 0.6, 1.6));
    else if (a.speed > 0.12) play(a, K.walkClip, clamp(a.speed / K.walk, 0.5, 1.8));
    else play(a, a.state === 'sit' ? K.sit : a.state === 'lie' ? K.lie : a.state === 'wag' ? K.wag : a.idle, 1);
  }
  // gait from speed (with a little hysteresis between walk and run)
  else if (a.speed > (a.cur === K.runClip ? K.runAt * 0.85 : K.runAt)) play(a, K.runClip, clamp(a.speed / K.run, 0.65, 1.4));
  else if (a.speed > 0.12) play(a, a.kind === 'sheep' && a.state === 'graze' && a.speed < 0.4 ? K.graze : K.walkClip, clamp(a.speed / (a.kind === 'sheep' && a.speed < 0.4 ? 0.3 : K.walk), 0.5, 2.3));
  else play(a, a.state === 'graze' && a.kind === 'horse' && !a.calming ? K.graze : a.idle, 1);
  // lean with the ground
  const sx = Math.sin(a.yaw), sz = Math.cos(a.yaw), hf = hAt(a.pos.x + sx * K.L, a.pos.z + sz * K.L), hb = hAt(a.pos.x - sx * K.L, a.pos.z - sz * K.L);
  a.pitch = lerp(a.pitch, -Math.atan2(hf - hb, 2 * K.L), 1 - Math.exp(-6 * dt));
  a.root.position.copy(a.pos); a.root.rotation.set(a.pitch, a.yaw, 0);
  a.acc += dt;
  if (upd) { a.mixer.update(a.acc); a.acc = 0; }
  if (a.saddle) {
    a.root.updateMatrixWorld(true);
    a.torso.getWorldPosition(a.seat); a.root.worldToLocal(a.seat).sub(src.horse.boneRest).add(src.horse.seatRest); a.root.localToWorld(a.seat);
    a.saddle.position.copy(a.seat); a.saddle.rotation.set(a.pitch, a.yaw, 0, 'YXZ');
    a.saddle.visible = a.root.visible;
  }
}
const _r = new THREE.Vector3(), _v = new THREE.Vector3();
function panOf(p, camera) { _r.setFromMatrixColumn(camera.matrixWorld, 0); _v.copy(p).sub(camera.position); _v.y = 0; const l = _v.length(); return l < 0.5 ? 0 : clamp(_v.dot(_r) / l, -1, 1); }
const HOOF = { horse: { size: 1, walk: 0.29, gap: 70, near: 40, vol: 0.08 }, yak: { size: 0.55, walk: 0.34, gap: 60, near: 22, vol: 0.05 },
  sheep: { size: 0.3, walk: 0.24, gap: 45, near: 14, vol: 0.03 }, goat: { size: 0.3, walk: 0.22, gap: 45, near: 16, vol: 0.035 } };
function hooves(a, dt, dp, camera) {
  const H = HOOF[a.kind];
  if (!H || a.speed < 0.3 || dp > H.near) return;
  a.stepT -= dt * (a.curAct?.timeScale || 1);
  if (a.stepT > 0) return;
  const hard = mask(a.pos.x, a.pos.z, 7) > 65 || a.pos.y > 140, vol = (a === animals.ridden ? 0.07 : H.vol) * sm(H.near, 3, dp), pan = a === animals.ridden ? 0 : panOf(a.pos, camera);
  const jit = 0.85 + Math.random() * 0.3;
  // run: a galloping three-beat roll; walk: one hoof at a time, slightly uneven like a real four-beat walk
  const running = a.K.proc ? a.speed > a.K.runAt : a.cur === a.K.runClip;   // code-rigged grazers have no clips: go by speed
  if (running) { for (let i = 0; i < 3; i++) setTimeout(() => hoof(vol * (1 - i * 0.15), hard, pan, H.size), i * H.gap * jit); a.stepT = (a.kind === 'horse' ? 0.5 : 0.36) * jit; }
  else { hoof(vol * 0.8, hard, pan, H.size); a.stepT = (a.K.proc ? H.walk * clamp(a.K.walk / Math.max(a.speed, 0.3), 0.6, 2) : H.walk) * jit; }
}

/* ---------- riding (called from the player's update while mounted) ---------- */
export function rideStep(dt, player, f, s, run, camYaw) {
  const a = player.mount, mag = Math.min(1, Math.hypot(f, s));
  let want = 0;
  if (mag > 0.01) {
    const dx = -Math.sin(camYaw) * f + Math.cos(camYaw) * s, dz = -Math.cos(camYaw) * f - Math.sin(camYaw) * s;
    const dy = wrap(Math.atan2(dx, dz) - a.yaw), rate = 2.3 - Math.min(1.1, a.speed * 0.1);
    a.yaw += clamp(dy, -rate * dt, rate * dt);
    want = mag * (run ? 10.5 : 3.3) * Math.max(0.25, Math.cos(dy));
    const rise = hAt(a.pos.x + Math.sin(a.yaw) * 1.5, a.pos.z + Math.cos(a.yaw) * 1.5) - a.pos.y;
    if (rise > 0.6) want *= Math.max(0.25, 1 - (rise - 0.6));
  }
  if (waterAt(a.pos.x, a.pos.z) - a.pos.y > 0.4) want *= 0.5;
  a.speed = lerp(a.speed, want, 1 - Math.exp(-(want > a.speed ? 1.5 : 2.6) * dt));
  a.state = 'walk';
  move(a, dt);
  animate(a, dt, true);
  player.pos.copy(a.pos); player.yaw = a.yaw; player.speed = a.speed; player.dir.set(Math.sin(a.yaw), Math.cos(a.yaw));
  player.vy = 0; player.ground = true; player.swimming = false;
}
function nearestHorse(player, r) {
  let best = null, bd = r;
  for (const a of animals.list) { if (a.kind !== 'horse' || a.flee > 0 || !a.root.visible) continue; const d = Math.hypot(a.pos.x - player.pos.x, a.pos.z - player.pos.z); if (d < bd) { bd = d; best = a; } }
  return best;
}
function nearestDog(player, r) {
  let best = null, bd = r;
  for (const a of animals.list) { if (a.kind !== 'dog' || !a.root.visible) continue; const d = Math.hypot(a.pos.x - player.pos.x, a.pos.z - player.pos.z); if (d < bd) { bd = d; best = a; } }
  return best;
}
// E: get off, get on, or begin calming a wild horse; false when there is no horse at hand
export function animalInteract(player) {
  if (player.mount) {
    const a = player.mount, lx = Math.cos(a.yaw), lz = -Math.sin(a.yaw);
    let x = a.pos.x + lx * 1.2, z = a.pos.z + lz * 1.2;
    if (waterAt(x, z) > hAt(x, z) + 0.3) { x = a.pos.x - lx * 1.2; z = a.pos.z - lz * 1.2; }
    player.pos.set(x, hAt(x, z), z); player.speed = 0; player.mount = null; animals.ridden = null; a.speed = 0; a.state = 'idle'; a.timer = 5;
    return true;
  }
  const a = nearestHorse(player, 3);
  if (!a) {
    const d = nearestDog(player, 2.6); if (!d) return false;
    if (d.tamed) { d.tamed = false; d.home = { x: d.pos.x, z: d.pos.z, r: 4 }; d.herd = null; d.state = 'sit'; d.timer = 30; animals.onToast?.('The dog will wait here'); }
    else { d.tamed = true; d.state = 'wag'; d.timer = 3; bark(0.06, 0); animals.onToast?.('The dog is coming with you. E on it again to make it stay.'); }
    return true;
  }
  if (a.tamed) { player.mount = a; animals.ridden = a; a.speed = 0; snort(0.08, 0); return true; }
  if (!a.calming) { a.calming = true; a.calm = 0; snort(0.07, 0); }
  return true;
}

const _fr = new THREE.Frustum(), _m = new THREE.Matrix4(), _sph = new THREE.Sphere();
let frameN = 0;
export function updateAnimals(dt, t, player, camera) {
  if (!animals.ready) return;
  frameN++;
  _fr.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  let ti = 0, di = 0;
  for (const a of animals.list) {
    const dp = Math.hypot(a.pos.x - player.pos.x, a.pos.z - player.pos.z);
    if (a === player.mount) { hooves(a, dt, 0, camera); continue; }
    const far = dp > (a.quad ? 220 : 320) && !a.tamed;   // (the detailed models are drawn nearer)
    a.root.visible = !far; if (a.saddle) a.saddle.visible = !far;
    if (far) continue;
    if (a.kind === 'dog') dogAI(a, dt, player, a.tamed ? di++ : 0, camera); else if (a.tamed) follow(a, dt, player, ti++); else wild(a, dt, player);
    // keep the wanderer from walking through them
    if (!player.mount && dp < a.K.r + 0.35 && dp > 1e-3) { const k = (a.K.r + 0.35) / dp; player.pos.x = a.pos.x + (player.pos.x - a.pos.x) * k; player.pos.z = a.pos.z + (player.pos.z - a.pos.z) * k; }
    _sph.center.copy(a.pos); _sph.radius = a.kind === 'horse' || a.kind === 'yak' ? 2.5 : 1.2;
    const seen = _fr.intersectsSphere(_sph), every = !seen && dp > 25 ? 8 : dp < 60 ? 1 : dp < 150 ? 2 : 4;
    animate(a, dt, (frameN + a.id) % every === 0);
    a.mesh.castShadow = dp < (a.quad ? 30 : 50);
    hooves(a, dt, dp, camera);
    // voices
    a.callT -= dt;
    if (a.callT <= 0) {
      if (a.kind === 'dog') a.callT = 30;
      else if (GRAZER(a.kind)) { if (dp < 90) voice(a, 0.07 * sm(90, 5, dp), panOf(a.pos, camera)); a.callT = (a.kind === 'yak' ? 20 : 8) + Math.random() * 30; }
      else { if (dp < 40 && Math.random() < 0.7) snort(0.09 * sm(40, 3, dp), panOf(a.pos, camera)); else if (dp < 150) whinny(0.06 * sm(150, 10, dp), panOf(a.pos, camera)); a.callT = 15 + Math.random() * 40; }
    }
  }
  // flocks drift to new grass now and then; members keep a little apart
  for (const H of animals.herds) {
    H.moveT -= dt;
    if (H.moveT <= 0) { const p = spotNear(H.x, H.z, 40, H.kind); if (p) { H.x = p[0]; H.z = p[1]; } H.moveT = 50 + Math.random() * 70; }
    const gap = KIND[H.kind].gap || 1.6, M = H.members;
    for (let i = 0; i < M.length; i++) for (let j = i + 1; j < M.length; j++) {
      const A = M[i].pos, B = M[j].pos, dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz);
      if (d < gap && d > 1e-3) { const k = (gap - d) / d * 0.5; A.x -= dx * k; A.z -= dz * k; B.x += dx * k; B.z += dz * k; }
    }
  }
  // what E would do here
  let pr = '';
  if (player.mount) { if (player.mount.speed < 0.6) pr = 'Get off the horse'; }
  else {
    const a = nearestHorse(player, 3);
    if (a) pr = a.tamed ? 'Ride the horse' : a.calming ? `Calming the horse... ${Math.round(a.calm * 100)}%` : 'Calm the horse (then stand still beside it)';
    else { const d = nearestDog(player, 2.6); if (d) pr = d.tamed ? 'Tell the dog to stay' : 'Pet the dog'; }
  }
  animals.prompt = pr;
}
