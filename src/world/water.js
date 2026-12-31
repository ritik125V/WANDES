// River (flowing ribbon) and lake (planar reflection) with depth-tinted, foamy PBR water, plus rapids spray.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { terrainU } from './terrain.js';
import { world, hAt } from './data.js';
import { LAKE, LL, HILL, hillLakeD } from './layout.js';
import { patchMaterial } from './textures.js';
import { mereGeo, lorneGeo } from './outerTerrain.js';
import { MERE } from './outerLand.js';
import { solidAt } from './ballistics.js';

const U = { uTime: { value: 0 }, tWaterN: { value: null } };
let lake, spray, pond, mere;
// The lake's mirror draws the scene a second time (measured: a third of the processor's time in the town, half of it for things
// a dot wide in rippled water). `mirror.hooks`: called with true before it and false after, to put plainer things in (main.js).
// It is drawn again when you have turned or gone far enough for it to be wrong, and else every now and then.
export const mirror = { hooks: [], draw: () => { } };
const was = { dir: new THREE.Vector3(), pos: new THREE.Vector3() }, _d = new THREE.Vector3();
function stale(c) {
  c.getWorldDirection(_d); const shore = Math.max(0, Math.hypot(c.position.x - LAKE.x, c.position.z - LAKE.z) - LAKE.r);
  if (shore > 30 && _d.dot(was.dir) > 0.99985 && c.position.distanceTo(was.pos) < 0.1 + shore * 0.006 && reflFrame - lastRefl < reflEvery * 5) return false;
  was.dir.copy(_d); was.pos.copy(c.position); return true;
}

// Tileable water normal map made from integer-frequency waves.
function waterNormalMap(size = 512) {
  const d = new Uint8Array(size * size * 4), waves = [];
  for (let i = 0; i < 48; i++) { const a = Math.random() * 6.283, f = 1 + Math.floor(Math.random() * (i < 12 ? 4 : i < 30 ? 10 : 24)); waves.push([Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), Math.random() * 6.283, 1 / (f ** 1.15)]); }
  // (whole waves only, so each takes just `size` different values: looked up, not worked out twelve million times)
  for (const w of waves) w.push(Float64Array.from({ length: size }, (_, n) => Math.cos(2 * Math.PI * n / size + w[2]) * w[3] * 2 * Math.PI / size)); const M = size - 1;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let dx = 0, dy = 0;
    for (let q = 0; q < 48; q++) { const w = waves[q], c = w[4][(w[0] * x + w[1] * y) & M]; dx += c * w[0]; dy += c * w[1]; }
    const k = (y * size + x) * 4, s = 18; let nx = -dx * s, ny = -dy * s, l = Math.hypot(nx, ny, 1);
    d[k] = (nx / l * 0.5 + 0.5) * 255; d[k + 1] = (ny / l * 0.5 + 0.5) * 255; d[k + 2] = (1 / l * 0.5 + 0.5) * 255; d[k + 3] = 255;
  }
  const t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

