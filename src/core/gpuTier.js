// Picks the starting graphics preset by timing the GPU, not by guessing from its name.
// A fixed fragment workload (texture fetches plus maths, roughly what the ground and
// foliage shaders do per pixel) is drawn on a separate offscreen canvas before the world
// loads. The result is cached per GPU, so it runs once (about 0.4-0.7 s).

const KEY = 'wl-gputier';
const W = 1920, H = 1080;
// milliseconds for one workload draw at 1920x1080. Measured: RTX 3050 laptop 1.05-1.15 ms,
// Intel Iris Xe 1.75-2.2 ms. UHD 620-class chips are about 3x slower than Iris Xe (Low);
// an RTX 3060 desktop or better is under ~0.6 ms (Ultra).
export const THRESH = { ultra: 0.6, high: 1.45, medium: 3.6 };

const VS = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
const FS = `#version 300 es
precision highp float;
uniform sampler2D t; uniform float k; out vec4 o;
void main(){
  vec2 uv = gl_FragCoord.xy / vec2(${W}.0, ${H}.0);
  vec4 a = vec4(0.0);
  // scattered reads over a large texture (memory bandwidth, like the ground's texture layers)
  for (int i = 0; i < 16; i++) {
    float f = float(i);
    vec2 q = uv * (3.0 + f * 1.9) + vec2(sin(f * 1.7 + k), cos(f * 2.3)) + a.xy * 0.05;
    a += texture(t, q);
  }
  // plus lighting-style maths (shader core throughput)
  vec3 n = normalize(a.xyz - 0.5);
  for (int i = 0; i < 12; i++) { float f = float(i); n = normalize(n + 0.3 * vec3(sin(f + n.y * 4.0), cos(f * 1.3 + n.z * 3.0), sin(f * 0.7 + n.x * 5.0))); a.w += pow(max(dot(n, vec3(0.6, 0.7, 0.3)), 0.0), 8.0); }
  o = a / 16.0;
}`;

function measure() {
  const c = document.createElement('canvas'); c.width = c.height = 1;
  const gl = c.getContext('webgl2', { antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  // noise texture with mipmaps, so fetches behave like real material textures
  const N = 2048, px = new Uint8Array(N * N * 4);
  let s = 1234567; for (let i = 0; i < px.length; i++) { s = (s * 1103515245 + 12345) >>> 0; px[i] = s >>> 24; }
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
  gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const rt = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, rt);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, W, H);
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, rt, 0);
  gl.viewport(0, 0, W, H); gl.useProgram(pr);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.uniform1i(gl.getUniformLocation(pr, 't'), 0);
  const uk = gl.getUniformLocation(pr, 'k'), one = new Float32Array(4);
  const run = n => { for (let i = 0; i < n; i++) { gl.uniform1f(uk, i * 0.1); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, one); };
  run(3);                                            // shader compile
  // laptop GPUs idle at low clocks and need a moment of load to ramp up (an RTX 3050 measured
  // 2x slower without this): keep it busy for about 250 ms first
  const warm = performance.now();
  while (performance.now() - warm < 250) run(4);
  // double the batch until it takes long enough to time reliably, then keep the best of 4 runs
  let n = 2, dt = 0;
  while (n < 512) { const t0 = performance.now(); run(n); dt = performance.now() - t0; if (dt >= 30) break; n *= 2; }
  let best = dt / n;
  for (let i = 0; i < 3; i++) { const t0 = performance.now(); run(n); best = Math.min(best, (performance.now() - t0) / n); }
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return best;
}

export function tierFromMs(ms) {
  if (ms == null || !isFinite(ms)) return null;
  // (more than twice Low's limit: an old or very slow chip, Lowest)
  return ms <= THRESH.ultra ? 'ultra' : ms <= THRESH.high ? 'high' : ms <= THRESH.medium ? 'medium' : ms <= THRESH.medium * 2 ? 'low' : 'lowest';
}

// { ms, tier }; cached per GPU name, re-measured when the GPU changes or `force` is set
export function gpuTier(gpu, force = false) {
  try {
    const c = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!force && c && c.gpu === gpu && c.v === 2) return c;
  } catch (e) { /* storage blocked */ }
  let ms = null; try { ms = measure(); } catch (e) { ms = null; }
  const r = { v: 2, gpu, ms: ms && +ms.toFixed(3), tier: tierFromMs(ms) };
  try { localStorage.setItem(KEY, JSON.stringify(r)); } catch (e) { /* ignore */ }
  return r;
}
