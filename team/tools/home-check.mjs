// The family's cottage (src/world/home.js), walked through by the numbers: with the doors open every room on both floors and
// the garden can be reached on foot from the path, up the stairs too; with them shut none can; there is a floor under every
// step, and nowhere does one drop from the upper floor to the lower except by the stairs.
//   node team/tools/drive.mjs team/tools/home-check.mjs --url "http://localhost:5173/?test&q=low" --gpu-hidden
export default async ({ ev, sleep, log }) => {
  for (let i = 0; i < 150 && !(await ev('!!window.__wl')); i++) await sleep(300);
  const r = JSON.parse(await ev(`(async()=>{const H=await __wl.houseKit(),h=H.houses.home,hAt=__wl.hAt,S=0.12,R=0.3;let drops=0;
    const flood=open=>{h.doors.forEach(d=>{d.open=d.target=open?1:0});const [sx,sz]=[h.spots.path.x-h.x,h.spots.path.z-h.z],u0=Math.round((sx*h.cos-sz*h.sin)/S),v0=Math.round((sx*h.sin+sz*h.cos)/S),p0=H.toWorld(h,u0*S,v0*S),seen=new Map(),q=[[u0,v0,hAt(...p0)]],key=(u,v,y)=>u+','+v+','+(y-h.floor>1.7?1:0);seen.set(key(u0,v0,q[0][2]),q[0][2]);
      while(q.length){const [a,b,y]=q.pop();for(const [i,j] of [[1,0],[-1,0],[0,1],[0,-1]]){const u=a+i,v=b+j;if(u*S<-14.5||u*S>16||v*S<-11||v*S>18)continue;const [x,z]=H.toWorld(h,u*S,v*S),g=hAt(x,z),fl=H.houseFloor(x,z,y),ny=fl==null?g:Math.max(g,fl),k=key(u,v,ny);if(seen.has(k))continue;const p={x,z,y:ny},X=x,Z=z;H.houseCollide(p,R);if(Math.hypot(p.x-X,p.z-Z)>0.07)continue;if(ny-y>1.9)continue;if(y-ny>1.4&&y-h.floor>1.4&&Math.abs(u*S)<6.5&&Math.abs(v*S)<4.7)drops++;seen.set(k,ny);q.push([u,v,ny])}}return seen};
    const at=s=>[...s].map(([k,y])=>{const [u,v]=k.split(',').map(n=>n*S);return [u,v,y-h.floor]}),count=s=>{const L=at(s);return h.rooms.map(r=>[r[6],L.filter(([u,v,y])=>u>r[0]+.2&&u<r[1]-.2&&v>r[2]+.2&&v<r[3]-.2&&y+.1>r[4]&&y+.1<r[5]).length])};
    const o=flood(true),A=at(o),open=count(o),d0=drops,n=(a,b,c,d)=>A.filter(([u,v,y])=>u>a&&u<b&&v>c&&v<d&&y<0).length,shut=count(flood(false));h.doors.forEach(d=>{d.open=d.target=0});
    const near=(s,y)=>A.some(([u,v,yy])=>{const [x,z]=H.toWorld(h,u,v);return Math.hypot(x-s.x,z-s.z)<.35&&Math.abs(yy+h.floor-s.y)<.4});
    return JSON.stringify({open,shut,drops:d0,garden:n(-13.6,-8.4,-2.2,5),stall:n(9.8,14.2,-9.3,-6.4),spots:Object.entries(h.spots).filter(([k,s])=>!/path|garden|bench/.test(k)&&!near(s)).map(q=>q[0]),sofas:h.sofas.filter(s=>!near({x:s.x+Math.sin(s.yaw)*.55,z:s.z+Math.cos(s.yaw)*.55,y:s.y-.475})).length,size:h.rooms.map(r=>r[6]+' '+((r[1]-r[0])*(r[3]-r[2])).toFixed(0)+' m2').join(', ')})})()`));
  const ok = (n, v) => log(`CHECK ${v ? 'ok  ' : 'FAIL'} ${n}`); log('rooms: ' + r.size);
  for (const [n, k] of r.open) ok(`doors open: the ${n} can be walked into (${k} places to stand)`, k > 60); for (const [n, k] of r.shut) ok(`doors shut: the ${n} cannot (${k})`, k === 0);
  ok(`nobody falls through the upper floor (${r.drops})`, r.drops === 0); ok(`the garden can be entered (${r.garden})`, r.garden > 100); ok(`and the stable (${r.stall})`, r.stall > 100);
  ok(`every named place can be stood at (not: ${r.spots.join(' ') || 'none'})`, !r.spots.length); ok(`every seat can be got to (${r.sofas} cannot)`, r.sofas === 0);
};
