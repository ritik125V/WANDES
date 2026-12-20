import {fork} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'
import {prep,read} from './t16-course.mjs'
export default async ctx=>{
await prep(ctx);await ctx.ev('Object.assign(sites,'+JSON.stringify(read('newsites'))+');0')
await ctx.ev('window.n=w.net;window.r=()=>Array.from(n.remotes.values())[0];setInterval(()=>ne.netTick(.05),50);0')
process.send('ready')
await new Promise(resolve=>process.on('message',async val=>{
if(val==='finish')return resolve()
try{process.send({data:await ctx.ev(val)})}catch(e){process.send({error:e.message})}}))
}
function launch(){
let c=fork('team/tools/t16-driver.mjs',['team/tools/t16-net.mjs','--gpu','--size','650x510','--url','http://localhost:5173/team/tools/t16-lab.html?netcpu'])
let ask=val=>new Promise((r,j)=>{let tm=setTimeout(()=>j(Error('peer timeout')),45000);c.once('message',m=>{clearTimeout(tm);m.error?j(Error(m.error)):r(m.data)});if(val)c.send(val)})
return Object.assign(ask,{finish:()=>{if(c.connected)c.send('finish')},ready:ask()})
}
if(!process.send){
let h=launch(),g
try{
await h.ready;g=launch();await g.ready
await h('n.name="Hills";w.createRoom();0')
for(let i=0;i<35&&!await h('n.code');i++)await wait(400)
let code=await h('n.code');if(!code)throw Error(await h('n.error')||'no host')
await g('n.name="Lake";w.joinRoom('+JSON.stringify(code)+');0')
for(let i=0;i<35&&!await g('n.state==="guest"');i++)await wait(400)
console.log('rooms',await h('n.state'),await g('n.state'));if(!await g('n.state==="guest"'))throw Error(await g('n.error'))
await wait(2300)
for(let [a,b] of [[h,g],[g,h]]){
await b('reset(-42,240);0')
for(let [name,c] of Object.entries({run:'reset(-40,240,-1.57);keys("KeyW ShiftLeft");step(80)',jump:'press("Space");step(11)',hop:'start(sites.low);press("Space");step(11)',vault:'start(sites.beam);press("Space");step(19)',climb:'start(sites.cut);press("Space");step(22)',hook:'reset(-40,240,-1.57);w.tryPunch();step(10)',cross:'step(45,true);w.tryPunch();step(12)',wave:'step(45,true);w.playEmote("emWave");step(20)',pray:'w.playEmote("emNamaste");step(40)',kiss:'w.playEmote("emKiss");step(29)',land:'reset(-40,240);p.pos.y+=3;p.ground=false;step(35)',limp:'w.vitals.hp=20;w.vitals.hurtT=0;keys("KeyW ShiftLeft");step(110,true)'})){
let x=await a(c+';snap()');await wait(420);let y=await b('(()=>{let o=r();return [o?.mode,o?.mv?.name,o?.snaps.at(-1)?.m,o?.snaps.at(-1)?.em,o?.acts?.Run?.getEffectiveWeight(),o?.snaps.at(-1)?.p]})()')
console.log(a===h?'H>G':'G>H',name,JSON.stringify([x,y]))
}}
await h('w.leaveRoom();0')
}finally{h.finish();g?.finish()}}
