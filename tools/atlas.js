// Renders Poly Haven plant scans (CC0) into a 4x4 sprite atlas: albedo with alpha.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import { TILES } from '../src/world/plantVariants.js';
const T = 512, G = 4;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
renderer.setPixelRatio(1); renderer.setSize(T * G, T * G); renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
document.body.appendChild(renderer.domElement);
const loader = new GLTFLoader(), cache = {};
const RECOLOR = `
vec3 rgb2hsv(vec3 c){ vec4 K=vec4(0.,-1./3.,2./3.,-1.); vec4 p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g)); vec4 q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r)); float d=q.x-min(q.w,q.y); float e=1e-10; return vec3(abs(q.z+(q.w-q.y)/(6.*d+e)),d/(q.x+e),q.x); }
vec3 hsv2rgb(vec3 c){ vec4 K=vec4(1.,2./3.,1./3.,3.); vec3 p=abs(fract(c.xxx+K.xyz)*6.-K.www); return c.z*mix(K.xxx,clamp(p-K.xxx,0.,1.),c.y); }`;
const meta = [];
for (let i = 0; i < TILES.length; i++) {
  const [id, parts, spread, yaw, rc] = TILES[i];
  const g = cache[id] ||= await loader.loadAsync(`/assets_src/models/${id}/${id}.gltf`);
  const obj = new THREE.Group(); let seed = i * 7 + 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const nodes = []; g.scene.traverse(o => { if (o.isMesh && parts.some(p => o.name.includes(p) || o.parent?.name.includes(p))) nodes.push(o); });
  const picked = parts.length === 1 && parts[0] === '' ? [g.scene.clone(true)] : parts.map(p => nodes.find(n => n.name.includes(p) || n.parent?.name.includes(p))).filter(Boolean).map((n, k) => {
    const c = n.clone(); c.position.set(spread ? (rnd() - 0.5) * 2 * spread : 0, 0, spread ? (rnd() - 0.5) * 2 * spread : 0); c.rotation.set(0, rnd() * 6.28, 0); c.scale.copy(n.getWorldScale(new THREE.Vector3())); return c; });
  for (const c of picked) obj.add(c);
  obj.traverse(o => {
    if (!o.isMesh) return;
    const src = o.material, m = new THREE.MeshBasicMaterial({ map: src.map, color: src.color, alphaTest: src.alphaTest || 0.5, transparent: false, side: THREE.DoubleSide, alphaMap: src.alphaMap });
    const key = src.transparent && !src.map?.userData?.hasAlpha;   // BLEND material whose JPG lost its alpha: key out the black card background
    m.onBeforeCompile = s => {
      s.fragmentShader = RECOLOR + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        ${key ? 'if (max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) < 0.075) discard;' : ''}
        ${rc == null ? '' : `{ vec3 hsv=rgb2hsv(diffuseColor.rgb); bool petal=(hsv.x<0.19||hsv.x>0.93)&&hsv.y>0.35&&hsv.z>0.25;
          if(petal){ ${rc === 'white' ? 'hsv.y*=0.07; hsv.z=max(hsv.z,0.82);' : `hsv.x=${typeof rc === 'number' ? rc.toFixed(3) : 0}; hsv.y=min(hsv.y*1.05,0.85);`} diffuseColor.rgb=hsv2rgb(hsv); } }`}`);
    };
    m.customProgramCacheKey = () => 'atlas-' + key + '-' + rc;
    o.material = m;
  });
  obj.rotation.y = yaw; obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const scene = new THREE.Scene(); scene.add(obj);
  // slightly elevated side view framed tightly round the plant, so it fills the whole tile; the card is
  // stretched back to the plant's real width and height in the game (meta spanW / spanH / ground)
  const hw = Math.max(size.x, size.z) / 2 * 1.04, top = size.y * Math.cos(0.18) * 1.03 + size.z * 0.1, bottom = -(size.z * 0.1 + size.y * 0.01);
  const cam = new THREE.OrthographicCamera(-hw, hw, top, bottom, 0.01, 100);
  cam.position.set(c.x, box.min.y + Math.sin(0.18) * 10, c.z + 10); cam.lookAt(c.x, box.min.y, c.z);
  cam.updateProjectionMatrix();
  const x = (i % G) * T, y = Math.floor(i / G) * T;
  renderer.setViewport(x, (G - 1 - Math.floor(i / G)) * T, T, T); renderer.setScissor(x, (G - 1 - Math.floor(i / G)) * T, T, T); renderer.setScissorTest(true);
  renderer.render(scene, cam);
  console.log('tile', i, id, picked.length, Math.round(performance.now()));
  meta.push({ id, span: Math.max(hw * 2, top - bottom), spanW: hw * 2, spanH: top - bottom, ground: -bottom / (top - bottom), w: size.x, h: size.y });
}
// Edge pixels came out blended with the transparent black background: undo that, then bleed the plant colours
// outward into the empty pixels so mipmaps and filtering never pull in black fringes.
const S = T * G, gl = renderer.getContext(), px = new Uint8Array(S * S * 4);
gl.readPixels(0, 0, S, S, gl.RGBA, gl.UNSIGNED_BYTE, px);
for (let k = 0; k < S * S; k++) { const a = px[k * 4 + 3]; if (a > 0 && a < 255) for (let c = 0; c < 3; c++) px[k * 4 + c] = Math.min(255, px[k * 4 + c] * 255 / a); }
let filled = new Uint8Array(S * S); for (let k = 0; k < S * S; k++) filled[k] = px[k * 4 + 3] > 0 ? 1 : 0;
for (let pass = 0; pass < 24; pass++) {
  const next = filled.slice();
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const k = y * S + x; if (filled[k]) continue;
    let r = 0, g = 0, b = 0, n = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= S || yy >= S || ((xx / T) | 0) !== ((x / T) | 0) || ((yy / T) | 0) !== ((y / T) | 0)) continue;
      const q = yy * S + xx; if (!filled[q]) continue; r += px[q * 4]; g += px[q * 4 + 1]; b += px[q * 4 + 2]; n++;
    }
    if (n) { px[k * 4] = r / n; px[k * 4 + 1] = g / n; px[k * 4 + 2] = b / n; next[k] = 1; }
  }
  filled = next;
}
// raw, top-down RGBA rows for scripts/bake-atlas.mjs to write as PNG: a canvas would zero the colour of
// transparent pixels and undo the bleed
const rows = new Uint8Array(S * S * 4); for (let y = 0; y < S; y++) rows.set(px.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), y * S * 4);
const CH = 1 << 20;
window.__atlasSize = S; window.__atlasChunks = Math.ceil(rows.length / CH);
window.__atlasChunk = i => { const part = rows.subarray(i * CH, (i + 1) * CH); let bin = ''; for (let k = 0; k < part.length; k += 8192) bin += String.fromCharCode.apply(null, part.subarray(k, k + 8192)); return btoa(bin); };
window.__atlas = true;
window.__meta = JSON.stringify(meta);
