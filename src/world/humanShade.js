// Human realism: how skin, eyes, hair and cloth take the light, laid over the standard material of every person.
// All Rocketbox heads share one texture layout, so the parts of a face are found by place: the eyeballs, the lips, the
// oily forehead and nose, the ears.
// - skin: pores (a small tiled relief), light carried past the shadow line, red furthest (as it is through skin: red
//   follows the smooth shape, blue the fine relief), oilier on forehead, nose and lips, ears that glow against the sun;
// - eyes: the iris set back behind a wet cornea, a dark ring round it, the lid's shade on the white;
// - hair: a highlight across the strands, broken up by them, and only where the sun reaches;
// - cloth: a weave up close, and a soft sheen at grazing angles.
import * as THREE from 'three';
import { patchMaterial } from './textures.js';
import { skyUniforms } from './sky.js';
import { wetFolk } from './weathered.js';

// the tiled relief: rg = skin (a net of fine creases with pores), ba = woven cloth; both as slopes about 0.5
let detail = null;
function detailTex() {
  if (detail) return detail;
  const S = 256, C = 26, h = new Float32Array(S * S), w = new Float32Array(S * S), px = new Float32Array(C * C * 2);
  let sd = 7; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647; for (let i = 0; i < px.length; i++) px[i] = R();
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S * C, v = y / S * C, cu = Math.floor(u), cv = Math.floor(v); let a = 9, b = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const k = (((cv + j + C) % C) * C + (cu + i + C) % C) * 2, d = Math.hypot(cu + i + px[k] - u, cv + j + px[k + 1] - v); if (d < a) { b = a; a = d; } else if (d < b) b = d;
    }
    h[y * S + x] = Math.min(1, (b - a) * 2.2) - Math.exp(-a * a * 60) * 0.7;   // creases between the cells, a pore in each
    const t = 32, p = x / S * t, q = y / S * t, over = (Math.floor(p) + Math.floor(q)) & 1, f = z => Math.sin((z % 1) * Math.PI);
    w[y * S + x] = over ? f(p) * (0.55 + 0.45 * f(q)) : f(q) * (0.55 + 0.45 * f(p));
  }
  const o = new Uint8Array(S * S * 4), at = (g, x, y) => g[((y + S) % S) * S + (x + S) % S], e = v => Math.max(0, Math.min(255, Math.round(127.5 + v * 127.5)));
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4;
    o[i] = e((at(h, x - 1, y) - at(h, x + 1, y)) * 0.8); o[i + 1] = e((at(h, x, y - 1) - at(h, x, y + 1)) * 0.8);
    o[i + 2] = e((at(w, x - 1, y) - at(w, x + 1, y)) * 0.8); o[i + 3] = e((at(w, x, y - 1) - at(w, x, y + 1)) * 0.8);
  }
  detail = new THREE.DataTexture(o, S, S); detail.wrapS = detail.wrapT = THREE.RepeatWrapping; detail.generateMipmaps = true;
  detail.minFilter = THREE.LinearMipmapLinearFilter; detail.magFilter = THREE.LinearFilter; detail.anisotropy = 4; detail.needsUpdate = true; return detail;
}

