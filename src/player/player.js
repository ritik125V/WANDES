// Third-person character, movement physics and orbit camera.
import { updateCockpit } from '../world/cockpit.js';
import { feel } from '../pad/feel.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clamp, lerp } from '../core/math.js';
import { onFarRoad } from '../world/farRoads.js';
import { hAt, waterAt, mIdx, world, beyond, mask } from '../world/data.js';
import { EDGE, kept } from '../world/outerLand.js';
import { treeColliders, rockCollide, rockFloor, rockClimbScan } from '../world/flora.js';
import { houseCollide, houseFloor, candleLit } from '../world/houses.js';
import { input } from '../ui/input.js';
import { footstep, breath, jumpOff, landing } from '../audio/ambience.js';
import { HALF, M as GRID } from '../world/layout.js';
import { townCollide, townFloor, townVaultScan, townClimbScan, townSolid, townBlocked } from '../world/town.js';
import { rideStep, STIRRUP, setReins } from '../world/animals.js';
import { flyStep, planeSeat, planes } from '../world/planes.js';
import { jeeps, driveStep, jeepCollide, leaveJeep, seatOf, wheelGrip, jeepFoot, jeepPlanes, jeepSide } from '../world/jeeps.js';
import { land } from '../world/landscape.js';
import { loadClips, clipsFor, closeLoop, bend, loadOwnClips, ownClips } from '../world/folk.js';
import { faceRig, updateFace, faceEvery } from '../world/face.js';
import { buildLook, cleanLook, disposeLook, PRESETS, SHAPE_KEYS, wearVest } from './look.js';
import { bodySources } from '../core/bodies.js';
import { BodyLayer, swimPose, airPose, armsPose } from './contact.js';
import { spring, gaitBlend, makeArms, swingArms, clearOf } from './motion.js';
import { shelter, shelterStep } from './shelter.js';
import { moves, bindMoves, hasMove, playMove, stopMove, pauseMove, moveName, moveStep, moveOver } from './moves.js';
import { emit } from '../core/events.js';
import { mode, stepMode, changeTime } from './modes.js';
import { thrownStep, thrownKey, endThrown, lieAs, limbsAs } from './bailout.js';
import { goRound } from '../core/steer.js';
import { placeCamera, cutArm } from '../core/camera.js';
import { Behaviour } from '../characters/behaviour.js';
import { CAST, roleOfLook } from '../characters/cast.js';
import { PROFILES } from '../characters/profiles.js';
const round = { off: 0, side: 0, on: true, yaw: 0 };   // (going round what is in the way: steer.js)
export const roundState = round;

export const player = { carry: null, emote: null, hand: null, vault: null, pos: new THREE.Vector3(-20, 0, 60), vy: 0, yaw: 0, speed: 0, ground: true, dir: new THREE.Vector2(0, 1), stepAcc: 0, swimming: false, mount: null, drive: null, sit: null, busy: null, goto: null, touch: null };
// set by the fight and health code: laid over the clips (pose), a jump taken (jump), a landing at v m/s (land)
export const hooks = { drive: null, pose: null, jump: null, land: null, say: null };   // (say: a short note on screen, like "Too high to climb")
export { hasMove, playMove, stopMove, pauseMove, moveName };   // (moves.js)
export const cam = { yaw: 0, pitch: 0.18, dist: 5.2, tgt: new THREE.Vector3(), lastInput: -10, shake: 0, fpv: false, show: null };
let layer = null, lastMode = 'foot';   // (contact.js: hands on things, feet that stay put, no snapping between poses)
let roots = null;   // the travelling moves' paths (moves-root.json, for this body's build): { vault: { fps, z[], y[] }, ... }
// (walking moves that must be silent while seated, riding or driving)
const SETTLED = ['WalkStyle', 'WalkStart', 'WalkStop', 'WalkHill', 'WalkHurt', 'TurnL', 'TurnR', 'TurnL180', 'TurnR180'];
// whoever is played may have a way of moving of their own (characters/profiles.js): laid over the clips, and a few numbers of the
// walk. None (a wanderer of one's own making): exactly as it was
let be = null, ways = null; const BE = { speed: 0, ground: true, seated: false, busy: 0, talk: 0, still: false, effort: 0, noFeet: false, level: 0, watch: false, context: { rain: 0, cold: 0 } };
export const behaviour = () => be;
export const playerContext = BE.context;   // (the weather on him: main.js)
let face = null, faceN = 0, faceT = 0, gaitRoots = null, model, mixer, acts = {}, faceOffset = Math.PI, legs = null, hipH = 0.94, sitHip = 0, rig = 'mixamo', jumpW = 0, sceneRef = null, gait = {}, body = {};
// a seated pose for riding, laid over whatever the legs were doing: thigh forward and out, knee bent
export const RIDE = { thigh: -1.35, spread: 0.42, knee: 1.55, drop: 0.98 };

// The wanderer: your own, a person put together in the menu (localStorage 'wl-look'). (The Soldier of the three.js
// examples is gone: only real people walk these hills. A saved 'soldier' becomes a wanderer.)
export const character = { id: 'custom', look: cleanLook(null) };
try {
  const saved = localStorage.getItem('wl-look'), c = localStorage.getItem('wl-char');
  if (saved) character.look = cleanLook(JSON.parse(saved));
  else if (c && c !== 'soldier' && c !== 'custom') {   // one of the six hikers picked before: start from them, as they were
    const p = PRESETS.find(p => p.outfit === c); if (p) character.look = cleanLook({ ...p, top: null, hat: 'cap', hatCol: '#24364f', pack: '#2f5d8a' });
  }
} catch (e) { }
const save = () => { try { localStorage.setItem('wl-char', character.id); localStorage.setItem('wl-look', JSON.stringify(character.look)); } catch (e) { } };
// the people about should not wear your face or your clothes
export const playerBodies = () => [character.look.outfit, character.look.face];

async function loadWanderer(look, onProgress) {
  const json = f => fetch(import.meta.env.BASE_URL + 'assets/people/' + f).then(r => r.ok ? r.json() : null).catch(() => null);
  const role = roleOfLook(look), who = role ? CAST[role] : null;
  const [clips, b, rj, gj, own] = await Promise.all([loadClips(), buildLook(look), json('moves-root.json'), json('gaits.json'), who?.clips ? loadOwnClips(who.clips) : null]); onProgress?.(1);
  const profile = who ? PROFILES[who.profile] : null, c = ownClips(clipsFor(clips, b.body), own, profile, b.body);
  const anims = [Object.assign(c.idle.clone(), { name: 'Idle' }), Object.assign(c.walk.clone(), { name: 'Walk' }), Object.assign((c.run || c.sprint).clone(), { name: 'Run' }),
    // (the sprint only once you are sprinting: played slowed down at an ordinary run's pace it looked mechanical)
    ...(c.sprint && c.run ? [Object.assign(c.sprint.clone(), { name: 'Sprint' })] : []),
    Object.assign(c.walkSlow.clone(), { name: 'WalkSlow' }), Object.assign(c.look.clone(), { name: 'Look' }),
    ...(c.sit ? [Object.assign(c.sit.clone(), { name: 'Sit' })] : []),
    ...(c.jog ? [Object.assign(c.jog.clone(), { name: 'Jog' })] : []),   // (a jog between walk and run, when downloaded)
    ...(c.runStop ? [Object.assign(c.runStop.clone(), { name: 'RunStop' }), Object.assign(c.runHurt.clone(), { name: 'RunHurt' })] : []),
    // setting off, coming to a stop, stepping round on the spot, uphill, hurt
    ...[['walkStart', 'WalkStart'], ['walkStop', 'WalkStop'], ['walkHill', 'WalkHill'], ['walkHurt', 'WalkHurt'], ...(profile?.move.style ? [[profile.move.style[0], 'WalkStyle']] : []), ['turnL90', 'TurnL'], ['turnR90', 'TurnR'], ['turnL180', 'TurnL180'], ['turnR180', 'TurnR180']]
      .filter(([k]) => c[k]).map(([k, name]) => Object.assign(c[k].clone(), { name, yaw: c[k].yaw })),
    // the moves (motion capture: punches, being hit, falling, getting up), played one at a time over the rest
    ...['punchCross', 'punchHook', 'hitHead', 'hitBody', 'knockedOut', 'getUp', 'dodge', 'vault', 'climb', 'jump', 'jumpRun', 'land', 'fall', ...Object.keys(c).filter(k => /^em[A-Z]/.test(k))].filter(n => c[n]).map(n => Object.assign(c[n].clone(), { name: 'M_' + n })),
    ...(!c.emWave && c.wave ? [Object.assign(c.wave.clone(), { name: 'M_emWave' })] : [])];   // (a wave even before any Mixamo emotes)
  return { profile, gaitRoots: gj?.[b.body.info?.g || 'm'] || null, roots: rj?.[b.body.info?.g || 'm'] || null, root: b.root, anims, face: 0, rig: 'biped', swim: Object.assign(c.idle.clone(), { name: 'Swim' }), apply: b.apply, look: b.look };
}
let current = null;   // what the body on screen was built from
export async function loadCharacter(scene, onProgress) {
  sceneRef = scene;
  let m = null;
  m = await loadWanderer(character.look, onProgress).catch(e => { console.warn('character: could not build', e); return null; });
  // (that look would not build, a saved one from an older version: the default wanderer instead)
  if (!m) { character.look = cleanLook(null); save(); m = await loadWanderer(character.look, onProgress); }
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
      const m = await loadWanderer(look).catch(e => { console.warn(e); return null; });
      if (m && !queued) swapModel(m); else if (m && m.rig === 'biped') disposeLook(m.root);
    } while (queued);
    building = null;
  })();
  return building;
}
// (only 'custom' now: kept for the wardrobe and the test page)
export async function setCharacter(id) {
  if (id !== 'custom' || id === character.id) return;
  character.id = id; save(); await rebuild();
}
// a new look for your wanderer: colours change in place, anything else builds a new body
/** the steel vest: bought, or shot to pieces */
export const dressVest = () => wearVest(model);
export async function setLook(look, keep = true) {   // (keep false: worn for now, the story's; what the wardrobe holds stays as it was)
  const prev = character.look; character.look = cleanLook(look); if (keep) save();
  if (character.id !== 'custom') return;
  if (current?.apply && !building && SHAPE_KEYS.every(k => prev[k] === character.look[k]) && current.look && SHAPE_KEYS.every(k => current.look[k] === character.look[k])) { current.apply(character.look); current.look = character.look; return; }
  await rebuild();
}
function useModel(m) {
  model = m.root; faceOffset = m.face; rig = m.rig; roots = m.roots || null; gaitRoots = m.gaitRoots || null; acts = {}; legs = null; hipH = 0.94;
  if (rig === 'mixamo') {   // normalise to 1.78 m tall
    const box = new THREE.Box3().setFromObject(model), h = box.max.y - box.min.y;
    if (h > 0.5 && Math.abs(h - 1.78) > 0.2) model.scale.multiplyScalar(1.78 / h);
  }
  model.traverse(o => { if (o.isMesh) { o.castShadow = o.userData.worn ? o.castShadow : !o.userData.noShadow; o.receiveShadow = true; o.frustumCulled = false; if (o.material && rig === 'mixamo') { o.material.envMapIntensity = 0.8; candleLit(o.material); } } });
  model.name = 'character'; sceneRef.add(model);
  mixer = new THREE.AnimationMixer(model);
  const find = re => m.anims.find(c => re.test(c.name));
  sitHip = 0; const sc = m.anims.find(c => c.name === 'Sit'), st = sc?.tracks.find(t => /^Bip01\.position$/.test(t.name)); if (st) sitHip = st.values[1];
  // (Jump: a looping in-air clip, only on the Soldier. The wanderer's motion-capture jump is M_jump: matching it
  // here once switched the whole run off the moment the feet left the ground, the "robot" running jump)
  const plain = re => m.anims.find(c => re.test(c.name) && !/^M_/.test(c.name));
  const map = { Sit: sc, Jog: plain(/^Jog$/), Idle: plain(/idle/i), Walk: plain(/^walk$/i) || plain(/walk/i), Run: plain(/^run$/i) || plain(/run/i), Jump: plain(/jump/i), Swim: m.swim || find(/swim/i), WalkSlow: find(/^walkslow$/i), Look: find(/^look$/i), RunStop: find(/^RunStop$/), RunHurt: find(/^RunHurt$/), Sprint: find(/^Sprint$/) };
  for (const n of SETTLED) { const c = m.anims.find(c => c.name === n); if (c) map[n] = c; }
  const bone = re => { let b = null; model.traverse(o => { if (!b && o.isBone && re.test(o.name)) b = o; }); return b; };
  legs = rig === 'biped' ? { L: [bone(/L_Thigh$/), bone(/L_Calf$/)], R: [bone(/R_Thigh$/), bone(/R_Calf$/)] }
    : { L: [bone(/^(mixamorig:?)?LeftUpLeg$/), bone(/^(mixamorig:?)?LeftLeg$/)], R: [bone(/^(mixamorig:?)?RightUpLeg$/), bone(/^(mixamorig:?)?RightLeg$/)] };
  if (!legs.L[0] || !legs.R[0]) legs = null;
  if (legs) { model.updateMatrixWorld(true); const v = new THREE.Vector3(); legs.L[0].getWorldPosition(v); if (v.y > 0.5 && v.y < 1.3) hipH = v.y; }
  // the bones the motion is shaped with, and the gaits measured from the clips (before any of them plays)
  body = { arms: { L: [bone(/L_UpperArm$|^(mixamorig:?)?LeftArm$/), bone(/L_Forearm$|^(mixamorig:?)?LeftForeArm$/)], R: [bone(/R_UpperArm$|^(mixamorig:?)?RightArm$/), bone(/R_Forearm$|^(mixamorig:?)?RightForeArm$/)] }, feet: [bone(/L_Foot$|^(mixamorig:?)?LeftFoot$/), bone(/R_Foot$|^(mixamorig:?)?RightFoot$/)], spine: bone(/Spine1$|^(mixamorig:?)?Spine1$/), head: bone(/Head$/) };
  gait = {}; for (const k of ['WalkSlow', 'Walk', 'Jog', 'Run', 'Sprint', 'WalkHill', 'WalkHurt', 'WalkStyle']) if (map[k]) gait[k] = measureGait(rig === 'biped' ? closeLoop(map[k]) : map[k]);
  step = {}; for (const k of ['WalkStart', 'WalkStop']) if (map[k] && gaitRoots?.[k[0].toLowerCase() + k.slice(1)] && body.feet[0] && body.feet[1]) step[k] = measureStep(map[k], gaitRoots[k[0].toLowerCase() + k.slice(1)].z);
  model.rotation.order = 'YXZ'; face = faceRig(model); layer = rig === 'biped' ? new BodyLayer(model) : null; if (layer && !layer.ok) layer = null;
  ways = m.profile?.move || null; be = layer ? new Behaviour(model, m.profile || 'neutral') : null; if (be && !be.ok) be = null;   // (the wanderer of free roam walks at his own pace, but breathes, shifts his weight and has living hands too)
  ANCHOR.Walk = ways?.walk || WALK_SPEED; ANCHOR.Run = ways?.run || RUN_SPEED; ANCHOR.Sprint = ANCHOR.Run + 0.85;
  for (const [k, c] of Object.entries(map)) if (c) { acts[k] = mixer.clipAction(c); acts[k].play(); acts[k].setEffectiveWeight(k === 'Idle' ? 1 : 0); }
  for (const c of m.anims) if (/^M_/.test(c.name)) { acts[c.name] = mixer.clipAction(c); acts[c.name].setEffectiveWeight(0); }
  bindMoves(acts, layer);
  if (acts.Look) acts.Look.setLoop(THREE.LoopOnce, 1), acts.Look.clampWhenFinished = true, acts.Look.stop();
  if (acts.RunStop) acts.RunStop.setLoop(THREE.LoopOnce, 1), acts.RunStop.clampWhenFinished = true, acts.RunStop.stop();
  for (const n of ['WalkStart', 'WalkStop', 'TurnL', 'TurnR', 'TurnL180', 'TurnR180']) if (acts[n]) { acts[n].setLoop(THREE.LoopOnce, 1); acts[n].clampWhenFinished = true; acts[n].stop(); }
  one.name = one.last = null; one.w = one.lastW = 0; one.on = false; motion.turning = 0;
  motion.stopT = 0; motion.stopW = 0; motion.hurtW = 0; motion.wasRun = 0;
  motion.lookT = 0; motion.lookW = 0; motion.nextLook = 9 + Math.random() * 8; motion.phase = -1;
}
// A walk or run clip, sampled: how fast the ground goes by under the planted foot (the speed the clip is made
// for, so the feet do not slide), and where in the cycle the left heel strikes (to keep blended gaits in step).
const _fv = new THREE.Vector3();
// where the two feet are through a clip, N + 1 times over (in the body's own space)
function sampleFeet(clip, N) {
  const mx = new THREE.AnimationMixer(model), a = mx.clipAction(clip), L = [], R = []; a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.play();
  for (let i = 0; i <= N; i++) {
    mx.setTime(i / N * clip.duration * 0.9999); model.updateMatrixWorld(true);
    L.push(model.worldToLocal(body.feet[0].getWorldPosition(_fv)).clone()); R.push(model.worldToLocal(body.feet[1].getWorldPosition(_fv)).clone());
  }
  a.stop(); mx.uncacheRoot(model); return { L, R };
}
/* A step taken once: setting off from standing, or coming to a stop (Rocketbox walk_start, walk_stop). z is how far
   the body has come at each 1/30 s of the clip, so the wanderer is moved exactly as the feet push and nothing
   slides. "hits": when each foot comes down, for the sound of it. */
