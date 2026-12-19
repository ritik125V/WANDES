// The hills beyond the map: layer after layer of forested Lesser Himalayan ridges, each paler and
// bluer with distance, and on the northern horizon the Greater Himalaya: a white wall of snow
// peaks that turns pink and gold at sunrise and sunset (the view from Nainital, Kausani, Binsar).
// The peaks are shaped after the real skyline (a three-summit massif like Trishul, a twin summit
// like Nanda Devi, a broad dome, a row of five like Panchachuli) but are not exact copies.
//
// Everything follows the camera across the ground (they are "at the horizon"), but keeps its
// height, so climbing a hill lifts you over the near ridges. One draw call per ring, no shadows.
import * as THREE from 'three';
import { clamp, sm, lerp, rng, nz, fbm } from '../core/math.js';
import { sky, skyUniforms } from './sky.js';

export const far = { group: new THREE.Group(), rings: [], snow: null, mist: [] };

const VERT = /* glsl */`
attribute vec3 color; attribute vec3 nrm;
varying vec3 vCol; varying vec3 vN; varying float vY; varying float vH;
uniform float uTop;
void main() {
  vCol = color; vN = nrm; vY = position.y; vH = clamp(position.y / uTop, 0.0, 1.0);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const FRAG = /* glsl */`
varying vec3 vCol; varying vec3 vN; varying float vY; varying float vH;
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform float uSunI; uniform vec3 uSky; uniform vec3 uFog;
uniform float uHaze; uniform float uHazeTop; uniform float uGlow; uniform float uNight; uniform float uWx; uniform float uSnow;
void main() {
  vec3 n = normalize(vN);
  float ndl = max(dot(n, uSunDir), 0.0);
  // diffuse under the sun and the open sky (same units as the rest of the lit world)
  vec3 lit = vCol / 3.14159 * (uSunCol * uSunI * ndl + uSky * 2.4 * (0.55 + 0.45 * n.y));
  // the snow: a rim of warm alpenglow when the sun is low, a cold blue under the moon
  if (uSnow > 0.5) {
    float snowy = smoothstep(0.62, 0.78, vCol.r);
    lit += snowy * vec3(1.0, 0.45, 0.32) * uGlow * 0.55 * (0.4 + 0.6 * vH);
    lit = mix(lit, vCol * vec3(0.05, 0.07, 0.12), uNight * 0.85);
  }
  // aerial perspective: denser low down (valley haze), thinner at the tops; weather swallows it all
  float haze = clamp(mix(uHaze, uHazeTop, vH) + uWx, 0.0, 1.0);
  vec3 col = mix(lit, uFog, haze);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function material(haze, hazeTop, top, snow) {
  return new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, fog: false,
    uniforms: {
      uSunDir: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Color() }, uSunI: { value: 1 }, uSky: { value: new THREE.Color() }, uFog: { value: new THREE.Color() },
      uHaze: { value: haze }, uHazeTop: { value: hazeTop }, uGlow: { value: 0 }, uNight: { value: 0 }, uWx: { value: 0 }, uTop: { value: top }, uSnow: { value: snow ? 1 : 0 },
    },
  });
}

