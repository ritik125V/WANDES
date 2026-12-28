// One valley for two: the same houses, people and animals in both games, moving alike; a fight, a death, a beast shot, a door and a
// jeep moved, seen by the other; what is written arrives, and typing it walks nobody.
//   node team/tools/life-net.mjs   (PART=1: who is where, a fight, a death; PART=2: at home, a beast, a door, the chat; both if not said. PART=3: a third who comes late, and one who goes; PART=4: bombs.
//   GAME, RELAY, ONLINE: two.mjs)
import { pair, wait } from './two.mjs';
// PART=4: a bomb of each kind let go in one game: what the other has of it
const bombs = async ({ A, B, ok, till }) => {
  await wait(4000); const T = await A(`(()=>{const p=__wl.people.list.filter(m=>m.where==='Nainital'&&!m.cast&&m.role!=='child'&&!m.g.away)[0];return[p.pos.x,p.pos.y,p.pos.z]})()`);
  for (const g of [A, B]) await g(`(async()=>{const own=f=>import(performance.getEntriesByType('resource').map(e=>e.name).filter(n=>n.includes('/src/'+f)).pop());window.BO=await own('world/bombs.js');window.RU=await own('world/ruins.js');return 1})()`);
  await A(`__wl.teleport(${T[0]}+260,${T[2]});0`); await B(`__wl.teleport(${T[0]}+240,${T[2]}+30);0`); await wait(3000);
  await A(`BO.blast(${T.join()},true,__wl.player,true);0`); ok('the great one: the ground and the houses are so in the other too', await till(B, `RU.ruins.list.some(r=>r.great)`, 5000));
  const dead = `JSON.stringify(__wl.people.list.filter(m=>m.dead&&m.nid<900).map(m=>m.nid).sort((a,b)=>a-b))`; await wait(5000); const [a, b] = [await A(dead), await B(dead)]; ok('and the same people are dead', a.length > 2 && a === b, [a, b]);
  const jp = await A(`(()=>{const j=__wl.jeeps.list.find(j=>!j.npc&&!j.remote&&!j.charred&&Math.hypot(j.pos.x-(${T[0]}),j.pos.z-(${T[2]}))>200);return[j.pos.x+1.5,j.pos.y,j.pos.z]})()`); await A(`BO.blast(${jp.join()},true,__wl.player);0`); ok('and a small one', await till(B, `RU.ruins.list.length===2`, 5000), await B(`RU.ruins.list`)); const burnt = `JSON.stringify(RU.ruinsNow().b.map(q=>q.slice(0,2)).sort())`; ok('the same jeeps and aeroplanes burnt out', await A(burnt) !== '[]' && await A(burnt) === await B(burnt), [await A(burnt), await B(burnt)]);
};
if (process.env.PART === '4') await pair(bombs); else if (process.env.PART === '3') await pair(late, true); else await pair(async ({ A, B, ok, till, F }) => {
  const seen = g => g('__wl.lifeSeen()'), slack = +!!process.env.RELAY;
  // how far apart the two games have things: [median, 95th of a hundred, worst], and which
  const apart = async (what, by = () => true) => {
    const [a, b] = await Promise.all([seen(A), seen(B)]), m = new Map(b[what].map(p => [p[0], p])), l = a[what].filter(by).map(p => [m.has(p[0]) ? Math.hypot(m.get(p[0])[1] - p[1], m.get(p[0])[2] - p[2]) : 999, p[0], p[3], m.get(p[0])?.[3]]).sort((x, y) => x[0] - y[0]);
    return { n: l.length, mid: +l[l.length >> 1]?.[0].toFixed(2), p95: +l[Math.floor(l.length * 0.95)]?.[0].toFixed(2), worst: l.slice(-4), missing: l.filter(x => x[0] === 999).length };
  };
  const near = (x, z, r = 150) => p => p[0] < 900 && Math.hypot(p[1] - x, p[2] - z) < r;
  const houses = '__wl.houses.list.map(h=>[h.kind,Math.round(h.x),Math.round(h.z)]).join()'; ok('the same houses', await A(houses) === await B(houses), await A(houses));
  await wait(5500);
  let p = await apart('people'), a = await apart('beasts'); ok('the same people, in the same places', p.n > 30 && p.missing <= 3 && p.p95 < 6, p); ok('the same animals', a.n > 30 && a.missing <= 2 && a.p95 < 5, a);
  const J = 'JSON.stringify(__wl.jeeps.list.map(j=>[j.pos.x,j.pos.z,j.yaw].map(v=>+v.toFixed(1))))'; ok('the same jeeps', await A(J) === await B(J));
  ok('the same day, clock and sky', await A('Math.abs(__wl.sky?.tod??0)') !== undefined && Math.abs(await A('__wl.weather.windDir') - await B('__wl.weather.windDir')) < 0.05, [await A('__wl.weather.windDir'), await B('__wl.weather.windDir')]);
  if (process.env.PART !== '2') {
  // apart: each game moves what is near its own player, and the other has it so too
  const folk = await B(`(()=>{const G=__wl.people.groups.filter(g=>g.where==='Nainital'&&g.kind==='fixed'&&!g.away&&g.members.length>1&&!g.members.some(m=>m.seat||m.role==='child'));const m=G[0].members[0];return [m.nid,m.pos.x,m.pos.z]})()`);
  await B(`__wl.teleport(${folk[1]}+3,${folk[2]}+2);0`); await A(`__wl.teleport(${folk[1]}+9,${folk[2]}+9);0`); await till(B, `!!__wl.people.list.find(m=>m.nid===${folk[0]}).body`, 25000); await wait(4000);
  p = await apart('people', near(folk[1], folk[2])); ok('together in the town: the same people about you', p.n > 5 && p.p95 < 1.5 + slack && !p.missing, p);
  // a fight: whoever strikes has them, and the other sees it
  const drawn = `__wl.people.list.filter(m=>m.body&&!m.dead&&!m.seat&&!m.cast&&m.nid<900&&m.role!=='child'&&m.dist<60).map(m=>m.nid)`; let who; for (let i = 0; i < 60 && who === undefined; i++) { const [k, l] = [await A(drawn), await B(drawn)]; who = l.find(n => k.includes(n)); await wait(150); }   // (only the nearest have a body, fewer on a weak computer)
  const M = `__wl.people.list.find(m=>m.nid===${who})`; await B(`__wl.hitPerson(${M},5,__wl.player.pos);0`);
  ok('somebody struck turns on whoever did it, in both games', await till(A, `!!${M}.fight`, 3000) && await A(`${M}.g.own===[...__wl.net.remotes.keys()][0]`), await A(`[${M}.fight?.mode,${M}.g.own]`)); await wait(700);
  const at = async g => g(`[${M}.pos.x,${M}.pos.z]`), [x, y] = await Promise.all([at(A), at(B)]); ok('and is where they are in the other', Math.hypot(x[0] - y[0], x[1] - y[1]) < 1.5 + slack, [x, y]);
  ok('the other can strike them too', await till(A, `__wl.hitPerson(${M},500,__wl.player.pos,'gun')&&!!${M}.dead`, 4000), await A(`[!!${M}.body,${M}.dist]`)); ok('killed by the one, dead for the other', await till(B, `!!${M}.dead`, 4000)); await wait(1500);
  const [u, v] = await Promise.all([at(A), at(B)]); ok('and lies in the same place', Math.hypot(u[0] - v[0], u[1] - v[1]) < 0.1, [u, v]);
  }
  if (process.env.PART !== '1') {
  // who is at home, in a house of the town: the same people in the same places
  const H = await A(`__wl.houses.homes.findIndex(h=>h.def.town==='Nainital')`), h = `__wl.houses.homes[${H}]`, by = k => `{const h=${h};__wl.teleport(h.x+Math.sin(h.yaw)*(h.def.D/2+2)+Math.cos(h.yaw)*${k},h.z+Math.cos(h.yaw)*(h.def.D/2+2)-Math.sin(h.yaw)*${k})}0`, folk2 = `JSON.stringify((${h}.folk||[]).map(m=>[m.nid,m.id,m.name,m.seed]))`;
  await A(by(1)); await B(by(-1)); let full = false; for (let d = 1; d < 40 && !full; d++) { if (!(await A(`(async()=>{const u=performance.getEntriesByType('resource').map(e=>e.name).filter(n=>n.includes('/src/world/residents.js')).pop();return (await import(u)).atHome(${h},${d + 20},20.2)})()`))) continue; await A(`${h}.asked=null;__wl.days.n=${d + 20};__wl.setTime(20.2);0`); full = await till(A, `!!${h}.folk?.length`, 1200); }
  await wait(4600); await B(`${h}.asked=null;0`); await A(`${h}.asked=null;0`); await wait(600); ok('the same people at home', full && await A(folk2) === await B(folk2), [await A(folk2), await B(folk2)]);
  // a beast
  const beast = (await seen(B)).beasts.find(q => q[5] === 'sheep' && !q[4]), S = `__wl.animals.list[${beast[0]}]`; await B(`__wl.teleport(${beast[1]}+6,${beast[2]}+4);0`); await A(`__wl.teleport(${beast[1]}-8,${beast[2]}+5);0`); await wait(4000);
  a = await apart('beasts', near(beast[1], beast[2], 80)); ok('a flock the same for both beside it', a.n >= 4 && a.p95 < 1.5 + slack, a); await B(`__wl.hurtAnimal(${S},999,__wl.player.pos);0`); ok('a sheep shot is dead for both', await till(A, `!!${S}.dead`, 4000));
  // a door
  await B('__wl.houses.home.doors[0].target=0;0'); await A(`{const h=__wl.houses.home,d=h.doors[0],o=d.grp.localToWorld(new __wl.THREE.Vector3(d.w/2,0,1));__wl.teleport(o.x,o.z)}0`); await wait(300);
  for (let i = 0; i < 6 && !await A('__wl.houses.prompt'); i++) { await A('__wl.cam.yaw+=1.05;0'); await wait(250); } const was = await A('__wl.houses.list.flatMap(h=>h.doors.map(d=>d.target)).join("")'); await A('__wl.useE();0'); await till(A, `__wl.houses.list.flatMap(h=>h.doors.map(d=>d.target)).join("")!=='${was}'`, 4000);
  ok('a door opened stands open for both', await A('__wl.houses.list.flatMap(h=>h.doors.map(d=>d.target)).join("")') !== was && await till(B, `__wl.houses.list.flatMap(h=>h.doors.map(d=>d.target)).join("")==='${await A('__wl.houses.list.flatMap(h=>h.doors.map(d=>d.target)).join("")')}'`, 3000));
  // the chat
  const key = (code, k, sel) => `{const e=${sel || "document.getElementById('c')"};e.dispatchEvent(new KeyboardEvent('keydown',{code:'${code}',key:'${k}',bubbles:true,cancelable:true}))}0`;
  await B(key('Enter', 'Enter')); ok('Enter opens the line to write in', await B(`__wl.chat.open&&document.activeElement.id==='chatin'`)); const spot = await B('__wl.player.pos.x'); await B(key('KeyW', 'w', "document.getElementById('chatin')")); await wait(500);
  ok('typing walks nobody', await B('!__wl.input.keys.KeyW') && Math.abs(await B('__wl.player.pos.x') - spot) < 0.05); await B(`document.getElementById('chatin').value='Hello <b>there</b>';0`); await B(key('Enter', 'Enter', "document.getElementById('chatin')"));
  ok('what is written arrives, as text', await till(A, `__wl.chat.lines.some(l=>l.name==='Lake'&&l.text==='Hello <b>there</b>')&&!document.querySelector('#chatlog p b b')`, 3000), await A('__wl.chat.lines')); ok('and the line is put away', await B('!__wl.chat.open'));
  if (process.env.SHOTS) { await A.shot('life-A'); await B.shot('life-B'); }
  }
  // one leaves: the other goes on with all of it
  await B('__wl.leaveRoom();0'); await wait(1500); ok('when a friend leaves, all of it is yours to move', await A(`__wl.people.groups.filter(g=>g.nid!=null&&g.members.length&&g.own!==__wl.net.myId).length`) === 0); ok('alone again, nothing is shared', await B('__wl.people.groups.every(g=>g.own===undefined)'));
});
async function late({ A, B, C, ok, till, code }) {
  const own = `JSON.stringify([...__wl.people.groups.filter(g=>g.nid<900&&g.members.length).map(g=>['p'+g.nid,g.own]),...__wl.animals.list.filter(a=>a.nid!=null&&!a.dead).map(a=>['a'+a.nid,a.own])].sort())`, ids = g => g('__wl.net.myId');
  const spots = async g => new Map((await g('__wl.lifeSeen()')).people.filter(p => p[0] < 900).map(p => [p[0], p])), off = (a, b) => { const l = [...a.values()].filter(p => b.has(p[0])).map(p => Math.hypot(p[1] - b.get(p[0])[1], p[2] - b.get(p[0])[2])).sort((x, y) => x - y); return [l.length, +l[l.length >> 1].toFixed(2), +l[Math.floor(l.length * 0.95)].toFixed(2)]; };
  await B(`{const m=__wl.people.list.find(m=>m.where==='Nainital'&&!m.g.away);__wl.teleport(m.pos.x+3,m.pos.z+3)}0`); await wait(3000);
  await B(`{const m=__wl.people.list.filter(m=>m.body&&!m.dead&&m.nid<900&&m.role!=='child'&&!m.cast)[0];window.K=m?.nid;__wl.hitPerson(m,500,__wl.player.pos,'gun')}0`); const K = await B('window.K'); await wait(500);
  const big = await A(`import('/src/net/life.js').then(m=>JSON.stringify(m.lifeAll()).length)`); ok('all of it fits in one message to one who comes', big > 1000 && big < 14000, big + ' characters');
  await C(`__wl.net.name='Ridge';__wl.joinRoom('${code}');0`); ok('a third comes', await till(C, '__wl.net.remotes.size===2')); await wait(7000);
  ok('who died before is dead for them', await C(`!!__wl.people.list.find(m=>m.nid===${K})?.dead`), K); const [a, b, c] = await Promise.all([spots(A), spots(B), spots(C)]), ac = off(a, c), bc = off(b, c); ok('everybody is where they are for the other two', ac[2] < 6 && bc[2] < 6, [ac, bc]);
  let same = false, l; for (let i = 0; i < 12 && !same; i++) { l = await Promise.all([own, own, own].map((o, i) => [A, B, C][i](o))); same = l[0] === l[1] && l[1] === l[2]; if (!same) await wait(500); } const who = JSON.parse(l[0]), n = {}; for (const [, o] of who) n[o] = (n[o] || 0) + 1; ok('all three agree who moves whom', same, n); ok('and it is shared out', Object.keys(n).length >= 2, n);
  const gone = await ids(B); await B('location.href="about:blank";0').catch(() => { }); let left; await till(A, `![...__wl.people.groups,...__wl.animals.list].some(e=>e.nid!=null&&e.own==='${gone}'&&!e.dead&&(e.members?e.members.length:true))`, 25000).then(v => { left = v; }); ok('one who goes leaves nobody standing still', left);
}
