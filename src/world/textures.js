import * as THREE from 'three';

// Loads a vertical strip image (one square tile per layer) into a texture array.
// maxSize (optional) scales the tiles down, e.g. 1024 for lower graphics settings.
export async function loadStrip(buffer, layers, srgb, maxAniso = 8, maxSize = 0) {
  const src = await createImageBitmap(new Blob([buffer]), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const k = maxSize && src.width > maxSize ? maxSize / src.width : 1;
  const bmp = k < 1 ? await createImageBitmap(src, { resizeWidth: Math.round(src.width * k), resizeHeight: Math.round(src.height * k), resizeQuality: 'high', colorSpaceConversion: 'none', premultiplyAlpha: 'none' }) : src;
  if (bmp !== src) src.close();
  const w = bmp.width, h = bmp.height, tile = w;
  const c = new OffscreenCanvas(w, h), ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0);
  const data = new Uint8Array(ctx.getImageData(0, 0, w, h).data.buffer);
  bmp.close();
  const t = new THREE.DataArrayTexture(data, tile, tile, Math.min(layers, h / tile));
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = maxAniso;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

// A texture array that stays compressed on the graphics chip (scripts/bake-ktx2.sh): a quarter of the memory of the same
// picture unpacked. It carries its own smaller copies; a player on low settings simply leaves out the biggest ones.
let ktx2 = null;
export async function loadKtx2Array(buffer, renderer, maxAniso = 8, maxSize = 0) {
  ktx2 ||= import('three/addons/loaders/KTX2Loader.js').then(m => new m.KTX2Loader().detectSupport(renderer));   // (a promise: two loads at once share one)
  const ld = await ktx2, t = await new Promise((ok, no) => ld.parse(buffer, ok, no));
  let mips = t.mipmaps; while (maxSize && mips.length > 1 && mips[0].width > maxSize) mips = mips.slice(1);
  t.mipmaps = mips; t.image = { width: mips[0].width, height: mips[0].height, depth: t.image.depth };
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = false; t.anisotropy = maxAniso; t.needsUpdate = true; return t;
}
export const doneKtx2 = () => { ktx2?.then(l => l.dispose(), () => { }); ktx2 = null; };   // (its workers are only needed while loading)

// Chains a shader patch after whatever onBeforeCompile a material already has (CSM sets one).
// Rough things (ground, leaves, bark) take the sky's light from one blurred lookup, not two: the second, for their gleam, is
// as blurred at this roughness and faint (4%). The skylight lookups were 3 ms of a frame on an Iris Xe. Wet ground is not rough.
export function matte(s) {
  s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', THREE.ShaderChunk.lights_fragment_maps.replace('radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );',
    '#ifdef ENVMAP_TYPE_CUBE_UV\n if ( material.roughness > 0.7 ) radiance += iblIrradiance * RECIPROCAL_PI; else\n #endif\n radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );'));
}
export function patchMaterial(mat, key, fn) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (s, r) => { if (prev) prev.call(mat, s, r); fn(s); };
  const prevKey = mat.customProgramCacheKey.bind(mat);
  mat.customProgramCacheKey = () => prevKey() + '|' + key;
  mat.needsUpdate = true;
}

