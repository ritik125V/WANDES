// What a bullet leaves. On whoever was hit: a small torn hole, wet round it, and the stain creeping out through the cloth and
// down it in runs; laid on the very triangles of their clothes, so it bends as they do. Behind them: drops flying and the spots
// they make. Under one who has died: a pool that spreads, thick and shining at its edge. All till the next morning.
// Nothing of it is a picture: each kind is a field (how thick; when the blood gets there; grain; where the hole is), and the edge
// is drawn from the field for every pixel, so it is as sharp near by as far off.
import * as THREE from 'three';
import { hAt } from './data.js';
import { townFloor } from './town.js';
import { rng, clamp } from '../core/math.js';

const MAX = 110, WOUNDS = 26, ground = [], growing = [], flying = []; let scene = null, F = null, spots = null, pools = [], skins = [], flat = null, gi = 0, si = 0, pi = 0, drops = null;
const _n = new THREE.Vector3(), _u = new THREE.Vector3(), _r = new THREE.Vector3(), _p = new THREE.Vector3(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), ray = new THREE.Raycaster();
const st = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ---- the fields: r how thick, g when the blood gets there (1: never), b grain, a the hole ---- */
function noiseOf(seed) { const R = rng(seed), P = Array.from({ length: 1024 }, () => R()), h = (x, y) => P[((x * 374 + y * 668 + (x * y & 7) * 91) % 1024 + 1024) % 1024], n = (x, y) => { const X = Math.floor(x), Y = Math.floor(y); let f = x - X, g = y - Y; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return (h(X, Y) * (1 - f) + h(X + 1, Y) * f) * (1 - g) + (h(X, Y + 1) * (1 - f) + h(X + 1, Y + 1) * f) * g; }; return { n, f: (x, y) => n(x, y) * 0.55 + n(x * 2.1 + 9, y * 2.1 + 4) * 0.28 + n(x * 4.3 + 2, y * 4.3 + 7) * 0.17, R }; }
const todo = [];
/** a few milliseconds of it (main.js, once the game has loaded); true: all is done */
export function bloodStep(ms = 5) { const t = performance.now(); while (todo.length && performance.now() - t < ms) if (todo[0](4)) todo.shift(); return !todo.length; }
function field(N, at) {
  const D = new Uint8Array(N * N * 4), t = new THREE.DataTexture(D, N, N), o = [0, 0, 0, 0]; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
  // (worked out while the title is shown, a few rows at a time, or at once when somebody is hit before that: it was two thirds of a second of the loading)
  let j = 0; const rows = n => { for (const e = Math.min(N, j + n); j < e; j++) for (let i = 0; i < N; i++) { at((i + 0.5) / N * 2 - 1, (j + 0.5) / N * 2 - 1, o); const k = (j * N + i) * 4; for (let q = 0; q < 4; q++) D[k + q] = clamp(o[q], 0, 1) * 255; } if (j < N) return false; t.needsUpdate = true; return true; }; todo.push(rows); return t;
}
function wound(seed, big) {
  const { f, n, R } = noiseOf(seed), runs = Array.from({ length: big ? 4 : 3 }, () => ({ x: (R() - 0.5) * 0.3, w: 0.016 + R() * 0.018, l: 0.45 + R() * 0.45, k: R() * 9 })), hole = big ? 0.085 : 0.045;
  return field(320, (x, y, o) => {
    const r = Math.hypot(x, y) + 1e-6, a = Math.atan2(y, x), g = f(x * 34 + 50, y * 34 + 50), lobe = f(x * 3.4 + 20, y * 3.4 + 20) - 0.5, fine = f(x * 11 + 70, y * 11 + 70) - 0.5;
    let d = r / 0.62 * (1 + lobe * 1.1) + fine * 0.16 - (y < 0 ? 0.12 * st(0, 0.4, -y) : 0), t = 0.9 * Math.exp(-(((r - hole * 1.5) / 0.085) ** 2)) + 0.35 * Math.exp(-r * 7) * (0.6 + g);
    for (const q of runs) if (y < 0.02) { const px = q.x * st(0, 0.12, -y) + (n(q.k, y * 5 + 40) - 0.5) * 0.05, w = q.w * (1 + 0.5 * st(q.l - 0.1, q.l, -y)), e = Math.abs(x - px) / w; if (-y < q.l) { const gd = 0.25 + 0.72 * (-y / q.l) + Math.max(0, e - 0.75) * 2.4; if (gd < d) d = gd; if (e < 1.2) t = Math.max(t, (1 - e * e * 0.7) * 0.8); } }
    const jag = hole * (1 + (n(a * 2.2 + 30, 3) - 0.5) * 0.8); o[0] = t; o[1] = Math.max(d, st(0.86, 1, Math.max(Math.abs(x), Math.abs(y)))); o[2] = g; o[3] = 1 - st(jag * 0.72, jag * 1.05, r);
  });
}
function poolField(seed) { const { f, n } = noiseOf(seed); return field(384, (x, y, o) => { const r = Math.hypot(x, y), d = r / 0.86 * (1 + (f(x * 1.7 + 9, y * 1.7 + 9) - 0.5) * 1.25) + (f(x * 7 + 3, y * 7 + 3) - 0.5) * 0.09; o[0] = 1; o[1] = Math.max(d, st(0.93, 1, r)); o[2] = n(x * 26 + 40, y * 26 + 40); o[3] = 0; }); }
// thrown one way (toward +y): long drops near the middle of it, round ones where they fell steeply, and what fell from each
function spray(seed, few) {
  const { R, n } = noiseOf(seed), L = []; if (few) { L.push([0, 0, 0.42, 1, 0]); for (let i = 0; i < 6; i++) { const a = R() * 6.28, d = 0.5 + R() * 0.38; L.push([Math.cos(a) * d, Math.sin(a) * d, 0.03 + R() * 0.05, 1, 0]); } }
  else for (let i = 0; i < 120; i++) { const k = Math.sqrt(R()), a = (R() - 0.5) * (0.5 + R() * 0.7), s = (0.006 + R() ** 4 * 0.05) * (1.15 - k * 0.5); L.push([Math.sin(a) * k * 1.6, -0.85 + Math.cos(a) * k * 1.75, s, 1.2 + k * 2.4, a]); }
  return field(few ? 128 : 512, (x, y, o) => { let d = 9; for (const [cx, cy, s, l, a] of L) { const dx = x - cx, dy = y - cy; if (Math.abs(dx) > s * 5 || Math.abs(dy) > s * 5) continue; const c = Math.cos(a), q = Math.sin(a), v = (dy * c + dx * q) / (s * l), u = (dx * c - dy * q) / (s * (1 - 0.35 * clamp(v, -1, 1))); d = Math.min(d, Math.hypot(u, v) * (0.92 + 0.16 * n(x * 60 + 80, y * 60 + 80))); } o[0] = clamp(1.4 - d, 0, 1); o[1] = d > 1.6 ? 1 : d * 0.5; o[2] = n(x * 40 + 60, y * 40 + 60); o[3] = 0; });
}

