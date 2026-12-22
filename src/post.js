// Camera look: ambient occlusion, bloom, sun shafts, AgX tone mapping, grading, vignette, anti-aliasing.
// Every full-screen pass costs memory bandwidth, which integrated graphics have least of: Low and
// Medium use one effect pass plus FXAA; sun shafts get their own pass so it can be skipped.
import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, SMAAEffect, FXAAEffect, SMAAPreset, ToneMappingEffect, ToneMappingMode, VignetteEffect, GodRaysEffect, HueSaturationEffect, BrightnessContrastEffect, BlendFunction } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';

// cut: effects the quality governor (main.js) has switched off for now, to keep the frame within its budget
export const post = { cut: { god: false, ao: false }, fade: { god: 1, ao: 1 }, aoI: 0, composer: null, ao: null, god: null, godPass: null, sunMesh: null, bloom: null, tone: null, view: null };
const _fwd = new THREE.Vector3();

export function buildPost(renderer, scene, camera, q, st = post) {
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: q.msaa });
  composer.addPass(new RenderPass(scene, camera));
  if (q.ao) {
    const ao = new N8AOPostPass(scene, camera, innerWidth, innerHeight);
    Object.assign(ao.configuration, { aoRadius: 2.2, distanceFalloff: 1.2, intensity: 2.2, aoSamples: q.ao > 1 ? 16 : 8, denoiseSamples: 8, denoiseRadius: 10, halfRes: q.ao < 2, gammaCorrection: false, screenSpaceRadius: false });
    if (q.ao > 2) Object.assign(ao.configuration, { aoSamples: 24, denoiseSamples: 12, aoRadius: 3, intensity: 2.6 });
    composer.addPass(ao); st.ao = ao; st.aoI = ao.configuration.intensity;
  }
  // sun disc used as the light source for the sun shafts
  let sunMesh = post.sunMesh;
  if (!sunMesh) { sunMesh = new THREE.Mesh(new THREE.SphereGeometry(80, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffeedd, fog: false, transparent: true, depthWrite: false })); sunMesh.frustumCulled = false; scene.add(sunMesh); post.sunMesh = sunMesh; }
  const effects = [];
  if (q.god) {
    st.god = new GodRaysEffect(camera, sunMesh, { density: 0.9, decay: 0.93, weight: 0.32, exposure: 0.55, samples: q.ao > 2 ? 60 : 24, clampMax: 1, resolutionScale: q.ao > 2 ? 0.75 : 0.5, blur: true });
    st.godPass = new EffectPass(camera, st.god); composer.addPass(st.godPass);
  }
  if (q.bloom) {
    st.bloom = new BloomEffect({ intensity: 0.55, luminanceThreshold: 1.1, luminanceSmoothing: 0.4, mipmapBlur: true, radius: 0.7, resolutionScale: q.ao > 2 ? 1 : 0.5 });
    effects.push(st.bloom);
  }
  st.tone = new ToneMappingEffect({ mode: ToneMappingMode.AGX });
  effects.push(st.tone,
    new HueSaturationEffect({ saturation: 0.12, hue: 0 }),
    new BrightnessContrastEffect({ brightness: 0.0, contrast: 0.08 }),
    new VignetteEffect({ offset: 0.32, darkness: 0.42 }));
  composer.addPass(new EffectPass(camera, ...effects));
  // anti-aliasing: MSAA in the main render, or SMAA (3 passes, sharper), or FXAA (1 pass)
  if (!q.msaa) composer.addPass(new EffectPass(camera, q.fxaa ? new FXAAEffect() : new SMAAEffect({ preset: SMAAPreset.HIGH })));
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
  if (post.ao) { post.ao.enabled = F.ao > 0.001; const ai = post.aoI * F.ao; if (post.ao.enabled && Math.abs(post.ao.configuration.intensity - ai) > 1e-3) post.ao.configuration.intensity = ai; }
}
