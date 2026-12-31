// Weather: one regional state that changes slowly (minutes, not seconds), shaped locally by
// altitude and drifting weather cells, the way mountains make their own weather.
//
//   regional state   clear, fair, cloudy, mist, rain or storm; each lasts many minutes, then
//                    blends into a likely neighbour over a minute or two (rain follows cloud,
//                    storms come out of rain, mist clears into a fine day).
//   local weather    at any point = regional + mountain lift (high ground gathers cloud, rain
//                    and thunder) + drifting cells (one side of the valley can be wet while the
//                    other stays dry). Above the snow line, precipitation falls as snow.
//
// Everything visible follows the local weather at the player: sun and shadows dim under cloud,
// the sky greys, cloud cover thickens and lowers, fog closes in, rain or snow falls, the ground
// darkens and shines when wet, lightning flashes in storms and thunder follows.
// Cost: one instanced draw for the precipitation (density scales with the preset), a few
// uniforms elsewhere; lightning bolts exist only for a fraction of a second.
import { wetU } from './weathered.js';
import * as THREE from 'three';
import { clamp, sm, lerp, nz } from '../core/math.js';
import { hAt } from './data.js';
import { W as WORLD_W } from './layout.js';
import { sky } from './sky.js';
import { terrainU } from './terrain.js';
import { MOST, coverNear } from './cover.js';
import { land } from './landscape.js';

export const KINDS = {
  clear: { cloud: 0.06, rain: 0, storm: 0, wind: 0.25, fog: 0, label: 'Clear' },
  fair: { cloud: 0.34, rain: 0, storm: 0, wind: 0.4, fog: 0.04, label: 'Fair' },
  cloudy: { cloud: 0.72, rain: 0.14, storm: 0, wind: 0.55, fog: 0.22, label: 'Cloudy' },
  mist: { cloud: 0.58, rain: 0.02, storm: 0, wind: 0.08, fog: 1, label: 'Mist' },
  rain: { cloud: 0.92, rain: 0.62, storm: 0.08, wind: 0.65, fog: 0.4, label: 'Rain' },
  storm: { cloud: 1, rain: 0.92, storm: 1, wind: 1, fog: 0.5, label: 'Thunderstorm' },
};
// which weather tends to follow which, with weights
const NEXT = {
  clear: [['fair', 5], ['cloudy', 1], ['mist', 1]],
  fair: [['clear', 3], ['cloudy', 3], ['mist', 0.5]],
  cloudy: [['fair', 3], ['rain', 3], ['mist', 1], ['storm', 1]],
  mist: [['clear', 2], ['fair', 2], ['cloudy', 1]],
  rain: [['cloudy', 3], ['storm', 2], ['fair', 1]],
  storm: [['rain', 3], ['cloudy', 2]],
};
// how long each lasts, in real minutes [min, max]
const STAY = { clear: [10, 20], fair: [8, 16], cloudy: [6, 12], mist: [4, 8], rain: [5, 10], storm: [3, 6] };
export const FREQ = { rare: 1.8, some: 1, often: 0.45 };
const MAX_DROPS = 10000, DROPS = [1200, 3000, 6000, 10000];

const FIELDS = ['cloud', 'rain', 'storm', 'wind', 'fog'];
export const weather = {
  mode: 'natural', freq: 'some',                 // mode: 'natural' or one of KINDS (held)
  fromG: { ...KINDS.fair }, to: 'fair', blend: 1, stay: 0, fade: 120,
  g: { ...KINDS.fair },                           // regional state (blended)
  l: { cloud: 0.3, rain: 0, snow: 0, storm: 0, wind: 0.4, fog: 0, over: 0 },   // local, at the player, smoothed
  wet: 0, flash: 0, windDir: 0.6, drift: new THREE.Vector2(),
  onThunder: null,                                // ({ x, y, z } of the strike, strength) => void, set by the audio side
  led: false, shift: 0, clock: 0,                 // led: somebody else in the room keeps it (net/life.js); the clock its wind turns by
  heart: null,                                    // where the middle of the storm is now
};
try { const s = JSON.parse(localStorage.getItem('wl-weather') || '{}'); if (s.mode) weather.mode = s.mode; if (s.freq) weather.freq = s.freq; } catch (e) { /* ignore */ }
const save = () => { try { localStorage.setItem('wl-weather', JSON.stringify({ mode: weather.mode, freq: weather.freq })); } catch (e) { /* ignore */ } };

