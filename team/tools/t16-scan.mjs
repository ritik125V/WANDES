import {init} from './t16-init.mjs'
import fs from 'node:fs'
export default async ctx=>{
let {ev,shot,frames,log}=ctx
await init(ctx)
log(await ev('[Object.keys(bones).filter(x=>/hand$|foot$|toeBase$|hips$|leg$|head$/i.test(x)),w.town.roads.map(r=>r.name),em.EMOTES.filter(e=>pl.hasMove(e.id)).map(e=>e.id),Object.keys(w.people.list[0]),w.town.seats[0]]'))
let out=await ev(`(()=>{
let n=w.colliders(true),a=w.scene.children.at(-1).geometry.attributes.position.array,b=[]
for(let j=0;j<n;j++){
let i=j*72,x=(a[i]+a[i+36])/2,z=(a[i+2]+a[i+38])/2,u=a[i+3]-a[i],v=a[i+5]-a[i+2],A=Math.hypot(u,v)/2,B=Math.hypot(a[i+21]-a[i+18],a[i+23]-a[i+20])/2
b.push([x,z,A,B,Math.atan2(-v,u),a[i+1],a[i+7]])}
w.colliders(false);return b})()`)
fs.writeFileSync('team/reports/T16-boxes.json',JSON.stringify(out));log(out.length)
await ev('w.travel(3);0');await frames(20)
let trees=await ev(`(()=>{let a=[],m=p.pos.clone(),q=model.matrix.clone();w.scene.children.filter(o=>o.name==='trees-near').forEach((o,i)=>{if(i%2)return;for(let j=0;j<o.count;j++){o.getMatrixAt(j,q);m.setFromMatrixPosition(q);let b=o.geometry.attributes.position,lo=1e5,hi=-1e5,r=0;for(let h=0;h<b.count;h++){let y=b.getY(h);lo=Math.min(lo,y);hi=Math.max(hi,y)}let s=Math.hypot(...q.elements.slice(0,3));for(let h=0;h<b.count;h++)if(b.getY(h)<lo+1.5/s)r=Math.max(r,Math.hypot(b.getX(h),b.getZ(h))*s);a.push([i,m.x,m.z,(hi-lo)*s,r])}});return a})()`)
fs.writeFileSync('team/reports/T16-trees.json',JSON.stringify(trees))
await ev('w.travel(8);w.colliders(true);0');await frames(15);await shot('T16-wire')
}
