// Third-person character, movement physics and orbit camera.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clamp, lerp } from '../core/math.js';
import { hAt, waterAt, mIdx, world } from '../world/data.js';
import { treeColliders } from '../world/flora.js';
import { houseCollide, houseFloor, candleLit } from '../world/houses.js';
import { input } from '../ui/input.js';
import { footstep } from '../audio/ambience.js';
import { townCollide, townFloor } from '../world/town.js';
import { rideStep } from '../world/animals.js';
import { land } from '../world/landscape.js';
import { PEOPLE } from '../world/peopleData.js';
import { loadClips, loadBody, cloneBody, clipsFor, addGear, bend } from '../world/folk.js';

export const player = { pos: new THREE.Vector3(-20, 0, 60), vy: 0, yaw: 0, speed: 0, ground: true, dir: new THREE.Vector2(0, 1), stepAcc: 0, swimming: false, mount: null, sit: null, busy: null };
export const cam = { yaw: 0, pitch: 0.18, dist: 5.2, tgt: new THREE.Vector3(), lastInput: -10, shake: 0, fpv: false };
let model, mixer, acts = {}, faceOffset = Math.PI, legs = null, hipH = 0.94, rig = 'mixamo', jumpW = 0, sceneRef = null;
// a seated pose for riding, laid over whatever the legs were doing: thigh forward and out, knee bent
export const RIDE = { thigh: -1.35, spread: 0.42, knee: 1.55, drop: 0.98 };

// The wanderer: one of the Rocketbox hikers picked in the menu (localStorage 'wl-char'), or the Soldier.
export const CHARACTERS = [{ id: 'soldier', name: 'The Soldier', sub: 'classic' },
  ...PEOPLE.filter(p => p.player).map(p => ({ id: p.id, name: p.player, sub: 'hiker' }))];
export const character = { id: 'soldier' };
try { const c = localStorage.getItem('wl-char'); if (c && CHARACTERS.some(x => x.id === c)) character.id = c; } catch (e) { }

