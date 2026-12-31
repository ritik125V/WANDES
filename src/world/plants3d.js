// Real 3D plants close to the wanderer: the scanned grass and flowers (baked by scripts/bake-plants.mjs) as
// instanced meshes, placed on a world-anchored grid with the same rules as the grass cards. Cards take over
// beyond the ring, so nothing up close ever looks like flat paper.
import * as THREE from 'three';
import { clamp, sm, nz } from '../core/math.js';
import { world, hAt, beyond } from './data.js';
import { outerVeg } from './outer.js';
import { EDGE } from './outerLand.js';
import { land } from './landscape.js';
import { HALF, M, MCELL } from './layout.js';
import { patchMaterial, matte, vnoiseCPU } from './textures.js';
import { skyUniforms } from './sky.js';
import { windShared, GLSL_WIND } from './wind.js';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { vegU, GLSL_TRAIL, vegDens, VEG_CELL } from './vegetation.js';

const P = { meshes: [], R: 0, cx: 1e9, cz: 1e9, fx: 0, fz: 1, mats: [] };
const CELL = VEG_CELL;             // one meadow and one garden candidate per cell: the very grid the cards use
const U3 = { uR3: { value: 0 } };

const RECOLOR = /* glsl */`
vec3 rgb2hsv(vec3 c){ vec4 K=vec4(0.,-1./3.,2./3.,-1.); vec4 p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g)); vec4 q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r)); float d=q.x-min(q.w,q.y); float e=1e-10; return vec3(abs(q.z+(q.w-q.y)/(6.*d+e)),d/(q.x+e),q.x); }
vec3 hsv2rgb(vec3 c){ vec4 K=vec4(1.,2./3.,1./3.,3.); vec3 p=abs(fract(c.xxx+K.xyz)*6.-K.www); return c.z*mix(K.xxx,clamp(p-K.xxx,0.,1.),c.y); }`;

