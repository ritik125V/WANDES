// Chunked level-of-detail terrain. Its colour comes from a map baked once at load
// (world/groundBake.js); near the camera one or two detail textures add close-up texture.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { world } from './data.js';
import { HALF, N, W } from './layout.js';
import { patchMaterial, matte, GLSL_NOISE } from './textures.js';
import { GLSL_GROUND_MACRO, macroUniforms, bakeGround } from './groundBake.js';
import { VIEW } from '../core/viewdist.js';
import { bands } from '../core/weld.js';
import { buildOuterTerrain, updateOuterTerrain, outerMaskTexture, outerLandTexture } from './outerTerrain.js';
import { OHALF, BN, ON } from './outerLand.js';

const C = 128, NC = 2048 / C, STEPS = [1, 2, 4, 8, 16], LOD_DIST = [85, 230, 520, 1000];   // (the light on it comes from the full-detail normal map at any step)
// ground quality: how far the detail textures reach (metres), by setting 0 (Low) .. 3 (Ultra)
const DETAIL_FAR = [0, 45, 60, 80];

export const terrain = { chunks: [], material: null, group: new THREE.Group() };
// uCheap = 1 while the lake mirror renders: the reflection only needs the baked colour
export const terrainU = { uCheap: { value: 0 }, uWet: { value: 0 }, uLamps: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) } };   // uLamps: street lamps lighting the ground (nightlights.js): xyz, strength   // uWet: 0 dry .. 1 soaked (weather.js)

