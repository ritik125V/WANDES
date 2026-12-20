import {prep,save} from './t16-course.mjs'
import {pair} from './t16-photos.mjs'
export default async ctx=>{
await prep(ctx);let {ev,frames,shot,log,sleep}=ctx
let out={}
async function seq(n,commands,side=2.55){
out[n]=[]
for(let [i,c] of commands.entries()){
let data=await ev(c+';[snap(),p.emote?.name,p.sit?.name,p.mount?.speed,p.drive?.speed,w.cam.fpv,w.vitals.hp,p.knockedOut,p.limp]')
out[n].push(data);log(n,i,JSON.stringify(data));save('social',out);await pair(ctx,n,i,side)}}
await ev('reset(-40,240,-1.57);w.toggleEmotes(true);0');await frames(4);await shot('T16-panel');await ev('w.toggleEmotes(false);0')
for(let e of ['emWave','emNamaste','emKiss'])await seq(e,['reset(-40,240,-1.57);w.playEmote("'+e+'");step(3)','step(37)',e=='emNamaste'?'step(116)':'step(37)','keys("KeyW");step(8)'])
for(let n of ['hook','cross','combo'])await seq(n,['reset(-40,240,-1.57);step(45,true);w.tryPunch();step(1)','step(11)','step(10)','keys("KeyW");step(21)'],1.74)
await ev("step(50,true);0");for(let n of ['hitBody','hitHead'])await seq(n,['reset(-40,240,-1.57);for(let i=0;i<20;i++){p.pos.x=-40;w.hurtPlayer(1,{x:-41,z:240});if(pl.moveName()=="'+n+'")break}step(2)','step(10)','step(12)','step(28)'],1.6)
await seq('wall',['start(sites.cut,0,0,.36);step(12);keys()','w.hurtPlayer(8,{x:p.pos.x-Math.sin(sites.cut.yaw),z:p.pos.z-Math.cos(sites.cut.yaw)})','step(1)','step(18)'],1.22)
await seq('seat',['window.b=w.town.seats[0];reset(b.x+.8,b.z,b.yaw)','w.sitDown(b);step(1)','step(45)','w.standUp();step(2)'],1.35)
await ev('w.bringHorses(p);0');await frames(4)
await seq('horse',['window.a=w.animals.list.find(o=>o.tamed&&o.kind=="horse");reset(a.pos.x+1,a.pos.z,a.yaw)','w.animalInteract(p);step(4)','keys("KeyW");step(40)','keys("KeyW ShiftLeft");step(50)'],1.25)
await ev('keys();step(100);if(p.mount)w.animalInteract(p);0')
await seq('drive',['window.j=w.jeeps.list[0];reset(j.pos.x+1.6*Math.cos(j.yaw),j.pos.z-1.6*Math.sin(j.yaw),j.yaw)','w.jeepInteract(p);step(4)','keys("KeyW");step(45)','step(60)'],1.15)
await ev('keys();step(240);if(p.drive)w.jeepInteract(p);0')
await seq('ko',['reset(-40,240,-1.57);w.hurtPlayer(110,{x:-41,z:240});step(1)','step(42)','step(70)','void 0'],1.6)
await sleep(3300);log('respawn',await ev('step(2);[snap(),p.knockedOut,w.vitals.hp]'));await pair(ctx,'recovery',0)
}
