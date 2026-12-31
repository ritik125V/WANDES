// Temporal anti-aliasing (realism step 5). Each frame the camera is moved by a fraction of a pixel (Halton 2,3
// pattern, 8 frames). The pass blends the new frame with the last result, reprojected by depth to where that
// point was in the last frame. Over a few frames that is many samples per pixel: thin things like pine needles,
// grass, wires and railings stop shimmering. Ghosting is held off by clamping the history to the colour range of
// the new frame's 3×3 neighbourhood (in YCoCg), and by trusting the history less where things move fast. The copy
// to the screen sharpens a little (contrast-adaptive, after AMD's CAS) to win back the softness, more when the
// governor draws fewer pixels than the screen has.
// Drawn smaller than it is shown (`up` in the settings): the history is kept at the size of the canvas, and each new frame,
// moved by its own part of a pixel, fills in other points of it: the picture is put together sharp from several small ones,
// as FSR 2 and the upscalers of the big engines do. Drawing three quarters of each side is a little over half the pixels.
// It runs on the finished picture (after tone mapping and grade), in place of SMAA, FXAA or MSAA.
import * as THREE from 'three';
import { Pass } from 'postprocessing';

const VS = /* glsl */`varying vec2 vUv; void main(){ vUv=position.xy*0.5+0.5; gl_Position=vec4(position.xy,1.0,1.0); }`;

const RESOLVE = /* glsl */`
uniform sampler2D tColor; uniform sampler2D tHistory; uniform sampler2D tDepth;
uniform mat4 uInvViewProj; uniform mat4 uPrevViewProj; uniform vec2 uTexel; uniform vec2 uJitter; uniform float uReset;
uniform mat4 uMovInv; uniform mat4 uMovBack; uniform vec3 uMovLo; uniform vec3 uMovHi; uniform float uMov;
varying vec2 vUv;
vec3 toY(vec3 c){ return vec3(0.25*c.r+0.5*c.g+0.25*c.b, 0.5*c.r-0.5*c.b, -0.25*c.r+0.5*c.g-0.25*c.b); }
vec3 fromY(vec3 y){ return vec3(y.x+y.y-y.z, y.x+y.z, y.x-y.y-y.z); }
uniform float uUp; uniform vec2 uIn;
void main(){
  vec2 pin = vUv * uIn - uJitter;   // (where this point of the canvas lies in the small frame, its jitter taken off)
  ivec2 ip = uUp > 0.5 ? ivec2(floor(pin)) : ivec2(gl_FragCoord.xy), lim = textureSize(tColor, 0) - 1; ip = clamp(ip, ivec2(0), lim);
  vec3 cur = texelFetch(tColor, ip, 0).rgb;
  // the colour range around this pixel, and the nearest depth in it (so edges reproject with the thing in front)
  // (unfiltered reads; depth on the cross only)
  vec3 m1 = vec3(0.0), m2 = vec3(0.0), fs = vec3(0.0); float dMin = 1.0, fw = 0.0, near = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    ivec2 q = clamp(ip + ivec2(x, y), ivec2(0), lim);
    vec3 c = toY(texelFetch(tColor, q, 0).rgb); m1 += c; m2 += c * c;
    if (uUp > 0.5) { vec2 o = vec2(q) + 0.5 - pin; float w = exp(-2.3 * dot(o, o)); fs += c * w; fw += w; near = max(near, w); }
    if (x == 0 || y == 0) dMin = min(dMin, texelFetch(tDepth, q, 0).r);
  }
  m1 /= 9.0; vec3 sd = sqrt(max(m2 / 9.0 - m1 * m1, 0.0));
  if (uUp > 0.5) cur = fromY(fs / fw);
  // where this point was last frame
  vec4 wp = uInvViewProj * vec4((uUp > 0.5 ? pin / uIn : vUv) * 2.0 - 1.0, dMin * 2.0 - 1.0, 1.0); wp /= wp.w;
  // (on the thing being driven, ridden or walked: it moved since the last frame too. Taken for still ground, its highlights
  // were mixed with the wrong place each frame, and flickered)
  if (uMov > 0.5) { vec3 l = (uMovInv * wp).xyz; if (all(greaterThan(l, uMovLo)) && all(lessThan(l, uMovHi))) wp = uMovBack * wp; }
  vec4 pc = uPrevViewProj * wp; vec2 prev = pc.xy / pc.w * 0.5 + 0.5;
  // (this frame's jittered inverse and last frame's unjittered view: the jitter is undone by the lookup itself)
  bool off = uReset > 0.5 || any(lessThan(prev, vec2(0.0))) || any(greaterThan(prev, vec2(1.0)));
  if (off) { gl_FragColor = vec4(cur, 1.0); return; }
  vec3 his = toY(texture2D(tHistory, prev).rgb);
  // clip the history toward the neighbourhood mean (variance clipping: tighter than a min/max box)
  vec3 lo = m1 - 1.25 * sd, hi = m1 + 1.25 * sd, ctr = 0.5 * (lo + hi), ext = 0.5 * (hi - lo) + 1e-4;
  vec3 v = his - ctr, a = abs(v / ext); float mx = max(a.x, max(a.y, a.z));
  if (mx > 1.0) his = ctr + v / mx;
  // how much to trust it: less where the picture slid far (fast turns, things going by)
  float px = length((vUv - prev) / uTexel);
  float keep = mix(0.9, 0.75, clamp(px / 24.0, 0.0, 1.0));
  if (uUp > 0.5) keep = 1.0 - (1.0 - keep) * mix(0.35, 1.25, near * near);   // (a frame with no point near this one says little about it)
  gl_FragColor = vec4(max(fromY(mix(toY(cur), his, keep)), 0.0), 1.0);
}`;

