// Camera look: ambient occlusion, bloom, sun shafts, AgX tone mapping, grading, vignette, anti-aliasing.
// Every full-screen pass costs memory bandwidth, which integrated graphics have least of: Low and
// Medium use one effect pass plus FXAA; sun shafts get their own pass so it can be skipped.
import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, SMAAEffect, FXAAEffect, SMAAPreset, ToneMappingEffect, ToneMappingMode, VignetteEffect, GodRaysEffect, BlendFunction, Effect, EffectAttribute } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import { TAAPass, taa } from './taa.js';
import { MotionBlurPass } from './motionBlur.js';
import { VolumetricEffect, vol } from './world/volumetric.js';

// cut: effects the quality governor (main.js) has switched off for now, to keep the frame within its budget
export const post = { grade: null, cut: { god: false, ao: false }, fade: { god: 1, ao: 1 }, aoI: 0, composer: null, ao: null, god: null, godPass: null, sunMesh: null, bloom: null, tone: null, view: null };
const _fwd = new THREE.Vector3();

/* ---------- colour grading by time of day (realism step 1) ----------
   After tone mapping: lift (raises the blacks, tinted), gain (white balance), contrast about mid-grey, saturation,
   and a tint for the shadows. Five looks, blended by the sun's height: like a film grade, the light at dawn, noon,
   golden hour, blue hour and night each get their own colour, smoothly. (Plays the part of a LUT, without one.) */
const LOOKS = {
  day:    { lift: [0.006, 0.006, 0.008], gain: [1.13, 1.112, 1.075], contrast: 1.07, sat: 1.12, shadow: [0.0, 0.004, 0.012] },
  gold:   { lift: [0.018, 0.007, 0.0], gain: [1.13, 1.0, 0.8], contrast: 1.07, sat: 1.24, shadow: [0.006, 0.0, 0.016] },
  blue:   { lift: [0.0, 0.006, 0.018], gain: [0.95, 0.98, 1.06], contrast: 1.04, sat: 0.98, shadow: [0.0, 0.006, 0.022] },
  night:  { lift: [0.0, 0.004, 0.012], gain: [0.86, 0.93, 1.08], contrast: 1.06, sat: 0.72, shadow: [0.0, 0.004, 0.016] },
  storm:  { lift: [0.004, 0.006, 0.008], gain: [0.96, 0.98, 1.0], contrast: 1.02, sat: 0.82, shadow: [0.0, 0.0, 0.006] },
};
class GradeEffect extends Effect {
  constructor() {
    super('GradeEffect', `
      uniform vec3 lift; uniform vec3 gain; uniform float contrast; uniform float sat; uniform vec3 shadowTint; uniform float film;
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        vec3 c = max(inputColor.rgb, 0.0);
        c = 0.18 * pow(c / 0.18 + 1e-5, vec3(contrast));
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(vec3(l), c, sat);
        c = c * gain + lift * (1.0 - clamp(c, 0.0, 1.0));
        // (the sky lights the shade, but a film does not see it as blue as the sum says: held back there, more the bluer it is; and the lights go warm as they go white)
        float dusk = 1.0 - smoothstep(0.05, 0.30, l), over = max(c.b - max(c.r, c.g), 0.0); c.b -= over * 0.62 * dusk * film; c.r += over * 0.10 * dusk * film; c *= 1.0 + 0.20 * dusk * smoothstep(0.0, 0.05, l) * film;
        c = mix(c, c * vec3(1.025, 1.0, 0.955), smoothstep(0.45, 0.95, l) * film);
        c += shadowTint * (1.0 - smoothstep(0.0, 0.22, l));
        float gr = fract(sin(dot(gl_FragCoord.xy + fract(time * 7.13) * 91.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5; c += gr * 0.016 * film * (1.0 - 0.7 * smoothstep(0.3, 0.9, l));
        outputColor = vec4(c, inputColor.a);
      }`, { uniforms: new Map([['lift', new THREE.Uniform(new THREE.Vector3())], ['gain', new THREE.Uniform(new THREE.Vector3(1, 1, 1))], ['contrast', new THREE.Uniform(1)], ['sat', new THREE.Uniform(1)], ['film', new THREE.Uniform(1)], ['shadowTint', new THREE.Uniform(new THREE.Vector3())]]) });
  }
}
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const _mix = { lift: [0, 0, 0], gain: [0, 0, 0], contrast: 0, sat: 0, shadow: [0, 0, 0] };
// weights of the five looks for the sun's height e (sin of its elevation) and how stormy it is
function gradeFor(e, storm) {
  const gold = sm(0.32, 0.03, e) * sm(-0.06, 0.03, e), blue = sm(0.05, -0.04, e) * sm(-0.22, -0.08, e), night = sm(-0.1, -0.22, e);
  const day = Math.max(0, 1 - gold - blue - night);
  const w = { day: day * (1 - storm), gold: gold * (1 - storm), blue, night, storm: day * storm + gold * storm };
  let tot = 0; for (const k in w) tot += w[k];
  _mix.contrast = _mix.sat = 0; for (const a of ['lift', 'gain', 'shadow']) _mix[a].fill(0);
  for (const k in w) {
    const L = LOOKS[k], f = w[k] / (tot || 1);
    _mix.contrast += L.contrast * f; _mix.sat += L.sat * f;
    for (const a of ['lift', 'gain', 'shadow']) for (let i = 0; i < 3; i++) _mix[a][i] += L[a][i] * f;
  }
  return _mix;
}
export const grade = { storm: 0, vision: 0, sight: 0, dark: 0 };   // (vision: 0..1, ui/vision.js)
const SEEN = { lift: [0.0, 0.012, 0.02], gain: [0.42, 0.78, 0.86], contrast: 1.32, sat: 0.12, shadow: [0.0, 0.012, 0.02] };
function applyGrade(st, e) {
  if (!st?.grade) return;
  const g = gradeFor(e, grade.storm), u = st.grade.uniforms;
  u.get('lift').value.fromArray(g.lift); u.get('gain').value.fromArray(g.gain); u.get('shadowTint').value.fromArray(g.shadow);
  u.get('contrast').value = g.contrast; u.get('sat').value = g.sat;
  const q = grade.sight; if (q > 0) { const m = 1 + grade.dark * 6, to = (n, a) => { const v = u.get(n).value; v.set(v.x + (a[0] - v.x) * q, v.y + (a[1] - v.y) * q, v.z + (a[2] - v.z) * q); }; to('lift', [0, 0.05 + grade.dark * 0.05, 0.012]); to('gain', [0.17 * m, 0.98 * m, 0.34 * m]); to('shadowTint', [0, 0.01, 0]); u.get('sat').value *= 1 - q; u.get('contrast').value += (1.22 - g.contrast) * q; }   // (the bombsight's green tube; brighter at night)
  const k = grade.vision; if (k > 0) { for (const [n, a] of [['lift', 'lift'], ['gain', 'gain'], ['shadowTint', 'shadow']]) { const v = u.get(n).value; v.set(v.x + (SEEN[a][0] - v.x) * k, v.y + (SEEN[a][1] - v.y) * k, v.z + (SEEN[a][2] - v.z) * k); } u.get('contrast').value += (SEEN.contrast - g.contrast) * k; u.get('sat').value += (SEEN.sat - g.sat) * k; }
}