const GROUND = /* glsl */`
uniform sampler2D tNorm; uniform sampler2D tBake; uniform sampler2D tBake2; uniform sampler2D tFlower;
uniform float uHalf; uniform float uN; uniform float uCheap; uniform float uDetailFar; uniform float uWet;
varying vec3 vTW;
#ifdef FAR_TERRAIN
${GLSL_NOISE}
#ifdef OUTER_TERRAIN
uniform sampler2D tOuter; uniform sampler2D tOuterL;
#endif
${GLSL_GROUND_MACRO}
#else
uniform sampler2DArray tAlb; uniform sampler2DArray tNrh; uniform float uTile[6];
#ifdef GROUND_POM
uniform sampler2DArray tHgt;
// parallax occlusion (realism step 3): the ground's own relief up close. March the view ray down through the
// height field of layer L (about 5 cm deep) and read the textures where it hits, so pebbles and roots stand up from
// the ground instead of being painted on it. Fades out by 14 m; level ground only (the top projection)
vec2 pom(int L, vec2 uv, vec3 P, float t) {
  vec3 V = cameraPosition - P; float d = length(V); V /= d;
  float k = (1.0 - smoothstep(7.0, 14.0, d)) * smoothstep(0.08, 0.3, V.y);
  if (k <= 0.0) return uv;
  vec2 dx = dFdx(uv), dy = dFdy(uv);
  const int N = GROUND_POM;
  vec2 step_ = -V.xz / V.y * (0.05 / t) * k / float(N);
  float layer = 1.0 / float(N), cur = 1.0, h = textureGrad(tHgt, vec3(uv, float(L)), dx, dy).r, prevH = h; vec2 prevUv = uv;
  for (int i = 0; i < N; i++) {
    if (h >= cur) break;
    prevUv = uv; prevH = h; uv += step_; cur -= layer; h = textureGrad(tHgt, vec3(uv, float(L)), dx, dy).r;
  }
  float a = h - cur, b = prevH - (cur + layer), w = a / (a - b + 1e-5);
  return mix(uv, prevUv, clamp(w, 0.0, 1.0));
}
#endif
#endif
// (noise without a picture: this material has as many of those as a small card can hold)
float spk(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1.0,0.0),vec2(127.1,311.7)),dot(i+vec2(0.0,1.0),vec2(127.1,311.7)),dot(i+1.0,vec2(127.1,311.7))))*43758.5453); return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y); }
vec3 topToWorld(vec3 tn, vec3 N){ vec3 w=vec3(tn.xy+N.xz,abs(tn.z)*N.y); return normalize(w.xzy); }
#if GROUND_DETAIL > 0
// one detail layer: colour as a ratio to the layer's average (so it only adds texture, the
// baked map keeps the colour), and a world-space normal. Rock on steep slopes is projected
// from the side instead of from above, so cliffs don't smear.
struct Det { vec3 ratio; vec3 n; };
Det detail(int L, vec3 P, vec3 Nw, float nStr){
  Det d; float t=uTile[L]; vec4 a, nr;
  vec3 avg=max(textureLod(tAlb,vec3(0.5,0.5,float(L)),20.0).rgb,vec3(0.03));
  #if GROUND_DETAIL > 2
  if(L==2 && Nw.y<0.8){   // Ultra: full three-way projection on cliffs
    vec3 bw=pow(abs(Nw),vec3(4.0)); bw/=bw.x+bw.y+bw.z;
    vec2 ux=P.zy/t, uy=P.xz/t, uz=P.xy/t;
    vec4 ax=texture(tAlb,vec3(ux,2.0)), ay=texture(tAlb,vec3(uy,2.0)), az=texture(tAlb,vec3(uz,2.0));
    vec4 nx=texture(tNrh,vec3(ux,2.0)), ny=texture(tNrh,vec3(uy,2.0)), nz=texture(tNrh,vec3(uz,2.0));
    vec3 tx=vec3((nx.xy*2.0-1.0)*nStr,1.0), ty=vec3((ny.xy*2.0-1.0)*nStr,1.0), tz=vec3((nz.xy*2.0-1.0)*nStr,1.0);
    tx=vec3(tx.xy+Nw.zy,abs(tx.z)*Nw.x); ty=vec3(ty.xy+Nw.xz,abs(ty.z)*Nw.y); tz=vec3(tz.xy+Nw.xy,abs(tz.z)*Nw.z);
    d.ratio=(ax.rgb*bw.x+ay.rgb*bw.y+az.rgb*bw.z)/avg; d.n=normalize(tx.zyx*bw.x+ty.xzy*bw.y+tz.xyz*bw.z); return d;
  }
  #endif
  if(L==2 && Nw.y<0.7){   // side projection along the dominant horizontal axis: one sample
    bool ax=abs(Nw.x)>abs(Nw.z);
    vec2 uv=(ax?P.zy:P.xy)/t;
    a=texture(tAlb,vec3(uv,2.0)); nr=texture(tNrh,vec3(uv,2.0));
    vec3 tn=vec3((nr.xy*2.0-1.0)*nStr,1.0);
    d.n=ax?normalize(vec3(abs(tn.z)*Nw.x, tn.y+Nw.y, tn.x+Nw.z)):normalize(vec3(tn.x+Nw.x, tn.y+Nw.y, abs(tn.z)*Nw.z));
  } else {
    vec2 uv=P.xz/t;
    #ifdef GROUND_POM
    uv=pom(L,uv,P,t);
    #endif
    a=texture(tAlb,vec3(uv,float(L))); nr=texture(tNrh,vec3(uv,float(L)));
    vec2 nn=(nr.xy*2.0-1.0)*nStr; d.n=topToWorld(vec3(nn,sqrt(max(1.0-dot(nn,nn),0.0))),Nw);
  }
  d.ratio=a.rgb/avg; return d;
}
#endif
`;

