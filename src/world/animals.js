// Sheep, goats, yaks and horses on the mountain meadows: a few small flocks and herds, wandering, grazing, shy
// of a running wanderer. A wild horse can be calmed (E, then stand quietly by it); after that it
// follows, comes to a whistle (C), and can be ridden (F, or E on foot, to get on and off). One saddled horse
// starts with the wanderer.
// Dogs: one with each flock, one by each cabin; E pets a dog and it follows (E again: stay).
// Models: the dog is "Barry" by the PetFlow team, the University of Hong Kong (CC BY 4.0, made
// from photographs); sheep, goat and yak are mint.gg's free realistic models (CC0), still models
// rigged and animated here in code (autorig.js); the horse is "Title Midnight" by Hoodbooger420 (CC BY 4.0;
// scripts/bake-horse.mjs), its coats coloured here by vertex, its saddle its own.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { LOAD } from '../core/viewdist.js';
import { takeLods, ownLods, shareLods } from '../core/lodmesh.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { clamp, lerp, rng, sm } from '../core/math.js';
import { hAt, waterAt, mask } from './data.js';
import { treeColliders, rockCollide, rockFloor, rockClimbScan } from './flora.js';
import { unjolt, joltPose } from './jolt.js';
import { pool as bloodPool, wash } from './blood.js';
import { bend } from './folk.js';
import { on } from '../core/events.js';
import { days } from '../player/rest.js';
import { houseCollide, houseFloor } from './houses.js';
import { townCollide, townSolid, townBlocked, townVaultScan, townClimbScan, townTop } from './town.js';
import { HorseLayer, restOf, marksOf, horseSkin } from './horseLayer.js';
import { land, nearBuilt } from './landscape.js';
import { people } from './people.js';
import { share, mine, claim, follow as goAlong } from '../core/share.js';
import { sky } from './sky.js';
import { turn } from './calls.js';
import { hoof, bleat, whinny, snort, whistle, bark, grunt } from '../audio/ambience.js';
import { rigQuadruped, makeQuad, poseQuad } from './autorig.js';
import { inView as facing } from '../core/facing.js';
import { FAR_VILLAGES, kept } from './outerLand.js';
import { onFarRoad } from './farRoads.js';
import { onRail } from './rail.js';
import { bodySources } from '../core/bodies.js';
import { goRound } from '../core/steer.js';
import { part } from '../core/save.js';
import { emit } from '../core/events.js';

export const animals = { list: [], herds: [], prompt: '', ridden: null, onToast: null, ready: false, calls: 0 };
// (bodies: a horse or a yak is two circles, chest and haunches, so you walk round it, not through it; not the one you ride)
bodySources.push((px, pz, fn) => { for (const a of animals.list) if ((a.kind === 'horse' || a.kind === 'yak') && a !== animals.ridden && Math.abs(a.pos.x - px) < 3 && Math.abs(a.pos.z - pz) < 3) { const sx = Math.sin(a.yaw) * 0.55, sz = Math.cos(a.yaw) * 0.55; fn(a.pos.x + sx, a.pos.z + sz, 0.38); fn(a.pos.x - sx, a.pos.z - sz, 0.38); } });

// metres per model unit, how they move, and which clips do what
const KIND = {
  horse: { S: 1, r: 0.6, L: 1.0, walk: 1.24, trot: 3.2, run: 6.7, trotAt: 2.1, runAt: 5.0, idles: ['Idle_HeadTail'], graze: 'Graze_Loop', walkClip: 'Harness_Walk', trotClip: 'Trot', runClip: 'Gallop' },
  dog: { S: 1.25, r: 0.3, L: 0.35, walk: 1.1, trot: 2.8, run: 6.5, trotAt: 1.9, runAt: 4.6, idles: ['Fafa_v004_Idle', 'Fafa_v004_Look_At_Owner', 'look_left', 'look_right', 'Fafa_v004_Curious', 'pant'], walkClip: 'Fafa_v012_Walk', trotClip: 'Fafa_v012_Trot', runClip: 'Fafa_v012_Gallop', sit: 'Fafa_v009_Sit', lie: 'Fafa_v009_Sleep', wag: 'tail_wag' },
  // rigged in code: real length (m); below walkAt they walk, then trot, and above runAt they run
  sheep: { proc: true, len: 1.35, r: 0.4, L: 0.6, walk: 0.9, run: 3.4, walkAt: 1.4, runAt: 2.6, idles: ['idle'], gap: 0.95, herdR: 9 },
  goat: { proc: true, len: 1.25, r: 0.35, L: 0.55, walk: 1.0, run: 4.2, walkAt: 1.6, runAt: 3.0, idles: ['idle'], gap: 0.9, herdR: 10 },
  yak: { proc: true, len: 2.4, r: 0.8, L: 1.1, walk: 1.0, run: 4.5, walkAt: 1.9, runAt: 3.4, idles: ['idle'], gap: 2.1, herdR: 14 },
};
// horse coats (linear colours): body, mane and tail, the lower legs, the muzzle, the hooves
const COATS = {
  bay: { body: [0.105, 0.041, 0.018], hair: [0.013, 0.011, 0.01], leg: [0.02, 0.014, 0.011], muzzle: [0.035, 0.022, 0.017], hoof: [0.05, 0.042, 0.034] },
  chestnut: { body: [0.165, 0.06, 0.024], hair: [0.14, 0.053, 0.022], leg: [0.13, 0.049, 0.021], muzzle: [0.14, 0.07, 0.045], hoof: [0.13, 0.1, 0.07] },
  black: { body: [0.017, 0.0155, 0.015], hair: [0.009, 0.009, 0.009], leg: [0.012, 0.011, 0.011], muzzle: [0.022, 0.02, 0.019], hoof: [0.04, 0.036, 0.032] },
  palomino: { body: [0.34, 0.195, 0.075], hair: [0.66, 0.57, 0.4], leg: [0.5, 0.36, 0.2], muzzle: [0.16, 0.1, 0.075], hoof: [0.16, 0.12, 0.08] },
  grey: { body: [0.37, 0.345, 0.31], hair: [0.25, 0.235, 0.22], leg: [0.15, 0.14, 0.13], muzzle: [0.075, 0.07, 0.07], hoof: [0.07, 0.065, 0.06] },
};
const GRAZER = k => k === 'sheep' || k === 'goat' || k === 'yak';

const src = {};   // per kind: { gltf, geos: {variant: geometry}, mat, seatOff, torsoName }
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// the horse in one coat: the same body, its colours from what each vertex is (r mane or tail, g muzzle, b hoof, a height: the bake)
function coatOf(geo, C, rest) {
  const g = new THREE.BufferGeometry(); for (const k in geo.attributes) if (k !== 'color') g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index);
  const m = geo.attributes.color, n = m.count, col = new Float32Array(n * 3), st = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, GRAIN = 0.58;
  for (let i = 0; i < n; i++) {
    const hair = m.getX(i), muz = m.getY(i), hoof = m.getZ(i), y = m.getW(i) * 2.3, leg = 1 - st(0.42, 0.82, y), belly = 1 - 0.18 * (1 - st(0.95, 1.3, y));
    for (let k = 0; k < 3; k++) { let c = C.body[k] * belly; c = lerp(c, C.leg[k], leg); c = lerp(c, C.muzzle[k], muz); c = lerp(c, C.hair[k], hair); c = lerp(c, C.hoof[k], hoof); col[i * 3 + k] = c / GRAIN; }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aRest', rest); return shareLods(geo, g);
}