// contrast-adaptive sharpening (after AMD's CAS): stronger where local contrast leaves room, none on hard edges
class CasEffect extends Effect {
  constructor() {
    super('CasEffect', /* glsl */`
      uniform float sharp;
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        vec2 t = texelSize;
        vec3 b = texture2D(inputBuffer, uv + vec2(0.0, -t.y)).rgb, d = texture2D(inputBuffer, uv + vec2(-t.x, 0.0)).rgb;
        vec3 e = inputColor.rgb, f = texture2D(inputBuffer, uv + vec2(t.x, 0.0)).rgb, h = texture2D(inputBuffer, uv + vec2(0.0, t.y)).rgb;
        vec3 mn = min(e, min(min(b, d), min(f, h))), mx = max(e, max(max(b, d), max(f, h)));
        vec3 amp = sqrt(clamp(min(mn, 1.0 - mx) / max(mx, 1e-4), 0.0, 1.0));
        vec3 w = -amp * 0.2 * sharp;   // (sharp 0: the picture as it is)
        outputColor = vec4(clamp((e + (b + d + f + h) * w) / (1.0 + 4.0 * w), 0.0, 1.0), inputColor.a);
      }`, { attributes: EffectAttribute.CONVOLUTION, uniforms: new Map([['sharp', new THREE.Uniform(0.5)]]) });
  }
}
// called each frame: it sharpens only while the frame is drawn below the screen's resolution (otherwise the pass is off)
export function updateCas(renderer) {
  if (!post.casPass) return;
  const k = 1 - renderer.getPixelRatio() / (devicePixelRatio || 1);
  const on = k > 0.05; post.cas.uniforms.get('sharp').value = on ? Math.min(1, 0.35 + k * 1.3) : 0;
  // (at full sharpness it had only copied the picture to the screen, 0.2 to 0.6 ms: the pass before it draws there itself)
  if (post.casPass.enabled !== on) { const p = post.composer.passes, b = p[p.indexOf(post.casPass) - 1]; post.casPass.enabled = on; b.renderToScreen = !on; }
}
export function buildPost(renderer, scene, camera, q, st = post) {
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: q.msaa });
  composer.addPass(new RenderPass(scene, camera));
  if (q.ao) {
    const ao = new N8AOPostPass(scene, camera, innerWidth, innerHeight);
    Object.assign(ao.configuration, { aoRadius: 2.2, distanceFalloff: 1.2, intensity: 2.2, aoSamples: q.ao > 1 ? 16 : 8, denoiseSamples: 8, denoiseRadius: 10, halfRes: q.ao < 3, gammaCorrection: false, screenSpaceRadius: false });
    if (q.ao > 2) Object.assign(ao.configuration, { aoSamples: 24, denoiseSamples: 12, aoRadius: 3, intensity: 2.6 });
    // (seeing anything see-through in the scene, it had it all drawn twice more each frame to keep the shade off smoke and
    // clouds: PHASE-4.5.md)
    ao.configuration.transparencyAware = false;
    composer.addPass(ao); st.ao = ao; st.aoI = ao.configuration.intensity;
  }
  // sun disc used as the light source for the sun shafts
  let sunMesh = post.sunMesh;
  if (!sunMesh) { sunMesh = new THREE.Mesh(new THREE.SphereGeometry(80, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffeedd, fog: false, transparent: true, depthWrite: false })); sunMesh.frustumCulled = false; scene.add(sunMesh); post.sunMesh = sunMesh; }
  const effects = [];
  // light in the air (realism step 2): first, on the scene's own light, so bloom and tone mapping take it too
  if (q.vol && st === post) { vol.effect = new VolumetricEffect(); vol.head = q.vol >= 2; effects.push(vol.effect); }
  if (q.god) {
    st.god = new GodRaysEffect(camera, sunMesh, { density: 0.9, decay: 0.93, weight: 0.32, exposure: 0.55, samples: q.ao > 2 ? 60 : 24, clampMax: 1, resolutionScale: q.ao > 2 ? 0.75 : 0.5, blur: true });
    st.godPass = new EffectPass(camera, st.god); composer.addPass(st.godPass);
  }
  if (q.bloom) {
    st.bloom = new BloomEffect({ intensity: 0.55, luminanceThreshold: 1.1, luminanceSmoothing: 0.4, mipmapBlur: true, radius: 0.7, resolutionScale: q.ao > 2 ? 1 : 0.5 });
    effects.push(st.bloom);
  }
  st.tone = new ToneMappingEffect({ mode: ToneMappingMode.AGX });
  st.grade = new GradeEffect();
  effects.push(st.tone, st.grade, new VignetteEffect({ offset: 0.3, darkness: 0.27 }));
  if (q.blur !== undefined && st === post) composer.addPass(new MotionBlurPass(camera));   // (on the scene's own light, so that what shines leaves a bright streak)
  composer.addPass(new EffectPass(camera, ...effects));
  // anti-aliasing: MSAA in the main render, or SMAA (3 passes, sharper), or FXAA (1 pass)
  // or TAA (realism step 5): many samples over a few frames, so foliage and wires stop shimmering
  if (q.taa && st === post) { composer.addPass(new TAAPass(camera)); taa.on = true; }
  else {
    if (!q.msaa) composer.addPass(new EffectPass(camera, q.fxaa ? new FXAAEffect() : new SMAAEffect({ preset: SMAAPreset.HIGH })));
    // (Part B: drawn below the screen's resolution, as Lowest and the governor's lower steps are, the picture is
    // sharpened back up; TAA does this in its own copy out)
    if (st === post) { post.cas = new CasEffect(); post.casPass = new EffectPass(camera, post.cas); composer.addPass(post.casPass); }
  }
  st.composer = composer;
  return composer;
}
// the bench view: everything at its best (full-res AO with more samples, long sun shafts,
// full-res bloom, SMAA), built the first time it is needed and kept
export function buildViewPost(renderer, scene, camera) {
  if (!post.view) { post.view = {}; buildPost(renderer, scene, camera, { msaa: 0, ao: 3, god: true, bloom: true, fxaa: false }, post.view); }
  return post.view.composer;
}

