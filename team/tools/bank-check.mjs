// A bank robbed, start to finish: you may walk in; behind the counter the bell goes and they shoot; the lock, the door, the piles; yours once you are clear; lost if they put you down.
//   node team/tools/drive.mjs team/tools/bank-check.mjs --url "http://localhost:5173/?test&q=medium" --gpu-hidden --calm   (PICS=1)
export default async ({ ev, sleep, log, shot: pic }) => {
  const shot = n => process.env.PICS ? pic(n) : null;
  for (let i = 0; i < 160 && !(await ev('!!window.__wl').catch(() => 0)); i++) await sleep(250);
  await sleep(500); let bad = 0; const ok = (n, v, w = '') => { if (!v) bad++; log(`CHECK ${v ? 'ok  ' : 'FAIL'} ${n}`, v ? '' : w); };
  await ev(`(async()=>{const own=f=>import(performance.getEntriesByType('resource').map(e=>e.name).filter(n=>n.includes('/src/'+f)).pop());window.BS=await own('world/bankSite.js');window.BM=await own('world/banks.js');window.BK=BM.banks;window.CB=await own('player/combat.js');window.SH=await own('world/shops.js');window.G=await own('player/guns.js');window.PP=(await own('world/people.js')).people;__wl.setWeather('clear',0);__wl.setTime(10.5);window.god=setInterval(()=>{CB.vitals.hp=100},50);window.to=(n,u,v,a,b)=>{const B=BS.BANKS[n],[x,z]=BS.bankAt(B,u,v),[c,d]=BS.bankAt(B,a,b);__wl.teleport(x,z,c,d);if(Math.abs(u)<8&&Math.abs(v)<6.6)__wl.player.pos.y=B.y+.45}})()`);
  const st = () => ev(`(()=>{const K=BK.near;return{hot:+K.hot.toFixed(0),seen:K.seen,open:+K.open.toFixed(2),work:+K.work.toFixed(1),prompt:BK.prompt,sack:BK.sack,g:K.guards.length,m:SH.getPurse().money,modes:K.guards.map(m=>m.fight?.mode),uv:BS.inBank(K.B,__wl.player.pos.x,__wl.player.pos.z).map(v=>+v.toFixed(1)),hp:CB.vitals.hp|0}})()`);
  // set down at the height of the street, one is to stand on the floor and not in it (the knees were folded at 120 degrees)
  const up = await ev(`(async()=>{const o=[];for(const B of BS.BANKS){const a=BS.bankAt(B,-5,4.4),b=BS.bankAt(B,6,4.4);__wl.teleport(...a,...b);await new Promise(r=>setTimeout(r,500));o.push(+(__wl.player.pos.y-B.y).toFixed(2))}return o})()`); ok('on the floor of all five, not in it', up.every(y => Math.abs(y - 0.45) < 0.03), JSON.stringify(up));
  await ev('to(0,0,12,0,0)'); await sleep(3000); let s = await st(); ok('guards at their posts, guns in hand', s.g === 5 && s.hot === 0, JSON.stringify(s)); await shot('r0');
  await ev('to(0,0,4,0,-3)'); await sleep(2500); s = await st(); ok('you may walk in', s.hot === 0, JSON.stringify(s)); await shot('r1');
  await ev('to(0,7,-1.4,0,-3)'); await sleep(900); await shot('r2'); await ev('to(0,0.3,-1.9,0,-3)'); await sleep(3200); s = await st(); ok('behind the counter: the bell', s.hot > 0, JSON.stringify(s)); ok('the lock is offered', /lock/.test(s.prompt)); await sleep(2500); s = await st(); ok('they shoot', s.modes.includes('shoot'), JSON.stringify(s.modes)); await shot('r3');
  ok('begun', await ev('BM.bankInteract(__wl.player)')); await sleep(1500); await shot('r4'); await ev('BK.near.work=12.5'); await sleep(7000); s = await st(); ok('the door is open', s.open === 1, JSON.stringify(s)); await shot('r5');
  for (const [u, v] of [[-2.5, -4.9], [-0.9, -4.9], [0.9, -4.9], [2.5, -4.9], [0, -3.5]]) { await ev(`to(0,${u},${v},${u},-7)`); await sleep(350); const q = await ev('[BK.prompt,BM.bankInteract(__wl.player)]'); if (!q[1]) ok('a pile', 0, JSON.stringify(q)); }
  s = await st(); ok('the bag is full, the purse is not', s.sack === 9000 && s.m < 1000, JSON.stringify(s)); await shot('r6');
  const old = s.m; await ev('to(0,0,90,0,0)'); await sleep(400); await ev('for(const K of BK.list)K.hot=Math.min(K.hot,0.5)'); await sleep(2500); s = await st(); ok('clear of them: it is yours', s.m === old + 9000 && s.sack === 0, JSON.stringify([s.m, s.sack]));
  // and put down with it
  await ev('to(1,0.3,-1.9,0,-3);0'); await sleep(900); await ev('BK.near.open=1;BK.sack=500;BK.near.hot=30'); await ev('clearInterval(god);CB.vitals.hp=1'); await sleep(200); for (let i = 0; i < 30 && !(await ev('!!__wl.player.knockedOut')); i++) await sleep(300); await sleep(600); s = await st(); ok('put down: the bank has it back', s.sack === 0, JSON.stringify(s));
  log(bad ? bad + ' WRONG' : 'all right');
};