function waterMaterial(kind) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.035, metalness: 0, transparent: true, envMapIntensity: kind === 'lake' ? 0.45 : 0.6, depthWrite: true });
  patchMaterial(m, 'water-' + kind, s => {
    Object.assign(s.uniforms, U);
    if (kind === 'lake') { s.uniforms.tRefl = { value: m.userData.refl }; s.uniforms.uTexMat = { value: m.userData.texMat }; s.uniforms.uReflOn = reflOn; }
    s.vertexShader = `attribute float aDepth; attribute vec2 aFlow; attribute float aSide; varying float vSide; varying float vDepth; varying vec2 vFlow; varying vec3 vTW; varying vec4 vRUv; uniform mat4 uTexMat;
` + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vDepth=aDepth; vSide=aSide; vFlow=aFlow; vTW=(modelMatrix*vec4(transformed,1.0)).xyz; ${kind === 'lake' ? 'vRUv=uTexMat*vec4(transformed,1.0);' : 'vRUv=vec4(0.0);'}`);
    s.fragmentShader = `uniform float uTime; uniform sampler2D tWaterN; ${kind === 'lake' ? 'uniform sampler2D tRefl; uniform float uReflOn;' : ''}
varying float vSide; varying float vDepth; varying vec2 vFlow; varying vec3 vTW; varying vec4 vRUv;
float wHash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float wNoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(wHash(i),wHash(i+vec2(1,0)),f.x),mix(wHash(i+vec2(0,1)),wHash(i+vec2(1,1)),f.x),f.y); }
vec3 waterN(vec2 p, vec2 flow, float t){
  // two-phase flow mapping so ripples travel along the current without stretching
  float ph0=fract(t*0.35), ph1=fract(t*0.35+0.5), w=abs(1.0-2.0*ph0);
  vec2 f=flow*2.8;
  vec3 a=texture(tWaterN,(p-f*ph0)/7.0).xyz*2.0-1.0, b=texture(tWaterN,(p-f*ph1)/7.0+0.5).xyz*2.0-1.0;
  vec3 c=texture(tWaterN,p/2.3+vec2(t*0.021,-t*0.017)).xyz*2.0-1.0, d=texture(tWaterN,p/19.0-vec2(t*0.006,t*0.004)).xyz*2.0-1.0;
  vec3 n=mix(b,a,w)*0.8+c*0.45+d*0.6; return normalize(vec3(n.x,1.0/(1.0+length(flow)*1.5),n.y));
}
` + s.fragmentShader
      .replace('#include <map_fragment>', `
      float camD=length(cameraPosition-vTW);
      vec3 wn=waterN(vTW.xz, vFlow, uTime);
      float strength=mix(1.0,${kind === 'mere' ? '0.05' : '0.25'},smoothstep(20.0,400.0,camD))*${kind === 'river' ? '0.8' : '0.32'};
      vec3 wN=normalize(vec3(wn.x*strength,1.0,wn.z*strength));
      float dep=clamp(vDepth/3.0,0.0,1.0);
      vec3 shallow=vec3(0.06,0.13,0.10), deep=${kind === 'mere' ? 'vec3(0.008,0.045,0.062)' : 'vec3(0.006,0.028,0.035)'};
      diffuseColor.rgb=mix(shallow,deep,dep)*0.55;
      float speed=length(vFlow);
      float foamN=wNoise(vTW.xz*1.7-vFlow*uTime*3.0)*0.6+wNoise(vTW.xz*5.0-vFlow*uTime*5.0)*0.4;
      float foam=smoothstep(0.62,0.9,foamN+max(speed-1.0,0.0)*1.2-0.12)*smoothstep(1.0,1.6,speed);
      foam+=(1.0-smoothstep(0.0,0.25,vDepth))*smoothstep(0.55,0.8,foamN)*0.5;
${kind === 'mere' ? `      // (small waves come in to the shore, one line after the other)
      float lap=sin(vDepth*7.5-uTime*0.9+wNoise(vTW.xz*0.18)*7.0); foam+=smoothstep(0.72,1.0,lap)*(1.0-smoothstep(0.1,0.75,vDepth))*smoothstep(0.0,0.05,vDepth)*(0.35+0.65*foamN)*(1.0-smoothstep(60.0,260.0,camD))*0.8;
` : ''}      foam=clamp(foam,0.0,1.0);
      // where the bed drops away the water falls: long torn streaks running down it, with gaps between (a flat white
      // strip before). Found from the surface's own slope, so every steep reach of the river has it.
      vec3 gN=normalize(cross(dFdx(vTW),dFdy(vTW))); float fall=smoothstep(0.12,0.42,1.0-abs(gN.y)), across=dot(vTW.xz,normalize(vec2(-vFlow.y,vFlow.x)+1e-4));
      float streak=wNoise(vec2(across*2.4,vTW.y*0.5+uTime*3.2))*0.55+wNoise(vec2(across*7.0,vTW.y*1.1+uTime*5.5))*0.45;
      // from far off the streaks are finer than a pixel and average to one white: broad slow ones there, and less of it
      float off=smoothstep(45.0,170.0,length(vViewPosition)); streak=mix(streak,wNoise(vec2(across*0.55,vTW.y*0.09+uTime*0.5))*0.6+wNoise(vec2(across*1.3,vTW.y*0.22+uTime*1.1))*0.4,off);
      // (it comes down in strands, with wet rock between them, that part and join again; never one white ribbon)
      float strand=wNoise(vec2(vSide*2.3+vTW.y*0.035+4.0,vTW.y*0.055))*0.62+wNoise(vec2(vSide*5.5-vTW.y*0.05,vTW.y*0.11+uTime*0.15))*0.38;
      foam=mix(foam,smoothstep(0.34,0.74,streak)*(1.0-0.3*off)*smoothstep(0.36,0.6,strand),fall);
      float torn=1.0-abs(vSide)-0.5*wNoise(vec2(vTW.y*0.35+sign(vSide)*9.0,uTime*0.4))-0.25*wNoise(vec2(vTW.y*1.7,vSide*3.0+uTime*2.0))-off*(0.1+0.45*wNoise(vec2(vTW.y*0.07,sign(vSide)*4.0)));   // (no straight edges: it narrows and widens over the rock)
      foam*=0.75; diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(0.78,0.82,0.82),vec3(0.5,0.55,0.57)*(0.75+0.5*streak),fall),foam);
      diffuseColor.a=mix(0.38,0.93,dep);
      diffuseColor.a=mix(max(diffuseColor.a,foam),0.12+0.8*foam,fall)*smoothstep(0.0,mix(0.12,0.3,fall),vDepth)*mix(1.0,smoothstep(0.0,0.22,torn),fall);
      `)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(0.035,0.6,foam);')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(wN,0.0)).xyz);')
      .replace('#include <opaque_fragment>', kind === 'lake' ? `
      vec3 Vw=normalize(cameraPosition-vTW);
      float F=0.02+0.98*pow(1.0-max(dot(wN,Vw),0.0),5.0);
      vec2 ruv=vRUv.xy/vRUv.w+wN.xz*0.02;
      vec3 refl=texture(tRefl,ruv).rgb;
      outgoingLight=mix(outgoingLight,refl,clamp(F*0.92+0.06,0.0,1.0)*(1.0-foam)*uReflOn);
      diffuseColor.a=max(diffuseColor.a,F*smoothstep(0.0,0.12,vDepth));
      #include <opaque_fragment>` : '#include <opaque_fragment>');
  });
  return m;
}