/* ---- what it is made of ---- */
function stuff(csm, map, cloth, grow) {
  const m = new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: cloth ? 1.2 : 0, roughness: 1, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5, envMapIntensity: 1.1 }); csm?.setupMaterial(m);
  m.userData.uG = { value: grow }; const was = m.onBeforeCompile; m.customProgramCacheKey = () => 'blood' + (cloth ? 1 : 0);
  m.onBeforeCompile = (s, r) => {
    was?.call(m, s, r); s.uniforms.uG = m.userData.uG; if (cloth) s.vertexShader = 'attribute float aFade; varying float vFade;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFade=aFade;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uG;float bR;' + (cloth ? 'varying float vFade;' : '')).replace('#include <map_fragment>', `
      { vec4 b=texture2D(map,vMapUv); ${cloth ? 'b.g+=vFade*1.1; b.a*=1.-vFade;' : ''} float e=fwidth(b.g)*1.1+.006, a=1.-smoothstep(uG-e,uG+e,b.g), rim=smoothstep(uG-${cloth ? '.2' : '.07'},uG,b.g);
        ${cloth ? `vec3 c=mix(vec3(.17,.0075,.006),vec3(.072,.0016,.0016),b.r); c=mix(c,vec3(.085,.004,.0035),rim*.6*(1.-b.r)); c*=.72+.56*b.b; float torn=smoothstep(.02,.5,b.a)*(1.-smoothstep(.5,.95,b.a)); c=mix(c,vec3(.24,.02,.014),torn*.75); c=mix(c,vec3(.004,.0008,.0008),smoothstep(.55,.95,b.a));
        a*=mix(.74+.2*b.b,1.,max(b.r,b.a)); bR=mix(.62,.16,b.r*(1.-b.a));`
    : `vec3 c=mix(vec3(.066,.0015,.0013),vec3(.15,.0075,.005),rim*rim); c*=.93+.14*b.b; a*=mix(1.,.86,rim); bR=mix(.07,.2,rim);`}
        diffuseColor=vec4(c,a); if(a<.02) discard; }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=bR;').replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n#if defined(USE_ENVMAP)&&defined(RE_IndirectSpecular)\n radiance=vec3(dot(radiance,vec3(.3,.6,.1)))*${cloth ? '.35' : '.13'};\n#endif`);   // (the sky in it, but faintly: a whole pool of blue is not blood)
  }; return m;
}
export function buildBlood(sc, csm) {
  scene = sc; F = { small: [wound(11), wound(12)], big: wound(13, true), pool: [poolField(21), poolField(22)], spray: [spray(31), spray(32)], spot: spray(33, true) };
  spots = [stuff(csm, F.spray[0], false, 0.5), stuff(csm, F.spray[1], false, 0.5), stuff(csm, F.spot, false, 0.5)]; for (let i = 0; i < 8; i++) pools.push(stuff(csm, F.pool[i % 2], false, 0.1)); for (let i = 0; i < WOUNDS; i++) skins.push({ m: stuff(csm, F.small[0], true, 0.1), e: null });
  flat = new THREE.PlaneGeometry(1, 1, 7, 7); { const I = flat.index.array; for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; }   // (seen from above once laid down)
  drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: '#4c0304', roughness: 0.15 }), 48); drops.frustumCulled = false; drops.count = 0; drops.name = 'blood'; csm?.setupMaterial(drops.material); sc.add(drops);
}
let under = null;   // (the floor of the room somebody was hit in, where there is one)
const floor = (x, z, y) => under ?? Math.max(hAt(x, z), townFloor(x, z, y + 0.5) ?? -1e9);
/** a mark on the ground at x, z (y: about how high), size across, turned to yaw; laid over the shape of the ground */
function lay(m, x, z, y, size, yaw = Math.random() * 6.283) {
  let o = ground[gi % MAX]; if (!o) { o = ground[gi % MAX] = new THREE.Mesh(flat.clone(), m); o.name = 'blood'; o.receiveShadow = true; o.renderOrder = 2; scene.add(o); } gi++; const i = growing.findIndex(q => q.o === o); if (i >= 0) growing.splice(i, 1);
  o.material = m; o.visible = true; o.position.set(x, floor(x, z, y), z); const P = o.geometry.attributes.position, A = flat.attributes.position, c = Math.cos(yaw), s = Math.sin(yaw), y0 = o.position.y;
  for (let i = 0; i < P.count; i++) { const u = A.getX(i) * size, v = A.getY(i) * size, px = u * c + v * s, pz = -u * s + v * c, h = floor(x + px, z + pz, y); P.setXYZ(i, px, (Math.abs(h - y0) < 0.6 ? h - y0 : 0) + 0.014, pz); } P.needsUpdate = true; o.geometry.computeVertexNormals(); o.geometry.computeBoundingSphere(); return o;
}

