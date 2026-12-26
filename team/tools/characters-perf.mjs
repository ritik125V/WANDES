// What the characters' own manner costs, one preset at a time (Q=low ...): time for each body at each distance, and the frame
// with and without it, the three standing and moving close by. Alone on the machine, or the figures mean nothing.
//   Q=high node team/tools/drive.mjs team/tools/characters-perf.mjs --url "http://localhost:5173/?test&q=high" --size 1920x1080 --gpu-hidden
export default async ({ ev, sleep, log }) => {
  for (let i = 0; i < 150 && !(await ev('!!window.__wl')); i++) await sleep(300); await sleep(3500);
  await ev(`(async()=>{__wl.setWeather('clear',0);__wl.setTime(11);window.F=await(await __wl.family()).stage(__wl);__wl.cam.dist=4.5;__wl.cam.yaw=__wl.player.yaw+0.2;__wl.gov.rest?.();})()`); for (let i = 0; i < 60 && !(await ev('!!(F.wife.body&&F.daughter.body)')); i++) await sleep(300); await sleep(3000);
  // one body, many times over: the browser's clock is too coarse for one
  const us = await ev(`(()=>{const o={};/* a two-handed gesture close by, close by, to 26 m, to 55 m */const S=l=>({speed:1.3,ground:true,seated:false,busy:0,talk:0.5,still:false,effort:0,noFeet:false,level:l,watch:false,context:{rain:0,cold:0}});for(const w of ['wife','daughter']){const b=F.be(w);o[w]=[];for(const l of ['g',0,1,2]){const s=S(l==='g'?0:l),N=3000;b.g=null;b.fidT=1e9;if(l==='g')b.gesture('claspHands');const run=()=>{const t=performance.now();for(let i=0;i<N;i++){b.before();if(b.g)b.g.t=1;b.apply(0.004,s);}return (performance.now()-t)/N*1000;};run();o[w].push(+Math.min(run(),run(),run()).toFixed(1));b.before();b.g=null;}}return JSON.stringify(o)})()`);
  // the frame, by turns: with, without, with ... the middle of the differences
  if (process.env.ONLY) { log('PERF ' + process.env.Q + ' ' + us); return; }
  const q = async () => JSON.parse(await ev('__wl.bench(110).then(JSON.stringify)')), on = [], off = [];
  for (let i = 0; i < 5; i++) { await ev('__wl.BESTATS.on=true'); await sleep(120); on.push(await q()); await ev('__wl.BESTATS.on=false'); await sleep(120); off.push(await q()); } await ev('__wl.BESTATS.on=true');
  const mid = a => a.slice().sort((x, y) => x - y)[a.length >> 1], calls = on[4].calls; await ev('F.end()'); await sleep(1200); const none = [await q(), await q(), await q()];
  log('PERF ' + JSON.stringify({ q: process.env.Q, us: JSON.parse(us), on: mid(on.map(x => x.avg)), off: mid(off.map(x => x.avg)), diffs: on.map((x, i) => +(x.avg - off[i].avg).toFixed(2)), p95on: mid(on.map(x => x.p95)), p95off: mid(off.map(x => x.p95)), without3: mid(none.map(x => x.avg)), calls, calls0: none[0].calls, size: await ev('[__wl.renderer.domElement.width,__wl.renderer.domElement.height].join("x")') }));
};
