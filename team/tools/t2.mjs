import sites from './t2-scan.mjs'
export default async({ev,frames,shot,log})=>{
await ev('window.w=__wl;w.setTime(12);w.setWeather("clear",.01);w.cam.fpv=true;0')
const scan=await ev(`(()=>{
let count=w.colliders(true),a=w.scene.children.at(-1).geometry.attributes.position.array,boxes=[]
for(let i=0;i<count*72;i+=72)boxes.push([(a[i]+a[i+36])/2,(a[i+2]+a[i+38])/2])
w.colliders(false)
return boxes})()`)
for(let [n,o] of sites.entries()){
let {x,z,nx,nz,type}=o
let data=await ev(`(()=>{
let x=${x},z=${z},nx=${nx},nz=${nz},p=w.player,k=w.input.keys
w.teleport(x-3.5*nx,z-3.5*nz,x,z);w.cam.pitch=.37
let start=p.pos.clone();k.KeyW=true;for(let i=0;i<150;i++)w.updatePlayer(1/60,i/60);k.KeyW=false
let end=p.pos.clone();w.teleport(start.x,start.z,x,z);return {start,end,ground:w.hAt(x,z)}})()`)
let tag='T2-'+String(n+1).padStart(2,'0')
log(JSON.stringify({tag,...o,...data,box:Math.min(...scan.map(([a,b])=>Math.hypot(a-x,b-z)))}))
await frames(14);await shot(tag)
if(type==='base'){
let a=await ev(`(()=>{let x=${x},z=${z},nx=${nx},nz=${nz},X=x+nx*4,Z=z+nz*4;w.teleport(X,Z,x,z);w.cam.pitch=Math.atan2(w.hAt(X,Z)+1.62-${o.y}-.15,4);return w.cam.pitch})()`)
await frames(13);await shot(tag+'-side')
}
if(type==='invisible'){await ev('w.colliders(true)');await frames(3);await shot(tag+'-wire');await ev('w.colliders(false)')}
}
}
