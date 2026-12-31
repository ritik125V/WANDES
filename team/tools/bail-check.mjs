// Out of it on the move (F): thrown on the road out of a car, out of an aeroplane into the air, the parachute, and what is left behind.
//   node team/tools/drive.mjs team/tools/bail-check.mjs --url "http://localhost:5173/?test&q=low" --gpu-hidden     (PICS=1 for pictures; PART=road|sky)
export default async ({ ev, sleep, log, shot }) => {
  for (let i = 0; i < 150 && !(await ev('!!window.__wl').catch(() => 0)); i++) await sleep(300); await sleep(1800);
  const ok = (n, v) => log(`CHECK ${v === true ? 'ok  ' : 'FAIL'} ${n}${v === true ? '' : ' ' + JSON.stringify(v)}`), pics = globalThis.process?.env.PICS, part = globalThis.process?.env.PART || 'road,sky', pic = n => pics ? shot(n) : null;
  const till = async (c, ms) => { for (let t = 0; t < ms; t += 100) { if (await ev(`!!(${c})`)) return true; await sleep(100); } return false; };
  await ev(`(async()=>{const I=f=>import(performance.getEntriesByType('resource').map(e=>e.name).filter(n=>n.includes('/src/'+f+'.js')).pop());window.JP=await I('world/jeeps');window.PL=await I('world/planes');window.ST=await I('world/strips');window.CB=await I('player/combat');window.AM=await I('audio/ambience');AM.initAudio();await AM.A.ctx.resume();window.p=__wl.player;window.__e=[];const e=console.error;console.error=(...a)=>{__e.push(a.map(String).join(' ').slice(0,300));e(...a)};addEventListener('error',q=>__e.push(q.message));
    window.tap=c=>{for(const t of ['keydown','keyup'])document.dispatchEvent(new KeyboardEvent(t,{code:c,key:c,bubbles:true}))};window.key=(c,on)=>document.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code:c,key:c,bubbles:true}));__wl.setTime(10);__wl.setWeather('clear')})()`);
  if (part.includes('road')) for (const [name, v] of [['slow', 5], ['fast', 21]]) {
    await ev(`(()=>{const j=JP.jeeps.list.find(j=>j.car),S=ST.STRIPS[0],a=ST.stripAt(S,0,-S.len/2+25);window.C=j;__wl.teleport(a[0]+3,a[1]);JP.placeJeep(j,a[0],a[1],S.yaw);CB.vitals.hp=100})()`); await sleep(2500);
    await ev(`(()=>{p.drive=C;C.speed=${v};window.h0=CB.vitals.hp})()`); await sleep(350); await ev(`C.speed=${v}`); await sleep(60); await ev(`tap('KeyF')`); await sleep(120);
    ok(name + ': out of it, and it goes on without you', await ev(`(()=>{const r=!p.drive&&!!p.thrown&&!!C.lone;return r||[!!p.drive,!!p.thrown,!!C.lone]})()`)); const a = await ev('[C.pos.x,C.pos.z,p.pos.x,p.pos.z]');
    for (let i = 0; i < 5; i++) { await sleep(230); await pic(`roll_${name}${i}`); }
    ok(name + ': the roll ends', await till('!p.thrown', 8000)); const r = await ev(`({hp:Math.round(CB.vitals.hp),out:!!p.knockedOut,me:Math.round(Math.hypot(p.pos.x-(${a[2]}),p.pos.z-(${a[3]}))*10)/10,car:Math.round(Math.hypot(C.pos.x-(${a[0]}),C.pos.z-(${a[1]}))),y:+(p.pos.y-__wl.hAt(p.pos.x,p.pos.z)).toFixed(2)})`); log(name, JSON.stringify(r)); await sleep(700); await pic(`up_${name}`);
    ok(name + ': it costs you', name === 'slow' ? r.hp < 100 && r.hp > 90 || r : r.hp > 45 && r.hp < 80 || r); ok(name + ': on the ground', Math.abs(r.y) < 0.4 || r); ok(name + ': the car comes to a stand by itself', await till('!C.lone&&!C.speed', 30000)); await sleep(1500); await pic(`stand_${name}`);
  }
  if (part.includes('sky')) for (const jet of [false, true]) {
    const n = jet ? 'jet' : 'old';
    await ev(`(()=>{const L=PL.planes.list,j=L.find(j=>!!j.K.jets===${jet}&&!j.wreck&&!j.lone);window.J=j;CB.vitals.hp=100;p.knockedOut=false;__wl.teleport(300,-200);Object.assign(j.S,{x:300,z:-200,y:__wl.hAt(300,-200)+${jet ? 420 : 320},yaw:.6,pitch:.05,roll:0,speed:${jet ? 85 : 45},thr:.7,air:true,vy:0});p.drive=j;j.on=true;j.cold=0})()`); await sleep(900);
    await ev(`tap('KeyF')`); await sleep(350); ok(n + ': out in the air', await ev(`!p.drive&&p.thrown?.kind==='sky'&&!!J.lone`)); await pic(`${n}_out`); await sleep(1500); await pic(`${n}_fall`); await sleep(1300);
    const v = await ev(`+(-p.thrown.v.y).toFixed(1)`); ok(n + ': falling', v > 15 || v); await ev(`tap('${jet ? 'Space' : 'KeyF'}')`); await sleep(500); await pic(`${n}_stream`); await sleep(600); await pic(`${n}_fill`); await sleep(1900); await pic(`${n}_under`);
    const w = await ev(`+(-p.thrown.v.y).toFixed(2)`); ok(n + ': the parachute holds you', w > 3 && w < 7 || w); await ev(`window.y0=p.yaw;key('KeyA',1)`); await sleep(1500); await pic(`${n}_turn`); await ev(`key('KeyA',0)`); ok(n + ': it steers', await ev(`Math.abs(p.yaw-y0)>.4||p.yaw-y0`));
    await ev(`(()=>{const g=__wl.hAt(p.pos.x,p.pos.z)+14;p.pos.y=Math.min(p.pos.y,g)})()`); ok(n + ': down', await till('!p.thrown', 9000)); await sleep(250); await pic(`${n}_down`); ok(n + ': unhurt', await ev(`CB.vitals.hp>97||CB.vitals.hp`)); await sleep(1700); await pic(`${n}_cloth`);
    ok(n + ': the aeroplane comes to its end alone', await till('!J.lone', 40000)); log('aeroplane', JSON.stringify(await ev('[J.wreck,J.S.air,J.charred]')));
    if (!jet) { await ev(`(()=>{CB.vitals.hp=100;const j=PL.planes.list.find(j=>!j.K.jets&&!j.wreck&&!j.lone);window.J=j;Object.assign(j.S,{x:300,z:-200,y:__wl.hAt(300,-200)+90,yaw:.6,pitch:0,roll:0,speed:45,thr:.7,air:true});p.drive=j;j.on=true})()`); await sleep(400); await ev(`tap('KeyF')`); await till('!p.thrown', 12000); await sleep(200); ok('no parachute: that is the end of you', await ev(`p.knockedOut||CB.vitals.hp`)); await sleep(600); await pic('dead'); await sleep(4000); ok('and you come to', await ev(`!p.knockedOut&&!p.thrown&&CB.vitals.hp>90`)); }
  }
  ok('no errors', (e => e.length === 0 || e)(await ev('__e')));
};
