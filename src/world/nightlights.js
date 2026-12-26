// Light at night, now that the nights are dark: street lamps (only in the towns; the mountain roads have none) and
// the jeep's headlights.
// - The ground under the 16 nearest lamps is lit in the terrain's own shader: real light, falling off with distance
//   and lighting slopes as they face it. (It was a glowing disc laid at the lamp's foot: on a slope it floated above
//   the ground and cut through anyone walking there.)
// - The few lamps nearest you also get a real light (NEAR of them), so walls, people and the jeep are lit by them.
//   Their number never changes (only their brightness), so no shader is rebuilt as you walk. (3; none on Low.)
// - The jeep you drive: two headlight beams (one spot light), on with H, as in GTA; they come on by themselves the
//   first time night falls while you drive.
import * as THREE from 'three';
import { terrainU } from './terrain.js';
import { jeeps } from './jeeps.js';

let NEAR = 3;   // (each real light costs every lit pixel on screen something, on or off: few, and none on the lowest setting)
let built = false, lights = [], head = null, headTarget = null, lampsRef = [], headOn = false, autoDone = false;

export function buildNightLights(scene, lamps, low = false) {
  lampsRef = lamps; if (low) NEAR = 0;
  built = true;
  // the real lights: warm, short reach, no shadows
  for (let i = 0; i < NEAR; i++) { const l = new THREE.PointLight(0xffc98a, 0, 18, 1.6); l.castShadow = false; scene.add(l); lights.push(l); }
  // the headlights: one spot between the two lamps, reaching ~60 m down the road
  // (a wide beam, ~90 degrees: the verges and the bends are lit too)
  head = new THREE.SpotLight(0xfff1d6, 0, 65, 0.78, 0.65, 1.3); head.castShadow = false; headTarget = new THREE.Object3D();
  scene.add(head, headTarget); head.target = headTarget;
}
export const headlights = { get on() { return headOn; } };
// for the light in the air (volumetric.js): the 16 nearest lamps at full strength, and the beam
export const volLamps = Array.from({ length: 16 }, () => new THREE.Vector4());
export const headBeam = { pos: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, 1), k: 0 };
export function toggleHeadlights() { headOn = !headOn; autoDone = true; return headOn; }

// Lamps hand over softly (Part C, F4: the lamp light jumped from lamp to lamp as you walked, so walls and the ground
// popped at night). Each light is a slot holding one lamp and a weight: a slot whose lamp has fallen out of the
// nearest few fades out over ~0.4 s, and only then takes the next lamp and fades in. A lamp stays held while it is
// still among the nearest `keep` (a little more than wanted), so standing on a boundary does not flicker.
const near = [];
const mkSlots = n => Array.from({ length: n }, () => ({ L: null, w: 0 }));
let realSlots = null, groundSlots = null, pickT = 0;
const FADE = 2.5;   // (1 / 0.4 s)
function fill(slots, want, keep, dt) {
  for (const s of slots) {
    if (s.L && keep.has(s.L)) s.w = Math.min(1, s.w + dt * FADE);
    else if (s.L) { s.w -= dt * FADE; if (s.w <= 0) { s.L = null; s.w = 0; } }
  }
  for (const L of want) {
    if (slots.some(s => s.L === L)) continue;
    const free = slots.find(s => !s.L); if (!free) break;
    free.L = L; free.w = 0;
  }
}
const _want = [], _keepR = new Set(), _keepG = new Set();
// night: 0 by day, 1 at night; jeep: the one you drive (or null); p: where you are; dt: seconds since the last frame
export function updateNightLights(night, jeep, p, toast, dt = 1 / 60) {
  if (!built) return;
  if (!realSlots) { realSlots = mkSlots(NEAR); groundSlots = mkSlots(16); }
  if (window.__wlNoLampFade) dt = 10;   // (?nolampfade: the old hard switch, to compare)
  const n = Math.min(1, Math.max(0, (night - 0.15) / 0.6));
  // the nearest lamps (a cheap pass: lamps are few, a few hundred at most), sorted a few times a second
  pickT -= dt;
  if (pickT <= 0 || dt >= 10) {
    pickT = 0.15; near.length = 0;
    if (n > 0.01) for (const L of lampsRef) { const d = (L[0] - p.x) ** 2 + (L[2] - p.z) ** 2; if (d < 120 * 120) near.push([d, L]); }
    near.sort((a, b) => a[0] - b[0]);
  }
  // the real lights: the NEAR nearest, kept while among the NEAR + 2 nearest
  _want.length = 0; _keepR.clear();
  for (let i = 0; i < Math.min(near.length, NEAR + 2); i++) { if (i < NEAR) _want.push(near[i][1]); _keepR.add(near[i][1]); }
  fill(realSlots, _want, _keepR, dt);
  for (let i = 0; i < NEAR; i++) { const l = lights[i], s = realSlots[i]; if (s.L) { l.position.set(s.L[0], s.L[1] - 0.2, s.L[2]); l.intensity = 14 * n * s.w * (s.L[3] ?? 1); } else l.intensity = 0; }
  // the ground under the 16 nearest (kept while among the 19 nearest); a lamp that has a real light lights its
  // ground through that, so its ground term is what the real light does not yet give
  _want.length = 0; _keepG.clear();
  for (let i = 0; i < Math.min(near.length, 19); i++) { if (i < 16) _want.push(near[i][1]); _keepG.add(near[i][1]); }
  fill(groundSlots, _want, _keepG, dt);
  const UL = terrainU.uLamps.value;
  for (let i = 0; i < 16; i++) {
    const s = groundSlots[i];
    if (!s.L) { UL[i].w = 0; continue; }
    let real = 0; for (const r of realSlots) if (r.L === s.L) real = r.w;
    UL[i].set(s.L[0], s.L[1] - 0.2, s.L[2], 14 * n * s.w * (1 - real) * (s.L[3] ?? 1));
  }
  for (let i = 0; i < 16; i++) { const s = groundSlots[i]; if (s.L) volLamps[i].set(s.L[0], s.L[1] - 0.2, s.L[2], 14 * n * s.w * (s.L[3] < 1 ? s.L[3] * 0.1 : 1)); else volLamps[i].w = 0; }
  // headlights: on by themselves the first night you drive (and say so); H after that
  if (jeep && !jeep.remote && n > 0.5 && !autoDone) { autoDone = true; headOn = true; toast?.('Headlights on (H to switch them)'); }
  const lit = !!jeep && (jeep.remote ? !!jeep.lit : headOn);   // (a friend's jeep has its lights by their switch)
  jeeps.headOn = headOn;
  if (lit) {
    const fx = Math.sin(jeep.yaw), fz = Math.cos(jeep.yaw);
    head.position.set(jeep.pos.x + fx * 1.9, jeep.y + 0.95, jeep.pos.z + fz * 1.9);
    headTarget.position.set(jeep.pos.x + fx * 30, jeep.y - 0.6 - Math.sin(jeep.pitch || 0) * 30, jeep.pos.z + fz * 30);
    head.intensity = 190;
    headBeam.pos.copy(head.position); headBeam.dir.subVectors(headTarget.position, head.position).normalize(); headBeam.k = 1;
  } else { head.intensity = 0; headBeam.k = 0; }
  return lit;
}
