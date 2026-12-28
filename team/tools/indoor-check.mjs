// Indoors, nothing that cannot be seen may stand between the gun and somebody: from random free spots of a room: aim at each person in it, and see whether the gun is on them (guns.over).
//   N0=0..4: which fifth of the houses (three at once, each about a minute)
export default async ({ ev, sleep, log }) => {
  for (let i = 0; i < 200 && !(await ev('!!window.__wl').catch(() => 0)); i++) await sleep(300); await sleep(1500);
  const N0 = +(process.env.N0 || 0);
  const res = JSON.parse(await ev(`(async()=>{const w=__wl,S=ms=>new Promise(r=>setTimeout(r,ms)),t0=performance.now(),own=f=>import(performance.getEntriesByType('resource').map(e=>e.name).filter(n=>n.includes('/src/'+f)).pop()),HO=await own('world/houses.js'),BL=await own('world/ballistics.js'),THREE=await import(performance.getEntriesByType('resource').map(e=>e.name).find(n=>/deps\\/three\\.js/.test(n)));
   w.setWeather('clear',0);w.setTime(21.3);w.vitals.hp=100;w.gangs.off=true;w.chooseGun?.('revolver');if(!w.gun.guns?.out)w.gun.toggleGun?.();
   const G=w.gun.guns||w.guns||w.gun,out={n:0,on:0,ghost:0,hidden:0,odd:[],homes:0,out:G.out,dists:{}};const ray=new THREE.Raycaster(),dir=new THREE.Vector3(),o=new THREE.Vector3(),q=new THREE.Vector3();
   const H=w.houses.homes.filter(h=>!h.gang);
   window.onerror=null;for(let k=${N0};k<H.length&&performance.now()-t0<48000;k+=5){const h=H[k];w.teleport(h.x,h.z);w.player.pos.y=h.floor;
    for(let i=0;i<30&&!(h.inner&&h.within);i++){await S(100);w.player.pos.set(h.x,h.floor,h.z)}
    if(!(h.folk||[]).some(m=>!m.dead)){w.teleport(h.x+Math.sin(h.yaw)*18,h.z+Math.cos(h.yaw)*18);h.asked=null;await S(500);w.teleport(h.x,h.z);w.player.pos.y=h.floor;await S(600)}
    const L=(h.folk||[]).filter(m=>!m.dead);if(!L.length)continue;out.homes++;G.out||w.gun.toggleGun();w.gun.setAim(true);
    for(const m of L.slice(0,2)){m.fight=null;const r=h.rooms[0];let tries=0;for(let s=0;s<3&&tries<60;tries++){
      const u=r[0]+.35+Math.random()*(r[1]-r[0]-.7),v=r[2]+.35+Math.random()*(r[3]-r[2]-.7),[x,z]=HO.toWorld(h,u,v),p={x,y:h.floor+.05,z};HO.houseCollide(p,.3);if(Math.hypot(p.x-x,p.z-z)>.02||Math.hypot(x-m.pos.x,z-m.pos.z)<1)continue;s++;
      const y=m.clip==='sit'?.95:1.2;for(let i=0;i<9;i++){m.path=null;m.goOut=m.left=false;m.stay=99;w.player.pos.set(x,h.floor,z);w.player.vel?.set?.(0,0,0);const c=w.camera.position,dx=m.pos.x-c.x,dy=m.pos.y+y-c.y,dz=m.pos.z-c.z;w.cam.yaw=Math.atan2(-dx,-dz);w.cam.pitch=-Math.atan2(dy,Math.hypot(dx,dz));await S(34)}
      await S(90);w.player.pos.set(x,h.floor,z);const over=G.over;{const c=w.camera;c.getWorldDirection(dir);const t=BL.meets(c.position,dir,m.pos,.26,m.clip==='sit'?1.25:1.7);if(!m.body||!h.folk?.includes(m)||w.gun.barred(m)||t==null){out.skip=(out.skip||0)+1;if(!h.folk?.includes(m))break;continue}}const c=w.camera;c.getWorldDirection(dir);o.copy(c.position);q.set(m.pos.x,m.pos.y+y,m.pos.z);
      const eye=new THREE.Vector3(x,h.floor+1.45,z),to=q.clone().sub(eye),dist=to.length();ray.set(eye,to.normalize());ray.far=dist-.35;const vis=h.inner?ray.intersectObjects(h.inner.children.flatMap(c=>{const a=[];c.traverse(o=>{if(o.isMesh)a.push(o)});return a}),false).filter(e=>e.object.visible):[];
      out.n++;if(over===m)out.on++;else if(vis.length)out.hidden++;else if(over&&h.folk.includes(over)&&Math.hypot(over.pos.x-x,over.pos.z-z)<dist+.45)out.mate=(out.mate||0)+1;else{out.ghost++;const fr=Math.max(.2,(x-o.x)*dir.x+(z-o.z)*dir.z+.45),wl=BL.trace(o,dir,fr,30);if(out.odd.length<14)out.odd.push([h.def.type,m.clip,+dist.toFixed(1),wl&&[wl.kind,+(wl.t-fr).toFixed(2),+(wl.y-h.floor).toFixed(2)],'camera '+(HO.roomAt?.(h,...HO.toLocal?.(h,o.x,o.z)||[0,0],1)?'in':'?'),G.aiming,+G.aim.toFixed(1),over?.name||0])}
    }}}
   for(const h of w.houses.homes)for(const a of h.folk||[])for(const b of h.folk)if(a!==b&&!a.dead&&!b.dead&&Math.hypot(a.pos.x-b.pos.x,a.pos.z-b.pos.z)<.35)out.twins=(out.twins||0)+1;return JSON.stringify(out)})()`)); log('LOG ' + JSON.stringify(res));
  log(`CHECK ${res.n > 2 && res.on + res.hidden + (res.mate || 0) >= res.n * 0.92 ? 'ok  ' : 'FAIL'} whoever is on the crosshair in a room can be hit ${res.on} (and ${res.mate || 0} whoever stood before them) of ${res.n}`);
};