// Part C, F1: when the governor cuts an effect it fades out over half a second (and back in), instead of popping
export function updatePost(camera, sunDir, day, dt = 1 / 60) {
  post.sunMesh.position.copy(camera.position).addScaledVector(sunDir, 4000);
  post.sunMesh.visible = sunDir.y > -0.05;
  camera.getWorldDirection(_fwd);
  const k = Math.min(1, dt * 2), F = post.fade;
  F.god += Math.sign((post.cut.god ? 0 : 1) - F.god) * Math.min(k, Math.abs((post.cut.god ? 0 : 1) - F.god));
  F.ao += Math.sign((post.cut.ao ? 0 : 1) - F.ao) * Math.min(k, Math.abs((post.cut.ao ? 0 : 1) - F.ao));
  for (const st of [post, post.view]) if (st?.god) {
    const f = st === post ? F.god : 1;
    st.god.blendMode.opacity.value = (0.25 + 0.75 * (1 - day * 0.6)) * f;
    // no shafts to see with the sun behind you or below the horizon: skip the whole pass
    st.godPass.enabled = f > 0.001 && sunDir.y > -0.02 && _fwd.dot(sunDir) > 0.05;
  }
  applyGrade(post, sunDir.y); applyGrade(post.view, sunDir.y);
  if (post.ao) { post.ao.enabled = F.ao > 0.001; const ai = post.aoI * F.ao; if (post.ao.enabled && Math.abs(post.ao.configuration.intensity - ai) > 1e-3) post.ao.configuration.intensity = ai; }
}