const GROUND_MAIN = /* glsl */`
  vec3 P=vTW;
  float camD=length(cameraPosition-P); vec3 pdx=dFdx(P), pdy=dFdy(P);
  // (a bed of flowers from afar: specks and drifts of them, paler with distance, never a coat of paint)
  float bloom=0.0; if(camD>20.0){ float speck=(camD<260.0?spk(P.xz*0.55):0.5)*0.35+spk(P.xz*0.16)*0.35+spk(P.xz*0.033)*0.3; bloom=smoothstep(20.0,40.0,camD)*smoothstep(0.38,0.66,speck)*(1.0-0.65*smoothstep(150.0,420.0,camD)); }
  #ifdef FAR_TERRAIN
  // beyond the baked map: work the colour out directly (far away, so no detail)
  vec3 Nw=normalize(vNormalW);
  Ground g=groundMacro(P,Nw);
  vec3 alb=g.alb; float rough=g.rough; vec3 Nf=Nw;
  alb=mix(alb,flowerCol(g.hue)*0.6,g.flower*0.34*bloom);
  // close by: the texture of the ground, over the colour (as the old map's detail, plainer)
  { vec2 dx=dFdx(P.xz), dy=dFdy(P.xz); float fd=(1.0-smoothstep(45.0,90.0,camD))*(1.0-uCheap);
    if(fd>0.0){ int L=g.hard>0.5?int(g.hardIdx+0.5):(g.forest>0.5?1:0); float t=uTile[L]; vec3 uv=vec3(P.xz/t,float(L)); vec3 avg=max(textureLod(tAlb,vec3(0.5,0.5,float(L)),20.0).rgb,vec3(0.03));
      alb*=mix(vec3(1.0),clamp(textureGrad(tAlb,uv,dx/t,dy/t).rgb/avg,0.0,3.0),fd); vec2 nn=(textureGrad(tNrh,uv,dx/t,dy/t).xy*2.0-1.0)*fd; Nf=topToWorld(vec3(nn,sqrt(max(1.0-dot(nn,nn),0.0))),Nw); } }
  #else
  vec3 Nw=normalize(texture(tNorm,(P.xz+uHalf+0.5)/uN).xyz*2.0-1.0);
  vec2 buv=(P.xz+uHalf)/${W.toFixed(1)};
  vec4 bk=texture(tBake,buv);
  vec3 alb=bk.rgb*bk.rgb; float rough=bk.a; vec3 Nf=Nw;
  #if GROUND_DETAIL > 0
  float fd=(1.0-smoothstep(uDetailFar*0.65,uDetailFar,camD))*(1.0-uCheap);
  if(fd>0.0){
    float nStr=mix(1.0,0.5,smoothstep(10.0,uDetailFar,camD));
    vec4 bi=texture(tBake2,buv);
    // the dominant hard layer is an index: read it unfiltered (blending indices gives wrong layers)
    // (the metre squares it is stored in are broken up: the lookup is shifted by a wavy offset, so rock meets scree along a ragged line)
    vec2 rag=0.75*sin(P.zx*vec2(2.7,3.1)+1.9*sin(P.xz*vec2(1.3,1.1)))+0.3*sin(P.zx*vec2(9.1,8.3)+P.xz*vec2(4.0,-5.0));
    int hardL=int(texelFetch(tBake2,clamp(ivec2(P.xz+uHalf+rag),ivec2(0),ivec2(${W - 1})),0).b*7.0+0.5);
    #if GROUND_DETAIL > 1
    // High and Ultra: soft ground and hard ground each have a detail texture, blended by share
    float lo=0.02, hi=0.98;
    #else
    // Medium: mostly one detail texture; two only in the narrow band where soft and hard meet
    float lo=0.35, hi=0.65;
    #endif
    float tH=smoothstep(lo,hi,bi.g), tF=smoothstep(0.35,0.65,bi.r);
    vec3 ratio=vec3(1.0), n=Nw;
    if(tH<1.0){
      // soft ground: meadow or forest floor, both only where they meet
      Det d=detail(tF<0.5?0:1,P,Nw,nStr); ratio=d.ratio; n=d.n;
      if(tF>0.0 && tF<1.0){ Det e=detail(tF<0.5?1:0,P,Nw,nStr); float k=tF<0.5?tF:1.0-tF; ratio=mix(ratio,e.ratio,k); n=normalize(mix(n,e.n,k)); }
    }
    if(tH>0.0){
      // tarmac (6) has no layer of its own: the scree texture, fine and faint, so the road stays dark and even
      bool tar=hardL==6;
      // (on tarmac the scree, three times finer and faint: the fine grit of the aggregate, not pebbles)
      Det d=detail(tar?3:hardL,tar?vec3(P.x*3.0,P.y,P.z*3.0):P,Nw,tar?nStr*0.25:nStr);
      if(tar) d.ratio=mix(vec3(1.0),d.ratio,0.16);
      ratio=mix(ratio,d.ratio,tH); n=normalize(mix(n,d.n,tH));
    }
    alb*=mix(vec3(1.0),clamp(ratio,0.0,3.0),fd);
    Nf=normalize(mix(Nw,n,fd));
  }
  #endif
  // gardens seen from afar: their flower colour, fading in beyond the 3D plants and cards
  // (the cards end about 36 m out, so the colour takes over there)
  float ff=smoothstep(20.0,40.0,camD);
  if(ff>0.0){ vec4 fl=texture(tFlower,buv); alb=mix(alb,fl.rgb,fl.a*0.5*bloom); }
  #endif
  // a cliff from some way off: great blocks and beds of stone, seen from the side; close by the fine texture has it
  { float cl=smoothstep(0.84,0.62,Nw.y)*smoothstep(18.0,60.0,camD)*(1.0-smoothstep(900.0,1800.0,camD)); if(cl>0.0){
    vec2 w=abs(Nw.xz); w=pow(w,vec2(3.0)); w/=w.x+w.y; const float S=1.0/31.0; vec3 av=max(textureLod(tAlb,vec3(0.5,0.5,2.0),20.0).rgb,vec3(0.03));
    vec3 r1=textureGrad(tAlb,vec3(P.zy*S,2.0),pdx.zy*S,pdy.zy*S).rgb*w.x+textureGrad(tAlb,vec3(P.xy*S,2.0),pdx.xy*S,pdy.xy*S).rgb*w.y;
    vec3 r2=textureGrad(tAlb,vec3(P.zy*S*0.27+0.4,2.0),pdx.zy*S*0.27,pdy.zy*S*0.27).rgb*w.x+textureGrad(tAlb,vec3(P.xy*S*0.27+0.4,2.0),pdx.xy*S*0.27,pdy.xy*S*0.27).rgb*w.y;
    float lum=dot(r1/av,vec3(0.333)), big=dot(r2/av,vec3(0.333)), bed=sin(P.y*0.42+big*4.0+sin(P.x*0.021+P.z*0.017)*3.0);
    float k=clamp(pow(max(lum,0.05),1.35)*mix(0.75,1.25,clamp(big-0.5,0.0,1.0)),0.4,1.8)*(0.93+0.12*smoothstep(-0.2,0.5,bed)); alb*=mix(1.0,k,cl); } }

  // wet ground: darker (water fills the pores) and glossier, most on level ground where it pools
  float wetK=uWet*mix(0.55,1.0,smoothstep(0.6,0.95,Nw.y));
  alb*=1.0-0.45*wetK; rough=mix(rough,0.22,wetK*0.85);
  diffuseColor.rgb=alb;
  vec3 terrainNormalW=Nf; float terrainRough=clamp(rough,0.15,1.0);
`;