let reflEvery = 1, reflBase = 1, reflFrame = 0, lastRefl = -99, reflMul = 1;
// the quality governor (main.js): 1 as set, 2 half as often, 0 no mirror (the lake keeps its sky reflection)
// (Part C, F9: "half as often" made the mirror lag and stutter against the moving water; it now stays every frame
// and drops to 60% of its size instead)
let reflSize = null;
export function setReflMul(m) {
  const sz = m === 2 ? 0.6 : 1; reflMul = m ? 1 : 0;
  if (lake && reflSize && Math.abs(reflSize.k - sz) > 0.01) { reflSize.k = sz; lake.getRenderTarget().setSize(Math.max(64, Math.round(reflSize.w * sz)), Math.max(64, Math.round(reflSize.h * sz))); }
}
const reflOn = { value: 0 };
export async function buildWater(scene, renderer, camera, Q = { refl: 0.4, reflEvery: 1 }) {
  U.tWaterN.value = waterNormalMap();
  const r = world.river, n = r.n, cols = 9, pos = [], dep = [], flow = [], side_ = [], idx = [];
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
    let tx = r.x[b] - r.x[a], tz = r.z[b] - r.z[a]; const l = Math.hypot(tx, tz); tx /= l; tz /= l;
    const w = r.width[i] * 1.03, L = r.level[i], sp = 0.35 + r.speed[i] * 9;
    for (let c = 0; c < cols; c++) {
      const side = c / (cols - 1) * 2 - 1, x = r.x[i] - tz * w * side, z = r.z[i] + tx * w * side;
      const edge = 1 - side * side * 0.6;
      pos.push(x, L, z); dep.push(L - hAt(x, z)); flow.push(tx * sp * edge, tz * sp * edge); side_.push(side);
    }
    if (i < n - 1) for (let c = 0; c < cols - 1; c++) { const q = i * cols + c; idx.push(q, q + 1, q + cols, q + 1, q + cols + 1, q + cols); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aDepth', new THREE.Float32BufferAttribute(dep, 1)); g.setAttribute('aFlow', new THREE.Float32BufferAttribute(flow, 2));
  g.setAttribute('aSide', new THREE.Float32BufferAttribute(side_, 1));
  g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
  const river = new THREE.Mesh(g, waterMaterial('river')); river.renderOrder = 2; river.receiveShadow = true; river.name = 'river'; scene.add(river);

  // lake with planar reflection
  // Reflector takes the mirror normal from the mesh's local +Z, so the plane stays in XY and the mesh is rotated flat
  const S = (LAKE.r + 40) * 2, lg = new THREE.PlaneGeometry(S, S, 100, 100);
  const lp = lg.attributes.position, ld = new Float32Array(lp.count);
  for (let i = 0; i < lp.count; i++) ld[i] = LL - hAt(lp.getX(i) + LAKE.x, -lp.getY(i) + LAKE.z);
  lg.setAttribute('aDepth', new THREE.BufferAttribute(ld, 1)); lg.setAttribute('aFlow', new THREE.BufferAttribute(new Float32Array(lp.count * 2), 2));
  const pr = renderer.getPixelRatio();
  const rs = Q.refl || 0.25; reflEvery = reflBase = Q.reflEvery;
  reflSize = { w: Math.round(innerWidth * rs), h: Math.round(innerHeight * rs), k: 1 };
  lake = new Reflector(lg, { textureWidth: Math.round(innerWidth * rs), textureHeight: Math.round(innerHeight * rs), clipBias: 0.002, multisample: 0 });
  // reflection is a second render of the scene: skip it on Low, and on Medium refresh every other frame
  const renderRefl = lake.onBeforeRender;
  // (drawn before the view, not from inside it: a render within a render has lights of its own in three.js, and the materials
  // are set up again for them and then back)
  lake.onBeforeRender = () => { }; const frus = new THREE.Frustum(), pm = new THREE.Matrix4();
  mirror.draw = c => {
    if (!lake.visible || !reflEvery || reflFrame % reflEvery) return; c.updateMatrixWorld();
    if (!frus.setFromProjectionMatrix(pm.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)).intersectsObject(lake) || !seen(c) || !stale(c)) return;
    terrainU.uCheap.value = 1; for (const h of mirror.hooks) h(true);
    try { renderRefl.call(lake, renderer, scene, c); } finally { for (const h of mirror.hooks) h(false); terrainU.uCheap.value = 0; } lastRefl = reflFrame;
  };
  const lm = waterMaterial('lake'); lm.userData.refl = lake.getRenderTarget().texture; lm.userData.texMat = lake.material.uniforms.textureMatrix.value;
  lake.material.dispose(); lake.material = lm;
  lake.rotation.x = -Math.PI / 2; lake.position.set(LAKE.x, LL, LAKE.z); lake.renderOrder = 2; lake.receiveShadow = true; lake.name = 'lake'; scene.add(lake);
  lake.getReflectionCamera(camera).layers.set(0);   // vegetation (layer 1) is not reflected, to save time
  // Megh Tal, Meghtal's lake: the same water without the mirror (a second mirror is a third render of the scene);
  // it shows the sky. A plane along the lake's long axis, clear of its shore by ~12 m
  {
    const pw = (HILL.r + 12) * 2, pl = (HILL.r * HILL.stretch + 14) * 2, g = new THREE.PlaneGeometry(pw, pl, 52, 90).rotateX(-Math.PI / 2);
    const yaw = Math.atan2(HILL.ax.x, HILL.ax.z), c = Math.cos(yaw), sn = Math.sin(yaw), gp = g.attributes.position, gd = new Float32Array(gp.count);
    for (let i = 0; i < gp.count; i++) { const x = gp.getX(i), z = gp.getZ(i); const wx = HILL.x + x * c + z * sn, wz = HILL.z - x * sn + z * c; gd[i] = hillLakeD(wx, wz) < HILL.r + 2 ? HILL.lv - hAt(wx, wz) : -1; }   // (only the lake: low ground round it, the lip where the road comes in, stays dry)
    g.setAttribute('aDepth', new THREE.BufferAttribute(gd, 1)); g.setAttribute('aFlow', new THREE.BufferAttribute(new Float32Array(gp.count * 2), 2));
    pond = new THREE.Mesh(g, waterMaterial('river')); pond.position.set(HILL.x, HILL.lv, HILL.z); pond.rotation.y = yaw;
    pond.renderOrder = 2; pond.receiveShadow = true; pond.name = 'lake'; scene.add(pond);
  }
  // Silvermere, the great lake beyond the hills
  { const m = new THREE.Mesh(lorneGeo(), river.material); m.renderOrder = 2; m.receiveShadow = true; m.name = 'river'; scene.add(m); }
  mere = new THREE.Mesh(mereGeo(), waterMaterial('mere')); mere.renderOrder = 2; mere.receiveShadow = true; mere.name = 'lake'; scene.add(mere);
  buildSpray(scene);
}

