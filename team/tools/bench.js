// Paste in the console of /?test&q=medium&norung (or load with fetch + eval): the same six places, the same way each time.
// GPU ms (median of 90 frames), processor ms a frame, draw calls and triangles. await wlBench()
window.wlBench = async (list = [[8, 17.6], [0, 11], [3, 11], [9, 11], [10, 21, 'rain'], [8, 11]]) => {
  const out = [];
  for (const [i, tod, kind = 'clear'] of list) {
    __wl.setWeather(kind, 0); __wl.setTime(tod); __wl.travel(i); await new Promise(r => setTimeout(r, 6000));
    let calls = 0, k = 0; const g = []; __wl.prof();
    await new Promise(res => { const f = () => { calls += __wl.renderer.info.render.calls; g.push(__wl.gpu().ms); if (++k < 90) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
    g.sort((a, b) => a - b); const p = __wl.prof(); let cpu = 0; for (const x in p) cpu += p[x][0];
    out.push(`${i}@${tod} gpu ${g[45]} cpu ${cpu.toFixed(1)} render ${p.render?.[0]} calls ${(calls / 90).toFixed(0)} tris ${(__wl.renderer.info.render.triangles / 1e6).toFixed(2)}`);
  }
  return out.join('\n');
};
