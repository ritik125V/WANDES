// The family's cottage (src/world/home.js), walked through by the numbers: with the doors open every room and the garden can
// be reached on foot from the path, with them shut none can; there is a floor under every step.
//   node team/tools/drive.mjs team/tools/home-check.mjs --url "http://localhost:5173/?test&q=low" --gpu-hidden
export default async ({ ev, sleep, log }) => {
  for (let i = 0; i < 150 && !(await ev('!!window.__wl')); i++) await sleep(300);
  const r = JSON.parse(await ev(`(async()=>{const H=await __wl.houseKit(),h=H.houses.home,hAt=__wl.hAt,S=0.12,R=0.3;
    const flood=open=>{h.doors.forEach(d=>{d.open=d.target=open?1:0});const [sx,sz]=[h.spots.path.x-h.x,h.spots.path.z-h.z],u0=Math.round((sx*h.cos-sz*h.sin)/S),v0=Math.round((sx*h.sin+sz*h.cos)/S),seen=new Map(),q=[[u0,v0]];seen.set(u0+','+v0,1);
      while(q.length){const [a,b]=q.pop();for(const [i,j] of [[1,0],[-1,0],[0,1],[0,-1]]){const u=a+i,v=b+j,k=u+','+v;if(seen.has(k)||Math.abs(u*S)>14.5||v*S<-9||v*S>18)continue;const [x,z]=H.toWorld(h,u*S,v*S),g=hAt(x,z),fl=H.houseFloor(x,z,h.floor),p={x,z,y:fl==null?g:Math.max(g,fl)};const X=p.x,Z=p.z;H.houseCollide(p,R);if(Math.hypot(p.x-X,p.z-Z)>0.07)continue;seen.set(k,p.y);q.push([u,v])}}return seen};
    const names=['living','hall','kitchen','pantry','parents','daughter'],count=s=>h.rooms.map((r,i)=>[names[i],[...s.keys()].filter(k=>{const [u,v]=k.split(',').map(n=>n*S);return u>r[0]+.2&&u<r[1]-.2&&v>r[2]+.2&&v<r[3]-.2}).length]);
    const o=flood(true),open=count(o),low=[...o].filter(([k,y])=>{const [u,v]=k.split(',').map(n=>n*S);return Math.abs(u)<5.8&&Math.abs(v)<4&&Math.abs(y-h.floor)>.05}).length,garden=[...o.keys()].filter(k=>{const [u,v]=k.split(',').map(n=>n*S);return u>-12.8&&u<-7.6&&v>-2.2&&v<5}).length,shut=count(flood(false));h.doors.forEach(d=>{d.open=d.target=0});return JSON.stringify({open,shut,low,garden})})()`));
  const ok = (n, v) => log(`CHECK ${v ? 'ok  ' : 'FAIL'} ${n}`);
  for (const [n, k] of r.open) ok(`doors open: the ${n} can be walked into (${k} places to stand)`, k > 20); for (const [n, k] of r.shut) ok(`doors shut: the ${n} cannot`, k === 0);
  ok('the floor is level under every step indoors', r.low === 0); ok(`the garden can be entered (${r.garden})`, r.garden > 100);
};
