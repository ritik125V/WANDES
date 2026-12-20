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
export function toggleHeadlights() { headOn = !headOn; autoDone = true; return headOn; }

const near = [];
// night: 0 by day, 1 at night; jeep: the one you drive (or null); p: where you are
export function updateNightLights(night, jeep, p, toast) {
  if (!built) return;
  const n = Math.min(1, Math.max(0, (night - 0.15) / 0.6));
  // the nearest lamps get the real lights (a cheap pass: lamps are few, a few hundred at most)
  near.length = 0;
  if (n > 0.01) for (const L of lampsRef) { const d = (L[0] - p.x) ** 2 + (L[2] - p.z) ** 2; if (d < 120 * 120) near.push([d, L]); }
  near.sort((a, b) => a[0] - b[0]);
  for (let i = 0; i < NEAR; i++) { const l = lights[i], L = near[i]?.[1]; if (L) { l.position.set(L[0], L[1] - 0.2, L[2]); l.intensity = 14 * n; } else l.intensity = 0; }
  // the next 16 light the ground only (the nearest have real lights, which light the ground already)
  const UL = terrainU.uLamps.value;
  for (let i = 0; i < 16; i++) { const L = near[NEAR + i]?.[1]; if (L) UL[i].set(L[0], L[1] - 0.2, L[2], 14 * n); else UL[i].w = 0; }
  // headlights: on by themselves the first night you drive (and say so); H after that
  if (jeep && n > 0.5 && !autoDone) { autoDone = true; headOn = true; toast?.('Headlights on (H to switch them)'); }
  const lit = !!jeep && headOn; jeeps.headOn = headOn;
  if (lit) {
    const fx = Math.sin(jeep.yaw), fz = Math.cos(jeep.yaw);
    head.position.set(jeep.pos.x + fx * 1.9, jeep.y + 0.95, jeep.pos.z + fz * 1.9);
    headTarget.position.set(jeep.pos.x + fx * 30, jeep.y - 0.6 - Math.sin(jeep.pitch || 0) * 30, jeep.pos.z + fz * 30);
    head.intensity = 190;
  } else head.intensity = 0;
  return lit;
}
