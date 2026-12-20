import {prep,save} from './t16-course.mjs'
export default async ctx=>{
await prep(ctx);let {ev,log,sleep}=ctx
let run=async(n,s)=>{let a=await ev('(()=>{'+s+'})()');save(n,a);log(n,JSON.stringify(a).slice(0,440))}
await run('ride',`reset(-40,240,-Math.PI/2);w.bringHorses(p);let a=w.animals.list.find(o=>o.kind==='horse'&&o.tamed),q=a.pos.clone(),v={horse:q}
reset(q.x+1.5,q.z,-Math.PI/2);keys('KeyW');let walk=[];for(let i=0;i<150;i++){step();walk.push(p.pos.distanceTo(q))}v.walk=Math.min(...walk);reset(q.x+1.8,q.z,-Math.PI/2);keys('KeyW ShiftLeft');walk=[];for(let i=0;i<60;i++){step();walk.push(p.pos.distanceTo(q))}v.run=Math.min(...walk)
reset(q.x+1,q.z,-Math.PI/2);v.mount=w.animalInteract(p);keys('KeyW');step(75);v.walking=snap();keys('KeyW ShiftLeft');step(85);v.riding=snap();keys();step(150);w.animalInteract(p)
let j=w.jeeps.list[0];reset(j.pos.x+1.6*Math.cos(j.yaw),j.pos.z-1.6*Math.sin(j.yaw),j.yaw);v.drive=w.jeepInteract(p);v.start=snap();keys('KeyW');step(45);v.first=snap();step(60);v.end=snap();keys();step(300);w.jeepInteract(p);return v`)
await run('fight',`reset(175,511,0);let tick=(n=1)=>{for(let i=0;i<n;i++){step(1,true);w.updatePeople(1/60,t,p,w.camera)}};tick(6)
let m=w.people.list.find(o=>o.body&&!o.seat&&o.role!=='child'&&o.pos.distanceTo(p.pos)<35);if(!m)return w.people.list.filter(o=>o.body).map(o=>[o.id,o.role,o.pos])
let v={npc:[m.id,m.role,m.pos.clone(),m.yaw]},x=m.pos.x,z=m.pos.z
for(let l of [0,1]){reset(x-1.7,z,Math.PI/2);keys(l?'KeyW ShiftLeft':'KeyW');let d=[];for(let i=0;i<140;i++){step();d.push(Math.hypot(p.pos.x-x,p.pos.z-z))}v['gap'+l]=Math.min(...d)}
v.strikes=[];for(let d of [1.46,1.44,1.1]){reset(m.pos.x-d,m.pos.z,Math.PI/2);let at=p.pos.clone(),yes=w.tryPunch(),move=pl.moveName(),strike=Math.ceil(co.punch.strike*60);step(strike,true);model.updateMatrixWorld(true);let wrists=['L','R'].map(k=>bones['Bip01_'+k+'_Hand'].getWorldPosition(p.pos.clone()).x-at.x);v.strikes.push([at,d,yes,move,strike,wrists,m.fight?.hp,m.fight?.mode,m.act?.name]);step(45,true)}
v.back=[];for(let i=0;i<265;i++){tick();if(i%10==0)v.back.push([i,m.fight?.mode,m.act?.name,m.yaw,w.vitals.hp,pl.moveName(),m.pos.distanceTo(p.pos)])}
v.dodge=[];for(let i=0;i<35&&m.fight?.mode=='chase';i++){if(m.act){tick(5);continue}let hit=w.hitPerson(m,.01,p.pos);v.dodge.push([i,hit,m.act?.name]);if(hit=='dodge')break;tick(55)}
return v`)
await run('knock',`reset(-40,240,-Math.PI/2);w.hurtPlayer(110,{x:-41,z:240});let a=[];for(let i=0;i<175;i++){step(1,true);if(i%10==0)a.push([i,pl.moveName(),p.knockedOut,w.vitals.hp])}return a`)
await sleep(3300);log('after',await ev('[p.knockedOut,w.vitals.hp,pl.moveName()]'))
await run('hold',`reset(-40,240,-1.57);w.playEmote('emNamaste');step(156);return [p.emote,pl.moveName()]`)
await sleep(2800);log('hold',await ev('step(30);[p.emote,pl.moveName()]'));log('walk',await ev('keys("KeyW");step(1);[p.emote,pl.moveName()]'))
}
