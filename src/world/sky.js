// Sky, sun/moon, time of day, image-based lighting, height fog, stars and clouds.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { sm, lerp, rng } from '../core/math.js';
import { GLSL_NOISE, noiseTex } from './textures.js';
const _ld = new THREE.Vector3();

// Height-based exponential fog for every built-in material (aerial perspective).
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogWorld;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvFogWorld = transpose(mat3(viewMatrix)) * (mvPosition.xyz - viewMatrix[3].xyz);\n#endif';
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
uniform vec3 fogColor; varying vec3 vFogWorld;
#ifdef FOG_EXP2
uniform float fogDensity;
#else
uniform float fogNear; uniform float fogFar;
#endif
#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
vec3 fogRay = vFogWorld - cameraPosition; float fogDist = length(fogRay);
#ifdef FOG_EXP2
float fb = 0.0042, fy = fogRay.y;
float fogLine = abs(fb*fy) > 0.001 ? (1.0 - exp(-fb*fy)) / (fb*fy) : 1.0;
float fogFactor = 1.0 - exp(-fogDensity * fogDist * exp(-fb * clamp(cameraPosition.y, -20.0, 600.0)) * fogLine);
fogFactor = max(fogFactor, 1.0 - exp(-fogDensity * 0.18 * fogDist));
#else
float fogFactor = smoothstep(fogNear, fogFar, fogDist);
#endif
gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);
#endif`;

export const sky = {
  tod: 18.3, sunDir: new THREE.Vector3(), lightDir: new THREE.Vector3(), day: 1, night: 0, gold: 0,
  sunColor: new THREE.Color(), sunI: 1, ambColor: new THREE.Color(), horizon: new THREE.Color(), zenith: new THREE.Color(),
  envDirty: true, envT: 0, mesh: null, csm: null,
};
const SH = { time: { value: 0 }, sunDir: { value: sky.lightDir }, sunCol: { value: new THREE.Color() }, skyCol: { value: new THREE.Color() }, night: { value: 0 } };
export const skyUniforms = SH;

let skyScene, pmrem, envRT, probeRT, probeCam, stars, moon, clouds, scene, renderer, hemi;