async function loadSoldier(onProgress) {
  const loader = new GLTFLoader(), base = import.meta.env.BASE_URL + 'assets/character/';
  for (const [file, face] of [['hiker.glb', 0], ['Soldier.glb', Math.PI]]) {
    try { const g = await loader.loadAsync(base + file, e => e.total && onProgress?.(e.loaded / e.total)); return { root: g.scene, anims: g.animations, face, rig: 'mixamo' }; } catch (e) { /* try next */ }
  }
  return null;
}
async function loadHiker(id, onProgress) {
  const [clips, body] = await Promise.all([loadClips(), loadBody(id)]); onProgress?.(1);
  const root = cloneBody(body), c = clipsFor(clips, body);
  root.traverse(o => { if (o.isMesh && o.material) o.material.envMapIntensity = 0.8; });
  addGear(root, [...id].reduce((a, ch) => a + ch.charCodeAt(0), 0), { pole: false });   // (a pole in the hand of the one you play gets in the way)
  const anims = [Object.assign(c.idle.clone(), { name: 'Idle' }), Object.assign(c.walk.clone(), { name: 'Walk' }), Object.assign(c.run.clone(), { name: 'Run' })];
  return { root, anims, face: 0, rig: 'biped', swim: Object.assign(c.walkSlow.clone(), { name: 'Swim' }) };
}
export async function loadCharacter(scene, onProgress) {
  sceneRef = scene;
  let m = null;
  if (character.id !== 'soldier') m = await loadHiker(character.id, onProgress).catch(e => { console.warn('character: could not load', character.id, e); return null; });
  if (!m) { character.id = 'soldier'; m = await loadSoldier(onProgress); }
  if (m) useModel(m);
}
// pick another wanderer: the old body goes, the new one stands where it stood
export async function setCharacter(id) {
  if (id === character.id || !CHARACTERS.some(x => x.id === id)) return;
  const m = id === 'soldier' ? await loadSoldier() : await loadHiker(id).catch(e => { console.warn(e); return null; });
  if (!m) return;
  character.id = id; try { localStorage.setItem('wl-char', id); } catch (e) { }
  // (a hiker's body shares its mesh with the people about; only the Soldier's own is freed)
  if (model) { sceneRef.remove(model); mixer?.stopAllAction(); if (rig === 'mixamo') model.traverse(o => { if (o.isMesh) o.geometry?.dispose(); }); }
  useModel(m);
  model.position.copy(player.pos); model.visible = !cam.fpv;
}
function useModel(m) {
  model = m.root; faceOffset = m.face; rig = m.rig; acts = {}; legs = null; hipH = 0.94;
  if (rig === 'mixamo') {   // normalise to 1.78 m tall
    const box = new THREE.Box3().setFromObject(model), h = box.max.y - box.min.y;
    if (h > 0.5 && Math.abs(h - 1.78) > 0.2) model.scale.multiplyScalar(1.78 / h);
  }
  model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; if (o.material && rig === 'mixamo') { o.material.envMapIntensity = 0.8; candleLit(o.material); } } });
  model.name = 'character'; sceneRef.add(model);
  mixer = new THREE.AnimationMixer(model);
  const find = re => m.anims.find(c => re.test(c.name));
  const map = { Idle: find(/idle/i), Walk: find(/walk/i), Run: find(/run|jog/i), Jump: find(/jump/i), Swim: m.swim || find(/swim/i) };
  const bone = re => { let b = null; model.traverse(o => { if (!b && o.isBone && re.test(o.name)) b = o; }); return b; };
  legs = rig === 'biped' ? { L: [bone(/L_Thigh$/), bone(/L_Calf$/)], R: [bone(/R_Thigh$/), bone(/R_Calf$/)] }
    : { L: [bone(/^(mixamorig:?)?LeftUpLeg$/), bone(/^(mixamorig:?)?LeftLeg$/)], R: [bone(/^(mixamorig:?)?RightUpLeg$/), bone(/^(mixamorig:?)?RightLeg$/)] };
  if (!legs.L[0] || !legs.R[0]) legs = null;
  if (legs) { model.updateMatrixWorld(true); const v = new THREE.Vector3(); legs.L[0].getWorldPosition(v); if (v.y > 0.5 && v.y < 1.3) hipH = v.y; }
  for (const [k, c] of Object.entries(map)) if (c) { acts[k] = mixer.clipAction(c); acts[k].play(); acts[k].setEffectiveWeight(k === 'Idle' ? 1 : 0); }
}
// a leg pose over the clip: thigh forward (and out), knee bent. Mixamo bones turn about their own axes; the
// biped's are found from the body's axes (x across, z forward)
function legPose(P, k = 1) {
  if (!legs) return;
  for (const [side, sg] of [['L', 1], ['R', -1]]) {
    const [up, low] = legs[side];
    if (rig === 'biped') { bend(up, model, 1, 0, 0, P.thigh * k); bend(up, model, 0, 0, 1, sg * P.spread * k); if (low) bend(low, model, 1, 0, 0, P.knee * k); }
    else { up.rotateX(P.thigh * k); up.rotateZ(sg * P.spread * k); low?.rotateX(P.knee * k); }
  }
}
const TUCK = { thigh: -0.75, spread: 0.06, knee: 1.15 };