export async function buildAnimals(scene, places) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), base = import.meta.env.BASE_URL + 'assets/animals/';
  const [horse, dog, sheepW, sheepB, goat, yak] = await Promise.all(['Horse_Real.glb', 'Dog.glb', 'Sheep_Woolly.glb', 'Sheep_White.glb', 'Goat.glb', 'Yak.glb'].map(f => loader.loadAsync(base + f)));
  for (const g of [horse, dog, sheepW, sheepB, goat, yak]) g.scene.traverse(o => { if (o.isMesh) takeLods(o); });
  // the still models get a skeleton and their weights here; wool and the yak's coat get a soft sheen
  const fur = (m, sheen) => { const p = new THREE.MeshPhysicalMaterial({ map: m.map, normalMap: m.normalMap, roughnessMap: m.roughnessMap, metalnessMap: m.metalnessMap, aoMap: m.aoMap, roughness: 1, metalness: 0, sheen: 0.6, sheenRoughness: 0.9, sheenColor: new THREE.Color(sheen), envMapIntensity: 0.6 }); return p; };
  const rig = (g, kind, sheen) => { const r = rigQuadruped(g.scene, KIND[kind].len); r.mat = sheen ? fur(r.material, sheen) : r.material; r.mat.envMapIntensity = 0.7; return r; };
  src.sheep = { rigs: { woolly: rig(sheepW, 'sheep', '#d8d0c0'), white: rig(sheepB, 'sheep', '#d8d0c0') } };
  for (const r of Object.values(src.sheep.rigs)) r.mat.color.setRGB(0.8, 0.77, 0.7);   // real fleece is never paper white
  src.goat = { rigs: { white: rig(goat, 'goat', null) } }; src.goat.rigs.white.mat.color.setRGB(0.78, 0.76, 0.72);
  src.yak = { rigs: { brown: rig(yak, 'yak', '#8a6a52') } };
  dog.scene.traverse(o => { if (o.isMesh) o.material.envMapIntensity = 0.7; });
  src.dog = { gltf: dog };
  // the horse: its body, and its saddle (worn only by those that are ridden)
  const hs = horse.scene; hs.updateMatrixWorld(true); let hb = null, tack = null;
  hs.traverse(o => { if (o.isSkinnedMesh) { if (/Saddle/i.test(o.material.name)) tack = o; else hb = o; } });
  const hm = hb.material; hm.vertexColors = true; hm.envMapIntensity = 0.7; hm.side = THREE.FrontSide; tack.material.envMapIntensity = 0.7;
  src.horse = { gltf: horse, mat: hm, geos: {}, body: hb.name, tack: tack.name };
  for (const [k, c] of Object.entries(COATS)) src.horse.geos[k] = coatOf(hb.geometry, c, src.horse.rest ||= restOf(hb));
  // (the compressed file folds the scale into the skeleton's bind matrices: measure each vertex through its bones)
  const v = new THREE.Vector3(), each = (m, fn) => { const pa = m.geometry.attributes.position; for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i); m.applyBoneTransform(i, v); v.applyMatrix4(m.matrixWorld); fn(v); } };
  // the seat: the lowest of the saddle's top between its horn and its back
  const topAt = {}; each(tack, p => { if (Math.abs(p.x) < 0.05) { const k = Math.round(p.z * 20); topAt[k] = Math.max(topAt[k] ?? -9, p.y); } });
  let sk = -3; for (let k = -5; k <= 1; k++) if ((topAt[k] ?? 9) < (topAt[sk] ?? 9)) sk = k;
  const low = [9, 0, 0, 0]; each(tack, p => { low[0] = Math.min(low[0], p.y); }); each(tack, p => { if (p.y < low[0] + 0.05 && p.x > 0) { low[1] += p.x; low[2] += p.z; low[3]++; } });
  const wn = re => { let b = null; hs.traverse(o => { if (!b && o.isBone && re.test(o.name)) b = o; }); return b; }, sb = wn(/^Saddle/), hd = wn(/^Head/), at = b => b.getWorldPosition(new THREE.Vector3()); src.horse.boneTurn = sb.getWorldQuaternion(new THREE.Quaternion()).invert();
  src.horse.seatBone = sb.name; src.horse.boneRest = at(sb); src.horse.seatRest = new THREE.Vector3(0, topAt[sk] + 0.1, sk / 20);   // (a hand above the leather: where a seated body's hips are)
  STIRRUP.x = low[1] / low[3]; STIRRUP.y = low[0] + 0.03 - src.horse.seatRest.y; STIRRUP.z = low[2] / low[3] - src.horse.seatRest.z;
  // the corners of the mouth, on the head's own bone (the reins)
  src.horse.head = hd.name; src.horse.bit = [1, -1].map(sg => hd.worldToLocal(new THREE.Vector3(sg * 0.075, 1.67, 1.1)));
  animals.seatInfo = { seat: src.horse.seatRest.toArray(), stirrup: { ...STIRRUP }, topAt };
  src.scene = scene;

  // flocks and bands on open grassy ground, well apart; one flock not far from the start
  // (the same dice for everybody, so that friends who play together have the same beasts in the same places)
  const R = dice = rng(11);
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
  // (the far country's own, by its villages: sheep where it is low, yaks where it is high. Last, so that all the others are where they were)
  for (const V of FAR_VILLAGES) for (let i = 0; i < 60; i++) { const a = R() * 6.28, r = 95 + R() * 90, x = V.x + Math.sin(a) * r, z = V.z + Math.cos(a) * r, y = hAt(x, z); if (Math.abs(hAt(x + 5, z) - y) > 1.4 || Math.abs(hAt(x, z + 5) - y) > 1.4 || kept(x, z, 12) || onRail(x, z, 16) || onFarRoad(x, z, 14) || waterAt(x, z) > y - 0.5) continue; plan.push([y > 170 ? 'yak' : 'sheep', [x, z]]); break; }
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
  // the trek dogs: one at the start of each trail and one at a stall on it; they walk up with whoever comes by
  const hl = land.hills;
  if (hl) hl.treks.forEach((t, ti) => {
    const homes = [[t.pts[2][0], t.pts[2][1]]];
    const st = hl.pads.find(p => p.kind === 'stall' && t.pts.some(q => Math.hypot(q[0] - p.x, q[1] - p.z) < 20)); if (st) homes.push([st.x, st.z]);
    homes.forEach((h, k) => {
      let x = h[0], z = h[1];
      for (let i = 0; i < 20; i++) { const a = R() * 6.28, r = 3 + R() * 4, qx = h[0] + Math.sin(a) * r, qz = h[1] + Math.cos(a) * r; if (!townSolid(qx, qz) && waterAt(qx, qz) < hAt(qx, qz)) { x = qx; z = qz; break; } }
      const d = spawn('dog', null, x, z, R() * 6.28); d.home = { x, z, r: 4 }; d.state = 'lie'; d.timer = 10 + R() * 20; d.village = true;
      d.trekDog = { ti }; d.cool = 0; d.tagT = 5;
      const coat = DOG_COATS[(ti * 2 + k) % DOG_COATS.length];
      d.root.traverse(o => { if (o.isSkinnedMesh && o.material) { o.material = o.material.clone(); o.material.color.multiply(new THREE.Color(...coat)); } });
    });
  });
  dice = Math.random; animals.list.forEach((a, i) => { a.nid = i; }); animals.ready = true;
}

// open ground an animal can stand on: dry, not too steep, not snow, not in a house's yard
// (goats take steeper and higher ground; yaks keep to the high pastures)
function meadow(x, z, kind) {
  const h = hAt(x, z), goat = kind === 'goat', yak = kind === 'yak';
  if (h < (yak ? 90 : 3) || h > (goat || yak ? 215 : 175) || Math.hypot(x, z) > 860) return false;
  if (waterAt(x, z) > h + 0.05 || mask(x, z, 7) > (goat ? 65 : 40) || mask(x, z, 3) > (goat || yak ? 90 : 40)) return false;
  return !nearBuilt(x, z) && !land.houses.some(hs => Math.hypot(hs.x - x, hs.z - z) < 14);
}

let nextId = 0, dice = Math.random;
function spawn(kind, variant, x, z, yaw) {
  const K = KIND[kind], S = src[kind];
  if (K.proc) {   // a still model with a skeleton made in code
    const rg = S.rigs[variant], q = makeQuad(rg, rg.mat), sc = 0.93 + dice() * 0.14;
    q.group.scale.setScalar(sc);
    const a = {
      id: nextId++, kind, K, root: q.group, mesh: q.mesh, quad: q, rig: rg, sc, prevYaw: yaw, turn: 0,
      pos: new THREE.Vector3(x, hAt(x, z), z), yaw, pitch: 0, speed: 0, state: 'graze', timer: dice() * 6, tgt: null,
      idle: 'idle', flee: 0, blocked: 0, acc: 0, tamed: false, calming: false, calm: 0, stepT: 0, callT: 5 + dice() * 20,
      torso: null, seat: new THREE.Vector3(), saddle: null, herd: null, called: 0,
    };
    a.lods = [ownLods(q.mesh)].filter(Boolean);
    src.scene.add(q.group); animals.list.push(a);
    return a;
  }
  const root = skClone(S.gltf.scene);
  const old = []; root.traverse(o => { if (o.isSkinnedMesh) old.push(o); });
  let mesh = old[0], tack = null;
  if (S.geos) {   // the horse: its coat, and its saddle put away till it is asked for
    for (const o of old) if (o.name === S.tack) tack = o; else mesh = o;
    mesh.geometry = S.geos[variant] || S.geos.bay; mesh.material = horseSkin(S.mat, marksOf(variant, nextId)); tack.visible = false; tack.castShadow = true; tack.receiveShadow = true; tack.name = 'animals';
  }
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = 'animals';
  const sc = K.S * (kind === 'horse' ? 0.97 + dice() * 0.06 : 0.94 + dice() * 0.12); root.scale.setScalar(sc); root.rotation.order = 'YXZ';
  const mixer = new THREE.AnimationMixer(root), acts = {};
  for (const c of S.gltf.animations) acts[c.name] = mixer.clipAction(c);
  const a = {
    id: nextId++, kind, K, root, mesh, mixer, acts, cur: null, curAct: null, sc, variant,
    pos: new THREE.Vector3(x, hAt(x, z), z), yaw, pitch: 0, speed: 0, state: 'graze', timer: dice() * 6, tgt: null,
    idle: K.idles[0], flee: 0, blocked: 0, acc: 0, tamed: false, calming: false, calm: 0, stepT: 0, callT: 5 + dice() * 20,
    torso: kind === 'horse' ? root.getObjectByName(S.seatBone) : null, seat: new THREE.Vector3(), saddle: null, tack, herd: null, called: 0,
  };
  if (kind === 'horse') Object.assign(a, { layer: new HorseLayer(root), hop: 0, vy: 0, plan: null, once: null, roll: 0, rp: 0, prevYaw: yaw, tilt: new THREE.Quaternion(), sweat: 0 });
  a.lods = [mesh, tack].filter(Boolean).map(ownLods).filter(Boolean);
  play(a, K.idles[0]); a.curAct.time = dice() * 3;
  src.scene.add(root); animals.list.push(a);
  return a;
}

