import {capacity} from './t5-capacity.mjs'
import {fork} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'
const url=process.env.GAME_URL||'http://127.0.0.1:5189/?test&q=low'
export default async ctx=>{
await ctx.ev(`window.w=__wl;window.n=w.net;window.state=()=>({state:n.state,error:n.error,size:n.remotes.size,world:[w.sky.tod,w.weather.to],pos:w.player.pos,jeep:w.jeeps.list[0].pos,drive:!!w.player.drive,others:[...n.remotes.values()].map(r=>[r.name,r.pos,r.speed,r.mode,r.jeep,!!r.body,r.tag.visible,r.acts?.Walk?.weight,r.acts?.Run?.weight,r.lookKey])});0`)
process.send('ready')
await new Promise(resolve=>process.on('message',async([op,val])=>{
if(op==='finish')return resolve()
try{process.send({data:await ctx[op](val)})}catch(e){process.send({error:e.message})}}))
}
function launch(size){
let c=fork('team/tools/r2-browser.mjs',['team/tools/t6-net.mjs','--gpu','--size',size,'--url',url])
let ready=new Promise(r=>c.once('message',r))
let ask=async(op,val)=>{await ready;return new Promise((r,j)=>{c.once('message',m=>m.error?j(Error(m.error)):r(m.data));c.send([op,val])})}
return Object.assign(v=>ask('ev',v),{shot:v=>ask('shot','T6-net-'+v),fps:()=>ask('frames',180),finish:()=>c.send(['finish']),ready})
}
async function main(){
let h=launch('1152x720');await h.ready;let g=launch('820x600')
const show=async tag=>console.log(tag,JSON.stringify(await Promise.all([h,g].map(f=>f('[n.state,n.remotes.size,n.error,document.getElementById("toast").textContent,w.renderer.info.render.frame]')))))
try{
await Promise.all([h.ready,g.ready])
console.log('boulder',await h(`(()=>{let k=w.input.keys,p=w.player;w.teleport(-549.108,-48.516,-545.16,-48.516);k.KeyW=k.ShiftLeft=true;let out=[];for(let i=0;i<180;i++){w.updatePlayer(1/60,i/60);if([89,149,179].includes(i))out.push([i+1,p.pos.x,p.pos.z,p.speed])}k.KeyW=k.ShiftLeft=false;return out})()`))
await h('n.name="Hills";w.createRoom();0')
for(let i=0;i<60&&!await h('n.code');i++)await wait(400)
let code=await h('n.code');if(!code)throw Error('no host')
await g('n.name="Lake";w.joinRoom('+JSON.stringify(code)+');0')
for(let i=0;i<60&&!await g('n.state==="guest"');i++)await wait(400)
await show('join');if(!await g('n.state==="guest"'))throw Error('no guest')
await h('w.teleport(-40,240,-50,240);w.setTime(17);w.setWeather("rain",.1);0')
await g('w.teleport(-46,240,-40,240);0')
await wait(5000);await h.shot('near');await h('w.openBigMap();0');await wait(600);await h.shot('map')
await h('window.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyM"}));0')
await g('window.historyQA=[];new MutationObserver(()=>historyQA.push([Date.now(),document.getElementById("toast").textContent])).observe(document.getElementById("toast"),{childList:true});window.raf0=window.requestAnimationFrame;window.queueQA=[];window.requestAnimationFrame=fn=>queueQA.push(fn);window.startQA=performance.now();setTimeout(()=>{window.requestAnimationFrame=raf0;window.durationQA=performance.now()-startQA;queueQA.forEach(fn=>requestAnimationFrame(fn))},20000);0')
await wait(900);await show('paused');await g.shot('paused');await wait(12500);await show('timeout');await g.shot('timeout')
await wait(4800);await show('still');await wait(3000);await show('resumed')
console.log(await g('[durationQA,historyQA]'));await g.shot('resumed')
await h('w.leaveRoom();0')
}finally{h.finish();g.finish()}
}
if(!process.send)await main()
