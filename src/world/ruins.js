// What a bomb leaves behind, and how it mends: burnt ground without grass, black trees, houses with a hole in them or, after the great bomb,
// fallen in; jeeps and aeroplanes burnt out. All of it is one short list of places, which the shaders look at (each material that can burn is
// marked once: markBurning). The first day and the second it is as it was left; the morning after that half is put right, and the next all of it.
// Whoever died is replaced by the valley's own rule, on the second morning (people.js, keepers.js, animals.js).
import * as THREE from 'three';
import { fogGlow } from './sky.js';
import { world } from './data.js';
import { HALF, N as GN } from './layout.js';
import { on } from '../core/events.js';
import { part } from '../core/save.js';
import { days } from '../player/rest.js';
import { glassMats } from './glass.js';

const MOST = 20, vecs = () => Array.from({ length: MOST }, () => new THREE.Vector4());
/** A: x, y, z, how wide; B: how burnt, how far fallen in, how hot still, the hole in a wall (m) */
export const burnU = { uBurnA: { value: vecs() }, uBurnB: { value: vecs() }, uBurnN: { value: 0 }, uBurnH: { value: null } };
Object.assign(fogGlow, burnU);   // (every material is given these: sky.js)
const C = THREE.ShaderChunk, LIST = `uniform vec4 uBurnA[${MOST}]; uniform vec4 uBurnB[${MOST}]; uniform int uBurnN;`;
C.fog_pars_fragment += `\n#if defined(USE_BURN) && defined(USE_FOG)\n${LIST}\nfloat bHash(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float bNoise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(bHash(i), bHash(i + vec3(1,0,0)), f.x), mix(bHash(i + vec3(0,1,0)), bHash(i + vec3(1,1,0)), f.x), f.y), mix(mix(bHash(i + vec3(0,0,1)), bHash(i + vec3(1,0,1)), f.x), mix(bHash(i + vec3(0,1,1)), bHash(i + 1.0), f.x), f.y), f.z); }\n#endif`;
// USE_BURN: 1 a wall, 2 leaves, 3 grass and flowers, 4 the ground
C.fog_fragment = `#if defined(USE_BURN) && defined(USE_FOG)
if (uBurnN > 0) { float bk = 0.0, bh = 0.0, rim = 0.0, hole = 0.0; float n1 = -1.0;
  for (int i = 0; i < ${MOST}; i++) { if (i >= uBurnN) break; vec4 a = uBurnA[i], b = uBurnB[i]; vec3 d = vFogWorld - a.xyz; float r = length(d.xz) / a.w; if (r > 1.25) continue; if (n1 < 0.0) n1 = 0.6 * bNoise(vFogWorld * 0.45) + 0.4 * bNoise(vFogWorld * 2.1);
    float e = r + (n1 - 0.5) * 0.5, k = b.x * (1.0 - smoothstep(0.45, 1.0, e)); bk = max(bk, k); bh = max(bh, b.z * (1.0 - smoothstep(0.1, 0.75, e)));
    float cr = length(d.xz) / min(a.w * 0.42, 16.0); rim = max(rim, b.x * smoothstep(0.55, 0.8, cr) * (1.0 - smoothstep(0.95, 1.25, cr + (n1 - 0.5) * 0.4))); hole = max(hole, step(length(d) + (n1 - 0.5) * 2.6, b.w)); }
  if (n1 >= 0.0) {
  #if USE_BURN == 3
    if (bk > 0.3) discard;
  #elif USE_BURN == 2
    if (bk > 0.25 && bHash(floor(vFogWorld * 3.0)) < bk * 1.05) discard;
  #endif
    gl_FragColor.rgb = mix(gl_FragColor.rgb, dot(gl_FragColor.rgb, vec3(0.3, 0.6, 0.1)) * vec3(0.27, 0.235, 0.205) * (0.45 + 1.1 * n1), min(1.0, bk * 1.1));
  #if USE_BURN == 4
    gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(3.0, 2.3, 1.7), rim * 0.8);
  #elif USE_BURN == 1
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.006), hole);
  #endif
    if (bh > 0.01) { float g = bNoise(vFogWorld * 0.7) * bNoise(vFogWorld * 5.1 + 7.0); gl_FragColor.rgb += vec3(1.0, 0.24, 0.04) * bh * bh * smoothstep(0.46, 0.72, g) * 0.9; } } }
#endif
` + C.fog_fragment;
/** houses fall in: for the vertex shaders of the town's materials, and of their shadow */
const RUIN_PARS = `${LIST} uniform highp sampler2D uBurnH;
vec3 ruined(vec3 p){ for (int i = 0; i < ${MOST}; i++) { if (i >= uBurnN) break; vec4 a = uBurnA[i], b = uBurnB[i]; if (b.y <= 0.0) continue; float s = b.y * (1.0 - smoothstep(0.55, 0.95, distance(p.xz, a.xz) / a.w)); if (s <= 0.0) continue;
  float g = texelFetch(uBurnH, clamp(ivec2(p.xz + ${HALF.toFixed(1)}), ivec2(0), ivec2(${GN - 1})), 0).r, h = p.y - g; if (h <= 0.15) continue; vec2 c = floor(p.xz * 0.45); float n = fract(sin(dot(c, vec2(41.3, 17.7))) * 4375.5), m = fract(n * 57.3); p.y = g + h * mix(1.0, 0.16 + 0.5 * n * n, s); p.xz += (vec2(n, m) - 0.5) * s * min(h, 6.0) * 0.3; } return p; }\n`;