const minutes = k => { const [a, b] = STAY[k]; return (a + Math.random() * (b - a)) * 60 * FREQ[weather.freq]; };
function pickNext(k) {
  const opts = NEXT[k], tot = opts.reduce((s, o) => s + o[1], 0); let r = Math.random() * tot;
  for (const [n, w] of opts) { if ((r -= w) <= 0) return n; }
  return opts[0][0];
}
// change the regional weather: blend over `fade` seconds (0 = at once)
export function setWeather(kind, fade = 90) {
  weather.fromG = { ...weather.g };
  weather.to = kind; weather.blend = fade > 0 ? 0 : 1; weather.fade = Math.max(fade, 0.01);
  weather.stay = minutes(kind);
  if (fade <= 0) weather.snap = true;     // (tests, held weather on load) local weather jumps there too
}
export function setWeatherMode(mode) {
  weather.mode = mode; save();
  setWeather(mode === 'natural' ? weather.to : mode, 25);
}
export function setWeatherFreq(f) { weather.freq = f; save(); weather.stay = Math.min(weather.stay, minutes(weather.to)); }

const STORM_R = 620;   // (m: how wide a storm is about its heart)
// local weather at a point (unsmoothed); written into `out`
export function localWeather(x, z, out = {}) {
  const g = weather.g, h = hAt(x, z);
  const hill = sm(30, 280, h);                                       // 0 valley floor .. 1 high ridges
  const mtn = hill * (0.2 + 0.8 * g.cloud);                          // mountains gather cloud unless the air is very dry
  const cell = nz((x + weather.drift.x) / 700, (z + weather.drift.y) / 700);   // drifting showers, -1..1
  out.cloud = clamp(g.cloud + 0.3 * mtn + 0.16 * cell * g.cloud, 0, 1);
  const near = weather.heart ? Math.exp(-((x - weather.heart.x) ** 2 + (z - weather.heart.z) ** 2) / (STORM_R * STORM_R)) : 0, soak = g.storm > 0.3 ? 0.24 + (g.rain - 0.24) * near : g.rain;   // (a storm is a place: far from its heart, grey and hardly a drop)
  const P = soak + 0.55 * mtn * g.cloud + 0.3 * cell * g.cloud * (1 - 0.5 * soak);
  out.rain = sm(0.28, 0.85, P);
  out.storm = clamp(g.storm * 1.1, 0, 1) * near * sm(0.25, 0.55, out.rain);
  out.fog = clamp(g.fog + 0.7 * mtn * sm(0.55, 0.95, out.cloud), 0, 1);  // high ground sits inside the cloud
  out.wind = clamp((g.storm > 0.3 ? 0.5 + (g.wind - 0.5) * near : g.wind) + 0.35 * hill, 0, 1.3);
  out.snow = sm(215, 255, h);                                        // fraction falling as snow
  // a passing shower here?
  let sh = 0, st = 0;
  for (const c of showers) {
    const d2 = ((x - c.x) ** 2 + (z - c.z) ** 2) / (c.r * c.r); if (d2 > 4) continue;
    const v = c.lvl * Math.exp(-d2 * 1.6); sh = Math.max(sh, v); if (c.storm) st = Math.max(st, v);
  }
  if (sh > 0.01) {
    out.cloud = Math.max(out.cloud, clamp(0.45 + 0.6 * sh, 0, 1)); out.rain = Math.max(out.rain, sm(0.1, 0.7, sh));
    out.storm = Math.max(out.storm, sm(0.3, 0.8, st)); out.fog = Math.max(out.fog, 0.3 * sh); out.wind = Math.min(1.3, out.wind + 0.3 * sh);
  }
  // a low mist always hangs about the old house in the woods
  for (const hs of land.houses) if (hs.kind === 'haunted') out.fog = Math.max(out.fog, 0.42 * sm(110, 30, Math.hypot(x - hs.x, z - hs.z)));
  return out;
}

/* ---- showers: rain (sometimes a thunderstorm) that forms in a random place, mostly over the
   mountains, whatever the weather in the valley; it drifts with the wind and dies away after a
   few minutes. From afar: a grey curtain of rain under a dark cloud. ---- */