// (one animal, put down anywhere: the animation lab)
export function addAnimal(kind, variant, x, z, yaw, tamed = false) { const a = spawn(kind, variant, x, z, yaw); a.tamed = tamed; a.home = { x, z, r: 0.5 }; if (kind === 'horse') addSaddle(a); return a; }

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
// A tamed horse steps up on what is no higher than its knee and a bit (a ledge, a step, a low wall, a rock), and stands on what it
// has jumped up to. up: how much higher than y the next footing may be
const CLIMB = 0.75, climbs = a => a.kind === 'horse' && (a.tamed || a.proxy);
const footing = (a, x, z, y, up = CLIMB) => { const g = hAt(x, z); return climbs(a) ? Math.max(g, townTop(x, z, y, up) ?? -1e9, rockFloor(x, z, y, up) ?? -1e9) : g; };
// one step forward along the heading; refuses deep water, cliffs and house floors
function move(a, dt) {
  if (a.speed < 0.01) return true;
  const sx = Math.sin(a.yaw), sz = Math.cos(a.yaw), nx = a.pos.x + sx * a.speed * dt, nz = a.pos.z + sz * a.speed * dt;
  const h0 = hAt(a.pos.x, a.pos.z), ahead = hAt(a.pos.x + sx * 1.2, a.pos.z + sz * 1.2), h1 = hAt(nx, nz);
  const cl = climbs(a), y0 = a.pos.y, fly = a.hop > 0, deep = waterAt(nx, nz) - h1 > (a.kind === 'horse' ? 0.95 : 0.3), steep = ahead - h0 > 1.0;   // (in a jump: over what it was measured to clear)
  if ((deep && !fly) || (steep && !fly) || houseFloor(nx, nz, h1 + 1) != null || (!fly && !a.plan && (cl ? townBlocked(nx, nz, a.pos.y + CLIMB - 0.29, 0.45) : townSolid(nx, nz))) || Math.hypot(nx, nz) > 880) { a.speed *= 0.4; a.blocked += dt; return false; }
  a.blocked = Math.max(0, a.blocked - dt);
  // substeps (<= 0.15 m) so a galloping horse cannot pass through a wall in one frame
  const ox = a.pos.x, oz = a.pos.z, nSub = Math.max(1, Math.ceil(a.speed * dt / 0.15));
  for (let i = 1; i <= nSub; i++) {
    a.pos.x += (nx - ox) / nSub; a.pos.z += (nz - oz) / nSub;
    treeColliders(a.pos, a.K.r); if (a.kind === 'horse' && !fly) rockCollide(a.pos, a.K.r, cl ? CLIMB : 0.5); houseCollide(a.pos, a.K.r); if (!fly) townCollide(a.pos, a.K.r, cl ? CLIMB : 0);
    if (cl && !fly) a.pos.y = footing(a, a.pos.x, a.pos.z, a.pos.y);
  }
  if (!cl) a.pos.y = hAt(a.pos.x, a.pos.z);
  else {
    a.pos.y = footing(a, a.pos.x, a.pos.z, fly ? a.airY : y0, fly ? 0.15 : CLIMB); const by = a.pos.y - y0, slope = Math.abs(hAt(a.pos.x, a.pos.z) - h0) + 0.05;
    if (!fly && a === animals.ridden && by < -0.55 - slope) { a.hop = 1e-3; a.airY = y0; a.vy = 0; }   // (off the edge of something high: it comes down)
    else if (!fly && Math.abs(by) > slope) a.lift = (a.lift || 0) - by;   // (up or down a step: taken by the legs, over a moment)
  }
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
    a.idle = a.K.idles[0];
    if (pace > 3.6) { a.calming = false; a.calm = 0; a.flee = 4; snort(0.15, panOf(a.pos)); return; }
    if (dp > 4.5) { a.calming = false; a.calm = 0; return; }
    a.calm += dt / 4;
    if (a.calm >= 1) tame(a);
    return;
  }
  if (scare && a.flee <= 0 && a.kind === 'horse' && dp < 6 && !a.once && Math.random() < 0.5) rear(a);   // (taken by surprise: up first, then away)
  if (a.once) { a.speed = 0; if (a.flee <= 0) a.flee = 4; return; }
  if (scare && a.flee <= 0) { a.flee = 3 + Math.random() * 3; if (GRAZER(a.kind) && Math.random() < 0.5) voice(a, 0.1, panOf(a.pos)); if (a.kind === 'horse') snort(0.1, panOf(a.pos)); }
  if (a.flee > 0) {
    a.flee -= dt;
    const S = a.src || player.pos; let ax = a.pos.x - S.x, az = a.pos.z - S.z; const l = Math.hypot(ax, az) || 1;
    if (a.blocked > 0.5) { const t = ax; ax = -az; az = t; }
    steer(a, a.pos.x + ax / l * 20, a.pos.z + az / l * 20, K.run * (GRAZER(a.kind) ? 0.95 : 1.05), dt);
    if (a.flee <= 0) a.src = null; if (a.flee <= 0 && a.herd) { a.herd.x = a.pos.x; a.herd.z = a.pos.z; }   // the flock settles where it ran to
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

/* ---------- the trek dog ---------- */
// Every trail has its dogs. One gets up as you pass, walks ahead of you up the path (waiting when you stop,
// coming back when you fall behind, nosing about now and then), and after a while, as suddenly as it
// came, trots off on its own business. Back home unseen, it waits for the next walker, or the next group
// of hikers.
const DOG_COATS = [[0.34, 0.26, 0.2], [0.17, 0.16, 0.16], [1, 1, 1], [0.86, 0.68, 0.46]];
let TREKS = null;
function trekRoutes() {
  if (TREKS) return TREKS;
  TREKS = (land.hills?.treks || []).map(t => { const p = t.pts, c = new Float32Array(p.length); for (let i = 1; i < p.length; i++) c[i] = c[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return { p, c, len: c[p.length - 1] }; });
  return TREKS;
}
const _t = {};
function tAt(T, s) {
  const c = T.c, n = c.length; s = clamp(s, 0, T.len);
  let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (c[m] <= s) lo = m; else hi = m; }
  const a = T.p[lo], b = T.p[hi], seg = (c[hi] - c[lo]) || 1, f = (s - c[lo]) / seg;
  _t.x = a[0] + (b[0] - a[0]) * f; _t.z = a[1] + (b[1] - a[1]) * f; _t.tx = (b[0] - a[0]) / seg; _t.tz = (b[1] - a[1]) / seg; return _t;
}
function tNear(T, x, z, hint = -1) {
  const n = T.p.length, scan = (lo, hi) => { let bi = lo, bd = 1e18; for (let i = lo; i <= hi; i++) { const d = (T.p[i][0] - x) ** 2 + (T.p[i][1] - z) ** 2; if (d < bd) { bd = d; bi = i; } } return { i: bi, s: T.c[bi], d: Math.sqrt(bd) }; };
  if (hint >= 0) { const r = scan(Math.max(0, hint - 40), Math.min(n - 1, hint + 40)); if (r.d < 10) return r; }
  return scan(0, n - 1);
}
const _cf = new THREE.Vector3(), _cd = new THREE.Vector3();
function inView(p, camera) { camera.getWorldDirection(_cf); _cd.copy(p).sub(camera.position); const l = _cd.length(); return l < 1 || _cd.dot(_cf) / l > 0.6; }
function trekDog(a, dt, player, camera) {
  const T = trekRoutes()[a.trekDog.ti]; if (!T) return false;
  const K = a.K, dp = Math.hypot(a.pos.x - player.pos.x, a.pos.z - player.pos.z);
  a.cool = Math.max(0, a.cool - dt);
  // gone: back at home where nobody sees it come
  if (a.gone) {
    a.speed = 0;
    if (Math.hypot(player.pos.x - a.home.x, player.pos.z - a.home.z) > 70) { a.pos.set(a.home.x, hAt(a.home.x, a.home.z), a.home.z); a.gone = false; a.state = 'lie'; a.timer = 20 + Math.random() * 30; a.met = false; }
    return true;
  }
  // off on its own: away from the path into the trees, until out of sight
  if (a.leaving) {
    const L = a.leaving; L.t -= dt; a.state = 'walk';
    steer(a, L.x, L.z, K.trot, dt);
    if (a.blocked > 1.5) { const ang = Math.random() * 6.28; L.x = a.pos.x + Math.sin(ang) * 50; L.z = a.pos.z + Math.cos(ang) * 50; a.blocked = 0; }   // (too steep that way: another)
    if ((dp > 35 && !inView(a.pos, camera)) || dp > 80 || (L.t <= 0 && dp > 25) || L.t < -30) { a.leaving = null; a.gone = true; a.cool = 150; }
    return true;
  }
  const G = a.guide;
  if (!G) {
    // someone on the trail coming past: get up and lead the way
    if (a.cool <= 0 && dp < 14 && player.speed > 0.6 && !player.mount && !player.sit) {
      const pn = tNear(T, player.pos.x, player.pos.z);
      if (pn.d < 7) {
        const o = tAt(T, pn.s), dir = player.dir.x * o.tx + player.dir.y * o.tz >= 0 ? 1 : -1;
        a.guide = { who: 'player', dir, ps: pn.s, pi: pn.i, di: tNear(T, a.pos.x, a.pos.z).i, budget: 300 + Math.random() * 600, time: 240 + Math.random() * 300, went: 0, vel: 0, flip: 0, sniffT: 20 + Math.random() * 25, sniff: null, stopT: 0 };
        bark(0.08, panOf(a.pos, camera), 1); a.state = 'wag'; a.timer = 1;
        animals.onToast?.('A pahadi dog has decided to show you the way.');
        return true;
      }
    }
    // or hikers going by: tag along with them for a while
    a.tagT -= dt;
    if (a.tagT <= 0 && a.cool <= 0 && dp > 30) {
      a.tagT = 6;
      for (const g of people.groups) {
        if (g.kind !== 'trek' || g.route.trek !== a.trekDog.ti || g.dog || g.state !== 'walk') continue;
        const m = g.members[0]; if (Math.hypot(m.pos.x - a.pos.x, m.pos.z - a.pos.z) > 12 || Math.random() > 0.4) continue;
        g.dog = a; a.guide = { who: 'group', g, dir: g.dir, ps: g.s, pi: -1, di: tNear(T, a.pos.x, a.pos.z).i, budget: 250 + Math.random() * 500, time: 200 + Math.random() * 300, went: 0, vel: 0, flip: 0, sniffT: 20 + Math.random() * 25, sniff: null, stopT: 0 };
        break;
      }
    }
    return false;
  }
  // leading: where the one it walks with is along the trail, and which way they are going
  let ls, lspeed, lpos, off = false;
  if (G.who === 'player') {
    const pn = tNear(T, player.pos.x, player.pos.z, G.pi); G.pi = pn.i; ls = pn.s; lspeed = player.speed; lpos = player.pos; off = pn.d > 12;
    if (dp > 150 || player.mount) { endGuide(a, false); a.gone = true; return true; }   // (travelled away, or rode off)
  } else {
    const g = G.g, m = g.members[0]; ls = g.s; lspeed = m.speed; lpos = m.pos; G.dir = g.dir;
    if (Math.hypot(m.pos.x - a.pos.x, m.pos.z - a.pos.z) > 80) { endGuide(a, false); a.gone = true; return true; }
    if (dp < 9 && player.speed > 0.6 && Math.random() < dt * 0.3) { G.who = 'player'; g.dog = null; G.g = null; G.pi = -1; animals.onToast?.('The hikers\u2019 dog has decided you are more interesting.'); return true; }
  }
  const dS = ls - G.ps; G.ps = ls;
  if (G.who === 'player') {   // which way they walk: turn round only when they clearly have
    G.vel += (dS / Math.max(dt, 1e-3) - G.vel) * (1 - Math.exp(-1.5 * dt));
    if (Math.abs(G.vel) > 0.6 && Math.sign(G.vel) !== G.dir) { G.flip += dt; if (G.flip > 1.5) { G.dir = Math.sign(G.vel); G.flip = 0; } } else G.flip = 0;
  }
  if (!off) G.went += Math.abs(dS);
  G.time -= dt;
  const dn = tNear(T, a.pos.x, a.pos.z, G.di); G.di = dn.i; const ds = dn.s, ahead = (ds - ls) * G.dir;
  // enough of this: off it goes, while it is ahead
  if ((G.went > G.budget || G.time < 0) && ahead > 2) { endGuide(a, true, T, ds); return true; }
  const face = () => { a.yaw += clamp(wrap(Math.atan2(lpos.x - a.pos.x, lpos.z - a.pos.z) - a.yaw), -dt * 2.5, dt * 2.5); };
  // something smells interesting just off the path
  G.sniffT -= dt;
  if (G.sniff) {
    const S = G.sniff, d = Math.hypot(S.x - a.pos.x, S.z - a.pos.z);
    if (ahead < -18 || S.t > 8) G.sniff = null;
    else if (d > 0.9) { a.state = 'walk'; steer(a, S.x, S.z, K.trot, dt); if (a.blocked > 1) G.sniff = null; }
    else { brake(a, dt); a.state = 'idle'; a.idle = 'Fafa_v004_Curious'; S.t += dt; }
    return true;
  }
  if (G.sniffT <= 0 && lspeed > 0.3 && ahead > 3 && !off) {
    G.sniffT = 25 + Math.random() * 35; const o = tAt(T, ds), sg = Math.random() < 0.5 ? 1 : -1, r = 3 + Math.random() * 3;
    const x = a.pos.x + o.tz * sg * r, z = a.pos.z - o.tx * sg * r;
    if (!townSolid(x, z) && Math.abs(hAt(x, z) - a.pos.y) < 1.5) { G.sniff = { x, z, t: 0 }; return true; }
  }
  // wait at the path's edge while they wander off it, and when they are far behind
  const lead = 7 + 3 * Math.sin(G.time * 0.13 + a.id);
  if (off || ahead > lead + 16) {
    brake(a, dt); face(); G.stopT += dt;
    a.state = G.stopT > 3 ? 'sit' : 'idle'; a.idle = 'Fafa_v004_Look_At_Owner';
    return true;
  }
  const target = clamp(ls + G.dir * lead, 0, T.len), gap = (target - ds) * G.dir;
  if (Math.abs(gap) < 1.3 || (gap < 0 && gap > -4 && lspeed < 0.3)) {
    brake(a, dt);
    if (lspeed < 0.3) { G.stopT += dt; face(); a.state = G.stopT > 2.5 ? 'sit' : 'idle'; a.idle = 'Fafa_v004_Look_At_Owner'; }
    else { G.stopT = 0; a.state = 'idle'; a.idle = 'pant'; }
    return true;
  }
  G.stopT = 0;
  // along the path (not across the bends): towards a point a little way along it
  const way = Math.sign(target - ds), o = tAt(T, ds + way * 3), want = clamp(Math.abs(gap) * 0.6 + lspeed * 0.9, K.walk * 0.8, Math.abs(gap) > 22 ? K.run : K.trot * 1.15);
  a.state = 'walk'; steer(a, o.x + o.tz * 0.4 * G.dir, o.z - o.tx * 0.4 * G.dir, want, dt);
  if (a.blocked > 1.2) { const q = tAt(T, ds + way * 1.5); a.pos.set(q.x, hAt(q.x, q.z), q.z); a.blocked = 0; }   // (a step too steep, a stall's post)
  return true;
}
function endGuide(a, leave, T, ds) {
  const G = a.guide; if (!G) return;
  if (G.g) G.g.dog = null;
  a.guide = null; a.cool = 150;
  if (!leave) return;
  // away from the trail, to whichever side drops away (into the trees), or on up it
  const o = tAt(T, ds), sides = [[o.tz, -o.tx], [-o.tz, o.tx]];
  let best = sides[0], bh = 1e9; for (const s of sides) { const h = hAt(a.pos.x + s[0] * 30, a.pos.z + s[1] * 30); if (h < bh) { bh = h; best = s; } }
  a.leaving = { x: a.pos.x + best[0] * 60, z: a.pos.z + best[1] * 60, t: 25 };
  if (G.who === 'player') { bark(0.12, panOf(a.pos), 1); animals.onToast?.('The dog has gone off on its own business.'); }
}

/* ---------- dogs ---------- */
const DOG_REST = ['sit', 'lie', 'idle', 'idle', 'wag'];
function dogAI(a, dt, player, idx, camera) {
  if (a.trekDog && !a.tamed && trekDog(a, dt, player, camera)) return;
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
    if (!a.met) { a.met = true; bark(0.12, panOf(a.pos, camera), a.village ? 3 : 1); }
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
  claim(a);   a.tamed = true; a.calming = false; a.flee = 0;
  if (a.herd) { a.herd.members = a.herd.members.filter(m => m !== a); a.herd = null; }
  addSaddle(a); whinny(0.12, panOf(a.pos));
  animals.onToast?.('The horse trusts you now. F to ride it; hold X and lean to the horse to call it. It has a stable by the cottage.');
}
// Your horse is its own animal: it grazes where you left it and only ambles after you when you have gone some way off; C
// brings it at a gallop to a few metres from you. Left far behind (you drove away, or travelled) it goes home to the
// stable by the cottage (stable.js) and waits there. Tied to the rail, it stays.
const NEAR = 5.5, LOOSE = 34, FAR_FOOT = 230, FAR_DRIVE = 130;
function follow(a, dt, player, idx) {
  const d = Math.hypot(player.pos.x - a.pos.x, player.pos.z - a.pos.z), H = animals.stable;
  const graze = () => { brake(a, dt); a.timer -= dt; if (a.state === 'walk' || a.timer <= 0) { a.state = Math.random() < 0.6 ? 'graze' : 'idle'; a.timer = 8 + Math.random() * 14; a.idle = a.K.idles[Math.random() * a.K.idles.length | 0]; } };
  const stand = (q, idle) => { const e = Math.hypot(q.x - a.pos.x, q.z - a.pos.z); if (e > 0.45 && a.blocked < 2) { a.state = 'walk'; steer(a, q.x, q.z, Math.min(1.6, 0.4 + e), dt); return; } if (a.blocked >= 2) { a.pos.set(q.x, q.y, q.z); a.blocked = 0; } a.speed = 0; a.yaw += wrap(q.yaw - a.yaw) * (1 - Math.exp(-2.5 * dt)); a.timer -= dt; if (a.state === 'walk' || a.timer <= 0) { a.state = idle && Math.random() < 0.5 ? 'graze' : 'idle'; a.timer = 8 + Math.random() * 12; a.idle = a.K.idles[0]; } };
  if (a.tied && H) { stand(H.ties[a.tied - 1], false); return; }
  if (a.called > 0) {
    a.called -= dt; const q = a.way?.[0] || player.pos, e = Math.hypot(q.x - a.pos.x, q.z - a.pos.z);
    if (a.way?.length && (e < 2.2 || d < 9)) { a.way.shift(); return; }
    if (d < NEAR + idx * 1.6) { a.called = 0; a.way = null; a.roam = null; a.state = 'idle'; a.timer = 5; snort(0.08, panOf(a.pos)); return; }
    if (a.blocked > 1.6) { a.blocked = 0; a.way = null; const p = groundNear(player, d > 40 ? 26 : 13, Math.PI); if (p) a.pos.set(p[0], hAt(p[0], p[1]), p[1]); }   // (something it cannot get round: from another side)
    a.state = 'walk'; steer(a, q.x, q.z, d > 14 ? 9.5 : 4.2, dt); if (a.called <= 0) { a.called = 0; a.way = null; } return;
  }
  if (a.stay && H) { stand(H.stalls[a.stay - 1], true); return; }
  if (H && d > (player.drive || player.carry ? FAR_DRIVE : FAR_FOOT)) { goHome(a); if (d < 700) animals.onToast?.('Your horse has gone home to its stable. The wheel on E calls it from anywhere.'); return; }
  if (player.drive || player.carry || player.sit) { graze(); return; }
  if (d > LOOSE + idx * 6) a.trail = true;
  if (a.trail) { if (d < 17 + idx * 4 || a.blocked > 2) { a.trail = false; a.roam = null; } else { a.state = 'walk'; steer(a, player.pos.x, player.pos.z, d > 70 ? 8.5 : d > 28 ? 3.6 : 1.5, dt); } return; }
  // grazing about: a few steps to other grass now and then, keeping out from under your feet
  if (a.roam) { const e = Math.hypot(a.roam[0] - a.pos.x, a.roam[1] - a.pos.z); if (e < 0.8 || a.blocked > 1) a.roam = null; else { a.state = 'walk'; steer(a, a.roam[0], a.roam[1], 1.2, dt); } return; }
  graze(); a.roamT = (a.roamT ?? 12) - dt; if (a.roamT <= 0) { a.roamT = 14 + Math.random() * 25; const p = spotNear(a.pos.x, a.pos.z, 11, 'horse'); if (p && Math.hypot(p[0] - player.pos.x, p[1] - player.pos.z) > 7) a.roam = p; }
}
/** into its stall (it is only done where nobody sees it) */
function goHome(a) { const H = animals.stable; if (!H) return; const used = animals.list.filter(q => q !== a && q.stay).map(q => q.stay); a.stay = used.includes(1) ? 2 : 1; const s = H.stalls[a.stay - 1]; a.pos.set(s.x, s.y, s.z); a.yaw = s.yaw; a.speed = 0; a.trail = false; a.roam = a.way = null; a.called = 0; a.blocked = 0; a.state = 'idle'; a.timer = 6; }
function groundNear(player, dist, rel) {
  for (let i = 0; i < 16; i++) {
    const ang = player.yaw + rel + (i ? (Math.random() - 0.5) * 2 : 0), d = dist * (i ? 0.6 + Math.random() * 0.6 : 1);
    const x = player.pos.x + Math.sin(ang) * d, z = player.pos.z + Math.cos(ang) * d;
    if (waterAt(x, z) <= hAt(x, z) + 0.05 && houseFloor(x, z, hAt(x, z) + 1) == null && !townBlocked(x, z, hAt(x, z), 0.9)) return [x, z];
  }
  return null;
}

// the companion: a saddled bay that starts beside the wanderer; tamed horses come along on travel
let companion = null;
export function bringHorses(player) {
  if (!animals.ready) return;
  if (player.mount) { player.mount.pos.copy(player.pos); return; }
  if (animals.noCompanion) return;
  if (!companion) {
    const p = groundNear(player, 9, 0.85) ||   // (ahead and to the side: in the picture, not between you and the camera)
      [player.pos.x + 3, player.pos.z];
    companion = spawn('horse', 'bay', p[0], p[1], player.yaw); companion.tamed = true; addSaddle(companion);
    return;
  }
  animals.list.filter(a => a.tamed).forEach((a, i) => {   // (horses and dogs)
    if (Math.hypot(a.pos.x - player.pos.x, a.pos.z - player.pos.z) < (a.kind === 'horse' ? FAR_FOOT : 30) || a.tied || a.stay) return;
    if (a.kind === 'horse' && animals.stable) { goHome(a); return; }
    const p = groundNear(player, 4.4 + i * 2, i % 2 ? -0.85 : 0.85); if (p) { a.pos.set(p[0], hAt(p[0], p[1]), p[1]); a.speed = 0; }
  });
}
// (your own animals: where they stood. The list is made the same way each time, so a place in it is enough to know one)
part('animals', {
  get: () => animals.list.map((a, i) => a.tamed ? [a === companion ? -1 : i, a.kind, +a.pos.x.toFixed(1), +a.pos.z.toFixed(1), +a.yaw.toFixed(2), a.tied ? -a.tied : a.stay || 0] : null).filter(Boolean),
  set: l => { for (const [i, kind, x, z, yaw, at = 0] of l) { const a = i < 0 ? companion : animals.list[i]; if (!a || a.kind !== kind) continue; if (!a.tamed) { if (kind === 'horse') { const t = animals.onToast; animals.onToast = null; tame(a); animals.onToast = t; } else a.tamed = true; } a.pos.set(x, hAt(x, z), z); a.yaw = yaw; a.speed = 0; if (kind === 'horse') { a.tied = at < 0 ? -at : 0; a.stay = at > 0 ? at : 0; } } },
});
// (the story: the saddled bay stays out of it)
export function sendHorseAway() { if (!companion) return; const i = animals.list.indexOf(companion); if (i >= 0) animals.list.splice(i, 1); companion.root?.removeFromParent(); companion = null; animals.noCompanion = true; }
export function callHorses(player) {
  const mine = animals.list.filter(a => a.tamed && a.kind === 'horse' && a !== player.mount);
  whistle();
  if (!mine.length) { animals.onToast?.(player.mount ? 'Your horse is already with you' : 'No horse of yours to call. Calm a wild one first.'); return; }
  const loose = mine.filter(a => !a.tied); if (!loose.length) { animals.onToast?.('Your horse is tied to the rail by the cottage. Untie it there first.'); return; }
  loose.forEach((a, i) => {
    const d = Math.hypot(a.pos.x - player.pos.x, a.pos.z - player.pos.z); a.way = null;
    if (d > 120) { const p = groundNear(player, 65 + i * 6, Math.PI); if (p) a.pos.set(p[0], hAt(p[0], p[1]), p[1]); }
    else if (a.stay && animals.stable) { const o = animals.stable.out, k = o.reduce((b, q, n) => Math.hypot(q.x - player.pos.x, q.z - player.pos.z) < Math.hypot(o[b].x - player.pos.x, o[b].z - player.pos.z) ? n : b, 0); a.way = o.slice(0, k + 1); }   // (out of the stall, and round the house)
    a.stay = 0; a.trail = false; a.roam = null; a.blocked = 0; a.called = 30; a.hold = 0;
    setTimeout(() => whinny(0.16, panOf(a.pos)), 700);
  });
}
/** where its rope or reins are made fast: the side of its mouth, in the world; null while there is nothing to see */
export function halterAt(a, out) { a.headBone ||= src.horse?.head && a.root.getObjectByName(src.horse.head); if (!a.headBone) return null; a.headBone.updateWorldMatrix(true, false); return out.copy(src.horse.bit[0]).applyMatrix4(a.headBone.matrixWorld); }

/* ---------- the saddle: the model's own ---------- */
export const STIRRUP = { x: 0.32, y: -0.66, z: 0.05 };   // (from the seat; the rider's feet go in them: player.js. Measured from the saddle at loading)
function addSaddle(a) { a.saddle = a.tack; a.tack.visible = true; }

// The reins: two thin straps from the horse's mouth to the rider's hands (world places), or null to put them away
const _ra = new THREE.Vector3(), _rb = new THREE.Vector3(), _ry = new THREE.Vector3(0, 1, 0); let reinGeo = null, reinMat = null;
export function setReins(a, hands) {
  if (!hands) { if (a.reins) for (const m of a.reins) m.visible = false; return; }
  if (!a.reins) {
    reinGeo ||= new THREE.CylinderGeometry(0.007, 0.007, 1, 5); reinMat ||= new THREE.MeshStandardMaterial({ color: '#3a2214', roughness: 0.6 });
    a.reins = [0, 1].map(() => { const m = new THREE.Mesh(reinGeo, reinMat); m.name = 'animals'; m.frustumCulled = false; src.scene.add(m); return m; });
    a.headBone ||= a.root.getObjectByName(src.horse.head);
  }
  if (!a.headBone) return;
  a.root.updateMatrixWorld(true);
  a.reins.forEach((m, i) => {
    _ra.copy(src.horse.bit[i]).applyMatrix4(a.headBone.matrixWorld);
    _rb.subVectors(hands[i], _ra); const l = _rb.length(); m.visible = a.root.visible && l < (a.longReins ? 5.5 : 3);
    m.position.copy(_ra).addScaledVector(_rb, 0.5); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(_ry, _rb.divideScalar(l));
  });
}

/* ---------- drawing and sound ---------- */
function voice(a, vol, pan) { if (a.kind === 'yak') grunt(vol * 1.4, pan); else bleat(vol, pan, a.kind === 'goat' ? 1.35 : 1); }
// up on its hind legs, once
export function rear(a) { a.rears = (a.rears || 0) + 1; a.once = { name: 'Rear', t: 0, T: a.acts.Rear.getClip().duration / 1.15 }; a.speed = 0; snort(0.12, panOf(a.pos)); }
/* a jump: over a wall or a fence in its way, or for the joy of it. The whole arc is measured before it leaves the ground
   (what stands under it, and where it comes down); it takes off where the arc fits, and will not jump what it cannot clear. */
const HOP_G = 9.8;
const ledgeAhead = a => { const sx = Math.sin(a.yaw), sz = Math.cos(a.yaw), l = [townClimbScan(a.pos.x, a.pos.z, a.pos.y, sx, sz, 1.75, 2.4, 4), rockClimbScan(a.pos.x, a.pos.z, a.pos.y, sx, sz, 2.4)].filter(w => w && w.top - a.pos.y < 1.75); return l.sort((p, q) => p.enter - q.enter)[0] || null; };
export function hopNow(a, quiet = false) {
  if (a.hop > 0 || a.plan || a.once) return;
  // (standing before something it can get up on or over: from where it stands)
  const still = a.speed < 1 ? ledgeAhead(a) : null; if (a.speed < 1 && !still) { if (!quiet) rear(a); return; }
  if (still) {   // (hard up against it: straight up first, and forward once its feet are at the edge)
    const dx = Math.sin(a.yaw), dz = Math.cos(a.yaw), top = still.top, s = still.enter + 1.4, x = a.pos.x + dx * s, z = a.pos.z + dz * s, f = footing(a, x, z, top + 0.15, 0.1);
    if (townBlocked(x, z, f + 0.4, 0.45) || townBlocked(a.pos.x, a.pos.z, top + 0.4, 0.45) || waterAt(x, z) - f > 0.6 || f - a.pos.y < -2.4) { if (!quiet) rear(a); return; }
    a.vy = Math.sqrt(2 * HOP_G * (top - a.pos.y + 0.45)); a.airY = a.pos.y; a.hop = 1e-3; a.over = top; a.speed = 0; snort(0.07, 0); return;
  }
  const sx = Math.sin(a.yaw), sz = Math.cos(a.yaw), v = Math.max(a.speed, 4.6), y0 = a.pos.y, look = Math.max(5, v * 1.5), W = townVaultScan(a.pos.x, a.pos.z, y0, sx, sz, look, look) || townClimbScan(a.pos.x, a.pos.z, y0, sx, sz, 1.75, look, look + 1.5) || rockClimbScan(a.pos.x, a.pos.z, y0, sx, sz, look);
  const clear = (D, h) => {
    const vy = Math.sqrt(2 * HOP_G * h), T = 2 * vy / HOP_G, L = v * T;
    for (let s = 0; s <= D + L + 4; s += 0.2) {
      const t = Math.max(0, (s - D) / v), y = y0 + vy * t - HOP_G * t * t / 2, x = a.pos.x + sx * s, z = a.pos.z + sz * s;
      if (s <= D) { if (townBlocked(x, z, y0 + 0.4, 0.45)) return 0; continue; }
      const f = footing(a, x, z, Math.max(y, hAt(x, z)), 0.15);
      if (t > T / 2 && y <= f + 0.03) {   // (down: on the ground, or on top of something with room for all four feet)
        const on = f - hAt(x, z) > 0.2, level = k => Math.abs(footing(a, x + sx * k, z + sz * k, f, 0.4) - f) < 0.45;
        return f - y0 > -2.4 && waterAt(x, z) - f < 0.6 && (!on || (level(0.7) && level(-0.5))) && !townBlocked(x, z, f + 0.4, 0.45) ? vy : 0;
      }
      if (townBlocked(x, z, y - 0.28, 0.45) || (rockFloor(x, z, 1e9) ?? -1e9) > y + 0.12) return 0;
    }
    return 0;
  };
  if (!W) { const vy = clear(0, 0.8); if (vy) a.plan = { D: 0, vy, v }; return; }
  for (const h of [0.85, 1.1, 1.35, 1.6, 1.95]) for (let D = Math.max(0, W.enter - 5); D < W.enter; D += 0.2) { const vy = clear(D, h); if (vy) { a.plan = { D, vy, v }; return; } }
  a.speed *= 0.2; if (!quiet) rear(a);   // (too high, or too near: it refuses)
}
function hopStep(a, dt) {
  if (a.plan) { a.speed = lerp(a.speed, a.plan.v, 1 - Math.exp(-6 * dt)); a.plan.D -= a.speed * dt; if (a.plan.D <= 0) { a.speed = a.plan.v; a.vy = a.plan.vy; a.airY = a.pos.y; a.hop = 1e-3; a.plan = null; snort(0.05, 0); } }
  if (a.over != null) { if (!(a.hop > 0)) a.over = null; else if (a.airY > a.over - 0.3) { a.speed = 3; a.over = null; } else a.speed = 0; }
  if (a.hop > 0) { a.airY += a.vy * dt - HOP_G * dt * dt / 2; a.vy -= HOP_G * dt; }
}
function hopLand(a) {
  if (!(a.hop > 0)) return;
  a.hop = Math.max(1e-3, a.airY - a.pos.y); if (a.vy < 0 && a.airY <= a.pos.y) { a.hop = 0; a.vy = 0; const hard = mask(a.pos.x, a.pos.z, 7) > 65; for (let i = 0; i < 4; i++) setTimeout(() => hoof(0.12, hard, 0, 1), i * 60); }
}
const _look = new THREE.Vector3(), _bq = new THREE.Quaternion(), _e = new THREE.Euler(); let viewer = null;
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
  else if (a.once) { play(a, a.once.name, 1.15); a.once.t += dt; if (a.once.t > a.once.T - 0.3) a.once = null; }
  else if (a.hop > 0) { if (a.curAct) a.curAct.timeScale = 0.12; }   // (the jump is our own: the stride waits under it)
  // gait from speed (with a little hysteresis between walk and run)
  else if (a.speed > (a.cur === K.runClip ? K.runAt * 0.85 : K.runAt)) play(a, K.runClip, clamp(a.speed / K.run, 0.7, 1.6));
  else if (K.trotAt && a.speed > (a.cur === K.trotClip ? K.trotAt * 0.85 : K.trotAt)) play(a, K.trotClip, clamp(a.speed / K.trot, 0.7, 1.55));
  else if (a.speed > 0.12) play(a, a.kind === 'sheep' && a.state === 'graze' && a.speed < 0.4 ? K.graze : K.walkClip, clamp(a.speed / (a.kind === 'sheep' && a.speed < 0.4 ? 0.3 : K.walk), 0.5, 2.3));
  else play(a, a.state === 'graze' && a.kind === 'horse' && !a.calming ? K.graze : a.idle, 1);
  // lean with the ground
  const sx = Math.sin(a.yaw), sz = Math.cos(a.yaw), onto = a.hop > 0 ? 0.1 : CLIMB, hf = footing(a, a.pos.x + sx * K.L, a.pos.z + sz * K.L, a.pos.y, onto), hb = footing(a, a.pos.x - sx * K.L, a.pos.z - sz * K.L, a.pos.y, onto);
  // (its forefeet up on something and its hind feet not yet: the body is half way)
  if (climbs(a)) { const t = Math.max(Math.abs(hf - hAt(a.pos.x + sx * K.L, a.pos.z + sz * K.L)), Math.abs(hb - hAt(a.pos.x - sx * K.L, a.pos.z - sz * K.L)), Math.abs(a.pos.y - hAt(a.pos.x, a.pos.z))) > 0.06 && !(a.hop > 0) ? clamp((hf + hb) / 2 - a.pos.y, -0.7, 0.7) : 0; a.lift = lerp(a.lift || 0, t, 1 - Math.exp(-7.5 * dt)); if (Math.abs(a.lift) < 0.002 && !t) a.lift = 0; }
  a.pitch = lerp(a.pitch, -Math.atan2(hf - hb, 2 * K.L), 1 - Math.exp(-6 * dt));
  a.root.position.copy(a.pos); a.root.rotation.set(a.pitch, a.yaw, 0);
  if (a.lift) a.root.position.y += a.lift;
  a.acc += dt;
  if (a.layer) {
    const L = a.layer, d = viewer ? Math.hypot(viewer.pos.x - a.pos.x, viewer.pos.z - a.pos.z) : 0, mine = a === animals.ridden;
    if (a.proxy) { const up = a.pos.y - footing(a, a.pos.x, a.pos.z, a.pos.y, 0.2); a.vy = a.hop > 0 ? lerp(a.vy, (up - a.hop) / Math.max(dt, 1e-3), 0.4) : 2; a.hop = up > 0.12 ? up : 0; }   // (a friend's: its jump is read from its height)
    else a.root.position.y += a.hop;
    a.roll = L.body(a, dt, wrap(a.yaw - a.prevYaw)); a.prevYaw = a.yaw; a.hopPitch = lerp(a.hopPitch || 0, a.hop > 0 ? clamp(-Math.atan2(a.vy, Math.max(a.speed, 3)) * 0.62, -0.42, 0.42) : 0, 1 - Math.exp(-11 * dt));
    a.root.rotation.set(a.pitch + a.hopPitch, a.yaw, a.roll); a.root.position.y -= L.drop;
    a.sweat = clamp(a.sweat + dt * (a.speed > 7 ? 1 / 35 : -1 / 90), 0, 1); a.mesh.material.userData.sweat.value = a.sweat;
    if (upd) {
      L.restore(); a.mixer.update(a.acc);
      if (d < 45 || mine || a.proxy) {
        const near = !mine && !a.proxy && viewer && d < 9 && a.speed < 1.5; if (near) { _look.copy(viewer.pos); _look.y += 1.5; if (d < 6 && a.state === 'graze' && a.timer < 60) { a.state = 'idle'; a.timer = 4; } }
        L.apply(a, a.acc, near ? _look : null, a.speed < 0.1 && (a.state !== 'graze') && !a.calming && !a.once && !(a.hold > 0 && a.hold < 9));
      }
      a.acc = 0;
    }
  } else if (upd) { a.mixer.update(a.acc); a.acc = 0; }
  if (a.saddle) {
    a.root.updateMatrixWorld(true);
    // the seat goes and turns with the saddle; the rider's back gives with it only in part (rp), and leans to the pace
    a.root.getWorldQuaternion(_bq); a.torso.getWorldQuaternion(a.tilt).multiply(src.horse.boneTurn);
    a.torso.getWorldPosition(a.seat).add(_look.subVectors(src.horse.seatRest, src.horse.boneRest).multiplyScalar(a.sc).applyQuaternion(a.tilt));
    _e.setFromQuaternion(a.tilt, 'YXZ'); const run = sm(5, 9, a.speed) * 0.16;
    a.rp = lerp(a.rp, _e.x * (_e.x < 0 ? 0.35 : 0.6) + run + (a.hop > 0 ? 0.3 : 0) + (a.once ? 0.35 * sm(0, -0.5, _e.x) : 0) + clamp((a.layer?.acc || 0) * 0.022, -0.12, 0.1), 1 - Math.exp(-10 * dt));
  }
}
const _r = new THREE.Vector3(), _v = new THREE.Vector3();
const panOf = p => ({ f: p, dy: 0.8 });   // (it goes with the animal while it sounds)
const HOOF = { horse: { size: 1, walk: 0.29, gap: 70, near: 40, vol: 0.08 }, yak: { size: 0.55, walk: 0.34, gap: 60, near: 22, vol: 0.05 },
  sheep: { size: 0.3, walk: 0.24, gap: 45, near: 14, vol: 0.03 }, goat: { size: 0.3, walk: 0.22, gap: 45, near: 16, vol: 0.035 } };
