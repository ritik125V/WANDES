import {prep,save,read} from './t16-course.mjs'
export default async ctx=>{
await prep(ctx);let {ev,log,frames}=ctx
let a=await ev(`(()=>{
let o={},flat=()=>reset(-40,240,-Math.PI/2),run=()=>keys('KeyW ShiftLeft')
for(let v of [0,1]){
w.cam.fpv=!!v
for(let [n,x,z,y] of [['level',-40,240,-Math.PI/2],['hill',-360,216,-2.034],['down',-370,211,1.107],['rock',-549.108,-48.516,Math.PI/2],['limp',-40,240,-Math.PI/2],['tired',-40,240,-Math.PI/2],['turn',-40,240,-Math.PI/2],['stop',-40,240,-Math.PI/2]]){
reset(x,z,y);if(n=='limp'){w.vitals.hp=25;w.vitals.hurtT=0};if(n=='tired')w.vitals.en=3;run();let b=[]
for(let i=0;i<330;i++){if(i==120&&n=='turn')keys('KeyD ShiftLeft');if(i==120&&n=='stop')keys();let q=p.pos.clone();step(1,true);b.push([...snap(),60*Math.hypot(q.x-p.pos.x,q.z-p.pos.z),p.yaw,+p.limp,+p.tired])}o[n+v]=b}
for(let [n,x,z,y] of [['standing'],['running'],['sprint'],['up',-360,216,-2.034],['downJump',-370,211,1.107],['steps',130.754,454.289,4.391],['off',127.9,453.34,1.249],...[1,2,2.6,2.7,3,5,7].map(i=>[i])]){
if(x)reset(x,z,y);else flat();if(typeof n=='number'){p.pos.y+=n;p.ground=false;p.vy=0}else{if(n!='standing'){run();if(x){p.speed=5;w.motionDebug.motion.runT=1.8}else if(n=='sprint'){step(120,true);keys('KeyD ShiftLeft');step(170,true);keys('KeyW ShiftLeft');w.cam.yaw=p.yaw+Math.PI}else step(80,true)}press('Space')}
let b=[snap()];for(let i=0;i<145;i++){step(1,true);b.push([...snap(),p.landT||0,w.vitals.hp])}o[n+'J'+v]=b}
}return o})()`)
save('motion2',a)
await ev('Object.assign(sites,'+JSON.stringify(read('newsites'))+');window.bb='+JSON.stringify(read('newboxes'))+';0')
let x=await ev(`(()=>{
let result={},best=0
for(let [x,z,a,b,y,l,u] of bb)if(Math.abs(a-.15)<.001&&b>.55&&b<1.7)for(let d of [1,-1]){
let yaw=y+Math.PI/2+(d<0?Math.PI:0),dx=Math.sin(yaw),dz=Math.cos(yaw),f=x-a*dx,g=z-a*dz,h=w.hAt(f-.36*dx,g-.36*dz),end=w.hAt(x+(a+2.5)*dx,z+(a+2.5)*dz),v=townM.townVaultScan(f-.36*dx,g-.36*dz,h,dx,dz,3,1.9)
if(v&&Math.abs(v.enter-.36)<.08&&v.top-h>.3&&v.top-h<1.05&&h-end>best&&Math.abs(w.hAt(f-2*dx,g-2*dz)-h)<.35){best=h-end;sites.drop={x,z,f,g,yaw,H:v.top-h,r:a,top:v.top,drop:best}}}
result.drop=sites.drop;result.tests=[]
for(let v of [0,1])for(let l of [0,1,2])for(let r of [0,35])for(let e of [0,1])result.tests.push(trial('drop',v,l,r,e))
for(let n of ['drop','cut','terrace','rail','beam','parapet','low','cairn','lamp','bench','house']){
let s=sites[n];result[n+'Paths']=[]
for(let deg of [0,35])for(let dist of [0,.36,1.8]){
start(s,1,deg,3.4);p.speed=0;w.motionDebug.motion.runT=0;let a=[],pressed=false
for(let i=0;i<175;i++){let d=((s.f-p.pos.x)*Math.sin(s.yaw)+(s.g-p.pos.z)*Math.cos(s.yaw))/Math.cos(deg*Math.PI/180)
if(!pressed&&dist&&d<=dist){press('Space');pressed=true}step();a.push([...snap(),d,+pressed])}result[n+'Paths'].push(a)}}
return result})()`)
save('confirm',x);log(x.drop)
}