export const showers = [];
const MAX_SHOWERS = 4;
let showerT = 40, showerMats = [];
const NOISE_GLSL = 'float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }';
function showerMat(cap) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    uniforms: { uA: { value: 0 }, uT: { value: 0 }, uFlash: { value: 0 }, uCol: { value: new THREE.Color() }, uFogCol: { value: new THREE.Color() }, uFogD: { value: 0 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN, vV, vW, vL; void main(){ vUv = uv; vL = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: NOISE_GLSL + `uniform float uA, uT, uFlash, uFogD; uniform vec3 uCol, uFogCol; varying vec2 vUv; varying vec3 vN, vV, vW, vL;
      void main(){
        float dist = length(vV), face = abs(dot(normalize(vN), vV / dist));
        ${cap
          ? 'float n = vn(vW.xz * 0.012 + uT * 0.02) * 0.6 + vn(vW.xz * 0.04 - uT * 0.03) * 0.4; float soft = 1.0 - smoothstep(0.15, 0.95, length(vL.xz)); float a = uA * soft * soft * (0.75 + 0.25 * n) * 0.6; vec3 col = uCol * (0.62 + 0.18 * n);'
          : 'float n = vn(vec2(vUv.x * 46.0, vUv.y * 5.0 + uT * 1.3)) * 0.6 + vn(vec2(vUv.x * 140.0, vUv.y * 16.0 + uT * 3.0)) * 0.4; float vert = smoothstep(0.0, 0.1, vUv.y) * (1.0 - smoothstep(0.5, 0.98, vUv.y)); float a = uA * pow(face, 2.6) * vert * (0.3 + 0.7 * n) * 0.5; vec3 col = uCol * 0.6;'}
        col *= 1.0 + uFlash * 4.0;
        float fogF = 1.0 - exp(-pow(uFogD * dist, 2.0));
        col = mix(col, uFogCol, fogF * 0.8); a *= 1.0 - fogF * 0.55;
        gl_FragColor = vec4(col, a);
      }`,
  });
}
function makeShowerMeshes(scene) {
  for (let i = 0; i < MAX_SHOWERS; i++) {
    const cg = new THREE.CylinderGeometry(1.15, 0.8, 1, 40, 1, true); cg.translate(0, 0.5, 0);
    const curtain = new THREE.Mesh(cg, showerMat(false)), cap = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 12), showerMat(true));
    for (const m of [curtain, cap]) { m.visible = false; m.frustumCulled = false; m.renderOrder = 3; m.name = 'weather'; scene.add(m); }
    showerMats.push({ curtain, cap, used: false });
  }
}
// start a shower at (x, z); random size, strength and life
export function spawnShower(x, z, o = {}) {
  const slot = showerMats.find(s => !s.used); if (!slot) return null;
  slot.used = true;
  const peak = o.peak ?? 0.55 + Math.random() * 0.45;
  const c = { x, z, r: o.r ?? 110 + Math.random() * 130, peak, storm: o.storm ?? (peak > 0.78 && Math.random() < 0.55), age: o.age ?? 0, life: o.life ?? 240 + Math.random() * 360, lvl: 0, strikeT: 4 + Math.random() * 10, flash: 0, slot };
  showers.push(c); return c;
}
/** the sky as it is, for the others in the room: its clock, its drift, where the storm is, and each shower */
let showerN = 0;
export const skyState = () => { const r = v => Math.round(v * 100) / 100, w = weather; return [r(w.clock), r(w.drift.x), r(w.drift.y), w.heart ? [r(w.heart.x), r(w.heart.z)] : 0, w.mode === 'natural' ? showers.map(c => [c.n ||= ++showerN, r(c.x), r(c.z), r(c.r), r(c.peak), c.storm ? 1 : 0, r(c.age), r(c.life)]) : []]; };
/** the same, as the one who keeps it says */
export function skyIs([clock, dx, dy, heart, list], t = weather.clock - weather.shift) {
  const w = weather, num = Number.isFinite; if (![clock, dx, dy].every(num) || !Array.isArray(list)) return; w.shift = clock - t; w.drift.set(dx, dy); if (Array.isArray(heart) && heart.every(num)) w.heart = { x: heart[0], z: heart[1] };
  const ok = list.filter(s => Array.isArray(s) && s.length === 8 && s.every(num) && s[7] > 0).slice(0, MAX_SHOWERS);
  for (const c of showers) if (!ok.some(s => s[0] === c.n)) c.age = c.life;   // (one of your own, or over)
  for (const [n, x, z, r, peak, storm, age, life] of ok) { const c = showers.find(c => c.n === n) || spawnShower(x, z, { r, peak, storm: !!storm, age, life }); if (c) Object.assign(c, { n, x, z, age, life }); }
}
function showerSpot(px, pz) {
  let best = null, bs = -1;
  for (let k = 0; k < 28; k++) {
    const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 830, x = Math.cos(a) * r, z = Math.sin(a) * r, d = Math.hypot(x - px, z - pz);
    if (d < 200) continue;
    const sc = (0.3 + sm(20, 260, hAt(x, z))) * Math.random() * (d < 750 ? 1.3 : 1);   // mostly the mountains, sometimes anywhere
    if (sc > bs) { bs = sc; best = [x, z]; }
  }
  return best;
}
function updateShowers(dt, t, camera, wdx, wdz) {
  const w = weather;
  if (w.mode === 'natural' && !w.led) {
    showerT -= dt;
    if (showerT <= 0) {
      const sp = showerSpot(camera.position.x, camera.position.z); if (sp && showers.length < MAX_SHOWERS) spawnShower(sp[0], sp[1]);
      showerT = (80 + 200 * (1 - w.g.cloud) + 150 * w.g.rain) * FREQ[w.freq] * (0.6 + 0.8 * Math.random());
    }
  }
  const fogCol = rain.parent.fog.color, fogD = rain.parent.fog.density, now = performance.now() / 1000;
  for (let i = showers.length - 1; i >= 0; i--) {
    const c = showers[i];
    c.age += dt; c.x += wdx * dt; c.z += wdz * dt;
    const f = c.age / c.life; c.lvl = c.peak * sm(0, 0.18, f) * (1 - sm(0.7, 1, f)) * (w.mode === 'natural' || w.led ? 1 : 0);
    if (f >= 1 || Math.hypot(c.x, c.z) > 1100) { c.slot.used = false; c.slot.curtain.visible = c.slot.cap.visible = false; showers.splice(i, 1); continue; }
    // lightning in the thunder showers: a flash inside the cloud, thunder after it by distance
    const dist = Math.hypot(c.x - camera.position.x, c.z - camera.position.z);
    if (c.storm && c.lvl > 0.45) { c.strikeT -= dt; if (c.strikeT <= 0) { c.strikeT = 4 + Math.random() * 12; c.flash = 1; const a = Math.random() * 6.283, q = Math.random() * c.r * 0.7, sx = c.x + Math.cos(a) * q, sz = c.z + Math.sin(a) * q; w.onThunder?.({ x: sx, y: hAt(sx, sz) + 160, z: sz }, 0.6 + 0.5 * c.lvl); } }
    c.flash = Math.max(0, c.flash - dt * 5);
    const g = hAt(c.x, c.z), top = Math.max(g + 320, 560), base = Math.min(g, top - 200) - 40;
    const { curtain, cap } = c.slot, near = sm(c.r * 0.45, c.r * 1.3, dist);   // inside it, the drops take over
    curtain.position.set(c.x, base, c.z); curtain.scale.set(c.r * 0.6, top - base, c.r * 0.6);
    cap.position.set(c.x, top, c.z); cap.scale.set(c.r * 1.25, c.r * 0.32, c.r * 1.25);
    for (const [m, a] of [[curtain, c.lvl * near], [cap, sm(0.05, 0.6, c.lvl) * (0.4 + 0.6 * near)]]) {
      const u = m.material.uniforms; u.uA.value = a; u.uT.value = t; u.uFlash.value = c.flash * (0.7 + 0.3 * Math.sin(now * 40));
      u.uCol.value.copy(fogCol).multiplyScalar(0.55); u.uFogCol.value.copy(fogCol); u.uFogD.value = fogD * 0.6;
      m.visible = a > 0.01;
    }
  }
}