const RUIN_AT = '#include <begin_vertex>\n#ifndef USE_INSTANCING\nif (uBurnN > 0) { vec3 bw = (modelMatrix * vec4(transformed, 1.0)).xyz; transformed += (ruined(bw) - bw) * mat3(modelMatrix); }\n#endif';

/** which materials burn, and how: once, when all of it stands and before anything is drawn */
let shade = null; const walls = new Set();
// (their own key is kept and added to: two materials patched here alike may have been patched differently before)
function falls(m) { const was = m.onBeforeCompile, key = m.customProgramCacheKey() + '|ruin'; m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.vertexShader = RUIN_PARS + s.vertexShader.replace('#include <begin_vertex>', RUIN_AT); }; m.customProgramCacheKey = () => key; }
export function markBurning(scene) {
  burnU.uBurnH.value = world.heightTex; const seen = new Set(), fallen = new Set();
  const mark = (m, k, fall) => { if (seen.has(m) || m.isMeshBasicMaterial) return; seen.add(m); if (m.isShaderMaterial && !(m.fog && m.fragmentShader.includes('<fog_fragment>') && m.vertexShader.includes('<fog_vertex>'))) return; m.defines = { ...m.defines, USE_BURN: k }; if (fall && !m.isShaderMaterial) falls(m); m.needsUpdate = true; };
  const moves = o => { for (let p = o; p; p = p.parent) if (p.isBone || p.isSkinnedMesh || /^(jeeps|planes|character)$/.test(p.name) || p.userData.moves) return true; return false; };
  // (whatever moves is left alone, and every material it wears: an aeroplane over a fallen house was pressed down with it)
  scene.traverse(o => { if (o.isMesh && moves(o)) for (const m of [].concat(o.material)) seen.add(m); });
  scene.traverse(o => {
    if (!o.isMesh || o.isSkinnedMesh) return; const n = o.name || o.parent?.name || '', L = [].concat(o.material);
    if (/^terrain/.test(n)) L.forEach(m => mark(m, 4)); else if (/^(cards|plants3d|beds)/.test(n)) L.forEach(m => mark(m, 3)); else if (/^trees/.test(n)) L.forEach(m => mark(m, m.alphaTest ? 2 : 1)); else if (/^rocks/.test(n)) L.forEach(m => mark(m, 1));
    else if ((n === 'houses' || !o.name) && !o.isInstancedMesh && L.every(m => m.isMeshStandardMaterial && !seen.has(m) || fallen.has(m)) && !moves(o)) { L.forEach(m => mark(m, 1, true)); L.forEach(m => fallen.add(m)); walls.add(o); }
  });
  for (const m of glassMats()) mark(m, 1, true); shadows();
}
// (their shadow falls with them: only once something has fallen)
function shadows() { if (shade || !walls.size || !ruins.list.length) return; shade = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); falls(shade); for (const o of walls) if (o.castShadow && !o.customDepthMaterial && !o.material.alphaTest) o.customDepthMaterial = shade; walls.clear(); }

