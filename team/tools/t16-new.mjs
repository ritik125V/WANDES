import {prep,save,read,setup} from './t16-course.mjs'
export default async ctx=>{
await prep(ctx);let {ev,log}=ctx
let out=await ev(`(()=>{
let n=townM.colliderDebug(w.scene,true),a=w.scene.children.at(-1).geometry.attributes.position.array,b=[]
for(let j=0;j<n;j++){
let i=j*72,x=(a[i]+a[i+36])/2,z=(a[i+2]+a[i+38])/2,u=a[i+3]-a[i],v=a[i+5]-a[i+2],A=Math.hypot(u,v)/2,B=Math.hypot(a[i+21]-a[i+18],a[i+23]-a[i+20])/2
b.push([x,z,A,B,Math.atan2(-v,u),a[i+1],a[i+7]])}
townM.colliderDebug(w.scene,false);return b})()`)

save('newboxes',out)
await ev('('+setup+')('+JSON.stringify(out)+','+JSON.stringify(read('trees'))+')')
let sites=await ev('sites');save('newsites',sites);let data=[]
for(let n in sites){
let a=await ev(`(()=>{let a=[];for(let v of [0,1])for(let l of [0,1,2])for(let r of [0,35])for(let e of [0,1])a.push(trial('${n}',v,l,r,e));return a})()`)
data.push(...a);log(n,sites[n].H,a[4].kind,a[5].kind,a[4].max)}
save('newmatrix',data)
let v=await ev(`(()=>{let v={};for(let [n,s] of Object.entries(sites)){let a=[];for(let l of [0,1]){start(s,l,0,2.7);p.speed=0;w.motionDebug.motion.runT=0;let b=[];for(let i=0;i<160;i++){step();b.push([...snap(),(s.f-p.pos.x)*Math.sin(s.yaw)+(s.g-p.pos.z)*Math.cos(s.yaw)])}a.push(b)}v[n]=a}return v})()`)
save('newcontact',v)
}
