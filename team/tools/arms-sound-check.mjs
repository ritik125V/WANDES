// The recorded guns and engine, as they leave the game: loud enough, never cut off at the top, a far shot late by its
// distance, and the engine's note following the revs without a hole between one loop and the next.
//   node team/tools/drive.mjs team/tools/arms-sound-check.mjs --url "http://localhost:5173/?test&q=lowest" --gpu-hidden
export default async ({ ev, sleep, log }) => {
  for (let i = 0; i < 150 && !(await ev('!!window.__wl').catch(() => 0)); i++) await sleep(300); await sleep(500);
  const ok = (n, v, more = '') => log(`CHECK ${v ? 'ok  ' : 'FAIL'} ${n}  ${more}`), db = v => (20 * Math.log10(Math.max(v, 1e-9))).toFixed(1);
  await ev(`(async()=>{const w=__wl,M=w.ambience;w.setWeather('clear',0);w.setTime(13);M.initAudio();const A=M.A;await A.ctx.resume();window.AA=A;const own=f=>import(performance.getEntriesByType('resource').map(e=>e.name).filter(n=>n.includes('/src/audio/'+f)).pop());window.NAT=await own('nature.js');window.RC=await own('recorded.js');
    const u=URL.createObjectURL(new Blob(["registerProcessor('tape',class extends AudioWorkletProcessor{process(i){const a=i[0];if(a.length)this.port.postMessage([a[0].slice(),(a[1]||a[0]).slice()]);return true}})"],{type:'text/javascript'}));await A.ctx.audioWorklet.addModule(u);const sp=new AudioWorkletNode(A.ctx,'tape',{channelCount:2,channelCountMode:'explicit'}),k=A.ctx.createGain();k.gain.value=0;(A.out||A.master).connect(sp);sp.connect(k);k.connect(A.ctx.destination);let R=null;sp.port.onmessage=e=>R?.push(e.data);
    window.REC=async(s,go)=>{R=[];go?.();const n=s*A.ctx.sampleRate/128;while(R.length<n)await new Promise(q=>setTimeout(q,20));const q=R;R=null;const o=new Float32Array(q.length*128);q.forEach((b,i)=>{for(let j=0;j<128;j++)o[i*128+j]=Math.abs(b[0][j])>Math.abs(b[1][j])?b[0][j]:b[1][j]});return o};
    window.SUM=a=>{let p=0,s=0,at=0;for(const v of a){p=Math.max(p,Math.abs(v));s+=v*v}while(at<a.length&&Math.abs(a[at])<p*.3)at++;return{p,r:Math.sqrt(s/a.length),at:at/A.ctx.sampleRate}};
    A.nextBubble=1e9;A.music=false;A.sound=false;window.ON=f=>{A.sound=true;f();A.sound=false};   // (nothing of the world's own, only what the check makes)
    A.musicG.disconnect();A.open.disconnect();w.space.places.splice(0)})()`);
  for (let i = 0; i < 60 && !(await ev(`RC.hasTake('guns','rifle')&&!!RC.engineLoop('idle')`)); i++) await sleep(200);
  ok('every shot, working sound and loop has come', await ev(`['revolver','shotgun','rifle'].every(k=>RC.hasTake('guns',k)&&RC.hasTake('guns',k+'Far'))&&['revolverRound','shotgunShut','rifleBolt'].every(k=>RC.hasTake('works',k))&&['idle','cruise','pull','rough','start'].every(k=>RC.engineLoop(k))`));
  await sleep(700); const P = 'const p=__wl.player.pos;', still = await ev('REC(.5).then(SUM)'); log(`  quiet ${db(still.r)} dB`);
  // (the engine first: whoever the shots frighten is still running about, and heard, when they are done)
  await ev(`(()=>{${P}const M=__wl.ambience;AA.sound=true;M.engine(true,{x:p.x,y:p.y+.9,z:p.z+1});AA.sound=false;window.SET=(r,l,s)=>{clearInterval(window.iv);window.iv=setInterval(()=>M.engineSet(r,l,s,0,.05),30)}})()`); await sleep(2600); const L = [];
  for (const [rpm, load, sp] of [[830, 0, 0], [1000, .3, 2], [1150, 0, 4], [1300, .5, 4], [1500, 0, 6], [1700, .8, 8], [2000, .3, 11], [2200, .8, 15]]) {
    await ev(`SET(${rpm},${load},${sp})`); await sleep(650); const q = await ev(`REC(.8).then(a=>{const s=SUM(a),sr=AA.ctx.sampleRate,d=[];let y=0,c=1-Math.exp(-6.283*260/sr);for(let i=0;i<a.length;i++){y+=(a[i]-y)*c;if(i%8===0)d.push(y)}const r=sr/8,F=${rpm}/30,cor=l=>{let x=0,e=1e-9,f=1e-9;for(let i=0;i<d.length-l;i++){x+=d[i]*d[i+l];e+=d[i]*d[i];f+=d[i+l]*d[i+l]}return x/Math.sqrt(e*f)};let b=[-1,0];for(let l=r/(F*1.25)|0;l<=r/(F*.8);l++){const v=cor(l);if(v>b[0])b=[v,r/l]}return{...s,hz:b[1],v:b[0]}})`);
    L.push([rpm, q]); log(`  ${rpm} a minute: ${db(q.r)} dB, peak ${db(q.p)}, note ${q.hz.toFixed(1)} Hz of ${(rpm / 30).toFixed(1)} (${q.v.toFixed(2)})`);
  }
  ok('the engine follows the revs', L.filter(([r, q]) => Math.abs(q.hz * 30 / r - 1) < 0.08 && q.v > 0.25).length >= 6); ok('no hole and no leap between its loops', L.every(([, q], i) => q.p < 1.2 && (!i || Math.abs(20 * Math.log10(q.r / L[i - 1][1].r)) < 7)));
  await ev('clearInterval(window.iv);__wl.ambience.engine(false)'); await sleep(2200); const E = []; for (let i = 0; i < 5; i++) { E.push(await ev('REC(.3).then(a=>SUM(a).r)')); await sleep(300); } ok('switched off: silence', Math.min(...E) < 0.002, E.map(db).join(', ') + ' dB');
  for (const k of ['revolver', 'shotgun', 'rifle']) {
    const n = await ev(`(()=>{${P}return REC(1.2,()=>ON(()=>NAT.gunshot({x:p.x+1,y:p.y+1.4,z:p.z+1},1,'${k}'))).then(SUM)})()`); await sleep(1500); await ev('RC.rec.on=false'); const o = await ev(`(()=>{${P}return REC(1.2,()=>ON(()=>NAT.gunshot({x:p.x+1,y:p.y+1.4,z:p.z+1},1,'${k}'))).then(SUM)})()`); await ev('RC.rec.on=true'); await sleep(1500);
    const f = await ev(`(()=>{${P}return REC(1.8,()=>ON(()=>NAT.gunshot({x:p.x+240,y:p.y+1.4,z:p.z},1,'${k}'))).then(SUM)})()`); await sleep(1500);
    ok(`${k}: loud, and not cut off`, n.p > 0.3 && n.p < 1.05 && n.r > still.r * 8, `peak ${db(n.p)} dB, whole ${db(n.r)} dB (the made one: ${db(o.p)}, ${db(o.r)})`); ok(`${k}: 240 m off, quieter and 0.7 s late`, f.r < n.r * 0.6 && f.r > still.r * 1.5 && f.at > 0.6 && f.at < 1.1, `${db(f.r)} dB, after ${f.at.toFixed(2)} s`);
  }
  for (const [g, w] of [['revolver', 'Open'], ['revolver', 'Round'], ['shotgun', 'Shut'], ['rifle', 'Bolt']]) { const n = await ev(`(()=>{${P}return REC(.9,()=>ON(()=>NAT.gunWork({x:p.x+.3,y:p.y+1.3,z:p.z+.3},'${g}','${w}'))).then(SUM)})()`); ok(`${g} ${w}: heard, well under the shot`, n.p > 0.02 && n.p < 0.6, `peak ${db(n.p)} dB`); await sleep(400); }
};
