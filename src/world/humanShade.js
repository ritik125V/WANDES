// Human realism: how skin, hair and cloth take the light, laid over the standard material of every person (the
// Rocketbox bodies have one colour texture each and no normal or roughness maps, so this is done by shading):
// - skin: light carries a little past the shadow line, warm and reddish, as it does through skin (a wrap term on
//   the sun only; the texture's own skin-coloured pixels choose where);
// - hair: a highlight that runs across the strands (Kajiya-Kay), the strands taken as running down the head;
// - cloth: a soft sheen at grazing angles, as fibres catch the light at the edges of a sleeve or a back.
import { patchMaterial } from './textures.js';
import { skyUniforms } from './sky.js';

const GLSL = /* glsl */`
uniform vec3 sunDir; uniform vec3 sunCol;
float humanSkin(vec3 c) {
  float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)), s = (mx - mn) / max(mx, 1e-3);
  return step(c.b, c.g + 0.02) * step(c.g, c.r + 0.02) * smoothstep(0.12, 0.22, s) * (1.0 - smoothstep(0.62, 0.78, s)) * smoothstep(0.1, 0.2, mx);
}
`;

const done = new WeakSet();
// kind: 'body' (skin and cloth), 'head' (skin), 'hair'
export function humanShade(mat, kind) {
  if (done.has(mat)) return mat;   // (not a userData mark: a clone copies userData but not the shader patch)
  done.add(mat);
  patchMaterial(mat, 'human-' + kind, s => {
    s.uniforms.sunDir = skyUniforms.sunDir; s.uniforms.sunCol = skyUniforms.sunCol;
    const body = kind === 'hair' ? `
        vec3 T = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); T = normalize(T - normal * dot(T, normal) + 1e-4);
        vec3 H = normalize(Ls + Vv); float th = dot(T, H);
        float s1 = pow(sqrt(max(1.0 - th * th, 0.0)), 70.0), s2 = pow(sqrt(max(1.0 - (th - 0.12) * (th - 0.12), 0.0)), 18.0);
        reflectedLight.directSpecular += sunCol * (vec3(s1 * 0.22) + base * s2 * 0.35) * clamp(ndl * 2.0 + 0.3, 0.0, 1.0);` : `
        float sk = humanSkin(base);
        float wrap = clamp((ndl + 0.45) / 1.45, 0.0, 1.0) - clamp(ndl, 0.0, 1.0);
        reflectedLight.directDiffuse += base * sunCol * vec3(1.0, 0.42, 0.28) * wrap * 0.5 * sk;
        ${kind === 'body' ? 'reflectedLight.indirectDiffuse += base * pow(1.0 - ndv, 3.0) * 0.45 * (1.0 - sk);' : ''}`;
    // (hair painted on the head, stubble, brows: not shiny like the skin's own oil; it looked like a helmet)
    if (kind === 'head') s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(0.95, roughnessFactor, humanSkin(diffuseColor.rgb));');
    s.fragmentShader = GLSL + s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      {
        vec3 Ls = normalize((viewMatrix * vec4(sunDir, 0.0)).xyz), Vv = normalize(vViewPosition), base = diffuseColor.rgb;
        float ndl = dot(normal, Ls), ndv = clamp(dot(normal, Vv), 0.0, 1.0);
        ${body}
      }`);
  });
  return mat;
}
export const shadeKind = name => /_head$/i.test(name) ? 'head' : /_opacity$/i.test(name) ? 'hair' : 'body';