let rain, bolt, cloudMat, skyU, hemiBase = 0, fogBase = 0.00062, strikeT = 8, flashes = [], terrainLevel = 0;
const tmp = {}, _v = new THREE.Vector3();

export function buildWeather(scene, quality) {
  terrainLevel = quality.rain ?? 1;
  // precipitation: world-anchored drops wrapped into a box around the camera (no CPU work per drop)
  const base = new THREE.PlaneGeometry(1, 1); base.translate(0, -0.5, 0);
  const geo = new THREE.InstancedBufferGeometry(); geo.index = base.index; geo.setAttribute('position', base.getAttribute('position')); geo.setAttribute('uv', base.getAttribute('uv'));
  const off = new Float32Array(MAX_DROPS * 4);
  for (let i = 0; i < MAX_DROPS; i++) { off[i * 4] = Math.random(); off[i * 4 + 1] = Math.random(); off[i * 4 + 2] = Math.random(); off[i * 4 + 3] = (i + Math.random()) / MAX_DROPS; }
  geo.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 4));
  geo.instanceCount = DROPS[terrainLevel];
  rain = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,   // (a flake's face is turned the other way round: from the front alone it was never seen)
    uniforms: { uTime: { value: 0 }, uAmount: { value: 0 }, uSnow: { value: 0 }, uBox: { value: new THREE.Vector3(30, 20, 30) },
      uWind: { value: new THREE.Vector2() }, uCol: { value: new THREE.Color() }, uFlash: { value: 0 }, uRa: { value: Array.from({ length: MOST }, () => new THREE.Vector4()) }, uRb: { value: Array.from({ length: MOST }, () => new THREE.Vector4()) }, uRn: { value: 0 } },
    vertexShader: /* glsl */`
      uniform vec4 uRa[${MOST}], uRb[${MOST}]; uniform int uRn;
      bool under(vec3 q){ for (int i = 0; i < ${MOST}; i++) { if (i >= uRn) break; vec4 a = uRa[i], b = uRb[i]; vec2 e = q.xz - a.xy; if (q.y > b.z && q.y < b.w && abs(e.x * b.x - e.y * b.y) < a.z && abs(e.x * b.y + e.y * b.x) < a.w) return true; } return false; }
      uniform float uTime, uAmount, uSnow; uniform vec3 uBox; uniform vec2 uWind;
      attribute vec4 aOff; varying vec2 vUv; varying float vA;
      void main(){
        vUv = uv; vA = 0.0;
        if (aOff.w > uAmount) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }   // fewer drops in light rain
        float r = fract(aOff.w * 91.7);
        float fall = mix(mix(8.5, 11.0, r), mix(0.9, 1.6, r), uSnow);
        vec3 vel = vec3(uWind.x * mix(1.0, 0.7, uSnow), -fall, uWind.y * mix(1.0, 0.7, uSnow));
        vec3 p = aOff.xyz * uBox + vel * uTime;
        p.xz += uSnow * vec2(sin(uTime * 1.1 + r * 40.0), cos(uTime * 0.9 + r * 31.0)) * 0.45;   // flakes drift
        vec3 lo = cameraPosition - uBox * vec3(0.5, 0.35, 0.5);
        p = lo + mod(p - lo, uBox);                                   // wrap into the box around the camera
        if (uRn > 0 && (under(p) || under(p + normalize(vel) * mix(0.7, 0.05, uSnow)))) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }   // none under a roof (cover.js)
        vec3 V = p - cameraPosition; float d = length(V);
        vA = smoothstep(0.6, 2.0, d) * (1.0 - smoothstep(10.0, 15.0, d)) * mix(1.0, 0.8, r);
        vec3 dir = normalize(vel);
        vec3 side = normalize(cross(dir, V / max(d, 1e-3)));
        // at least about a pixel wide at any distance, so drops never shimmer in and out
        float len = mix(0.6 + 0.4 * r, 0.06, uSnow), wid = mix(0.016, 0.06, uSnow) + d * 0.0016;
        vec3 up = mix(dir, normalize(cross(side, V)), uSnow);           // flakes face the camera
        vec3 w = p + side * position.x * wid - up * position.y * len;
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uCol; uniform float uSnow, uFlash; varying vec2 vUv; varying float vA;
      void main(){
        float across = 1.0 - abs(vUv.x * 2.0 - 1.0);
        float rainA = across * smoothstep(0.0, 0.3, vUv.y) * 0.5;
        float snowA = smoothstep(0.5, 0.15, length(vUv - 0.5)) * 0.85;
        float a = mix(rainA, snowA, uSnow) * vA;
        if (a < 0.004) discard;
        gl_FragColor = vec4(uCol * mix(1.6, 3.4, uSnow) + uFlash * 2.0, a);
      }`,
  }));
  rain.name = 'weather'; rain.frustumCulled = false; rain.renderOrder = 5; rain.layers.set(1); scene.add(rain);

  // lightning bolt: a jagged bright ribbon, rebuilt per strike
  bolt = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 6.5, 8), transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  bolt.name = 'weather'; bolt.visible = false; bolt.frustumCulled = false; scene.add(bolt);

  // sky: grey it under overcast; the sky lighting and fog colour are read back from it
  skyU = sky.mesh.material.uniforms;
  skyU.uOver = { value: 0 }; skyU.uDark = { value: 0 };
  sky.mesh.material.fragmentShader = 'uniform float uOver; uniform float uDark;\n' + sky.mesh.material.fragmentShader.replace(
    'gl_FragColor = vec4( texColor * skyScale, 1.0 );',
    'vec3 grey = vec3(dot(texColor, vec3(0.2126, 0.7152, 0.0722))) * vec3(0.93, 0.96, 1.0) * mix(0.9, 0.38, uDark);\n\tgl_FragColor = vec4( mix(texColor, grey, uOver) * skyScale, 1.0 );');
  sky.mesh.material.needsUpdate = true;

  // clouds: cover, darkness, lightning glow and the mountains' pull, from a small height map
  cloudMat = sky.clouds.material;
  const N = 64, hm = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) hm[j * N + i] = Math.round(255 * sm(30, 280, hAt((i + 0.5) / N * WORLD_W - WORLD_W / 2, (j + 0.5) / N * WORLD_W - WORLD_W / 2)));
  // blur it well (about 250 m) so cloud gathers softly over the heights instead of tracing the ridges
  for (let pass = 0; pass < 3; pass++) {
    const src = hm.slice();
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      let s = 0, c = 0;
      for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) { const x = i + di, y = j + dj; if (x >= 0 && y >= 0 && x < N && y < N) { s += src[y * N + x]; c++; } }
      hm[j * N + i] = Math.round(s / c);
    }
  }
  const hTex = new THREE.DataTexture(hm, N, N, THREE.RedFormat); hTex.magFilter = hTex.minFilter = THREE.LinearFilter; hTex.needsUpdate = true;
  Object.assign(cloudMat.uniforms, { uFogK: { value: 0 }, uFogCol: { value: new THREE.Color() }, uCov: { value: 0 }, uMtn: { value: 0.3 }, uDark: { value: 0 }, uFlash: { value: 0 }, tHill: { value: hTex }, uWorld: { value: WORLD_W } });
  cloudMat.fragmentShader = 'uniform float uCov, uMtn, uDark, uFlash, uWorld, uFogK; uniform vec3 uFogCol; uniform sampler2D tHill;\n' + cloudMat.fragmentShader
    .replace('float n=f(p); float cov=smoothstep(0.0,0.55,n+0.05);',   // (sky.js: what tears the edges comes after it)

      'float hill=texture2D(tHill,clamp(vW.xz/uWorld+0.5,0.0,1.0)).r;\n        float n=f(p); float cov=smoothstep(0.0,0.55,n+0.05+uCov+uMtn*hill*clamp(0.6+n,0.0,1.2));')
    .replace('gl_FragColor=vec4(col,cov*fade*0.9);',
      'col*=mix(1.0,0.32,uDark*cov); col+=vec3(0.75,0.8,1.0)*uFlash*cov;\n        float fogT=exp(-uFogK*length(vW-cameraPosition)); col=mix(uFogCol,col,fogT);   // lost in mist and rain\n        gl_FragColor=vec4(col,cov*fade*mix(0.9,0.98,uDark)*mix(0.35,1.0,fogT));');
  cloudMat.needsUpdate = true;

  fogBase = scene.fog.density;
  // start fair or clear so the first look at the valley is a pleasant one, unless a weather is held
  if (weather.mode !== 'natural' && KINDS[weather.mode]) { weather.to = weather.mode; Object.assign(weather.g, KINDS[weather.mode]); }
  else { weather.to = Math.random() < 0.6 ? 'fair' : 'clear'; Object.assign(weather.g, KINDS[weather.to]); }
  weather.fromG = { ...weather.g }; weather.blend = 1; weather.stay = minutes(weather.to);
}

