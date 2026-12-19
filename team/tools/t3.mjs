export default async({ev,shot,frames,log})=>{
await ev('window.w=__wl;w.cam.fpv=false;w.cam.dist=6;w.cam.pitch=.18;0')
for(let [i,t,kind,tag] of [[2,12,'fair','lake'],[2,19.7,'clear','lake-night'],[8,12,'fair','town'],[9,12,'fair','village'],[8,6.4,'fair','dawn'],[8,19,'fair','dusk'],[8,12,'rain','rain'],[10,12,'fair','forest'],[11,12,'fair','summit'],[12,12,'fair','shops']]){
await ev(`w.setTime(${t});w.setWeather('${kind}',.05);${i<10?'w.travel('+i+')':i===10?'w.teleport(-541,35,-600,100)':i===11?'w.teleport(-632,316,-356,210)':'w.teleport(200,456,210,464)'};0`)
await frames(35);log(JSON.stringify({tag,data:await ev('({p:w.player.pos,t:w.sky.tod,weather:w.weather.l,shops:w.town.shops.map(s=>s.name)})')}));await shot('T3-'+tag)
}}