let step = {};
const one = { name: null, t: 0, ts: 1, end: 0, w: 0, on: false, k: 1, last: null, lastW: 0 };
function measureStep(clip, z) {
  const N = Math.round(clip.duration * 30), { L, R } = sampleFeet(clip, N), hits = [], total = z[z.length - 1];
  for (const [side, F] of [[-1, L], [1, R]]) { const lo = Math.min(...F.map(v => v.y)); let up = false; F.forEach((v, i) => { if (v.y - lo > 0.05 / model.scale.y) up = true; else if (up && v.y - lo < 0.02 / model.scale.y) { up = false; hits.push([i / 30, side]); } }); }
  const at = t => { const f = clamp(t * 30, 0, z.length - 1), i = Math.min(f | 0, z.length - 2); return lerp(z[i], z[i + 1], f - i); };
  return { L, R, N, z, total, hits, at, dur: clip.duration, v: t => (at(t + 1 / 30) - at(t - 1 / 30)) * 15, first: z.findIndex(v => v > 0.012) / 30 };
}
// how unlike two moments are, by where the feet are and which way they are going
function feetApart(A, i, B, j, dA, dB) {
  const wrapI = (S, k) => S.loop ? (k + S.N) % S.N : Math.min(S.N, Math.max(0, k)); let c = 0;
  for (const f of ['L', 'R']) {
    const a = A[f][wrapI(A, i)], b = B[f][wrapI(B, j)], a2 = A[f][wrapI(A, i + 1)], b2 = B[f][wrapI(B, j + 1)];
    c += Math.abs(a.z - b.z) + Math.abs(a.y - b.y) + 0.1 * Math.abs((a2.z - a.z) / dA - (b2.z - b.z) / dB);
  }
  return c;
}
const walkFeet = () => ({ L: gait.Walk.L, R: gait.Walk.R, N: 60, loop: true });
const yawAt = (Y, t) => { let i = 0; while (i < Y.t.length - 2 && Y.t[i + 1] < t) i++; return lerp(Y.a[i], Y.a[i + 1], clamp((t - Y.t[i]) / (Y.t[i + 1] - Y.t[i]), 0, 1)); };
function takeStep(name, from, ts, end, k = 1) {
  const a = acts[name]; if (!a) return;
  // (one step straight after another, a turn and then setting off: the first fades as the second comes in)
  if (one.name && one.name !== name) { if (one.last && one.last !== name) acts[one.last]?.stop(); one.last = one.name; one.lastW = one.w; }
  if (one.last === name) one.last = null;
  Object.assign(one, { name, t: from, ts, end, on: true, k, w: one.name === name ? one.w : 0 }); a.reset().play(); a.time = from; a.timeScale = ts;
}
// how fast the body goes this frame if a step has hold of it (null: it does not)
function stepSpeed(dt, mag, run, target) {
  const still = player.speed < 0.15, S = one.on && step[one.name], free = player.ground && !player.swimming && !player.vault && !player.emote && !moveName() && !cam.fpv && motion.stopT <= 0;
  motion.stillT = still && player.ground ? (motion.stillT || 0) + dt : 0;
  if (S) {
    const off = !free || (one.name === 'WalkStart' ? mag < 0.3 || run : mag > 0.3) || motion.turning;
    one.t += dt * one.ts;
    if (off) one.on = false;
    else if (one.t >= one.end) {   // set off: into the walk at the moment of it that has the feet where they are now
      if (one.name === 'WalkStart' && acts.Walk && gait.Walk) {
        const W = walkFeet(), D = gait.Walk.dur; let bi = 0, bc = 1e9;
        for (let i = 0; i < 60; i++) { const c = feetApart(S, Math.round(one.t * 30) - 1, W, i, 1 / 30, D / 60); if (c < bc) { bc = c; bi = i; } }
        acts.Walk.time = bi / 60 * D; motion.phase = -1;
      }
      one.on = false;
    } else return Math.max(0, S.v(one.t)) * one.ts * one.k;
    return null;
  }
  if (!free || motion.turning) return null;
  if (mag > 0.5 && !run && motion.stillT > 0.2 && step.WalkStart && !player.limp) {
    const W = step.WalkStart; takeStep('WalkStart', W.first, 1.6, W.dur - 0.06, clamp(target / ANCHOR.Walk, 0.5, 1)); return 0;
  }
  if (mag < 0.01 && player.speed > 0.75 && player.speed < 1.75 && step.WalkStop && acts.Walk && gait.Walk && !player.limp) {
    // coming to a stop: from the moment of the stop whose feet are nearest to where yours are, a step or less to go
    const S2 = step.WalkStop, W = walkFeet(), i = Math.round(acts.Walk.time / gait.Walk.dur * 60); let bt = -1, bc = 1e9;
    for (let j = 0; j < S2.N; j++) {
      const t = j / 30, left = S2.total - S2.at(t); if (left > 0.8 || left < 0.14) continue;
      const c = feetApart(W, i, S2, j, gait.Walk.dur / 60, 1 / 30) + left * 0.15; if (c < bc) { bc = c; bt = t; }
    }
    if (bt >= 0) {
      let end = bt; while (end < S2.dur && S2.total - S2.at(end) > 0.015) end += 1 / 30;
      takeStep('WalkStop', bt, 1.2, Math.min(S2.dur, end + 0.35), clamp(player.speed / Math.max(0.4, S2.v(bt) * 1.2), 0.5, 1.2)); return Math.min(player.speed, S2.v(bt) * 1.2);
    }
  }
  return null;
}
function measureGait(clip) {
  const [fl, fr] = body.feet, D = clip.duration, N = 60;
  if (!fl || !fr) return { speed: /run/i.test(clip.name) ? 3.6 : /slow/i.test(clip.name) ? 0.9 : 1.4, contact: 0 };
  const mx = new THREE.AnimationMixer(model), a = mx.clipAction(clip); a.play();
  a.stop(); mx.uncacheRoot(model);
  const { L, R } = sampleFeet(clip, N);
  const sc = model.scale.x, minY = Math.min(...L.map(v => v.y), ...R.map(v => v.y)), sp = [];
  let back = 0;
  for (let i = 0; i < N; i++) {
    const low = L[i].y < R[i].y ? L : R, v = low[i + 1].z - low[i].z;
    if (low[i].y - minY < 0.04 / sc) { sp.push(Math.abs(v) / (D / N) * sc); back += v; }
  }
  sp.sort((x, y) => x - y);
  const speed = sp.length ? sp[sp.length >> 1] : 1.4, fwdSign = back > 0 ? -1 : 1;   // the planted foot goes backwards
  let best = 0; for (let i = 0; i < N; i++) if (L[i].z * fwdSign > L[best].z * fwdSign) best = i;   // the heel strikes at its furthest reach
  const zs = L.map(v => v.z); return { L, R, speed: clamp(speed, 0.5, 6), contact: best / N, dur: D, reach: (Math.max(...zs) - Math.min(...zs)) * sc };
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
// how steep the ground round the body may rise before it is a face that stops you (rise per metre out from the
// middle: 1.35 is about 53 degrees, as steep as a person walks up). It was a flat 0.55 m at any distance, which let
// a 65 degree face stand inside the body: on the treks the legs went into the rock.
const FACE = 1.35;
function penAt(x, z, y, onGround) {
  const feet = (onGround ? hAt(x, z) : y) + FACE * 0.3; let pen = 0;
  for (const [cx, cz] of RING) pen = Math.max(pen, hAt(x + cx * 0.3, z + cz * 0.3) - feet);
  return pen;
}
function groundBody(p, ox, oz) {
  // standing on the ground: the ground at each spot is where the feet would be (walking off a drop puts
  // them at its foot, not in the air); on a step, a deck or in a jump, the feet stay where they are
  const onGround = p.y <= hAt(ox, oz) + 0.25, pen0 = penAt(ox, oz, p.y, onGround);
  const base = onGround ? hAt(p.x, p.z) : p.y;
  let px = 0, pz = 0, depth = 0;
  for (const r of [0.25, 0.4]) for (const [cx, cz] of RING) {
    const over = hAt(p.x + cx * r, p.z + cz * r) - (base + FACE * r);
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
  const onPath = !beyond(p.x, p.z) && land.path && land.path[mIdx(p.x, p.z)] > 140;
  const pen1 = penAt(p.x, p.z, p.y, onGround);
  // (only a step that goes further in: on an even steep slope every spot is as far in as the last, and the old
  // test, "no better than before", froze you there in every direction, even downhill)
  if (!onPath && pen1 > 0 && pen1 > pen0 + 0.01) { p.x = ox; p.z = oz; }
}
// Over a wall: Space while heading into a wall, rail or fence up to chest height vaults it (a hand on top, legs
// swung over); up to a little over head height, climbs over. Refused if the far side drops away (a road's edge
// over the valley) or there is no room to land.
const VAULT = { low: 0.3, hop: 0.55, vault: 1.05, climb: 2.2, deep: 1.4 };
/* ---- over an obstacle, with the motion capture: each move's own path (where its hips went, how high its feet
   were; saved by retarget-mixamo.mjs) is followed by the body, stretched to the obstacle in front: its distance,
   its height, its depth and the ground beyond. So the hands come down on the top, the feet clear it, and nothing
   floats. By height: under ~0.55 m a running jump over it; to ~1.05 m (about the waist) a vault, a hand on the
   top; higher, up to ~2.2 m, hands on the edge, pulled up into a crouch on top, then down the other side (or on,
   when the ground beyond is as high: a terrace). ---- */
// the moments of each clip (s), read off its path: when to start (the run before it is the game's own run), the
// point the obstacle is matched to, and when to hand back to the run
const MOVE = {
  // (z: metres along the clip's floor from where its hips began; read off the feet and hands, not the hips: a
  // vault's feet lead the hips by up to 0.9 m)
  hop: { clip: 'jumpRun', t0: 0.02, t1: 0.82, apex: 0.3, over: 1.0, land: 0.6, speed: 3.31 },   // our own too; feet highest over z 1.0
  vault: { clip: 'vault', t0: 0, t1: 0.9, over: 1.32, reach: 0.6, top: 0.9, up: 0.46, land: 0.74, speed: 3.42 },   // our own (scripts/own-moves.mjs): over: where the hand is planted; reach: how deep a top it is made for
  climb: { clip: 'climb', t0: 0, t1: 1.13, face: 0.42 },   // toes at the wall's foot
};
const at = (R, arr, t) => { const f = clamp(t * R.fps, 0, arr.length - 1), i = Math.floor(f), j = Math.min(arr.length - 1, i + 1); return lerp(arr[i], arr[j], f - i); };
const timeOfZ = (R, z) => { for (let i = 1; i < R.z.length; i++) if (R.z[i] >= z) return (i - 1 + (z - R.z[i - 1]) / Math.max(1e-4, R.z[i] - R.z[i - 1])) / R.fps; return (R.z.length - 1) / R.fps; };
function startMove(kind, v, y, lg, lx, lz, dx, dz) {
  const M = MOVE[kind], R = roots?.[M.clip]; if (!R || !acts['M_' + M.clip]) return false;
  const h = v.top - y, sp = Math.max(player.speed, 1.2), V = { kind, M, R, y0: y, top: v.top, lg, x0: player.pos.x, z0: player.pos.z, dx, dz, x1: lx, z1: lz, runSpeed: player.speed, side: 1, enter: v.enter, exitAt: v.exit, rock: v.rock };
  let t0 = M.t0;
  if (kind === 'hop') {
    // the top of the arc over the middle of the obstacle; feet clear its top by ~15 cm
    const mid = (v.enter + v.exit) / 2, za = M.over;
    V.ts = clamp(sp / M.speed, 0.8, 1.5); V.sy = Math.max(0.35, (h + 0.15) / Math.max(...R.y));
    V.sx = Math.min(1, Math.max(0.55, mid / Math.max(0.1, za - at(R, R.z, t0)))); V.zA = za; V.a = mid;
    V.along = z => V.a + (z - V.zA) * V.sx;
    V.blendFrom = M.apex; V.blendTo = M.land;
  } else if (kind === 'vault') {
    // its hand comes down on the middle of the top; the whole flight stretched for a deep one, so he never slows over it
    V.ts = clamp(sp / M.speed, 0.85, 1.3); V.sy = (h + 0.06) / M.top; const mid = (v.enter + v.exit) / 2, long = clamp(1 + (v.exit - v.enter - M.reach) * 0.45, 0.92, 1.4);
    V.along = z => mid + (z - M.over) * long;
    V.blendFrom = M.up; V.blendTo = M.land;
  } else {
    // a climb: standing at the wall, hands on the edge; a high wall is reached with a spring up into the hang
    const yEnd = R.y[R.y.length - 1]; V.ts = 1.05; V.lift = Math.max(0, h - yEnd - 0.08); V.sy = (h - V.lift) / yEnd;
    V.along = z => v.enter - M.face + z;
    V.blendFrom = 0; V.blendTo = 0;
    V.after = lg >= v.top - 0.4 ? 'on' : 'drop'; V.edge = v.exit + 0.35;
  }
  // too close already to begin where the clip begins: start it further on (the run there is behind us)
  while (V.along(at(R, R.z, t0)) < 0 && t0 < (M.land ?? M.t1) - 0.1) t0 += 1 / R.fps;
  V.shift = Math.min(0, V.along(at(R, R.z, t0)));   // (still short: close the gap over the move)
  V.t0 = t0; V.runD = Math.max(0, V.along(at(R, R.z, t0)));
  // (in the air already, the first press of a double Space: it goes on as it was going, no dropping back to the ground)
  V.air = Math.max(0, player.pos.y - y); V.airV = V.air > 0.01 ? player.vy : 0;
  V.runEnd = kind === 'climb' ? Math.min(sp, 1.3) : sp;   // (up to a wall to be climbed: slowing into it)
  V.runT = 2 * V.runD / (sp + V.runEnd); V.runSpeed = sp; V.t = -V.runT; V.dur = (M.t1 - t0) / V.ts;
  // (something else just beyond, a counter behind a bench: the landing stops short of it)
  if (kind !== 'climb') for (let q = v.exit + 0.3; q < v.exit + 2.4; q += 0.08) if (townBlocked(player.pos.x + dx * q, player.pos.z + dz * q, lg)) { V.most = Math.max(v.exit + 0.25, q - (kind === 'hop' ? 0.4 : 0.08)); break; }
  player.vault = V; player.vy = 0;
  return true;
}
// How far the body itself must stand back: begun close to a wall, the clip's legs swing where the wall already is, and no lift
// of the leg makes room for that. The deepest of the knees, ankles, toes and hips in the face as last drawn (the shortest way
// out, back or up), followed at a stepping pace; let go of as they rise over the top.
const BACK = { most: 0.34, out: 3.2, home: 1.1 };
function standBack(V, dt) {
  if (globalThis.LAB?.noBack || V.rock || V.kind !== 'climb' || !layer?.ok) return 0; let need = -1;
  if (V.t < V.dur && !V.landed) for (const s of ['L', 'R']) for (const [b, r] of [[layer.leg[s][0], 0.1], [layer.leg[s][1], 0.055], [layer.leg[s][2], 0.05], [layer.toe[s], 0.03]]) {
    if (!b) continue; _h.setFromMatrixPosition(b.matrixWorld); const d = (_h.x - V.x0) * V.dx + (_h.z - V.z0) * V.dz + r - V.enter, up = V.top - _h.y + r * 0.5, on = V.exitAt - (V.enter + d - r);
    if (up > 0 && on > 0) need = Math.max(need, Math.min(d, up * 2));   // (near the top the leg is lifted over instead)
  }
  const was = V.back || 0, want = clamp(was + need, 0, BACK.most); V.back = was + clamp(want - was, -BACK.home * dt, BACK.out * dt); return V.back;
}
function moveAlong(dt) {
  const V = player.vault, R = V.R, M = V.M; V.t += dt;
  const back = standBack(V, dt), put = (d, y) => { d -= back; if (V.most != null) d = Math.min(d, V.most); player.pos.x = V.x0 + V.dx * d; player.pos.z = V.z0 + V.dz * d; player.pos.y = y; };
  if (V.t < 0) {   // the run up to it: the run goes on, on the ground
    const q = V.t + V.runT, a = (V.runEnd - V.runSpeed) / Math.max(V.runT, 1e-3), up = Math.max(0, V.air + V.airV * q - 10.5 * q * q); V.up = up; V.upV = up > 0 ? V.airV - 21 * q : 0;
    put(V.runSpeed * q + a * q * q / 2, Math.max(V.y0, hAt(player.pos.x, player.pos.z)) + up); player.ground = up <= 0; player.speed = V.runSpeed + a * q; V.v = player.speed;
    if (up <= 0 && moveName()) stopMove();   // (down from the first press's jump: the run again, till the wall)
  } else if (V.t < V.dur) {
    if (!V.started) { V.started = true; playMove(M.clip, V.t0, V.ts, V.dur + 0.15); jumpOff('rock'); hooks.jump?.(); }
    // (where the clip says, less what was missing at the start, made up over the move)
    const ct = V.t0 + V.t * V.ts, along = (t, ct) => V.along(at(R, R.z, ct)) - V.shift * (1 - t / V.dur) - (V.kind === 'climb' && V.top - V.y0 > 1.9 ? 0.2 * (1 - smooth(0.35, 0.75, ct)) : 0);   // (under an eave: out from it till the head is over the edge)
    // (the run's own speed carried into the clip's, not swapped for it: both the place and the speed run on)
    let d = along(V.t, ct); const T0 = 0.32, h0 = 0.03;
    if (V.dGap === undefined) { const now = (player.pos.x - V.x0) * V.dx + (player.pos.z - V.z0) * V.dz + back, sp0 = V.v ?? V.runSpeed; V.dv = clamp(sp0 - (along(V.t + h0, ct + h0 * V.ts) - d) / h0, -2.5, V.kind === 'climb' ? 1 : 1.4); V.tG = V.t; V.dGap = now + sp0 * dt - d; }
    { const q = (V.t - V.tG) / T0; if (q < 1) d += (V.dGap + (V.dv * T0 + 2 * V.dGap) * q) * (1 - q) * (1 - q); }
    const bl = V.blendTo > V.blendFrom ? smooth(V.blendFrom, V.blendTo, ct) : 0;
    let y = V.y0 + at(R, R.y, ct) * V.sy + (V.lg - V.y0) * bl;
    if (V.kind === 'climb') y = V.y0 + V.lift * smooth(0, 0.3 + 0.25 * V.lift, ct) + at(R, R.y, ct) * V.sy;   // (a high wall: a longer spring up to the edge)
    if (V.rock) { const q = d + 0.12, f = rockFloor(V.x0 + V.dx * q, V.z0 + V.dz * q, 1e3) ?? V.y0; y = lerp(y, Math.min(y, Math.max(V.y0, f)), smooth(0.2, 0.6, ct)); }   // (a rock is not a box: up its side, not hung in the air at the height of its peak)
    // (T16 F4: begun late, the clip's first frame can be half a metre up already: ease into its height over 0.18 s,
    // from the ground where the feet are, instead of jumping there in one frame)
    if (V.yOff === undefined) { V.yOff = player.pos.y - y; V.yV = V.up > 0 ? V.upV : V.runT > 0 ? 0 : V.airV; }
    { const q = (V.t - V.tG) / 0.2; if (q < 1) y += (V.yOff + (V.yV * 0.2 + 2 * V.yOff) * q) * (1 - q) * (1 - q); }
    if (V.dWas != null) V.v = (d - V.dWas) / Math.max(dt, 1e-3); V.dWas = d;
    put(d, y); player.ground = true; player.speed = 0;
    if (!V.landed && V.M.land && ct >= V.M.land) { V.landed = true; landing('rock', 4); motion.dip = 0.15; }
  } else if (V.kind === 'climb') {   // crouched on top: on to the far edge, then down (or on, onto a terrace)
    const k = clamp((V.t - V.dur) / 0.4, 0, 1), d0 = V.along(at(R, R.z, M.t1));
    if (V.after === 'on') { const d1 = lerp(d0, Math.hypot(V.x1 - V.x0, V.z1 - V.z0), k), f = V.rock ? rockFloor(V.x0 + V.dx * d1, V.z0 + V.dz * d1, 1e3) : null; put(d1, f != null ? lerp(V.yEnd ??= player.pos.y, f, smooth(0, 1, k)) : lerp(V.top, V.lg, k)); if (k >= 1) endMove(V.still ? 0 : 1.0); }
    else { put(lerp(d0, V.edge, k), V.top); if (k >= 1) { endMove(1.2); player.ground = false; player.vy = 0.5; } }   // (stepped off the edge: falls)
  } else { endMove(V.kind === 'climb' ? 1.2 : clamp(V.v || 0, 1.4, Math.max(1.4, V.runSpeed))); stopMove(); matchStride(); }
  if (model) animate(dt, 'rock', player.pos.y);
}
// out of a move and into a run or a walk: at the moment of the stride whose feet are nearest to where these are
function matchStride() {
  const n = player.speed > 2.2 ? 'Run' : 'Walk', G = gait[n]; if (!G?.L || !model || !body.feet?.[0]) return; model.updateMatrixWorld(true);
  // (where each foot is, and which way it is going: by place alone a leg on its way down could be handed to one kicking up)
  const F = [0, 1].map(i => model.worldToLocal(body.feet[i].getWorldPosition(new THREE.Vector3()))), was = motion.feetWas, V = was && motion.feetDt > 0 ? F.map((f, i) => f.clone().sub(was[i]).divideScalar(motion.feetDt).clampLength(0, 8)) : null;
  const at = (A, i) => A[(i + 60) % 60], rate = 30 / G.dur, d = new THREE.Vector3(); let bi = 0, bc = 1e9;
  for (let i = 0; i < 60; i++) {
    let c = 0; [G.L, G.R].forEach((A, k) => { c += F[k].distanceTo(A[i]); if (V) c += 0.07 * d.subVectors(at(A, i + 1), at(A, i - 1)).multiplyScalar(rate).distanceTo(V[k]); });
    if (c < bc) { bc = c; bi = i; }
  }
  for (const m of ['Walk', 'WalkSlow', 'Jog', 'Run', 'Sprint']) if (acts[m] && gait[m]) acts[m].time = (((bi / 60 - G.contact + gait[m].contact) % 1 + 1) % 1) * acts[m].getClip().duration;
  motion.phase = -1;
}
function endMove(speed) { const V = player.vault; player.vault = null; player.vy = 0; player.ground = true; player.speed = speed; if (V.kind !== 'climb' || V.after === 'on') player.pos.y = Math.max(player.pos.y, hAt(player.pos.x, player.pos.z)); }

/* ---- Climbing, on a double press of Space (one press is only ever a jump). It looks straight ahead for a wall, a
   fence, a stall's roof: anything up to 1.7 times the wanderer's height (about 3 m) is climbed. Low, short things
   are gone over (a hop, a vault, a climb over and down); a wide top that can be stood on (a wall, a bench, a roof)
   is climbed onto, and you stand up there. Otherwise a short note says why not: too high, too long, no room. ---- */
const BODY_H = 1.78, MAX_CLIMB = 1.7 * BODY_H;
const say = t => hooks.say?.(t); let edgeT = -99;
const TOE = 0.1;   // (m: half a foot, and it is enough: a wall or a ledge this deep is climbed)
// Where to stand up there: a good step in from the edge where there is room, else as far in as whatever stands behind lets a
// body; { s: how far from here, y: the ground there (its flags), tight }, or null if there is not even half a foot of it.
function footing(x, z, dx, dz, v) {
  const end = v.exit ?? 1e9, want = v.enter + (v.exit == null ? 0.7 : Math.min(0.7, (v.exit - v.enter) / 2)); let last = null, met = false;
  for (let s = v.enter + 0.03; s <= Math.min(end, want + 0.2); s += 0.02) { const px = x + dx * s, pz = z + dz * s; if (townBlocked(px, pz, v.top + 0.15, 0.04)) { met = true; break; } last = s; }
  if (last === null || (met ? last + 0.04 : end) - v.enter < TOE + 0.01) return null;
  const s = met ? Math.min(want, Math.max(v.enter + 0.03, last - 0.24)) : want, f = v.rock ? null : townFloor(x + dx * s, z + dz * s, v.top - 0.1);
  return { s, y: f != null && Math.abs(f - v.top) < 0.3 ? Math.max(f, v.top) : v.top, tight: (met ? last : end) - v.enter < 0.6, most: met ? last - 0.1 : null };
}
// (returns true: climbing; false: refused, with a note; 'none': nothing in reach yet, so a double press made a
// moment early (running up to it, in the air of the first jump) keeps looking until it is)
function tryClimb(surface, y0) {
  if (player.drive || player.mount || player.carry || player.swimming || player.knockedOut) return false;
  const dx = Math.sin(player.yaw), dz = Math.cos(player.yaw), x = player.pos.x, z = player.pos.z;
  const reach = 1.4 + Math.min(player.speed, 6) * 0.15;
  const vt = townClimbScan(x, z, y0, dx, dz, MAX_CLIMB + 0.4, reach, 4, 0.02), vr = rockClimbScan(x, z, y0, dx, dz, reach);
  const v = vr && (!vt || vt.noVault || vr.enter < vt.enter) ? vr : vt;   // (the nearer: a rock or the town's)
  if (!v) {
    // a house's wall (houses have their own walls, not the town's): far too high
    const q = { x: x + dx * 0.9, y: y0, z: z + dz * 0.9 }, q0 = { ...q }; houseCollide(q, 0.27);
    if (Math.hypot(q.x - q0.x, q.z - q0.z) > 0.05) { say('Too high to climb'); return false; }
    return 'none';
  }
  if (v.noVault) { say('Can\u2019t climb this'); return false; }
  const h = v.top - y0;
  if (h < VAULT.low) return 'none';                      // (nothing to climb: the jump goes on)
  if (h > MAX_CLIMB) { say('Too high to climb'); return false; }
  // over it, as a vault does: short (front to back) and no higher than a climb over
  if (v.exit != null && v.exit - v.enter <= VAULT.deep && h <= VAULT.climb && startVault(1, surface, { v, y: y0 })) return true;
  // onto it, to stand on top
  if (!v.stand) { say(v.exit == null || v.exit - v.enter > VAULT.deep ? 'Too long to climb over' : 'Can\u2019t climb this'); return false; }
  const f = footing(x, z, dx, dz, v); if (!f) { say('No room up there'); return false; }
  const lx = x + dx * f.s, lz = z + dz * f.s; v.top = f.y;
  const vv = { rock: v.rock, top: v.top, enter: v.enter, exit: v.exit ?? v.enter + 2 };
  if (startMove('climb', vv, y0, v.top, lx, lz, dx, dz)) { player.vault.still = f.tight; if (f.most != null) player.vault.most = Math.max(f.s, f.most); vaultSide = -vaultSide; return true; }
  // (no motion capture for it: the shaped climb, up and onto the top)
  const approach = Math.max(0, v.enter - 0.5) / 1.5, dur = 1.6 + Math.max(0, h - VAULT.vault) * 0.4 + approach;
  player.vault = { t: 0, dur, x0: x, z0: z, y0, x1: lx, z1: lz, y1: v.top, top: v.top, climb: true, side: vaultSide, lead: approach / dur, runSpeed: 1.5, dx, dz, runD: Math.max(0, v.enter - 0.5) };
  player.vault.clip = hasMove('climb') ? 'climb' : null; if (player.vault.clip) player.vault.clipAt = approach;
  player.vy = 0; jumpOff(surface); hooks.jump?.();
  return true;
}
// (given: { v, y } from a climb's own look ahead (double Space), from standing or from the air of the first jump)
function startVault(mag, surface, given = null) {
  if (!given && (mag < 0.3 || player.speed < 0.5)) return false;
  if (player.drive || player.mount) return false;
  const dx = Math.sin(player.yaw), dz = Math.cos(player.yaw), y = given ? given.y : player.pos.y;
  // running, Space pressed a stride or two early still vaults: look further ahead the faster you go (the approach
  // steps become part of the vault). Only within a metre, it once jumped instead whenever Space came a little early.
  const reach = player.speed > 3 ? 1.9 : player.speed > 1.2 ? 1.4 : 1.0;
  const v = given ? given.v : townVaultScan(player.pos.x, player.pos.z, y, dx, dz, reach + 1.6, reach); if (!v) return false;
  const h = v.top - y; if (h < VAULT.low || h > VAULT.climb || v.exit - v.enter > VAULT.deep) return false;
  const lx = player.pos.x + dx * (v.exit + 0.45), lz = player.pos.z + dz * (v.exit + 0.45);
  const lgReal = Math.max(hAt(lx, lz), houseFloor(lx, lz, v.top) ?? -1e9);
  // (a climb asked for (double Space) goes over even where the far side drops away, a roadside parapet over the
  // valley: it comes down on the far side at about the height it left, and falls from there)
  const lg = given && lgReal < y - 0.5 ? y - 0.5 : lgReal;
  const terrace = h > VAULT.vault && lg >= v.top - 0.4 && lg <= v.top + 0.3;   // (climbing up onto higher ground)
  if ((!given && lg < y - (h > VAULT.vault ? 3 : 1.8)) || (lg > v.top - 0.2 && !terrace) || townSolid(lx, lz) && townVaultScan(lx - dx * 0.3, lz - dz * 0.3, lg, dx, dz, 0.5)) return false;
  if (waterAt(lx, lz) - lgReal > 1.0 && !given) return false;
  // (T16 F1, F2) a rail or parapet is not crossed where the ground beyond falls away: the whole landing stride is
  // looked at, not just the first half metre (a parapet guards a drop that starts a little past it). And nobody climbs
  // onto a rail: anything thinner than ~35 cm is vaulted (up to 1.2 m) or not crossed at all
  const thin = v.exit - v.enter < 0.35;
  // (up against it and hardly moving there is no run to vault from: over a thing wide enough to stand on, a clamber. A vault
  // begun there put the feet up to 25 cm into the face)
  const clamber = !thin && h > 0.75 && v.enter < 0.75 && player.speed < 1.8 && !globalThis.LAB?.noBack;
  const kind = h < VAULT.hop ? 'hop' : !clamber && (h < VAULT.vault || (thin && h < 1.2)) ? 'vault' : 'climb';
  if (kind === 'climb' && thin && !(given && v.exit - v.enter >= TOE + 0.01)) return false;   // (asked for, by a double Space: over anything half a foot deep)
  // (T16 F3: up onto a terrace only where there is room to stand: a landing inside a house's wall pushed the climber
  // straight back off the edge)
  if (kind === 'climb' && terrace) for (const o2 of [0, 0.35, 0.7]) if (townBlocked(lx + dx * o2, lz + dz * o2, lg)) return false;
  if (kind !== 'climb' && !given) for (const far of [1.2, 2.0, 2.8]) if (hAt(player.pos.x + dx * (v.exit + far), player.pos.z + dz * (v.exit + far)) < y - 1.2) return false;
  // with the motion capture: by height, a running jump over it, a vault, or a climb
  if (startMove(kind, v, y, lg, lx, lz, dx, dz)) { vaultSide = -vaultSide; return true; }
  if (h > 1.35) return false;   // (without it: the shaped vault, for walls up to the chest)
  const climb = false, approach = Math.max(0, v.enter - 0.5) / Math.max(player.speed, 1.5);
  const dur = (climb ? 1.6 + (h - VAULT.vault) * 0.6 : 0.62 + h * 0.22) + approach;
  vaultSide = -vaultSide;   // (the planted hand alternates, as people do)
  player.vault = { t: 0, dur, x0: player.pos.x, z0: player.pos.z, y0: y, x1: lx, z1: lz, y1: lg, top: v.top, climb, hand: v.enter / (v.exit + 0.45), side: vaultSide, lead: approach / dur, runSpeed: player.speed, dx, dz, runD: Math.max(0, v.enter - 0.5) };
  const clip = climb && hasMove('climb') ? 'climb' : hasMove('vault') ? 'vault' : null;
  player.vault.clip = clip; player.vy = 0;
  if (clip) player.vault.clipAt = approach;   // (started in vaulting(), once the run-in is done)
  jumpOff(surface); hooks.jump?.();
  return true;
}
// A side vault, shaped on the body when there is no motion capture for it: run in, plant a hand on the top, swing
// both legs over to the other side with the knees tucked while the body leans over the planted arm, and land.
// (Before, a jump's tuck was simply held over the wall: the body seemed to hang in the air.)
let vaultSide = 1;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function vaultPose(V) {
  if (!body.spine || rig !== 'biped') return;
  const k = clamp((V.t / V.dur - V.lead) / (1 - V.lead), 0, 1);   // (after the run-in)
  const plant = smooth(0, 0.3, k) * (1 - smooth(0.7, 0.95, k)), swing = smooth(0.18, 0.5, k) * (1 - smooth(0.62, 0.95, k)), sd = V.side;
  bend(body.spine, model, 1, 0, 0, 0.42 * plant);             // over the top
  bend(body.spine, model, 0, 0, 1, sd * 0.38 * swing);         // leaning onto the planted arm
  const hand = sd > 0 ? 'L' : 'R', free = sd > 0 ? 'R' : 'L';
  const [hu, hl] = body.arms?.[hand] || [], [fu, fl] = body.arms?.[free] || [];
  if (hu) { bend(hu, model, 1, 0, 0, -1.05 * plant); if (hl) bend(hl, model, 1, 0, 0, 0.1 * plant); }   // reaching down, arm straight
  if (fu) { bend(fu, model, 1, 0, 0, -0.7 * swing); bend(fu, model, 0, 0, 1, (sd > 0 ? -1 : 1) * 0.6 * swing); if (fl) bend(fl, model, 1, 0, 0, -0.6 * swing); }   // up and out, for balance
  for (const side of ['L', 'R']) {
    const [up, low] = legs?.[side] || []; if (!up) continue;
    bend(up, model, 1, 0, 0, -1.25 * swing);                   // knees up
    bend(up, model, 0, 0, 1, -sd * 0.55 * swing);              // both legs swung over to the far side of the hand
    if (low) bend(low, model, 1, 0, 0, 1.45 * swing);
  }
}
function vaulting(dt) {
  if (player.vault.R) return moveAlong(dt);
  const V = player.vault; V.t += dt; const k = Math.min(1, V.t / V.dur);
  if (V.clip && V.clipAt != null && V.t >= V.clipAt) { const d = acts['M_' + V.clip].getClip().duration, len = V.dur - V.clipAt; playMove(V.clip, 0, d / len, len); V.clipAt = null; }
  // the run-in (Space came a stride or two early): still running at the same pace, on the ground
  const kk = V.lead ? clamp((k - V.lead) / (1 - V.lead), 0, 1) : k, inRun = k < V.lead;
  const sx = V.x0 + V.dx * V.runD, sz = V.z0 + V.dz * V.runD;   // (where the hand goes down)
  if (inRun) { const d = Math.min(V.runD, V.runSpeed * V.t); player.pos.x = V.x0 + V.dx * d; player.pos.z = V.z0 + V.dz * d; }
  else {
    // across: the run carried on (no braking), a little slower while the hand takes the weight
    const e = V.climb ? (kk < 0.5 ? 2 * kk * kk : 1 - Math.pow(-2 * kk + 2, 2) / 2) : kk * (1.25 - 0.25 * kk);
    player.pos.x = lerp(sx, V.x1, e); player.pos.z = lerp(sz, V.z1, e);
  }
  if (V.climb) {   // a climb: up onto the top, a moment there, and down
    const peak = V.top + 0.02;
    player.pos.y = inRun ? Math.max(V.y0, hAt(player.pos.x, player.pos.z)) : kk < 0.62 ? lerp(V.y0, peak, Math.sin(kk / 0.62 * Math.PI / 2)) : kk < 0.82 ? peak : lerp(peak, V.y1, Math.pow((kk - 0.82) / 0.18, 1.6));
  } else {
    // a vault is one arc, no stop on top: the hips pass just over the wall, the feet (tucked, swung to the side)
    // well below its top, so it never looks like standing on air; and it comes down as a fall does, quickening
    const peak = Math.max(V.y0 + 0.12, V.top - (V.clip ? 0.1 : 0.42)), pk = 0.42;
    player.pos.y = inRun ? Math.max(V.y0, hAt(player.pos.x, player.pos.z)) : kk < pk ? lerp(V.y0, peak, Math.sin(kk / pk * Math.PI / 2)) : lerp(peak, V.y1, Math.pow((kk - pk) / (1 - pk), 2));
  }
  player.ground = true; player.speed = inRun ? V.runSpeed : 0;   // (the body's shape comes from the clip, or from vaultPose)
  if (k >= 1) { player.vault = null; player.pos.y = V.y1; player.ground = true; player.vy = 0; player.speed = V.climb ? 1.2 : Math.max(1.4, V.runSpeed * 0.75); motion.dip = V.climb ? 0.35 : 0.25; landing('rock', 4); }
  if (model) animate(dt, 'rock', V.y1);
}
let spaceT = -9, climbUntil = 0; const jumpFrom = { t: -9, y: 0 };   // (the last press of Space; where and when the last jump left the ground)
// the clips move on; what was laid over them last frame is taken off first
function tick(dt) { layer?.before(); mixer.update(dt); layer?.clipped(); moveOver(); }
export function updatePlayer(dt, clockT) {
  stepPlayer(dt, clockT); stepMode(player, dt);
  if (layer && model) { if (contactOpts.on) contacts(dt); else { lastMode = modeNow(); layer.t = layer.T; layer.settle(); } }
  if (layer && model && body.feet?.[0]) { motion.feetWas = motion.feetNow; motion.feetDt = dt; motion.feetNow = [0, 1].map(i => model.worldToLocal(body.feet[i].getWorldPosition(new THREE.Vector3()))); }   // (matchStride: how the feet were going)
}
export const contactOpts = { on: true };   // (the lab turns it off, to compare)
export const bodyLayer = () => layer;
const modeNow = () => mode.now;   // (modes.js; read once a frame, below)
let lastHorse = null, lastJeep = null; const lifts = { L: 0, R: 0 };
const _h = new THREE.Vector3(), _h2 = new THREE.Vector3(), _hq = new THREE.Quaternion();
// The legs over a wall or a bench: the clip is made for one height and depth, and on the others a knee or a shin went through
// (up to 18 cm). The thigh is swung up till it clears, then the foot is brought over with it.
const _out = { up: 0, back: 0 }, _hipP = new THREE.Vector3(), _kneeP = new THREE.Vector3(), _footP = new THREE.Vector3();
const CLEAR_RATE = 50, CLEAR_FAST = 16;   // (how soon it follows, 1/s; the most it turns a joint, rad/s)
function clearLegs(V) {
  const box = { enter: V.enter, exit: V.exitAt ?? V.enter + 0.6, top: V.top }, face = V.kind === 'climb', along = p => (p.x - V.x0) * V.dx + (p.z - V.z0) * V.dz;
  for (const s of ['L', 'R']) {
    const [th, ca, ft] = layer.leg[s], raw = [th.quaternion.clone(), ca.quaternion.clone()]; th.getWorldPosition(_hipP); ca.getWorldPosition(_kneeP); ft.getWorldPosition(_footP); const len = _hipP.distanceTo(_kneeP);
    let a = 0; for (const k of face ? [] : [0.4, 0.7, 1]) { _h.lerpVectors(_hipP, _kneeP, k); clearOf(along(_h), _h.y, 0.09 - 0.02 * k, box, face, _out); a = Math.max(a, _out.up / (k * len)); }
    for (const k of face ? [] : [0.35, 0.65]) { _h.lerpVectors(_kneeP, _footP, k); a = Math.max(a, 0.6 * clearOf(along(_h), _h.y, 0.06, box, face, _out).up / len); }
    // (turned about his left-to-right line, as far as the height needs from where the thigh is now; never past the chest)
    
    if (a > 0.01) { const now = Math.asin(clamp((_kneeP.y - _hipP.y) / len, -1, 1)), to = Math.min(0.9, Math.asin(clamp((_kneeP.y - _hipP.y) / len + a, -1, 1))), turn = clamp(to - now, 0, 1.5 * a); if (turn > 0.005) { bend(th, model, 1, 0, 0, -turn); th.updateMatrixWorld(true); } }
    // the shin follows the foot: enough for the sole, and for the middle of the shin
    ft.getWorldPosition(_footP); ca.getWorldPosition(_kneeP); const f = clearOf(along(_footP), _footP.y, 0.1, box, face, _out), back = f.back; let up = f.up;
    for (const k of [0.4, 0.7]) { _h.lerpVectors(_kneeP, _footP, k); up = Math.max(up, clearOf(along(_h), _h.y, 0.06, box, face, _out).up / k); }
    if (up > 0.004 || back > 0.004) { _h.copy(_footP); _h.y += Math.min(up, 0.5); _h.x -= V.dx * back; _h.z -= V.dz * back; layer.step(s, _h.clone()); }
    // (what was added comes and goes over a few frames, twice eased: the limb sets off gently, and a knee that had to turn the other way round does so unseen)
    const E = V['c' + s] ||= [0, 1].map(() => [new THREE.Quaternion(), new THREE.Quaternion()]), e = 1 - Math.exp(-CLEAR_RATE * layer.dt);
    [th, ca].forEach((b, n) => { const [q1, q2] = E[n]; _hq.copy(raw[n]).invert().multiply(b.quaternion); q1.slerp(_hq, e); q2.rotateTowards(q1, Math.min(q2.angleTo(q1) * e, CLEAR_FAST * layer.dt)); b.quaternion.copy(raw[n]).multiply(q2); layer.under.set(b, raw[n]); }); th.updateMatrixWorld(true);
  }
  model.updateMatrixWorld(true);
}
function contacts(dt) {
  const m = modeNow();
  if (m !== lastMode) { const c = changeTime(m) || (m === 'foot' && changeTime(lastMode)); if (c) { layer.carryOver(m === 'foot' ? c[0] * 0.85 : c[0], c[1]); layer.unlock();
      const from = lastMode;
      if (layer.moving && (m === 'sit' || (from === 'sit' && m === 'foot'))) layer.path = { kind: 'sit', back: m === 'foot', first: 'L', ground: p => footGround(p.x, p.z, player.pos.y - 0.1) + 0.1 };   // (the ground, not the seat the foot may be under)
      if (layer.moving && ((m === 'drive' && from === 'foot') || (from === 'drive' && m === 'foot'))) { const j = player.drive || lastJeep; if (j) layer.path = { kind: 'board', back: m === 'foot', first: jeepSide(j, m === 'foot' ? player.pos : layer.pFrom) > 0 ? 'R' : 'L', feet: (s, out) => jeepFoot(j, 0, s, out) }; } }
    if ((m === 'mount' || (m === 'foot' && lastMode === 'mount')) && layer.moving) {   // (which side of the horse: the other leg goes over)
      const h = player.mount || lastHorse; if (h) { const lx = Math.cos(h.yaw), lz = -Math.sin(h.yaw), f = m === 'mount' ? layer.pFrom : player.pos; layer.climb = m === 'mount' ? 1 : -1; layer.over = (f.x - h.pos.x) * lx + (f.z - h.pos.z) * lz > 0 ? 'R' : 'L'; }
    }
    if (player.atOnce) { layer.cut(); player.atOnce = false; }   // (it happened behind closed eyes: no climbing up)
    lastMode = m; }
  if (player.drive) lastJeep = player.drive;
  if (player.mount) lastHorse = player.mount;   // (into a vault the run goes on: a held foot is let go over a few frames, by lock())
  model.updateMatrixWorld(true);
  const T = player.touch;
  if (T) { T.t += dt; if (T.t > T.T || m !== 'foot' || player.speed > 0.6) player.touch = null;
    else if (T.t > 0.6 && !T.low && layer.arm[T.side][0].getWorldPosition(_h2).distanceTo(T.at(_h)) > 0.8) T.t = Math.max(T.t, T.T - 0.4); }   // (a door swung out of reach: let go of it)
  const tk = player.touch ? smooth(0, 0.35, T.t) * (1 - smooth(T.T - 0.4, T.T, T.t)) : 0;
  if (tk > 0 && T.low) { layer.crouch(T.low * tk); bend(body.spine, model, 1, 0, 0, 0.8 * tk); }
  if (shelter.low > 0.01 && m === 'foot' && player.ground) {   // (down low: the hips sunk between the feet, the back bent over the knees, the head up)
    const w = shelter.low, still = 1 - smooth(0.2, 0.9, player.speed), aim = player.aimYaw != null ? 1 : 0; layer.crouch((0.36 + 0.12 * still) * w, -0.1 * w);
    if (body.spine) bend(body.spine, model, 1, 0, 0, (shelter.at ? 0.22 : 0.52) * (1 - 0.7 * aim) * w); if (body.head) bend(body.head, model, 1, 0, 0, -(shelter.at ? 0.12 : 0.38) * (1 - 0.7 * aim) * w);
  }
  const k = layer.blend(dt), settled = layer.moving ? smooth(0.45, 1, k) : 1; model.updateMatrixWorld(true);
  if (m === 'vault' && player.vault.R && player.vault.t > 0) clearLegs(player.vault);
  // no foot under what it stands on: sitting down and getting up, the edge of a slab, the top of a wall gone over
  if (m === 'sit' || (m === 'foot' && player.ground) || (m === 'vault' && player.vault.kind === 'climb')) for (const s of ['L', 'R']) {
    layer.leg[s][2].getWorldPosition(_h);
    if (m === 'foot') {   // (nor swung into a wall or a counter it is up against)
      const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw); let b = 0; while (b < 0.6 && townBlocked(_h.x + fx * (0.2 - b), _h.z + fz * (0.2 - b), player.pos.y, 0)) b += 0.02;
      if (b > 0 && b < 0.6) { _h.x -= fx * b; _h.z -= fz * b; layer.step(s, _h.clone()); layer.leg[s][2].getWorldPosition(_h); }
      if (moves.w * moves.legs >= 0.3) continue;
    }
    const up = player.pos.y + (m === 'foot' ? 0.3 : m === 'sit' ? -0.1 : 0.5), tx = _h.x + Math.sin(player.yaw) * 0.17, tz = _h.z + Math.cos(player.yaw) * 0.17; let g = footGround(_h.x, _h.z, up);
    const g2 = footGround(tx, tz, up), kerb = g2 - g - (hAt(tx, tz) - hAt(_h.x, _h.z)); if (kerb > 0.03) g += kerb;   // (the toes already over a step)
    g += 0.095;
    if (m === 'vault') { const V = player.vault; if (!V.R) continue; const d = (_h.x - V.x0) * V.dx + (_h.z - V.z0) * V.dz; if (d > V.enter - 0.04 && d < V.exitAt + 0.04 && _h.y > V.top - 0.28) g = V.top + 0.1; }
    // (raised no faster than a foot is lifted, and let down the same way: a step's edge once threw it up in one frame)
    const low = g - _h.y, wantUp = low > 0.004 && low < 0.4 ? low * (m === 'vault' ? 1 - smooth(0.12, 0.3, low) : 1) : 0; lifts[s] += clamp(wantUp - lifts[s], -2.5 * dt, 3.5 * dt);
    if (lifts[s] > 0.003) layer.step(s, _h2.set(_h.x, _h.y + lifts[s], _h.z).clone());
    if (m !== 'vault') layer.flat(s, g - 0.095 + 0.02);
  }
  const hand = { L: null, R: null }, want = { L: 0, R: 0 }, fist = { L: 0, R: 0 }; let rate = 10;
  if (m === 'drive') {   // on the rim, at a quarter to three, going round with it
    for (const s of ['L', 'R']) { hand[s] = wheelGrip(player.drive, s, new THREE.Vector3()); want[s] = settled; fist[s] = 0.85 * settled; }
    const B = layer.moving && layer.path?.kind === 'board' ? layer.t / layer.T : 1; rate = 14;
    if (B < 1) { const s = layer.path.first; want[s] = Math.max(want[s], smooth(0.08, 0.3, B) * (1 - smooth(0.72, 1.0, layer.arm[s][0].getWorldPosition(_h2).distanceTo(hand[s])))); fist[s] = 0.85 * want[s]; }   // (getting in: a hand to the wheel first, to pull in by)
    else for (const s of ['L', 'R']) { layer.step(s, jeepFoot(player.drive, 0, s, _h).clone()); layer.aimFoot(s, _h2.set(0, 0.42, 1).transformDirection(player.drive.body.matrixWorld)); }   // (the feet by the pedals, on the floor)
  } else if (m === 'mount') {
    const a = player.mount; _hq.copy(a.tilt);   // (as the saddle is turned)
    const pull = clamp(a.speed / 10, 0, 1), nod = Math.sin(clockOf(a)) * 0.03 * clamp(a.speed / 3, 0, 1);
    const mx = layer.moving && layer.climb > 0 ? layer.t / layer.T : 1, horn = 1 - smooth(0.55, 0.95, mx);   // (getting on: both hands on the saddle, the near foot in its stirrup)
    for (const [s, sg] of [['L', 1], ['R', -1]]) {   // the reins, over the horn of the saddle; the feet in the stirrups
      hand[s] = new THREE.Vector3(sg * 0.075, 0.27, 0.42 + pull * 0.1 + nod).applyQuaternion(_hq).add(a.seat); want[s] = settled; fist[s] = 0.95 * settled;
      if (horn > 0) { hand[s].lerp(_h2.set((layer.over === 'R' ? 1 : -1) * 0.12, 0.12, s === layer.over ? -0.2 : 0.24).applyQuaternion(_hq).add(a.seat), horn); want[s] = smooth(0, 0.3, mx) * lerp(1, 1 - smooth(0.7, 1.0, layer.arm[s][0].getWorldPosition(_h2).distanceTo(hand[s])), horn); fist[s] = lerp(0.95, 0.6, horn) * want[s]; }
      const foot = mx < 1 && s !== layer.over ? smooth(0.02, 0.22, mx) : settled;
      layer.step(s, _h.set(sg * STIRRUP.x, STIRRUP.y + 0.1, STIRRUP.z).applyQuaternion(_hq).add(a.seat).clone(), foot);
    }
    rate = 14;
  } else if (m === 'carry' && player.carry.kind === 'pillion') {   // behind a rider: hands at their waist
    const c = player.carry; _hq.setFromEuler(_he.set(c.pitch || 0, c.yaw, 0, 'YXZ'));
    for (const [s, sg] of [['L', 1], ['R', -1]]) { hand[s] = new THREE.Vector3(sg * 0.17, 0.2, 0.36).applyQuaternion(_hq).add(c.seat); want[s] = settled; fist[s] = 0.4 * settled; }
  } else if (m === 'sit') {   // the soles on the ground in front of the bench, whatever its height
    for (const s of ['L', 'R']) { layer.leg[s][2].getWorldPosition(_h); const g = footGround(_h.x, _h.z, player.pos.y - 0.1) + 0.1; if (Math.abs(g - _h.y) < 0.35) layer.step(s, _h2.set(_h.x, g, _h.z).clone(), settled); }
  } else if (m === 'vault' && player.vault?.R && player.vault.t > 0 && player.vault.kind !== 'hop') {
    // over a wall: a hand that comes near its top is on it, not above or inside it
    const V = player.vault, up = V.kind === 'climb', R0 = up ? 0.5 : 0.32;
    for (const s of ['L', 'R']) {
      layer.arm[s][2].getWorldPosition(_h); const dx = _h.x - V.x0, dz = _h.z - V.z0, d = dx * V.dx + dz * V.dz, side = dx * V.dz - dz * V.dx;
      const e = clamp(d, V.enter + 0.05, Math.max(V.enter + 0.05, V.exitAt - 0.05)); _h2.set(V.x0 + V.dx * e + V.dz * side, V.top + 0.02, V.z0 + V.dz * e - V.dx * side);
      hand[s] = _h2.clone(); want[s] = 1 - smooth(R0 * 0.55, R0, _h.distanceTo(_h2)); if (V.t > V.dur || V.landed) want[s] = 0;
    }
    rate = 22;
  } else if (tk > 0) { hand[T.side] = T.at(_h).clone(); want[T.side] = tk * (T.low ? 1 : 1 - smooth(0.7, 1.05, layer.arm[T.side][0].getWorldPosition(_h2).distanceTo(_h))); fist[T.side] = (T.grip || 0) * tk; rate = 30; }
  for (const s of ['L', 'R']) { layer.reach(s, hand[s] || (layer.w[s] > 0.01 ? layer.at[s] : null), hand[s] ? want[s] : 0, dt, rate); layer.grip(s, fist[s]); }
  if (m === 'mount') setReins(player.mount, settled > 0.6 ? ['L', 'R'].map(s => layer.fingers[s][0].getWorldPosition(new THREE.Vector3())) : null);
  hooks.hands?.(layer, model, dt);   // (a gun: guns.js)
  layer.settle();
}
const _he = new THREE.Euler(); const clockOf = a => (a.gaitT = (a.gaitT || 0) + a.speed * 0.02);
// a hand on something for a moment: at(v) puts the place in v (it may move); low: how far to go down for it
export function touch(at, { T = 1.1, low = 0, grip = 0 } = {}) {
  if (!layer || modeNow() !== 'foot') return;
  at(_h); const a = Math.atan2(_h.x - player.pos.x, _h.z - player.pos.z) - player.yaw;
  player.touch = { at, t: 0, T, low, grip, side: Math.sin(a) > 0.15 ? 'L' : 'R' };
}
// walk to a place, face a way, then do something (sit down, get on): cancelled by moving
player.walkTo = (x, z, yaw, then, via = false) => { player.goto = { x, z, yaw, then, via, t: 0, still: 0, turn: false }; };
const SEAT_GAP = 0.53;   // (standing with the backs of the legs at the edge of a bench)
// to the front of a bench, round its end when you come from behind it (via: a corner on the way, no stop there)
player.walkToSeat = (s, then) => {
  const c = Math.cos(s.yaw), n = Math.sin(s.yaw), dx = player.pos.x - s.x, dz = player.pos.z - s.z, u = dx * c - dz * n, v = dx * n + dz * c, near = u < 0 ? -1.45 : 1.45, go = (a, b, next) => player.walkTo(s.x + a * c + b * n, s.z - a * n + b * c, s.yaw, next, true);
  const front = () => player.walkTo(s.x + n * SEAT_GAP, s.z + c * SEAT_GAP, s.yaw, then), far = () => { const a = player.pos.x - s.x, b = player.pos.z - s.z; return a * n + b * c < 0.2; };
  // (that end shut off, by a tree or a wall: round the other)
  const side = (sd, last) => go(sd, 0.75, () => { if (!last && far()) go(-sd, -0.7, () => side(-sd, true)); else front(); });
  if (v > 0.4) front(); else if (v < -0.3 && Math.abs(u) < 1.2) go(near, -0.6, () => side(near)); else side(near);
};
function steerTo(dt) {
  const G = player.goto; G.t += dt; const dx = G.x - player.pos.x, dz = G.z - player.pos.z, d = Math.hypot(dx, dz);
  if (G.t > 0.5 && player.speed < 0.25) G.still += dt;
  if (G.via && (d < 0.35 || G.t > 3 || G.still > 0.35)) { player.goto = null; G.then(); return [0, 0]; }
  if (!G.turn && d > (G.via ? 0.16 : 0.07) && G.t < 5 && G.still < 0.35) { const m = clamp(d * 1.6, 0.4, 1) / d; return [(-Math.sin(cam.yaw) * dx - Math.cos(cam.yaw) * dz) * m, (Math.cos(cam.yaw) * dx - Math.sin(cam.yaw) * dz) * m]; }
  if (!G.turn) { G.turn = true; G.t2 = 0; }
  let a = G.yaw - player.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); G.t2 += dt;
  // (turned round by the feet, a step at a time, not on a plate)
  if (acts.TurnL && !cam.fpv && G.t2 < 2.4 && (motion.turning || (Math.abs(a) > 1.05 && G.t2 < 1.2))) { const ux = Math.sin(G.yaw) * 0.02, uz = Math.cos(G.yaw) * 0.02; return [-Math.sin(cam.yaw) * ux - Math.cos(cam.yaw) * uz, Math.cos(cam.yaw) * ux - Math.sin(cam.yaw) * uz]; }
  player.yaw += clamp(a * 6, -3.2, 3.2) * dt;
  if ((Math.abs(a) < 0.12 && player.speed < 0.15) || G.t2 > 3.4) {   // (come to a stop first: a hand put out while still moving is let go again)
    player.goto = null; G.then(); }
  return [0, 0];
}
function stepPlayer(dt, clockT) {
  if (player.goto && (Math.hypot(input.forward(), input.strafe()) > 0.3 || player.knockedOut || player.vault || player.mount || player.drive || player.carry || player.sit || player.busy)) player.goto = null;
  if (player.vault) { input.consumeJump(); vaulting(dt); return; }
  if (player.thrown) { if (input.consumeJump()) thrownKey(player); if (thrownStep(dt, player, input.forward(), input.strafe(), cam.yaw)) { thrownBody(dt); return; } fellOut(); }
  const out = player.knockedOut;   // (lying on the ground: no moving)
  const go = player.goto && !out ? steerTo(dt) : null;
  let f = out ? 0 : go ? go[0] : input.forward(), s = out ? 0 : go ? go[1] : input.strafe(), mag = Math.min(1, Math.hypot(f, s)), run = !out && input.run() && !player.tired && !player.steady;   // (the eye at the telescope: it is the breath that is held)
  const hid = shelterStep(dt, player, cam.yaw, f, s, run, player.aimYaw != null), CV = hid?.cover; if (CV) { f = s = mag = 0; run = false; }   // (behind something: shelter.js says where)
  if (out) input.consumeJump();
  if (player.mount) { ride(dt, f, s, run); return; }
  if (player.drive) { driving(dt, f, s, run); return; }
  if (player.carry) { input.consumeJump(); carried(dt); return; }
  if (player.sit) { if (mag > 0.3 || input.consumeJump()) standUp(); else { seated(dt); return; } }
  acts.Sit?.setEffectiveWeight(0);   // (up off the bench)
  if (player.busy) { if (mag > 0.3 && !player.busy.hold) player.busy.cancel(); else { player.speed = 0; if (model) { model.position.copy(player.pos); model.rotation.y = player.yaw + faceOffset; } if (mixer) { acts.Idle?.setEffectiveWeight(1); for (const k of ['Walk', 'Run', 'Sprint', 'Jog', 'Jump', 'Swim', 'RunStop', 'RunHurt', ...SETTLED, 'Sit']) acts[k]?.setEffectiveWeight(0); if (moves.name) acts['M_' + moves.name]?.setEffectiveWeight(0); tick(dt); if (be) { BE.speed = 0; BE.ground = true; BE.busy = 0; BE.noFeet = false; BE.effort = motion.effort; BE.talk = player.sayT > 0 ? 1 : 0; BE.still = false; BE.watch = true; BE.seated = false; be.apply(dt, BE); } } return; } }
  if (player.emote && mag > 0.3) { player.emote = null; stopMove(); }   // (walking off ends an emote)
  const ground0 = hAt(player.pos.x, player.pos.z), depth0 = waterAt(player.pos.x, player.pos.z) - ground0;
  // running has its kinds: it sets off as a jog, settles into a run, and held long enough opens into a sprint
  // (a longer, faster stride and more lean); uphill it shortens to a grind, downhill it loosens a little
  motion.runT = run && mag > 0.5 && player.ground ? (motion.runT || 0) + dt : Math.max(0, (motion.runT || 0) - dt * 3);
  const sprint = smooth(2.2, 4.5, motion.runT); motion.sprint = sprint;
  let target = mag * (run ? lerp(Math.min(4.2, ANCHOR.Run), ANCHOR.Run, smooth(0, 1.2, motion.runT)) + sprint * 0.9 : ANCHOR.Walk);
  if (mag > 0.5) {
    const ax = -Math.sin(cam.yaw) * f + Math.cos(cam.yaw) * s, az = -Math.cos(cam.yaw) * f - Math.sin(cam.yaw) * s, al = Math.hypot(ax, az) || 1;
    const gr = (hAt(player.pos.x + ax / al * 1.5, player.pos.z + az / al * 1.5) - ground0) / 1.5;
    if (run && player.aimYaw == null) target *= gr > 0 ? 1 - Math.min(0.4, gr * 0.9) : 1 + Math.min(0.06, -gr * 0.2);
    // walking: slower the steeper, up or down (down, only once it is steep enough to hold back)
    else target *= gr > 0 ? 1 - Math.min(0.32, gr * 0.36) : 1 - clamp((-gr - 0.25) * 0.5, 0, 0.25);
  }
  const aiming = player.aimYaw != null; if (aiming) target = Math.min(target, 1.25); if (shelter.low > 0.3) target = Math.min(target, 1.15);
  if (player.limp && !run) target *= 0.6;   // (badly hurt: as fast as a limp goes)
  if (depth0 > 0.35) target *= depth0 > 1.25 ? 0.45 : 0.65;
  if (player.riseT > 0) { player.riseT -= dt; target = 0; player.speed = 0; }   // (getting up, or out: on your feet first)
  if (player.landT > 0) { player.landT -= dt; target = 0; player.speed = Math.min(player.speed, 0.5); }
  if (aiming) {   // behind a gun: the body faces where it points, the feet go any way under it, backward too
    let d = player.aimYaw - player.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); player.yaw += d * (1 - Math.exp(-16 * dt)); motion.yawV = 0; motion.turning = 0; one.on = false; round.off = round.side = 0; let legs = 0;
    if (mag > 0.01) { const go2 = Math.atan2(-Math.sin(cam.yaw) * f + Math.cos(cam.yaw) * s, -Math.cos(cam.yaw) * f - Math.sin(cam.yaw) * s); player.dir.set(Math.sin(go2), Math.cos(go2)); let r = go2 - player.yaw; r = Math.atan2(Math.sin(r), Math.cos(r)); player.backward = Math.abs(r) > (player.backward ? 1.45 : 1.75); if (player.backward) r -= Math.sign(r) * Math.PI; legs = clamp(r, -1.1, 1.1); }
    player.legYaw = lerp(player.legYaw || 0, legs, 1 - Math.exp(-9 * dt));
  }
  else if (mag > 0.01) {
    player.backward = false; fwd.set(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw)); right.set(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw));
    tmp.copy(fwd).multiplyScalar(f).addScaledVector(right, s).normalize();
    // something in the way: round it, on the side with room. Run at something low and he keeps straight, to jump it
    round.yaw = Math.atan2(tmp.x, tmp.z);
    if (round.on && !go && player.ground && !player.swimming && !cam.fpv && climbUntil < performance.now() / 1000) {
      const o = goRound(round, { x: player.pos.x, y: player.pos.y, z: player.pos.z, r: 0.34, speed: player.speed, leap: run }, round.yaw, dt); tmp.set(Math.sin(round.yaw + o), 0, Math.cos(round.yaw + o));
    } else round.off = round.side = 0;
    let d = Math.atan2(tmp.x, tmp.z) - player.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    // turning as a body does: the turn builds up and eases off (a turning speed, not a snap), slower the faster you
    // go, so a run carves a curve; the feet lead the hips a little, more at a walk than at a run
    const sp0 = player.speed;
    // facing the wrong way: the feet step round first, then you set off (a run does not wait for it)
    const canTurn = !run && player.ground && !player.swimming && !cam.fpv && acts.TurnL && !moveName();
    if (!motion.turning && canTurn && (sp0 < 0.4 ? Math.abs(d) > 1.0 : Math.abs(d) > 2.1)) {
      const n = (d > 0 ? 'TurnL' : 'TurnR') + (Math.abs(d) > 2.2 && acts.TurnL180 ? '180' : ''), Y = acts[n].getClip().yaw;
      if (Y) { motion.turning = Math.sign(d); const t0 = Y.t[Math.max(0, Y.a.findIndex(a => Math.abs(a) > 0.04))]; takeStep(n, t0, 2.1, acts[n].getClip().duration); }
    }
    if (motion.turning) {   // the body goes round as the clip's feet take it, a little more or less so as to end facing the way asked
      const Y = acts[one.name]?.getClip().yaw, left = Y ? Y.a[Y.a.length - 1] - yawAt(Y, one.t) : 0;
      if (!canTurn || !one.on || !Y || Math.abs(d) < 0.1 || Math.abs(left) < 0.12) { motion.turning = 0; one.on = false; motion.yawV = 0; }
      else {
        target = 0; const step1 = yawAt(Y, one.t + dt * one.ts) - yawAt(Y, one.t), rest = Math.sign(d) === motion.turning || Math.abs(d) > 2.6 ? (Math.abs(d) > 2.6 && Math.sign(d) !== motion.turning ? 2 * Math.PI - Math.abs(d) : Math.abs(d)) : 0;
        motion.yawV = step1 * clamp(rest / Math.abs(left), 0, 2) / Math.max(dt, 1e-3); one.t += dt * one.ts;
      }
    }
    const maxR = (sp0 < 0.6 ? 7 : lerp(6, 3.0, clamp((sp0 - 1.4) / 3.6, 0, 1))) * (ways?.turn || 1);
    const wantV = clamp(d * 8, -maxR, maxR), dv = wantV - motion.yawV, accR = (sp0 > 3 ? 22 : 34) * dt;
    if (!motion.turning) motion.yawV += clamp(dv, -accR, accR);
    player.yaw += motion.yawV * dt;
    const lead = d * clamp(1.15 - sp0 * 0.17, 0.3, 0.95), my = player.yaw + lead;
    player.dir.set(Math.sin(my), Math.cos(my));
    // (a sharp change of heading at speed: slow down into it, plant, push off the other way)
    if (Math.abs(d) > 1.5 && sp0 > 2.2) target *= 0.4;
    const rise = (hAt(player.pos.x + tmp.x * 0.6, player.pos.z + tmp.z * 0.6) - ground0) / 0.6;
    if (rise > 0.75) target *= Math.max(0.2, 1 - (rise - 0.75) * 1.1);
  }
  else { round.off = round.side = 0; motion.yawV *= Math.exp(-12 * dt); if (motion.turning) { motion.turning = 0; one.on = false; } }   // (no input: the turn settles)
  if (!aiming && player.speed < 0.2) player.backward = false;
  const stepped = aiming ? null : stepSpeed(dt, mag, run, target);
  player.speed = stepped != null ? lerp(player.speed, stepped, 1 - Math.exp(-25 * dt)) : target < player.speed && player.speed > 1.2 && player.ground ? Math.max(target, player.speed - (ways?.brake || 1) * (target > 1 ? 7 : lerp(4.2, 6.2, clamp((player.speed - 1.5) / 3.5, 0, 1))) * dt) : lerp(player.speed, target, 1 - Math.exp(-(target > player.speed ? 7.5 : 5) * dt));   // (out of a run: braked over a few steps, about a second, not in one)
  if (CV) {   // along what you are behind, or out at its end; standing, your back to it
    const dx = hid.x - player.pos.x, dz = hid.z - player.pos.z, l = Math.hypot(dx, dz), st = Math.min(l, (hid.v ? 1.1 : 1.9) * dt); if (l > 1e-4) { player.pos.x += dx / l * st; player.pos.z += dz / l * st; } player.speed = lerp(player.speed, hid.v ? 0.95 : 0, 1 - Math.exp(-10 * dt));
    if (!aiming) { let a = hid.yaw - player.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); player.yaw += clamp(a * 9, -6, 6) * dt; motion.yawV = 0; }
  }
  // move in short substeps (<= 0.12 m) so walls are never stepped over at speed or at a low frame rate
  const stepLen = CV ? 0 : player.speed * dt, nSub = Math.max(1, Math.ceil(stepLen / 0.12)), sx = player.pos.x, sz = player.pos.z;
  for (let i = 0; i < nSub; i++) {
    const ox = player.pos.x, oz = player.pos.z;
    player.pos.x += player.dir.x * stepLen / nSub; player.pos.z += player.dir.y * stepLen / nSub;
    if (CV) break; treeColliders(player.pos, 0.27); rockCollide(player.pos, 0.27); houseCollide(player.pos, 0.25); townCollide(player.pos, 0.27); jeepCollide(player.pos, 0.3);
    if (!player.mount && !player.sit && !player.carry) for (const src of bodySources) src(player.pos.x, player.pos.z, (x, z, r) => { const dx = player.pos.x - x, dz = player.pos.z - z, d = Math.hypot(dx, dz), min = r + 0.27; if (d < min && d > 1e-4) { player.pos.x = x + dx / d * min; player.pos.z = z + dz / d * min; } });   // (the body's own half-width, shoulder to shoulder: close enough to touch)
    if (!player.swimming) groundBody(player.pos, ox, oz);
  }
  const rr = Math.hypot(player.pos.x, player.pos.z); if (rr > EDGE) { player.pos.x *= EDGE / rr; player.pos.z *= EDGE / rr; if (clockT - edgeT > 14) { edgeT = clockT; say('Only scree and snow from here on. No way through the mountains'); } }
  // pushing against something: the legs slow to the ground actually covered (sliding along a wall still counts)
  const made = Math.hypot(player.pos.x - sx, player.pos.z - sz) / Math.max(dt, 1e-3);
  if (stepLen > 1e-4 && made < player.speed * 0.7) player.speed = made < player.speed * 0.25 ? made : lerp(player.speed, made, 1 - Math.exp(-12 * dt));   // (against a wall: the speed really made)
  // floors and porches of houses count as ground (null when not over one)
  const hf = houseFloor(player.pos.x, player.pos.z, player.pos.y), terrainG = hAt(player.pos.x, player.pos.z);
  const jf = townFloor(player.pos.x, player.pos.z, player.pos.y);   // (the boating jetty's deck)
  let g = hf != null ? Math.max(hf, terrainG) : terrainG; if (jf != null) g = Math.max(g, jf);
  const rf = rockFloor(player.pos.x, player.pos.z, player.pos.y); if (rf != null) g = Math.max(g, rf);   // (on a rock: stood on, not walked through)
  const w = waterAt(player.pos.x, player.pos.z);
  player.swimming = w - g > 1.3;
  const floor = player.swimming ? w - 1.35 : g;
  const surface = surfaceAt(player.pos.x, player.pos.z, hf != null && hf >= terrainG, w > g + 0.05, g); motion.waterY = w;
  // Space: one press jumps; a second within 0.4 s (on the ground still, or early in that jump) climbs what is ahead
  const pressed = input.consumeJump(), nowS = performance.now() / 1000;
  const dbl = pressed && nowS - spaceT < 0.4; if (pressed) spaceT = dbl ? -9 : nowS;
  if (dbl) climbUntil = nowS + 1.0;
  let climbed = false;
  if (climbUntil > nowS && !player.swimming && (player.ground || nowS - jumpFrom.t < 1.1)) {
    // (going round it when Space came: it was meant, so look where he was sent, not where he had turned to)
    const was = player.yaw, aside = mag > 0.3 && Math.abs(round.off) > 0.05; if (aside) player.yaw = round.yaw;
    const r = tryClimb(surface, player.ground ? player.pos.y : jumpFrom.y); if (aside && r !== true) player.yaw = was;
    if (r === true) { climbed = true; climbUntil = 0; if (!player.vault?.R) { player.leap = null; stopMove(); } }
    else if (r === false) climbUntil = 0;   // (refused: the note is up; nothing more)
  } else if (climbUntil <= nowS) climbUntil = 0;
  // from standing or a walk the knees bend first, a tenth of a second (straight-legged off the ground looked like being lifted)
  let spring = pressed && !dbl && player.ground && !player.swimming;
  if (spring && player.speed <= 2.4 && !(motion.load > 0)) { motion.load = 0.13; spring = false; }
  else if (motion.load > 0) { motion.load -= dt; spring = motion.load <= 0 && player.ground && !player.swimming; if (climbed || !player.ground) motion.load = 0; }
  if ((climbed || spring) && (shelter.crouch || shelter.at)) { shelter.crouch = false; shelter.at = null; }
  if (climbed) { /* the climb has the body now */ }
  else if (spring) {
    jumpFrom.t = nowS; jumpFrom.y = player.pos.y;
    {
      // a running jump is a long, low leap carried on by the stride; from standing or a walk, a spring upward
      const running = player.speed > 2.4, J = MOVE.hop, cap = running && hasMove('jumpRun') && !moveName();
      // with the running-jump capture: its time in the air (take-off to touch-down) is the body's, at its pace
      const ts = clamp(player.speed / J.speed, 0.8, 1.25), capAir = (J.land - J.t0) / ts;
      player.vy = cap ? 21 * capAir / 2 : running ? 5.2 : 5.6; player.ground = false; jumpOff(surface); hooks.jump?.();
      const air = 2 * player.vy / 21;   // (time to come down to the same height)
      player.leap = running ? { t: 0, air } : null;
      if (player.emote) { player.emote = null; stopMove(); }
      if (cap) playMove('jumpRun', J.t0, ts, (J.t1 - J.t0) / ts);
      else if (running && acts.Run && gait.Run) {
        // no running-jump capture: the run itself goes on through the air, held at the middle of a stride (both
        // feet off the ground, one reaching), and lands on the next footfall
        const R = acts.Run, D = R.getClip().duration; R.time = ((gait.Run.contact + 0.3) % 1) * D;
      }
      // (from standing or a walk: airPose in contact.js. The capture there was is a dancer's leap, a leg kicked out)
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
  if (wasAir && player.ground && !player.swimming) { hooks.land?.(-vyIn); player.leap = null; if (vyIn < -10.5 && hasMove('land') && moveName() !== 'land') { playMove('land', 0.12, 1.1, 1.3); player.landT = 1.1; } }   // (a hard landing: down on a knee and a hand, a moment, up)
  if (player.leap) player.leap.t += dt;
  if (wasAir && player.ground && !player.swimming && vyIn < -2.5) { motion.dip = Math.min(1, -vyIn / 11); landing(surface, -vyIn); for (const sd of [-1, 1]) told(surface, sd, Math.min(2, -vyIn / 4)); motion.feetQuiet = 0.25; }
  // the effort of it: running, climbing, the thin air above the tree line; heard as breath
  const climb = Math.max(0, (player.pos.y - motion.lastY) / Math.max(dt, 1e-3)); motion.lastY = player.pos.y;
  const work = (player.speed > 3.5 ? 0.05 : 0) + (player.speed > 0.5 ? Math.min(climb, 1.5) * 0.035 : 0) + (player.pos.y > 120 && player.speed > 0.5 ? 0.012 : 0);
  motion.effort = clamp(motion.effort + (work > 0 ? work : -0.05) * dt, 0, 1);
  motion.breathT -= dt;
  if (motion.breathT <= 0 && motion.effort > 0.12) { breath(motion.effort, be?.p.voice.breath); motion.breathT = lerp(3.4, 1.05, motion.effort) / (be?.p.voice.breath ? Math.sqrt(be.p.voice.breath) : 1) * (0.9 + Math.random() * 0.2); }
  if (!Object.keys(gait).length) {   // no gaits measured (no feet to measure by): a step every so far
    if (player.ground && player.speed > 0.6) { player.stepAcc += player.speed * dt; if (player.stepAcc > (player.speed > 4 ? 1.3 : 0.7)) { player.stepAcc = 0; footstep(surface, player.speed > 4); } }
  }
  if (model) animate(dt, surface, g);
}

// a foot comes down: heard, and told to whoever answers to it (the ground: world/ground.js)
const _sf = new THREE.Vector3();
function told(surface, side, k) { const f = body?.feet?.[side < 0 ? 0 : 1]; if (f) f.getWorldPosition(_sf); else _sf.copy(player.pos); emit('step', { x: _sf.x + Math.sin(player.yaw) * 0.08, y: surface === 'water' ? motion.waterY : player.pos.y, z: _sf.z + Math.cos(player.yaw) * 0.08, yaw: player.yaw, side, surface, k }); }
function stepDown(surface, run, side, k) { feel('step', run ? 1 : 0.5); footstep(surface, run, side, k); told(surface, side, k); }

/* ---- how the body moves: gaits blended by speed and kept in step, the clip's pace matched to the ground (no
   sliding feet), a lean into turns and up slopes, the knees taking a landing, the head turning to where you
   look, a look round now and then when standing; and the feet heard when they really strike the ground ---- */
// (the clips were made slower, ~0.9 and ~2.9 m/s: each gait is tied to a game speed, and its clip only partly
// sped up to match, PACE < 1, so the legs do not scurry; the stride reads a little longer instead)
const WALK_SPEED = 1.5, RUN_SPEED = 5.0, PACE = 0.65;
const ANCHOR = { WalkSlow: 0.75, Walk: WALK_SPEED, Jog: 3.0, Run: RUN_SPEED, Sprint: RUN_SPEED + 0.85 };
const motion = { yawV: 0, roll: 0, lean: 0, head: 0, dip: 0, prevYaw: 0, prevSpeed: 0, lookT: 0, lookW: 0, nextLook: 10, idleT: 0, effort: 0, breathT: 0, lastY: 0, feetQuiet: 0, phase: -1, stopT: 0, stopW: 0, hurtW: 0, wasRun: 0, hill: 0, turning: 0, stillT: 0, nod: 0, glanceT: 0, glanceAt: null };
export const motionDebug = { steps: 0, t: 0, gait: () => gait, motion, one, step: () => step, weights: () => Object.fromEntries(Object.entries(acts).map(([k, a]) => [k, +a.getEffectiveWeight().toFixed(2)]).filter(([n, w]) => w > 0 && acts[n].isRunning())) };   // (read by the test page)
const DIP = { thigh: -0.55, spread: 0.02, knee: 1.05 };
function surfaceAt(x, z, onWood, wet, g) {
  if (onWood) return 'wood'; if (wet) return 'water';
  if (beyond(x, z)) return mask(x, z, 3) > 100 ? 'snow' : kept(x, z) || onFarRoad(x, z) ? 'gravel' : mask(x, z, 7) > 65 || g > 140 && mask(x, z, 5) < 40 && mask(x, z, 7) > 45 ? 'rock' : 'grass';
  const k = mIdx(x, z), Mk = world.MASK;
  if (Mk[k * 8 + 3] > 100) return 'snow';
  const r = Math.round((z + HALF) / 2) * GRID + Math.round((x + HALF) / 2);
  if ((land.road && land.road[r] > 120) || (land.paved && land.paved[r] > 120)) return 'gravel';   // earth roads and yards: small stones under the boot
  if (land.path && land.path[k] > 120) return 'gravel';
  return (Mk[k * 8 + 7] > 65 || g > 140) ? 'rock' : 'grass';
}
/* Feet on the ground (realism step 4). The clips are made on flat ground; on a slope, a step or a kerb one foot
   floats and the other sinks. After the clips: the body drops by as much as the lower foot's ground is below the
   flat it was made for, and a two-bone solve (thigh, knee) puts each planted foot on its own ground. A foot in the
   air (mid-stride) is left to the clip, blending by its height. */
const _A = new THREE.Vector3(), _B = new THREE.Vector3(), _Cc = new THREE.Vector3(), _T = new THREE.Vector3(), _n = new THREE.Vector3(), _u = new THREE.Vector3(), _v = new THREE.Vector3();
const _q = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _pqi = new THREE.Quaternion();
export const ik = { drop: 0, w: 0, off: [0, 0] };
export function footGround(x, z, y) { return Math.max(hAt(x, z), houseFloor(x, z, y) ?? -1e9, townFloor(x, z, y) ?? -1e9, rockFloor(x, z, y) ?? -1e9); }
// turn a bone by a rotation given in world space
function turnWorld(bone, q) {
  bone.parent.getWorldQuaternion(_pq); _pqi.copy(_pq).invert();
  bone.quaternion.premultiply(_pqi.clone().multiply(q).multiply(_pq)); bone.updateMatrixWorld(true);
}
function solveLeg(up, low, foot, target, side = null) {
  up.getWorldPosition(_A); low.getWorldPosition(_B); foot.getWorldPosition(_Cc);
  const l1 = _A.distanceTo(_B), l2 = _B.distanceTo(_Cc), d = Math.min(Math.max(_A.distanceTo(target), Math.abs(l1 - l2) + 1e-3), l1 + l2 - 1e-3);
  // the knee: open or close it to the angle that makes the leg exactly that long
  _u.subVectors(_A, _B).normalize(); _v.subVectors(_Cc, _B).normalize();
  const cur = Math.acos(clamp(_u.dot(_v), -1, 1)), want = Math.acos(clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
  _n.crossVectors(_u, _v); let turn = want - cur;
  if (side) {   // (a knee bends one way only. On an all but straight leg the way it bends cannot be read from the leg: it once folded backwards)
    const sn = _n.length(); if (sn < 0.06) { _n.copy(side).addScaledVector(_v, -side.dot(_v)); } else if (_n.dot(side) < 0) { _n.negate(); turn = want + cur; }
  }
  if (_n.lengthSq() < 1e-8) return; _n.normalize();
  turnWorld(low, _q.setFromAxisAngle(_n, turn));
  // the thigh: swing the whole leg so the foot points at the target
  foot.getWorldPosition(_Cc);
  turnWorld(up, _q.setFromUnitVectors(_u.subVectors(_Cc, _A).normalize(), _v.subVectors(target, _A).normalize()));
}
const _kn = new THREE.Vector3();
function footIK(dt, w) {
  if (!legs || !body.feet?.[0] || !body.feet?.[1] || window.__wlNoIK) return;
  ik.dbg = ik.dbg || {};
  const on = w > 0.5 && player.ground && !player.swimming && !player.drive && !player.mount && !player.sit && !player.knockedOut ? 1 : 0;
  ik.w = lerp(ik.w, on, 1 - Math.exp(-8 * dt));
  if (ik.w < 0.01) { ik.drop = 0; return; }
  model.updateMatrixWorld(true);
  const base = model.position.y, feet = [body.feet[0], body.feet[1]], fp = [new THREE.Vector3(), new THREE.Vector3()];
  let lo = 0;
  for (let i = 0; i < 2; i++) {
    feet[i].getWorldPosition(fp[i]);
    const g = footGround(fp[i].x, fp[i].z, player.pos.y + 0.5);
    ik.off[i] = lerp(ik.off[i], clamp(g - player.pos.y, -0.45, 0.45), 1 - Math.exp(-20 * dt)); const off = ik.off[i] + (motion.stepLag || 0);   // (how far this foot's ground is above or below the flat)
    lo = Math.min(lo, off);
  }
  // the body drops for the lower foot (smoothly: a step down is taken, not snapped to)
  ik.drop = lerp(ik.drop, lo * ik.w, 1 - Math.exp(-12 * dt));
  model.position.y = base + ik.drop; model.updateMatrixWorld(true);
  for (let i = 0; i < 2; i++) {
    const side = i ? 'R' : 'L', [up, low] = legs[side]; if (!up || !low) continue;
    feet[i].getWorldPosition(fp[i]);
    const lift = fp[i].y - (base + ik.drop) - 0.13;   // (the clip's own height of the ankle above its flat, less a standing ankle's)
    const plant = 1 - clamp(lift / 0.25, 0, 1);
    const dy = (ik.off[i] + (motion.stepLag || 0) - ik.drop) * plant * ik.w;   // (how far to move this foot up to its own ground)
    if (Math.abs(dy) >= 0.005) { _T.copy(fp[i]); _T.y += dy; solveLeg(up, low, feet[i], _T.clone(), rig === 'biped' ? _kn.set(-1, 0, 0).applyQuaternion(model.quaternion) : null); }
    // and the foot tilts to the ground under it (toes down a slope, not floating off it), as much as it is planted
    const fx = fp[i].x, fz = fp[i].z, e = 0.25;
    _n.set(footGround(fx - e, fz, player.pos.y + 0.5) - footGround(fx + e, fz, player.pos.y + 0.5), 2 * e, footGround(fx, fz - e, player.pos.y + 0.5) - footGround(fx, fz + e, player.pos.y + 0.5)).normalize();
    const tilt = Math.min(Math.acos(clamp(_n.y, -1, 1)), 0.45) * plant * ik.w;
    if (tilt > 0.01) { _u.set(_n.z, 0, -_n.x).normalize(); turnWorld(feet[i], _q.setFromAxisAngle(_u, tilt)); }
    ik.dbg[side] = [+dy.toFixed(3), +plant.toFixed(2), +tilt.toFixed(2)];
  }
}
function animate(dt, surface, g) {
  motionDebug.t += dt;
  // (stopped dead by a wall: the stride still dies away over a few frames, not in one)
  const sp = motion.sp = Math.min(Math.max(player.speed, (motion.sp || 0) - 10 * dt), Math.max((motion.sp || 0) + 16 * dt, 0.13)), sm = k => 1 - Math.exp(-k * dt);
  // turning and speeding up, measured
  let yawRate = (player.yaw - motion.prevYaw); yawRate = Math.atan2(Math.sin(yawRate), Math.cos(yawRate)) / Math.max(dt, 1e-3); motion.prevYaw = player.yaw;
  const accel = (sp - motion.prevSpeed) / Math.max(dt, 1e-3); motion.prevSpeed = sp;
  // lean into a turn (more the faster), and forward when speeding up or going uphill, back going down
  const slope = sp > 0.3 ? (hAt(player.pos.x + player.dir.x * 0.8, player.pos.z + player.dir.y * 0.8) - hAt(player.pos.x - player.dir.x * 0.4, player.pos.z - player.dir.y * 0.4)) / 1.2 : 0;
  // (on springs: a body has weight, so it goes a little past and comes back)
  motion.yawR = lerp(motion.yawR || 0, clamp(yawRate, -7, 7), sm(14));
  motion.roll = spring(motion.rollS ||= { x: motion.roll, v: 0 }, player.ground ? clamp(-motion.yawR * sp * 0.03, -0.19, 0.19) : 0, 8.5, dt, 0.62);
  motion.accS = lerp(motion.accS || 0, clamp(accel, -7, 7), sm(12));
  motion.lean = spring(motion.leanS ||= { x: motion.lean, v: 0 }, player.ground ? clamp(motion.accS * 0.017 + (sp > 3.5 ? 0.09 + (motion.sprint || 0) * 0.07 : sp * 0.012) + clamp(slope, -0.8, 0.8) * 0.22, -0.2, 0.32) : 0.05, 7.5, dt, 0.6);
  motion.dip = Math.max(0, motion.dip - dt * 2.4);
  // the hill underfoot, felt over a step or so: + up, - down; going down, the knees stay soft to brake
  motion.hill = lerp(motion.hill, player.ground && sp > 0.3 ? clamp(slope, -1, 1) : 0, sm(3));
  const brake = smooth(0.15, 0.6, -motion.hill) * smooth(0.3, 0.9, sp) * 0.12;
  // the knees' give: before a jump, at a landing, going down a hill. On a spring: the bend sets off gently, and is there in a tenth of a second
  const dip = Math.max(0, spring(motion.give ||= {}, Math.max(motion.load > 0 ? 1.25 : 0, Math.sin(Math.min(1, motion.dip) * Math.PI / 2), brake), motion.load > 0 || motion.dip > 0.5 ? 27 : 17, dt));
  // up a step or down one: the feet are on it at once, the body follows over a few frames (it hopped 24 cm in one)
  const dyStep = player.pos.y - (motion.pyWas ?? player.pos.y), onFoot = player.ground && motion.gWas && !player.vault && !player.swimming; motion.pyWas = player.pos.y; motion.gWas = player.ground;
  if (onFoot && Math.abs(dyStep) > 0.05 + sp * dt * 1.4 && Math.abs(dyStep) < 0.6) motion.stepLag = (motion.stepLag || 0) + dyStep;
  motion.stepLag = onFoot ? clamp((motion.stepLag || 0) * Math.exp(-13 * dt), -0.35, 0.35) : 0; if (Math.abs(motion.stepLag) < 0.002) motion.stepLag = 0;
  model.position.copy(player.pos); model.position.y -= dip * 0.13 + motion.stepLag;
  model.rotation.set(0, player.yaw + faceOffset + (player.legYaw || 0), faceOffset ? -motion.roll : motion.roll);
  if (!mixer) return;
  motion.airW = lerp(motion.airW || 0, motion.airT > 0.03 && !player.ground && !player.leap && !player.vault && !player.swimming && !moveName() ? 1 : 0, sm(player.ground ? 10 : 13));
  motion.airV = player.ground ? lerp(motion.airV || 0, 0, sm(5)) : lerp(motion.airV || 0, player.vy, sm(14));
  const air = !player.ground && acts.Jump ? 1 : 0, swim = player.swimming && acts.Swim ? 1 : 0, k = 1 - Math.max(air, swim);
  // the gaits, each full at its own speed; between two, a blend
  const G = ['WalkSlow', 'Walk', 'Jog', 'Run', 'Sprint'].filter(n => acts[n] && gait[n]), { w: wts, idle, dom } = gaitBlend(sp, G.map(n => [n, ANCHOR[n]])); let wIdle = idle;
  if (motion.airW > 0.01) { for (const n in wts) wts[n] *= 1 - motion.airW; wIdle = lerp(wIdle, 1, motion.airW); }   // (no walking on air)
  // standing still a while: look round, now and then
  motion.idleT = wIdle > 0.95 && player.ground && !player.busy ? motion.idleT + dt : 0;
  if (acts.Look) {
    if (motion.lookT <= 0 && motion.idleT > motion.nextLook) { motion.lookT = Math.min(acts.Look.getClip().duration, 6); acts.Look.reset().play(); motion.nextLook = motion.idleT + motion.lookT + 10 + Math.random() * 12; }
    if (motion.lookT > 0) { motion.lookT -= dt; if (wIdle < 0.9) motion.lookT = 0; }
    if (be?.g?.G.hand || player.sayT > 0) motion.lookT = 0;   // (not in the middle of a gesture, nor of a sentence)
    motion.lookW = lerp(motion.lookW, motion.lookT > 0.6 ? 1 : 0, sm(2.5));
    acts.Look.setEffectiveWeight(motion.lookW * wIdle * k);
  }
  // stopped short out of a run (by something in the way): the capture's hard stop. Let go of the keys, he slows through a jog and
  // a walk to the walk's own last step (stepSpeed), and never needs it
  if (acts.RunStop) {
    motion.wasRun = sp > 3.6 ? 0.4 : Math.max(0, motion.wasRun - dt);
    if (motion.stopT <= 0 && motion.wasRun > 0 && sp < 2.2 && accel < -9 && !one.name && player.ground && !player.swimming && !player.vault) {   // (a vault is not a stop)
      motion.stopT = acts.RunStop.getClip().duration * 0.85; motion.wasRun = 0; acts.RunStop.reset().play(); acts.RunStop.time = 0.12;
    }
    if (motion.stopT > 0) { motion.stopT -= dt; if (sp > 2.4 || !player.ground || player.vault) motion.stopT = 0; }
    motion.stopW = lerp(motion.stopW, motion.stopT > 0.25 ? 1 : 0, sm(motion.stopT > 0.25 ? 18 : 5));
    acts.RunStop.setEffectiveWeight(motion.stopW * k);
  }
  // a step taken once (setting off, stopping, stepping round): over the gaits while it lasts
  if (one.name) {
    if (one.on && !motion.turning && !step[one.name]) one.on = false;
    if (one.on && (!player.ground || player.swimming || moves.t > 0 && moves.legs > 0.5)) one.on = false;
    const was = one.w; one.w = lerp(one.w, one.on ? 1 : 0, sm(one.on ? 16 : one.name === 'WalkStop' && sp < 0.2 ? 5 : 11));
    acts[one.name].setEffectiveWeight(one.w * k);
    if (step[one.name] && one.on) for (const [t, side] of step[one.name].hits) if (one.t >= t && one.t - dt * one.ts < t) { stepDown(surface, false, side, 0.7); motionDebug.steps++; }
    if (!one.on && one.w < 0.01) { acts[one.name].stop(); one.name = null; one.w = 0; }
  }
  if (one.last) { one.lastW = lerp(one.lastW, 0, sm(12)); acts[one.last].setEffectiveWeight(one.lastW * (1 - one.w) * k); if (one.lastW < 0.01) { acts[one.last].stop(); one.last = null; one.lastW = 0; } }
  // a move over it all (moves.js); mw: how much of the legs it has
  const mw = moveStep(dt, sp, n => { if (n === 'jumpRun' && !player.vault && sp > 1) matchStride(); });
  const keep = (1 - (acts.RunStop ? motion.stopW : 0)) * (1 - mw) * (1 - one.w) * (1 - (one.last ? one.lastW : 0));
  // on a slope the steps are shorter and quicker (drawn in by the stride below; the standing pose once mixed in for it also
  // kept the feet from lifting: a shuffle);
  // up a steep one the body bends to it, and badly hurt, the walk limps
  const walkW = (wts.Walk || 0) + (wts.WalkSlow || 0), warps = layer && contactOpts.on, quick = 0.16 * smooth(0.12, 0.5, Math.abs(motion.hill)) * walkW, short = warps ? 0 : 1.5 * quick;
  motion.hurtW = lerp(motion.hurtW, player.limp ? 1 : 0, sm(2));
  const hurtK = acts.WalkHurt ? motion.hurtW : 0, hillK = acts.WalkHill ? 0.6 * smooth(0.22, 0.6, motion.hill) * (1 - hurtK) : 0;
  for (const n of ['Walk', 'WalkSlow']) if (wts[n]) wts[n] *= 1 - short;
  wIdle += short;
  const styleK = acts.WalkStyle ? ways.style[1] * (1 - hurtK - hillK) : 0, alt = { WalkHill: hillK, WalkHurt: hurtK, WalkStyle: styleK };   // (style: the character's own walk, mixed in)
  for (const n in alt) acts[n]?.setEffectiveWeight(walkW * (1 - short) * alt[n] * k * keep);
  acts.Idle?.setEffectiveWeight(wIdle * (1 - (acts.Look ? motion.lookW : 0)) * k * keep);
  for (const n of G) acts[n].setEffectiveWeight((wts[n] || 0) * (/^Walk/.test(n) ? 1 - hurtK - hillK - styleK : 1) * k * keep);
  // badly hurt: the run becomes a limping one
  if (acts.RunHurt && acts.Run) {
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
    const d = acts[dom], gd = gait[dom]; d.timeScale = clamp(Math.pow(ANCHOR[dom] / gd.speed, PACE) * Math.pow(Math.max(sp, 0.2) / ANCHOR[dom], 0.85) / (1 - (warps ? quick : short)) * (warps && ways?.cadence || 1), 0.5, 1.7) * (player.backward ? -1 : 1);
    for (const n of [...G, 'WalkHill', 'WalkHurt', 'WalkStyle']) if (n !== dom && acts[n] && gait[n] && (wts[n] || alt[n] || 0) > 0.001) {   // the others in step with it, left heel with left heel
      const ph = ((d.time / d.getClip().duration - gd.contact + gait[n].contact) % 1 + 1) % 1;
      acts[n].time = ph * acts[n].getClip().duration; acts[n].timeScale = d.timeScale * acts[n].getClip().duration / d.getClip().duration;
    }
    if (acts.RunHurt && acts.Run && motion.hurtW > 0.01) acts.RunHurt.timeScale = acts.Run.timeScale * acts.RunHurt.getClip().duration / acts.Run.getClip().duration;
  }
  // a running leap: the stride slows to a drift through the air (the legs still reaching, not frozen)
  if (player.leap && !player.ground && acts.Run && !moves.name) { acts.Run.timeScale = 0.24; for (const n of G) if (n !== 'Run' && acts[n] && (wts[n] || 0) > 0.001) acts[n].timeScale = 0.24 * acts[n].getClip().duration / acts.Run.getClip().duration; }
  acts.Jump?.setEffectiveWeight(air * (1 - mw)); acts.Swim?.setEffectiveWeight(swim * (1 - mw));
  if (acts.Swim && swim) acts.Swim.timeScale = 0.75;
  tick(dt);
  // laid over the clips: the tuck of a jump, the knees taking a landing, the lean, the head
  const peak = player.leap ? Math.sin(Math.min(1, player.leap.t / player.leap.air) * Math.PI) : 0;
  jumpW = lerp(jumpW, !acts.Jump && !player.ground && !player.swimming ? (player.leap ? 0.3 * peak : mw > 0.3 ? 0 : 0.6) : 0, sm(12));
  const near = 1 - smooth(0.25, 1.1, player.pos.y - g), upright = !player.vault && !swim && !player.leap && !moves.name;
  if (layer && swingArms(motion.arms ||= makeArms(), !upright ? null : motion.load > 0 ? 'load' : motion.airW > 0.05 && !player.ground ? 'air' : null, motion.airV, near, dt)) armsPose(layer, motion.arms, 1 - mw);
  // (off the ground from standing, or stepped off an edge: the stride stops, the body is held for the landing)
  if (layer && motion.airW > 0.01 && !player.vault) airPose(layer, motion.airW * (1 - mw), motion.airV, near);
  else if (jumpW > 0.02 && !player.vault) legPose(TUCK, jumpW * (1 - mw));
  if (player.vault && !player.vault.clip && !player.vault.R) vaultPose(player.vault);
  if (dip > 0.01) legPose(DIP, dip);
  if (body.spine && Math.abs(motion.lean) > 0.002) bend(body.spine, model, 1, 0, 0, motion.lean);
  // into a turn the shoulders go first and the hips are brought round after them; the head, which looks where he is going, before both and level
  motion.twist = spring(motion.twistS ||= { x: 0, v: 0 }, player.ground && !player.backward && player.aimYaw == null && sp > 0.5 ? clamp(motion.yawR * 0.055, -0.3, 0.3) * (1 - mw) : 0, 11, dt, 0.7);
  if (body.spine && Math.abs(motion.twist) > 0.002) bend(body.spine, model, 0, 1, 0, motion.twist);
  if (body.head && upright && sp > 0.5) { bend(body.head, model, 0, 1, 0, motion.twist * 0.55); bend(body.head, model, 0, 0, 1, (faceOffset ? 1 : -1) * motion.roll * 0.6); bend(body.head, model, 1, 0, 0, -Math.max(0, motion.lean) * 0.55); }
  // the head turns a little toward where the camera looks (not when it looks back at you)
  let look = (cam.yaw + Math.PI) - player.yaw; look = Math.atan2(Math.sin(look), Math.cos(look));
  let headY = Math.abs(look) < 1.7 && !cam.fpv ? clamp(look * 0.45, -0.6, 0.6) : 0, headP = Math.abs(look) < 1.7 && !cam.fpv ? clamp((cam.pitch - 0.18) * 0.4, -0.35, 0.25) : 0;
  // someone close by (world/people.js says who): a glance at them, a couple of seconds, now and then
  const G2 = player.glance; motion.glanceT -= dt;
  if (G2 && G2 !== motion.glanceAt && motion.glanceT < -1.5) { motion.glanceAt = G2; motion.glanceT = 1.8 + Math.random() * 1.4; }
  if (!G2 && motion.glanceT < -12) motion.glanceAt = null;
  if (motion.glanceT > 0 && motion.glanceAt && !cam.fpv) {
    const gx = motion.glanceAt.x - player.pos.x, gz = motion.glanceAt.z - player.pos.z; let a = Math.atan2(gx, gz) - player.yaw; a = Math.atan2(Math.sin(a), Math.cos(a));
    if (Math.abs(a) < 1.6) { headY = clamp(a * 0.85, -1.05, 1.05); headP = clamp(-Math.atan2(motion.glanceAt.y - player.pos.y, Math.hypot(gx, gz)), -0.35, 0.35); }
  }
  motion.head = lerp(motion.head, headY, sm(3.5)); motion.nod = lerp(motion.nod, headP, sm(3));
  if (body.head && Math.abs(motion.nod) > 0.002) bend(body.head, model, 1, 0, 0, motion.nod);
  if (body.head && Math.abs(motion.head) > 0.002) bend(body.head, model, 0, 1, 0, motion.head);
  // the character's own posture, breath, weight and gestures (characters/behaviour.js); a move has the body to itself
  if (be) { BE.speed = sp; BE.ground = player.ground && !swim; BE.busy = player.touch || player.hand ? 1 : 0; BE.noFeet = motion.turning !== 0 || one.w > 0.3 || motion.stopW > 0.3; BE.effort = motion.effort; BE.talk = player.sayT > 0 ? 1 : 0; BE.still = motion.lookW > 0.3; BE.watch = Math.abs(motion.head) > 0.15; BE.seated = false; be.apply(dt, BE, swim || player.vault || player.emote ? 0 : 1 - mw); }
  hooks.pose?.(body, model);   // (a punch, a flinch, lying knocked out)
  if (swim && layer) swimPose(layer, motion.swim ||= {}, player.pos.y + 1.35, player.yaw, player.speed, dt, body.spine, body.head);
  else motion.swim = null;
  // the stride as long as the ground covered: the clip steps at one pace, the body goes at another, and the feet used to be
  // dragged along behind the difference (which looked like walking against something)
  if (layer && dom && contactOpts.on) {
    // (all the clips in the blend step together, so what they cover is the blend of their stride lengths)
    let len = 0, ws = 0; for (const n of [...G, 'WalkHill', 'WalkHurt', 'WalkStyle']) { const w = acts[n] && gait[n]?.dur ? acts[n].getEffectiveWeight() : 0; if (w > 0.001) { len += w * gait[n].speed * gait[n].dur; ws += w; } }
    const made = (ws > 0 ? len / ws / gait[dom].dur : gait[dom].speed) * Math.abs(acts[dom].timeScale) * (1 - short), want = player.ground && !swim && !player.vault && !motion.turning && sp > 0.4 ? clamp(sp / Math.max(made, 0.2), 0.8, 1.45) : 1;
    motion.stride = lerp(motion.stride || 1, want, sm(8)); const e = (motion.stride - 1) * (1 - mw) * (1 - one.w) * (one.last ? 1 - one.lastW : 1) * (1 - motion.stopW);
    if (Math.abs(e) > 0.01) {
      const ly = player.yaw + (player.legYaw || 0), fx = Math.sin(ly), fz = Math.cos(ly), Q = {}; model.updateMatrixWorld(true);
      for (const s of ['L', 'R']) { const ft = layer.leg[s][2], p = ft.getWorldPosition(new THREE.Vector3()), z = (p.x - model.position.x) * fx + (p.z - model.position.z) * fz; const [ta, tb] = layer.leg[s], hip = ta.getWorldPosition(new THREE.Vector3()), kn = tb.getWorldPosition(new THREE.Vector3()), far = Math.max((hip.distanceTo(kn) + kn.distanceTo(p)) * 0.98, hip.distanceTo(p));
        let ez = z * e; for (let i = 0; i < 6 && e > 0 && Math.hypot(p.x + fx * ez - hip.x, p.y + 0.03 - hip.y, p.z + fz * ez - hip.z) > far; i++) ez *= 0.75;   // (not onto a dead straight leg)
        p.x += fx * ez; p.z += fz * ez; Q[s] = [p, ft.getWorldQuaternion(new THREE.Quaternion())]; }
      model.position.y -= Math.min(0.03, Math.abs(e) * 0.09); model.updateMatrixWorld(true);
      for (const s of ['L', 'R']) { const ft = layer.leg[s][2]; layer.step(s, Q[s][0]); ft.parent.getWorldQuaternion(_pq); ft.quaternion.copy(_pq.invert().multiply(Q[s][1])); ft.updateMatrixWorld(true); }
    }
  } else motion.stride = 1;
  // the planted foot stays on its spot (measured from the clip: how low the ankle is)
  if (layer) {
    const on = player.ground && !swim && !player.vault && mw < 0.3 && !motion.turning; model.updateMatrixWorld(true);
const plant = {}, lows = motion.lows ||= { L: 0.125, R: 0.125 };
    // (how low an ankle goes differs from body to body and run to walk: each foot's own lowest of late is its ground)
    for (const s of ['L', 'R']) { layer.leg[s][2].getWorldPosition(_h); const y = _h.y - model.position.y; lows[s] = clamp(Math.min(lows[s] + dt * 0.03, y), 0.125, 0.165); plant[s] = 1 - clamp((y - lows[s]) / 0.08, 0, 1); }
    if (contactOpts.on && !window.__wlNoLock) layer.lock(dt, plant, on, lerp(0.12 + 0.15 * Math.min(1, Math.abs(motion.hill) * 2), 0.3, clamp((sp - 1.4) / 3.6, 0, 1)));
  }
  footIK(dt, k * (1 - mw) * (player.vault ? 0 : 1));
  // the feet: heard at each heel strike of the leading gait (left at its measured contact, right half a cycle on),
  // from the clip's own time, so it keeps step at any frame rate
  motion.feetQuiet -= dt;
  if (!dom || !player.ground || sp < 0.35 || k < 0.5 || one.w > 0.5) { motion.phase = -1; return; }
  const d = acts[dom], ph = d.time / d.getClip().duration, c = gait[dom].contact, prev = motion.phase; motion.phase = ph;
  if (prev < 0 || motion.feetQuiet > 0) return;
  const a0 = player.backward ? ph : prev, a1 = player.backward ? prev : ph, crossed = x => { x = ((x % 1) + 1) % 1; return a0 <= a1 ? a0 < x && x <= a1 : x > a0 || x <= a1; };
  for (const [side, at] of [[-1, c], [1, c + 0.5]]) if (crossed(at)) { stepDown(surface, sp > 3.5, side, clamp(0.5 + sp / 5, 0.5, 1.4)); motionDebug.steps++; }
}

function ride(dt, f, s, run) {
  const jump = input.consumeJump() && !layer?.moving; if (layer?.moving) { f = s = 0; run = false; }   // (seated first, then away)
  rideStep(dt, player, f, s, run, cam.yaw, jump);
  if (!model) return;
  const a = player.mount;
  model.rotation.set(faceOffset ? -a.rp : a.rp, player.yaw + faceOffset, (faceOffset ? -a.roll : a.roll) * 0.7, 'YXZ');
  model.position.copy(a.seat).add(_h.set(0, -RIDE.drop, 0).applyQuaternion(model.quaternion));   // (bent at the seat, not at the feet)
  if (mixer) {
    acts.Idle?.setEffectiveWeight(1); for (const k of ['Walk', 'Run', 'Sprint', 'Jog', 'Jump', 'Swim', 'RunStop', 'RunHurt', ...SETTLED, 'Sit']) acts[k]?.setEffectiveWeight(0); if (moves.name) acts['M_' + moves.name]?.setEffectiveWeight(0);
    tick(dt);
    legPose(RIDE);
  }
}

/* ---- at the wheel of a jeep: seated, hands on the wheel, moving with the body of it ---- */
const DRIVE = { thigh: -1.45, spread: 0.12, knee: 1.35 };
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0);
function driving(dt, f, s, run) {
  if (layer?.moving) { f = s = 0; run = false; }   // (seated first, then away)
  planes.within = jeeps.within = !!cam.fpv && !cam.show;
  if (player.drive.plane) flyStep(dt, player, f, s, !layer?.moving && (input.run() || !!input.keys.ShiftLeft || !!input.keys.ShiftRight), !layer?.moving && (input.consumeJump() || !!input.keys.Space), layer?.moving ? 0 : (input.keys.KeyE ? 1 : 0) - (input.keys.KeyQ ? 1 : 0)); else driveStep(dt, player, f, s, run, !!input.keys.KeyE, input.consumeJump() || !!input.keys.Space);   // (GTA: E the horn, Space the handbrake)
  if (!model || !player.drive) return;
  const j = player.drive;
  j.body.updateMatrixWorld(true);
  if (j.plane) { planeSeat(j, model.position); tmp.set(0, 1, 0).transformDirection(j.body.matrixWorld); model.position.addScaledVector(tmp, 0.12 - hipH); } else { model.position.copy(seatOf(j)).applyMatrix4(j.body.matrixWorld); model.position.y -= hipH - 0.12; }
  model.quaternion.copy(j.body.getWorldQuaternion(_q1)).multiply(_q2.setFromAxisAngle(_up, faceOffset));
  if (mixer) {
    acts.Idle?.setEffectiveWeight(1); for (const k of ['Walk', 'Run', 'Sprint', 'Jog', 'Jump', 'Swim', 'WalkSlow', 'Look', 'RunStop', 'RunHurt', ...SETTLED, 'Sit']) acts[k]?.setEffectiveWeight(0); if (moves.name) acts['M_' + moves.name]?.setEffectiveWeight(0);
    tick(dt * 0.5);
    legPose(DRIVE); armsToWheel(j.steer); swayWith(j, dt); hooks.drive?.(body, model);
  }
}
// thrown about a little by the drive: forward under the brakes, back into the seat pulling away, out of a bend at speed;
// a body on a spring, so it comes back past the middle and settles; the head holds itself more level than the chest
const sway = { p: 0, vp: 0, r: 0, vr: 0 };
export const swayNow = sway;
function swayWith(j, dt) {
  if (!body.spine || layer?.moving) { sway.p = sway.vp = sway.r = sway.vr = 0; return; }
  const fwdA = clamp(j.gz || 0, -11, 11), sideA = clamp(j.gx || 0, -11, 11), wantP = fwdA < 0 ? -fwdA * 0.024 : -fwdA * 0.016, wantR = sideA * 0.015, h = Math.min(dt, 0.05) / 2;
  for (let i = 0; i < 2; i++) { sway.vp += (55 * (wantP - sway.p) - 8.5 * sway.vp) * h; sway.p += sway.vp * h; sway.vr += (48 * (wantR - sway.r) - 8 * sway.vr) * h; sway.r += sway.vr * h; }
  const p = clamp(sway.p, -0.12, 0.26), r = clamp(sway.r, -0.17, 0.17);
  bend(body.spine, model, 1, 0, 0, p); bend(body.spine, model, 0, 0, 1, r);
  if (body.head) { bend(body.head, model, 1, 0, 0, -p * 0.45); bend(body.head, model, 0, 0, 1, -r * 0.6); bend(body.head, model, 0, 1, 0, clamp(j.steer * 0.55, -0.35, 0.35)); }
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
  const moved = !!player.sit; player.sit = seat; player.speed = 0; player.vy = 0;   // (moved: along the bench, already sitting)
  player.pos.set(seat.x, seat.y - 0.5, seat.z); player.yaw = seat.yaw;
  if (!moved) sitFpv = cam.fpv; if (cam.fpv) sitView();
}
// settled on the bench: the view from it, through your own eyes
export function sitView() { if (!player.sit) return; cam.yaw = player.sit.yaw + Math.PI; cam.pitch = 0.04; cam.fpv = true; player.sitView = true; }
export function standUp() {
  const s = player.sit; if (!s) return;
  player.sit = null; player.sitView = false; cam.fpv = sitFpv;
  player.pos.set(s.x + Math.sin(s.yaw) * SEAT_GAP, s.y - 0.5, s.z + Math.cos(s.yaw) * SEAT_GAP); player.riseT = 0.95;
}
function seated(dt) {
  if (!model) return;
  const s = player.sit;
  model.rotation.set(0, s.yaw + faceOffset, 0);
  if (acts.Sit && sitHip) {
    // the sitting clip (motion capture, as the villagers on the benches use): the hips on the seat
    const fw = character.look.g === 'f' ? 0.05 : -0.06;   // (her thighs slope down more: nearer the front edge)
    model.position.set(s.x + Math.sin(s.yaw) * fw, s.y + (character.look.g === 'f' ? 0.115 : 0.09) - sitHip, s.z + Math.cos(s.yaw) * fw);
    for (const k of ['Idle', 'Walk', 'Run', 'Sprint', 'Jog', 'Jump', 'Swim', 'WalkSlow', 'Look', 'RunStop', 'RunHurt', ...SETTLED]) acts[k]?.setEffectiveWeight(0);
    if (moves.name) acts['M_' + moves.name]?.setEffectiveWeight(0);
    acts.Sit.setEffectiveWeight(1); tick(dt);
    return;
  }
  // (a body without the clip: thighs forward and knees bent over the standing pose, hips on the seat)
  model.position.set(s.x - Math.sin(s.yaw) * 0.08, s.y + 0.06 - hipH, s.z - Math.cos(s.yaw) * 0.08);
  if (mixer) {
    acts.Idle?.setEffectiveWeight(1); for (const k of ['Walk', 'Run', 'Sprint', 'Jog', 'Jump', 'Swim', 'RunStop', 'RunHurt', ...SETTLED, 'Sit']) acts[k]?.setEffectiveWeight(0); if (moves.name) acts['M_' + moves.name]?.setEffectiveWeight(0);
    tick(dt * 0.6);
    legPose(SIT);
  }
}

/* ---- carried: in a friend's jeep, or behind a friend on their horse (net/seats.js keeps player.carry up to
   date: { kind: 'jeep' | 'pillion', seat (world position of the hips' perch), quat or yaw/pitch }) ---- */
const PASSENGER_ARMS = { up: -0.35, out: -0.18, low: -0.9 };
const HOLD_ON = { up: -0.95, out: -0.25, low: -0.75 };
/* ---- out of a car on the move, out of an aeroplane, under a parachute (bailout.js) ---- */
let lastThrown = null;
function thrownBody(dt) {
  const T = lastThrown = player.thrown; motion.airT = 0; motion.lastY = player.pos.y; if (!model) return; if (mixer) {
    acts.Idle?.setEffectiveWeight(1); for (const k of ['Walk', 'Run', 'Sprint', 'Jog', 'Jump', 'Swim', 'WalkSlow', 'Look', 'RunStop', 'RunHurt', ...SETTLED, 'Sit']) acts[k]?.setEffectiveWeight(0); if (moves.name) { stopMove(); acts['M_' + moves.name]?.setEffectiveWeight(0); } tick(dt * 0.3); }
  model.rotation.order = 'YXZ'; lieAs(T, model, player.pos, player.yaw, faceOffset); model.updateMatrixWorld(true); if (rig === 'biped') limbsAs(T, model, bend, legs, body.arms, body.spine, body.head);
}
// down: on your feet again out of the roll, a knee taking the landing, or lying there
function fellOut() {
  const T = lastThrown; lastThrown = null; if (model) { model.rotation.order = 'YXZ'; model.rotation.set(0, player.yaw + faceOffset, 0); } if (!T) return; motion.prevYaw = player.yaw; motion.yawV = 0;
  if (player.knockedOut) { const a = acts.M_knockedOut; if (a) playMove('knockedOut', a.getClip().duration * 0.9, 1, null, true); }
  else if (player.rose && hasMove('getUp')) { playMove('getUp', 2.9, 1.7, 5.4 / 1.7); player.riseT = 5.0 / 1.7; } else if (T.kind === 'sky' && !player.swimming && hasMove('land')) { playMove('land', 0.12, 1.1, 1.3); player.landT = 1.1; } player.rose = false;
}
function carried(dt) {
  const c = player.carry;
  player.speed = 0; player.vy = 0; player.ground = true; player.swimming = false;
  if (!model) return;
  if (c.kind !== 'pillion') { model.position.copy(c.seat); model.position.y -= hipH - 0.12; model.quaternion.copy(c.quat).multiply(_q2.setFromAxisAngle(_up, faceOffset)); }
  else { model.position.copy(c.seat); model.position.y -= RIDE.drop; model.rotation.set(c.pitch || 0, c.yaw + faceOffset, 0, 'YXZ'); }
  if (mixer) {
    acts.Idle?.setEffectiveWeight(1); for (const k of ['Walk', 'Run', 'Sprint', 'Jog', 'Jump', 'Swim', 'WalkSlow', 'Look', 'RunStop', 'RunHurt', ...SETTLED, 'Sit']) acts[k]?.setEffectiveWeight(0); if (moves.name) acts['M_' + moves.name]?.setEffectiveWeight(0);
    tick(dt * 0.5);
    legPose(c.kind !== 'pillion' ? DRIVE : RIDE);
    const A = c.kind !== 'pillion' ? PASSENGER_ARMS : HOLD_ON;   // (in the jeep, hands in the lap; on the horse, holding on to the rider)
    if (rig === 'biped') for (const [side, sg] of [['L', 1], ['R', -1]]) { const up = body.arms?.[side]?.[0], low = body.arms?.[side]?.[1]; if (!up) continue; bend(up, model, 1, 0, 0, A.up); bend(up, model, 0, 0, 1, sg * A.out); if (low) bend(low, model, 1, 0, 0, A.low); }
    const j = c.kind === 'jeep' && layer ? jeeps.list[c.j] : null;   // (their feet on its floor, not through it)
    if (j) { model.updateMatrixWorld(true); for (const s of ['L', 'R']) { layer.step(s, jeepFoot(j, c.st, s, _h).clone()); layer.aimFoot(s, _h2.set(0, c.st < 2 ? 0.42 : 0, 1).transformDirection(j.body.matrixWorld)); } }
  }
}

const _dir = new THREE.Vector3();
/* ---- the view from behind an aeroplane, or out of it: it goes with the nose, over the top of a loop as well ---- */
const fc = { z: new THREE.Vector3(), u: new THREE.Vector3(0, 1, 0), oy: 0, op: 0, yaw: 0, j: null }, _fz = new THREE.Vector3(), _fr = new THREE.Vector3(), _fq = new THREE.Quaternion(), _turned = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI), _fe = new THREE.Euler(0, 0, 0, 'YXZ'), PITCH0 = 0.2;
function flightCamera(dt, camera, clockT, j) {
  j.body.updateMatrixWorld(true); _fz.set(0, 0, 1).transformDirection(j.body.matrixWorld);
  if (fc.j !== j) { fc.j = j; fc.z.copy(_fz); fc.u.set(0, 1, 0); fc.oy = Math.atan2(Math.sin(cam.yaw - Math.PI - j.yaw), Math.cos(cam.yaw - Math.PI - j.yaw)); fc.op = 0; fc.yaw = cam.yaw; cam.pitch = PITCH0; }
  // what the mouse did since: a look to the side of it, that comes back by itself
  fc.oy += cam.yaw - fc.yaw; fc.op = clamp(fc.op + cam.pitch - PITCH0, -1.2, 1.2); if (clockT - cam.lastInput > 1.2) { const k = Math.exp(-2.6 * dt); fc.oy = Math.atan2(Math.sin(fc.oy), Math.cos(fc.oy)) * k; fc.op *= k; }
  fc.z.lerp(_fz, 1 - Math.exp(-(cam.fpv ? 40 : 4.5) * dt)); if (fc.z.lengthSq() < 0.01) fc.z.copy(_fz); fc.z.normalize();
  // which way is up: carried along through a loop, and turned back to the sky's own once the nose is near level again
  fc.u.addScaledVector(fc.z, -fc.u.dot(fc.z)); if (fc.u.lengthSq() < 1e-4) fc.u.set(0, 1, 0).addScaledVector(fc.z, -fc.z.y); fc.u.normalize(); _fr.set(0, 1, 0).addScaledVector(fc.z, -fc.z.y); const flat = _fr.length(); if (flat > 0.15) { _fr.divideScalar(flat); const a = Math.atan2(_dir.crossVectors(fc.u, _fr).dot(fc.z), fc.u.dot(_fr)), busy = Math.min(1, Math.abs(j.S.wp || 0) * 1.1); fc.u.applyAxisAngle(fc.z, a * (1 - Math.exp(-lerp(3.4, 0, busy) * flat * dt))); }
  if (cam.fpv) {
    planeSeat(j, camera.position); _fr.set(0, 1, 0).transformDirection(j.body.matrixWorld); camera.position.addScaledVector(_fr, 0.84); cam.tgt.copy(camera.position); camera.quaternion.copy(j.body.getWorldQuaternion(_fq)).multiply(_turned).multiply(_fq.setFromEuler(_fe.set(-fc.op, fc.oy, 0)));
  } else {
    tmp.copy(player.pos).addScaledVector(fc.u, 1.5); cam.tgt.lerp(tmp, 1 - Math.exp(-22 * dt)); if (cam.tgt.distanceTo(tmp) > 12) cam.tgt.copy(tmp);
    _dir.copy(fc.z).negate().applyAxisAngle(fc.u, fc.oy); _fr.crossVectors(fc.u, _dir).normalize(); _dir.applyAxisAngle(_fr, -(fc.op + (j.S.air ? 0.16 : PITCH0)));
    camera.position.copy(cam.tgt).addScaledVector(_dir, cam.dist + 5.2 + j.K.half * 0.5 + j.speed * 0.03); const g = Math.max(hAt(camera.position.x, camera.position.z), waterAt(camera.position.x, camera.position.z)) + 0.9; if (camera.position.y < g) camera.position.y = g;
    camera.up.copy(fc.u); camera.lookAt(cam.tgt); camera.up.set(0, 1, 0);
  }
  cam.yaw = fc.yaw = Math.atan2(fc.z.x, fc.z.z) + Math.PI; cam.pitch = PITCH0; widen(camera, dt, j.speed / j.K.top, j.K.jets ? 17 : 13, (j.K.jets ? 0.0016 * clamp(j.S.thr * 3 - 2, 0, 1) : 0) + 0.0011 * clamp((j.speed / j.K.top - 0.7) / 0.3, 0, 1) + 0.0012 * clamp(((j.g || 0) - 2) / 3, 0, 1)); shake(camera, dt);
}
let headless = false;
// low on the ground the sun's shadow map loses the feet, and the shadow came loose from the body: a soft shade under it holds it down
let shade = null; const _sn = new THREE.Vector3();
function underneath() {
  const k = model?.visible && player.ground && !player.swimming && !player.drive && !player.mount && !player.sit && !player.carry ? shelter.low : 0; if (k < 0.03) { if (shade) shade.visible = false; return; }
  if (!shade) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,.8)'); r.addColorStop(0.45, 'rgba(0,0,0,.5)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); shade = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); shade.name = 'shade'; }
  if (shade.parent !== model.parent) model.parent?.add(shade); const p = player.pos, on = Math.abs(p.y - hAt(p.x, p.z)) < 0.12; if (on) _sn.set(hAt(p.x - 0.4, p.z) - hAt(p.x + 0.4, p.z), 0.8, hAt(p.x, p.z - 0.4) - hAt(p.x, p.z + 0.4)).normalize(); else _sn.set(0, 1, 0);
  shade.visible = true; shade.material.opacity = 0.75 * k; shade.position.copy(p).addScaledVector(_sn, 0.035); shade.quaternion.setFromUnitVectors(_up, _sn).multiply(_q2.setFromAxisAngle(_up, player.yaw));
}
const FACE_WANT = {}, moodFace = {}, moodWas = {}, OWN = { open: 1, smile: 1, frown: 1, blink: 1, talk: 1, level: 1 };
export function updateCamera(dt, camera, clockT) {
  // the wanderer's own face: blinks, out of breath after a climb, a smile for whoever they glance at
  if (face && model && !cam.fpv) {
    const E = motion.effort; FACE_WANT.open = E > 0.35 ? (0.12 + 0.12 * Math.sin(clockT * lerp(2.2, 6, E))) * E * 2 : 0; FACE_WANT.smile = motion.glanceT > 0 && motion.glanceAt && !player.limp ? 0.45 : 0.06;
    FACE_WANT.frown = player.limp ? 0.6 : E * 0.3; FACE_WANT.blink = player.knockedOut ? 1 : 0; FACE_WANT.talk = player.sayT > 0 ? 1 : 0; FACE_WANT.level = player.sayLevel;
    for (const k in moodFace) delete moodFace[k]; if (be) Object.assign(moodFace, be.face(face.rich)); for (const k in moodWas) if (!(k in moodFace) && !(k in OWN)) delete FACE_WANT[k]; for (const k in moodFace) { moodWas[k] = 1; FACE_WANT[k] = Math.max(k in OWN ? FACE_WANT[k] || 0 : 0, moodFace[k]); }
    faceT += dt; if (++faceN % faceEvery(camera.position.distanceTo(player.pos)) === 0) { updateFace(face, faceT, FACE_WANT); faceT = 0; }
  }
  if (model) model.visible = cam.show ? !cam.show.hide : !cam.fpv && !player.carry?.dark && !player.drive?.plane && !player.drive?.tank;   // (nobody is drawn at the controls of an aeroplane)
  // from the seat of a jeep you see your own arms and knees: the body is drawn, without its head
  { const own = !!(cam.fpv && !cam.show && model && player.drive && !player.drive.plane && !player.drive.tank && !player.drive.cart && body.head && !layer?.moving); if (own) model.visible = true; if (own || headless) { body.head?.scale.setScalar(own ? 0.001 : 1); headless = own; } }
  underneath(); if (wide && !player.drive && !player.thrown) widen(camera, 0, 0, 0);
  updateCockpit(dt, cam.fpv && !cam.show && player.drive?.plane ? player.drive : null);
  if (model?.userData.lead) { const c = player.carry; model.userData.lead.sway.planes = player.drive?.plane ? null : player.drive ? jeepPlanes(player.drive, 0) : c?.kind === 'jeep' && jeeps.list[c.j] ? jeepPlanes(jeeps.list[c.j], c.st) : null; }
  if (model?.visible && model.userData.coat) { const c = model.userData.coat; c.planes = player.drive && !player.drive.plane ? jeepPlanes(player.drive, 0) : null; c.update(dt); }
  if (model?.visible) model.userData.lead?.seen(camera.position.distanceTo(player.pos), dt);   // (coat, hair and shawl, once the body is posed)
  if (cam.show) {   // (a shop shows you something: { x, y, z, dist, side }; the mouse still turns about it)
    const S = cam.show; tmp.set(S.x + Math.cos(cam.yaw) * S.side, S.y, S.z - Math.sin(cam.yaw) * S.side); cam.tgt.lerp(tmp, 1 - Math.exp(-7 * dt)); S.now = S.now === undefined ? S.dist * 1.7 : S.now + (S.dist - S.now) * (1 - Math.exp(-5 * dt));
    placeCamera(camera.position, cam.tgt, cam.yaw, cam.pitch, S.now, dt, false); camera.lookAt(cam.tgt); return;
  }
  if (player.drive?.plane && !cam.show) { flightCamera(dt, camera, clockT, player.drive); return; } fc.j = null;
  if (cam.fpv || player.carry?.dark) {   // (in a tunnel there is no room to look on from outside)
    // first person: from the eyes, looking where the mouse points
    tmp.copy(player.pos); tmp.y += player.sit ? 1.12 : player.mount ? 2.3 : 1.62 - 0.58 * shelter.low;
    if (player.mount) tmp.copy(player.mount.seat).y += 0.78;
    if (player.drive) { player.drive.body.updateMatrixWorld(true); if (player.drive.plane) planeSeat(player.drive, tmp); else tmp.copy(seatOf(player.drive)).applyMatrix4(player.drive.body.matrixWorld); tmp.y += player.drive.tank ? 2.3 : 0.84; }
    if (player.carry) { tmp.copy(player.carry.seat); tmp.y += player.carry.kind === 'pillion' ? 0.8 : 0.76; }
    cam.tgt.lerp(tmp, 1 - Math.exp(-(player.sit || player.drive || player.carry ? 30 : 20) * dt));
    const cp = Math.cos(cam.pitch);
    _dir.set(-Math.sin(cam.yaw) * cp, -Math.sin(cam.pitch), -Math.cos(cam.yaw) * cp);
    camera.position.copy(cam.tgt);
    camera.lookAt(_dir.add(cam.tgt)); if (player.drive && !player.drive.cart) widen(camera, dt, road, 10, 0.0007 * clamp((road - 0.8) / 0.2, 0, 1));
    shake(camera, dt);
    return;
  }
  const road = player.drive && !player.drive.plane ? Math.abs(player.drive.speed) / (player.drive.car ? 41.7 : player.drive.tank ? 14 : 20.8) : 0;
  if (player.drive ? !player.drive.tank && player.drive.speed > 1 && clockT - cam.lastInput > 1.2 : player.speed > 1 && clockT - cam.lastInput > 2.5) { let d = player.yaw + Math.PI - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); cam.yaw += d * (1 - Math.exp(-(player.drive ? 3.2 : 0.8) * dt)); }
  tmp.copy(player.pos); tmp.y += player.thrown ? player.thrown.kind === 'roll' ? 0.9 : 1.0 + 2.6 * (player.thrown.chute ? player.thrown.k : 0) : player.mount ? 2.45 : player.drive ? player.drive.tank ? 3.5 : 2.0 : player.sit ? 1.1 : 1.55 - 0.42 * shelter.low;
  if (player.carry) { tmp.copy(player.carry.seat); tmp.y += player.carry.kind === 'train' ? 2.2 : player.carry.kind === 'jeep' ? 1.3 : 1.2; }
  { const T = player.thrown; if (T) { tmp.addScaledVector(T.v, 0.09); cam.out = lerp(cam.out || 0, T.kind === 'roll' ? 1 : T.chute ? 3 + 6.5 * T.k : 2.6, 1 - Math.exp(-2.2 * dt)); if (T.kind === 'sky' && clockT - cam.lastInput > 2) { let d = player.yaw + Math.PI - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); cam.yaw += d * (1 - Math.exp(-1.6 * dt)); } } else cam.out = (cam.out || 0) * Math.exp(-3 * dt); }
  cam.tgt.lerp(tmp, 1 - Math.exp(-(player.thrown ? 11 : 14) * dt));
  // (in talk with somebody: nearer, and to one side, so that you see their face and not your own back)
  { const T = cam.talk; cam.talkK = (cam.talkK || 0) + ((T ? 1 : 0) - (cam.talkK || 0)) * (1 - Math.exp(-4 * dt)); if (cam.talkK > 0.01) { cam.tgt.x += Math.cos(cam.yaw) * 0.95 * cam.talkK * (1 - Math.exp(-7 * dt)); cam.tgt.z -= Math.sin(cam.yaw) * 0.95 * cam.talkK * (1 - Math.exp(-7 * dt)); } }
  const dist = lerp(cam.dist, Math.min(cam.dist, 2.2), cam.talkK || 0) + (cam.out || 0) + (player.mount ? 1.8 : player.drive?.plane ? 7.5 : player.drive?.tank ? 5.5 : player.drive ? (player.drive.car ? 4 : 3.2) + Math.abs(player.drive.speed) * 0.05 : player.carry ? (player.carry.kind === 'train' ? 13 : player.carry.kind === 'jeep' ? 3.2 : 1.8) : 0);
  // at a run the camera falls back a little, and comes up again when he slows
  cam.back = lerp(cam.back || 0, player.drive || player.mount || player.carry || cam.talkK > 0.3 || !player.ground ? 0 : 0.7 * smooth(3, 6.5, player.speed), 1 - Math.exp(-1.8 * dt));
  const len = placeCamera(camera.position, cam.tgt, cam.yaw, cam.pitch, dist + cam.back, dt, !!player.drive || !!player.carry && player.carry.kind !== 'pillion');
  if (model && len < 0.75) model.visible = false;   // (pushed right up to the head by a wall: not a view of the inside of it)
  // look slightly over the shoulder for a more cinematic framing
  camera.lookAt(cam.tgt); if (player.thrown) widen(camera, dt, player.thrown.v.length() / 62, 12); if (player.drive && !player.drive.cart) widen(camera, dt, road, 13, 0.0009 * clamp((road - 0.8) / 0.2, 0, 1));
  shake(camera, dt);
}
// the faster it goes the wider the view, and near its best it trembles a little; back as it was on foot (nobody else changes the lens at the wheel but the bombsight, which puts it back as it found it)
let wide = 0;
function widen(camera, dt, k, most, tremble = 0) {
  const was = wide, want = most * clamp(k, 0, 1.15) ** 2; wide = dt ? lerp(wide, want, 1 - Math.exp(-3 * dt)) : want; if (Math.abs(wide - was) > 1e-4) { camera.fov += wide - was; camera.updateProjectionMatrix(); }
  if (tremble > 0) { const t = performance.now() / 1000; camera.rotateX(tremble * (Math.sin(t * 61) + Math.sin(t * 43.7)) * 0.6); camera.rotateY(tremble * (Math.sin(t * 53) + Math.sin(t * 37.1)) * 0.5); }
}
// a blow or a crash jolts the view for a moment
function shake(camera, dt) {
  if (!(cam.shake > 0.005)) return;
  const k = cam.shake * cam.shake * 0.06; camera.rotateX((Math.random() - 0.5) * k); camera.rotateY((Math.random() - 0.5) * k);
  cam.shake = Math.max(0, cam.shake - dt * 2.5);
}

