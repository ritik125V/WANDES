// PART=climb: up the stairs of a house of each kind that has them, to the top and down again, and the rooms there. PART=glass: windows broken. PICS=1 takes pictures.
export default async ({ ev, sleep, log, shot }) => {
  const part = process.env.PART || 'climb', P = process.env.PICS; const ok = (n, v) => log(`CHECK ${v === true ? 'ok  ' : 'FAIL'} ${n}${v === true ? '' : ' ' + JSON.stringify(v)}`);
  const wait = async (e, s = 8) => { for (let i = 0; i < s * 10; i++) { if (await ev(e) === true) return true; await sleep(100); } return await ev(`(()=>{const v=${e};return v===true?true:String(v)})()`); };
  for (let i = 0; i < 200 && !(await ev('!!window.__wl').catch(() => 0)); i++) await sleep(300); await sleep(1200);
  await ev(`(()=>{const w=__wl;w.setWeather('clear',0);w.setTime(12);w.cam.fpv=false;window.HS=w.houses.homes;const s=document.createElement('style');s.textContent='#help,#corner,#town{display:none!important}';document.head.append(s);window.key=(c,t='keydown')=>document.body.dispatchEvent(new KeyboardEvent(t,{code:c,bubbles:true}));
    window.at=(h,u,v)=>[h.x+u*h.cos+v*h.sin,h.z-u*h.sin+v*h.cos];window.put=(h,u,v,y,f)=>{const p=at(h,u,v),P=w.player;P.pos.set(p[0],h.floor+y,p[1]);P.yaw=h.yaw+f;w.cam.yaw=P.yaw+Math.PI;w.cam.pitch=.12;w.cam.tgt.copy(P.pos).y+=1.5};window.loc=h=>{const p=w.player.pos,dx=p.x-h.x,dz=p.z-h.z;return[dx*h.cos-dz*h.sin,p.y-h.floor,dx*h.sin+dz*h.cos]};
    window.eye=(h,u,y,v,a,b,c)=>{const p=at(h,u,v),q=at(h,a,c);window.__wlEye=[p[0],h.floor+y,p[1],q[0],h.floor+b,q[1]]}})()`);
  const kinds = ['townhouse', 'weaver', 'villa', 'mason', 'tower', 'byre'];
  if (part === 'climb') {
    const only = (process.env.KIND || kinds.join()).split(',');
    for (const k of only) {
      const n = await ev(`(()=>{window.H=HS.find(h=>h.def.type==='${k}'&&h.def.up);if(!H)return 0;const f=H.flight;H.doors[0].target=0;put(H,f.u+f.s*f.w/2,f.vf+.45,0,Math.PI);return f.n})()`); if (!n) { ok(k + ' has a stair', false); continue; }
      await wait('!!H.inner', 9); await ev(`put(H,H.flight.u+H.flight.s*H.flight.w/2,H.flight.vf+.45,0,Math.PI)`); await sleep(350); if (P) { await shot('fl-' + k + '0'); }
      for (let q = 1; q < n; q++) {
        await ev(`key('KeyW')`); const up = await wait(`loc(H)[1]>${q * 2.85 - 0.06}`, 7); if (P && q === 1 && up === true) { await shot('fl-' + k + 'S'); } await sleep(350); await ev(`key('KeyW','keyup')`); await sleep(150); ok(`${k}: up to storey ${q + 1}`, up === true || await ev('loc(H).map(v=>+v.toFixed(2))'));
        if (P) { await ev(`(()=>{const f=H.flight,y=${q}*2.85;eye(H,f.s*(f.X-.4),y+1.9,f.Z-.35,-f.s*f.X*.5,y+.7,-f.Z*.5)})()`); await sleep(300); await shot('fl-' + k + q); await ev('window.__wlEye=null'); }
        if (q < n - 1) await ev(`put(H,H.flight.u+H.flight.s*H.flight.w/2,H.flight.vf+.45,${q}*2.85,Math.PI)`), await sleep(200), ok(`${k}: stands there`, await ev(`Math.abs(loc(H)[1]-${q}*2.85)<.05||loc(H)`));
      }
      await ev(`(()=>{const f=H.flight;put(H,f.u+f.s*f.w/2,f.vt-.35,${n - 1}*2.85,0)})()`); await sleep(150); await ev(`key('KeyW')`); ok(`${k}: and down`, await wait(`loc(H)[1]<${(n - 2) * 2.85 + 0.3}`, 6)); await ev(`key('KeyW','keyup')`);
    }
  }
  if (part === 'glass') {
    log('panes ' + await ev('JSON.stringify(__wl.glass.stats())')); ok('hundreds of panes known', await ev('__wl.glass.panes.length>300||__wl.glass.panes.length'));
    // a pane on a house front, broken by a real shot
    await ev(`(()=>{const w=__wl;window.H=HS.find(h=>h.def.type==='villa'&&h.def.up);window.GI=-1;let b=99;w.glass.panes.forEach((p,i)=>{if(p.in||p.y-H.floor>2.6||p.y-H.floor<.8||p.w<.6)return;const dx=p.x-H.x,dz=p.z-H.z,v=dx*H.sin+dz*H.cos,d=Math.hypot(dx,dz);const u=dx*H.cos-dz*H.sin;if(v>H.def.D/2-.2&&Math.abs(u-H.def.dx)>1.5&&p.h>.8&&d<b&&d<9){b=d;GI=i}});window.G0=w.glass.panes[GI];const u=(G0.x-H.x)*H.cos-(G0.z-H.z)*H.sin,v=(G0.x-H.x)*H.sin+(G0.z-H.z)*H.cos;window.GU=u;window.GV=v;put(H,u,v+4.2,0,Math.PI)})()`);
    ok('a window on the front', await ev('GI>=0')); await sleep(900);
    if (P) { await ev(`eye(H,GU+.8,1.7,GV+2.6,GU,G0.y-H.floor,GV)`); await sleep(500); await shot('gl-before'); await ev('window.__wlEye=null'); }
    await ev(`(()=>{const w=__wl;w.chooseGun?.('rifle')})()`); await sleep(1500);
    await ev(`(()=>{const w=__wl;w.gun.setAim(true);window.AI=setInterval(()=>{const c=w.camera.position,dx=G0.x-c.x,dy=G0.y-c.y,dz=G0.z-c.z;w.cam.yaw=Math.atan2(-dx,-dz);w.cam.pitch=-Math.atan2(dy,Math.hypot(dx,dz))},16)})()`); await sleep(1300);
    await ev(`__wl.gun.fire()`);
    let shotIt = await wait('__wl.glass.stats().broken>0', 2.5); if (shotIt !== true) { await ev(`Object.keys(__wl.gun).join()`).then(k => log('gun has ' + k)); log(await ev(`JSON.stringify({l:(__wl.guns||{}).last,G0:[G0.x,G0.y,G0.z,G0.w,G0.h]})`)); }
    ok('a shot breaks it', shotIt); await ev(`(()=>{clearInterval(AI);__wl.gun.setAim(false)})()`);
    if (P) { await ev(`eye(H,GU+.8,1.7,GV+2.6,GU,G0.y-H.floor,GV)`); await sleep(700); await shot('gl-after'); await ev('window.__wlEye=null'); }
    // from the room: the same window
    await ev(`(()=>{H.doors[0].target=0;put(H,GU,GV-2.6,0,0)})()`); ok('the pane in the room goes too', await ev('__wl.glass.stats().broken>=2||__wl.glass.stats()')); await sleep(2500);
    if (P) { await ev(`eye(H,GU-.6,1.6,GV-2.6,GU,G0.y-H.floor,GV)`); await sleep(500); await shot('gl-in'); await ev('window.__wlEye=null'); }
    // a fist
    await ev(`(()=>{const w=__wl;w.chooseGun?.(null);const P=w.glass.panes;window.G2=P.find((p,i)=>!p.in&&p!==G0&&p.w>.5&&p.h>.8&&Math.abs(p.y-H.floor-1.45)<.5&&(()=>{const dx=p.x-H.x,dz=p.z-H.z,v=dx*H.sin+dz*H.cos;return Math.hypot(dx,dz)<9&&v>H.def.D/2-.2&&Math.hypot(p.x-G0.x,p.z-G0.z)>1})());window.B0=w.glass.stats().broken;if(G2){const u=(G2.x-H.x)*H.cos-(G2.z-H.z)*H.sin,v=(G2.x-H.x)*H.sin+(G2.z-H.z)*H.cos;put(H,u,v+.62,G2.y-H.floor>1.5?0:0,Math.PI)}})()`); await sleep(900);
    ok('another beside it', await ev('!!G2')); if (await ev('!!G2')) { await ev(`key('KeyR')`); ok('a fist breaks one', await wait('__wl.glass.stats().broken>B0', 3)); }
    ok('put in again on the third day', await ev(`(()=>{const w=__wl;w.emit('dawn',{n:99});return w.glass.stats().broken===0||w.glass.stats()})()`));
  }
};
