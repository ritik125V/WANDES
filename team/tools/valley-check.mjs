// The living valley: how much somebody stands, how they limp, run, hide and get indoors, who comes to avenge them (PART=people); the
// purse, what is hunted and sold, the shops and their services (PART=trade); Lana: walking along, hand in hand, in the jeep, and at
// night (PART=lana).
//   PART=people node team/tools/drive.mjs team/tools/valley-check.mjs --url "http://localhost:5173/?test&q=low" --gpu-hidden   (PICS=1)
export default async ({ ev, sleep, log, shot }) => {
  for (let i = 0; i < 150 && !(await ev('!!window.__wl').catch(() => 0)); i++) await sleep(300); await sleep(1800);
  const env = globalThis.process?.env || {}, pics = env.PICS, part = env.PART || 'people', ok = (n, v) => log(`CHECK ${v === true ? 'ok  ' : 'FAIL'} ${n}${v === true ? '' : ' ' + JSON.stringify(v)}`), wait = async (c, s = 4) => { for (let i = 0; i < s * 10; i++) { if (await ev(c)) return true; await sleep(100); } return false; };
  await ev(`(async()=>{const w=__wl,S=window.S=ms=>new Promise(r=>setTimeout(r,ms));w.setWeather('clear',0);w.setTime(11);const own=window.own=f=>import(performance.getEntriesByType('resource').map(e=>e.name).filter(n=>n.includes('/src/'+f)).pop());
    window.PP=await own('world/people.js');window.BA=await own('player/combat.js');window.look=(p,r,h,a=.6,y=1.1)=>{window.__wlEye=[p.x+Math.sin(a)*r,p.y+h,p.z+Math.cos(a)*r,p.x,p.y+y,p.z]};
    window.find=async(ok,near=5)=>{for(const c of w.people.list.filter(m=>m.role!=='child'&&!m.cast&&!m.g.away&&!m.dead&&!m.fight&&!m.hid&&ok(m)).slice(0,10)){w.teleport(c.pos.x+near,c.pos.z+near,c.pos.x,c.pos.z);for(let i=0;i<16;i++){await S(130);if(c.body&&c.dist<near*2+6)return window.M=c}}return null};
    window.town=async()=>{const L=w.people.list.filter(m=>!m.cast&&!m.g.away&&!m.dead);let b=null,n=-1;for(const m of L){const k=L.filter(o=>Math.hypot(o.pos.x-m.pos.x,o.pos.z-m.pos.z)<30).length;if(k>n&&m.role!=='child'&&!PP.packs(m)){n=k;b=m}}window.M=b;w.teleport(b.pos.x+5,b.pos.z+4,b.pos.x,b.pos.z);for(let i=0;i<40&&w.people.list.filter(m=>m.body&&m.dist<45).length<6;i++)await S(150);return w.people.list.filter(m=>m.body&&m.dist<45).length}})()`);
  const see = async (n, code, t = 700) => { if (!pics) return; await ev(code); await sleep(t); await shot(n); await ev('window.__wlEye=null'); };
  if (part === 'people') {
    const who = await ev(`(()=>{const L=__wl.people.list.filter(m=>!m.cast&&!m.lent&&m.role!=='child'),h=L.filter(m=>!PP.fierce(m)&&m.role!=='porter').map(PP.toughness);return{n:L.length,packs:L.filter(PP.packs).length,fierce:L.filter(PP.fierce).length,lo:Math.min(...h),hi:Math.max(...h)}})()`); log('  people:', JSON.stringify(who));
    ok('between 10 and 20 in a hundred carry a revolver', who.packs / who.n >= 0.09 && who.packs / who.n <= 0.21 || who); ok('two or three rounds of the revolver', who.lo > 38 && who.hi <= 114 || who);
    ok('somebody about', await ev(`find(m=>!PP.packs(m)&&m.role==='town').then(m=>!!m)`));
    await ev(`PP.hitPerson(M,38,{x:__wl.player.pos.x,z:__wl.player.pos.z},'gun')`); ok('one round: hit, alive', await ev('!M.dead&&!!M.hurt||[!!M.dead,M.hurt]')); ok('and limping as they run', await wait(`/Hurt/.test(M.cur)`, 5) || await ev('[M.cur,M.speed,M.fight?.mode]')); await see('limp', 'look(M.pos,3,1.6,M.yaw+.7,1)', 300);
    const n = await ev(`(()=>{let n=1;while(!M.dead&&n<9){n++;PP.hitPerson(M,38,{x:__wl.player.pos.x,z:__wl.player.pos.z},'gun')}return n})()`); ok('dead of the second or the third', n === 2 || n === 3 || n);
    ok('somebody has sworn to avenge them', await ev('__wl.feuds.list.length===1&&!!PP.byNid(__wl.feuds.list[0].nid).grudge')); log('  ' + await ev('JSON.stringify(__wl.feuds.list[0])'));
    ok('one with the rifle: at once', await ev(`find(m=>!m.grudge&&!PP.fierce(m)).then(m=>{PP.hitPerson(m,170,{x:0,z:0},'gun');return !!m.dead})`));
    // the avenger
    await ev(`(async()=>{const w=__wl,f=w.feuds.list[0],k=window.K=PP.byNid(f.nid);f.t=0;w.feuds.list.length=1;BA.vitals.hp=100;window.H0=100;k.fight=null;k.hid=null;w.teleport(k.pos.x+16,k.pos.z+10,k.pos.x,k.pos.z)})()`); ok('near them: they come for you, gun out', await wait(`K.fight?.mode==='shoot'`, 8) || await ev('[!!K.body,K.dist,K.fight?.mode,K.g.away]')); await sleep(1500); await see('avenger', 'look(K.pos,3,1.6,K.yaw+.5,1.2)', 400); ok('and shoot', await wait('BA.vitals.hp<100', 25)); await ev('BA.vitals.hp=100');
    const day = await ev(`(()=>{const f=__wl.feuds.list[0];return f.until-(window.D0=1)})()`); log('  until day', day + 1);
    await ev(`PP.hitPerson(K,400,{x:0,z:0},'gun')`); ok('dead in their turn: it is over', await ev('__wl.feuds.list.length===0'));
    // a crowd, and a shot
    log('  about:', await ev('town()')); await sleep(800); await ev(`window.C=__wl.people.list.filter(m=>m.body&&!m.dead&&!m.cast&&m.dist<40);PP.hitPerson(M,170,{x:__wl.player.pos.x,z:__wl.player.pos.z},'gun');PP.scarePeople(__wl.player.pos,42)`); let seen = { run: 0, hid: 0, door: 0, plan: 0 }; const from = await ev('C.map(m=>[m.pos.x,m.pos.z])');
    for (let i = 0; i < 60; i++) { await sleep(250); const s = await ev(`({run:C.filter(m=>m.speed>2).length,hid:C.filter(m=>m.fight?.hid).length,door:C.filter(m=>m.hid).length,plan:C.filter(m=>m.fight?.plan).length})`); for (const k in s) seen[k] = Math.max(seen[k], s[k]); if (i === 6) await see('panic', 'look(M.pos,11,5,2,.8)', 200); if (s.hid && !seen.pic) { seen.pic = 1; await see('cover', '{const m=C.find(m=>m.fight?.hid);if(m)look(m.pos,3,1.5,m.yaw+.6,.6)}', 900); } }
    log('  the crowd:', JSON.stringify(seen), 'leaps', await ev('__wl.people.leaps||0')); ok('they run', seen.run >= 2 || seen); ok('and some hide, behind things or indoors', seen.hid + seen.door >= 1 || seen); ok('nobody is stuck in a wall', await ev(`C.every(m=>!m.body||!m.pos.x!==NaN&&Number.isFinite(m.pos.y))`));
    ok('they come out again', await ev(`(async()=>{for(const m of C)if(m.hid)m.hid.till=0;__wl.teleport(__wl.player.pos.x+60,__wl.player.pos.z,0,0);await S(1500);return C.every(m=>!m.hid)})()`));
  }
};