// (called at the end of buildWeather) the hills already have a shower or two going
function initShowers(scene) {
  makeShowerMeshes(scene);
  for (let k = 0; k < 2; k++) { const sp = showerSpot(0, 0); if (sp) spawnShower(sp[0], sp[1], { age: 40 + Math.random() * 80 }); }
}
export function setRainDetail(level) { if (rain) { terrainLevel = level; rain.geometry.instanceCount = DROPS[level]; } }

// a cloud-to-ground strike somewhere in the hills, usually in front of the camera
function strike(camera, strength) {
  // (within half a kilometre or so of the heart of the storm, never on top of you)
  const a = Math.random() * 6.283, q = Math.sqrt(Math.random()) * 620; let x = weather.heart.x + Math.cos(a) * q, z = weather.heart.z + Math.sin(a) * q;
  let dist = Math.hypot(x - camera.position.x, z - camera.position.z); if (dist < 170) { const k = 170 / Math.max(dist, 1); x = camera.position.x + (x - camera.position.x) * k; z = camera.position.z + (z - camera.position.z) * k; dist = 170; }
  const top = sky.clouds.position.y, bot = hAt(x, z);
  const pos = [], idx = [];
  const ribbon = (x0, y0, z0, y1, w, wander) => {
    let px = x0, pz = z0, n = 0;
    const steps = 16, base = pos.length / 3;
    for (let i = 0; i <= steps; i++) {
      const y = lerp(y0, y1, i / steps);
      if (i) { px += (Math.random() - 0.5) * wander; pz += (Math.random() - 0.5) * wander; }
      const ww = w * (1 - 0.6 * i / steps);
      pos.push(px - ww, y, pz, px + ww, y, pz, px, y, pz - ww, px, y, pz + ww); n++;
      if (i) { const a = base + (i - 1) * 4, b = base + i * 4; idx.push(a, a + 1, b, a + 1, b + 1, b, a + 2, a + 3, b + 2, a + 3, b + 3, b + 2); }
    }
    return [px, pz];
  };
  ribbon(x, top, z, bot, 3 + dist * 0.002, 70);
  for (let b = 0; b < 2; b++) { const y0 = lerp(top, bot, 0.25 + Math.random() * 0.4); ribbon(x + (Math.random() - 0.5) * 60, y0, z + (Math.random() - 0.5) * 60, y0 - (top - bot) * 0.25, 1.5, 60); }
  const g = bolt.geometry; g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeBoundingSphere();
  const t0 = performance.now() / 1000;
  flashes = [[t0, 0.07, 1], [t0 + 0.11, 0.05, 0.6], [t0 + 0.2 + Math.random() * 0.1, 0.12, 0.9 * Math.random()]];
  bolt.userData.until = t0 + 0.32;
  weather.onThunder?.({ x, y: bot + 160, z }, 0.7 + 0.5 * strength); weather.struck = { x, z, dist };
}