export function buildSky(_scene, _renderer, csm) {
  scene = _scene; renderer = _renderer; sky.csm = csm;
  const s = new Sky(); s.scale.setScalar(6000); s.name = 'sky'; scene.add(s); sky.mesh = s;
  // three's Sky outputs radiance ~20x brighter than our physically-lit ground (sun intensity ~4): bring it into the same units
  s.material.uniforms.skyScale = { value: 0.11 };
  s.material.fragmentShader = 'uniform float skyScale;\n' + s.material.fragmentShader.replace('gl_FragColor = vec4( texColor, 1.0 );', 'gl_FragColor = vec4( texColor * skyScale, 1.0 );');
  const u = s.material.uniforms; u.turbidity.value = 4.5; u.rayleigh.value = 1.6; u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.85;
  skyScene = new THREE.Scene(); const sc = new THREE.Mesh(s.geometry, s.material); sc.scale.setScalar(500); skyScene.add(sc);
  pmrem = new THREE.PMREMGenerator(renderer);
  probeRT = new THREE.WebGLCubeRenderTarget(16, { type: THREE.FloatType }); probeCam = new THREE.CubeCamera(1, 1000, probeRT); skyScene.add(probeCam);
  scene.fog = new THREE.FogExp2(0xaabbcc, 0.00062);
  hemi = new THREE.HemisphereLight(0xffffff, 0x3a3020, 0); scene.add(hemi); sky.hemi = hemi; sky.hemiI = 0;
  // stars
  const n = 300, p = new Float32Array(n * 3), c = new Float32Array(n), R = rng(3);   // (300: a tenth of the 3000 there were; a hazy hill sky, not a planetarium)
  for (let i = 0; i < n; i++) { const a = R() * 6.283, v = Math.acos(R() * 0.97); p[i * 3] = Math.sin(v) * Math.cos(a) * 5000; p[i * 3 + 1] = Math.cos(v) * 5000; p[i * 3 + 2] = Math.sin(v) * Math.sin(a) * 5000; c[i] = R(); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(p, 3)); sg.setAttribute('aB', new THREE.BufferAttribute(c, 1));
  stars = new THREE.Points(sg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { night: SH.night, time: SH.time },
    vertexShader: 'attribute float aB; varying float vB; uniform float time; void main(){ vB=aB*(0.75+0.25*sin(time*(1.0+aB*3.0)+aB*50.0)); gl_PointSize=1.0+aB*1.8; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform float night; varying float vB; void main(){ float d=length(gl_PointCoord-0.5); gl_FragColor=vec4(vec3(0.9,0.95,1.0)*vB*night*smoothstep(0.5,0.0,d)*3.0,1.0); }',
  }));
  stars.name = 'sky'; stars.frustumCulled = false; scene.add(stars);
  moon = new THREE.Mesh(new THREE.CircleGeometry(70, 48), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { night: SH.night, tNoise: { value: noiseTex } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform float night; varying vec2 vUv; ${GLSL_NOISE} void main(){ vec2 q=vUv-0.5; float r=length(q)*2.0; float m=0.82+0.18*fbm2(vUv*6.0); gl_FragColor=vec4(vec3(1.0,0.98,0.92)*m*3.0*night,smoothstep(1.0,0.96,r)*night); }`,
  }));
  moon.name = 'sky'; scene.add(moon);
  buildClouds();
}

function buildClouds() {
  const g = new THREE.PlaneGeometry(30000, 30000); g.rotateX(Math.PI / 2);
  clouds = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { time: SH.time, sunDir: SH.sunDir, sunCol: SH.sunCol, skyCol: SH.skyCol, night: SH.night, tNoise: { value: noiseTex } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `${GLSL_NOISE}
      uniform float time; uniform vec3 sunDir; uniform vec3 sunCol; uniform vec3 skyCol; uniform float night; varying vec3 vW;
      float f(vec2 p){ p*=4.0; return ((fbm2(p)-0.5)*1.6+(fbmB(p*4.13+0.37)-0.5)*0.55)*1.25; }   // 2 fetches instead of 6 simplex octaves
      void main(){
        vec2 p=vW.xz*0.00028+vec2(time*0.0025,time*0.0009);
        float n=f(p); float cov=smoothstep(0.0,0.55,n+0.05);
        float n2=f(p+normalize(sunDir.xz+1e-4)*0.012);
        float thick=clamp((n-n2)*5.0+0.5,0.0,1.0);
        float d=length(vW.xz-cameraPosition.xz); float fade=1.0-smoothstep(4000.0,14000.0,d);
        vec3 lit=sunCol*1.4*thick+skyCol*0.9;
        vec3 col=mix(skyCol*0.75,lit,0.65);
        vec3 V=normalize(vW-cameraPosition); float silver=pow(max(dot(V,sunDir),0.0),8.0)*(1.0-cov)*2.0;
        col+=sunCol*silver;
        gl_FragColor=vec4(col,cov*fade*0.9);
      }`,
  }));
  clouds.position.y = 1300; clouds.renderOrder = -1; clouds.name = 'clouds'; scene.add(clouds); sky.clouds = clouds;
}

const C = (r, g, b) => new THREE.Color(r, g, b);
export function setTime(t) {
  sky.tod = ((t % 24) + 24) % 24;
  const ang = (sky.tod - 6) / 13.5 * Math.PI, el = Math.sin(ang) * 1.05, az = ang * 0.85 + 2.3;
  const sd = sky.sunDir.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)).normalize();
  sky.mesh.material.uniforms.sunPosition.value.copy(sd);
  const e = sd.y;
  sky.day = sm(-0.06, 0.22, e); sky.gold = sm(0.4, 0.02, e) * sm(-0.1, 0.02, e); sky.night = 1 - sm(-0.16, 0.0, e);
  SH.night.value = sky.night;
  sky.mesh.material.uniforms.rayleigh.value = lerp(1.6, 2.8, sky.gold);
  let I;
  if (e > -0.03) { sky.lightDir.copy(sd); sky.sunColor.setRGB(1, 0.96, 0.9).lerp(C(1, 0.52, 0.24), sky.gold); I = 4.2 * sm(-0.03, 0.18, e); }
  else { sky.lightDir.set(-sd.x, Math.max(-sd.y, 0.3), -sd.z).normalize(); sky.sunColor.setRGB(0.55, 0.68, 1); I = 0.12 * sky.night; }   // (a faint moon: nights in the hills are dark)
  sky.sunI = I;
  // blue hour: around sunrise and sunset the sun is too low to light much, so the open sky does;
  // a cool fill from above keeps the land readable instead of murky brown (moonlight takes over later)
  const tw = sm(0.2, 0.0, e) * sm(-0.2, -0.05, e);
  if (hemi) {
    sky.hemiI = sky.night * 0.04 + tw * 0.55; hemi.intensity = sky.hemiI;
    hemi.color.setRGB(0.4, 0.5, 0.8).lerp(C(0.62, 0.66, 0.9), tw);
    hemi.groundColor.setRGB(0.23, 0.19, 0.14);
  }
  SH.sunCol.value.copy(sky.sunColor).multiplyScalar(I / 3);
  const csm = sky.csm;
  // (Part C, F3: the cascades snap to whole shadow texels, but in the light's own frame, which turned with the sun
  // every frame as time flowed, so every shadow edge crawled. The direction now moves in steps of ~0.15 degrees,
  // about one every 1.5 s of flowing time: each step shifts a shadow by a couple of centimetres)
  if (csm) { _ld.copy(sky.lightDir).negate(); if (_ld.dot(csm.lightDirection) < 0.9999966) csm.lightDirection.copy(_ld); for (const l of csm.lights) { l.color.copy(sky.sunColor); l.intensity = I; } }
  moon.visible = sky.night > 0.01; moon.position.copy(sky.lightDir).multiplyScalar(4500); moon.lookAt(0, 0, 0);
  sky.envDirty = true;
}

export function updateSky(dt, t, camera, force) {
  SH.time.value = t;
  sky.mesh.position.copy(camera.position); stars.position.copy(camera.position);
  clouds.position.x = camera.position.x; clouds.position.z = camera.position.z;
  moon.position.copy(sky.lightDir).multiplyScalar(4500).add(camera.position); moon.lookAt(camera.position);
  sky.envT -= dt;
  // rebuilding the sky lighting is a burst of GPU work: only when the time of day has moved
  // noticeably (about 9 game minutes) or the sun is near the horizon, where light changes fast
  // (or when the weather has greyed or cleared the sky: weather.js sets envDirty)
  const moved = Math.abs(sky.tod - (sky.envTod ?? -99)) > (Math.abs(sky.sunDir.y) < 0.15 ? 0.05 : 0.15) || Math.abs((sky.mesh.material.uniforms.uOver?.value ?? 0) - (sky.envOver ?? 0)) > 0.04;
  if ((sky.envDirty && sky.envT <= 0 && moved) || force) {
    sky.envDirty = false; sky.envT = 1.5; sky.envTod = sky.tod; sky.envOver = sky.mesh.material.uniforms.uOver?.value ?? 0;
    // sky lighting (image based) from the current sky
    const old = envRT; envRT = pmrem.fromScene(skyScene, 0.02, 0.1, 1000); scene.environment = envRT.texture; old?.dispose();
    // read back the horizon colour so fog matches the sky exactly
    probeCam.update(renderer, skyScene);
    if (force) readHorizonSync(); else readHorizonAsync();
  }
}
// horizon colour = average of the 16px probe's middle row on the four side faces
function readHorizonSync() {
  const buf = new Float32Array(16 * 4), acc = [0, 0, 0];
  for (const face of [0, 1, 4, 5]) { renderer.readRenderTargetPixels(probeRT, 0, 7, 16, 1, buf, face); for (let i = 0; i < 16; i++) { acc[0] += buf[i * 4]; acc[1] += buf[i * 4 + 1]; acc[2] += buf[i * 4 + 2]; } }
  applyHorizon(acc);
}
let reading = false;
async function readHorizonAsync() {
  if (reading) return; reading = true;
  try {
    const acc = [0, 0, 0];
    for (const face of [0, 1, 4, 5]) {
      const buf = new Float32Array(16 * 4);
      await renderer.readRenderTargetPixelsAsync(probeRT, 0, 7, 16, 1, buf, face);
      for (let i = 0; i < 16; i++) { acc[0] += buf[i * 4]; acc[1] += buf[i * 4 + 1]; acc[2] += buf[i * 4 + 2]; }
    }
    applyHorizon(acc);
  } catch (e) { readHorizonSync(); }
  reading = false;
}
function applyHorizon(acc) {
  {
    const nAcc = 64;
    sky.horizon.setRGB(acc[0] / nAcc, acc[1] / nAcc, acc[2] / nAcc);
    if (!(sky.horizon.r >= 0)) sky.horizon.setRGB(0.5, 0.6, 0.75);
    const fogN = sky.horizon.clone().lerp(C(0.003, 0.004, 0.009), sky.night * 0.95);
    scene.fog.color.copy(fogN); sky.fogCol = fogN.clone();   // weather.js darkens it under storm cloud
    // the lake's oblique reflection projection clips the far sky dome: fall back to the horizon colour
    if (!scene.background?.isColor) scene.background = new THREE.Color(); scene.background.copy(fogN);
    SH.skyCol.value.copy(sky.horizon).lerp(C(0.01, 0.014, 0.03), sky.night);
    scene.environmentIntensity = 1.0;
  }
}
