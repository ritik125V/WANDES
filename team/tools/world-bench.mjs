// What the world costs as it is played, one preset at a time: three villages, the woods, a room of the cottage and a storm over the
// busiest square, with people, animals, weather and (where the version has them) the sounds in their places. No quality steps.
// Frame time as shown, the processor's part of it, and the part of that spent on sound. Alone on the machine, or the figures mean nothing.
//   Q=high node team/tools/drive.mjs team/tools/world-bench.mjs --url "http://localhost:5173/?test&norung&q=high" --size 1600x900 --gpu-hidden
const PLACES = [['Hollowford', 'pad:trailhead', 'clear'], ['Highmere', 'pad:flats', 'clear'], ['woods', 'travel:3', 'clear'], ['cottage', 'home', 'clear'], ['Alderwick', 'pad:chowk', 'clear'], ['storm', 'pad:chowk', 'storm']];
export default async ({ ev, sleep, log }) => {
  for (let i = 0; i < 150 && !(await ev('!!window.__wl')); i++) await sleep(300); await sleep(2500);
  const gpu = await ev(`(()=>{const g=__wl.renderer.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e.UNMASKED_RENDERER_WEBGL)})()`);
  await ev(`(()=>{const a=__wl.ambience;if(a?.initAudio){a.initAudio();a.A.ctx.resume()}})()`).catch(() => { });
  const rows = {};
  for (const [name, at, sky] of PLACES) {
    const ok = await ev(`(async()=>{const w=__wl,{land}=await import('/src/world/landscape.js'),[k,a]='${at}'.split(':');w.setWeather('${sky}',0);w.setTime(11);
      if(k==='travel')w.travel(+a);else if(k==='home'){const h=w.houses?.home;if(!h)return 0;const r=h.rooms[0],u=(r[0]+r[1])/2,v=(r[2]+r[3])/2,[x,z]=(await w.houseKit()).toWorld(h,u,v);w.teleport(x,z)}
      else{const p=land.hills.pads.find(p=>p.kind===a);w.teleport(p.x+Math.sin(p.yaw)*9,p.z+Math.cos(p.yaw)*9);w.cam.yaw=p.yaw}return 1})()`); if (!ok) continue;
    await sleep(5500); await ev('void __wl.prof()'); const f = JSON.parse(await ev(`(async()=>{const r=[];for(let i=0;i<3;i++)r.push(await __wl.bench(120));r.sort((a,b)=>a.avg-b.avg);return JSON.stringify(r[1])})()`)), p = JSON.parse(await ev('JSON.stringify(__wl.prof())'));
    rows[name] = { ms: f.avg, p95: f.p95, calls: f.calls, mtris: +(f.tris / 1e6).toFixed(2), cpu: +Object.values(p).reduce((s, x) => s + x[0], 0).toFixed(2), audio: p.audio, bodies: await ev('__wl.people.list.filter(m=>m.body).length'), sounds: await ev('__wl.spaceStats?.().playing??null') };
  }
  log('BENCH ' + JSON.stringify({ q: process.env.Q, gpu, size: await ev('[__wl.renderer.domElement.width,__wl.renderer.domElement.height].join("x")'), rows }));
};