export async function buildPlants3D(scene, csm, radius, spans = null) {
  P.R = radius; U3.uR3.value = radius;
  if (!radius) return;
  const base = import.meta.env.BASE_URL + 'assets/plants/';
  const [meta, bin] = await Promise.all([fetch(base + 'plants.json').then(r => r.json()), fetch(base + 'plants.bin').then(r => r.arrayBuffer())]);
  const tl = new THREE.TextureLoader(), tex = {};
  await Promise.all([...new Set(meta.map(m => m.model))].map(async id => {
    const t = await tl.loadAsync(base + id + '.webp'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.flipY = false; tex[id] = t;
  }));
  // capacity per variant: generous share of the ring's cells
  const cells = Math.PI * (radius + 3) ** 2 / (CELL * CELL), cap = Math.ceil(cells * 0.5);
  meta.forEach((m, vi) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(bin, m.position, m.vertices * 3), 3));
    g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(bin, m.normal, m.vertices * 4), 4), 3, 0, true));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(bin, m.uv, m.vertices * 2), 2));
    g.setIndex(new THREE.BufferAttribute(m.index32 ? new Uint32Array(bin, m.index, m.indices) : new Uint16Array(bin, m.index, m.indices), 1));
    const grass = vi < 4, rc = m.recolor;
    const mat = new THREE.MeshStandardMaterial({ map: tex[m.model], alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85, metalness: 0 });
    csm?.setupMaterial(mat);
    const tint = grass ? new THREE.Vector3(0.88, 1.04, 0.6) : new THREE.Vector3(1, 1, 1);
    patchMaterial(mat, 'plant3d-' + vi, s => {
      matte(s);
      Object.assign(s.uniforms, vegU, U3, windShared, { uHgt: { value: m.size[1] }, uTint: { value: tint }, sunDir: skyUniforms.sunDir, sunCol: skyUniforms.sunCol });
      s.vertexShader = `uniform float uTime; uniform float uWind; uniform vec3 uPlayer; uniform vec3 uCam; uniform float uR3; uniform float uHgt;
${GLSL_TRAIL}
${GLSL_WIND}
        attribute float aSwap; attribute vec3 aTint; varying float vAO; varying vec3 vTint3;\n` + s.vertexShader
        // leaves lit like a canopy: normals lean up, so the back of a leaf is not black
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(mix(normal, vec3(0.0, 1.0, 0.0), 0.45));')
        .replace('#include <begin_vertex>', `vec3 transformed = position;
          vec3 ip = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          float d = length(ip.xz - uCam.xz);
          float hf = clamp(position.y / max(uHgt, 0.05), 0.0, 1.0), bend = hf * hf;
          // beyond its own swap distance the card draws it (vegetation.js, the same number): no shrinking
          transformed *= step(d, uR3 * (0.75 + 0.25 * aSwap));
          float gust = windGust(ip.xz, uTime) * 0.8 + 0.15;   // (the shared wind)
          vec2 windDir = uWindDir;
          float sway = (sin(uTime * 2.1 + ip.x * 0.45 + ip.z * 0.3) * 0.35 + gust * 0.9) * uWind;
          vec3 lean = vec3(windDir.x, 0.0, windDir.y) * sway * bend * uHgt * 0.32;
          vec2 away = ip.xz - uPlayer.xz; float pd = length(away);
          float push = (1.0 - smoothstep(0.2, 1.0, pd)) * step(abs(uPlayer.y - ip.y), 2.0);
          lean.xz += normalize(away + 1e-4) * push * bend * uHgt * 0.9;
          transformed.y *= 1.0 - push * bend * 0.4;
          { float dn = pressed(ip.xz, uTime); transformed.y *= 1.0 - 0.62 * dn; lean.xz += vec2(cos(ip.x * 40.0), sin(ip.x * 40.0)) * dn * bend * uHgt * 0.45; }
          // lean is in world space: undo the instance turn and scale
          transformed += inverse(mat3(instanceMatrix)) * lean;
          vAO = mix(0.6, 1.0, smoothstep(0.0, 0.7, hf)); vTint3 = aTint;   // (about the cards' own shading at the foot)`);
      s.fragmentShader = `uniform vec3 uTint; uniform vec3 sunDir; uniform vec3 sunCol; varying float vAO; varying vec3 vTint3;\n${rc == null ? '' : RECOLOR}\n` + s.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>
          ${rc == null ? '' : `{ vec3 hsv=rgb2hsv(diffuseColor.rgb); bool petal=(hsv.x<0.19||hsv.x>0.93)&&hsv.y>0.35&&hsv.z>0.25;
            if(petal){ ${rc === 'white' ? 'hsv.y*=0.07; hsv.z=max(hsv.z,0.82);' : `hsv.x=${(+rc).toFixed(3)}; hsv.y=min(hsv.y*1.05,0.85);`} diffuseColor.rgb=hsv2rgb(hsv); } }`}
          diffuseColor.rgb *= vTint3 * vAO;`)   // (the tint its card has: vegetation.js vTint)
        .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          { vec3 Vw = normalize(vViewPosition); vec3 Sv = normalize((viewMatrix * vec4(sunDir, 0.0)).xyz);
            totalEmissiveRadiance += diffuseColor.rgb * sunCol * pow(max(dot(Vw, Sv), 0.0), 6.0) * 0.3; }`)
        .replace('#include <aomap_fragment>', 'reflectedLight.directSpecular *= 0.25; reflectedLight.indirectSpecular *= 0.5;\n#include <aomap_fragment>');
    });
    g.setAttribute('aSwap', new THREE.InstancedBufferAttribute(new Float32Array(cap), 1));
    g.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3));
    const im = new THREE.InstancedMesh(g, mat, cap);
    // drawn the size of its picture on the cards (the pictures' frames came out about a quarter bigger than the
    // models), so the swap from card to 3D does not change its size
    const sp = spans?.[vi]; im.userData.fit = sp ? Math.sqrt((sp.w / Math.max(m.size[0], 1e-3)) * (sp.h / Math.max(m.size[1], 1e-3))) : 1;
    im.count = 0; im.frustumCulled = false; im.receiveShadow = true; im.castShadow = false; im.layers.set(1);
    im.userData.grass = grass;
    im.name = 'plants3d'; scene.add(im); P.meshes.push(im);
  });
  // from NEAR on, the same plant in a third to a half of its triangles, its shape true to a hundredth of its size (1,400 to a tuft of
  // grass the size of a thumb on the screen: five million of them in a meadow, more than all the rest together)
  await MeshoptSimplifier.ready; const N = P.meshes.length;
  for (let i = 0; i < N; i++) {
    const m = P.meshes[i], g0 = m.geometry, g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, g0.attributes[k]);
    // (petals thin out sooner than blades)
    g.setIndex(new THREE.BufferAttribute(fewer(new Uint32Array(g0.index.array), g0.attributes.position.array, m.userData.grass ? 0.3 : 0.45), 1)); g.setAttribute('aSwap', new THREE.InstancedBufferAttribute(new Float32Array(cap), 1)); g.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3));
    const f = new THREE.InstancedMesh(g, m.material, cap); f.count = 0; f.frustumCulled = false; f.receiveShadow = true; f.castShadow = false; f.layers.set(1); f.userData = { ...m.userData }; f.name = 'plants3d'; scene.add(f); P.meshes.push(f);
  }
}

