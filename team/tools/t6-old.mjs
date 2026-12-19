import geometry from './t2.mjs'
import motion from './t4-retest.mjs'
export default async ctx=>{
const {ev,shot,frames,log,sleep}=ctx
await ev("window.w=__wl;0")
await ev('w.cam.fpv=false;w.cam.dist=6;w.cam.pitch=.18;0')
for(let i of [8,2])for(let t of [6.4,12,19]){
await ev('w.travel('+i+');w.setTime('+t+');w.setWeather("fair",.05);0');await frames(85);await sleep(700);log(await ev("[w.sky.tod,w.player.pos]"));await shot('T6-before-key'+(i+1)+'-'+t)}
await ev('w.setTime(12);window.bench=w.town.seats[0];w.standUp();w.teleport(bench.x,bench.z);0');await frames(25)
for(let delay of [1100,60]){
await ev('w.standUp();w.teleport(bench.x,bench.z);0');await frames(16)
await ev('window.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyE"}));0');await sleep(delay)
log(['sit',delay,await ev('[!!w.player.sit,w.town.prompt]')])
await ev('w.travel(2);0');await sleep(900);await frames(10)
log(['travel',await ev('w.input.keys.KeyW=true;for(let i=0;i<10;i++)w.updatePlayer(1/60,i/60);w.input.keys.KeyW=false;[w.player.pos,!!w.player.sit]')]);await shot('T6-before-travel-'+delay)}
await ev('w.standUp();w.teleport(-549.108,-48.516,-545.16,-48.516);0');await frames(15)
log(['rock',await ev('w.input.keys.KeyW=w.input.keys.ShiftLeft=true;for(let i=0;i<150;i++)w.updatePlayer(1/60,i/60);w.input.keys.KeyW=w.input.keys.ShiftLeft=false;[w.player.pos,w.player.speed]')]);await shot('T6-before-rock')
await motion({...ctx,shot:n=>shot("T6-before-"+n)});await frames(4);await shot('T6-before-dismount');log(await ev('[!!w.player.mount,w.player.speed]'))
}
