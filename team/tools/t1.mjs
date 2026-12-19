export default async({ev,sleep,log,frames})=>{
await sleep(3000)
const meta=await ev('(()=>{let g=__wl.renderer.getContext();return [location.search,innerWidth,innerHeight,g.getParameter(g.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL),__wl.places,Object.keys(__wl.land.hills),Object.keys(__wl.town)]})()')
log(JSON.stringify(meta));if(/swiftshader|llvmpipe/i.test(meta[3]))throw Error('software')
for(let i=0;i<=10;i++){
await ev(i<10?'__wl.travel('+i+');0':`(()=>{
let w=__wl,j=w.jeeps.list[0],p=w.land.hills.roads.find(r=>r.name==='Nainital Road').pts,k=w.input.keys
w.teleport(j.pos.x+1,j.pos.z);w.jeepInteract(w.player);if(!w.player.drive)throw Error('entry')
window.trace=[];let start=performance.now(),last=0
function steer(t){
let n=0,d=Infinity
p.forEach(([x,z],i)=>{let a=Math.hypot(x-j.pos.x,z-j.pos.z);if(a<d){d=a;n=i}})
if(t-last>1000){trace.push([n,d,j.speed].map(Math.round));last=t}
while(n<p.length-1&&Math.hypot(p[n][0]-j.pos.x,p[n][1]-j.pos.z)<6)n++
let a=Math.atan2(p[n][0]-j.pos.x,p[n][1]-j.pos.z)-j.yaw,b=Math.atan2(Math.sin(a),Math.cos(a))
k.KeyA=b>.035;k.KeyD=b<-.035;k.KeyW=j.speed<7
if(t-start<66000)requestAnimationFrame(steer)
}requestAnimationFrame(steer)})()`)
await sleep(3000)
const f=i<10?await frames(120):await ev(`new Promise(r=>{let a=[],s=performance.now(),l=s;function tick(t){a.push(t-l);l=t;if(t-s<60000)return requestAnimationFrame(tick);r({fps:a.length*1000/(t-s),p95Ms:a.sort((a,b)=>a-b)[Math.floor(a.length*.95)],trace})}requestAnimationFrame(tick)})`)
let info=await ev('({...__wl.renderer.info.render,pos:__wl.player.pos})')
log(JSON.stringify({i,f,info,b:i<10?await ev('__wl.budget()'):null}))
}}