export function teleport(x, z, lx, lz) {
  if (player.drive) leaveJeep(player);   // (the jeep stays where it was)
  if (player.thrown) { endThrown(player); lastThrown = null; if (model) model.rotation.set(0, player.yaw + faceOffset, 0); }
  player.goto = null;
  if (player.sit) { player.sit = null; player.sitView = false; cam.fpv = sitFpv; }   // (off the bench: you stand at the new place)
  player.carry = null;   // (out of a friend's jeep or off their horse)
  player.pos.set(x, hAt(x, z), z); player.vy = 0; player.speed = 0;
  if (player.mount) player.mount.pos.copy(player.pos);
  if (lx != null) { player.yaw = Math.atan2(lx - x, lz - z); cam.yaw = player.yaw + Math.PI; }
  cam.tgt.copy(player.pos).y += 1.55; cutArm();
  if (model) model.position.copy(player.pos);
}
export const look = (dx, dy, k, t) => { if (player.sit) k *= 0.7; cam.yaw -= dx * k; cam.pitch = clamp(cam.pitch + dy * k, cam.fpv ? -1.3 : -0.5, cam.fpv ? 1.35 : 1.25); cam.lastInput = t; };
export function toggleView() { cam.fpv = !cam.fpv; if (!cam.fpv) cam.pitch = clamp(cam.pitch, -0.5, 1.25); return cam.fpv; }