// Tileable value noise baked once: one texture fetch replaces dozens of hash evaluations per pixel.
// R = 3-octave fbm, G = 3-octave fbm (other seed), B = single octave; one lattice cell = 8 px, so 32 cells per tile.
function makeNoiseTexture(S = 256) {
  const data = new Uint8Array(S * S * 4);
  const lattice = (c, seed) => { const g = new Float32Array(c * c); let s = seed; for (let i = 0; i < c * c; i++) { s = (s * 16807) % 2147483647; g[i] = s / 2147483647; } return g; };
  const sample = (g, c, x, y) => { // periodic smoothstep-interpolated value noise
    const fx = x * c / S, fy = y * c / S, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
    const ux = tx * tx * (3 - 2 * tx), uy = ty * ty * (3 - 2 * ty), at = (a, b) => g[((b % c + c) % c) * c + ((a % c + c) % c)];
    return (at(ix, iy) * (1 - ux) + at(ix + 1, iy) * ux) * (1 - uy) + (at(ix, iy + 1) * (1 - ux) + at(ix + 1, iy + 1) * ux) * uy;
  };
  const oct = [[32, 0.5], [64, 0.3], [128, 0.2]], A = oct.map(([c], i) => lattice(c, 11 + i * 7)), B = oct.map(([c], i) => lattice(c, 101 + i * 13));
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let r = 0, g = 0; oct.forEach(([c, w], i) => { r += sample(A[i], c, x, y) * w; g += sample(B[i], c, x, y) * w; });
    const k = (y * S + x) * 4; data[k] = r * 255; data[k + 1] = g * 255; data[k + 2] = sample(A[0], 32, x, y) * 255; data[k + 3] = 255;
  }
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t;
}
export const noiseTex = makeNoiseTexture();
// the shaders' vnoise(p) on the CPU: the same texture, read the way the GPU reads it (linear, repeating)
export function vnoiseCPU(px, pz) {
  const S = noiseTex.image.width, d = noiseTex.image.data, u = px / 32 * S - 0.5, v = pz / 32 * S - 0.5;
  const i = Math.floor(u), j = Math.floor(v), tu = u - i, tv = v - j, w = a => ((a % S) + S) % S;
  const at = (a, b) => d[(w(b) * S + w(a)) * 4 + 2];
  return ((at(i, j) * (1 - tu) + at(i + 1, j) * tu) * (1 - tv) + (at(i, j + 1) * (1 - tu) + at(i + 1, j + 1) * tu) * tv) / 255;
}
export const GLSL_NOISE = /* glsl */`
uniform sampler2D tNoise;
float hash12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float vnoise(vec2 p){ return textureLod(tNoise, p/32.0, 0.0).b; }
float fbm2(vec2 p){ return textureLod(tNoise, p/32.0, 0.0).r; }
float fbmB(vec2 p){ return textureLod(tNoise, p/32.0, 0.0).g; }
vec3 permute3(vec3 x){return mod(((x*34.0)+1.0)*x,289.0);}
float snoise(vec2 v){const vec4 C=vec4(0.211324865405187,0.366025403784439,-0.577350269189626,0.024390243902439);
vec2 i=floor(v+dot(v,C.yy));vec2 x0=v-i+dot(i,C.xx);vec2 i1=(x0.x>x0.y)?vec2(1.0,0.0):vec2(0.0,1.0);
vec4 x12=x0.xyxy+C.xxzz;x12.xy-=i1;i=mod(i,289.0);
vec3 p=permute3(permute3(i.y+vec3(0.0,i1.y,1.0))+i.x+vec3(0.0,i1.x,1.0));
vec3 m=max(0.5-vec3(dot(x0,x0),dot(x12.xy,x12.xy),dot(x12.zw,x12.zw)),0.0);m=m*m;m=m*m;
vec3 x=2.0*fract(p*C.www)-1.0;vec3 h=abs(x)-0.5;vec3 ox=floor(x+0.5);vec3 a0=x-ox;
m*=1.79284291400159-0.85373472095314*(a0*a0+h*h);
vec3 g;g.x=a0.x*x0.x+h.x*x0.y;g.yz=a0.yz*x12.xz+h.yz*x12.yw;return 130.0*dot(m,g);}
`;

// Samples the baked height texture (R32F, 1 m grid) with manual bilinear filtering.
export const GLSL_HEIGHT = /* glsl */`
precision highp sampler2D;
uniform sampler2D tHeight; uniform float uHalf; uniform float uN;
float heightAt(vec2 w){ vec2 g=clamp(w+uHalf,vec2(0.0),vec2(uN-1.001)); ivec2 i=ivec2(floor(g)); vec2 f=fract(g);
  float a=texelFetch(tHeight,i,0).r,b=texelFetch(tHeight,i+ivec2(1,0),0).r,c=texelFetch(tHeight,i+ivec2(0,1),0).r,d=texelFetch(tHeight,i+ivec2(1,1),0).r;
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
`;
