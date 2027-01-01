// The small towns: their houses, shops, people, gang, road and names. PICS=1 takes pictures.
export default async ({ ev, sleep, log, shot }) => {
  const P = process.env.PICS, ok = (n, v) => log(`CHECK ${v === true ? 'ok  ' : 'FAIL'} ${n}${v === true ? '' : ' ' + JSON.stringify(v)}`);
  for (let i = 0; i < 200 && !(await ev('!!window.__wl').catch(() => 0)); i++) await sleep(300); await sleep(1000);
  await ev(`(()=>{const w=__wl;w.setWeather('clear',0);w.setTime(11);w.cam.fpv=false;window.HL=w.land.hills;const s=document.createElement('style');s.textContent='#help{display:none!important}';document.head.append(s)})()`);
  for (const id of (process.env.TOWN || 'Wrenfield,Blackthorn,Cedarfell').split(',')) {
    await ev(`(()=>{const w=__wl;window.SQ=HL.pads.find(p=>p.kind==='square'&&p.town==='${id}');window.RD=HL.roads.find(r=>r.town==='${id}');window.ME=w.people.list.filter(m=>m.where==='${id}'&&m.role!=='child')})()`);
    ok(id + ': its buildings and a square', await ev(`HL.plots.filter(p=>p.town==='${id}').length>=${id === 'Cedarfell' ? 8 : 12}&&!!SQ`));
    ok(id + ': its own shops', await ev(`(()=>{const s=__wl.town.shops.filter(s=>s.town==='${id}').map(s=>s.kind);return s.length>=3||s})()`));
    ok(id + ': people, and five of them a gang', await ev(`(()=>{const g=ME.filter(m=>m.gang);return ME.length>=9&&g.length===5&&new Set(g.map(m=>m.gang)).size===1||[ME.length,g.length]})()`));
    ok(id + ': nobody stands in a wall', await ev(`(()=>{const b=ME.filter(m=>m.fx&&!m.bank&&!m.clerk&&!m.seat&&!m.inside&&m.g.day?.at!=='way'&&__wl.townSolid(m.pos.x,m.pos.z));return b.length===0||b.map(m=>[m.pos.x|0,m.pos.z|0])})()`));
    await ev(`__wl.teleport(SQ.x+Math.sin(SQ.yaw)*3,SQ.z+Math.cos(SQ.yaw)*3,SQ.x+Math.sin(SQ.yaw)*30,SQ.z+Math.cos(SQ.yaw)*30)`); await sleep(3500);
    ok(id + ': named where you stand', await ev(`(()=>{const t=document.body.innerText;return t.includes('${id}')})()`)); ok(id + ': its name painted up', await ev(`(()=>{const t=document.getElementById('town');return !t.hidden&&t.innerText.replace(/\\s/g,'').length>3||t.innerText})()`)); if (P) await shot('tw-' + id + '0');
    ok(id + ': on the list of places', await ev(`(async()=>(await import(performance.getEntriesByType('resource').map(e=>e.name).filter(n=>n.includes('/src/ui/hud.js')).pop()||'/src/ui/hud.js')).places.some(p=>p.name.includes('${id}')))()`));
    const look = async (n, i, up, side) => { await ev(`(()=>{const p=RD.pts[Math.min(RD.pts.length-1,RD.street+(${i}))],q=RD.pts[Math.min(RD.pts.length-1,RD.street+(${i})+14)],l=Math.hypot(q[0]-p[0],q[1]-p[1])||1,s=${side};window.__wlEye=[p[0]-(q[1]-p[1])/l*s,p[2]+${up},p[1]+(q[0]-p[0])/l*s,q[0],q[2]+1.5,q[1]]})()`); await sleep(1500); await shot('tw-' + id + n); await ev('window.__wlEye=null'); };
    if (P) { await look(1, -14, 2, 0); await look(2, 12, 2, 0); await look(3, -20, 26, 16); await look(4, 34, 2.2, 0); }
    // can it be driven: the road clear from end to end
    ok(id + ': its road clear', await ev(`(()=>{const b=RD.pts.filter((p,i)=>i>3&&i<RD.pts.length-3&&__wl.townSolid(p[0],p[1]));return b.length===0||b.length})()`));
    ok(id + ': the ground is the road', await ev(`(()=>{const h=__wl.hAt;if(!h)return 'no hAt';let m=0;RD.pts.forEach(p=>{m=Math.max(m,Math.abs(h(p[0],p[1])-p[2]))});return m<.5||m})()`));
  }
};
