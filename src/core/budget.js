// Frame budget: GPU frame timing and a per-system cost check against fixed budgets.
// Budgets are set on the mid tier (Intel Iris Xe, Medium preset, about 900p render):
// 60 fps = 16.6 ms in all. Higher presets add quality on top, but these are the limits every
// system has to fit on the default hardware.

export const BUDGET = {
  ground: 2.5,             // terrain
  vegetation: 2.0,         // grass and flower cards, 3D plants
  'trees & props': 3.0,    // trees at every distance, rocks (later houses, temples)
  water: 1.0,              // river, lake, lake reflection
  shadows: 2.0,            // all shadow cascades
  'sky & weather': 1.5,    // sky, clouds (later rain, fog)
  post: 2.0,               // ambient occlusion, bloom, sun rays, tone mapping, anti-aliasing
  other: 0.5,              // character, butterflies and birds
};
export const FRAME_MS = 16.6;

// which scene objects (by .name, see the world builders) belong to which budget group
const GROUPS = {
  ground: ['terrain'],
  vegetation: ['cards-meadow', 'cards-garden', 'plants3d'],
  'trees & props': ['trees-near', 'trees-mid', 'trees-far', 'rocks'],
  water: ['lake', 'river'],
  'sky & weather': ['sky', 'clouds', 'weather'],
  other: ['fauna', 'character', 'animals', 'houses'],
};

// GPU time of whole frames, measured with timer queries where the browser offers them
// (Chrome and Edge on desktop do); results arrive a few frames late and are smoothed
export function gpuTimer(renderer) {
  const gl = renderer.getContext();
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const t = { ok: !!ext, ms: 0, last: 0, samples: [] };
  if (!ext) return Object.assign(t, { begin() {}, end() {} });
  const free = [], live = [];
  let cur = null;
  t.begin = () => {
    // collect finished queries (oldest first)
    while (live.length) {
      const q = live[0];
      if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break;
      live.shift();
      // skip disjoint results and outliers like the first frames' shader compiles
      if (!gl.getParameter(ext.GPU_DISJOINT_EXT) && gl.getQueryParameter(q, gl.QUERY_RESULT) < 5e8) {
        const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
        t.last = ms; t.ms = t.ms ? t.ms + (ms - t.ms) * 0.1 : ms;
        t.samples.push(ms); if (t.samples.length > 240) t.samples.shift();
      }
      free.push(q);
    }
    if (live.length > 6) return;              // the GPU is far behind: skip timing this frame
    cur = free.pop() || gl.createQuery();
    gl.beginQuery(ext.TIME_ELAPSED_EXT, cur);
  };
  t.end = () => { if (!cur) return; gl.endQuery(ext.TIME_ELAPSED_EXT); live.push(cur); cur = null; };
  return t;
}

const nextFrame = () => new Promise(r => requestAnimationFrame(r));
const wait = async n => { for (let i = 0; i < n; i++) await nextFrame(); };

// Measures what each system costs right now, by switching it off for a moment and timing
// the difference. Uses GPU time when available (not capped by the screen's refresh rate),
// otherwise frame time. Takes a few seconds; the scene flickers while it runs.
export async function measureBudget({ scene, renderer, post, timer, frames = 40 }) {
  const useGpu = timer.ok;
  const sample = async () => {
    await wait(6);                               // let queued GPU results for the old state drain
    if (useGpu) { timer.samples.length = 0; await wait(frames); const s = timer.samples.slice().sort((a, b) => a - b); return s[s.length >> 1] || 0; }
    const ts = []; let last = performance.now();
    for (let i = 0; i < frames; i++) { await nextFrame(); const n = performance.now(); ts.push(n - last); last = n; }
    ts.sort((a, b) => a - b); return ts[ts.length >> 1];
  };
  const mats = names => {
    const s = new Set();
    scene.traverse(o => { if (o.material && (names.includes(o.name) || (o.parent && names.includes(o.parent.name)))) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => s.add(m)); });
    return [...s];
  };
  // each toggle: [switch off, switch back on]
  const toggles = {};
  for (const [g, names] of Object.entries(GROUPS)) {
    let ms = [];
    toggles[g] = [() => { ms = mats(names); ms.forEach(m => { m.userData.bPrev = m.visible; m.visible = false; }); }, () => ms.forEach(m => { m.visible = m.userData.bPrev ?? true; })];
  }
  toggles.shadows = [() => { renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false; }, () => { renderer.shadowMap.autoUpdate = true; }];
  let pe = [], rts = [];
  toggles.post = [() => {
    const p = post.composer.passes; pe = p.map(x => x.enabled); rts = p.map(x => x.renderToScreen);
    p.forEach((x, i) => { if (i > 0) x.enabled = false; x.renderToScreen = false; }); p[0].renderToScreen = true;
  }, () => { post.composer.passes.forEach((x, i) => { x.enabled = pe[i]; x.renderToScreen = rts[i]; }); }];

  const out = { gpu: useGpu, total: await sample(), groups: {} };
  for (const [g, [off, on]] of Object.entries(toggles)) {
    const a = await sample(); off(); const b = await sample(); on(); const c = await sample();
    const ms = Math.max(0, (a + c) / 2 - b);
    out.groups[g] = { ms: +ms.toFixed(2), budget: BUDGET[g], over: ms > BUDGET[g] };
  }
  const known = Object.values(out.groups).reduce((s, x) => s + x.ms, 0);
  out.total = +out.total.toFixed(2);
  out.rest = +Math.max(0, out.total - known).toFixed(2);     // CPU-side waits, clears, things not grouped
  return out;
}

export function formatBudget(r) {
  const rows = Object.entries(r.groups).map(([g, x]) => `${x.over ? '!' : ' '} ${g.padEnd(14)} ${x.ms.toFixed(1).padStart(5)} / ${x.budget.toFixed(1)} ms`);
  return `${r.gpu ? 'GPU' : 'frame'} ${r.total.toFixed(1)} ms (budget ${FRAME_MS})\n${rows.join('\n')}\n  rest           ${r.rest.toFixed(1).padStart(5)} ms`;
}
