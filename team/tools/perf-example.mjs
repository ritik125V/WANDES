// Example: FPS and draw calls at each travel place.
//   npm run dev            (in another terminal)
//   node team/tools/drive.mjs team/tools/perf-example.mjs --gpu
export default async ({ ev, shot, sleep, log, frames }) => {
  await sleep(4000);
  const places = await ev('__wl.places.map(p => p.name)');
  for (let i = 0; i < places.length; i++) {
    await ev(`__wl.travel(${i}); 0`);
    await sleep(4000);                                   // let terrain, trees and shadows settle
    const f = await frames(240);
    const info = await ev('({ calls: __wl.renderer.info.render.calls, tris: __wl.renderer.info.render.triangles })');
    log(JSON.stringify({ place: places[i], ...f, ...info }));
    await shot(`perf-${i}`);
  }
};
