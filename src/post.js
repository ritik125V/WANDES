// Camera look: ambient occlusion, bloom, sun shafts, AgX tone mapping, grading, vignette, anti-aliasing.
// Every full-screen pass costs memory bandwidth, which integrated graphics have least of: Low and
// Medium use one effect pass plus FXAA; sun shafts get their own pass so it can be skipped.
import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, SMAAEffect, FXAAEffect, SMAAPreset, ToneMappingEffect, ToneMappingMode, VignetteEffect, GodRaysEffect, HueSaturationEffect, BrightnessContrastEffect, BlendFunction } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';

export const post = { composer: null, ao: null, god: null, godPass: null, sunMesh: null, bloom: null, tone: null };
const _fwd = new THREE.Vector3();

export function buildPost(renderer, scene, camera, q) {
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: q.msaa });
  composer.addPass(new RenderPass(scene, camera));
  if (q.ao) {
    const ao = new N8AOPostPass(scene, camera, innerWidth, innerHeight);
    Object.assign(ao.configuration, { aoRadius: 2.2, distanceFalloff: 1.2, intensity: 2.2, aoSamples: q.ao > 1 ? 16 : 8, denoiseSamples: 8, denoiseRadius: 10, halfRes: q.ao < 2, gammaCorrection: false, screenSpaceRadius: false });
    composer.addPass(ao); post.ao = ao;
  }
  // sun disc used as the light source for the sun shafts
  const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(80, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffeedd, fog: false, transparent: true, depthWrite: false }));
  sunMesh.frustumCulled = false; scene.add(sunMesh); post.sunMesh = sunMesh;
  const effects = [];
  if (q.god) {
    post.god = new GodRaysEffect(camera, sunMesh, { density: 0.9, decay: 0.93, weight: 0.32, exposure: 0.55, samples: 24, clampMax: 1, resolutionScale: 0.5, blur: true });
    post.godPass = new EffectPass(camera, post.god); composer.addPass(post.godPass);
  }
  if (q.bloom) {
    post.bloom = new BloomEffect({ intensity: 0.55, luminanceThreshold: 1.1, luminanceSmoothing: 0.4, mipmapBlur: true, radius: 0.7, resolutionScale: 0.5 });
    effects.push(post.bloom);
  }
  post.tone = new ToneMappingEffect({ mode: ToneMappingMode.AGX });
  effects.push(post.tone,
    new HueSaturationEffect({ saturation: 0.12, hue: 0 }),
    new BrightnessContrastEffect({ brightness: 0.0, contrast: 0.08 }),
    new VignetteEffect({ offset: 0.32, darkness: 0.42 }));
  composer.addPass(new EffectPass(camera, ...effects));
  // anti-aliasing: MSAA in the main render, or SMAA (3 passes, sharper), or FXAA (1 pass)
  if (!q.msaa) composer.addPass(new EffectPass(camera, q.fxaa ? new FXAAEffect() : new SMAAEffect({ preset: SMAAPreset.HIGH })));
  post.composer = composer;
  return composer;
}

export function updatePost(camera, sunDir, day) {
  post.sunMesh.position.copy(camera.position).addScaledVector(sunDir, 4000);
  post.sunMesh.visible = sunDir.y > -0.05;
  if (post.god) {
    post.god.blendMode.opacity.value = 0.25 + 0.75 * (1 - day * 0.6);
    // no shafts to see with the sun behind you or below the horizon: skip the whole pass
    camera.getWorldDirection(_fwd);
    post.godPass.enabled = sunDir.y > -0.02 && _fwd.dot(sunDir) > 0.05;
  }
}
