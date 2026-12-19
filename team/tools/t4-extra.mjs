export default async({ev,log,frames,shot})=>{
const report=async(tag,fn)=>log(JSON.stringify({tag,result:await ev('('+fn+')()')}))
await report('sitStart',()=>{w.standUp();let s=w.town.seats[0];go(s.x,s.z);return s})
await frames(25)
await report('sitKey',()=>{let a=w.town.prompt;press('KeyE');return [a,!!p.sit,snap()]})
await frames(15)
await report('digit',()=>{press('Digit3');return [!!p.sit,snap()]})
await frames(25);await shot('T4-travel')
await report('return',()=>[!!p.sit,snap(),step(10,'KeyW')])
await report('tight',()=>{
let out=[]
for(let j of w.jeeps.list){
let P=w.land.hills.roads[j.id].pts
for(let i of [58,87,151,194,215,250,279])for(let s of [-1,1]){
let [x,z]=P[i],yaw=Math.atan2(P[i+1][0]-P[i-1][0],P[i+1][1]-P[i-1][1])
x+=s*2.1*Math.cos(yaw);z-=s*2.1*Math.sin(yaw)
go(x,z);j.pos.set(x,w.hAt(x,z),z);j.y=j.pos.y;j.yaw=yaw;j.speed=j.pitch=j.roll=j.steer=0;w.jeepInteract(p);step(12);let before=snap();w.jeepInteract(p);let after=snap();out.push([j.id,i,s,before,after,step(6)])}}
return out})
await report('barrier',()=>{
let out=[]
for(let j of w.jeeps.list){
let P=w.land.hills.roads[j.id].pts
for(let i of j.id?[58,48,202,250,64,10]:[443,499,388,87,112,277,65]){
let [x,z,y]=P[i],t=Math.atan2(P[i+2][0]-P[i-2][0],P[i+2][1]-P[i-2][1])
for(let s of [-1,1]){
let yaw=t+s*Math.PI/2
if(w.hAt(x+6.6*Math.sin(yaw),z+6.6*Math.cos(yaw))>=y-1)continue
go(x,z);j.pos.set(x,w.hAt(x,z),z);j.y=j.pos.y;j.yaw=yaw;j.speed=j.pitch=j.roll=j.steer=0;w.jeepInteract(p);let start=snap(),end=step(150,'KeyW ShiftLeft');out.push([j.id,i,s,start,end,Math.hypot(end[0]-x,end[2]-z)]);j.speed=0;w.jeepInteract(p)}}}
return out})
await report('swimJump',()=>{go(170,300,180,300);step(40);let a=snap();press('Space');return [a,step(15),step(100,'KeyW ShiftLeft')]})
}