const fwd = new THREE.Vector3(), right = new THREE.Vector3(), tmp = new THREE.Vector3();
// The ground round the body: where it rises above the knee within the body's reach (a rock face, a cut
// bank, a slope past ~55 degrees), it pushes the wanderer back, so the body never sinks into a cliff and
// faces too steep to walk cannot be walked up. Feet are where the wanderer stands (a step or a deck may be
// above the ground).
const RING = Array.from({ length: 12 }, (_, k) => [Math.sin(k * Math.PI / 6), Math.cos(k * Math.PI / 6)]);
function penAt(x, z, y, onGround) {
  const feet = (onGround ? hAt(x, z) : y) + 0.55; let pen = 0;
  for (const [cx, cz] of RING) pen = Math.max(pen, hAt(x + cx * 0.3, z + cz * 0.3) - feet);
  return pen;
}
function groundBody(p, ox, oz) {
  // standing on the ground: the ground at each spot is where the feet would be (walking off a drop puts
  // them at its foot, not in the air); on a step, a deck or in a jump, the feet stay where they are
  const onGround = p.y <= hAt(ox, oz) + 0.25, pen0 = penAt(ox, oz, p.y, onGround);
  const feet = (onGround ? hAt(p.x, p.z) : p.y) + 0.55;
  let px = 0, pz = 0, depth = 0;
  for (const r of [0.25, 0.4]) for (const [cx, cz] of RING) {
    const over = hAt(p.x + cx * r, p.z + cz * r) - feet;
    if (over > 0) { const w = Math.min(over, 1) * (r < 0.3 ? 1.5 : 1); px -= cx * w; pz -= cz * w; depth = Math.max(depth, over); }
  }
  const l = Math.hypot(px, pz);
  if (l > 1e-4) {
    const nx = px / l, nz = pz / l;                                   // away from the high ground
    const into = -((p.x - ox) * nx + (p.z - oz) * nz);                 // how far this step went into it
    const out = Math.max(0, into) + Math.min(depth * 0.15, 0.04);      // take that back (slide along the face), and ease out
    p.x += nx * out; p.z += nz * out;
  }
  // still closer to the rock than before the step (a corner, a gully): the step does not happen
  // (paths, roads and paved ground are made to be walked: where two legs of a switchback pass close, the
  // bank of the upper one may stand right at the edge of the lower, and must not stop you there)
  const onPath = land.path && land.path[mIdx(p.x, p.z)] > 140;
  const pen1 = penAt(p.x, p.z, p.y, onGround);
  if (!onPath && pen1 > 0 && pen1 > pen0 - 1e-3) { p.x = ox; p.z = oz; }
}
export function updatePlayer(dt, clockT) {
  const f = input.forward(), s = input.strafe(), mag = Math.min(1, Math.hypot(f, s)), run = input.run();
  if (player.mount) { ride(dt, f, s, run); return; }
  if (player.sit) { if (mag > 0.3 || input.consumeJump()) standUp(); else { seated(dt); return; } }
  if (player.busy) { if (mag > 0.3) player.busy.cancel(); else { player.speed = 0; if (model) { model.position.copy(player.pos); model.rotation.y = player.yaw + faceOffset; } if (mixer) { acts.Idle?.setEffectiveWeight(1); for (const k of ['Walk', 'Run', 'Jump', 'Swim']) acts[k]?.setEffectiveWeight(0); mixer.update(dt); } return; } }
  const ground0 = hAt(player.pos.x, player.pos.z), depth0 = waterAt(player.pos.x, player.pos.z) - ground0;
  let target = mag * (run ? 6.4 : 2.0);
  if (depth0 > 0.35) target *= depth0 > 1.25 ? 0.45 : 0.65;
  if (mag > 0.01) {
    fwd.set(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw)); right.set(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw));
    tmp.copy(fwd).multiplyScalar(f).addScaledVector(right, s).normalize();
    let d = Math.atan2(tmp.x, tmp.z) - player.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    player.yaw += d * (1 - Math.exp(-10 * dt));
    player.dir.set(tmp.x, tmp.z);
    const rise = (hAt(player.pos.x + tmp.x * 0.6, player.pos.z + tmp.z * 0.6) - ground0) / 0.6;
    if (rise > 0.75) target *= Math.max(0.2, 1 - (rise - 0.75) * 1.1);
  }
  player.speed = lerp(player.speed, target, 1 - Math.exp(-(target > player.speed ? 5 : 9) * dt));
  // move in short substeps (<= 0.12 m) so walls are never stepped over at speed or at a low frame rate
  const stepLen = player.speed * dt, nSub = Math.max(1, Math.ceil(stepLen / 0.12));
  for (let i = 0; i < nSub; i++) {
    const ox = player.pos.x, oz = player.pos.z;
    player.pos.x += player.dir.x * stepLen / nSub; player.pos.z += player.dir.y * stepLen / nSub;
    treeColliders(player.pos, 0.35); houseCollide(player.pos, 0.25); townCollide(player.pos, 0.3);
    if (!player.swimming) groundBody(player.pos, ox, oz);
  }
  const rr = Math.hypot(player.pos.x, player.pos.z); if (rr > 900) { player.pos.x *= 900 / rr; player.pos.z *= 900 / rr; }
  // floors and porches of houses count as ground (null when not over one)
  const hf = houseFloor(player.pos.x, player.pos.z, player.pos.y), terrainG = hAt(player.pos.x, player.pos.z);
  const jf = townFloor(player.pos.x, player.pos.z, player.pos.y);   // (the boating jetty's deck)
  let g = hf != null ? Math.max(hf, terrainG) : terrainG; if (jf != null) g = Math.max(g, jf);
  const w = waterAt(player.pos.x, player.pos.z);
  player.swimming = w - g > 1.3;
  const floor = player.swimming ? w - 1.35 : g;
  if (input.consumeJump() && player.ground && !player.swimming) { player.vy = 6.8; player.ground = false; }
  player.vy -= 21 * dt; player.pos.y += player.vy * dt;
  if (player.pos.y <= floor || (player.ground && player.vy <= 0 && player.pos.y - floor < 0.8)) { player.pos.y = floor; player.vy = 0; player.ground = true; }
  else player.ground = false;
  if (player.ground && player.speed > 0.6) {
    player.stepAcc += player.speed * dt;
    if (player.stepAcc > (player.speed > 4 ? 1.3 : 0.7)) {
      player.stepAcc = 0; const k = mIdx(player.pos.x, player.pos.z), M = world.MASK;
      footstep(hf != null && hf >= terrainG ? 'wood' : w > g + 0.05 ? 'water' : M[k * 8 + 3] > 100 ? 'snow' : (M[k * 8 + 7] > 65 || g > 140) ? 'rock' : 'grass', player.speed > 4);
    }
  }
  if (model) {
    model.position.copy(player.pos);
    model.rotation.y = player.yaw + faceOffset;
    if (mixer) {
      const sp = player.speed, wW = sp < 0.15 ? 0 : sp < 2 ? sp / 2 : Math.max(0, 1 - (sp - 2) / 2.4), wR = sp < 2 ? 0 : Math.min(1, (sp - 2) / 2.4);
      const air = !player.ground && acts.Jump ? 1 : 0, swim = player.swimming && acts.Swim ? 1 : 0;
      const k = 1 - Math.max(air, swim);
      acts.Idle?.setEffectiveWeight(Math.max(0, 1 - wW - wR) * k);
      if (acts.Walk) { acts.Walk.setEffectiveWeight(wW * k); acts.Walk.timeScale = clamp(sp / 1.6, 0.7, 1.5); }
      if (acts.Run) { acts.Run.setEffectiveWeight(wR * k); acts.Run.timeScale = clamp(sp / 5.4, 0.7, 1.3); }
      acts.Jump?.setEffectiveWeight(air); acts.Swim?.setEffectiveWeight(swim);
      if (acts.Swim && swim) acts.Swim.timeScale = 0.75;
      mixer.update(dt);
      // no jump clip (the hikers): tuck the legs while in the air
      jumpW = lerp(jumpW, !acts.Jump && !player.ground && !player.swimming ? 1 : 0, 1 - Math.exp(-12 * dt));
      if (jumpW > 0.02) legPose(TUCK, jumpW);
    }
  }
}