const GLSL = /* glsl */`
uniform vec3 sunDir; uniform vec3 sunCol; uniform sampler2D tHuman;
const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
float humanSkin(vec3 c) {
  float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)), s = (mx - mn) / max(mx, 1e-3);
  return step(c.b, c.g + 0.02) * step(c.g, c.r + 0.02) * smoothstep(0.12, 0.22, s) * (1.0 - smoothstep(0.62, 0.78, s)) * smoothstep(0.1, 0.2, mx);
}
// hair takes far less light than a painted surface (it is a mass of strands shading each other): deeper, with the strands apart
// (a strand is told from its neighbours in the scan itself, sharp against blurred, so it shows whatever the dye)
float strandOf(sampler2D t, vec2 uv) {   // (the blur near a card's edge takes in the dark background: allowed for by its cover)
  vec4 b = textureLod(t, uv, 3.6); return clamp(dot(texture2D(t, uv, -0.7).rgb, LUMA) / max(dot(b.rgb, LUMA) / mix(0.3, 1.0, b.a), 0.002), 0.15, 1.75);
}
float oval(vec2 p, vec2 c, vec2 r) { return 1.0 - smoothstep(0.55, 1.0, length((p - c) / r)); }
`;
// after the normal is known: relief, wetness, the eye
const SURFACE = {
  head: /* glsl */`
    vec2 fq = vMapUv; float isEye = step(0.2035, fq.x) * step(fq.x, 0.326) * step(0.872, fq.y);
    float isMouth = step(fq.x, 0.2) * step(0.6, fq.y), sk = humanSkin(diffuseColor.rgb) * (1.0 - isEye) * (1.0 - isMouth);
    float lips = oval(fq, vec2(0.5, 0.405), vec2(0.06, 0.032)), oil = max(oval(fq, vec2(0.5, 0.335), vec2(0.045, 0.075)), oval(fq, vec2(0.5, 0.2), vec2(0.15, 0.075)) * 0.8);
    float ear = max(oval(fq, vec2(0.25, 0.375), vec2(0.045, 0.075)), oval(fq, vec2(0.75, 0.375), vec2(0.045, 0.075)));
    float isHair = (1.0 - sk) * (1.0 - isEye) * step(fq.y, 0.56) * (1.0 - oval(fq, vec2(0.5, 0.36), vec2(0.21, 0.24)));
    float hs = strandOf(map, fq);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.6 * mix(0.35, 1.0, hs), isHair);
    roughnessFactor = mix(0.95, mix(mix(0.6, 0.47, oil), 0.36, lips), sk);
    if (isMouth > 0.5) roughnessFactor = 0.25;
    #ifdef USE_NORMALMAP_TANGENTSPACE
      vec2 pore = (texture2D(tHuman, fq * 17.0).rg - 0.5) * 2.0;
      normal = normalize(normal + (tbn[0] * pore.x + tbn[1] * pore.y) * 0.42 * sk * (1.0 - 0.5 * lips));
      if (isEye > 0.5) {
        vec2 ec = vec2(0.2625, 0.932), eu = fq - ec; vec3 Vt = normalize(vViewPosition) * tbn; float er = length(eu);
        // the iris lies a little behind the clear cornea: it shifts as you look from the side
        vec2 ep = eu - Vt.xy / max(Vt.z, 0.45) * 0.0032 * (1.0 - smoothstep(0.012, 0.024, er));
        vec3 ecol = textureGrad(map, ec + ep, dFdx(fq), dFdy(fq)).rgb; er = length(ep);
        float iris = 1.0 - smoothstep(0.0155, 0.0185, er);
        ecol = mix(ecol, vec3(0.36, 0.17, 0.075) * dot(ecol, LUMA) * 3.2, iris * 0.85);   // brown eyes, as in the hills
        ecol *= mix(vec3(0.6, 0.56, 0.53), vec3(1.0), iris) * (1.0 - 0.5 * exp(-pow((er - 0.0168) / 0.0022, 2.0)));
        ecol *= mix(0.45, 1.0, smoothstep(-0.026, -0.006, eu.y)) * mix(1.0, 0.8, smoothstep(0.018, 0.045, abs(eu.x)));   // the lids' shade
        diffuseColor.rgb = ecol; normal = nonPerturbedNormal; roughnessFactor = 0.07;
      }
    #endif`,
  body: /* glsl */`
    float sk = humanSkin(diffuseColor.rgb);
    roughnessFactor = mix(0.93, 0.58, sk);
    #ifdef USE_NORMALMAP_TANGENTSPACE
      vec4 fine = (texture2D(tHuman, vMapUv * 30.0) - 0.5) * 2.0; vec2 fn = mix(fine.ba * 0.5, fine.rg * 0.3, sk);
      normal = normalize(normal + tbn[0] * fn.x + tbn[1] * fn.y);
    #endif`,
  // (clothes put over the body by clothes.js, which says what is still skin and how rough the rest is)
  dressed: /* glsl */`
    float sk = dressSkin; roughnessFactor = mix(dressRough, 0.58, sk);
    #ifdef USE_NORMALMAP_TANGENTSPACE
      vec4 fine = (texture2D(tHuman, vMapUv * 30.0) - 0.5) * 2.0; vec2 fn = mix(fine.ba * 0.6 * step(0.7, dressRough), fine.rg * 0.3, sk);
      normal = normalize(normal + tbn[0] * fn.x + tbn[1] * fn.y);
    #endif`,
  // (a lead's own clothes: nothing here is skin but the places named; the picture says how rough each thing is)
  lead: /* glsl */`
    float sk = leadSkin(vMapUv);
    roughnessFactor = mix(0.93, 0.58, sk);
    #ifdef USE_NORMALMAP_TANGENTSPACE
      vec4 fine = (texture2D(tHuman, vMapUv * 30.0) - 0.5) * 2.0; vec2 fn = mix(fine.ba * 0.3, fine.rg * 0.3, sk);
      normal = normalize(normal + tbn[0] * fn.x + tbn[1] * fn.y);
    #endif`,
  // (hats, bags, belts: they have no pictures, so the wool's own nap and the years in it are worked out from where a point lies on the thing)
  gear: /* glsl */`float sk = 0.0;
    { vec3 gp = vGear * 1.0, an = abs(normalize(cross(dFdx(vGear), dFdy(vGear)) + 1e-9)); vec2 gq = an.y > 0.6 ? gp.xz : an.x > 0.6 ? gp.zy : gp.xy; float gw = 1.0 - smoothstep(0.0006, 0.004, length(fwidth(gp)));
      vec4 nap = (texture2D(tHuman, gq * 9.0) - 0.5) * 2.0, old = texture2D(tHuman, gq * 0.8); float soft = step(0.7, roughnessFactor);
      diffuseColor.rgb *= 0.9 + 0.22 * old.r; diffuseColor.rgb *= 1.0 + (nap.b + nap.a) * 0.11 * gw * soft; normal = normalize(normal + (viewMatrix * vec4(nap.b, nap.a, nap.b, 0.0)).xyz * 0.12 * gw * soft); }`,
  // (a lead's hair: each strand a little lighter or darker than the next, darker at the root, and brown where the light gets through)
  strand: /* glsl */`normal *= faceDirection; float hs = strandOf(map, vMapUv), hj = fract(sin(floor(vMapUv.x * 760.0) * 12.9898) * 43758.5453), hw = clamp(1.6 - fwidth(vMapUv.x) * 500.0, 0.0, 1.0);
    diffuseColor.rgb *= 0.75 * mix(0.35, 1.0, hs) * mix(1.0, 0.62 + 0.76 * hj, hw) * mix(0.6, 1.0, smoothstep(0.0, 0.22, vMapUv.y)) * vec3(1.12, 0.97, 0.86);`,
  hair: 'normal *= faceDirection; float hs = strandOf(map, vMapUv); diffuseColor.rgb *= 0.6 * mix(0.35, 1.0, hs);',
};
// how much of the sun gets here: what the lights gave against what the open sun would give (this is how the extra terms
// below know about shadows)
const LIT = /* glsl */`
        vec3 Ls = normalize((viewMatrix * vec4(sunDir, 0.0)).xyz), Vv = normalize(vViewPosition), Hh = normalize(Ls + Vv), base = diffuseColor.rgb;
        float ndl = dot(normal, Ls), ndv = clamp(dot(normal, Vv), 0.0, 1.0);
        float open_ = dot(base * sunCol, LUMA) * 0.955 * max(ndl, 0.0);
        float sh = mix(1.0, clamp(dot(reflectedLight.directDiffuse, LUMA) / max(open_, 1e-5), 0.0, 1.0), smoothstep(0.03, 0.14, ndl));`;