// a band round the horizon: cols columns over [a0, a1] (0 = north, clockwise), rows from base to the
// profile; profile(a) -> height, colour(a, y, top, slope) -> [r, g, b]
function band(r, a0, a1, cols, rows, base, profile, colour) {
  const pos = [], col = [], nrm = [], idx = [], da = (a1 - a0) / cols;
  const H = new Float32Array(cols + 1); for (let i = 0; i <= cols; i++) H[i] = profile(a0 + i * da);
  for (let i = 0; i <= cols; i++) {
    const a = a0 + i * da, sx = Math.sin(a), sz = -Math.cos(a);          // a = 0 looks north (-z)
    const w = Math.max(1, Math.round(cols / 60)), i0 = Math.max(0, i - w), i1 = Math.min(cols, i + w);
    const dh = (H[i1] - H[i0]) / ((i1 - i0) * da * r);   // slope along the ridge, over a few hundred metres: whole faces light together (no stripes)
    for (let k = 0; k <= rows; k++) {
      const t = k / rows, y = lerp(base, H[i], Math.pow(t, 0.8));
      // the face looks back toward the middle; tilted along the ridge by its slope, and up near the crest
      const up = 0.35 + 0.9 * t * t, tx = Math.cos(a), tz = Math.sin(a);
      const tilt = clamp(dh * 1.5, -1.2, 1.2) * t;   // the ridge's slope shapes the light near the crest; lower down the face is even
      const n = new THREE.Vector3(-sx - tx * tilt, up, -sz - tz * tilt).normalize();
      pos.push(sx * r, y, sz * r); nrm.push(n.x, n.y, n.z);
      const c = colour(a, y, H[i], Math.abs(dh) * t, t); col.push(c[0], c[1], c[2]);
    }
  }
  const R1 = rows + 1;
  for (let i = 0; i < cols; i++) for (let k = 0; k < rows; k++) { const a = i * R1 + k, b = a + R1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('nrm', new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex(idx); g.computeBoundingSphere(); g.boundingSphere.radius = r * 2;
  return g;
}

// ridged noise along the horizon (sharp crests, rounded valleys)
const ridged = (a, f, oct, seed) => { let s = 0, w = 0.5, ff = f; for (let o = 0; o < oct; o++) { s += w * (1 - Math.abs(nz(a * ff + seed, seed * 0.37 + o * 7.1))); w *= 0.5; ff *= 2.1; } return s; };

export function buildFarRanges(scene, lite) {
  far.group.name = 'farRanges'; far.group.renderOrder = -1;
  // the Lesser Himalaya: forested ridges, nearer ones darker and taller on the sky
  const RINGS = lite
    ? [{ r: 4300, lo: 60, hi: 260, haze: 0.66, top: 0.5, seed: 11, f: 4 }]
    : [{ r: 3900, lo: 60, hi: 250, haze: 0.6, top: 0.42, seed: 11, f: 4 }, { r: 4700, lo: 70, hi: 280, haze: 0.74, top: 0.58, seed: 19, f: 3.5 }];
  for (const R of RINGS) {
    const prof = a => lerp(R.lo, R.hi, clamp(0.5 + 0.75 * fbm(Math.cos(a) * R.f * 0.35 + R.seed, Math.sin(a) * R.f * 0.35, 4), 0, 1)) + 6 * nz(a * 60 + R.seed, 1.1);
    const g = band(R.r, 0, Math.PI * 2, lite ? 360 : 720, 3, -160, prof, (a, y, top, sl, t) => {
      const v = 0.75 + 0.25 * nz(a * 40 + R.seed, y * 0.02);
      const pine = 0.5 + 0.5 * nz(a * 6 + R.seed * 3, 1.7);   // darker deodar / pine slopes and paler oak
      return [lerp(0.06, 0.1, pine) * v, lerp(0.11, 0.15, pine) * v, lerp(0.06, 0.08, pine) * v];
    });
    const m = new THREE.Mesh(g, material(R.haze, R.top, R.hi, false)); m.frustumCulled = false; m.renderOrder = -1;
    far.group.add(m); far.rings.push(m);
  }
  // the Greater Himalaya, across the north
  const PEAKS = [
    // [azimuth, height, half-width, sharpness]; each peak rises from the crest line, so its flanks run the
    // whole half-width (massifs, not spires: a 5 km-off summit spans a good part of the view)
    // three summits in a row (Trishul-like)
    [-0.46, 560, 0.15, 1.35], [-0.375, 600, 0.15, 1.45], [-0.29, 545, 0.15, 1.35],
    // a high twin summit (Nanda Devi-like) and its long east ridge
    [-0.09, 660, 0.2, 1.55], [-0.025, 618, 0.15, 1.5], [0.07, 480, 0.26, 1.1],
    // a broad snow dome (Nanda Kot-like)
    [0.24, 540, 0.2, 0.9],
    // a row of five (Panchachuli-like)
    [0.43, 505, 0.1, 1.4], [0.475, 540, 0.1, 1.5], [0.52, 520, 0.1, 1.4], [0.565, 495, 0.1, 1.4], [0.61, 470, 0.1, 1.3],
    // lesser snow peaks out to the sides
    [-0.78, 430, 0.18, 1.2], [-0.62, 470, 0.15, 1.3], [0.8, 440, 0.17, 1.2], [0.98, 400, 0.2, 1.1], [-0.98, 380, 0.2, 1.1],
  ];
  const SR = 5400, A0 = -1.25, A1 = 1.25;
  // (the summits must clear the near hills at the edge of the map, so they stand taller than the real range,
  // ~100 km off, would; they reach
  // ~15 degrees, enough to stand over the hills at the map edge; broad massifs a mountain can have, not needles)
  const K = 2.3, WIDE = 1.7, SOFT = 0.75;
  const sProf = a => {
    const edge = sm(A0, A0 + 0.25, a) * sm(A1, A1 - 0.25, a);
    let h = (380 + 220 * fbm(a * 5 + 41, 0.7, 4)) * edge;                     // the main crest line
    const crest = h;
    for (const [pa, ph, w, sh] of PEAKS) { const d = Math.abs(a - pa) / (w * (w < 0.12 ? 1.2 : WIDE)); if (d < 1) { const e = 1 - d, f = e * e * (3 - 2 * e); h = Math.max(h, crest + Math.max(0, ph * K - crest) * Math.pow(f, sh * SOFT) * (0.96 + 0.04 * nz(a * 40, pa * 9))); } }
    // broken rock on the ridges: sharper where the range is high
    const rough = 1 - Math.abs(nz(a * 22, 7) * 2 - 1);
    return h + 18 * rough * rough * sm(800, 1400, h) * edge;
  };
  const snowG = band(SR, A0, A1, lite ? 700 : 1200, lite ? 12 : 22, 0, sProf, (a, y, top, sl, t) => {
    // snow on the summits, grey-blue rock on the ridges between; streaks run down and across the faces
    // like gullies (noise in height as well as along the range), not straight down like stripes
    const g = (f, k) => nz(a * f + y * 0.006, y * 0.004 + k);
    const line = 640 + 70 * g(8, 3.3);
    const steep = sm(1.0, 2.0, sl) * (0.65 + 0.35 * g(30, 1.7));
    const snow = sm(line - 45, line + 45, y) * (1 - steep * 0.6);
    const rock = 0.3 + 0.05 * g(24, 5.1);
    const s = 0.9 + 0.04 * g(16, 2.2);
    return [lerp(rock * 0.95, s, snow), lerp(rock * 0.92, s * 1.0, snow), lerp(rock * 0.9, s * 1.04, snow)];
  });
  far.snow = new THREE.Mesh(snowG, material(0.62, 0.32, 660 * K, true)); far.snow.frustumCulled = false; far.snow.renderOrder = -2;
  far.group.add(far.snow);
  // morning mist lying in the valleys between the near ridges (not on Low)
  if (!lite) for (const [r, h] of [[2100, 40], [3000, 55]]) {
    const g = new THREE.CylinderGeometry(r, r, h, 160, 1, true), uv = g.attributes.uv;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
      uniforms: { uCol: { value: new THREE.Color() }, uA: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 vUv; uniform vec3 uCol; uniform float uA; void main(){ float a = uA * smoothstep(1.0, 0.0, vUv.y) * smoothstep(0.0, 0.25, vUv.y); gl_FragColor = vec4(uCol, a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    }));
    m.position.y = h / 2 + 5; m.frustumCulled = false; m.renderOrder = 1;
    far.group.add(m); far.mist.push(m);
  }
  scene.add(far.group);
}

const _f = new THREE.Color();
export function updateFarRanges(camera, fogDensity, fogBase) {
  if (!far.snow) return;
  far.group.position.set(camera.position.x, 0, camera.position.z);
  const fog = sky.fogCol || _f.setRGB(0.5, 0.6, 0.75);
  // weather: mist and rain swallow the far hills (the snow range first, it is furthest)
  const wx = clamp((fogDensity / fogBase - 1) * 0.35, 0, 1);
  const over = skyUniforms.skyCol.value;
  for (const m of [...far.rings, far.snow]) {
    const u = m.material.uniforms;
    u.uSunDir.value.copy(sky.lightDir); u.uSunCol.value.copy(sky.sunColor); u.uSunI.value = sky.sunI; u.uSky.value.copy(over); u.uFog.value.copy(fog);
    u.uGlow.value = sky.gold; u.uNight.value = sky.night; u.uWx.value = wx * (m === far.snow ? 1.4 : 1);
  }
  // mist: thickest in the early morning and after rain, gone by midday
  const tod = sky.tod, morning = sm(4.8, 6.5, tod) * (1 - sm(8.5, 11, tod));
  for (const m of far.mist) { const u = m.material.uniforms; u.uCol.value.copy(fog).multiplyScalar(1.15); u.uA.value = clamp(morning * 0.75 + wx * 0.3, 0, 0.85); m.visible = u.uA.value > 0.01; }
}
