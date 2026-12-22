// Light in the air (realism step 2): street lamps and headlights you can see the light of in the damp night air,
// and morning mist lying in the valleys. A post-process effect, after the scene and before tone mapping.
// - Lamps: the light a point source scatters toward the eye along each view ray, in closed form (the integral of
//   1/d² along a line is an arctangent), so 16 lamps cost a few instructions each and no raymarching.
// - Headlights: a cone, so a short raymarch (12 steps, dithered) over the first 60 m of the ray.
// - Mist: a layer that thins with height above the valley floor, also in closed form; thickest at dawn, gone by
//   late morning, back with rain. The game's own distance fog stays in the materials; this only adds to it.
import * as THREE from 'three';
import { Effect, EffectAttribute } from 'postprocessing';

const FRAG = `
uniform mat4 uProjInv; uniform mat4 uCamWorld; uniform float uNear; uniform float uFar;
uniform vec4 uLamps[16]; uniform vec3 uLampCol; uniform float uLampK;
uniform vec3 uHeadPos; uniform vec3 uHeadDir; uniform float uHeadCos; uniform float uHeadK; uniform vec3 uHeadCol;
uniform float uMist; uniform float uMistY; uniform vec3 uMistCol; uniform float uFrame;
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  vec4 vp = uProjInv * vec4(uv * 2.0 - 1.0, 1.0, 1.0); vec3 vdir = normalize(vp.xyz / vp.w);
  float viewZ = (uNear * uFar) / ((uFar - uNear) * depth - uFar);   // (negative, in front of the camera)
  float L = depth >= 0.9999 ? 3000.0 : min(viewZ / vdir.z, 3000.0);
  vec3 ro = uCamWorld[3].xyz, rd = normalize((uCamWorld * vec4(vdir, 0.0)).xyz);
  vec3 col = inputColor.rgb;
  // mist: density m·exp(-(y - y0)/H) along the ray, in closed form
  if (uMist > 0.0) {
    float H = 28.0, a = uMist * exp(-max(ro.y - uMistY, 0.0) / H), k = rd.y * L / H;   // (never denser than at its floor)
    float od = abs(k) > 1e-3 ? a * L * (1.0 - exp(-k)) / k : a * L;
    float T = exp(-min(od, 40.0));
    col = col * T + uMistCol * (1.0 - T);
  }
  vec3 add = vec3(0.0);
  // lamps: in-scattering of each point light along the ray (closed form, no shadows), a soft core near the bulb
  if (uLampK > 0.0) for (int i = 0; i < 16; i++) {
    vec4 Lp = uLamps[i]; if (Lp.w <= 0.0) continue;
    // (the glow is held within R of the lamp, fading to nothing at R: the integral of 1/d² - 1/R² along the part of
    // the ray inside that sphere; outside it the light is too spread out to see in the air)
    vec3 rel = Lp.xyz - ro; float t0 = dot(rel, rd); float h2 = max(dot(rel, rel) - t0 * t0, 0.04);
    const float R = 10.0; if (h2 >= R * R) continue;
    float h = sqrt(h2), half_ = sqrt(R * R - h2), a = max(0.0, t0 - half_), b = min(L, t0 + half_); if (b <= a) continue;
    float I = (atan((b - t0) / h) - atan((a - t0) / h)) / h - (b - a) / (R * R);
    add += uLampCol * (Lp.w * max(I, 0.0));
  }
  add *= uLampK;
  // the headlights: a cone, marched over the first 60 m (dithered, so a few steps look smooth)
  if (uHeadK > 0.0) {
    float Lh = min(L, 60.0), dt = Lh / 12.0, t = dt * ign(gl_FragCoord.xy + uFrame * 5.588238);
    vec3 acc = vec3(0.0);
    for (int i = 0; i < 12; i++) {
      vec3 p = ro + rd * t, d = p - uHeadPos; float r2 = dot(d, d), c = dot(d, uHeadDir) * inversesqrt(r2 + 1e-4);
      acc += smoothstep(uHeadCos, uHeadCos + 0.12, c) / (r2 + 4.0);
      t += dt;
    }
    add += uHeadCol * acc * dt * uHeadK;
  }
  outputColor = vec4(col + add, inputColor.a);
}`;

export class VolumetricEffect extends Effect {
  constructor() {
    super('VolumetricEffect', FRAG, {
      attributes: EffectAttribute.DEPTH,
      uniforms: new Map([
        ['uProjInv', new THREE.Uniform(new THREE.Matrix4())], ['uCamWorld', new THREE.Uniform(new THREE.Matrix4())],
        ['uNear', new THREE.Uniform(0.3)], ['uFar', new THREE.Uniform(16000)],
        ['uLamps', new THREE.Uniform(Array.from({ length: 16 }, () => new THREE.Vector4()))], ['uLampCol', new THREE.Uniform(new THREE.Color(1, 0.72, 0.42))], ['uLampK', new THREE.Uniform(0)],
        ['uHeadPos', new THREE.Uniform(new THREE.Vector3())], ['uHeadDir', new THREE.Uniform(new THREE.Vector3(0, 0, 1))], ['uHeadCos', new THREE.Uniform(Math.cos(0.7))], ['uHeadK', new THREE.Uniform(0)], ['uHeadCol', new THREE.Uniform(new THREE.Color(1, 0.95, 0.85))],
        ['uMist', new THREE.Uniform(0)], ['uMistY', new THREE.Uniform(0)], ['uMistCol', new THREE.Uniform(new THREE.Color())], ['uFrame', new THREE.Uniform(0)],
      ]),
    });
  }
}

// the state the game feeds it each frame (main.js): lamps, headlights, mist
export const vol = { effect: null, lampK: 0.015, headK: 0.35, mistK: 1, on: true };
const _c = new THREE.Color();
export function updateVolumetric(camera, { lamps, night, head, mistDensity, mistY, mistCol, frame }) {
  const e = vol.effect; if (!e) return;
  const u = e.uniforms;
  u.get('uProjInv').value.copy(camera.projectionMatrixInverse); u.get('uCamWorld').value.copy(camera.matrixWorld);
  u.get('uNear').value = camera.near; u.get('uFar').value = camera.far; u.get('uFrame').value = frame % 64;
  const on = vol.on;
  // lamps: their strength already follows the night (nightlights.js)
  const UL = u.get('uLamps').value; let any = false;
  for (let i = 0; i < 16; i++) { const L = lamps[i]; if (L && L.w > 0) { UL[i].copy(L); any = true; } else UL[i].w = 0; }
  u.get('uLampK').value = on && any && night > 0.05 ? vol.lampK : 0;
  // headlights
  if (on && head) { u.get('uHeadPos').value.copy(head.pos); u.get('uHeadDir').value.copy(head.dir); u.get('uHeadK').value = vol.headK * head.k; } else u.get('uHeadK').value = 0;
  // mist
  u.get('uMist').value = on ? mistDensity * vol.mistK : 0; u.get('uMistY').value = mistY; u.get('uMistCol').value.copy(mistCol || _c.setRGB(0.6, 0.65, 0.7));
}
