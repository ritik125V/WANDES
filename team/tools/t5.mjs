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
let c=fork('team/tools/drive.mjs',['team/tools/t5.mjs','--gpu','--size',size,'--url',url])
let ready=new Promise(r=>c.once('message',r))
let ask=async(op,val)=>{await ready;return new Promise((r,j)=>{c.once('message',m=>m.error?j(Error(m.error)):r(m.data));c.send([op,val])})}
return Object.assign(v=>ask('ev',v),{shot:v=>ask('shot','T5-'+v),fps:()=>ask('frames',180),finish:()=>c.send(['finish']),ready})
}
async function main(){
let h=launch('1152x720'),g=launch('820x600')
let show=async tag=>console.log(JSON.stringify({tag,h:await h('state()'),g:await g('state()')}))
let until=async(f,e,max=24000)=>{for(let t=Date.now();Date.now()-t<max;){if(await f(e))return true;await wait(300)}return false}
try{
await Promise.all([h.ready,g.ready])
for(let f of [h,g])console.log('meta',await f('(()=>{let gl=w.renderer.getContext();return [innerWidth,innerHeight,gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL)]})()'))
await h('n.name="Hills";w.createRoom();0')
await g('n.name="Lake";w.joinRoom("000000");0')
await until(g,'n.state==="off"');await until(h,'n.state!=="connecting"');await show('wrong')
let code=await h('n.code')
if(!code)return
let join=async()=>{await g('w.joinRoom('+JSON.stringify(code)+');0');await until(g,'n.state!=="connecting"');await wait(2000)}
await join();await show('joined')
if(!await g('n.state==="guest"'))return
await h('w.teleport(-40,240,-50,240);w.setTime(17);w.setWeather("rain",.1);0')
await g('w.teleport(-46,240,-40,240);w.setLook({...w.character.look,top:"#ff2200",hat:"cap"}).then(()=>0)')
await wait(4500);await show('world')
await h.shot('near2');await g.shot('guest2')
console.log('fps',JSON.stringify(await Promise.all([h.fps(),g.fps()])))
await h('w.openBigMap();0');await wait(550);await h.shot('map2');await h('window.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyM"}));0')
await g('w.input.keys.KeyW=true');await wait(1350);await show('walk')
await g('w.input.keys.ShiftLeft=true');await wait(1200);await show('run')
for(let i=0;i<4;i++){
await g('w.input.keys.KeyW=true');await wait(900)
let t=await g('w.input.keys.KeyW=false;Date.now()')
let seen=await h('new Promise(r=>{let t=Date.now();function tick(){let a=[...n.remotes.values()][0];if(!a||a.speed<2.5||Date.now()-t>2500)return r(Date.now());requestAnimationFrame(tick)}tick()})')
console.log('stop',seen-t);await wait(450)}
await h('let j=w.jeeps.list[0];w.teleport(j.pos.x+1,j.pos.z);w.jeepInteract(w.player);0')
await wait(1100);await g('let j=w.jeeps.list[0];w.teleport(j.pos.x+2.6,j.pos.z,j.pos.x,j.pos.z);w.jeepInteract(w.player);0')
await show('seat');await g.shot('seat2')
await h('w.input.keys.KeyW=true');await wait(1700);await h('w.input.keys.KeyW=false');await show('driving');await g.shot('drive2')
await g('w.leaveRoom();0');await wait(1500);await show('left')
try{
console.log('capacity',await h('('+capacity+')()'));await show('eight')
if(await h('n.remotes.size===7')){await g('w.joinRoom('+JSON.stringify(code)+');0');await until(g,'n.state!=="connecting"');await show('ninth')}
}catch(e){console.log('capacity error',e.message)}
await h('window.testPeers?.forEach(p=>p.destroy());0');await wait(1700)
await join();await show('rejoined')
g.finish();await wait(13500);console.log('abrupt',JSON.stringify(await h('state()')));g=launch('820x600');await g.ready
await join();await show('freshGuest')
await h('w.leaveRoom();0');await wait(2000);await show('host-left')
}finally{h.finish();g.finish()}
}
if(!process.send)await main()
