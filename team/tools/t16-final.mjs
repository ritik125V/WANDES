import {prep,save,read} from './t16-course.mjs'
export default async ctx=>{
let {ev,log}=ctx;await prep(ctx)
await ev('Object.assign(sites,'+JSON.stringify(read('newsites'))+');0')
let data=await ev(`(()=>{
let out={}
for(let n of ['low','cut','beam','parapet','rail','terrace','bench','cairn','counter','stone'])for(let early of [0,1]){
let s=sites[n],path=[];start(s,1,0,early?1.8:.36);press('Space')
for(let i=0;i<160;i++){step();model.updateMatrixWorld(true);path.push([snap(),...['L_Hand','R_Hand','L_Foot','R_Foot'].map(k=>{let q=bones['Bip01_'+k].getWorldPosition(p.pos.clone()),a=q.x-s.f,b=q.z-s.g;return [a*Math.sin(s.yaw)+b*Math.cos(s.yaw),q.y-s.top,a*Math.cos(s.yaw)-b*Math.sin(s.yaw)]})]);if(!p.vault&&p.ground)break}out[n+early]=path}
return out})()`);save('joints',data)
log('wall',await ev(`(()=>{let s=sites.cut;start(s,0);step(15);keys();let a=[snap()];w.hurtPlayer(8,{x:p.pos.x-Math.sin(s.yaw),z:p.pos.z-Math.cos(s.yaw)});a.push(snap());step();a.push(snap());step(25);a.push(snap());return a})()`))
log('horse',await ev(`(()=>{reset(-40,236.5,-Math.PI/2);w.bringHorses(p);let h=w.animals.list.find(o=>o.tamed&&o.kind==='horse');reset(h.pos.x+1,h.pos.z,-Math.PI/2);let v=[h.pos.clone(),w.animalInteract(p)];keys('KeyW');step(70);v.push(snap());keys('KeyW ShiftLeft');step(80);v.push(snap());return v})()`))
}
