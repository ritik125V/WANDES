import {world,hAt} from '../../src/world/data.js'
import fs from 'node:fs'
world.H=Float32Array.from(new Uint16Array(fs.readFileSync('public/assets/world/height.bin').buffer),v=>v/50-50)
const h=JSON.parse(fs.readFileSync('public/assets/world/meta.json')).hills
let keep=[...h.plots,...h.pads].map(p=>[p.x+Math.sin(p.yaw)*(p.hd+.9),p.z+Math.cos(p.yaw)*(p.hd+.9),p.yaw,p.hw+.4,1.6])
for(let r of h.roads)for(let i=0;i<r.pts.length;i+=2)for(let pts of [...h.treks.map(t=>t.pts),...h.paths]){
let [x,z]=r.pts[i],q=pts.find(([a,b],j)=>j%2===0&&Math.abs(a-x)+Math.abs(b-z)<6.6);if(q)keep.push([q[0],q[1],0,3,3])}
function kept(x,z){return keep.some(([a,b,t,w,d])=>Math.abs((x-a)*Math.cos(t)-(z-b)*Math.sin(t))<w&&Math.abs((x-a)*Math.sin(t)+(z-b)*Math.cos(t))<d)}
let out=[]
for(let {name,pts:P} of h.roads)for(let s of [-1,1]){
let walls=[],prev
function end(){if(walls.length&&walls.length<3)out.push({...walls[0],type:'invisible',value:walls.length});walls=[]}
P.forEach(([x,z,y],i)=>{
let [a,b]=P[Math.max(i-2,0)],[c,d]=P[Math.min(i+2,P.length-1)],t=Math.atan2(c-a,d-b),nx=-s*Math.cos(t),nz=s*Math.sin(t),X=x+nx*3.55,Z=z+nz*3.55
let clear=kept(x+nx*3.9,z+nz*3.9),o={name,i,x:X,z:Z,y,nx,nz}
if(!clear&&hAt(x+nx*6.6,z+nz*6.6)<y-1){
let gap=y-hAt(X,Z)
if(Math.abs(gap)>.12)out.push({...o,type:'base',value:gap})
if(prev){
let d=Math.hypot(X-prev.x,Z-prev.z)
if(Math.abs(d-2)>.24)out.push({...o,type:'spacing',value:d})}
prev=o
}else prev=null
if(!clear&&hAt(x+nx*5,z+nz*5)>y+1.4)walls.push({...o,x:x+nx*4.1,z:z+nz*4.1});else end()
});end()}
let chosen=[]
for(let type of ['base','spacing','invisible']){
let arr=out.filter(o=>o.type===type).sort((a,b)=>Math.abs(b.value-(type==='spacing'?2:0))-Math.abs(a.value-(type==='spacing'?2:0)))
for(let o of arr)if(!chosen.some(p=>Math.hypot(o.x-p.x,o.z-p.z)<12)&&chosen.filter(p=>p.type===type).length<9)chosen.push(o)}
export default chosen