function hooves(a, dt, dp, camera) {
  const H = HOOF[a.kind];
  if (!H || a.hop > 0 || a.speed < 0.3 || dp > H.near) return;
  a.stepT -= dt * (a.curAct?.timeScale || 1);
  if (a.stepT > 0) return;
  const hard = mask(a.pos.x, a.pos.z, 7) > 65 || a.pos.y > 140, vol = (a === animals.ridden ? 0.07 : H.vol)  , pan = a === animals.ridden ? 0 : panOf(a.pos, camera);
  const jit = 0.85 + Math.random() * 0.3;
  // run: a galloping three-beat roll; walk: one hoof at a time, slightly uneven like a real four-beat walk
  const running = a.K.proc ? a.speed > a.K.runAt : a.cur === a.K.runClip;   // code-rigged grazers have no clips: go by speed
  if (dp < 30) emit('step', { x: a.pos.x, y: a.pos.y, z: a.pos.z, yaw: a.yaw, side: 1, surface: hard ? 'gravel' : 'grass', k: running ? 1.3 : 0.8, hoof: true });
  if (running) { for (let i = 0; i < 3; i++) setTimeout(() => hoof(vol * (1 - i * 0.15), hard, pan, H.size), i * H.gap * jit); a.stepT = (a.kind === 'horse' ? 0.5 : 0.36) * jit; }
  else { hoof(vol * 0.8, hard, pan, H.size); a.stepT = (a.K.proc ? H.walk * clamp(a.K.walk / Math.max(a.speed, 0.3), 0.6, 2) : H.walk) * jit; }
}

