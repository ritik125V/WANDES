// No fast travel (keys, map, menu, friends); what a body has on it; a gang's jeep after you change cars.
//   node team/tools/drive.mjs team/tools/travel-check.mjs --url "http://localhost:5173/?test&q=lowest" --gpu-hidden --calm
export default async ({ ev, sleep, log }) => {
  for (let i = 0; i < 200 && !(await ev('!!window.__wl').catch(() => 0)); i++) await sleep(300); await sleep(1200);
  const ok = (n, v) => log(`CHECK ${v === true ? 'ok  ' : 'FAIL'} ${n}${v === true ? '' : ' ' + JSON.stringify(v)}`);
  await ev(`(()=>{window.W=__wl;window.P=W.player;window.errs=[];addEventListener('error',e=>errs.push(e.message));window.tap=c=>{for(const t of ['keydown','keyup'])document.dispatchEvent(new KeyboardEvent(t,{code:c,key:c,bubbles:true}))};window.S=ms=>new Promise(r=>setTimeout(r,ms));window.A=[P.pos.x,P.pos.z];window.moved=()=>Math.hypot(P.pos.x-A[0],P.pos.z-A[1])})()`);
  if (await ev(`new URLSearchParams(location.search).has('fasttravel')`)) {   // as on the test address: all of it there
    ok('test site: key 3 takes you off', await ev(`(async()=>{tap('Digit3');await S(700);return moved()>20||moved()})()`));
    ok('test site: J goes to the marker', await ev(`(async()=>{W.setTarget(400,-180,'Marker');tap('KeyJ');await S(700);return Math.hypot(P.pos.x-400,P.pos.z+180)<8||[P.pos.x,P.pos.z]})()`));
    ok('test site: F on the big map too', await ev(`(async()=>{W.setTarget(420,-120,'Marker');W.openBigMap();await S(300);const b=document.querySelector('.travelto');const shown=!!b&&!b.hidden;tap('KeyF');await S(700);return shown&&Math.hypot(P.pos.x-420,P.pos.z+120)<8||[shown,P.pos.x,P.pos.z]})()`));
    ok('test site: the list in the menu', await ev(`(async()=>{const x=P.pos.x,z=P.pos.z,n=document.querySelectorAll('#travel button').length;document.querySelector('#travel button').click();await S(700);return n>10&&Math.hypot(P.pos.x-x,P.pos.z-z)>20||n})()`)); ok('no errors', await ev('errs.length===0||errs.slice(0,3)')); return;
  }
  ok('keys 1 to 0 take you nowhere', await ev(`(async()=>{for(let i=0;i<10;i++){tap('Digit'+i);await S(60)}return moved()<2||moved()})()`));
  ok('nor J, with a marker set', await ev(`(async()=>{W.setTarget(400,-180,'Marker');tap('KeyJ');await S(300);return moved()<2||moved()})()`));
  ok('nor F on the big map; the marker stays', await ev(`(async()=>{W.openBigMap();await S(300);tap('KeyF');await S(300);const r=moved()<2&&!!W.nav.target&&!P.drive;tap('KeyM');await S(200);return r||[moved(),!!W.nav.target]})()`));
  ok('no page, no button for it', await ev(`!document.querySelector('[data-tab=travel],[data-pane=travel],.travelto,[data-a=go]')`));
  ok('the menu opens on a page that is there', await ev(`(async()=>{tap('KeyP');await S(300);const r=document.querySelectorAll('#menu [role=tabpanel].on').length===1&&document.getElementById('menu').classList.contains('open');tap('KeyP');await S(500);return r})()`));
  const m = await ev(`(async()=>{const u=f=>performance.getEntriesByType('resource').map(e=>e.name).find(n=>n.includes('/src/'+f));const B=await import(u('player/bag.js')),{pocket,rich}=await import(u('world/wits.js'));if(document.getElementById('menu').classList.contains('open')){tap('Escape');await S(400)}
    let q=null;for(let i=0;i<60&&!q;i++){q=W.people.list.find(q=>q.body&&!q.dead&&!q.room&&!q.seated&&!q.gang&&!q.cast&&!q.profile&&q.role!=='child'&&pocket(q)>0);if(!q)await S(300)}if(!q){const s=W.shops.list[0].spot;W.teleport(s.x+2,s.z+2);for(let i=0;i<60&&!q;i++){await S(300);q=W.people.list.find(q=>q.body&&!q.dead&&!q.room&&!q.seated&&!q.gang&&!q.cast&&!q.profile&&q.role!=='child'&&pocket(q)>0)}}if(!q)return'nobody';
    const was=W.getPurse().money,old=pocket(q)/5;W.gun.hit(q,500);await S(3500);P.pos.set(q.pos.x+.8,q.pos.y,q.pos.z);W.cam.yaw=Math.atan2(q.pos.x-P.pos.x,q.pos.z-P.pos.z)+Math.PI;for(let i=0;i<30&&!/body/.test(B.bag.prompt);i++)await S(200);const said=B.bag.prompt;W.bagInteract();await S(3200);return{old,got:W.getPurse().money-was,said,all:W.people.list.filter(q=>pocket(q)&&!rich(q)).map(pocket).sort((a,b)=>a-b).filter((v,i,l)=>i===0||i===l.length>>1||i===l.length-1)}})()`);
  log('  ', JSON.stringify(m)); ok('a body gives five times what it did', m.got > 0 && m.got === m.old * 5 || m);
  ok('no errors', await ev('errs.length===0||errs.slice(0,3)'));
};
