// Third-person character, movement physics and orbit camera.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clamp, lerp } from '../core/math.js';
import { hAt, waterAt, mIdx, world } from '../world/data.js';
import { treeColliders } from '../world/flora.js';
import { houseCollide, houseFloor, candleLit } from '../world/houses.js';
import { input } from '../ui/input.js';
import { footstep, breath, jumpOff, landing } from '../audio/ambience.js';
import { HALF, M as GRID } from '../world/layout.js';
import { townCollide, townFloor, townVaultScan, townSolid } from '../world/town.js';
import { rideStep } from '../world/animals.js';
import { driveStep, jeepCollide, leaveJeep, SEAT } from '../world/jeeps.js';
import { land } from '../world/landscape.js';
import { loadClips, clipsFor, bend } from '../world/folk.js';
import { buildLook, cleanLook, disposeLook, PRESETS, SHAPE_KEYS } from './look.js';

export const player = { emote: null, hand: null, vault: null, pos: new THREE.Vector3(-20, 0, 60), vy: 0, yaw: 0, speed: 0, ground: true, dir: new THREE.Vector2(0, 1), stepAcc: 0, swimming: false, mount: null, drive: null, sit: null, busy: null };
// set by the fight and health code: laid over the clips (pose), a jump taken (jump), a landing at v m/s (land)
export const hooks = { pose: null, jump: null, land: null };
// A move: one motion-capture clip over everything else (a punch, taking a blow, blacking out, a vault).
// from/ts/len: where in the clip to start, how fast, how long (in seconds of play); hold: stay on the last frame.
const moveState = { name: null, t: 0, w: 0, hold: false };
export const hasMove = name => !!acts['M_' + name];
export function playMove(name, from = 0, ts = 1, len = null, hold = false, loop = false) {
  const a = acts['M_' + name]; if (!a) return 0;
  for (const k in acts) if (k.startsWith('M_') && k !== 'M_' + name) acts[k].stop();
  a.reset(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = !loop; a.play(); a.time = from; a.timeScale = ts;
  const l = len ?? (a.getClip().duration - from) / ts;
  moveState.name = name; moveState.t = l; moveState.hold = hold; return l;
}
export function stopMove() { moveState.t = 0; moveState.hold = false; }
export function pauseMove(name) { const a = acts['M_' + name]; if (a && moveState.name === name) a.paused = true; }   // (an emote held mid-way)
export const moveName = () => (moveState.t > 0 || moveState.hold ? moveState.name : null);
export const cam = { yaw: 0, pitch: 0.18, dist: 5.2, tgt: new THREE.Vector3(), lastInput: -10, shake: 0, fpv: false };
let model, mixer, acts = {}, faceOffset = Math.PI, legs = null, hipH = 0.94, rig = 'mixamo', jumpW = 0, sceneRef = null, gait = {}, body = {};
// a seated pose for riding, laid over whatever the legs were doing: thigh forward and out, knee bent
export const RIDE = { thigh: -1.35, spread: 0.42, knee: 1.55, drop: 0.98 };

// The wanderer: your own (a look put together in the menu, localStorage 'wl-look'), or the Soldier ('wl-char').
export const character = { id: 'custom', look: cleanLook(null) };
try {
  const saved = localStorage.getItem('wl-look'), c = localStorage.getItem('wl-char');
  if (saved) character.look = cleanLook(JSON.parse(saved));
  else if (c && c !== 'soldier' && c !== 'custom') {   // one of the six hikers picked before: start from them, as they were
    const p = PRESETS.find(p => p.outfit === c); if (p) character.look = cleanLook({ ...p, top: null, hat: 'cap', hatCol: '#24364f', pack: '#2f5d8a' });
  }
  if (c === 'soldier') character.id = 'soldier';
} catch (e) { }
const save = () => { try { localStorage.setItem('wl-char', character.id); localStorage.setItem('wl-look', JSON.stringify(character.look)); } catch (e) { } };
// the people about should not wear your face or your clothes
export const playerBodies = () => character.id === 'soldier' ? [] : [character.look.outfit, character.look.face];

async function loadSoldier(onProgress) {
  const loader = new GLTFLoader(), base = import.meta.env.BASE_URL + 'assets/character/';
  for (const [file, face] of [['hiker.glb', 0], ['Soldier.glb', Math.PI]]) {
    try { const g = await loader.loadAsync(base + file, e => e.total && onProgress?.(e.loaded / e.total)); return { root: g.scene, anims: g.animations, face, rig: 'mixamo' }; } catch (e) { /* try next */ }
  }
  return null;
}
async function loadWanderer(look, onProgress) {
  const [clips, b] = await Promise.all([loadClips(), buildLook(look)]); onProgress?.(1);
  const c = clipsFor(clips, b.body);
  const anims = [Object.assign(c.idle.clone(), { name: 'Idle' }), Object.assign(c.walk.clone(), { name: 'Walk' }), Object.assign(c.run.clone(), { name: 'Run' }),
    Object.assign(c.walkSlow.clone(), { name: 'WalkSlow' }), Object.assign(c.look.clone(), { name: 'Look' }),
    ...(c.runStop ? [Object.assign(c.runStop.clone(), { name: 'RunStop' }), Object.assign(c.runHurt.clone(), { name: 'RunHurt' })] : []),
    // the moves (motion capture: punches, being hit, falling, getting up), played one at a time over the rest
    ...['punchCross', 'punchHook', 'hitHead', 'hitBody', 'knockedOut', 'getUp', 'dodge', 'vault', 'climb', 'jump', 'fall', ...Object.keys(c).filter(k => /^em[A-Z]/.test(k))].filter(n => c[n]).map(n => Object.assign(c[n].clone(), { name: 'M_' + n })),
    ...(!c.emWave && c.wave ? [Object.assign(c.wave.clone(), { name: 'M_emWave' })] : [])];   // (a wave even before any Mixamo emotes)
  return { root: b.root, anims, face: 0, rig: 'biped', swim: Object.assign(c.walkSlow.clone(), { name: 'Swim' }), apply: b.apply, look: b.look };
}
let current = null;   // what the body on screen was built from
export async function loadCharacter(scene, onProgress) {
  sceneRef = scene;
  let m = null;
  if (character.id !== 'soldier') m = await loadWanderer(character.look, onProgress).catch(e => { console.warn('character: could not build', e); return null; });
  if (!m) { character.id = 'soldier'; m = await loadSoldier(onProgress); }
  if (m) { current = m; useModel(m); }
}
// the old body goes, the new one stands where it stood
function swapModel(m) {
  if (model) {
    sceneRef.remove(model); mixer?.stopAllAction();
    if (rig === 'mixamo') model.traverse(o => { if (o.isMesh) o.geometry?.dispose(); }); else disposeLook(model);
  }
  current = m; useModel(m);
  model.position.copy(player.pos); model.visible = !cam.fpv;
}
// builds one at a time; a change asked for meanwhile is built after (only the latest)
let building = null, queued = null;
async function rebuild() {
  if (building) { queued = true; return building; }
  building = (async () => {
    do {
      queued = false;
      const id = character.id, look = character.look;
      const m = id === 'soldier' ? await loadSoldier() : await loadWanderer(look).catch(e => { console.warn(e); return null; });
      if (m && !queued) swapModel(m); else if (m && m.rig === 'biped') disposeLook(m.root);
    } while (queued);
    building = null;
  })();
  return building;
}
// 'custom' (your own wanderer) or 'soldier'
export async function setCharacter(id) {
  if (id === character.id || !['custom', 'soldier'].includes(id)) return;
  character.id = id; save(); await rebuild();
}
// a new look for your wanderer: colours change in place, anything else builds a new body
export async function setLook(look) {
  const prev = character.look; character.look = cleanLook(look); save();
  if (character.id !== 'custom') return;
  if (current?.apply && !building && SHAPE_KEYS.every(k => prev[k] === character.look[k]) && current.look && SHAPE_KEYS.every(k => current.look[k] === character.look[k])) { current.apply(character.look); current.look = character.look; return; }
  await rebuild();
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
  const map = { Idle: find(/idle/i), Walk: find(/^walk$/i) || find(/walk/i), Run: find(/run|jog/i), Jump: find(/jump/i), Swim: m.swim || find(/swim/i), WalkSlow: find(/^walkslow$/i), Look: find(/^look$/i), RunStop: find(/^RunStop$/), RunHurt: find(/^RunHurt$/) };
  const bone = re => { let b = null; model.traverse(o => { if (!b && o.isBone && re.test(o.name)) b = o; }); return b; };
  legs = rig === 'biped' ? { L: [bone(/L_Thigh$/), bone(/L_Calf$/)], R: [bone(/R_Thigh$/), bone(/R_Calf$/)] }
    : { L: [bone(/^(mixamorig:?)?LeftUpLeg$/), bone(/^(mixamorig:?)?LeftLeg$/)], R: [bone(/^(mixamorig:?)?RightUpLeg$/), bone(/^(mixamorig:?)?RightLeg$/)] };
  if (!legs.L[0] || !legs.R[0]) legs = null;
  if (legs) { model.updateMatrixWorld(true); const v = new THREE.Vector3(); legs.L[0].getWorldPosition(v); if (v.y > 0.5 && v.y < 1.3) hipH = v.y; }
  // the bones the motion is shaped with, and the gaits measured from the clips (before any of them plays)
  body = { arms: { L: [bone(/L_UpperArm$|^(mixamorig:?)?LeftArm$/), bone(/L_Forearm$|^(mixamorig:?)?LeftForeArm$/)], R: [bone(/R_UpperArm$|^(mixamorig:?)?RightArm$/), bone(/R_Forearm$|^(mixamorig:?)?RightForeArm$/)] }, feet: [bone(/L_Foot$|^(mixamorig:?)?LeftFoot$/), bone(/R_Foot$|^(mixamorig:?)?RightFoot$/)], spine: bone(/Spine1$|^(mixamorig:?)?Spine1$/), head: bone(/Head$/) };
  gait = {}; for (const k of ['WalkSlow', 'Walk', 'Run']) if (map[k]) gait[k] = measureGait(map[k]);
  model.rotation.order = 'YXZ';
  for (const [k, c] of Object.entries(map)) if (c) { acts[k] = mixer.clipAction(c); acts[k].play(); acts[k].setEffectiveWeight(k === 'Idle' ? 1 : 0); }
  for (const c of m.anims) if (/^M_/.test(c.name)) { acts[c.name] = mixer.clipAction(c); acts[c.name].setEffectiveWeight(0); }
  moveState.name = null; moveState.w = 0; moveState.t = 0; moveState.hold = false;
  if (acts.Look) acts.Look.setLoop(THREE.LoopOnce, 1), acts.Look.clampWhenFinished = true, acts.Look.stop();
  if (acts.RunStop) acts.RunStop.setLoop(THREE.LoopOnce, 1), acts.RunStop.clampWhenFinished = true, acts.RunStop.stop();
  motion.stopT = 0; motion.stopW = 0; motion.hurtW = 0; motion.wasRun = 0;
  motion.lookT = 0; motion.lookW = 0; motion.nextLook = 9 + Math.random() * 8; motion.phase = -1;
}
// A walk or run clip, sampled: how fast the ground goes by under the planted foot (the speed the clip is made
// for, so the feet do not slide), and where in the cycle the left heel strikes (to keep blended gaits in step).
const _fv = new THREE.Vector3();
function measureGait(clip) {
  const [fl, fr] = body.feet, D = clip.duration, N = 60;
  if (!fl || !fr) return { speed: /run/i.test(clip.name) ? 3.6 : /slow/i.test(clip.name) ? 0.9 : 1.4, contact: 0 };
  const mx = new THREE.AnimationMixer(model), a = mx.clipAction(clip); a.play();
  const L = [], R = [];
  for (let i = 0; i <= N; i++) {
    mx.setTime(i / N * D); model.updateMatrixWorld(true);
    L.push(model.worldToLocal(fl.getWorldPosition(_fv)).clone()); R.push(model.worldToLocal(fr.getWorldPosition(_fv)).clone());
  }
  a.stop(); mx.uncacheRoot(model);
  const sc = model.scale.x, minY = Math.min(...L.map(v => v.y), ...R.map(v => v.y)), sp = [];
  let back = 0;
  for (let i = 0; i < N; i++) {
    const low = L[i].y < R[i].y ? L : R, v = low[i + 1].z - low[i].z;
    if (low[i].y - minY < 0.04 / sc) { sp.push(Math.abs(v) / (D / N) * sc); back += v; }
  }
  sp.sort((x, y) => x - y);
  const speed = sp.length ? sp[sp.length >> 1] : 1.4, fwdSign = back > 0 ? -1 : 1;   // the planted foot goes backwards
  let best = 0; for (let i = 0; i < N; i++) if (L[i].z * fwdSign > L[best].z * fwdSign) best = i;   // the heel strikes at its furthest reach
  const zs = L.map(v => v.z); return { speed: clamp(speed, 0.5, 6), contact: best / N, dur: D, reach: (Math.max(...zs) - Math.min(...zs)) * sc };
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
// Over a wall: Space while heading into a wall, rail or fence up to chest height vaults it (a hand on top, legs
// swung over); up to a little over head height, climbs over. Refused if the far side drops away (a road's edge
// over the valley) or there is no room to land.
const VAULT = { low: 0.35, vault: 1.35, climb: 2.1, deep: 1.4 };
function startVault(mag, surface) {
  if (mag < 0.3 || player.speed < 0.5 || player.drive || player.mount) return false;
  const dx = Math.sin(player.yaw), dz = Math.cos(player.yaw), y = player.pos.y;
  const v = townVaultScan(player.pos.x, player.pos.z, y, dx, dz); if (!v) return false;
  const h = v.top - y; if (h < VAULT.low || h > VAULT.climb || v.exit - v.enter > VAULT.deep) return false;
  const lx = player.pos.x + dx * (v.exit + 0.45), lz = player.pos.z + dz * (v.exit + 0.45);
  const lg = Math.max(hAt(lx, lz), houseFloor(lx, lz, v.top) ?? -1e9);
  if (lg < y - 1.8 || lg > v.top - 0.2 || townSolid(lx, lz) && townVaultScan(lx - dx * 0.3, lz - dz * 0.3, lg, dx, dz, 0.5)) return false;
  if (waterAt(lx, lz) - lg > 1.0) return false;
  const climb = h > VAULT.vault, dur = climb ? 1.6 + (h - VAULT.vault) * 0.6 : 0.62 + h * 0.22;
  player.vault = { t: 0, dur, x0: player.pos.x, z0: player.pos.z, y0: y, x1: lx, z1: lz, y1: lg, top: v.top, climb, hand: v.enter / (v.exit + 0.45) };
  const clip = climb && hasMove('climb') ? 'climb' : hasMove('vault') ? 'vault' : null;
  if (clip) { const d = acts['M_' + clip].getClip().duration; playMove(clip, 0, d / dur, dur); }
  player.vault.clip = clip; player.speed = 0; player.vy = 0;
  jumpOff(surface); hooks.jump?.();
  return true;
}
function vaulting(dt) {
  const V = player.vault; V.t += dt; const k = Math.min(1, V.t / V.dur);
  // across: slow while the hands are on top, quicker once over; up and down: onto the top, over, and down
  const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  player.pos.x = lerp(V.x0, V.x1, e); player.pos.z = lerp(V.z0, V.z1, e);
  const up = V.climb ? 0.62 : 0.4, over = V.climb ? 0.82 : 0.66, peak = V.top + (V.climb ? 0.02 : 0.08);
  player.pos.y = k < up ? lerp(V.y0, peak, Math.sin(k / up * Math.PI / 2)) : k < over ? peak : lerp(peak, V.y1, Math.pow((k - over) / (1 - over), 1.6));
  player.ground = !!V.clip;   // (no clip: the jump's tuck stands in for it)
  player.speed = V.clip ? 0 : 2;
  if (k >= 1) { player.vault = null; player.pos.y = V.y1; player.ground = true; player.vy = 0; player.speed = 1.2; motion.dip = 0.35; landing('rock', 4); }
  if (model) animate(dt, 'rock', V.y1);
}
export function updatePlayer(dt, clockT) {
  if (player.vault) { input.consumeJump(); vaulting(dt); return; }
  const out = player.knockedOut;   // (lying on the ground: no moving)
  const f = out ? 0 : input.forward(), s = out ? 0 : input.strafe(), mag = Math.min(1, Math.hypot(f, s)), run = !out && input.run() && !player.tired;
  if (out) input.consumeJump();
  if (player.mount) { ride(dt, f, s, run); return; }
  if (player.drive) { driving(dt, f, s, run); return; }
  if (player.sit) { if (mag > 0.3 || input.consumeJump()) standUp(); else { seated(dt); return; } }
  if (player.busy) { if (mag > 0.3) player.busy.cancel(); else { player.speed = 0; if (model) { model.position.copy(player.pos); model.rotation.y = player.yaw + faceOffset; } if (mixer) { acts.Idle?.setEffectiveWeight(1); for (const k of ['Walk', 'Run', 'Jump', 'Swim', 'RunStop', 'RunHurt']) acts[k]?.setEffectiveWeight(0); if (moveState.name) acts['M_' + moveState.name]?.setEffectiveWeight(0); mixer.update(dt); } return; } }
  if (player.emote && mag > 0.3) { player.emote = null; stopMove(); }   // (walking off ends an emote)
  const ground0 = hAt(player.pos.x, player.pos.z), depth0 = waterAt(player.pos.x, player.pos.z) - ground0;
  let target = mag * (run ? RUN_SPEED : WALK_SPEED);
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
  const stepLen = player.speed * dt, nSub = Math.max(1, Math.ceil(stepLen / 0.12)), sx = player.pos.x, sz = player.pos.z;
  for (let i = 0; i < nSub; i++) {
    const ox = player.pos.x, oz = player.pos.z;
    player.pos.x += player.dir.x * stepLen / nSub; player.pos.z += player.dir.y * stepLen / nSub;
    treeColliders(player.pos, 0.35); houseCollide(player.pos, 0.25); townCollide(player.pos, 0.3); jeepCollide(player.pos, 0.3);
    if (!player.swimming) groundBody(player.pos, ox, oz);
  }
  const rr = Math.hypot(player.pos.x, player.pos.z); if (rr > 900) { player.pos.x *= 900 / rr; player.pos.z *= 900 / rr; }
  // pushing against something: the legs slow to the ground actually covered (sliding along a wall still counts)
  const made = Math.hypot(player.pos.x - sx, player.pos.z - sz) / Math.max(dt, 1e-3);
  if (stepLen > 1e-4 && made < player.speed * 0.7) player.speed = made < player.speed * 0.25 ? made : lerp(player.speed, made, 1 - Math.exp(-12 * dt));   // (against a wall: the speed really made)
  // floors and porches of houses count as ground (null when not over one)
  const hf = houseFloor(player.pos.x, player.pos.z, player.pos.y), terrainG = hAt(player.pos.x, player.pos.z);
  const jf = townFloor(player.pos.x, player.pos.z, player.pos.y);   // (the boating jetty's deck)
  let g = hf != null ? Math.max(hf, terrainG) : terrainG; if (jf != null) g = Math.max(g, jf);
  const w = waterAt(player.pos.x, player.pos.z);
  player.swimming = w - g > 1.3;
  const floor = player.swimming ? w - 1.35 : g;
  const surface = surfaceAt(player.pos.x, player.pos.z, hf != null && hf >= terrainG, w > g + 0.05, g);
  if (input.consumeJump() && player.ground && !player.swimming) {
    if (!startVault(mag, surface)) {
      player.vy = 6.8; player.ground = false; jumpOff(surface); hooks.jump?.();
      // the jump (motion capture): from just before the feet leave, its time in the air fitted to ours (~0.65 s)
      if (hasMove('jump') && (!moveName() || player.emote)) { player.emote = null; playMove('jump', 1.05, 1.25, 1.05); }
    }
  }
  const wasAir = !player.ground, vyIn = player.vy;
  player.vy -= 21 * dt; player.pos.y += player.vy * dt;
  if (player.pos.y <= floor || (player.ground && player.vy <= 0 && player.pos.y - floor < 0.8)) { player.pos.y = floor; player.vy = 0; player.ground = true; }
  else player.ground = false;
  // a long way down: arms and legs going (the fall, looped), till the ground
  motion.airT = player.ground || player.swimming ? 0 : (motion.airT || 0) + dt;
  if (motion.airT > 0.75 && player.vy < -4 && hasMove('fall') && moveName() !== 'fall') playMove('fall', 0, 1, null, true, true);
  if ((player.ground || player.swimming) && moveName() === 'fall') stopMove();
  // coming down: the knees take it, and it is heard
  if (wasAir && player.ground && !player.swimming) hooks.land?.(-vyIn);
  if (wasAir && player.ground && !player.swimming && vyIn < -2.5) { motion.dip = Math.min(1, -vyIn / 11); landing(surface, -vyIn); motion.feetQuiet = 0.25; }
  // the effort of it: running, climbing, the thin air above the tree line; heard as breath
  const climb = Math.max(0, (player.pos.y - motion.lastY) / Math.max(dt, 1e-3)); motion.lastY = player.pos.y;
  const work = (player.speed > 3.5 ? 0.05 : 0) + (player.speed > 0.5 ? Math.min(climb, 1.5) * 0.035 : 0) + (player.pos.y > 120 && player.speed > 0.5 ? 0.012 : 0);
  motion.effort = clamp(motion.effort + (work > 0 ? work : -0.05) * dt, 0, 1);
  motion.breathT -= dt;
  if (motion.breathT <= 0 && motion.effort > 0.12) { breath(motion.effort); motion.breathT = lerp(3.4, 1.05, motion.effort) * (0.9 + Math.random() * 0.2); }
  if (!Object.keys(gait).length) {   // no gaits measured (no feet to measure by): a step every so far
    if (player.ground && player.speed > 0.6) { player.stepAcc += player.speed * dt; if (player.stepAcc > (player.speed > 4 ? 1.3 : 0.7)) { player.stepAcc = 0; footstep(surface, player.speed > 4); } }
  }
  if (model) animate(dt, surface, g);
}

/* ---- how the body moves: gaits blended by speed and kept in step, the clip's pace matched to the ground (no
   sliding feet), a lean into turns and up slopes, the knees taking a landing, the head turning to where you
   look, a look round now and then when standing; and the feet heard when they really strike the ground ---- */
// (the clips were made slower, ~0.9 and ~2.9 m/s: each gait is tied to a game speed, and its clip only partly
// sped up to match, PACE < 1, so the legs do not scurry; the stride reads a little longer instead)
const WALK_SPEED = 1.4, RUN_SPEED = 5.0, PACE = 0.7;
const ANCHOR = { WalkSlow: 0.75, Walk: WALK_SPEED, Run: RUN_SPEED };
const motion = { roll: 0, lean: 0, head: 0, dip: 0, prevYaw: 0, prevSpeed: 0, lookT: 0, lookW: 0, nextLook: 10, idleT: 0, effort: 0, breathT: 0, lastY: 0, feetQuiet: 0, phase: -1, stopT: 0, stopW: 0, hurtW: 0, wasRun: 0 };
export const motionDebug = { steps: 0, t: 0, gait: () => gait, motion };   // (read by the test page)
const DIP = { thigh: -0.55, spread: 0.02, knee: 1.05 };
function surfaceAt(x, z, onWood, wet, g) {
  if (onWood) return 'wood'; if (wet) return 'water';
  const k = mIdx(x, z), Mk = world.MASK;
  if (Mk[k * 8 + 3] > 100) return 'snow';
  const r = Math.round((z + HALF) / 2) * GRID + Math.round((x + HALF) / 2);
  if ((land.road && land.road[r] > 120) || (land.paved && land.paved[r] > 120)) return 'rock';   // tarmac and paving: a firm step
  if (land.path && land.path[k] > 120) return 'gravel';
  return (Mk[k * 8 + 7] > 65 || g > 140) ? 'rock' : 'grass';
}
function animate(dt, surface, g) {
  motionDebug.t += dt;
  const sp = player.speed, sm = k => 1 - Math.exp(-k * dt);
  // turning and speeding up, measured
  let yawRate = (player.yaw - motion.prevYaw); yawRate = Math.atan2(Math.sin(yawRate), Math.cos(yawRate)) / Math.max(dt, 1e-3); motion.prevYaw = player.yaw;
  const accel = (sp - motion.prevSpeed) / Math.max(dt, 1e-3); motion.prevSpeed = sp;
  // lean into a turn (more the faster), and forward when speeding up or going uphill, back going down
  const slope = sp > 0.3 ? (hAt(player.pos.x + player.dir.x * 0.8, player.pos.z + player.dir.y * 0.8) - hAt(player.pos.x - player.dir.x * 0.4, player.pos.z - player.dir.y * 0.4)) / 1.2 : 0;
  motion.roll = lerp(motion.roll, player.ground ? clamp(-yawRate * sp * 0.028, -0.16, 0.16) : 0, sm(6));
  motion.lean = lerp(motion.lean, player.ground ? clamp(clamp(accel, -6, 6) * 0.012 + (sp > 3.5 ? 0.09 : sp * 0.012) + clamp(slope, -0.8, 0.8) * 0.22, -0.18, 0.3) : 0.05, sm(4));
  motion.dip = Math.max(0, motion.dip - dt * 2.4);
  const dip = Math.sin(Math.min(1, motion.dip) * Math.PI / 2);   // eases out
  model.position.copy(player.pos); model.position.y -= dip * 0.13;
  model.rotation.set(0, player.yaw + faceOffset, faceOffset ? -motion.roll : motion.roll);
  if (!mixer) return;
  const air = !player.ground && acts.Jump ? 1 : 0, swim = player.swimming && acts.Swim ? 1 : 0, k = 1 - Math.max(air, swim);
  // the gaits, each full at its own speed; between two, a blend
  const G = ['WalkSlow', 'Walk', 'Run'].filter(n => acts[n] && gait[n]), pts = [[null, 0], ...G.map(n => [n, ANCHOR[n]])];
  const wts = {}; let wIdle = 0;
  if (sp <= 0.12) wIdle = 1;
  else if (sp >= pts[pts.length - 1][1]) wts[pts[pts.length - 1][0]] = 1;
  else for (let i = 0; i < pts.length - 1; i++) {
    const [a, sa] = pts[i], [b, sb] = pts[i + 1]; if (sp < sa || sp > sb) continue;
    const t = (sp - sa) / Math.max(1e-3, sb - sa); if (a) wts[a] = 1 - t; else wIdle = 1 - t; wts[b] = t; break;
  }
  let dom = null; for (const n of G) if ((wts[n] || 0) > (wts[dom] || 0)) dom = n;
  // standing still a while: look round, now and then
  motion.idleT = wIdle > 0.95 && player.ground && !player.busy ? motion.idleT + dt : 0;
  if (acts.Look) {
    if (motion.lookT <= 0 && motion.idleT > motion.nextLook) { motion.lookT = Math.min(acts.Look.getClip().duration, 6); acts.Look.reset().play(); motion.nextLook = motion.idleT + motion.lookT + 10 + Math.random() * 12; }
    if (motion.lookT > 0) { motion.lookT -= dt; if (wIdle < 0.9) motion.lookT = 0; }
    motion.lookW = lerp(motion.lookW, motion.lookT > 0.6 ? 1 : 0, sm(2.5));
    acts.Look.setEffectiveWeight(motion.lookW * wIdle * k);
  }
  // pulling up from a run: the real stop (a couple of braking steps), not a run that turns into standing
  if (acts.RunStop) {
    motion.wasRun = sp > 3.6 ? 0.4 : Math.max(0, motion.wasRun - dt);
    if (motion.stopT <= 0 && motion.wasRun > 0 && sp < 2.2 && accel < -3 && player.ground && !player.swimming) {
      motion.stopT = acts.RunStop.getClip().duration * 0.85; motion.wasRun = 0; acts.RunStop.reset().play(); acts.RunStop.time = 0.12;
    }
    if (motion.stopT > 0) { motion.stopT -= dt; if (sp > 2.4 || !player.ground) motion.stopT = 0; }
    motion.stopW = lerp(motion.stopW, motion.stopT > 0.25 ? 1 : 0, sm(motion.stopT > 0.25 ? 18 : 5));
    acts.RunStop.setEffectiveWeight(motion.stopW * k);
  }
  // a move over it all: in fast, out softly
  if (moveState.name) {
    moveState.t -= dt; const on = moveState.t > 0 || moveState.hold;
    moveState.w = lerp(moveState.w, on ? 1 : 0, sm(on ? 22 : 7));
    acts['M_' + moveState.name]?.setEffectiveWeight(moveState.w);
    if (!on && moveState.w < 0.01) { acts['M_' + moveState.name]?.stop(); moveState.name = null; moveState.w = 0; }
  }
  const keep = (1 - (acts.RunStop ? motion.stopW : 0)) * (1 - moveState.w);
  acts.Idle?.setEffectiveWeight(wIdle * (1 - (acts.Look ? motion.lookW : 0)) * k * keep);
  for (const n of G) acts[n].setEffectiveWeight((wts[n] || 0) * k * keep);
  // badly hurt: the run becomes a limping one
  if (acts.RunHurt && acts.Run) {
    motion.hurtW = lerp(motion.hurtW, player.limp ? 1 : 0, sm(2));
    const wr = (wts.Run || 0) * k * keep;
    acts.Run.setEffectiveWeight(wr * (1 - motion.hurtW)); acts.RunHurt.setEffectiveWeight(wr * motion.hurtW);
  }
  if (!G.length) {   // (no measured gaits: the old blend)
    const wW = sp < 0.15 ? 0 : sp < 2 ? sp / 2 : Math.max(0, 1 - (sp - 2) / 2.4), wR = sp < 2 ? 0 : Math.min(1, (sp - 2) / 2.4);
    acts.Idle?.setEffectiveWeight(Math.max(0, 1 - wW - wR) * k); acts.Walk?.setEffectiveWeight(wW * k); acts.Run?.setEffectiveWeight(wR * k);
    if (acts.Walk) acts.Walk.timeScale = clamp(sp / 1.6, 0.7, 1.5); if (acts.Run) acts.Run.timeScale = clamp(sp / 5.4, 0.7, 1.3);
  }
  // the leading gait sets the pace: the ground goes by under the planted foot as fast as the body moves
  if (dom) {
    const d = acts[dom], gd = gait[dom]; d.timeScale = clamp(Math.pow(ANCHOR[dom] / gd.speed, PACE) * Math.pow(Math.max(sp, 0.2) / ANCHOR[dom], 0.85), 0.5, 1.7);
    for (const n of G) if (n !== dom && (wts[n] || 0) > 0.001) {   // the others in step with it, left heel with left heel
      const ph = ((d.time / d.getClip().duration - gd.contact + gait[n].contact) % 1 + 1) % 1;
      acts[n].time = ph * acts[n].getClip().duration; acts[n].timeScale = d.timeScale * acts[n].getClip().duration / d.getClip().duration;
    }
    if (acts.RunHurt && acts.Run && motion.hurtW > 0.01) acts.RunHurt.timeScale = acts.Run.timeScale * acts.RunHurt.getClip().duration / acts.Run.getClip().duration;
  }
  acts.Jump?.setEffectiveWeight(air * (1 - moveState.w)); acts.Swim?.setEffectiveWeight(swim * (1 - moveState.w));
  if (acts.Swim && swim) acts.Swim.timeScale = 0.75;
  mixer.update(dt);
  // laid over the clips: the tuck of a jump, the knees taking a landing, the lean, the head
  jumpW = lerp(jumpW, !acts.Jump && !player.ground && !player.swimming ? 1 : 0, sm(12));
  if (jumpW > 0.02 && moveState.w < 0.3) legPose(TUCK, jumpW * (1 - moveState.w));
  if (dip > 0.01) legPose(DIP, dip);
  if (body.spine && Math.abs(motion.lean) > 0.002) bend(body.spine, model, 1, 0, 0, motion.lean);
  // the head turns a little toward where the camera looks (not when it looks back at you)
  let look = (cam.yaw + Math.PI) - player.yaw; look = Math.atan2(Math.sin(look), Math.cos(look));
  motion.head = lerp(motion.head, Math.abs(look) < 1.7 && !cam.fpv ? clamp(look * 0.45, -0.6, 0.6) : 0, sm(3));
  if (body.head && Math.abs(motion.head) > 0.002) bend(body.head, model, 0, 1, 0, motion.head);
  hooks.pose?.(body, model);   // (a punch, a flinch, lying knocked out)
  // the feet: heard at each heel strike of the leading gait (left at its measured contact, right half a cycle on),
  // from the clip's own time, so it keeps step at any frame rate
  motion.feetQuiet -= dt;
  if (!dom || !player.ground || sp < 0.35 || k < 0.5) { motion.phase = -1; return; }
  const d = acts[dom], ph = d.time / d.getClip().duration, c = gait[dom].contact, prev = motion.phase; motion.phase = ph;
  if (prev < 0 || motion.feetQuiet > 0) return;
  const crossed = x => { x = ((x % 1) + 1) % 1; return prev <= ph ? prev < x && x <= ph : x > prev || x <= ph; };
  for (const [side, at] of [[-1, c], [1, c + 0.5]]) if (crossed(at)) { footstep(surface, sp > 3.5, side, clamp(0.5 + sp / 5, 0.5, 1.4)); motionDebug.steps++; }
}

function ride(dt, f, s, run) {
  input.consumeJump();
  rideStep(dt, player, f, s, run, cam.yaw);
  if (!model) return;
  const a = player.mount;
  model.position.copy(a.seat); model.position.y -= RIDE.drop;
  model.rotation.set(a.pitch, player.yaw + faceOffset, 0, 'YXZ');
  if (mixer) {
    acts.Idle?.setEffectiveWeight(1); for (const k of ['Walk', 'Run', 'Jump', 'Swim', 'RunStop', 'RunHurt']) acts[k]?.setEffectiveWeight(0); if (moveState.name) acts['M_' + moveState.name]?.setEffectiveWeight(0);
    mixer.update(dt);
    legPose(RIDE);
  }
}

/* ---- at the wheel of a jeep: seated, hands on the wheel, moving with the body of it ---- */
const DRIVE = { thigh: -1.45, spread: 0.12, knee: 1.35 };
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0);
function driving(dt, f, s, run) {
  driveStep(dt, player, f, s, run, input.consumeJump() || !!input.keys.Space);
  if (!model) return;
  const j = player.drive;
  j.body.updateMatrixWorld(true);
  model.position.copy(SEAT).applyMatrix4(j.body.matrixWorld); model.position.y -= hipH - 0.12;
  model.quaternion.copy(j.body.getWorldQuaternion(_q1)).multiply(_q2.setFromAxisAngle(_up, faceOffset));
  if (mixer) {
    acts.Idle?.setEffectiveWeight(1); for (const k of ['Walk', 'Run', 'Jump', 'Swim', 'WalkSlow', 'Look', 'RunStop', 'RunHurt']) acts[k]?.setEffectiveWeight(0); if (moveState.name) acts['M_' + moveState.name]?.setEffectiveWeight(0);
    mixer.update(dt * 0.5);
    legPose(DRIVE); armsToWheel(j.steer);
  }
}
// the arms forward and down to the wheel, turning it a little with the steering
export const ARMS = { up: -0.6, out: -0.3, low: -1.0, steer: 0.4 };
function armsToWheel(steer) {
  for (const [side, sg] of [['L', 1], ['R', -1]]) {
    const up = body.arms?.[side]?.[0], low = body.arms?.[side]?.[1]; if (!up) continue;
    if (rig === 'biped') { bend(up, model, 1, 0, 0, ARMS.up + sg * steer * ARMS.steer); bend(up, model, 0, 0, 1, sg * ARMS.out); if (low) bend(low, model, 1, 0, 0, ARMS.low); }
    else { up.rotateX(-1.0); low?.rotateX(-0.5); }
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
    acts.Idle?.setEffectiveWeight(1); for (const k of ['Walk', 'Run', 'Jump', 'Swim', 'RunStop', 'RunHurt']) acts[k]?.setEffectiveWeight(0); if (moveState.name) acts['M_' + moveState.name]?.setEffectiveWeight(0);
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
    if (player.drive) { player.drive.body.updateMatrixWorld(true); tmp.copy(SEAT).applyMatrix4(player.drive.body.matrixWorld); tmp.y += 0.76; }
    cam.tgt.lerp(tmp, 1 - Math.exp(-(player.sit || player.drive ? 30 : 20) * dt));
    const cp = Math.cos(cam.pitch);
    _dir.set(-Math.sin(cam.yaw) * cp, -Math.sin(cam.pitch), -Math.cos(cam.yaw) * cp);
    camera.position.copy(cam.tgt);
    camera.lookAt(_dir.add(cam.tgt));
    shake(camera, dt);
    return;
  }
  if (player.drive ? player.drive.speed > 1 && clockT - cam.lastInput > 1.2 : player.speed > 1 && clockT - cam.lastInput > 2.5) { let d = player.yaw + Math.PI - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); cam.yaw += d * (1 - Math.exp(-(player.drive ? 2.2 : 0.8) * dt)); }
  tmp.copy(player.pos); tmp.y += player.mount ? 2.45 : player.drive ? 2.0 : player.sit ? 1.1 : 1.55;
  cam.tgt.lerp(tmp, 1 - Math.exp(-14 * dt));
  const cp = Math.cos(cam.pitch), dist = cam.dist + (player.mount ? 1.8 : player.drive ? 3.2 : 0);
  camera.position.set(cam.tgt.x + Math.sin(cam.yaw) * cp * dist, cam.tgt.y + Math.sin(cam.pitch) * dist, cam.tgt.z + Math.cos(cam.yaw) * cp * dist);
  const gh = hAt(camera.position.x, camera.position.z) + 0.4; if (camera.position.y < gh) camera.position.y = gh;
  // look slightly over the shoulder for a more cinematic framing
  camera.lookAt(cam.tgt);
  shake(camera, dt);
}
// a blow or a crash jolts the view for a moment
function shake(camera, dt) {
  if (!(cam.shake > 0.005)) return;
  const k = cam.shake * cam.shake * 0.06; camera.rotateX((Math.random() - 0.5) * k); camera.rotateY((Math.random() - 0.5) * k);
  cam.shake = Math.max(0, cam.shake - dt * 2.5);
}

export function teleport(x, z, lx, lz) {
  if (player.drive) leaveJeep(player);   // (the jeep stays where it was)
  if (player.sit) { player.sit = null; cam.fpv = sitFpv; }   // (off the bench: you stand at the new place)
  player.pos.set(x, hAt(x, z), z); player.vy = 0; player.speed = 0;
  if (player.mount) player.mount.pos.copy(player.pos);
  if (lx != null) { player.yaw = Math.atan2(lx - x, lz - z); cam.yaw = player.yaw + Math.PI; }
  cam.tgt.copy(player.pos).y += 1.55;
  if (model) model.position.copy(player.pos);
}
export const look = (dx, dy, k, t) => { if (player.sit) k *= 0.7; cam.yaw -= dx * k; cam.pitch = clamp(cam.pitch + dy * k, cam.fpv ? -1.3 : -0.5, cam.fpv ? 1.35 : 1.25); cam.lastInput = t; };
export function toggleView() { cam.fpv = !cam.fpv; if (!cam.fpv) cam.pitch = clamp(cam.pitch, -0.5, 1.25); return cam.fpv; }