export async function buildTerrain(scene, csm, tex, renderer, level = 2) {
  const baked = bakeGround(renderer, tex);
  terrain.baked = baked;
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  csm?.setupMaterial(mat);
  const uni = { ...macroUniforms(tex), tBake: { value: baked.color }, tBake2: { value: baked.info }, tFlower: { value: baked.flower },
    uDetailFar: { value: DETAIL_FAR[level] * Math.min(VIEW.k, 1.6) }, ...terrainU };
  uni.tOuter = { value: outerMaskTexture() }; uni.tOuterL = { value: outerLandTexture() };
  const POM = tex.hgt && level >= 2 ? (level >= 3 ? 12 : 8) : 0; if (POM) uni.tHgt = { value: tex.hgt };
  const patch = (far) => (s) => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = 'varying vec3 vTW;\nvarying vec3 vNormalW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvTW=(modelMatrix*vec4(transformed,1.0)).xyz; vNormalW=normal;');
    matte(s); s.fragmentShader = (far ? `#define FAR_TERRAIN\n#define GROUND_DETAIL 0\n#define OUTER_TERRAIN\n#define OUTER_HALF ${OHALF.toFixed(1)}\n#define OUTER_N ${BN.toFixed(1)}\n#define OUTER_NL ${ON.toFixed(1)}\n` : `#define GROUND_DETAIL ${level}\n` + (POM ? `#define GROUND_POM ${POM}\n` : '')) + 'varying vec3 vNormalW;\n' + GROUND + s.fragmentShader
      .replace('#include <map_fragment>', GROUND_MAIN)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = terrainRough;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix*vec4(terrainNormalW,0.0)).xyz);')
      // ground is rough and dusty: keep the low-sun glare off it (it read as snow)
      .replace('#include <aomap_fragment>', 'reflectedLight.directSpecular *= 0.3 + 0.9 * uWet;\n#include <aomap_fragment>')
      // street lamps: real light on the ground, falling off with distance as a lamp's does (not a disc laid on it)
      .replace('void main() {', 'uniform vec4 uLamps[16];\nvoid main() {')
      .replace('#include <aomap_fragment>', far ? '#include <aomap_fragment>' : `#include <aomap_fragment>
        for (int i = 0; i < 16; i++) { vec4 Lp = uLamps[i]; if (Lp.w <= 0.0) continue; vec3 d = Lp.xyz - vTW; float r2 = dot(d, d);
          float nd = max(dot(d * inversesqrt(r2), terrainNormalW), 0.0);
          reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.0, 0.76, 0.48) * Lp.w * nd / (1.0 + r2 * 0.35) * smoothstep(26.0, 12.0, sqrt(r2)); }`);
  };
  patchMaterial(mat, 'terrain' + level, patch(false));
  terrain.material = mat;
  const farMat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }); csm?.setupMaterial(farMat); patchMaterial(farMat, 'terrain-far', patch(true));

  terrain.group.name = 'terrain'; scene.add(terrain.group);
  for (let cz = 0; cz < NC; cz++) for (let cx = 0; cx < NC; cx++) {
    const m = new THREE.Mesh(chunkGeo(cx, cz, 4), mat);
    m.castShadow = true; m.receiveShadow = true; m.userData = { cx, cz, lod: 4, cache: {} };
    m.userData.cache[4] = m.geometry;
    terrain.group.add(m); terrain.chunks.push(m);
  }
  // (draw calls: far tiles drawn together, in the view and again in each shadow cascade. 4 x 4 of them once all are at
  // the two lowest details, 2 x 2 once all are at the middle one or lower. Only 4 x 4 at the very lowest before: those
  // start 1,150 m off, so in Nainital 235 of the 256 tiles' draws were left)
  terrain.supers = [];
  for (const [n, lod] of [[4, 3], [2, 2]]) for (let sz = 0; sz < NC; sz += n) for (let sx = 0; sx < NC; sx += n) {
    const kids = terrain.chunks.filter(m => m.userData.cx >= sx && m.userData.cx < sx + n && m.userData.cz >= sz && m.userData.cz < sz + n);
    const gs = kids.map(k => chunkGeo(k.userData.cx, k.userData.cz, lod)), m = new THREE.Mesh(mergeGeometries(gs), mat); gs.forEach(g => g.dispose());
    m.castShadow = true; m.receiveShadow = true; m.visible = false; m.userData = { kids, lod };
    terrain.group.add(m); terrain.supers.push(m);
  }
  buildOuterTerrain(terrain.group, farMat);   // (the country round it, and the hills beyond that)
  // (the ground's shading is the dearest there is: drawn after the plants and houses that stand in front of it, and before
  // the far trees (0.6, flora.js), which hills hide. three.js draws by material first, so it had been painted first of all)
  for (const m of [...terrain.chunks, ...terrain.supers]) m.renderOrder = 0.5;
}