const KEYS = ['cloud', 'rain', 'snow', 'storm', 'wind', 'fog'];
// per frame: advance the regional weather, sample it at the player, drive every effect
export function updateWeather(dt, t, camera, player) {
  const w = weather;
  // regional state
  if (w.blend < 1) w.blend = Math.min(1, w.blend + dt / w.fade);
  const a = w.fromG, b = KINDS[w.to], k = sm(0, 1, w.blend);
  for (const f of FIELDS) w.g[f] = lerp(a[f], b[f], k);
  if (w.blend >= 1 && w.mode === 'natural' && !w.led) {
    w.stay -= dt;
    if (w.stay <= 0) { w.fromG = { ...w.g }; w.to = pickNext(w.to); w.blend = 0; w.fade = 60 + Math.random() * 120; w.stay = minutes(w.to); }
  }
  // the wind turns slowly and carries the weather cells across the map
  w.clock = t + w.shift; w.windDir = 0.6 + nz(w.clock * 0.003, 7.7) * 1.4;
  const wsp = 4 + 10 * w.g.wind;
  w.drift.x -= Math.cos(w.windDir) * wsp * dt; w.drift.y -= Math.sin(w.windDir) * wsp * dt;
  if (!showerMats.length) initShowers(rain.parent);
  updateShowers(dt, t, camera, Math.cos(w.windDir) * wsp * 0.8, Math.sin(w.windDir) * wsp * 0.8);

  // a storm is somewhere. Left to itself it comes over the edge of the map and crosses it in five minutes or so, whoever is where; asked for
  // (the menu), it stands near you first, and the next one comes for you again
  if (w.g.storm > 0.3) {
    const c = Math.cos(w.windDir), s = Math.sin(w.windDir), v = 5 + 4 * w.g.wind, P = player.pos;
    if (!w.heart) { if (w.mode === 'natural' && !w.snap) { const o = (Math.random() - 0.5) * 1100; w.heart = { x: -c * 1350 - s * o, z: -s * 1350 + c * o }; } else { const b = w.snap ? 120 : 800; w.heart = { x: P.x - c * b - s * 90, z: P.z - s * b + c * 90 }; } }
    const H = w.heart; H.x += c * v * dt; H.z += s * v * dt; const f = w.mode === 'natural' ? H.x * c + H.z * s : (H.x - P.x) * c + (H.z - P.z) * s; if (f > 1500) w.heart = null;
  } else if (w.g.storm < 0.1) w.heart = null;

  // local weather at the player, eased so walking into a shower takes some seconds
  localWeather(player.pos.x, player.pos.z, tmp);
  const e = w.snap ? 1 : Math.min(1, dt / 6); w.snap = false;
  for (const f of KEYS) w.l[f] += (tmp[f] - w.l[f]) * e;
  const L = w.l, precip = L.rain;
  L.over = sm(0.35, 1.0, L.cloud);

  // wetness: soaks in within a minute of rain, dries over several minutes (faster in sun)
  const wetting = precip * (1 - L.snow * 0.7);
  if (wetting > 0.05) w.wet = Math.min(1, w.wet + wetting * dt / 45);
  else w.wet = Math.max(0, w.wet - dt / 420 * (0.4 + (1 - L.over) * sky.day));
  terrainU.uWet.value = wetU.value = w.wet;

  // sunlight and sky under cloud
  const shade = 1 - 0.85 * L.over;
  if (sky.csm) for (const l of sky.csm.lights) l.intensity = sky.sunI * shade;
  skyU.uOver.value = L.over; skyU.uDark.value = sm(0.3, 1, L.storm + 0.35 * precip);
  if (Math.abs(L.over - (sky.envOver ?? -1)) > 0.04) sky.envDirty = true;

  // lightning
  if (w.g.storm > 0.3 && w.heart) { strikeT -= dt; if (strikeT <= 0) { strike(camera, 0.4 + 0.6 * w.g.storm); strikeT = 6 + Math.random() * 16; } }   // (wherever you are: whether it is seen and heard is a matter of how far)
  const now = performance.now() / 1000; let fl = 0;
  for (const [t0, d, s] of flashes) if (now >= t0 && now < t0 + d) fl = Math.max(fl, s * (1 - (now - t0) / d));
  if (w.struck) fl *= 0.12 + 0.88 * Math.exp(-w.struck.dist / 900);   // (a flash beyond the hills is a glimmer)
  w.flash = fl; bolt.visible = now < (bolt.userData.until || 0) && fl > 0.05;
  sky.hemi.intensity = sky.hemiI + L.over * 0.25 * sky.day + fl * 2.5 + (sky.sight || 0);

  // clouds: thicker, lower and darker as the weather turns
  const cu = cloudMat.uniforms;
  cu.uCov.value = lerp(-0.45, 0.75, L.cloud); cu.uMtn.value = 0.15 + 0.45 * w.g.cloud; cu.uDark.value = sm(0.4, 1, L.cloud) * (0.5 + 0.5 * sm(0, 0.7, precip + L.storm)); cu.uFlash.value = fl;
  sky.clouds.position.y = lerp(1300, 700, sm(0.3, 1, L.cloud));

  // fog closes in with mist, rain and cloud on the heights
  const scene = rain.parent;
  const dark = 1 - 0.3 * precip * L.over - 0.25 * L.storm;
  if (sky.fogCol) { scene.fog.color.copy(sky.fogCol).multiplyScalar(dark); if (scene.background?.isColor) scene.background.copy(scene.fog.color); }
  const high = (1 - 0.5 * sm(60, 420, camera.position.y)) * (1 - 0.35 * sm(900, 1500, Math.max(Math.abs(camera.position.x), Math.abs(camera.position.z))));   // (haze lies low: from an aeroplane you see further)
  scene.fog.density = fogBase * high + 0.0062 * Math.pow(L.fog, 1.5) + 0.0024 * precip;
  cu.uFogK.value = (scene.fog.density - fogBase * high) * 0.8; cu.uFogCol.value.copy(scene.fog.color);

  // precipitation
  const ru = rain.material.uniforms;
  ru.uTime.value = t; ru.uAmount.value = sm(0.02, 1, precip); ru.uSnow.value = L.snow;
  ru.uWind.value.set(Math.cos(w.windDir), Math.sin(w.windDir)).multiplyScalar((0.6 + 2.6 * L.wind) * (1 - 0.5 * L.snow));
  ru.uCol.value.copy(sky.horizon).multiplyScalar((0.6 + 0.4 * sky.day) * dark); ru.uFlash.value = fl;
  rain.visible = precip > 0.02; if (rain.visible) ru.uRn.value = coverNear(camera.position, t, ru.uRa.value, ru.uRb.value);
}

export function weatherLabel() {
  const L = weather.l;
  if (L.rain > 0.08) {
    const snow = L.snow > 0.5, word = snow ? 'snow' : 'rain';
    if (L.storm > 0.35 && !snow) return 'Thunderstorm';
    return (L.rain < 0.35 ? 'Light ' : L.rain > 0.75 ? 'Heavy ' : '') + word;
  }
  if (L.fog > 0.55) return L.cloud > 0.7 ? 'In the clouds' : 'Mist';
  return L.cloud > 0.75 ? 'Overcast' : L.cloud > 0.45 ? 'Cloudy' : L.cloud > 0.2 ? 'Fair' : 'Clear';
}