function ride(dt, f, s, run) {
  input.consumeJump();
  rideStep(dt, player, f, s, run, cam.yaw);
  if (!model) return;
  const a = player.mount;
  model.position.copy(a.seat); model.position.y -= RIDE.drop;
  model.rotation.set(a.pitch, player.yaw + faceOffset, 0, 'YXZ');
  if (mixer) {
    acts.Idle?.setEffectiveWeight(1); for (const k of ['Walk', 'Run', 'Jump', 'Swim']) acts[k]?.setEffectiveWeight(0);
    mixer.update(dt);
    legPose(RIDE);
  }
}

/* ---- sitting on a bench: thighs forward, knees bent, facing the view ---- */
const SIT = { thigh: -1.5, spread: 0.1, knee: 1.5 };
let sitFpv = false;
export function sitDown(seat) {
  player.sit = seat; player.speed = 0; player.vy = 0;
  player.pos.set(seat.x, seat.y - 0.5, seat.z); player.yaw = seat.yaw;
  cam.yaw = seat.yaw + Math.PI; cam.pitch = 0.04; sitFpv = cam.fpv; cam.fpv = true;
}
export function standUp() {
  const s = player.sit; if (!s) return;
  player.sit = null; cam.fpv = sitFpv;
  player.pos.set(s.x + Math.sin(s.yaw) * 0.8, s.y - 0.5, s.z + Math.cos(s.yaw) * 0.8);
}
function seated(dt) {
  if (!model) return;
  const s = player.sit;
  model.position.set(s.x - Math.sin(s.yaw) * 0.08, s.y + 0.06 - hipH, s.z - Math.cos(s.yaw) * 0.08);
  model.rotation.set(0, s.yaw + faceOffset, 0);
  if (mixer) {
    acts.Idle?.setEffectiveWeight(1); for (const k of ['Walk', 'Run', 'Jump', 'Swim']) acts[k]?.setEffectiveWeight(0);
    mixer.update(dt * 0.6);
    legPose(SIT);
  }
}