function chunkGeo(cx, cz, lod) {
  const H = world.H, s = STEPS[lod], n = C / s + 1, x0 = cx * C, z0 = cz * C; // grid indices
  const vc = n * n + 4 * n, pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3);
  const h = (i, j) => H[Math.min(j, N - 1) * N + Math.min(i, N - 1)];
  let p = 0;
  const put = (i, j, drop) => {
    const gi = Math.min(x0 + i * s, N - 1), gj = Math.min(z0 + j * s, N - 1);
    pos[p] = gi - HALF; pos[p + 1] = h(gi, gj) - drop; pos[p + 2] = gj - HALF;
    let nx = h(Math.max(gi - s, 0), gj) - h(gi + s, gj), ny = 2 * s, nzz = h(gi, Math.max(gj - s, 0)) - h(gi, gj + s); const l = Math.hypot(nx, ny, nzz);
    nor[p] = nx / l; nor[p + 1] = ny / l; nor[p + 2] = nzz / l; p += 3;
  };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) put(i, j, 0);
  const sk = s * 2 + 1.5;
  for (let i = 0; i < n; i++) put(i, 0, sk);
  for (let i = 0; i < n; i++) put(i, n - 1, sk);
  for (let j = 0; j < n; j++) put(0, j, sk);
  for (let j = 0; j < n; j++) put(n - 1, j, sk);
  const idx = []; const q = (a, b, c, d) => idx.push(a, c, b, b, c, d);
  bands(n - 1, (j, i) => { const a = j * n + i; q(a, a + 1, a + n, a + n + 1); });
  const S0 = n * n, S1 = S0 + n, S2 = S1 + n, S3 = S2 + n;
  for (let i = 0; i < n - 1; i++) {
    q(S0 + i, S0 + i + 1, i, i + 1);                       // north edge (z0): skirt below
    q((n - 1) * n + i, (n - 1) * n + i + 1, S1 + i, S1 + i + 1);
    q(S2 + i, i * n, S2 + i + 1, (i + 1) * n);
    q(i * n + n - 1, S3 + i, (i + 1) * n + n - 1, S3 + i + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(idx); g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

let lodTimer = 0;
export function updateTerrain(dt, camPos, force) {
  lodTimer -= dt; if (lodTimer > 0 && !force) return; lodTimer = 0.2; updateOuterTerrain(camPos, force);
  for (const m of terrain.chunks) {
    const u = m.userData, x0 = u.cx * C - HALF, z0 = u.cz * C - HALF;
    const dx = Math.max(x0 - camPos.x, 0, camPos.x - (x0 + C)), dz = Math.max(z0 - camPos.z, 0, camPos.z - (z0 + C));
    const d = Math.hypot(dx, dz, Math.max(0, Math.abs(camPos.y - 60) - 60) * 0.5);
    let lod = 0; while (lod < 4 && d > LOD_DIST[lod]) lod++;
    u.want = lod; u.dist = d;
  }
  // switch chunks whose geometry is cached right away; build at most one new one per tick (nearest first) so walking never stutters
  let pending = null;
  for (const m of terrain.chunks) {
    const u = m.userData; if (u.want === u.lod) continue;
    if (u.cache[u.want] || force) { u.lod = u.want; m.geometry = u.cache[u.lod] ||= chunkGeo(u.cx, u.cz, u.lod); }
    else if (!pending || u.dist < pending.userData.dist) pending = m;
  }
  if (pending) { const u = pending.userData; u.lod = u.want; pending.geometry = u.cache[u.lod] = chunkGeo(u.cx, u.cz, u.lod); }
  for (const k of terrain.chunks) k.visible = true;
  for (const sm of terrain.supers || []) {   // (the big ones first: a small one inside a big one stays hidden)
    const u = sm.userData; sm.visible = u.kids[0].visible && u.kids.every(k => k.userData.want >= u.lod);
    if (sm.visible) for (const k of u.kids) k.visible = false;
  }
}
