import {prep,save,read} from './t16-course.mjs'
import {pair} from './t16-photos.mjs'
export default async ctx=>{
let {ev,frames,log,sleep,shot}=ctx
await prep(ctx)
let info=await ev(`(async()=>{
let flora=window.flora
let near=w.scene.children.filter(o=>o.name=='trees-near'),q=model.matrix.clone(),m=p.pos.clone(),arr=[]
for(let x=-50;x<301&&!arr.length;x+=30)for(let z=215;z<600&&!arr.length;z+=35){
reset(x,z,0);pl.updateCamera(1,w.camera,t);w.camera.updateMatrixWorld();flora.updateFlora(0,p.pos,true,w.camera)
for(let i=4;i<near.length;i+=2){let o=near[i];for(let j=0;j<o.count;j++){o.getMatrixAt(j,q);m.setFromMatrixPosition(q);let b=o.geometry.attributes.position,lo=1e5,hi=-1e5,r=0;for(let h=0;h<b.count;h++){let y=b.getY(h);lo=Math.min(lo,y);hi=Math.max(hi,y)}let s=Math.hypot(...q.elements.slice(0,3));for(let h=0;h<b.count;h++)if(b.getY(h)<lo+1.5/s)r=Math.max(r,Math.hypot(b.getX(h),b.getZ(h))*s);if(r<.24)arr.push([i,m.x,m.z,(hi-lo)*s,r])}}}
let a=arr[0];if(a){let [i,x,z,H,r]=a;sites.thin={x,z,H,r,yaw:Math.PI/2,f:x-r,g:z}}
let sprint=[];reset(-40,240,-Math.PI/2);keys('KeyW ShiftLeft');step(120);keys('KeyD ShiftLeft');step(170);keys('KeyW ShiftLeft');w.cam.yaw=p.yaw+Math.PI;sprint.push(snap());press('Space');for(let i=0;i<50;i++){step();sprint.push(snap())}
let contacts={};for(let name of ['thin','pine','house','drop','lamp','rock','cut','bench','rail','parapet','terrace'])if(sites[name]){
let s=sites[name];contacts[name]=[];for(let l of [0,1]){start(s,l,0,2.7);p.speed=0;w.motionDebug.motion.runT=0;let data=[];for(let i=0;i<160;i++){step();data.push([...snap(),Math.hypot(p.pos.x-s.x,p.pos.z-s.z)])}contacts[name].push(data)}}
let retest={};for(let n of Object.keys(sites))retest[n]=[trial(n,0,1,0,0),trial(n,0,1,0,1)]
let matrix=[];if(a)for(let v of [0,1])for(let l of [0,1,2])for(let r of [0,35])for(let e of [0,1])matrix.push(trial('thin',v,l,r,e))
return {retest,a,sprint,contacts,matrix,thin:sites.thin}})()`)
save('follow',info);log(info.a)
if(info.thin){save('sites',{...read('sites'),thin:info.thin});save('trees',[read('trees')[0],info.a])}

await ev('start(sites.thin,1,0,2.7);p.speed=0;w.motionDebug.motion.runT=0;0')
for(let i=0;i<4;i++){await ev('step('+[0,29,17,19][i]+');pl.updateCamera(1,w.camera,t);w.camera.updateMatrixWorld();flora.updateFlora(0,p.pos,true,w.camera);w.scene.children.filter(o=>o.name=="trees-far"||o.name=="trees-mid").forEach(o=>o.visible=false);0');await pair(ctx,'thin',i,-1.18)}
}