const SHARPEN = /* glsl */`
uniform sampler2D tColor; uniform vec2 uTexel; uniform float uSharp;
varying vec2 vUv;
void main(){
  vec3 b = texture2D(tColor, vUv + vec2(0.0, -uTexel.y)).rgb, d = texture2D(tColor, vUv + vec2(-uTexel.x, 0.0)).rgb;
  vec3 e = texture2D(tColor, vUv).rgb, f = texture2D(tColor, vUv + vec2(uTexel.x, 0.0)).rgb, h = texture2D(tColor, vUv + vec2(0.0, uTexel.y)).rgb;
  vec3 mn = min(e, min(min(b, d), min(f, h))), mx = max(e, max(max(b, d), max(f, h)));
  // CAS: the sharpening weight from how much headroom the local contrast leaves
  vec3 amp = sqrt(clamp(min(mn, 1.0 - mx) / max(mx, 1e-4), 0.0, 1.0));
  vec3 w = -amp * mix(0.125, 0.2, uSharp);
  vec3 c = (e + (b + d + f + h) * w) / (1.0 + 4.0 * w);
  gl_FragColor = vec4(mix(e, clamp(c, 0.0, 1.0), step(0.001, uSharp)), 1.0);
  #include <colorspace_fragment>
}`;

const HALTON = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const SEQ = Array.from({ length: 16 }, (_, i) => [HALTON(i + 1, 2) - 0.5, HALTON(i + 1, 3) - 0.5]);

export const taa = { pass: null, on: false, sharp: 0.35, frame: 0, jx: 0, jy: 0, saved: [0, 0], applied: false };