const HAIR = k => /* glsl */`
        {
          float str = min(hs * hs * 0.55, 1.3);   // (held down: the gaps between two locks shone as pale bands)   // the strands painted in the texture break the shine up
          vec3 T = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); T = normalize(T - normal * dot(T, normal) + 1e-4);
          float th = dot(T, Hh) + (hs - 1.0) * 0.09, t2 = th - 0.14;
          float s1 = pow(sqrt(max(1.0 - th * th, 0.0)), 90.0), s2 = pow(sqrt(max(1.0 - t2 * t2, 0.0)), 22.0);
          reflectedLight.directSpecular += sunCol * (vec3(0.075, 0.068, 0.06) * s1 * str + (base * 0.6 + 0.006) * s2 * str) * clamp(ndl * 1.6 + 0.2, 0.0, 1.0) * sh * ${k};
          reflectedLight.indirectSpecular *= mix(1.0, 0.3, ${k});   // (the sky mirrored in hair greyed it like a helmet)
        }`;
// the same shine, but along the way the strands run on this lock (from the picture: they are drawn down it), so that it breaks and
// moves with the hair and does not lie on it like wax; at a grazing angle it fades
const STRAND = /* glsl */`
        {
          vec3 pdx = dFdx(-vViewPosition), pdy = dFdy(-vViewPosition); vec2 tdx = dFdx(vMapUv), tdy = dFdy(vMapUv); vec3 T = pdy * tdx.x - pdx * tdy.x; T = normalize(T * sign(tdx.x * tdy.y - tdx.y * tdy.x + 1e-12) + normal * 1e-5); T = normalize(T - normal * dot(T, normal) + 1e-4);
          float shift = (hs - 1.0) * 0.1 + (hj - 0.5) * 0.12 * hw, th = dot(T, Hh) + shift, t2 = th - 0.16, str = min(hs * hs * 0.6, 1.2) * mix(1.0, 0.35 + 1.3 * hj, hw);
          float s1 = pow(sqrt(max(1.0 - th * th, 0.0)), 160.0), s2 = pow(sqrt(max(1.0 - t2 * t2, 0.0)), 34.0), edge = smoothstep(0.05, 0.45, ndv);
          reflectedLight.directDiffuse *= 0.8;
          reflectedLight.directSpecular *= 0.15; reflectedLight.directSpecular += sunCol * (vec3(0.05, 0.043, 0.036) * s1 + (base * 0.75 + vec3(0.006, 0.0042, 0.003)) * s2) * str * edge * clamp(ndl * 1.5 + 0.25, 0.0, 1.0) * sh;
          reflectedLight.indirectSpecular *= 0.12;
        }`;