const _dir = new THREE.Vector3();
export function updateCamera(dt, camera, clockT) {
  if (model) model.visible = !cam.fpv;
  if (cam.fpv) {
    // first person: from the eyes, looking where the mouse points
    tmp.copy(player.pos); tmp.y += player.sit ? 1.12 : player.mount ? 2.3 : 1.62;
    if (player.mount) tmp.copy(player.mount.seat).y += 0.78;
    cam.tgt.lerp(tmp, 1 - Math.exp(-(player.sit ? 30 : 20) * dt));
    const cp = Math.cos(cam.pitch);
    _dir.set(-Math.sin(cam.yaw) * cp, -Math.sin(cam.pitch), -Math.cos(cam.yaw) * cp);
    camera.position.copy(cam.tgt);
    camera.lookAt(_dir.add(cam.tgt));
    return;
  }
  if (player.speed > 1 && clockT - cam.lastInput > 2.5) { let d = player.yaw + Math.PI - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); cam.yaw += d * (1 - Math.exp(-0.8 * dt)); }
  tmp.copy(player.pos); tmp.y += player.mount ? 2.45 : player.sit ? 1.1 : 1.55;
  cam.tgt.lerp(tmp, 1 - Math.exp(-14 * dt));
  const cp = Math.cos(cam.pitch), dist = cam.dist + (player.mount ? 1.8 : 0);
  camera.position.set(cam.tgt.x + Math.sin(cam.yaw) * cp * dist, cam.tgt.y + Math.sin(cam.pitch) * dist, cam.tgt.z + Math.cos(cam.yaw) * cp * dist);
  const gh = hAt(camera.position.x, camera.position.z) + 0.4; if (camera.position.y < gh) camera.position.y = gh;
  // look slightly over the shoulder for a more cinematic framing
  camera.lookAt(cam.tgt);
}

export function teleport(x, z, lx, lz) {
  player.pos.set(x, hAt(x, z), z); player.vy = 0; player.speed = 0;
  if (player.mount) player.mount.pos.copy(player.pos);
  if (lx != null) { player.yaw = Math.atan2(lx - x, lz - z); cam.yaw = player.yaw + Math.PI; }
  cam.tgt.copy(player.pos).y += 1.55;
  if (model) model.position.copy(player.pos);
}
export const look = (dx, dy, k, t) => { if (player.sit) k *= 0.7; cam.yaw -= dx * k; cam.pitch = clamp(cam.pitch + dy * k, cam.fpv ? -1.3 : -0.5, cam.fpv ? 1.35 : 1.25); cam.lastInput = t; };
export function toggleView() { cam.fpv = !cam.fpv; if (!cam.fpv) cam.pitch = clamp(cam.pitch, -0.5, 1.25); return cam.fpv; }
