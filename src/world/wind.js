// One wind for the whole valley (realism step 4). Its direction turns slowly (over minutes) and gusts roll across
// the land along it, so grass, flowers, 3D plants and trees lean the same way, and a gust goes over a meadow and
// then into the forest beyond it, instead of every plant swaying on its own. Strength: main.js, from the weather
// (with the gusts the sound of the wind follows).
import * as THREE from 'three';

export const windShared = { uWindDir: { value: new THREE.Vector2(0.87, 0.49) } };
// a gust at world xz and time t, 0..1: bands across the wind, moving downwind at about 6 m/s, broken up a little
export const GLSL_WIND = /* glsl */`
uniform vec2 uWindDir;
float windGust(vec2 wp, float t) {
  float along = dot(wp, uWindDir), across = dot(wp, vec2(-uWindDir.y, uWindDir.x));
  float g = sin(along * 0.045 - t * 0.27 + sin(across * 0.021) * 1.7) * 0.5 + 0.5;
  return g * g * (0.6 + 0.4 * sin(along * 0.11 - t * 0.6 + across * 0.05));
}`;
let ang = 0.51;
export function updateWind(t) {
  // (a slow wander of about ±35 degrees round the valley's prevailing wind)
  ang = 0.51 + 0.45 * Math.sin(t / 310) + 0.15 * Math.sin(t / 97 + 1.3);
  windShared.uWindDir.value.set(Math.cos(ang), Math.sin(ang));
}
