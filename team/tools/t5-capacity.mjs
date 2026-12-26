// Players of a few lines each fill the room that this game window is in: three get in, the rest are told it is full.
export async function capacity(){
if(n.state!=='host'||n.remotes.size)throw Error('Expected an empty test room')
window.testPeers=[]
let join=i=>new Promise(resolve=>{
let s=new WebSocket('ws://'+location.hostname+':8787/room/'+n.code);testPeers.push(s)
setTimeout(()=>resolve('timeout'),10000)
s.onopen=()=>s.send(JSON.stringify({k:'hello',token:crypto.randomUUID(),name:'Test '+i}))
s.onmessage=e=>{let m=JSON.parse(e.data);if(m.k==='welcome'||m.k==='full')resolve(m.k)}
})
return Promise.all(Array.from({length:7},(_,i)=>join(i)))
}