/* ---------- the list ---------- */
export const ruins = { list: [], burnt: [] };
const BLACK = [1, 0.95, 0.45], FALLEN = [1, 1, 0.5], mended = r => days.n - r.day >= 3;
function tell() { const A = burnU.uBurnA.value, B = burnU.uBurnB.value; ruins.list.forEach((r, i) => { const a = Math.max(0, Math.min(2, days.n - r.day)); A[i].set(r.x, r.y, r.z, r.great ? 112 : 10.5); B[i].set(BLACK[a], (r.great ? 1 : 0.42) * FALLEN[a], r.heat || 0, r.great || a > 1 ? 0 : 3.1); }); burnU.uBurnN.value = ruins.list.length; shadows(); }
export function addRuin(x, y, z, great = false, day = days.n, heat = 1) {
  const L = ruins.list; if (!great) { const i = L.findIndex(r => !r.great && Math.hypot(r.x - x, r.z - z) < 3.5); if (i >= 0) L.splice(i, 1); }
  if (L.length >= MOST) { const i = L.findIndex(r => !r.great); L.splice(i < 0 ? 0 : i, 1); } L.push({ x, y, z, great, day, heat }); tell();
}
/** near a place blown up, and not yet mended */
export const ruinedAt = (x, z) => ruins.list.find(r => days.n - r.day < 2 && Math.hypot(r.x - x, r.z - z) < (r.great ? 75 : 6)) || null;
export function cool(dt) { let hot = false; for (const r of ruins.list) if (r.heat > 0) { r.heat = Math.max(0, r.heat - dt / (r.great ? 260 : 130)); hot = true; } if (hot) tell(); }

/* ---------- burnt out: a jeep, an aeroplane ---------- */
const COAL = new THREE.MeshStandardMaterial({ color: '#16130f', roughness: 0.96, metalness: 0.12, side: THREE.DoubleSide });
/** back(o): what is done with it when it is as new again */
export const mending = { back: null, find: null, wreck: null };
export function burnOut(o, day = days.n) { if (!o || o.charred) return;  o.charred = { day }; o.root.traverse(m => { if (m.isMesh && !m.userData.unburnt) { m.userData.unburnt = m.material; m.material = COAL; if (m.userData.unburnt.transparent) m.visible = false; } }); ruins.burnt.push(o); }
export function asNew(o) { if (!o.charred) return; o.charred = null; o.lain = 0; o.root.asleep = false; o.root.traverse(m => { if (m.userData.unburnt) { if (m.userData.unburnt.transparent) m.visible = true; m.material = m.userData.unburnt; m.userData.unburnt = null; } }); const i = ruins.burnt.indexOf(o); if (i >= 0) ruins.burnt.splice(i, 1); }
on('dawn', () => { ruins.list = ruins.list.filter(r => !mended(r)); for (const r of ruins.list) r.heat = 0; tell(); for (const o of [...ruins.burnt]) if (days.n - o.charred.day >= 2) { asNew(o); mending.back?.(o); } });
/** all of it, to be kept and for one who comes to a friend's valley: l: [x, y, z, great, days since]; b: [an aeroplane?, which, days since] */
export const ruinsNow = () => ({ l: ruins.list.map(r => [+r.x.toFixed(1), +r.y.toFixed(1), +r.z.toFixed(1), r.great ? 1 : 0, days.n - r.day]), b: ruins.burnt.map(o => [o.plane ? 1 : 0, o.plane ? o.i : o.id, days.n - o.charred.day]) });
export function ruinsAre(v) {
  const good = (l, n) => (Array.isArray(l) ? l.slice(0, 60) : []).filter(q => Array.isArray(q) && q.length === n && q.every(Number.isFinite) && q[n - 1] >= 0 && q[n - 1] < 3);
  ruins.list.length = 0; for (const q of good(v?.l, 5).slice(0, MOST)) addRuin(q[0], q[1], q[2], !!q[3], days.n - q[4], 0); tell();
  for (const q of good(v?.b, 3)) { const o = mending.find?.(!!q[0], q[1]); if (o && !o.charred) { mending.wreck?.(o); burnOut(o, days.n - q[2]); } }
}
part('ruins', { get: ruinsNow, set: ruinsAre });