/* ---------- riding (called from the player's update while mounted) ---------- */
export function rideStep(dt, player, f, s, run, camYaw, jump = false) {
  const a = player.mount; if (jump) hopNow(a);
  const held = a.hop > 0 || a.plan || a.once; if (held) f = s = 0;   // (in a jump it goes where it was going)
  const mag = Math.min(1, Math.hypot(f, s));
  let want = 0;
  if (mag > 0.01) {
    const dx = -Math.sin(camYaw) * f + Math.cos(camYaw) * s, dz = -Math.cos(camYaw) * f - Math.sin(camYaw) * s;
    const to = Math.atan2(dx, dz), dy = wrap(to + goRound(a.round ||= {}, { x: a.pos.x, y: a.pos.y, z: a.pos.z, r: 0.85, speed: a.speed, leap: true, leapTo: 1.7, up: CLIMB, far: 8 }, to, dt) - a.yaw), rate = 2.3 - Math.min(1.1, a.speed * 0.1);
    a.yaw += clamp(dy, -rate * dt, rate * dt);
    want = mag * (run ? 10.5 : 3.3) * Math.max(0.25, Math.cos(dy));
    const rise = hAt(a.pos.x + Math.sin(a.yaw) * 1.5, a.pos.z + Math.cos(a.yaw) * 1.5) - a.pos.y;
    if (rise > 0.6) want *= Math.max(0.25, 1 - (rise - 0.6));
    const ex = a.pos.x + Math.sin(a.yaw) * 1.6, ez = a.pos.z + Math.cos(a.yaw) * 1.6, ledge = footing(a, ex, ez, a.pos.y) - hAt(ex, ez) - (a.pos.y - hAt(a.pos.x, a.pos.z)); if (Math.abs(ledge) > 0.3) want = Math.min(want, 4.2);   // (up a ledge at a trot at most)
    // held up against something a little higher: it gathers itself and goes up by itself
    a.push = !held && a.jam > 0.1 && mag > 0.6 && Math.abs(dy) < 0.6 && ledgeAhead(a) ? (a.push || 0) + dt : 0; if (a.push > 0.45) { a.push = -0.8; hopNow(a, true); }
  }
  if (waterAt(a.pos.x, a.pos.z) - a.pos.y > 0.4) want *= 0.5;
  if (!held) a.speed = lerp(a.speed, want, 1 - Math.exp(-(want > a.speed ? 1.5 : 2.6) * dt)); else if (a.once) a.speed *= Math.exp(-8 * dt);
  a.state = a.speed < 0.1 && mag < 0.01 ? 'idle' : 'walk'; if (a.hop > 0) a.blocked = 0;
  hopStep(a, dt); const v0 = a.speed, px = a.pos.x, pz = a.pos.z; if (!move(a, dt) && a.hop > 0) a.speed = Math.min(v0, 1); hopLand(a);
  // (up against something: it stands before it, it does not run on the spot)
  a.jam = !(a.hop > 0) && a.speed > 0.3 && Math.hypot(a.pos.x - px, a.pos.z - pz) < a.speed * dt * 0.3 ? (a.jam || 0) + dt : a.speed > 0.3 ? 0 : a.jam || 0; if (a.jam > 0.1 && a.speed > 0.6) a.speed = lerp(a.speed, 0.6, 1 - Math.exp(-9 * dt));
  animate(a, dt, true);
  player.pos.copy(a.pos); player.pos.y += a.hop + (a.lift || 0); player.yaw = a.yaw; player.speed = a.speed; player.dir.set(Math.sin(a.yaw), Math.cos(a.yaw));
  player.vy = 0; player.ground = true; player.swimming = false;
}
function nearestHorse(player, r) {
  let best = null, bd = r;
  for (const a of animals.list) { if (a.kind !== 'horse' || a.dead || a.theirs || a.flee > 0 || !a.root.visible) continue; const d = Math.hypot(a.pos.x - player.pos.x, a.pos.z - player.pos.z); if (d < bd && facing(a.pos.x, a.pos.z)) { bd = d; best = a; } }
  return best;
}
function nearestDog(player, r) {
  let best = null, bd = r;
  for (const a of animals.list) { if (a.kind !== 'dog' || a.dead || a.theirs || !a.root.visible) continue; const d = Math.hypot(a.pos.x - player.pos.x, a.pos.z - player.pos.z); if (d < bd && facing(a.pos.x, a.pos.z)) { bd = d; best = a; } }
  return best;
}
// E: get off, get on, or begin calming a wild horse; false when there is no horse at hand
export function animalInteract(player) {
  if (player.mount) {
    if (player.mount.hop > 0 || player.mount.once) return true;
    if (Math.abs(player.mount.speed) > 1.5) { animals.onToast?.('Slow the horse to a walk to get off'); return true; }
    const a = player.mount, lx = Math.cos(a.yaw), lz = -Math.sin(a.yaw);
    // (to the side with ground to stand on, clear of walls and water; the eyes close a moment, as in getting on)
    const down = () => {
      if (player.mount !== a) return; let best = null; for (const k of [1.2, -1.2]) { const x = a.pos.x + lx * k, z = a.pos.z + lz * k, y = footing(a, x, z, a.pos.y, 0.4), bad = (waterAt(x, z) > y + 0.3 ? 4 : 0) + (townBlocked(x, z, y, 0.3) ? 8 : 0) + Math.max(0, a.pos.y - y - 0.6) + (k < 0 ? 0.1 : 0); if (!best || bad < best.bad) best = { x, y, z, bad }; }
      player.pos.set(best.x, best.y, best.z); player.speed = 0; player.mount = null; animals.ridden = null; setReins(a, null); a.speed = 0; a.state = 'idle'; a.timer = 5; player.atOnce = true; snort(0.06, 0);
    };
    a.speed = 0; if (animals.blink) animals.blink(down); else down();
    return true;
  }
  const a = nearestHorse(player, 3);
  if (!a) {
    const d = nearestDog(player, 2.6); if (!d) return false; claim(d);
    { let hd = null; d.root.traverse(o => { if (!hd && o.isBone && /head/i.test(o.name)) hd = o; }); animals.onTouch?.(v => { if (hd) hd.getWorldPosition(v); else v.copy(d.pos).setY(d.pos.y + 0.5); v.y += 0.07; return v; }, { T: 1.9, low: 0.44 }); }
    if (d.tamed) { d.tamed = false; d.home = { x: d.pos.x, z: d.pos.z, r: 4 }; d.herd = null; d.state = 'sit'; d.timer = 30; animals.onToast?.('The dog will wait here'); }
    else { if (d.guide) endGuide(d, false); d.leaving = null; d.tamed = d.ours = true; d.state = 'wag'; d.timer = 3; bark(0.12, panOf(d.pos)); animals.onToast?.('The dog is coming with you. E on it again to make it stay.'); }
    return true;
  }
  if (a.tamed) {   // the eyes close a moment, and you are in the saddle (climbing up never looked right)
    a.state = 'idle'; a.timer = 6; a.speed = 0; a.hold = 2;
    const up = () => { if (player.mount || player.sit || player.drive || Math.hypot(a.pos.x - player.pos.x, a.pos.z - player.pos.z) > 5) return; a.tied = a.stay = a.called = 0; a.trail = false; a.roam = a.way = null; player.yaw = a.yaw; player.mount = a; animals.ridden = a; a.speed = 0; player.atOnce = true; snort(0.08, 0); };
    if (animals.blink) animals.blink(up); else up();
    return true;
  }
  if (!a.calming) { claim(a); a.calming = true; a.calm = 0; snort(0.09, panOf(a.pos)); const nk = a.layer.b.neck; if (nk) animals.onTouch?.(v => nk.getWorldPosition(v), { T: 2.2 }); }
  return true;
}

