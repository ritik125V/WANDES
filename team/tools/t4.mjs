export default async({ev,log,frames,sleep,shot})=>{
const run=async(tag,fn)=>{try{log(JSON.stringify({tag,result:await ev('('+fn+')()')}))}catch(e){log(tag,e.message)}}
await ev(`Object.assign(window,{w:__wl,p:__wl.player,k:__wl.input.keys,go:__wl.teleport,step:(n,keys='')=>{for(let key in k)k[key]=false;for(let key of keys.split(' '))if(key)k[key]=true;for(let i=0;i<n;i++)w.updatePlayer(1/60,i/60);for(let key in k)k[key]=false;return snap()},snap:()=>[p.pos.x,p.pos.y,p.pos.z,p.speed,p.vy,+p.swimming,+!!p.mount,+!!p.drive].map(v=>+v.toFixed(3)),press:code=>{for(let t of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(t,{code}))}});0`)
await run('walk',()=>{
let a=[]
for(let [x,z,l,m] of [[-40,240,-50,240],[170,300,180,300],[84,272,170,300],[-360,216,-370,211],[-541,35,-545,30],[226.71,685.38,225,690],[175,509,161,452],[-356,209,-360,216]]){
for(let key of ['KeyW','KeyW ShiftLeft']){go(x,z,l,m);step(40);a.push([key,snap(),step(120,key)])}}
go(-40,240,-50,240);step(60);let b=snap();press('Space');return [a,b,step(18),step(70)]})
await run('stairs',()=>w.land.hills.plots.filter(q=>q.kind==='house'&&q.y-q.road>.3).map(q=>{
let n=Math.ceil((q.y-q.road)/.2),st=Math.min(.3,(q.hw*2-1.5)/n),u=q.hw-.45-(n-.5)*st,v=q.hd+.975,c=Math.cos(q.yaw),s=Math.sin(q.yaw),x=q.x+c*u+s*v,z=q.z-s*u+c*v
go(x,z,x+c,z-s);step(2);let start=snap(),peak=p.pos.y
for(let i=0;i<180;i++){step(1,'KeyW');peak=Math.max(peak,p.pos.y)}
return [start,snap(),+peak.toFixed(2),q.y]}))
await run('door',()=>{let h=w.houses.haunted,d=h.doors[0],u=d.u+d.w/2,v=d.v+1,x=h.x+u*h.cos+v*h.sin,z=h.z-u*h.sin+v*h.cos
go(x,z,x-h.sin,z-h.cos);step(30);let a=snap(),b=step(75,'KeyW');return [a,b,w.interact(p),d.target]})
await frames(95)
await run('inside',()=>[snap(),step(90,'KeyW'),w.houses.inside])
await frames(25);await shot('T4-house')
await run('rock',()=>{let rocks=[];w.scene.traverse(o=>{if(o.name==='rocks')for(let i=0;i<o.count;i++){let m=o.instanceMatrix.array.slice(16*i,16*i+16),r=Math.hypot(...m.slice(0,3));if(r>2)rocks.push([m[12],m[14],r])}})
return rocks.slice(0,3).map(([x,z,r])=>{go(x-r-1,z,x,z);return [x,z,r,snap(),step(150,'KeyW ShiftLeft')]})})
await run('bench',()=>{let a=w.town.seats[0];go(a.x,a.z);w.sitDown(a);press('Digit3');return [snap(),!!p.sit,step(1),step(20,'KeyW')]})
await run('jeeps',()=>w.jeeps.list.map(j=>{
let {x,z}=j.pos;go(x+1.4*Math.cos(j.yaw),z-1.4*Math.sin(j.yaw));press('KeyE');let a=[snap()];if(!p.drive)return a
a.push(step(90,'KeyW ShiftLeft Space'));press('KeyE');a.push(snap(),step(22,'KeyS'),step(60,'KeyS KeyA'),step(45,'KeyW KeyD'));j.speed=0;press('KeyE');a.push(snap());return a}))
await run('fixtures',()=>{
let out=[]
for(let j of w.jeeps.list){
let r=w.land.hills.roads[j.id],P=r.pts
for(let i of [65,87,194,215,279,315,-1]){
let [x,z]=i<0?[82,300]:P[i],yaw=i<0?Math.PI/2:Math.atan2(P[i+1][0]-x,P[i+1][1]-z)
go(x,z);j.pos.set(x,w.hAt(x,z),z);j.y=j.pos.y;j.yaw=yaw;j.speed=0;j.pitch=j.roll=j.steer=0;w.jeepInteract(p)
let a=snap(),b=step(300,'KeyW ShiftLeft'),c=step(60,'KeyS');j.speed=0;w.jeepInteract(p);out.push([j.id,i,a,b,c,snap()])}}
return out})
await run('wild',()=>{window.horse=w.animals.list.find(a=>a.kind==='horse'&&!a.tamed);let {x,z}=horse.pos;go(x+1.6,z,x,z);return [snap(),horse.tamed]})
await frames(20)
await run('calm',()=>[horse.root.visible,horse.flee,w.animalInteract(p),horse.calming,horse.pos])
await sleep(8500)
await run('ride',()=>{let a=[horse.tamed,horse.calm,w.animalInteract(p),p.mount===horse,snap()];if(!p.mount){let h=w.animals.list.find(a=>a.tamed&&a.kind==='horse');go(h.pos.x+1,h.pos.z);return a}return [...a,step(180,'KeyW ShiftLeft'),step(30,'KeyW ShiftLeft KeyD'),w.animalInteract(p),snap()]})
await run('seatTravel',()=>{let s=w.town.seats[0];go(s.x,s.z);w.sitDown(s);press('Digit3');return [snap(),!!p.sit,step(1),step(10,'KeyW')]})
}
