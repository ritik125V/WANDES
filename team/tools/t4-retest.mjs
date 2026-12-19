export default async({ev,log,frames,sleep,shot})=>{
const run=async(tag,fn)=>log(JSON.stringify({tag,result:await ev('('+fn+')()')}))
await ev(`Object.assign(window,{w:__wl,p:__wl.player,k:__wl.input.keys,go:__wl.teleport,step:(n,keys='')=>{for(let key in k)k[key]=false;for(let key of keys.split(' '))if(key)k[key]=true;for(let i=0;i<n;i++)w.updatePlayer(1/60,i/60);for(let key in k)k[key]=false;return snap()},snap:()=>[p.pos.x,p.pos.y,p.pos.z,p.speed,p.vy,+p.swimming,+!!p.mount,+!!p.drive].map(v=>+v.toFixed(3)),press:code=>{for(let t of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(t,{code}))}});0`)
for(let i of [0,1]){
await ev(`window.j=w.jeeps.list[${i}];go(j.pos.x+1.4*Math.cos(j.yaw),j.pos.z-1.4*Math.sin(j.yaw),j.pos.x,j.pos.z);0`)
await frames(25)
await run('drive'+i,()=>{let a=[snap(),w.jeeps.prompt];press('KeyE');a.push(snap());if(!p.drive)return a
a.push(step(90,'KeyW ShiftLeft Space'));press('KeyE');a.push(snap(),step(22,'KeyS'),step(60,'KeyS KeyA'),j.steer,step(45,'KeyW KeyD'),j.steer);j.speed=0;press('KeyE');a.push(snap());return a})}
await run('rocks',()=>{let a=[];w.scene.traverse(o=>{if(o.name==='rocks')for(let i=0;i<o.count;i++){let m=o.instanceMatrix.array.slice(16*i,16*i+16),r=Math.hypot(...m.slice(0,3)),x=m[12],z=m[14];if(r>1.3&&Math.hypot(x,z)<800)a.push([x,z,r])}})
return a.slice(0,5).map(([x,z,r])=>{go(x-r-1,z,x,z);return [x,z,r,snap(),step(150,'KeyW ShiftLeft')]})})
await run('wild',()=>{window.horse=w.animals.list.find(a=>a.kind==='horse'&&!a.tamed&&!a.gone&&a.flee<=0);let {x,z}=horse.pos;go(x+1.6,z,x,z);return [snap(),horse.tamed]})
await frames(20)
await run('calm',()=>[horse.root.visible,horse.flee,w.animalInteract(p),horse.calming,horse.pos])
await sleep(8500)
await run('mount',()=>[horse.tamed,horse.calm,w.animalInteract(p),p.mount===horse,snap()])
await frames(25);await shot('T4-horse')
await run('ride',()=>{if(!p.mount)return false;let a=[step(180,'KeyW ShiftLeft'),step(30,'KeyW ShiftLeft KeyD')];press('KeyE');return [...a,snap()]})
}