// Mist over the steep rapids coming down from the mountain.
function buildSpray(scene) {
  const r = world.river, pts = [];
  for (let i = 0; i < r.n; i++) if (r.speed[i] > 0.05) pts.push(i);
  const N = Math.min(2400, pts.length * 40), pos = new Float32Array(N * 3), seed = new Float32Array(N * 2);
  for (let k = 0; k < N; k++) {
    const i = pts[Math.floor(Math.random() * pts.length)], w = r.width[i] * (Math.random() * 1.6 - 0.8);
    const a = Math.max(0, i - 1), b = Math.min(r.n - 1, i + 1), tx = r.x[b] - r.x[a], tz = r.z[b] - r.z[a], l = Math.hypot(tx, tz);
    pos[k * 3] = r.x[i] - tz / l * w; pos[k * 3 + 1] = r.level[i]; pos[k * 3 + 2] = r.z[i] + tx / l * w;
    seed[k * 2] = Math.random(); seed[k * 2 + 1] = r.speed[i];
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 2));
  // drops fade out with distance: far away they piled up into a white wall along the river
  spray = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: U.uTime, px: { value: 1 } },
    vertexShader: `attribute vec2 aSeed; uniform float uTime; uniform float px; varying float vA;
      void main(){ float life=fract(uTime*(0.35+aSeed.x*0.3)+aSeed.x*17.0); vec3 p=position;
        p.y+=life*(1.2+aSeed.y*14.0); p.x+=sin(aSeed.x*40.0+uTime)*life*1.5; p.z+=cos(aSeed.x*31.0+uTime)*life*1.5;
        vec4 mv=modelViewMatrix*vec4(p,1.0); gl_Position=projectionMatrix*mv;
        vA=sin(life*3.14159)*0.22*smoothstep(0.04,0.15,aSeed.y)*(1.0-smoothstep(35.0,140.0,-mv.z)); gl_PointSize=max((1.2+aSeed.x*2.4)*px/max(-mv.z,1.0),1.0); }`,
    fragmentShader: 'varying float vA; void main(){ float d=length(gl_PointCoord-0.5); if(d>0.5) discard; gl_FragColor=vec4(vec3(0.92,0.95,0.97)*1.6,vA*pow(1.0-d*2.0,1.5)); }',
  }));
  spray.frustumCulled = false; spray.renderOrder = 3; spray.name = 'river'; scene.add(spray);
}

