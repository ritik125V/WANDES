// Butterflies over the flowers, pollen drifting in the sun, fireflies at night. All GPU-animated around the wanderer.
import * as THREE from 'three';
import { hAt, mask } from './data.js';
import { gardenAt, land } from './landscape.js';

// Fireflies (jugnu) live in only three glades: the meadows in three of the flower gardens, below the tree line,
// each ~20 m across, about 0.1% of the map together. (They used to be everywhere round the camera at night,
// 300 bright dots on screen wherever you stood.)
const GLADES = 3, GLADE_R = 21;
const U = { uTime: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uDay: { value: 1 }, uPx: { value: 1 },
  uGlade: { value: Array.from({ length: GLADES }, () => new THREE.Vector4(0, -1e4, 0, 0)) } };
let gladesSet = false;
function placeGlades() {
  const g = (land.gardens || []).filter(o => hAt(o.x, o.z) < 120).slice(0, GLADES); if (!g.length) return;
  g.forEach((o, i) => U.uGlade.value[i].set(o.x, hAt(o.x, o.z), o.z, GLADE_R)); gladesSet = true;
}
let butterflies, motes;
const BF = 48, BF_R = 38;
const bfState = [];

function wingTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const drawWing = (hueA, hueB) => {
    g.clearRect(0, 0, 128, 128);
    const grd = g.createRadialGradient(10, 64, 4, 30, 64, 110); grd.addColorStop(0, hueA); grd.addColorStop(0.7, hueB); grd.addColorStop(1, '#1a1208');
    g.fillStyle = grd; g.beginPath(); g.moveTo(4, 60); g.bezierCurveTo(40, -10, 125, 4, 118, 44); g.bezierCurveTo(112, 66, 60, 62, 4, 64);
    g.bezierCurveTo(50, 70, 100, 82, 90, 112); g.bezierCurveTo(78, 128, 30, 110, 4, 68); g.fill();
    g.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(95 - i * 7, 30 + i * 3, 3, 0, 7); g.fill(); }
  };
  const atlas = document.createElement('canvas'); atlas.width = 512; atlas.height = 128; const ag = atlas.getContext('2d');
  [['#ffb347', '#e0661a'], ['#fff6c2', '#f2d64b'], ['#9fd3ff', '#3a6fd8'], ['#ffffff', '#d9d4c8']].forEach(([a, b], i) => { drawWing(a, b); ag.drawImage(c, i * 128, 0); });
  const t = new THREE.CanvasTexture(atlas); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildFauna(scene) {
  // butterflies: two wing quads per instance, flapped in the vertex shader
  const wing = new THREE.PlaneGeometry(0.06, 0.06); wing.translate(0.03, 0, 0);
  const g = new THREE.InstancedBufferGeometry();
  const L = wing.clone(), Rg = wing.clone(); Rg.scale(-1, 1, 1);
  const pos = [...L.attributes.position.array, ...Rg.attributes.position.array];
  const uv = [...L.attributes.uv.array, ...Rg.attributes.uv.array];
  const side = []; for (let i = 0; i < 4; i++) side.push(1); for (let i = 0; i < 4; i++) side.push(-1);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 1));
  g.setIndex([0, 2, 1, 2, 3, 1, 4, 5, 6, 6, 5, 7]);
  const iPos = new THREE.InstancedBufferAttribute(new Float32Array(BF * 4), 4); iPos.setUsage(THREE.DynamicDrawUsage);
  const iSeed = new THREE.InstancedBufferAttribute(new Float32Array(BF * 2).map(() => Math.random()), 2);
  g.setAttribute('iPos', iPos); g.setAttribute('iSeed', iSeed); g.instanceCount = BF;
  butterflies = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { map: { value: wingTexture() }, uTime: U.uTime, uDay: U.uDay }, side: THREE.DoubleSide, alphaTest: 0.5,
    vertexShader: `attribute float aSide; attribute vec4 iPos; attribute vec2 iSeed; uniform float uTime; varying vec2 vUv; varying float vShade;
      void main(){ float flap = sin(uTime * (16.0 + iSeed.x * 8.0) + iSeed.y * 30.0) * 1.1;
        vec3 p = position * 2.2; float ang = flap * aSide;
        vec3 w = vec3(cos(ang) * p.x, abs(p.x) * sin(flap) * 0.9, p.y);
        float h = iPos.w; vec3 q = vec3(w.x * cos(h) - w.z * sin(h), w.y, w.x * sin(h) + w.z * cos(h));
        vUv = vec2((floor(iSeed.x * 4.0) + (aSide > 0.0 ? uv.x : 1.0 - uv.x)) * 0.25, uv.y);
        vShade = 0.75 + 0.25 * sin(flap);
        gl_Position = projectionMatrix * viewMatrix * vec4(iPos.xyz + q, 1.0); }`,
    fragmentShader: `uniform sampler2D map; uniform float uDay; varying vec2 vUv; varying float vShade;
      void main(){ vec4 c = texture2D(map, vUv); if (c.a < 0.5) discard; gl_FragColor = vec4(c.rgb * vShade * (0.25 + 0.75 * uDay) * 1.3, 1.0);
      #include <colorspace_fragment>
      }`,
  }));
  butterflies.name = 'fauna'; butterflies.frustumCulled = false; butterflies.layers.set(1); scene.add(butterflies);
  for (let i = 0; i < BF; i++) bfState.push({ x: 0, z: 0, y: 0, tx: 0, tz: 0, ty: 0, h: 0, t: 0, rest: 0, ok: false });

  // pollen and seeds by day, fireflies at night: points wrapped around the camera
  const MN = 900, mp = new Float32Array(MN * 3), ms = new Float32Array(MN);
  for (let i = 0; i < MN; i++) { mp[i * 3] = Math.random() * 40; mp[i * 3 + 1] = Math.random() * 6; mp[i * 3 + 2] = Math.random() * 40; ms[i] = Math.random(); }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3)); mg.setAttribute('aS', new THREE.BufferAttribute(ms, 1));
  motes = new THREE.Points(mg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U,
    vertexShader: `attribute float aS; uniform float uTime; uniform vec3 uCenter; uniform float uDay; uniform float uPx; uniform vec4 uGlade[${GLADES}]; varying float vA; varying vec3 vC;
      void main(){ vec3 p = position + vec3(sin(uTime * 0.3 + aS * 40.0) * 1.5 + uTime * 0.25, sin(uTime * 0.5 + aS * 17.0) * 0.6, cos(uTime * 0.27 + aS * 23.0) * 1.5);
        p.xz = uCenter.xz + mod(p.xz - uCenter.xz + 20.0, 40.0) - 20.0; p.y += uCenter.y - 1.0;
        vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        float night = 1.0 - smoothstep(0.05, 0.3, uDay);
        float blink = smoothstep(0.55, 1.0, sin(uTime * (1.2 + aS) + aS * 50.0));
        float glade = 0.0;   // (inside one of the glades, fading out at its edge)
        for (int k = 0; k < ${GLADES}; k++) glade = max(glade, 1.0 - smoothstep(uGlade[k].w * 0.6, uGlade[k].w, length(p.xz - uGlade[k].xz)));
        float fly = blink * step(aS, 0.3) * glade * 0.9;
        vA = mix(0.35 * step(aS, 0.5), fly, night) * (1.0 - smoothstep(14.0, 20.0, length(mv.xyz)));
        vC = mix(vec3(1.0, 0.95, 0.8), vec3(0.8, 1.0, 0.4) * 1.5, night);
        gl_PointSize = max(mix(0.012, 0.045, night) * uPx / max(-mv.z, 0.3), 1.0); }`,
    fragmentShader: `varying float vA; varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(vC, vA * pow(1.0 - d * 2.0, 2.0)); }`,
  }));
  motes.name = 'fauna'; motes.frustumCulled = false; motes.layers.set(1); scene.add(motes);
}

