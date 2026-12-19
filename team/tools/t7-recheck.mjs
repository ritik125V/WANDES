export default async({ev,log,sleep,frames})=>{
await ev('window.w=__wl; w.setTime(12); w.setWeather("clear",.01);w.travel(7);0')
await sleep(30000)
for(let trial=0;trial<3;trial++){
await ev('w.travel(8);0')
await sleep(30000)
let f=await frames(151)
log(JSON.stringify({recheck:trial,...f,info:await ev('[w.player.pos,w.renderer.domElement.width,w.renderer.domElement.height,w.gpu()]')}))
if(f.fps>1&&f.avgMs<1000)break
}
await verify({ev,sleep,log})
}
import fs from 'node:fs'
async function compare(key){
let groups={ground:['terrain'],vegetation:['cards-meadow','cards-garden','plants3d'],'trees & props':['trees-near','trees-mid','trees-far','rocks'],water:['lake','river'],'sky & weather':['sky','clouds','weather'],other:['fauna','character','animals','houses']}
const raf=()=>new Promise(r=>requestAnimationFrame(r))
async function sample(){
for(let i=0;i<8;i++)await raf()
let t=performance.now(),a=[]
for(let i=0;i<35;i++){await raf();let n=performance.now();a.push(n-t);t=n}
return {median:a.sort((a,b)=>a-b)[17],ms:a.reduce((s,x)=>s+x)/a.length,calls:w.renderer.info.render.calls,tris:w.renderer.info.render.triangles}}
let rows=[]
for(let trial=0;trial<3;trial++){
let restore=[],a=await sample()
function set(o,k,v){let old=o[k];restore.push(()=>o[k]=old);o[k]=v}
if(key==='shadows'){set(w.renderer.shadowMap,'autoUpdate',false);set(w.renderer.shadowMap,'needsUpdate',false)}
else if(key==='post'){w.post.composer.passes.forEach((p,i)=>{if(i)set(p,'enabled',false);set(p,'renderToScreen',!i)})}
else{let mats=new Set();w.scene.traverse(o=>{if(o.material&&(groups[key].includes(o.name)||groups[key].includes(o.parent?.name)))for(let m of [o.material].flat())mats.add(m)});for(let m of mats)set(m,'visible',false)}
let b=await sample();restore.reverse().forEach(f=>f());let c=await sample()
rows.push({a,b,c,delta:(a.median+c.median)/2-b.median})}
return rows}
async function verify({ev,sleep,log}){
let all=fs.readFileSync('team/reports/T7-high.log','utf8').split('\n').filter(s=>s.startsWith('{"i":')).map(s=>JSON.parse(s))
for(let i of [...new Set(all.map(d=>d.i))].reverse()){
let a=all.filter(d=>d.i===i).map(d=>d.budget.groups)
let med=k=>a.map(g=>g[k].ms).sort((a,b)=>a-b)[1]
let key=Object.keys(a[0]).sort((x,y)=>med(y)-med(x))[0]
if(i!==8){await ev('w.travel('+i+');w.setTime(12);w.setWeather("clear",.01);0');await sleep(30000)}
log(JSON.stringify({verify:i,key,rows:await ev('('+compare+')('+JSON.stringify(key)+')')}))
}}