// the one thing that moves with you: its place this frame and last, and the box (in its own space) it fills
export const mover = { on: false, id: null, now: new THREE.Matrix4(), was: new THREE.Matrix4(), lo: new THREE.Vector3(), hi: new THREE.Vector3() };
export function taaMover(id, matrix, lo, hi) {
  if (!id) { mover.on = false; mover.id = null; return; }
  if (mover.id === id) mover.was.copy(mover.now); else mover.was.copy(matrix);
  mover.id = id; mover.now.copy(matrix); mover.lo.set(...lo); mover.hi.set(...hi); mover.on = true;
}
export class TAAPass extends Pass {
  constructor(camera) {
    super('TAAPass');
    this.cam = camera; this.needsDepthTexture = true;
    this.hist = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }));
    this.idx = 0; this.reset = true;
    this.resolve = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: RESOLVE, depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: { tColor: { value: null }, tHistory: { value: null }, tDepth: { value: null }, uInvViewProj: { value: new THREE.Matrix4() }, uPrevViewProj: { value: new THREE.Matrix4() },
        uTexel: { value: new THREE.Vector2() }, uJitter: { value: new THREE.Vector2() }, uReset: { value: 1 },
        uUp: { value: 0 }, uIn: { value: new THREE.Vector2(1, 1) }, uMovInv: { value: new THREE.Matrix4() }, uMovBack: { value: new THREE.Matrix4() }, uMovLo: { value: new THREE.Vector3() }, uMovHi: { value: new THREE.Vector3() }, uMov: { value: 0 } } });
    this.sharpen = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: SHARPEN, depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: { tColor: { value: null }, uTexel: { value: new THREE.Vector2() }, uSharp: { value: taa.sharp } } });
    this.fullscreenMaterial = this.resolve;
    this.prevVP = new THREE.Matrix4(); this.vp = new THREE.Matrix4(); this.unj = new THREE.Matrix4();
    taa.pass = this;
  }
  setDepthTexture(t) { this.resolve.uniforms.tDepth.value = t; }
  setSize() { }   // (kept at the size it comes out at: render)
  render(renderer, inputBuffer, outputBuffer) {
    const iw = inputBuffer.width, ih = inputBuffer.height, el = renderer.domElement, up = this.renderToScreen && (iw < el.width || ih < el.height), w = up ? el.width : iw, h = up ? el.height : ih;
    if (this.hist[0].width !== w || this.hist[0].height !== h) { for (const t of this.hist) t.setSize(w, h); this.reset = true; }
    const R = this.resolve.uniforms, cam = this.cam;
    // the camera is jittered now (main.js, around the composer): its matrices are this frame's
    R.uInvViewProj.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
    R.uPrevViewProj.value.copy(this.prevVP);
    R.uUp.value = up ? 1 : 0; R.uIn.value.set(iw, ih); taa.up = up; R.uTexel.value.set(1 / w, 1 / h); R.uJitter.value.set(taa.applied ? taa.jx : 0, taa.applied ? taa.jy : 0); R.uReset.value = this.reset ? 1 : 0;
    R.tColor.value = inputBuffer.texture; R.tHistory.value = this.hist[this.idx].texture;
    if (mover.on && !taa.noMover) { R.uMov.value = 1; R.uMovInv.value.copy(mover.now).invert(); R.uMovBack.value.multiplyMatrices(mover.was, R.uMovInv.value); R.uMovLo.value.copy(mover.lo); R.uMovHi.value.copy(mover.hi); } else R.uMov.value = 0;
    const out = this.hist[1 - this.idx];
    this.fullscreenMaterial = this.resolve; renderer.setRenderTarget(out); renderer.render(this.scene, this.camera);
    // the copy out, sharpened (more when fewer pixels are drawn than the screen has)
    const S = this.sharpen.uniforms; S.tColor.value = out.texture; S.uTexel.value.set(1 / w, 1 / h);
    S.uSharp.value = Math.min(1, taa.sharp + Math.max(0, 1 - renderer.getPixelRatio() * iw / w / devicePixelRatio) * 0.8);
    this.fullscreenMaterial = this.sharpen; renderer.setRenderTarget(this.renderToScreen ? null : outputBuffer); renderer.render(this.scene, this.camera);
    this.idx = 1 - this.idx; this.reset = false;
    // this frame's view, without the jitter, for the next frame's lookup
    this.unj.copy(cam.projectionMatrix);
    if (taa.applied) { this.unj.elements[8] -= taa.dx; this.unj.elements[9] -= taa.dy; }
    this.prevVP.multiplyMatrices(this.unj, cam.matrixWorldInverse);
  }
  dispose() { for (const t of this.hist) t.dispose(); this.resolve.dispose(); this.sharpen.dispose(); super.dispose(); }
}

// around the composer's render: move the projection by a sub-pixel step, then put it back exactly
export function taaJitter(camera, w, h) {
  if (!taa.on || !taa.pass) return;
  const [x, y] = SEQ[taa.frame++ % (taa.up ? 16 : 8)];   // (more places in the pixel, the more there is to fill in)
  taa.jx = x; taa.jy = y; taa.dx = 2 * x / w; taa.dy = 2 * y / h;
  const e = camera.projectionMatrix.elements; taa.saved[0] = e[8]; taa.saved[1] = e[9];
  e[8] += taa.dx; e[9] += taa.dy; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); taa.applied = true;
}
export function taaUnjitter(camera) {
  if (!taa.applied) return;
  const e = camera.projectionMatrix.elements; e[8] = taa.saved[0]; e[9] = taa.saved[1];
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); taa.applied = false;
}
// a cut (teleport, view switch): drop the history
export function taaReset() { if (taa.pass) taa.pass.reset = true; }