function respawn(b, c) {
  for (let k = 0; k < 12; k++) {
    const a = Math.random() * 6.283, r = 6 + Math.random() * BF_R, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r;
    if (gardenAt(x, z) > 0.4) { b.x = b.tx = x; b.z = b.tz = z; b.y = hAt(x, z) + 0.6 + Math.random(); b.ty = b.y; b.ok = true; return; }
  }
  b.ok = false;
}

export function updateFauna(dt, t, center, day, camera) {
  if (!gladesSet) placeGlades();
  U.uTime.value = t; U.uCenter.value.copy(center); U.uDay.value = day; U.uPx.value = camera.projectionMatrix.elements[5] * innerHeight * 0.5 * devicePixelRatio;
  if (!butterflies) return;
  const a = butterflies.geometry.attributes.iPos, arr = a.array, active = day > 0.25 && center.y < 140;
  for (let i = 0; i < BF; i++) {
    const b = bfState[i];
    if (!b.ok || Math.hypot(b.x - center.x, b.z - center.z) > BF_R + 10) respawn(b, center);
    b.t -= dt;
    if (b.t < 0) { b.t = 0.8 + Math.random() * 2.5; const a2 = Math.random() * 6.283, r = 1 + Math.random() * 4; b.tx = b.x + Math.cos(a2) * r; b.tz = b.z + Math.sin(a2) * r; b.ty = hAt(b.tx, b.tz) + 0.25 + Math.random() * 1.4; }
    const k = Math.min(1, dt * 1.6), dx = b.tx - b.x, dz = b.tz - b.z;
    b.x += dx * k; b.z += dz * k; b.y += (b.ty - b.y) * k + Math.sin(t * 9 + i) * 0.01;
    if (dx * dx + dz * dz > 0.01) b.h += (Math.atan2(dz, dx) - b.h + Math.PI * 3) % (Math.PI * 2) - Math.PI > 0 ? dt * 3 : -dt * 3;
    const vis = active && b.ok;
    arr[i * 4] = b.x; arr[i * 4 + 1] = vis ? b.y : -9999; arr[i * 4 + 2] = b.z; arr[i * 4 + 3] = b.h;
  }
  a.needsUpdate = true;
}
