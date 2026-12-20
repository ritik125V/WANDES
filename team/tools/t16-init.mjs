export async function init({ev,log}){
await ev(`(async()=>{
window.__wlHold=true
let w=__wl,p=w.player,k=w.input.keys
let imp=async path=>import(performance.getEntriesByType('resource').find(e=>e.name.includes('/src/'+path+'.js')).name)
let pl=await imp('player/player'),townM=await imp('world/town'),co=await imp('player/combat'),em=await imp('player/emotes')
if(pl.player!==p)throw Error('duplicate module')
let model=w.scene.getObjectByName('character'),bones={};model.traverse(o=>{if(o.isBone)bones[o.name]=o})
Object.assign(window,{w,p,k,pl,townM,co,em,model,bones,t:0,press(code){for(let type of ['keydown','keyup'])dispatchEvent(new KeyboardEvent(type,{code}))},keys(str=''){for(let i in k)k[i]=false;for(let key of str.split(' '))if(key)k[key]=true},step(n=1,combat=false){for(let i=0;i<n;i++){t+=1/60;w.updatePlayer(1/60,t);if(combat)w.combatTick(1/60)}},reset(x,z,yaw=0){keys();pl.stopMove();p.vault=p.leap=p.emote=p.sit=null;p.ground=true;p.tired=p.limp=false;p.landT=0;w.vitals.en=w.vitals.hp=100;w.teleport(x,z,x+Math.sin(yaw),z+Math.cos(yaw));w.cam.lastInput=1e8;w.cam.pitch=.19;w.cam.dist=4;w.motionDebug.motion.runT=0;step(12)},snap(){return [p.pos.x,p.pos.y,p.pos.z,p.speed,p.vy,+p.ground,p.vault?.kind||pl.moveName()||'-',w.vitals.en].map(v=>typeof v==='number'?+v.toFixed(4):v)}})
w.setTime(12);w.setWeather('clear',.01)
})()`)
}
