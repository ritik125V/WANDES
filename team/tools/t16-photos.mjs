import {prep,save,read} from './t16-course.mjs'
export async function pair(ctx,n,i,side=1.23){
let {ev,frames,shot}=ctx
await ev('window.y0=w.cam.yaw;0')
for(let v of [3,1]){
await ev(`w.cam.yaw=y0+(${v}==3?${side}:0);w.cam.fpv=${v}==1;w.cam.dist=3.35;w.cam.pitch=${v}==3?.23:.54;w.cam.tgt.copy(p.pos).y+=w.cam.fpv?1.62:1.08;pl.updateCamera(.4,w.camera,t);0`)
await ev("window.renderQA?.()");await frames(2);await shot('T16-'+n+'-'+v+'p-'+i)}
await ev('w.cam.fpv=false;w.cam.yaw=y0;0')
}
export default async ctx=>{
await prep(ctx);let {ev,log,frames}=ctx
let M=read('matrix'),out={}
await ev(`window.joints=s=>{model.updateMatrixWorld(true);return [snap(),...['L_Hand','R_Hand','L_Foot','R_Foot'].map(n=>{let q=bones['Bip01_'+n].getWorldPosition(p.pos.clone()),a=q.x-s.f,b=q.z-s.g;return [a*Math.sin(s.yaw)+b*Math.cos(s.yaw),q.y-s.top,a*Math.cos(s.yaw)-b*Math.sin(s.yaw)]})]};0`)
for(let n of (process.env.LIST||'stone beam parapet cut terrace rail').split(' ')){
let early=['beam','parapet','rail'].includes(n),m=M.find(q=>q.n==n&&q.pace==1&&!q.view&&!q.angle&&q.early==+early)
let f=m?.i||65,points=[0,Math.round(f*.32),Math.round(f*.63),f]
let code='start(sites.'+n+',1,0,'+(early?1.8:.36)+');press("Space")'
if(n=='drop'||n=='lamp'||n=='thin'||n=='pine'||n=='house'||n=='rock'){code='start(sites.'+n+',1,0,2.7);p.speed=0;w.motionDebug.motion.runT=0';points=[0,36,50,76]}
if(n=='miss'){code='start(sites.terrace,1,0,1.8);press("Space")';points=[0,13,26,40]}
if(n=='fall'||n=='stand'||n=='runjump'||n=='stop'||n=='turn'||n=='limp'||n=='sprint'||n=='tired'||n=='stairs'){
code='reset(-40,240,-Math.PI/2);keys("KeyW ShiftLeft");'
if(n=='fall'){code+='keys();p.pos.y+=5;p.ground=false';points=[1,32,52,109]}
if(n=='stand'){code+='keys();press("Space")';points=[0,10,19,32]}
if(n=='runjump'){code+='step(80);press("Space")';points=[0,8,17,27]}
if(n=='stairs'){code='reset(130.754,454.289,4.391);keys("KeyW ShiftLeft");p.speed=5;press("Space")';points=[0,2,8,22]}
if(n=='stop'){code+='step(120);keys()';points=[0,8,17,36]}
if(n=='turn'){code+='step(120);keys("KeyD ShiftLeft")';points=[0,3,9,20]}
if(n=='limp'){code+='w.vitals.hp=25;w.vitals.hurtT=0';points=[0,30,59,88]}
if(n=='tired'){code+='w.vitals.en=3';points=[0,58,82,132]}
if(n=='sprint'){code+='step(120);keys("KeyD ShiftLeft")';points=[0,65,120,170]}
}
log(n,points);await ev(code+';0');await frames(3)
let prev=0;out[n]=[]
for(let [i,k] of points.entries()){
out[n].push(...await ev(`(()=>{let a=[];for(let i=0;i<${k-prev};i++){step(1,true);a.push(joints(sites.${n}||sites.beam))}return a})()`));prev=k
await pair(ctx,n,i)}
save(process.env.TAG||'poses',out)
}}
