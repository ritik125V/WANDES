// Seven minimal players join only the test room that this game window hosts.
export async function capacity(){
if(n.state!=='host'||n.remotes.size)throw Error('Expected an empty test room')
let {Peer}=await import(performance.getEntriesByType('resource').find(e=>e.name.includes('/deps/peerjs.js')).name)
window.testPeers=[]
let join=i=>new Promise(resolve=>{
let peer=new Peer({debug:0});testPeers.push(peer)
let timer=setTimeout(()=>resolve('timeout'),10000)
peer.on('error',e=>resolve(e.type))
peer.on('open',()=>{
let c=peer.connect(n.myId,{reliable:true})
c.on('open',()=>c.send({k:'hello',name:'Test '+i}))
c.on('data',m=>{if(m.k==='welcome'||m.k==='full'){clearTimeout(timer);resolve(m.k)}})
})})
return Promise.all(Array.from({length:7},(_,i)=>join(i)))
}
