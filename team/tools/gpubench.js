// The controlled GPU benchmark, in the page: any version of the game with ?test&norung (it brings its own timer and
// clock, so an old build is measured exactly as a new one). Load it with fetch + eval, then: await wlGpu.run()
//   Fixed: canvas 1600 x 900 at pixel ratio 1 x the preset's own, camera, wanderer, hour, weather, the dice (seeded);
//   nobody about (people and animals are not drawn; measure them with { crowd: true }); no quality steps.
//   Each scene: 240 frames on a clock of exactly 1/60 s (so everything has settled the same way), then the clock stands
//   still, 30 frames of warm-up and `frames` measured. GPU time: a timer query from the start of the game's frame to the
//   end of its last pass (the lake's mirror and the shadow maps with it; the game's own F3 figure has only the last render).
(() => {
  const w = window.__wl, gl = w.renderer.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), T = ext && ext.TIME_ELAPSED_EXT;
  const real = performance.now.bind(performance), P = Object.getPrototypeOf(gl), z = ms => new Promise(r => setTimeout(r, ms));
  const own = { begin: P.beginQuery, end: P.endQuery, get: P.getQueryParameter };
  const S = { virt: real(), step: 1000 / 60, on: false, frames: [], live: [], free: [], cur: null, t0: 0, last: 0, wait: null, pose: null, gpuLast: 16 };
  // the clock and the dice
  performance.now = () => S.virt;
  const seed = n => { let a = n; Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  // the window: one size, whatever the browser's is
  for (const [k, v] of [['innerWidth', 1600], ['innerHeight', 900], ['devicePixelRatio', 1]]) Object.defineProperty(window, k, { get: () => v, configurable: true });
  dispatchEvent(new Event('resize')); const cv = w.renderer.domElement; cv.style.width = '1600px'; cv.style.height = '900px';
  // the frame: from renderer.info.reset() (its first line) to the game's own endQuery (after its last pass)
  const reset = w.renderer.info.reset.bind(w.renderer.info);
  w.renderer.info.reset = () => {
    reset(); S.virt += S.step; const n = real(); if (S.last) S.iv = n - S.last; S.last = n; S.t0 = n;
    while (S.live.length && own.get.call(gl, S.live[0].q, gl.QUERY_RESULT_AVAILABLE)) { const o = S.live.shift(); const bad = gl.getParameter(ext.GPU_DISJOINT_EXT); o.f.gpu = bad ? NaN : own.get.call(gl, o.q, gl.QUERY_RESULT) / 1e6; if (!bad) S.gpuLast = o.f.gpu; S.free.push(o.q); }
    S.f = { iv: S.iv, cpu: 0, gpu: NaN, calls: 0, tris: 0 };
    if (ext && !S.cur) { S.cur = S.free.pop() || gl.createQuery(); own.begin.call(gl, T, S.cur); }
  };
  gl.beginQuery = () => { }; gl.getQueryParameter = (q, p) => p === gl.QUERY_RESULT ? S.gpuLast * 1e6 : true;   // (the game's own timer is given the figure of ours)
  gl.endQuery = () => {
    if (S.cur) { own.end.call(gl, T); S.live.push({ q: S.cur, f: S.f }); S.cur = null; }
    if (S.shot) { const r = S.shot; S.shot = null; cv.toBlob(r); }   // (now, while the picture is still there)
    if (!S.f) return; S.f.cpu = real() - S.t0; S.f.calls = w.renderer.info.render.calls; S.f.tris = w.renderer.info.render.triangles;
    if (S.on) S.frames.push(S.f); S.n = (S.n || 0) + 1; if (S.wait && S.n >= S.wait.n) { const r = S.wait.r; S.wait = null; r(); }
  };
  const frames = n => new Promise(r => { S.wait = { n: (S.n || 0) + n, r }; });
  // the camera: wherever the game looks from, it ends here
  const cam = w.camera, look = cam.lookAt.bind(cam), at = { p: cam.position.clone(), l: cam.position.clone(), on: false };
  cam.lookAt = (...a) => { if (at.on) { cam.position.copy(at.p); look(at.l); } else look(...a); };
  const nobody = root => { if (root && !root.userData.wlGone) { root.userData.wlGone = true; let was = root.visible; Object.defineProperty(root, 'visible', { get: () => !wlGpu.empty && was, set(v) { was = v; }, configurable: true });   /* (the game's own hiding by distance still counts: until Phase 5 this forced every animal in the valley on in crowd runs) */ } };
  const clear = () => { for (const m of w.people.list) nobody(m.body?.root); for (const a of w.animals.list) nobody(a.root); };
  const q = (a, p) => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? +s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(2) : NaN; };
  const PLACES = {   // [travel index, hour, weather, camera: back, up, ahead (how far it looks), turn (rad)]
    'nainital-eve': [8, 17.6, 'clear', 7, 3, 30, 0], 'nainital-street': [8, 11, 'clear', 7, 3, 30, Math.PI], 'meadow': [0, 11, 'clear', 5, 2.2, 30, 0], 'forest': [3, 11, 'clear', 5, 2.2, 30, 0],
    'sankri': [9, 11, 'clear', 6, 2.6, 30, 0], 'meghtal-rain': [10, 21, 'rain', 6, 2.6, 30, 0], 'lake': [2, 15, 'clear', 5, 2.4, 40, 0], 'river': [1, 11, 'cloudy', 5, 2.4, 30, 0],
  };
  async function go(name, { settle = 240 } = {}) {
    const [i, tod, kind, back, up, ahead, turn] = PLACES[name], p = w.player.pos; at.on = false; seed(1234 + i); S.step = 1000 / 60; window.__wlHold = true;
    if (w.perf) w.perf.on = false; w.setWeather(kind, 0); w.setTime(tod); w.travel(i); w.setTime(tod);
    const yaw = w.player.yaw + turn, dx = Math.sin(yaw), dz = Math.cos(yaw), cx = p.x - dx * back, cz = p.z - dz * back;
    at.p.set(cx, Math.max(w.hAt(cx, cz), p.y - 0.5) + up, cz); at.l.set(p.x + dx * ahead, p.y + 1.6, p.z + dz * ahead); at.on = true;
    for (let k = 0; k < settle; k += 20) { clear(); await frames(20); } w.setTime(tod); clear(); S.step = 0.001; await frames(30);
  }
  async function measure(n = 150) { S.frames = []; S.on = true; const a = Date.now(); await frames(n); S.on = false; await frames(8); const f = S.frames, iv = f.map(o => o.iv), g = f.map(o => o.gpu), c = f.map(o => o.cpu);
    return { gpu: q(g, 0.5), gpu95: q(g, 0.95), frame: q(iv, 0.5), f95: q(iv, 0.95), f99: q(iv, 0.99), fps: +(1000 / (iv.reduce((x, y) => x + y) / iv.length)).toFixed(1), low: +(1000 / q(iv, 0.99)).toFixed(1), cpu: q(c, 0.5), calls: q(f.map(o => o.calls), 0.5), tris: +(q(f.map(o => o.tris), 0.5) / 1e6).toFixed(2), timed: g.filter(Number.isFinite).length, from: a, to: Date.now() }; }
  window.wlGpu = { empty: true, PLACES, S, go, measure, frames, rows: {}, done: false, size: () => [gl.drawingBufferWidth, gl.drawingBufferHeight],
    async run(names = Object.keys(PLACES), o = {}) { this.done = false; this.empty = !o.crowd; this.rows = {}; for (const n of names) { await go(n, o); this.rows[n] = await measure(o.frames || 150); } this.done = true; return this.rows; },
    // the picture as drawn now (a PNG), to compare two builds pixel by pixel
    shot: () => new Promise(r => { S.shot = r; }),
    // what a thing costs here: on, off, on, off... , each `n` frames, the middle of the differences (and how far apart they lie)
    async ab(off, on, { n = 45, rep = 4 } = {}) { const d = []; let base = 0; for (let i = 0; i < rep; i++) { await frames(8); const A = await measure(n); off(); await frames(8); const B = await measure(n); on(); d.push(A.gpu - B.gpu); base = A.gpu; } d.sort((x, y) => x - y); return { ms: +((d[(rep - 1) >> 1] + d[rep >> 1]) / 2).toFixed(2), lo: d[0].toFixed(2), hi: d[rep - 1].toFixed(2), of: base }; },
    // what each part costs in one scene: taken out whole (picture and shadows), and its shadows alone
    async split(name, o = {}) {
      const KEEP = ['terrain', 'trees-far', 'trees-mid', 'trees-near', 'rocks', 'cards-meadow', 'cards-garden', 'plants3d', 'houses', 'beds', 'jeeps', 'river', 'lake', 'weather', 'sky', 'clouds'];
      await go(name, o); const R = w.renderer, out = { base: await measure(80) }, groups = {};
      w.scene.traverse(m => { if (!(m.isMesh || m.isPoints || m.isLine || m.isSprite)) return; let k = m.name, p = m; while (!k && p.parent && p.parent !== w.scene) { p = p.parent; k = p.name; } (groups[KEEP.includes(k) ? k : 'other'] ||= []).push(m); });
      const part = (f) => { const was = f.map(m => m.layers.mask); return [() => f.forEach(m => { m.layers.mask = 0; }), () => f.forEach((m, i) => { m.layers.mask = was[i]; })]; };
      const cast = (f) => { const c = f.filter(m => m.castShadow); return c.length ? [() => c.forEach(m => { m.castShadow = false; }), () => c.forEach(m => { m.castShadow = true; })] : null; };
      const passes = w.post.composer.passes;
      out.shadows = await wlGpu.ab(() => { R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = false; }, () => { R.shadowMap.autoUpdate = true; }, o);
      const pe = passes.map(p => p.enabled), rs = passes.map(p => p.renderToScreen);
      out.post = await wlGpu.ab(() => { passes.forEach((p, i) => { p.enabled = i === 0; p.renderToScreen = i === 0; }); }, () => passes.forEach((p, i) => { p.enabled = pe[i]; p.renderToScreen = rs[i]; }), o);
      for (const k in groups) {
        // (only what is being drawn, by the count of draws it takes away)
        const [off, on] = part(groups[k]); const a = S.frames.at(-1)?.calls; off(); await frames(4); const c = S.f.calls, t = S.f.tris; on(); await frames(4); const dc = S.f.calls - c, dt = (S.f.tris - t) / 1e6; if (dc < 1 && dt < 0.005) continue;
        const r = await wlGpu.ab(off, on, o); out[k] = { ...r, calls: dc, tris: +dt.toFixed(2) };
        const cs = cast(groups[k]); if (cs && r.ms > 0.8) out[k].shadow = (await wlGpu.ab(...cs, o)).ms;
      }
      return out;
    },
    text() { return Object.entries(this.rows).map(([k, r]) => `${k}: gpu ${r.gpu}/${r.gpu95} frame ${r.frame}/${r.f95}/${r.f99} fps ${r.fps} low ${r.low} cpu ${r.cpu} calls ${r.calls} tris ${r.tris}`).join('\n'); } };
})();
