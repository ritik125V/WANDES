// Long-session check, in the page (/?test&q=medium): travels round the valley again and again with the hour and the
// weather changing, and notes after each lap what should stay level: geometries, textures, shader programs, scene
// objects, page elements, event listeners and script memory. In the console:
//   eval(await (await fetch('/team/tools/soak.js?raw')).text()); wlSoak(8)   // laps; then read wlSoak.rows
window.wlSoak = async (laps = 8, stay = 1200) => {
  const w = window.__wl, rows = wlSoak.rows = [], z = ms => new Promise(r => setTimeout(r, ms)), kinds = ['fair', 'rain', 'cloudy', 'storm', 'fog', 'snow'], stops = [0, 1, 2, 3, 4, 7, 8, 9, 10]; wlSoak.done = false;
  for (let l = 0; l < laps; l++) {
    for (let i = 0; i < stops.length; i++) { w.travel(stops[i]); w.setTime((l * 5 + i * 2.7) % 24); try { w.setWeather(kinds[(l + i) % kinds.length], 0); } catch (e) { /* a kind this build does not have */ } await z(stay); }
    w.setTime(11); w.setWeather('fair', 0); w.travel(0); await z(2500);
    let objects = 0; w.scene.traverse(() => objects++); const m = w.renderer.info;
    rows.push({ lap: l + 1, geo: m.memory.geometries, tex: m.memory.textures, prog: m.programs.length, objects, dom: document.getElementsByTagName('*').length, heapMB: Math.round((performance.memory?.usedJSHeapSize || 0) / 1048576), people: w.people.live });
  }
  wlSoak.done = true; return rows;
};
