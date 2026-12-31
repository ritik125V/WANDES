// Grass and wildflowers: photo-scanned plants (baked into a sprite atlas) on crossed cards.
// Instances live on a grid that wraps around the camera on the GPU, so the field is endless and costs no CPU.
import * as THREE from 'three';
import { world, hAt, beyond } from './data.js';
import { HALF, N, M, MCELL } from './layout.js';
import { patchMaterial, matte, GLSL_HEIGHT, GLSL_NOISE, noiseTex } from './textures.js';
import { skyUniforms } from './sky.js';
import { windShared, GLSL_WIND } from './wind.js';
import { land } from './landscape.js';
import { OHALF, OCELL, ON, BN, EDGE } from './outerLand.js';
import { outerHighTexture, outerMaskTexture, outerLandTexture } from './outerTerrain.js';
import { outerVeg } from './outer.js';

export const vegU = { uTime: { value: 0 }, uWind: { value: 1 }, uPlayer: { value: new THREE.Vector3() }, uCam: { value: new THREE.Vector3() },
  uTrail: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, -99, 0)) } };   // (where feet came down: x, z, when, how wide; world/ground.js)
export const GLSL_TRAIL = `uniform vec4 uTrail[10];
float pressed(vec2 p, float t){ float v = 0.0; for (int i = 0; i < 10; i++) { vec4 q = uTrail[i]; vec2 d = p - q.xy; float a = 1.0 - (t - q.z) / 14.0; if (a > 0.0) v = max(v, a * (1.0 - smoothstep(q.w * 0.4, q.w, length(d)))); } return v; }
`;
const layers = [], gardenLayers = [];

/* atlas tiles (see tools/atlas.js): 0-3 grass, 4 dandelion, 5 celandine, 6 ursinia, 7 gazania, 8 periwinkle,
   9 sorrel, 10 fern, 11 pink ursinia, 12 white ursinia, 13 pink gazania, 14 violet periwinkle, 15 white celandine */
