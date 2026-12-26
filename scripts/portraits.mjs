// The small pictures in the wardrobe and the character menus: each face, and each outfit, as they look in the game's own
// clothes. Run with the dev server up, after changing clothes or outfits:
//   node team/tools/drive.mjs scripts/portraits.mjs --url "http://localhost:5173/?test&q=high" --out /tmp
import { writeFileSync } from 'node:fs';
export default async ({ ev, sleep, log }) => {
  for (let i = 0; i < 100 && !(await ev('!!window.__wl')); i++) await sleep(300);
  await ev(`(async()=>{const w=__wl,T=w.THREE,[C,F,D,K]=await w.clothes(),r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(400,500,false);r.toneMapping=T.AgXToneMapping;r.toneMappingExposure=1.25;
    const clips=await F.loadClips(),cam=new T.PerspectiveCamera(20,.8,.1,30),V=T.Vector3;
    window.PIC=async(id,g,role,full)=>{const s=new T.Scene();s.background=new T.Color('#8d8a80');s.add(new T.HemisphereLight('#dfe6ea','#6b6152',1.7));const k=new T.DirectionalLight('#ffe6c4',2.6);k.position.set(1.6,2.6,3);s.add(k);const b=new T.DirectionalLight('#bcd2ea',1.6);b.position.set(-2,2.2,-2.4);s.add(b);
      let root,free=()=>{};if(full){const l=await K.buildLook({g,outfit:id,face:id,hat:'none',pack:null});root=l.root;free=()=>K.disposeLook(root)}else{const l=await F.loadBody(id);root=F.cloneFolk(l).root;const lid=D.PEOPLE.find(p=>p.id===id).lid,f=C.outfitFor({lid,g,role:role==='child'?'child':'town',seed:D.PEOPLE.findIndex(p=>p.id===id)*7+3},{});C.wear(root,{...f,hat:lid?f.hat:null,shawl:false,scarf:false,pack:null,sack:null,basket:null,staff:false})}
      const body=await F.loadBody(id),cl=F.clipsFor(clips,body),m=new T.AnimationMixer(root);m.clipAction(cl.idle).play();m.update(.6);s.add(root);root.updateMatrixWorld(true);let h=null;root.traverse(o=>{if(!h&&o.isBone&&/Head$/.test(o.name))h=o});const p=h.getWorldPosition(new V());
      if(full){cam.position.set(p.x+.9,p.y*.62,p.z+5.6);cam.lookAt(p.x,p.y*.55,p.z)}else{cam.position.set(p.x+.34,p.y+.1,p.z+1.55);cam.lookAt(p.x,p.y+.035,p.z)}
      r.render(s,cam);await new Promise(q=>setTimeout(q,60));r.render(s,cam);const c=document.createElement('canvas');c.width=200;c.height=250;const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(r.domElement,0,0,200,250);const u=c.toDataURL('image/jpeg',.86);free();return u};
    window.LIST=[...D.PEOPLE.map(p=>[p.id,p.g,p.role,false]),...Object.entries(K.OUTFITS).flatMap(([g,l])=>l.map(o=>[o[0],g,'',true]))];return LIST.length})()`);
  const list = JSON.parse(await ev('JSON.stringify(LIST)')).filter(l => !process.env.ONLY || process.env.ONLY.split(',').includes(l[0])), out = process.env.PORTRAITS || 'public/assets/people/portraits';
  for (const [id, g, role, full] of list) { const u = await ev(`PIC(${JSON.stringify(id)},'${g}','${role}',${full})`); writeFileSync(`${out}/${id}${full ? '_outfit' : ''}.jpg`, Buffer.from(u.split(',')[1], 'base64')); }
  log(list.length + ' pictures');
};