const SKIN = /* glsl */`
        if (sk > 0.0) {
          float ndg = dot(nonPerturbedNormal, Ls), hh = max(dot(normal, Hh), 0.0);
          vec3 wr = vec3(0.42, 0.15, 0.07), nw = vec3(mix(ndl, ndg, 0.75), mix(ndl, ndg, 0.35), ndl);
          vec3 lit = max(clamp(nw, 0.0, 1.0), pow(clamp((nw + wr) / (1.0 + wr), 0.0, 1.0), vec3(1.5)));
          reflectedLight.directDiffuse += base * sunCol * 0.955 * (lit - clamp(ndl, 0.0, 1.0)) * mix(0.75, 1.0, sh) * sh * sk;
          reflectedLight.directSpecular += sunCol * pow(hh, 70.0) * 0.09 * clamp(ndl, 0.0, 1.0) * sh * sk * GLOSS;   // the thin film of oil over it
          reflectedLight.indirectDiffuse += base * vec3(1.0, 0.8, 0.7) * pow(1.0 - ndv, 4.0) * 0.18 * sk;             // the down on a cheek
        }`;

const done = new WeakSet();
// kind: 'body' (skin and cloth), 'head' (skin, eyes, mouth, hair painted on the scalp), 'hair' (the cards)
// ('lead', with bare: boxes of the picture [u0, v0, u1, v1] where the skin is)
export function humanShade(mat, kind, bare = []) {
  if (done.has(mat)) return mat;   // (not a userData mark: a clone copies userData but not the shader patch)
  done.add(mat);
  patchMaterial(mat, 'human8-' + kind + bare.flat().join(), s => {
    s.uniforms.sunDir = skyUniforms.sunDir; s.uniforms.sunCol = skyUniforms.sunCol; s.uniforms.tHuman = { value: detailTex() };
    const light = kind === 'strand' ? STRAND : kind === 'hair' ? HAIR('1.0') : kind === 'head' ? SKIN.replace('GLOSS', '(0.6 + 1.2 * oil + 2.0 * lips)') + `
        reflectedLight.directDiffuse += sunCol * vec3(0.55, 0.1, 0.045) * pow(max(dot(Vv, -Ls), 0.0), 3.0) * ear * sk;   // sun through the ears
        float scalp = isHair;
        ${bare.length ? 'if (scalp > 0.0) { reflectedLight.directDiffuse *= mix(1.0, 0.45, scalp); reflectedLight.indirectDiffuse *= mix(1.0, 0.7, scalp); reflectedLight.directSpecular *= 1.0 - 0.93 * scalp; reflectedLight.indirectSpecular *= 1.0 - 0.9 * scalp; }   // (a lead\u2019s scalp lies under real locks: it must not shine through them)' : "if (scalp > 0.0) " + HAIR('scalp')}` : SKIN.replace('GLOSS', '0.7') + `
        reflectedLight.indirectDiffuse += base * pow(1.0 - ndv, 3.0) * ${kind === 'gear' ? '0.25' : '0.45 * (1.0 - sk)'};`;
    if (kind === 'gear') { s.vertexShader = 'varying vec3 vGear;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGear = position;'); }
    s.uniforms.uWetF = wetFolk;
    // (strands thin out in the small mips: held up, so far hair does not go bald)
    if (kind === 'hair' || kind === 'strand') s.fragmentShader = s.fragmentShader.replace('#include <alphahash_fragment>', '#ifdef USE_ALPHAHASH\n diffuseColor.a = clamp(diffuseColor.a * 1.35, 0.0, 1.0);\n#endif\n#include <alphahash_fragment>');
    const skinAt = kind === 'lead' ? `float leadSkin(vec2 p) { ${bare.map(b => `if (p.x > ${b[0].toFixed(4)} && p.y > ${b[1].toFixed(4)} && p.x < ${b[2].toFixed(4)} && p.y < ${b[3].toFixed(4)}) return 1.0;`).join(' ')} return 0.0; }\n` : '';
    s.fragmentShader = (kind === 'gear' ? 'varying vec3 vGear;\n' : '') + 'uniform float uWetF;\n' + GLSL + skinAt + s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + SURFACE[kind] + (kind === 'hair' || kind === 'strand' ? '\ndiffuseColor.rgb *= 1.0 - 0.45 * uWetF; roughnessFactor = mix(roughnessFactor, 0.4, uWetF);' : '\n{ float wt = uWetF * (1.0 - 0.75 * sk); diffuseColor.rgb *= 1.0 - 0.42 * wt; roughnessFactor = mix(roughnessFactor, mix(0.66, 0.34, sk), uWetF * 0.8); }'))
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n      {${LIT}${light}\n      }`);
  });
  return mat;
}
export const shadeKind = name => /(^|_)head$/i.test(name) ? 'head' : /_opacity$|^hair$/i.test(name) ? 'hair' : 'body';
