import {prep,save,read} from './t16-course.mjs'
export default async ctx=>{
await prep(ctx);let {ev,log,frames}=ctx
let a=await ev(`(()=>{
let o={},flat=()=>reset(-40,240,-Math.PI/2),run=()=>keys('KeyW ShiftLeft')
for(let v of [0,1]){
w.cam.fpv=!!v
for(let [n,x,z,y] of [['level',-40,240,-Math.PI/2],['hill',-360,216,-2.034],['down',-370,211,1.107],['rock',-549.108,-48.516,Math.PI/2],['limp',-40,240,-Math.PI/2],['tired',-40,240,-Math.PI/2],['turn',-40,240,-Math.PI/2],['stop',-40,240,-Math.PI/2]]){
reset(x,z,y);if(n=='limp')w.vitals.hp=25;if(n=='tired')w.vitals.en=3;run();let b=[]
for(let i=0;i<330;i++){if(i==120&&n=='turn')keys('KeyD ShiftLeft');if(i==120&&n=='stop')keys();let q=p.pos.clone();step(1,true);b.push([...snap(),60*Math.hypot(q.x-p.pos.x,q.z-p.pos.z),p.yaw,+p.limp,+p.tired])}o[n+v]=b}
for(let [n,x,z,y] of [['standing'],['running'],['sprint'],['up',-360,216,-2.034],['downJump',-370,211,1.107],['steps',130.754,454.289,4.391],['off',127.9,453.34,1.249],...[1,2,2.6,2.7,3,5,7].map(i=>[i])]){
if(x)reset(x,z,y);else flat();if(typeof n=='number'){p.pos.y+=n;p.ground=false;p.vy=0}else{if(n!='standing'){run();if(x){p.speed=5;w.motionDebug.motion.runT=1.8}else step(n=='sprint'?280:80,true)}press('Space')}
let b=[snap()];for(let i=0;i<145;i++){step(1,true);b.push([...snap(),p.landT||0,w.vitals.hp])}o[n+'J'+v]=b}
}return o})()`)
save('motion',a)
let tree
for(let i of [3,5,8,1,2,4]){
await ev('w.travel('+i+');0');await frames(12)
tree=await ev(`(()=>{let a=[],m=p.pos.clone(),q=model.matrix.clone();w.scene.children.filter(o=>o.name==='trees-near').forEach((o,i)=>{if(i%2||!i)return;for(let j=0;j<o.count;j++){o.getMatrixAt(j,q);m.setFromMatrixPosition(q);let b=o.geometry.attributes.position,lo=1e5,hi=-1e5,r=0;for(let h=0;h<b.count;h++){let y=b.getY(h);lo=Math.min(lo,y);hi=Math.max(hi,y)}let s=Math.hypot(...q.elements.slice(0,3));for(let h=0;h<b.count;h++)if(b.getY(h)<lo+1.5/s)r=Math.max(r,Math.hypot(b.getX(h),b.getZ(h))*s);a.push([i,m.x,m.z,(hi-lo)*s,r])}});return a.sort((a,b)=>a[4]-b[4])[0]})()`)
if(tree&&tree[4]<.25)break}
log(tree)
if(tree)save('trees',[read('trees')[0],tree])
log(await ev('w.jeeps.list.slice(0,2).map(j=>[j.pos,j.yaw])'))
}