/* ---- on them: the triangles round a place, taken from the clothes there, with the same bones ---- */
// (their clothes are swelled in the shader by who wears what, clothes.js: the same here, and a hair more, to lie on top)
function swell(q, ids, o) {
  const A = q.geometry.attributes.aRest, L = q.geometry.attributes.aLimb, u = q.material.userData?.dressU, P = o.attributes.position, N = o.attributes.normal; if (!A || !L || !u || !N) return; const M = u.uM.value, M2 = u.uM2.value, E = u.uE.value, E2 = u.uE2.value;
  ids.forEach((v, i) => {
    const y = A.getY(v), ax = Math.abs(A.getX(v) - M2.x), x = L.getX(v), a = L.getY(v), z = L.getZ(v), w = L.getW(v), sh = E2.x > 0.5 && ((x >= 0.5 && y >= M.x - 0.17 - 0.2 * Math.max(0, 1 - ax / M2.z)) || (a >= 0.5 && ax <= M2.z + 0.15)) ? 0.015 : 0;
    const b = (E.x > 1.5 ? 0.013 : E.x > 0.5 ? 0.006 * x : 0.002) * (x + a) * (y <= M.x + 0.02 ? 1 : 0) + sh + z * (E.w > 0.5 ? 0.012 * st(M.z - 0.06, M.z + 0.05, y) : 0.006) + w * 0.004 + (y <= E2.w ? z * 0.008 : 0) + 0.001, l = Math.hypot(N.getX(i), N.getY(i), N.getZ(i)) || 1, k = b * u.uUnit.value / l; P.setXYZ(i, P.getX(i) + N.getX(i) * k, P.getY(i) + N.getY(i) * k, P.getZ(i) + N.getZ(i) * k);
  });
}
function mark(m, body, at, n, size, map, to, secs) {
  _n.copy(n).normalize(); _u.set(0, 1, 0).addScaledVector(_n, -_n.y); if (_u.lengthSq() < 0.02) _u.set(1, 0, 0).addScaledVector(_n, -_n.x); _u.normalize(); _r.crossVectors(_u, _n);
  const slot = skins[si++ % WOUNDS]; for (const e of slot.e || []) { e.removeFromParent(); e.geometry.dispose(); } slot.e = [];
  for (const q of body) {
    const g = q.geometry, P = g.attributes.position, N = P.count, U = new Float32Array(N * 3), I = g.index, near = new Uint8Array(N); let any = false;
    for (let i = 0; i < N; i++) { q.getVertexPosition(i, _v).applyMatrix4(q.matrixWorld).sub(at); const u = _v.dot(_r) / size, v = _v.dot(_u) / size, w = _v.dot(_n) / size; U[i * 3] = u; U[i * 3 + 1] = v; U[i * 3 + 2] = w; if (Math.abs(u) < 1.5 && Math.abs(v) < 1.5 && Math.abs(w) < 0.9) { near[i] = 1; any = true; } }
    if (!any) continue; const tri = [], put = new Map(), ids = [], cnt = I ? I.count : N, a0 = g.drawRange.start || 0, a1 = Math.min(cnt, a0 + (isFinite(g.drawRange.count) ? g.drawRange.count : cnt));
    for (let i = a0; i + 2 < a1; i += 3) { const t = I ? [I.getX(i), I.getX(i + 1), I.getX(i + 2)] : [i, i + 1, i + 2]; if (!near[t[0]] || !near[t[1]] || !near[t[2]]) continue; const [a, b, c] = t.map(k => k * 3); if (Math.min(U[a], U[b], U[c]) > 1 || Math.max(U[a], U[b], U[c]) < -1 || Math.min(U[a + 1], U[b + 1], U[c + 1]) > 1 || Math.max(U[a + 1], U[b + 1], U[c + 1]) < -1) continue; for (const k of t) { if (!put.has(k)) { put.set(k, ids.length); ids.push(k); } tri.push(put.get(k)); } }
    if (!tri.length) continue; const o = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'skinIndex', 'skinWeight']) { const s = g.attributes[k]; if (!s) continue; const z = s.itemSize, d = new (k === 'skinIndex' ? Uint16Array : Float32Array)(ids.length * z); ids.forEach((v, i) => { for (let c = 0; c < z; c++) d[i * z + c] = s.getComponent(v, c); }); o.setAttribute(k, new THREE.BufferAttribute(d, z)); } swell(q, ids, o);
    // (where the cloth turns away from the shot, or lies deeper, the stain thins out instead of stopping at a triangle's edge)
    const T = new Float32Array(ids.length * 3); for (let i = 0; i < tri.length; i += 3) { const [a, b, c] = [ids[tri[i]] * 3, ids[tri[i + 1]] * 3, ids[tri[i + 2]] * 3], e = [0, 1, 2].map(k => U[b + k] - U[a + k]), f = [0, 1, 2].map(k => U[c + k] - U[a + k]), g = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) T[tri[i + j] * 3 + k] += g[k]; }
    o.setAttribute('aFade', new THREE.BufferAttribute(Float32Array.from(ids, (v, i) => { const l = Math.hypot(T[i * 3], T[i * 3 + 1], T[i * 3 + 2]) || 1; return Math.max(1 - st(-0.05, 0.4, T[i * 3 + 2] / l), st(0.45, 0.85, Math.abs(U[v * 3 + 2]))); }), 1));
    const uv = new Float32Array(ids.length * 2); ids.forEach((v, i) => { uv[i * 2] = U[v * 3] * 0.5 + 0.5; uv[i * 2 + 1] = U[v * 3 + 1] * 0.5 + 0.5; }); o.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); o.setIndex(tri);
    const e = new THREE.SkinnedMesh(o, slot.m); e.name = 'blood'; e.userData.noShadow = true; e.frustumCulled = false; e.renderOrder = 3; e.receiveShadow = true; e.position.copy(q.position); e.quaternion.copy(q.quaternion); e.scale.copy(q.scale); e.bindMode = q.bindMode; e.bind(q.skeleton, q.bindMatrix); q.parent.add(e); slot.e.push(e); (m.marks ||= []).push(e);
  }
  slot.m.map = slot.m.bumpMap = map; const G = slot.m.userData.uG; G.value = 0.12; const i = growing.findIndex(q => q.G === G); if (i >= 0) growing.splice(i, 1); growing.push({ G, from: 0.12, to, t: 0, T: secs });
}
/** hit by a bullet that came from o along d (a unit vector); first: of several balls, the one that throws the drops. Where it went in */
export function bleed(m, o, d, first = true) { if (todo.length) bloodStep(1e9);
  if (!scene || !m.body) return; under = m.room?.y ?? null; const root = m.body.root; root.updateMatrixWorld(true); ray.set(o, d); ray.far = 900; const body = [], hits = []; root.traverse(q => { if (q.isSkinnedMesh && q.visible && q.name !== 'blood') body.push(q); });
  const kept = body.map(q => [q, q.boundingSphere]); for (const q of body) { q.boundingSphere = null; q.computeBoundingSphere(); q.raycast(ray, hits); } hits.sort((a, b) => a.distance - b.distance); const h = hits[0], big = m.pos && root.scale.x > 0 && m.beast ? 1.4 : 1;
  if (h) {
    mark(m, body, h.point, _s.copy(d).negate().clone(), 0.12 * big, F.small[Math.random() * 2 | 0], 0.62 + Math.random() * 0.3, 7);
    // where it came out: wider
    if (first) { ray.set(_p.copy(h.point).addScaledVector(d, 1.2 * big), _v.copy(d).negate().clone()); ray.far = 1.2 * big; const out = []; for (const q of body) q.raycast(ray, out); out.sort((a, b) => a.distance - b.distance); if (out[0] && out[0].point.distanceTo(h.point) > 0.05) mark(m, body, out[0].point, d.clone(), 0.17 * big, F.big, 0.7 + Math.random() * 0.25, 6); }
  }
  if (first) { const at = h?.point || _p.set(m.pos.x, m.pos.y + 1.2, m.pos.z).clone(), yaw = Math.atan2(d.x, d.z); fling(at, d, 16, m); const s = 1.1 + Math.random() * 0.5; lay(spots[Math.random() * 2 | 0], m.pos.x + d.x * (0.35 + s / 2), m.pos.z + d.z * (0.35 + s / 2), m.pos.y, s, yaw); }
  for (const [q, b] of kept) q.boundingSphere = b;   // (what it is culled by: wide enough for any pose, folk.js)
  under = null; return h?.point;
}
// drops, seen for the moment they fly: most the way the ball went, a few back
function fling(at, d, n, m) { for (let i = 0; i < n && flying.length < 48; i++) { const back = i % 4 === 0 ? -0.35 : 1, s = (1.2 + Math.random() * 3.2) * back; flying.push({ p: at.clone(), v: new THREE.Vector3(d.x * s + (Math.random() - 0.5) * 1.5, d.y * s + 0.3 + Math.random() * 1.7, d.z * s + (Math.random() - 0.5) * 1.5), r: 0.0025 + Math.random() ** 3 * 0.007, y: m.pos.y, room: m.room?.y ?? null }); } }