const _fr = new THREE.Frustum(), _m = new THREE.Matrix4(), _sph = new THREE.Sphere();
// how finely an animal is drawn from d metres (they were 20 to 40 thousand triangles at any distance, and again in every
// shadow map: 5.5 ms of a frame in Nainital on Medium for eight of them); a band, so none flickers between two
function lodAt(a, d) { if (!a.lods?.length) return; const n = a.lodN ?? 0, s = d * (d < a.lodD ? 1.12 : 1) / LOAD.far; a.lodD = d; const want = (s > 7 ? 1 : 0) + (s > 16 ? 1 : 0) + (s > 38 ? 1 : 0); a.lodN = Math.max(want, animals.fine ? 0 : 1); if (a.lodN !== n || a.lodN === undefined || !a.lodSet) { a.lodSet = true; for (const f of a.lods) f(a.lodN); } }
let frameN = 0;
export function updateAnimals(dt, t, player, camera) {
  if (!animals.ready) return;
  frameN++; viewer = player;
  _fr.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  let ti = 0, di = 0;
  for (const a of animals.list) {
    const dp = Math.hypot(a.pos.x - player.pos.x, a.pos.z - player.pos.z);
    if (a === player.mount) { lodAt(a, 4); hooves(a, dt, 0, camera); continue; }
    const far = dp > (a.quad ? 220 : 320) && (!a.tamed || a.tied || a.stay);   // (the detailed models are drawn nearer)
    a.root.visible = !far;
    if (far) continue;
    if (a.ridden && !mine(a)) { a.root.visible = false; continue; }   // (a friend is on it: drawn under them, net/remote.js)
    if (a.dead) { fallen(a, dt, dp); lodAt(a, Math.hypot(a.pos.x - camera.position.x, a.pos.z - camera.position.z)); continue; }
    if (!mine(a)) { if (a.net && share.now - a.net.at < 6) goAlong(a, dt); else brake(a, dt); if (a.net?.rear !== a.rearSeen) { if (a.rearSeen !== undefined && a.kind === 'horse') rear(a); a.rearSeen = a.net?.rear; } }
    else if (a.hold > 0) { a.hold -= dt; brake(a, dt); }   // (someone is on their way to it: it stands)
    else if (a.kind === 'dog') dogAI(a, dt, player, a.tamed ? di++ : 0, camera); else if (a.tamed) follow(a, dt, player, ti++); else wild(a, dt, player);
    if (a.gone) { a.root.visible = false; continue; }
    // keep the wanderer from walking through them
    if (!player.mount && !player.carry && dp < a.K.r + 0.35 && dp > 1e-3) { const k = (a.K.r + 0.35) / dp; player.pos.x = a.pos.x + (player.pos.x - a.pos.x) * k; player.pos.z = a.pos.z + (player.pos.z - a.pos.z) * k; }
    _sph.center.copy(a.pos); _sph.radius = a.kind === 'horse' || a.kind === 'yak' ? 2.5 : 1.2;
    const seen = _fr.intersectsSphere(_sph), every = !seen && dp > 25 ? 8 : dp < 60 ? 1 : dp < 150 ? 2 : 4;
    animate(a, dt, (frameN + a.id) % every === 0);
    a.mesh.castShadow = dp < (a.quad ? 30 : 50); lodAt(a, Math.hypot(a.pos.x - camera.position.x, a.pos.y - camera.position.y, a.pos.z - camera.position.z));
    hooves(a, dt, dp, camera);
  }
  chorus(dt, player);
  // flocks drift to new grass now and then; members keep a little apart
  for (const H of animals.herds) {
    if (!H.members.length || mine(H.members[0])) H.moveT -= dt;
    if (H.moveT <= 0) { const p = spotNear(H.x, H.z, 40, H.kind); if (p) { H.x = p[0]; H.z = p[1]; } H.moveT = 50 + Math.random() * 70; }
    const gap = KIND[H.kind].gap || 1.6, M = H.members;
    for (let i = 0; i < M.length; i++) for (let j = i + 1; j < M.length; j++) {
      const A = M[i].pos, B = M[j].pos, dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz);
      if (d < gap && d > 1e-3) { const k = (gap - d) / d * 0.5; if (mine(M[i])) { A.x -= dx * k; A.z -= dz * k; } if (mine(M[j])) { B.x += dx * k; B.z += dz * k; } }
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

// the herds and the dogs, each group in its turn (calls.js); a call sets out when it is made and arrives by the speed of sound
let units = null, night = 0, todWas = 12;
function chorus(dt, player) {
  if (sky.tod < todWas - 12) night++; todWas = sky.tod;
  if (!units || units.n !== animals.list.length) { const was = units; units = [...animals.herds, ...animals.list.filter(a => a.kind === 'dog').map(a => was?.find(u => u.kind === 'dog' && u.members[0] === a) || { kind: 'dog', members: [a] })]; units.n = animals.list.length; }
  for (const u of units) { const a = turn(u, dt, sky.tod, night, player.pos); if (!a || a.dead || a === player.mount) continue; const d = a.pos.distanceTo(player.pos); animals.calls++; setTimeout(callOf, d / 0.343, a, d); }
}
function callOf(a, d) { if (a.kind === 'dog') bark(0.16, panOf(a.pos), 1 + (Math.random() * 2.4 | 0)); else if (a.kind === 'horse') { if (d < 25 && Math.random() < 0.6) snort(0.12, panOf(a.pos)); else whinny(0.13, panOf(a.pos)); } else voice(a, 0.15, panOf(a.pos)); }

/* ---------- a friend's horse ---------- */
// Each player's horses are their own (the herds differ from game to game), so a friend riding is drawn on a
// horse of the same coat that goes where theirs goes: its gait from their speed, its saddle, a seat behind it.
export function proxyHorse(variant) {
  if (!animals.ready || !src.horse) return null;
  const a = spawn('horse', src.horse.geos[variant] ? variant : 'bay', 0, 0, 0);
  animals.list.splice(animals.list.indexOf(a), 1);   // (not one of the herds: nobody else moves it)
  a.proxy = true; a.tamed = true; a.state = 'walk'; addSaddle(a);
  return {
    a, seat: a.seat,
    update(dt, x, y, z, yaw, speed) { a.pos.set(x, y, z); a.yaw = yaw; a.speed = speed; animate(a, dt, true); },
    dispose() { if (a.reins) for (const m of a.reins) src.scene.remove(m); src.scene.remove(a.root); a.mixer.stopAllAction(); },
  };
}
// the second seat, on the horse's back behind the saddle
export function rearSeat(a, out) { return out.copy(a.seat).add(_rs.set(-Math.sin(a.yaw) * 0.46, 0.02, -Math.cos(a.yaw) * 0.46)); }
const _rs = new THREE.Vector3();
/* ---------- shot ---------- */
// The beasts of the hills can be hit; those that are yours (the horses that know you, a dog that has gone with you, or is showing
// you the way now) cannot. One that lives through it runs; one that does not goes down on its side, and lies till the morning after.
const LIVES = { horse: 130, yak: 170, sheep: 48, goat: 44, dog: 40 }, WIDE = { horse: 0.27, yak: 0.36, sheep: 0.19, goat: 0.13, dog: 0.05 };
export const oursAlone = a => !!(a.theirs || a.tamed || a.ours || a.guide?.who === 'player' || a === animals.ridden || a.proxy || a.stay || a.tied);
/** true if it died of it */
export function hurtAnimal(a, dmg, from) {
  if (oursAlone(a) || a.dead) return false; claim(a); a.life = (a.life ?? LIVES[a.kind] ?? 50) - dmg; callOf(a, 5); a.calming = false; a.state = 'idle'; a.flee = 7 + Math.random() * 5;
  if (a.life > 0) { if (a.kind === 'horse' && !a.once) rear(a); return false; }
  const s = Math.sin(a.yaw), c = Math.cos(a.yaw), side = (a.pos.x - from.x) * c - (a.pos.z - from.z) * s > 0 ? -1 : 1; falls(a, side); if (share.on) share.ev?.({ e: 'beast', i: a.nid, x: +a.pos.x.toFixed(2), z: +a.pos.z.toFixed(2), y: +a.yaw.toFixed(2), s: side }); return true;
}
function falls(a, side, day = days.n, t = 0) { a.dead = { t, side, day, herd: a.herd, bled: t > 0 }; a.once = null; a.speed = a.flee = 0; if (a.herd?.members) a.herd.members = a.herd.members.filter(q => q !== a); a.layer?.restore(); }
/** one that was killed in a friend's game; and the dead among them, for a friend who comes: [which, x, z, yaw, side, days since, days since it was taken away or -1] */
export function fallsToo(i, x, z, yaw, side) { const a = animals.list[i]; if (!a || a.nid !== i || a.dead || a.tamed) return; a.pos.set(x, hAt(x, z), z); a.yaw = yaw; a.net = null; falls(a, side < 0 ? -1 : 1); }
export const beastsDead = () => animals.list.filter(a => a.dead && a.nid != null).map(a => [a.nid, +a.pos.x.toFixed(2), +a.pos.z.toFixed(2), +a.yaw.toFixed(2), a.dead.side, days.n - a.dead.day, a.dead.gone ? days.n - a.dead.gone : -1]);
export function beastsAre(l) {
  for (const a of animals.list) if (a.dead && a.nid != null && !l.some(d => d[0] === a.nid)) another(a);
  for (const [i, x, z, yaw, side, ago, gone] of l) { fallsToo(i, x, z, yaw, side); const D = animals.list[i]?.dead; if (D) { D.day = days.n - ago; D.gone = gone >= 0 ? days.n - gone : 0; } }
}
// (another of its kind)
function another(a) { wash(a); const H = a.dead.herd, p = H && spotNear(H.x, H.z, H.r || 8, a.kind) || (a.home ? [a.home.x, a.home.z] : [a.pos.x, a.pos.z]); a.dead = null; a.life = undefined; a.pos.set(p[0], hAt(p[0], p[1]), p[1]); a.state = 'graze'; a.herd = H; if (H?.members) H.members.push(a); }
/** the saddled bay that is yours from the start (everybody has one; the others are shown it, net/life.js) */
export const ownHorse = () => companion;
function fallen(a, dt, dp) {
  const D = a.dead; if (D.gone) { a.root.visible = false; return; } if (D.t > 1.6) { if (!D.bled) { D.bled = true; bloodPool({ body: { root: a.root }, pos: a.pos }, { horse: 1.9, yak: 2.1 }[a.kind] || 1.1); } unjolt(a); if (a.jolts?.length) joltPose(a, a.root, dt); a.shove = null; return; }
  D.t += dt; const k = sm(0, 0.85, D.t), knee = sm(0, 0.35, D.t), roll = sm(0.18, 0.95, D.t); a.pos.y = hAt(a.pos.x, a.pos.z); const sx = Math.sin(a.yaw), sz = Math.cos(a.yaw), cx = sz, cz = -sx, L = a.K.L * 0.8, gx = hAt(a.pos.x + cx * 0.5, a.pos.z + cz * 0.5) - hAt(a.pos.x - cx * 0.5, a.pos.z - cz * 0.5), pitch = -Math.atan2(hAt(a.pos.x + sx * L, a.pos.z + sz * L) - hAt(a.pos.x - sx * L, a.pos.z - sz * L), 2 * L);
  const dog = a.kind === 'dog'; a.root.position.copy(a.pos); a.root.position.y += WIDE[a.kind] * a.sc * roll - (dog ? 0 : 0.1 * a.K.L * Math.sin(knee * Math.PI)); a.root.rotation.set(pitch + 0.2 * Math.sin(k * Math.PI), a.yaw, (dog ? 0.35 : 1.5) * -D.side * roll + Math.atan(gx) * roll);
  unjolt(a);
  if (a.quad) { poseQuad(a.rig, a.quad, dt, 0, a.K.walkAt, a.K.runAt, 0, 0, 0, true); limp(a.quad.group, a.quad.bones, k); }
  else if (dog) { play(a, a.K.lie, 1.5); a.mixer.update(dt * 1.6); }
  else { play(a, a.K.idles[0]); a.mixer.update(dt); const l = a.layer; if (l) { l.legs.forEach((g, i) => { bend(g[0], a.root, 1, 0, 0, [-0.5, 0.15, 0.4, -0.2][i] * k); bend(g[1], a.root, 1, 0, 0, [0.7, 0.3, -0.35, 0.15][i] * k); }); if (l.b.neck) bend(l.b.neck, a.root, 1, 0, 0, 0.42 * k); } }
  joltPose(a, a.root, dt);
}
// the legs of a small beast folded a little, no two alike, and the neck let go
function limp(root, bones, k) { const at = []; root.updateMatrixWorld(true); for (const b of bones) if (b.children.length && b.parent?.isBone) at.push(b); at.forEach((b, i) => { const kids = b.children[0]; if (kids.position.y < -0.04 && Math.abs(kids.position.z) < Math.abs(kids.position.y)) bend(b, root, 1, 0, 0, k * [0.38, -0.3, 0.22, -0.42, 0.3][i % 5]); else if (kids.position.y > 0.03 && kids.position.z > 0.03) bend(b, root, 1, 0, 0, 0.4 * k); }); }
on('dawn', ({ n }) => { for (const a of animals.list) if (a.dead) {
  if (!a.dead.gone && n > a.dead.day) { a.dead.gone = n; a.root.visible = false; wash(a); }
  else if (a.dead.gone && n > a.dead.gone) another(a);
} });
/** a shot heard: whatever grazes or roams within r bolts; a horse of yours, or a dog, starts */
export function scareAnimals(from, r) { for (const a of animals.list) { const d = Math.hypot(a.pos.x - from.x, a.pos.z - from.z); if (a.dead || !mine(a)) continue; if (d > r || a === animals.ridden || a.tamed) { if (a.tamed && d < 25 && a.kind === 'horse' && a !== animals.ridden && !a.once) rear(a); continue; } a.src = share.on ? { x: from.x, z: from.z } : null; a.flee = Math.max(a.flee, 4 + Math.random() * 4); if (d < 60 && Math.random() < 0.25) voice(a, 0.12, panOf(a.pos)); } }
