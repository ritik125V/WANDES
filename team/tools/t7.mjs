export default async({ev,log,sleep})=>{
let meta=await ev(`(()=>{window.w=__wl;let g=w.renderer.getContext();return [location.search,innerWidth,innerHeight,g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),w.places.map(p=>p.name)]})()`)
log(JSON.stringify({meta}));if(/swiftshader|llvmpipe/i.test(meta[3]))throw Error('No GPU')
let slow=new Set()
for(let dir of [1,-1])for(let j=0;j<10;j++){
let i=dir===1?j:9-j
let result=await ev(`new Promise(resolve=>{
let start=performance.now(),prev=start,early=[],warm=[],begin=0
w.setTime(12);w.setWeather('clear',.01);w.travel(${i})
function stats(t){let a=t.reduce((s,x)=>s+x,0);return {n:t.length,fps:+(1000*t.length/a).toFixed(2),p95:+t.sort((a,b)=>a-b)[Math.floor(.95*t.length)].toFixed(2)}}
function tick(){let t=performance.now(),dt=t-prev;prev=t
if(t-start<5000)early.push(dt)
if(begin)warm.push(dt)
else if(t-start>=30000)begin=t
if(!begin||t-begin<5000)return requestAnimationFrame(tick)
let c=w.renderer.domElement
resolve({name:w.places[${i}].name,early:stats(early),warm:stats(warm),ms:begin-start,size:[c.width,c.height],gpu:w.gpu(),pos:w.player.pos,draw:w.renderer.info.render})}requestAnimationFrame(tick)})`)
log(JSON.stringify({dir,i,...result}));if(result.warm.fps<40)slow.add(i)
}
if(meta[0].includes('q=high'))for(let i of slow){
await ev('w.travel('+i+');w.setWeather("clear",.01);0');await sleep(30000)
for(let trial=1;trial<=3;trial++)log(JSON.stringify({i,trial,budget:await ev('w.budget()')}))
}}
