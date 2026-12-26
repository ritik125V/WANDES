// The demonstration recordings: picture and sound of the game itself, the words burnt in after (ffmpeg).
//   npx vite --port 5173 &   SCENE=husband node team/tools/drive.mjs team/tools/characters-record.mjs --url 'http://localhost:5173/?test&q=high' --size 1280x800 --gpu-hidden
//   SCENE: husband | wife | daughter | story      out: team/reports/characters/<scene>.mp4
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const scene = process.env.SCENE || 'husband', OUT = new URL('../reports/characters/', import.meta.url).pathname;
export default async ({ ev, sleep, log }) => {
  for (let i = 0; i < 150 && !(await ev('!!window.__wl')); i++) await sleep(300);
  await sleep(1500);
  // the camera, taken over: CAM() says where it stands; the sound started by hand (the test mode has none)
  await ev(`(()=>{const w=__wl,c=w.camera,l=c.lookAt.bind(c),V=c.position.constructor;w.sound.initAudio();w.sound.A.ctx.resume();window.CAM=null;c.lookAt=(...a)=>{if(!window.CAM)return l(...a);const q=CAM();c.position.copy(q.p);c.fov=q.fov;c.updateProjectionMatrix();l(q.t);};
    window.from=(who,side,d,h,fov=32,turn=true)=>{const who_=()=>who==='husband'?{pos:w.player.pos,yaw:w.player.yaw}:F[who],y0=who_().yaw;let e=null;window.CAM=()=>{const m=who_(),a=(turn?m.yaw:y0)+side;e=e==null?a:e+Math.atan2(Math.sin(a-e),Math.cos(a-e))*0.04;const x=m.pos.x+Math.sin(e)*d,z=m.pos.z+Math.cos(e)*d;return{p:new V(x,Math.max(m.pos.y+h+0.1,w.hAt(x,z)+0.35),z),t:new V(m.pos.x,m.pos.y+h,m.pos.z),fov};};};
    window.go=(o={})=>{const k=w.input.keys;for(const q of ['KeyW','KeyA','KeyD','KeyS','ShiftLeft'])k[q]=false;for(const q in o)k[q]=true;};
    for(const id of ['hud'])document.getElementById(id).style.opacity=0;})()`);
  const subs = []; let t0 = 0; const now = () => (Date.now() - t0) / 1000, note = (text, secs) => subs.push([now(), now() + secs, text]);
  const start = async () => { await ev(`(()=>{const cv=__wl.renderer.domElement,A=__wl.sound.A,d=A.ctx.createMediaStreamDestination();A.master.connect(d);const s=new MediaStream([...cv.captureStream(30).getTracks(),...d.stream.getTracks()]);window.PARTS=[];window.REC=new MediaRecorder(s,{mimeType:'video/webm;codecs=vp8,opus',videoBitsPerSecond:9e6});REC.ondataavailable=e=>PARTS.push(e.data);REC.start(500);})()`); t0 = Date.now(); };
  const say = async (who, mood) => { const T = await ev(`F.say('${who}','${mood}')`), text = await ev(`import('/src/audio/lines.js').then(m=>m.SAMPLES['${who}'].find(l=>l[0]==='${mood}')[1])`); note(text, T + 0.3); await sleep(T * 1000 + 500); };
  const title = (t, s = 3) => note(`[${t}]`, s);
  if (scene !== 'story') { await ev(`(async()=>{__wl.setWeather('clear',0);__wl.setTime(${+process.env.TOD || (scene === 'husband' ? 9.5 : 16.2)});{const p=__wl.player,a=p.yaw,x=p.pos.x+Math.sin(a)*14,z=p.pos.z+Math.cos(a)*14;__wl.teleport(x,z,x+Math.sin(a)*9,z+Math.cos(a)*9);}window.F=await(await __wl.family()).stage(__wl,{gap:${scene === 'husband' ? 9 : 1.9}});})()`); for (let i = 0; i < 60 && !(await ev('!!(F.wife.body&&F.daughter.body)')); i++) await sleep(300); await sleep(1500); }

  if (scene === 'husband') {
    await ev(`from('husband',0.5,3.6,1.05)`); await start(); title('Husband: standing, his weight going from foot to foot'); await sleep(3500); await ev(`F.gesture('husband','rollShoulders')`); await sleep(2200);
    title('Walking, seen from the side'); await ev(`from('husband',1.35,4.6,0.95);go({KeyW:1})`); await sleep(5000); title('Turning, stopping'); await ev(`go({KeyW:1,KeyD:1})`); await sleep(1500); await ev(`go()`); await sleep(2000);
    title('Running'); await ev(`go({KeyW:1,ShiftLeft:1})`); await sleep(4500); await ev(`go()`); await sleep(2200); await ev(`from('husband',0.4,1.9,1.5,30)`); for (const m of ['warm', 'sad', 'hard']) await say('husband', m); await ev(`F.feel('husband','calm')`); await sleep(500);
  } else if (scene === 'wife') {
    await ev(`from('wife',0.45,3.6,1.0)`); await start(); title('Wife: standing'); await sleep(3000); await ev(`F.gesture('wife','tuckHair','R')`); await sleep(2600); await ev(`from('wife',0.35,1.9,1.45,30)`); for (const m of ['calm', 'happy', 'sad', 'afraid', 'distressed']) await say('wife', m); await ev(`F.feel('wife','calm')`);
    title('Walking beside him'); await ev(`from('wife',1.2,5.2,0.95);F.following=true;go({KeyW:1})`); await sleep(6000); await ev(`go()`); await sleep(1500);
  } else if (scene === 'daughter') {
    await ev(`from('daughter',0.45,3.1,0.8)`); await start(); title('Daughter: never quite still'); await sleep(4500); await ev(`from('daughter',0.35,1.8,1.15,30)`); for (const m of ['happy', 'calm', 'sad', 'afraid']) await say('daughter', m); await ev(`F.feel('daughter','happy')`);
    title('Walking with her parents'); await ev(`from('daughter',1.2,5.4,0.85);F.following=true;go({KeyW:1})`); await sleep(6000); await ev(`go();F.following=false`); await sleep(1200);
    // struck at, from an arm's length: nothing lands
    title('A punch thrown at her: she cannot be aimed at, hit or hurt', 4); await ev(`(()=>{const w=__wl,p=w.player,d=F.daughter;p.yaw=Math.atan2(d.pos.x-p.pos.x,d.pos.z-p.pos.z);p.pos.x=d.pos.x-Math.sin(p.yaw)*0.9;p.pos.z=d.pos.z-Math.cos(p.yaw)*0.9;w.cam.yaw=p.yaw+Math.PI;})()`); await sleep(400);
    for (let i = 0; i < 2; i++) { await ev('__wl.tryPunch()'); await sleep(1200); } log('after two punches: ' + await ev('JSON.stringify({fight:F.daughter.fight,act:F.daughter.act,fighting:__wl.people.fighting,returns:__wl.hitPerson(F.daughter,50,{x:0,z:0},"car")})'));
  } else {
    for (let i = 0; i < 60 && !(await ev('__wl.story.on&&__wl.people.list.some(m=>m.cast&&m.body)')); i++) await sleep(300); await start(); note('It has been one year.', 3); for (let i = 0; i < 80 && await ev(`document.body.classList.contains('scene')||!document.getElementById('scard').hidden`); i++) await sleep(250); note('[Raghav, to himself] She has been up since before the birds. So have I.', 4); await sleep(4500);
    await ev(`(()=>{const w=__wl,m=w.people.list.find(m=>m.who==='wife'),p=w.player;const a=m.yaw;p.pos.x=m.pos.x+Math.sin(a)*1.5;p.pos.z=m.pos.z+Math.cos(a)*1.5;p.yaw=a+Math.PI;})()`); await sleep(700); for (let i = 0; i < 20 && !(await ev('__wl.story.talking')); i++) { await ev(`__wl.storyInteract(__wl.player)`); await sleep(250); } let was = '';
    for (let i = 0; i < 260 && await ev('__wl.story.talking'); i++) { const q = JSON.parse(await ev(`(()=>{const e=document.getElementById('stalk'),b=[...e.querySelectorAll('button')];return JSON.stringify({n:e.children[0]?.textContent,t:e.children[1]?.textContent,ch:e.querySelector('.choices')?b.length:0,said:__wl.player.sayT>0||__wl.people.list.some(m=>m.cast&&m.sayT>0)})})()`)); if (q.t && q.t !== was) { was = q.t; note(`${q.n}: ${q.t}`, 1 + q.t.length * 0.06); } if (!q.said) { await sleep(350); await ev(`dispatchEvent(new KeyboardEvent('keydown',{code:'${q.ch ? 'Digit1' : 'KeyE'}',bubbles:true}))`); } await sleep(200); }
    await sleep(1000);
  }
  const end = now(); await ev(`new Promise(r=>{REC.onstop=r;REC.stop();})`); const n = await ev(`(async()=>{window.B=new Uint8Array(await new Blob(PARTS).arrayBuffer());return B.length})()`), bits = [];
  for (let i = 0; i < n; i += 3e6) bits.push(Buffer.from(await ev(`(()=>{let s='';const b=B.subarray(${i},${i + 3e6});for(let k=0;k<b.length;k+=32768)s+=String.fromCharCode(...b.subarray(k,k+32768));return btoa(s)})()`), 'base64'));
  mkdirSync(OUT, { recursive: true }); const raw = join(tmpdir(), `wl-${scene}-${process.pid}.webm`), srt = raw.replace('webm', 'srt'), f = s => new Date(Math.max(0, s) * 1000).toISOString().slice(11, 23).replace('.', ',');
  writeFileSync(raw, Buffer.concat(bits)); subs.forEach((s, i) => { if (subs[i + 1]) s[1] = Math.min(s[1], subs[i + 1][0] - 0.05); }); writeFileSync(srt, subs.map(([a, b, t], i) => `${i + 1}\n${f(a)} --> ${f(b)}\n${t}\n`).join('\n'));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, '-vf', `scale=1280:-2,fps=30,subtitles=${srt}:force_style='Fontsize=17,Outline=1,Shadow=0'`, '-c:v', 'libx264', '-preset', 'fast', '-crf', '25', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '112k', '-movflags', '+faststart', OUT + scene + '.mp4']); rmSync(raw); rmSync(srt);
  log(`${scene}: ${end.toFixed(1)} s recorded`);
};