const VS_HEAD = /* glsl */`
${GLSL_HEIGHT}
#define OH ${OHALF.toFixed(1)}
#define OBN ${BN.toFixed(1)}
#define OLN ${ON.toFixed(1)}
uniform highp sampler2D tOutH; uniform sampler2D tOutM; uniform sampler2D tOutL;
bool outOld(vec2 w){ return max(abs(w.x), abs(w.y)) > uHalf; }
float heightV(vec2 w){ if (!outOld(w)) return heightAt(w); vec2 g = clamp((w + OH) / ${OCELL.toFixed(1)}, vec2(0.0), vec2(OLN - 1.001)); ivec2 i = ivec2(floor(g)); vec2 f = fract(g);
  return mix(mix(texelFetch(tOutH, i, 0).r, texelFetch(tOutH, i + ivec2(1, 0), 0).r, f.x), mix(texelFetch(tOutH, i + ivec2(0, 1), 0).r, texelFetch(tOutH, i + ivec2(1, 1), 0).r, f.x), f.y); }
${GLSL_NOISE}
uniform sampler2D tMask; uniform sampler2D tMask2; uniform sampler2D tLand; uniform float uGarden;
uniform float uTime; uniform float uWind; uniform vec3 uPlayer; uniform vec3 uCam;
${GLSL_TRAIL}
${GLSL_WIND}
uniform float uR; uniform float uInner; uniform float uDens; uniform float uScale; uniform float uSpanW[16]; uniform float uSpanH[16]; uniform float uGround[16];
// Each card is one cell of a world grid (VEG_CELL, the same grid and the same hash as the 3D plants near you,
// plants3d.js): the cell's random numbers choose whether a plant grows there, where in the cell, which plant and
// how big. So a flower is the same flower at the same spot whether it is drawn as a card or, closer, in 3D, and
// it stays so as you walk (it once changed into another flower when the 3D ring passed over it). The cards wrap
// round the camera: instance (a, b) always draws the cell of the ring congruent to it.
attribute vec2 aCell;
uniform float uCell; uniform float uNCell;
varying vec2 vTileUv; varying float vAO; varying vec3 vTint; varying float vTrans;
float pick2(float r, float a, float b){ return r < 0.5 ? a : b; }
ivec2 vegCell(){ vec2 cc = floor(uCam.xz / uCell); return ivec2(cc + mod(aCell - cc + uNCell * 0.5, uNCell) - uNCell * 0.5); }
// (the same integer hash as plants3d.js: hash(i, j, k))
float vegRnd(ivec2 c, int k){
  uint h = uint(c.x) * 374761393u + uint(c.y) * 668265263u + uint(k) * 2147483647u;
  h = (h ^ (h >> 13u)) * 1274126177u; h ^= h >> 16u;
  return float(h) / 4294967296.0;
}
int vegLayer(){ return uGarden > 0.5 ? 8 : 0; }
vec2 vegWp(){ ivec2 c = vegCell(); int L = vegLayer(); return (vec2(c) + vec2(vegRnd(c, L), vegRnd(c, L + 1))) * uCell; }
// cards turn toward the camera, the two quads at 45 degrees either side: never seen edge-on as a flat sheet
float cardAngle(){ vec2 wp = vegWp(); vec2 tc = uCam.xz - wp;
  return atan(tc.y, tc.x) - 0.7854 + (vegRnd(vegCell(), vegLayer() + 7) - 0.5) * 0.5; }
`;
const VS_BODY = /* glsl */`
  ivec2 vc = vegCell(); int VL = vegLayer();
  vec2 wp = vegWp();
  // the cell's numbers, as plants3d.js reads them: r(2) grows, r(3) flower, r(4) which plant, r(5) a stray, r(6) size
  vec4 aRnd = vec4(vegRnd(vc, VL + 4), vegRnd(vc, VL + 3), vegRnd(vc, VL + 6), vegRnd(vc, VL + 2));
  float rStray = vegRnd(vc, VL + 5);
  vec2 muv = ((wp + uHalf) / ${MCELL.toFixed(1)} + 0.5) / ${M.toFixed(1)};
  vec4 m1 = texture(tMask, muv), m2 = texture(tMask2, muv), ld = texture(tLand, muv);
  if (outOld(wp)) {   // (beyond the old map: the pictures of the country there; plants3d.js reads them the same way: outer.js outerVeg)
    vec4 oM = texture(tOutM, (wp + OH) / (2.0 * OH + 8.0) + 0.5 / OBN), oL = texture(tOutL, (wp + OH) / (2.0 * OH + 4.0) + 0.5 / OLN); float rd = (1.0 - oL.r) * 12.0;
    m1 = vec4(1.0 - min(1.0, oM.g + oM.a * 0.75), 1.0, oM.g, 0.0); m2 = vec4(oM.r, step(0.5, oM.g), oL.a, floor(oL.b * 5.1 + 0.5) * 50.0 / 255.0); ld = vec4(0.0, oL.g, max(oM.b, 1.0 - smoothstep(2.5, 3.9, rd)), 0.0);
  }
  // two kinds of layer: the meadow (sparse grass, the odd stray bloom) everywhere, and the garden layer
  // (thick flowers) only inside gardens and only drawn near one. Trails stay bare.
  float trail = max(ld.r, max(ld.b, ld.a)), garden = ld.g;
  float grass = m1.r, flower = uGarden > 0.5 ? mix(0.75, 1.0, m1.g) : (1.0 - garden) * m1.g * 0.008, bank = m1.b, snow = m1.a;
  float forest = m2.r, wet = m2.g, slope = m2.b * 2.55, hue = floor(m2.a * 255.0 / 50.0 + 0.5);
  float d = length(wp - uCam.xz);
  // where this plant changes over: each at its own distance (its cell's number 16/17), once, at full size, so
  // nothing shrinks or grows as you walk. Nearer than its swap distance it is a 3D plant (plants3d.js reads the
  // same number); far out, at the ring's edge, they still grow in softly
  float tSwap = vegRnd(vc, 16 + (uGarden > 0.5 ? 1 : 0));
  float fade = (1.0 - smoothstep(uR * 0.36, uR * 0.5, d)) * (uInner > 0.0 ? step(uInner * (0.75 + 0.25 * tSwap), d) : 1.0);
  // patchy natural density: clumps of lush grass with thinner gaps
  float patchN = vnoise(wp * 0.08) * 1.3 - 0.15;
  float dens = clamp(max(grass, flower) * (1.0 - snow) * (1.0 - smoothstep(0.55, 0.85, slope)) * (1.0 - forest * 0.55) * (wet > 0.5 ? 0.0 : 1.0), 0.0, 1.0);
  dens *= clamp(patchN + 0.45, 0.25, 1.0);
  dens *= (uGarden > 0.5 ? garden : 1.0) * (1.0 - smoothstep(0.2, 0.55, trail));
  float keep = 1.0 - step(dens * uDens, aRnd.w);   // (grows where r(2) < density, as plants3d.js)
  // most cards are empty: skip all the remaining work for them (the card lands outside the view and is clipped)
  if (keep * fade <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  // flowers grow in drifts of one colour; grass elsewhere
  float drift = vnoise(wp * 0.05 + 11.0);
  bool isFlower = aRnd.y < flower * (0.35 + drift * 0.9) * 0.9;
  if (garden > 0.5) hue = mod(hue + floor(drift * 4.0), 5.0);   // mixed beds of colour in the gardens
  float r = aRnd.x;
  float tile;
  if (isFlower) {
    // same palette as the terrain's distant flower tint: 0 pink, 1 violet, 2 yellow, 3 white, 4 orange-red
    float r2 = rStray;
    if (hue < 0.5) tile = pick2(r, 11.0, 13.0);
    else if (hue < 1.5) tile = pick2(r, 14.0, 8.0);
    else if (hue < 2.5) tile = pick2(r, 4.0, 5.0);
    else if (hue < 3.5) tile = pick2(r, 12.0, 15.0);
    else tile = pick2(r, 6.0, 7.0);
    if (r2 < 0.18) tile = r2 < 0.09 ? 12.0 : 4.0;   // a few white and yellow strays in every drift
  } else if (forest > 0.35 && r < 0.35) tile = 10.0;
  else if (bank > 0.4 && r < 0.2) tile = 9.0;
  else tile = floor(r * 3.999);
  int ti = int(tile);
  // each sprite is framed tightly round its plant: the card takes the plant's own width and height
  float k = uScale * (0.75 + aRnd.z * 0.55) * (isFlower ? 1.9 : 1.7);
  if (ti == 10) k *= 0.55;   // (ferns: knee high, not head high)
  k *= fade * (uGarden > 0.5 ? 1.0 : mix(0.8, 1.0, step(0.3, forest)));   // shorter grass on the open meadow
  float spanW = uSpanW[ti] * k, span = uSpanH[ti] * k;
  // card: position.x in [-0.5,0.5], position.y in [0,1]
  float ang = cardAngle();
  vec2 cs = vec2(cos(ang), sin(ang));
  vec3 lp = position;
  vec3 local = vec3(lp.x * spanW, (lp.y - uGround[ti]) * span, lp.z * spanW);
  local.xz = vec2(local.x * cs.x - local.z * cs.y, local.x * cs.y + local.z * cs.x);
  // wind bend and gusts, plus the wanderer pushing through
  float bend = lp.y * lp.y;
  float gust = windGust(wp, uTime) * 0.8 + vnoise(wp * 0.04 - uWindDir * uTime * 0.4) * 0.35;   // (the shared wind)
  vec2 windDir = uWindDir;
  float sway = (sin(uTime * 2.1 + wp.x * 0.45 + wp.y * 0.3 + aRnd.z * 6.0) * 0.35 + gust * 0.9) * uWind;
  local.xz += windDir * sway * bend * span * 0.32;
  vec2 away = wp - uPlayer.xz; float pd = length(away);
  local.xz += normalize(away + 1e-4) * (1.0 - smoothstep(0.2, 1.1, pd)) * bend * span * 0.9 * step(abs(uPlayer.y - heightV(wp)), 2.0);
  local.y *= 1.0 - (1.0 - smoothstep(0.2, 1.1, pd)) * bend * 0.4;
  { float dn = pressed(wp, uTime); local.y *= 1.0 - 0.62 * dn; local.xz += vec2(cos(aRnd.z * 40.0), sin(aRnd.z * 40.0)) * dn * bend * span * 0.45; }
  transformed = vec3(wp.x, heightV(wp) - 0.02, wp.y) + local;
  float col = mod(tile, 4.0), row = floor(tile / 4.0);
  vTileUv = vec2((col + uv.x) / 4.0, 1.0 - (row + 1.0 - uv.y) / 4.0);
  // base shading close to the 3D plants' (a darker base made distant flower beds read as dark clumps)
  vAO = mix(isFlower ? 0.72 : 0.58, 1.0, smoothstep(0.0, 0.7, lp.y));
  vTint = (isFlower ? vec3(1.12) : mix(vec3(0.82, 1.05, 0.62), vec3(0.95, 1.0, 0.55), aRnd.z)) * mix(1.0, 0.8, forest);
  if (ti == 3) vTint *= vec3(0.84, 1.1, 0.8);   // (that one was photographed dry)
  vTint = mix(vTint, vec3(1.1, 1.0, 0.82), smoothstep(0.4, 0.9, slope) * 0.6);
  vTrans = isFlower ? 0.6 : 1.0;
`;

