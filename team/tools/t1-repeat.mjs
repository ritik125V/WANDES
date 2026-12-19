export default async({ev,log,sleep,frames})=>{
for(let i of [7,6,5]){
await ev('__wl.travel('+i+');0');await sleep(8000)
log(JSON.stringify({i,repeat:await frames(300),gpu:await ev('__wl.gpu()'),size:await ev('[innerWidth,innerHeight,__wl.renderer.domElement.width,__wl.renderer.domElement.height]')}))
}}