const NEAR = 5.5;
function fewer(ix, pos, part) {
  const [out, err] = MeshoptSimplifier.simplify(ix, pos, 3, Math.floor(ix.length * part / 3) * 3, 0.05); if (out.length < ix.length * 0.6) return out;
  // (a plant of loose little leaves of two triangles each has nothing to simplify: one leaf in three is left out)
  const up = new Int32Array(pos.length / 3).map((_, i) => i), top = a => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; }; for (let k = 0; k < ix.length; k += 3) { up[top(ix[k])] = top(ix[k + 1]); up[top(ix[k + 1])] = top(ix[k + 2]); }
  const seen = new Map(), keep = []; for (let k = 0; k < ix.length; k += 3) { const t = top(ix[k]); if (!seen.has(t)) seen.set(t, seen.size); if (seen.get(t) % 3 < 2) keep.push(ix[k], ix[k + 1], ix[k + 2]); } return new Uint32Array(keep);
}
// deterministic per-cell random numbers, so plants stay where they are as the ring moves
function hash(i, j, k) { let h = (i * 374761393 + j * 668265263 + k * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
const pick2 = (r, a, b) => (r < 0.5 ? a : b);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _y = new THREE.Vector3(0, 1, 0);

// the masks as the cards' shader reads them: linearly filtered textures on the M grid (texel centres at the cells)
let wetGrid = null;
function lin(arr, stride, ch, x, z) {
  const u = Math.min(M - 1, Math.max(0, (x + HALF) / MCELL)), v = Math.min(M - 1, Math.max(0, (z + HALF) / MCELL));
  const i = Math.min(M - 2, Math.floor(u)), j = Math.min(M - 2, Math.floor(v)), tu = u - i, tv = v - j, k = (j * M + i) * stride + ch;
  return ((arr[k] * (1 - tu) + arr[k + stride] * tu) * (1 - tv) + (arr[k + M * stride] * (1 - tu) + arr[k + (M + 1) * stride] * tu) * tv) / 255;
}
function place(cx, cz, fx, fz, half = Math.PI) {
  const R = P.R + 3, i0 = Math.floor((cx - R) / CELL), i1 = Math.ceil((cx + R) / CELL), j0 = Math.floor((cz - R) / CELL), j1 = Math.ceil((cz + R) / CELL);
  const counts = P.meshes.map(() => 0), kinds = counts.length / 2;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    for (let layer = 0; layer < 2; layer++) {                 // 0 meadow, 1 garden
      const r = k => hash(i, j, layer * 8 + k);
      const x = (i + r(0)) * CELL, z = (j + r(1)) * CELL;
      const dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz;
      if (d2 > R * R) continue;
      // only what is in view (with room to turn a little), plus everything right around the camera
      // (wide: past the screen's edges, so turning does not show plants arriving at the sides)
      if (d2 > 16) { const l = Math.sqrt(d2); if (dx * fx + dz * fz < l * Math.min(-0.35 + (half < 3 ? 2 : 0), Math.cos(Math.min(Math.PI, half + 0.42 + 2.5 / l)))) continue; }
      // exactly the cards' rules (src/world/vegetation.js), read from the same maps the same way, so a card and the
      // 3D plant that takes over from it are the same plant
      const MK = world.MASK, LD = land.tex.image.data;
      const far = beyond(x, z) ? outerVeg(x, z) : null, garden = far ? far.garden : lin(LD, 4, 1, x, z);
      if (layer === 1 && garden < 0.02) continue;
      const { grass, fl0, bank, snow, forest, slope, wet, trail } = far || { grass: lin(MK, 8, 0, x, z), fl0: lin(MK, 8, 1, x, z), bank: lin(MK, 8, 2, x, z), snow: lin(MK, 8, 3, x, z), forest: lin(MK, 8, 5, x, z), slope: lin(MK, 8, 7, x, z) * 2.55, wet: lin(wetGrid, 1, 0, x, z) > 0.5, trail: Math.max(lin(LD, 4, 0, x, z), lin(LD, 4, 2, x, z), lin(LD, 4, 3, x, z)) };
      const flower = layer ? 0.75 + 0.25 * fl0 : (1 - garden) * fl0 * 0.008;   // the odd stray wildflower, about one per 70 m²
      let dens = clamp(Math.max(grass, flower) * (1 - snow) * (1 - sm(0.55, 0.85, slope)) * (1 - forest * 0.55) * (wet ? 0 : 1), 0, 1);
      dens *= clamp(vnoiseCPU(x * 0.08, z * 0.08) * 1.3 + 0.3, 0.25, 1);
      dens *= (layer ? garden : 1) * (1 - sm(0.2, 0.55, trail));
      if (r(2) >= dens * vegDens) continue;
      const drift = vnoiseCPU(x * 0.05 + 11, z * 0.05 + 11), isFlower = r(3) < flower * (0.35 + drift * 0.9) * 0.9, rr = r(4);
      let hue = Math.floor((far ? far.hue : lin(MK, 8, 4, x, z) * 255) + 0.5); if (garden > 0.5) hue = (hue + Math.floor(drift * 4)) % 5;
      let tile;
      if (isFlower) {
        const r2 = r(5);
        tile = hue < 0.5 ? pick2(rr, 11, 13) : hue < 1.5 ? pick2(rr, 14, 8) : hue < 2.5 ? pick2(rr, 4, 5) : hue < 3.5 ? pick2(rr, 12, 15) : pick2(rr, 6, 7);
        if (r2 < 0.18) tile = r2 < 0.09 ? 12 : 4;
      } else if (forest > 0.35 && rr < 0.35) tile = 10;
      else if (bank > 0.4 && rr < 0.2) tile = 9;
      else tile = Math.floor(rr * 3.999);
      if (d2 > NEAR * NEAR) tile += kinds;
      const mesh = P.meshes[tile], n = counts[tile];
      if (n >= mesh.instanceMatrix.count) continue;
      const k = (0.75 + r(6) * 0.55) * (isFlower ? 1.9 : 1.7) * (layer ? 1 : forest >= 0.3 ? 1 : 0.8) * (tile % kinds === 10 ? 0.55 : 1);   // (ferns knee high, as the cards)
      _p.set(x, hAt(x, z) - 0.02, z); _q.setFromAxisAngle(_y, r(7) * 6.2832); _s.setScalar(k);
      _s.multiplyScalar(mesh.userData.fit);
      mesh.setMatrixAt(n, _m.compose(_p, _q, _s)); mesh.geometry.attributes.aSwap.array[n] = hash(i, j, 16 + layer);
      // the card's tint (vegetation.js): flowers a little brighter, grass a random green, darker in forest, drier on slopes
      const z6 = r(6), fk = 1 - 0.2 * forest, sk = sm(0.4, 0.9, slope) * 0.6, ta = mesh.geometry.attributes.aTint.array;
      const t0 = isFlower ? 1.12 : 0.82 + 0.13 * z6, t1 = isFlower ? 1.12 : 1.05 - 0.05 * z6, t2 = isFlower ? 1.12 : 0.62 - 0.07 * z6;
      ta[n * 3] = (t0 * fk) * (1 - sk) + 1.1 * sk; ta[n * 3 + 1] = (t1 * fk) * (1 - sk) + sk; ta[n * 3 + 2] = (t2 * fk) * (1 - sk) + 0.82 * sk;
      counts[tile] = n + 1;
    }
  }
  P.meshes.forEach((m, i) => { m.count = counts[i]; m.instanceMatrix.needsUpdate = true; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, counts[i] * 16); for (const [nm, w] of [['aSwap', 1], ['aTint', 3]]) { const a = m.geometry.attributes[nm]; a.needsUpdate = true; a.clearUpdateRanges(); a.addUpdateRange(0, counts[i] * w); } });
}

export function updatePlants3D(camera, force) {
  if (!P.R) return;
  if (!wetGrid) { wetGrid = new Uint8Array(M * M); for (let k = 0; k < M * M; k++) wetGrid[k] = world.WL[k] > -100 ? 255 : 0; }
  const c = camera.position; camera.getWorldDirection(_p); if (Math.max(Math.abs(c.x), Math.abs(c.z)) > EDGE + 100 && !force) return;
  const l = Math.hypot(_p.x, _p.z) || 1, fx = _p.x / l, fz = _p.z / l;
  // rebuild when the camera has moved a few metres or turned (the shader fades the rim, so there is no pop)
  if (force || (c.x - P.cx) ** 2 + (c.z - P.cz) ** 2 > 2.5 * 2.5 || fx * P.fx + fz * P.fz < 0.97) {
    P.cx = c.x; P.cz = c.z; P.fx = fx; P.fz = fz; // (half the width of the view; looking steeply down or up it opens to all sides)
    place(c.x, c.z, fx, fz, l < 0.8 ? Math.PI : Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect / l));
  }
}