/** under one who lies dead: where the middle of the body has come to rest */
export function pool(m, size = 1.5 + Math.random() * 0.5) { if (todo.length) bloodStep(1e9);
  if (!scene) return; under = m.room?.y ?? null; let hip = null; m.body?.root.traverse(o => { if (!hip && o.isBone && /pelvis|hips?$|spine|chest/i.test(o.name)) hip = o; }); const p = hip ? hip.getWorldPosition(_p) : m.pos, x = p.x, z = p.z, mt = pools[pi++ % pools.length];
  for (const o of ground) if (o.material === mt) o.visible = false; lay(mt, x, z, m.pos.y, size); const G = mt.userData.uG; G.value = 0.08; growing.push({ G, from: 0.08, to: 0.86, t: 0, T: 22 }); m.pool = { x, z }; under = null;
}
export function bloodTick(dt) {
  for (let i = growing.length - 1; i >= 0; i--) { const g = growing[i]; g.t += dt; g.G.value = g.from + (g.to - g.from) * Math.sqrt(Math.min(1, g.t / g.T)); if (g.t > g.T) growing.splice(i, 1); }
  if (!drops) return; let k = 0;
  for (let i = flying.length - 1; i >= 0; i--) { const q = flying[i]; q.v.y -= 9.8 * dt; q.p.addScaledVector(q.v, dt); const g = q.room ?? hAt(q.p.x, q.p.z); if (q.p.y < g + 0.01) { flying.splice(i, 1); if (q.r > 0.0035) { under = q.room; lay(spots[2], q.p.x, q.p.z, q.y, 0.03 + q.r * 9); under = null; } } }
  for (const q of flying) { const v = q.v.length(); _q.setFromUnitVectors(_u.set(0, 0, 1), _v.copy(q.v).divideScalar(v || 1)); _m.compose(q.p, _q, _s.set(q.r, q.r, q.r * (1 + v * 0.45))); drops.setMatrixAt(k++, _m); } drops.count = k; if (k) drops.instanceMatrix.needsUpdate = true;
}
/** nothing left on someone (their body goes back to be worn by another) */
export function wash(m) { for (const e of m.marks || []) { e.removeFromParent(); e.geometry.dispose(); } m.marks = null; }
/** the morning after */
export function washGround() { for (const o of ground) o.visible = false; growing.length = flying.length = 0; }
export const bloodSeen = () => ground.filter(o => o.visible).length;
