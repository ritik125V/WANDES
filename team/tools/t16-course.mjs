import {init} from './t16-init.mjs'
import fs from 'node:fs'
export const save=(n,x)=>fs.writeFileSync('team/reports/T16-'+n+'.json',JSON.stringify(x))
export const read=n=>JSON.parse(fs.readFileSync('team/reports/T16-'+n+'.json'))
export function setup(boxes,trees){
let sites={},abs=Math.abs
function offer(name,score,s){if(!sites[name]||sites[name].score>score)sites[name]={...s,score}}
for(let [x,z,a,b,y,l,u] of boxes)for(let d of [-1,1]){
a=+a.toFixed(3);b=+b.toFixed(3)
let yaw=y+(a<b?Math.PI/2:0)+(d<0?Math.PI:0),dx=Math.sin(yaw),dz=Math.cos(yaw),r=Math.min(a,b),f=x-r*dx,g=z-r*dz,h=w.hAt(f-.36*dx,g-.36*dz),end=w.hAt(x+(r+.45)*dx,z+(r+.45)*dz),v=townM.townVaultScan(f-.36*dx,g-.36*dz,h,dx,dz,3,1.9),top=v&&abs(v.enter-.36)<.08?v.top:u,H=top-h,s={x,z,r,yaw,f,g,H,top,drop:h-end},score=abs(h-end)+(v?0:2)+abs(w.hAt(f-1.9*dx,g-1.9*dz)-h)
if(a==.15&&b>.55&&b<1.7){
if(h-end>1.8&&H>.3&&H<1.05)offer('drop',end-h,s)
else if(H>.32&&H<.54)offer('low',score,s)
else if(H>=.55&&H<1.05)offer(top>u-.5?'beam':'parapet',score,s)}
if(a>=.25&&a<.5&&b>.6&&b<1.5&&H>1.1&&H<2.15)offer('cut',score+abs(H-1.6),s)
if(b==.3&&a>2&&H>1.06&&H<2.19)offer('terrace',abs(top-end),s)
if(b==.3&&a<2&&a>.5)offer('counter',score+abs(H-1.2),s)
for(let [n,A,B] of [['cairn',.28,.28],['stone',.26,.13],['bench',.95,.28],['pole',.14,.14],['sign',.1,.1],['tent',1,1.3],['jeep',.9,2],['rail',11,.06]])if(a==A&&b==B)offer(n,score+(n=='rail'?abs(H-.98):0),s)
if(a>2&&b>2&&u-l>7)offer('house',score,s)
}
function point(n,x,z,r,H,yaw=Math.PI/2){sites[n]={x,z,r,H,yaw,f:x-r*Math.sin(yaw),g:z-r*Math.cos(yaw)}}
point('lamp',175.99-10.5*Math.cos(.25)+6.5*Math.sin(.25),511.12+10.5*Math.sin(.25)+6.5*Math.cos(.25),.05,3.75,.25-Math.PI/2)
for(let [i,x,z,h,r] of trees)point(i?'thin':'pine',x,z,r,h)
point('rock',-545.16,-48.516,0,null)
function start(s,pace=1,angle=0,dist=.36){
let y=s.yaw+angle*Math.PI/180,x=s.f-dist*Math.sin(y),z=s.g-dist*Math.cos(y)
reset(x,z,y);keys(pace?'KeyW ShiftLeft':'KeyW');p.speed=[1.4,5,5.9][pace];w.motionDebug.motion.runT=[0,1.8,5][pace];return snap()}
function trial(n,view,pace,angle,early){
let s=sites[n];w.cam.fpv=!!view;let a=start(s,pace,angle,early?(pace?1.8:1.3):.36),peak=a[1],min=1e3,max=0,air=0
press('Space');step();let kind=p.vault?.kind||(!p.ground?'jump':'none'),after=p.vault?.after,i=1
for(;i<300;i++){peak=Math.max(peak,p.pos.y);if(!p.ground)air++;if(!p.vault&&p.ground)break;let q=p.pos.clone();step();max=Math.max(max,q.distanceTo(p.pos))}
let b=snap(),over=(b[0]-s.f)*Math.sin(s.yaw)+(b[2]-s.g)*Math.cos(s.yaw)-2*s.r;step(12)
return {n,view,pace,angle,early,a,kind,after,i,air,peak:peak-a[1],max,b,over,c:snap()}}
Object.assign(window,{sites,start,trial})
}
export async function prep(ctx,existing=true){
await init(ctx);let {ev,log,sleep}=ctx
await sleep(1800);log(await ev("[['climb','vault','jumpRun','land','hitHead'].map(pl.hasMove),em.EMOTES.filter(e=>pl.hasMove(e.id)).map(e=>e.id),Object.keys(w.animals),Object.keys(w.jeeps)]"))
await ev('('+setup+')('+JSON.stringify(read('boxes'))+','+JSON.stringify(read('trees'))+')')
if(existing)await ev('Object.assign(sites,'+JSON.stringify(read('sites'))+');0')
}
export default async ctx=>{
await prep(ctx,false);let {ev,log}=ctx
let sites=await ev('sites');save('sites',sites);let out=[],coll={}
for(let n in sites){
let data=await ev(`(()=>{let a=[],b=[];for(let v of [0,1])for(let l of [0,1,2])for(let r of [0,35])for(let e of [0,1])a.push(trial('${n}',v,l,r,e));let s=sites['${n}'];for(let l of [0,1])for(let r of [0,35]){start(s,l,r,1.8);let path=[];for(let i=0;i<105;i++){step();path.push([...snap().slice(0,4),(s.f-p.pos.x)*Math.sin(s.yaw)+(s.g-p.pos.z)*Math.cos(s.yaw)])}b.push(path)}return [a,b]})()`)
out.push(...data[0]);coll[n]=data[1];log(n,sites[n].H,data[0][4].kind,data[0][4].i,data[1][0].at(-1)[4])}
save('matrix',out);save('contact',coll)
}