function cardGeometry() {
  // two crossed vertical quads; normals lean up so the field is lit like a canopy, not like walls
  const p = [], uv = [], n = [], idx = [];
  for (let k = 0; k < 2; k++) {
    const a = k * Math.PI / 2, cx = Math.cos(a), sz = Math.sin(a), b = p.length / 3;
    for (const [x, y] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) {
      p.push(x * cx, y, x * sz); uv.push(x + 0.5, y);
      const nn = new THREE.Vector3(-sz * 0.45, 1, cx * 0.45).normalize(); n.push(nn.x, nn.y, nn.z);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setIndex(idx);
  return g;
}

export const VEG_CELL = 0.6;   // (plants3d.js CELL: one candidate plant per cell and layer)
function makeLayer(scene, csm, atlas, spans, { R, inner, scale, dens, garden, msaa }) {
  const side = Math.round(R / VEG_CELL); R = side * VEG_CELL;
  const g = cardGeometry(), cells = new Float32Array(side * side * 2);
  for (let j = 0, k = 0; j < side; j++) for (let i = 0; i < side; i++, k++) { cells[k * 2] = i; cells[k * 2 + 1] = j; }
  g.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 2));
  g.instanceCount = side * side;
  const mat = new THREE.MeshStandardMaterial({ map: atlas, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.82, metalness: 0, alphaToCoverage: !!msaa });
  csm?.setupMaterial(mat);
  const LU = { uCell: { value: VEG_CELL }, uNCell: { value: side }, uR: { value: R }, uInner: { value: inner }, uDens: { value: dens }, uScale: { value: scale }, uSpanW: { value: spans.w }, uSpanH: { value: spans.h }, uGround: { value: spans.g },
    tNoise: { value: noiseTex }, tMask: { value: world.maskTex }, tMask2: { value: world.maskTex2 }, tLand: { value: land.tex }, uGarden: { value: garden ? 1 : 0 }, tOutH: { value: outerHighTexture() }, tOutM: { value: outerMaskTexture() }, tOutL: { value: outerLandTexture() }, tHeight: { value: world.heightTex }, uHalf: { value: HALF }, uN: { value: N } };
  patchMaterial(mat, 'veg', s => {
    matte(s);
    Object.assign(s.uniforms, vegU, LU, windShared, { sunDir: skyUniforms.sunDir, sunCol: skyUniforms.sunCol });
    s.vertexShader = VS_HEAD + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed;\n' + VS_BODY)
      .replace('#include <beginnormal_vertex>', `vec3 objectNormal = normal; { float a=cardAngle(); vec2 c=vec2(cos(a),sin(a)); objectNormal.xz=vec2(normal.x*c.x-normal.z*c.y, normal.x*c.y+normal.z*c.x); }`);
    s.fragmentShader = 'uniform vec3 sunDir; uniform vec3 sunCol;\nvarying vec2 vTileUv; varying float vAO; varying vec3 vTint; varying float vTrans;\n' + s.fragmentShader
      .replace('#include <map_fragment>', 'vec2 tdx = dFdx(vTileUv) * 2048.0, tdy = dFdy(vTileUv) * 2048.0; float tl = 0.5 * log2(max(max(dot(tdx, tdx), dot(tdy, tdy)), 1e-6)); vec4 sampledDiffuseColor = textureLod(map, vTileUv, clamp(tl - 1.0, 0.0, 1.2)); sampledDiffuseColor.a = clamp(sampledDiffuseColor.a - 0.13 * clamp(tl - 1.5, 0.0, 2.0), 0.0, 1.0); if (sampledDiffuseColor.a < 0.4) discard; diffuseColor *= sampledDiffuseColor; diffuseColor.rgb *= vTint * vAO;')
      // both faces share the same upward-leaning normal: no dark back sides
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 Vw = normalize(vViewPosition); vec3 Sv = normalize((viewMatrix * vec4(sunDir, 0.0)).xyz);
          totalEmissiveRadiance += diffuseColor.rgb * sunCol * pow(max(dot(Vw, Sv), 0.0), 6.0) * 0.3 * vTrans * vAO; }`)
      // no glossy sheen on leaves: at a low sun it bleached the whole field white
      .replace('#include <aomap_fragment>', 'reflectedLight.directSpecular *= 0.25; reflectedLight.indirectSpecular *= 0.5;\n#include <aomap_fragment>');
  });
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; m.renderOrder = 0.4;   // (after the solid things, before the ground they hide: terrain.js)
  m.layers.set(1); m.userData.R = R;
  m.name = garden ? 'cards-garden' : 'cards-meadow'; scene.add(m); layers.push(m);
  return m;
}

export let vegDens = 1, vegSpans = null;
export async function buildVegetation(scene, renderer, csm, Q = { grass: 1, farGrassShadow: true }, onProgress) {
  const amount = Q.grass;
  const base = import.meta.env.BASE_URL + 'assets/';
  const [img, meta] = await Promise.all([
    new THREE.TextureLoader().loadAsync(base + 'veg_atlas.png'),
    fetch(base + 'veg_atlas.json').then(r => r.json()),
  ]);
  img.colorSpace = THREE.SRGBColorSpace; img.anisotropy = 8; img.generateMipmaps = true;
  img.minFilter = THREE.LinearMipmapLinearFilter;
  const spans = { w: meta.map(m => m.spanW ?? m.span), h: meta.map(m => m.spanH ?? m.span * 1.02), g: meta.map(m => m.ground ?? 0.04) };
  vegSpans = meta.map((m, i) => ({ w: spans.w[i], h: spans.h[i] }));   // (for plants3d.js: the 3D plants drawn the size of their pictures)
  onProgress?.(0.4);
  const msaa = renderer.getContext().getParameter(renderer.getContext().SAMPLES) > 0;
  // meadow layers everywhere; garden layers add the thick flower beds and are hidden when no garden is in reach
  const opt = { msaa, garden: false };
  // about half as many plants as before, each one sharper (tightly framed sprites)
  // near the camera real 3D plants take over (src/world/plants3d.js): the near cards start at its rim
  const inner = Q.plants3d || 0;
  // one ring of cards out to about 36 m; beyond it the baked ground carries the meadow's and the
  // gardens' colour (world/groundBake.js), so there are no far layers of tiny, speckled cards
  // (grass amount thins the same cells for cards and 3D plants alike, so they still agree)
  vegDens = Math.min(1, amount);
  makeLayer(scene, csm, img, spans, { ...opt, R: 72, inner, scale: 1, dens: vegDens });
  gardenLayers.push(makeLayer(scene, csm, img, spans, { ...opt, garden: true, R: 72, inner, scale: 1, dens: vegDens }));
  onProgress?.(1);
}

export function updateVegetation(dt, t, playerPos, camera, wind) {
  vegU.uTime.value = t; vegU.uWind.value = wind;
  vegU.uPlayer.value.copy(playerPos); vegU.uCam.value.copy(camera.position);
  camera.layers.enable(1);
  // a garden layer is needed only while some garden overlaps the square of ground it covers around the camera
  const c = camera.position, off = Math.max(Math.abs(c.x), Math.abs(c.z)), out = off > EDGE + 120 || c.y - hAt(c.x, c.z) > 90; for (const m of layers) m.visible = !out;
  if (!out) for (const m of gardenLayers) {
    const reach = m.userData.R * 0.5 * 1.42;
    if (off > HALF - 50) { m.visible = false; for (let a = 0; a < 9 && !m.visible; a++) { const q = a ? reach * 0.55 : 0, x = c.x + Math.cos(a * 0.785) * q, z = c.z + Math.sin(a * 0.785) * q; m.visible = beyond(x, z) && outerVeg(x, z).garden > 0.02; } if (m.visible) continue; }
    m.visible = land.gardens.some(o => Math.hypot(o.x - c.x, o.z - c.z) < reach + o.r * 1.3);
  }
}