// the mirror is the scene drawn once more: only when a bit of the lake can really be seen, not when houses or a hill stand before it (looked at twice a second)
let seenT = 0, seenIs = true; const SPOTS = [[0, 0], ...[0.55, 0.96].flatMap(k => Array.from({ length: 8 }, (_, i) => [Math.sin(i * Math.PI / 4) * k, Math.cos(i * Math.PI / 4) * k]))];
function seen(c) {
  const now = performance.now(); if (now < seenT) return seenIs; seenT = now + (seenIs ? 500 : 250); const p = c.position, d = Math.hypot(p.x - LAKE.x, p.z - LAKE.z); if (d < LAKE.r + 25 || p.y > LL + 60) return seenIs = true;
  return seenIs = SPOTS.some(([a, b]) => { const x = LAKE.x + a * LAKE.r, z = LAKE.z + b * LAKE.r, dx = x - p.x, dy = LL + 0.3 - p.y, dz = z - p.z, n = Math.ceil(Math.hypot(dx, dz) / 3.5); for (let i = 1; i < n; i++) { const t = i / n, X = p.x + dx * t, Y = p.y + dy * t, Z = p.z + dz * t, over = Y - hAt(X, Z); if (over < -0.4 || over < 14 && solidAt(X, Y, Z, over) === 'stone') return false; } return true; });
}
export function updateWater(dt, t, camera) {
  U.uTime.value = t;
  if (spray) spray.material.uniforms.px.value = camera.projectionMatrix.elements[5] * innerHeight * 0.5 * devicePixelRatio;
  reflFrame++;
  if (lake) { const d = camera.position.distanceTo(lake.position); lake.visible = d < 1400; reflEvery = d < 450 && reflMul ? reflBase * reflMul : 0; }
  if (mere) mere.visible = Math.hypot(camera.position.x - MERE.x, camera.position.z - MERE.z) < 5200;
  if (pond) pond.visible = camera.position.distanceTo(pond.position) < 1100;
  // without a fresh mirror image the lake falls back to sky reflections only
  reflOn.value = reflFrame - lastRefl < Math.max(6, reflEvery * 6 + 2) ? 1 : 0;
}
