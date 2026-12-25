// F3: what the game is doing with its time. Nothing of it exists until it is first opened, and while it is closed the
// frame loop only stores three numbers a frame (into fixed arrays: no garbage).
import { $ } from './hud.js';

const N = 600, ft = new Float32Array(N), ct = new Float32Array(N), gt = new Float32Array(N); let n = 0;
export const perf = {
  on: false, log: [],
  add(frame, cpu, gpu) { const i = n++ % N; ft[i] = frame * 1000; ct[i] = cpu; gt[i] = gpu; },
  note(s) { perf.log.push(s); if (perf.log.length > 5) perf.log.shift(); },
  toggle(v = !perf.on) { perf.on = v; $('stats').classList.toggle('on', v); acc = 9; memT = 9; },
};
const sorted = new Float32Array(N);
// over the last `m` frames: average and 1% low rates, the worst frame, and how many took over twice the middle one
export function frameStats(m = N) {
  const k = Math.min(n, m); if (!k) return { fps: 0, low: 0, worst: 0, spikes: 0, cpu: 0, gpu: 0, p50: 0, p95: 0 };
  let s = 0, c = 0, g = 0; for (let j = 0; j < k; j++) { const i = (n - 1 - j) % N; s += sorted[j] = ft[i]; c += ct[i]; g += gt[i]; }
  const a = sorted.subarray(0, k).sort(), mid = a[k >> 1]; let sp = 0; for (let j = k - 1; j >= 0 && a[j] > mid * 2; j--) sp++;
  return { fps: 1000 * k / s, low: 1000 / a[Math.min(k - 1, Math.floor(k * 0.99))], worst: a[k - 1], spikes: sp, cpu: c / k, gpu: g / k, p50: mid, p95: a[Math.floor(k * 0.95)] };
}
// bytes on the graphics chip, as near as the page can tell: every buffer and picture the scene uses
export function resourceMemory(scene, targets = []) {
  const seen = new Set(); let geo = 0, tex = 0;
  const picture = t => {
    if (!t?.isTexture || seen.has(t)) return; seen.add(t);
    if (t.mipmaps?.length && t.mipmaps[0]?.data) { for (const m of t.mipmaps) tex += m.data.byteLength; return; }
    const im = t.image; if (!im) return; const w = im.width || im.videoWidth || 0, h = im.height || 0, d = im.depth || (Array.isArray(im) ? im.length : 1);
    tex += w * h * d * (t.type === 1016 ? 8 : t.type === 1015 ? 16 : 4) * (t.generateMipmaps ? 1.33 : 1);
  };
  scene.traverse(o => {
    const g = o.geometry; if (g && !seen.has(g)) { seen.add(g); for (const a of [...Object.values(g.attributes), g.index]) { const b = a?.isInterleavedBufferAttribute ? a.data : a; if (b && !seen.has(b)) { seen.add(b); geo += b.array?.byteLength || 0; } } }   // (each buffer once: bodies of one kind share theirs)
    if (o.instanceMatrix) geo += o.instanceMatrix.array.byteLength;
    if (o.skeleton) picture(o.skeleton.boneTexture);
    for (const m of o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []) { if (seen.has(m)) continue; seen.add(m); for (const k in m) if (m[k]?.isTexture) picture(m[k]); for (const k in m.uniforms || {}) picture(m.uniforms[k].value); }
    if (o.shadow?.map) { const s = o.shadow.mapSize; tex += s.x * s.y * 4; }
  });
  for (const t of targets) if (t) tex += t.width * t.height * 8;
  return { geo, tex };
}
let acc = 0, memT = 0, mem = null, box = null, cv = null, tx = null;
// info(): the lines only the game knows (preset, counts, decisions); goal: the frame's budget in ms
export function drawPerf(dt, { goal, info, scene, targets }) {
  if (!perf.on) return;
  acc += dt; memT += dt; if (acc < 0.25) return; acc = 0;
  if (!box) { box = $('stats'); box.textContent = ''; cv = document.createElement('canvas'); cv.width = 300; cv.height = 64; cv.style.cssText = 'display:block;margin-bottom:6px;background:rgba(0,0,0,.45);border-radius:4px'; tx = document.createElement('div'); box.append(cv, tx); }
  if (memT > 5) { memT = 0; mem = resourceMemory(scene, targets); }
  const x = cv.getContext('2d'), H = 64, k = H / (goal * 2.5); x.clearRect(0, 0, 300, H);
  for (let j = 0; j < 300 && j < n; j++) { const i = (n - 1 - j) % N, f = ft[i]; x.fillStyle = f > goal * 1.9 ? '#ff5a4a' : f > goal * 1.2 ? '#ffc04a' : '#5ad08a'; x.fillRect(299 - j, H - f * k, 1, f * k); }
  x.strokeStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.moveTo(0, H - goal * k); x.lineTo(300, H - goal * k); x.stroke();
  const s = frameStats(300), l = frameStats(), MB = v => (v / 1048576).toFixed(0), h = performance.memory;
  tx.textContent = `${s.fps.toFixed(0)} fps  1% low ${l.low.toFixed(0)}  worst ${l.worst.toFixed(0)} ms  spikes ${l.spikes}/${Math.min(n, N)}
frame ${s.p50.toFixed(1)} ms (budget ${goal.toFixed(1)})  CPU ${s.cpu.toFixed(1)}  GPU ${s.gpu ? s.gpu.toFixed(1) : '?'}
${info()}
memory: textures ~${MB(mem.tex)} MB  meshes ~${MB(mem.geo)} MB${h ? `  script ${MB(h.usedJSHeapSize)} MB` : ''}${perf.log.length ? '\n' + perf.log.join('\n') : ''}`;
}
