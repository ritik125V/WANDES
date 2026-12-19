// Every 10 m plus endpoints. Inspect both sides every 0.25 m inside each interval.
function survey(){
const {land,hAt}=__wl,h=land.hills,rm=land.road
function mask(x,z){
let u=(x+1024)/2,v=(z+1024)/2,i=Math.floor(u),j=Math.floor(v),k=j*1025+i,a=u-i,b=v-j
return ((rm[k]*(1-a)+rm[k+1]*a)*(1-b)+(rm[k+1025]*(1-a)+rm[k+1026]*a)*b)/255}
let keep=[...h.plots,...h.pads].map(p=>[p.x+Math.sin(p.yaw)*(p.hd+.9),p.z+Math.cos(p.yaw)*(p.hd+.9),p.yaw,p.hw+.4,1.6])
for(let p of h.plots)keep.push([p.x,p.z,p.yaw,p.hw+1.5,p.hd+1.5])
for(let r of h.roads)for(let i=0;i<r.pts.length;i+=2)for(let pts of [...h.treks.map(t=>t.pts),...h.paths]){
let [x,z]=r.pts[i],q=pts.find(([a,b],j)=>j%2===0&&Math.abs(a-x)+Math.abs(b-z)<6.6);if(q)keep.push([q[0],q[1],0,3,3])}
function kept(x,z){return keep.some(([a,b,t,w,d])=>Math.abs((x-a)*Math.cos(t)-(z-b)*Math.sin(t))<w&&Math.abs((x-a)*Math.sin(t)+(z-b)*Math.cos(t))<d)}
let rows=[]
for(let [id,{pts:P}] of h.roads.entries()){
let cum=[0];for(let i=1;i<P.length;i++)cum.push(cum[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]))
const L=cum.at(-1)
function point(i,s){
let [a,b]=P[Math.max(i-2,0)],[c,d]=P[Math.min(i+2,P.length-1)],t=Math.atan2(c-a,d-b),[x,z,y]=P[i],nx=-s*Math.cos(t),nz=s*Math.sin(t),X=x+nx*3.3,Z=z+nz*3.3
return {x,z,nx,nz,X,Z,Y:Math.max(y+.035,hAt(X,Z)+.03),skip:kept(X,Z)}}
for(let s of [-1,1]){
let pts=P.map((_,i)=>point(i,s)),i=0
function sample(m){
while(i<P.length-2&&cum[i+1]<m)i++
let a=pts[i],b=pts[i+1],t=(m-cum[i])/(cum[i+1]-cum[i]),mix=k=>a[k]+t*(b[k]-a[k]),x=mix('x'),z=mix('z'),X=mix('X'),Z=mix('Z'),nx=X-x,nz=Z-z,r=Math.hypot(nx,nz);nx/=r;nz/=r
let edge=0;while(edge<6&&mask(x+nx*edge,z+nz*edge)>=.375)edge+=.025
let gap=mix('Y')-hAt(X,Z)
return {m,x,z,X,Z,r,edge,mask:mask(X,Z),gap,skip:a.skip,angle:Math.atan2(b.x-a.x,b.z-a.z)}}
for(let from=0;from<L;from+=10){
let list=[];for(let m=from;m<Math.min(from+10,L);m+=.25)list.push(sample(m))
if(from+10>=L)list.push(sample(L))
let painted=list.filter(p=>!p.skip),min=painted.slice().sort((a,b)=>a.mask-b.mask)[0],max=painted.slice().sort((a,b)=>b.gap-a.gap)[0],sink=painted.slice().sort((a,b)=>a.gap-b.gap)[0]
let edges=list.map(p=>p.edge)
rows.push({id,s,from,to:Math.min(from+10,L),station:list[0],end:list.at(-1),min,max,sink,lo:Math.min(...edges),hi:Math.max(...edges),span:Math.max(...edges)-Math.min(...edges)})}
}}
return rows}
export default async({ev,frames,log,shot})=>{
await ev('window.w=__wl;w.setTime(12);w.setWeather("clear",.01);w.cam.fpv=false;w.cam.pitch=1.15;w.cam.dist=10;0')
let rows=await ev('('+survey+')()')
for(let r of rows)log(JSON.stringify(r))
for(let r of rows.filter(r=>r.s===1)){
let p=r.station,b=r.end,tag='T8-'+(r.id?'S':'N')+'-'+r.from
await ev('w.teleport('+((p.x+b.x)/2)+','+((p.z+b.z)/2)+');w.cam.pitch=1.25;w.cam.dist=13;w.cam.yaw='+(p.angle+Math.PI)+';0')
await frames(8);await shot(tag,.5)
}
await ev('w.cam.pitch=1.15;w.cam.dist=10;0')
for(let id of [0,1]){
let chosen=[]
for(let key of ['max','min','sink','span']){
let score=r=>key==='max'?r.max?.gap:key==='sink'?-r.sink?.gap:key==='min'?1-r.min?.mask:r.hi<5.95?r.span:0
let n=0
for(let r of rows.filter(r=>r.id===id&&score(r)>({max:.14,sink:.015,min:.625,span:.5})[key]).sort((a,b)=>score(b)-score(a))){
let p=key==='span'?r.station:r[key]
if(chosen.some(v=>Math.abs(v-p.m)<9))continue
chosen.push(p.m)
let tag='T8-'+(id?'S':'N')+'-'+r.from+'-'+key
log(JSON.stringify({tag,id,s:r.s,from:r.from,p,span:r.span}))
await ev('w.teleport('+p.x+','+p.z+');w.cam.yaw='+(p.angle+Math.PI)+';0');await frames(12);await shot(tag)
if(++n>=6)break
}
}}
}
