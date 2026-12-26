// Demonstrations of the sound, as it leaves the game: short stereo recordings (headphones) into DEMO (a folder), as WAV.
//   DEMO=/tmp/demo node team/tools/drive.mjs team/tools/audio-demo.mjs --url "http://localhost:5173/?test&q=high" --gpu-hidden
//   ONLY=voice,thunder   some of them
import { writeFileSync, mkdirSync } from 'node:fs';
const OUT = process.env.DEMO || '/tmp/demo', ONLY = process.env.ONLY?.split(',');
export default async ({ ev, sleep, log }) => {
  mkdirSync(OUT, { recursive: true }); for (let i = 0; i < 100 && !(await ev('!!window.__wl')); i++) await sleep(300);
  await ev(`(async()=>{const w=__wl,M=w.ambience;w.setWeather('clear',0);w.weather.mode='clear';w.showers.length=0;w.setTime(13);M.initAudio();const A=M.A;await A.ctx.resume();window.AA=A;A.music=false;M.applyAudio();
    const u=URL.createObjectURL(new Blob(["registerProcessor('tape',class extends AudioWorkletProcessor{process(i){const a=i[0];if(a.length)this.port.postMessage([a[0].slice(),(a[1]||a[0]).slice()]);return true}})"],{type:'text/javascript'}));await A.ctx.audioWorklet.addModule(u);
    const sp=new AudioWorkletNode(A.ctx,'tape',{channelCount:2,channelCountMode:'explicit'}),sink=A.ctx.createGain();sink.gain.value=0;A.master.connect(sp);sp.connect(sink);sink.connect(A.ctx.destination);let R=null;sp.port.onmessage=e=>R?.push(e.data);
    window.TAPE=()=>{R=[]};window.STOP=()=>{const q=R;R=null;let m=0;for(const[l,r]of q)for(let i=0;i<128;i++)m=Math.max(m,Math.abs(l[i]),Math.abs(r[i]));const K=.9/m;const o=new Int16Array(q.length*256);let k=0;for(const[l,r]of q)for(let i=0;i<128;i++){o[k++]=Math.max(-1,Math.min(1,l[i]*K))*32767;o[k++]=Math.max(-1,Math.min(1,r[i]*K))*32767}let s='';const b=new Uint8Array(o.buffer);for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode(...b.subarray(i,i+32768));return btoa(s)};window.EYE=(...a)=>{window.__wlEye=a};return A.ctx.sampleRate})()`);
  const rate = await ev('AA.ctx.sampleRate'); let n = 0;
  const demo = async (name, before, secs, during = '') => {
    if (ONLY && !ONLY.includes(name)) return; await ev(`(async()=>{${before}})()`); await sleep(2600); await ev(`TAPE();${during ? `(async()=>{${during}})();` : ''}1`); await sleep(secs * 1000); const pcm = Buffer.from(await ev('STOP()'), 'base64'), h = Buffer.alloc(44);
    h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
    let pk = 0, clip = 0; for (let i = 0; i < pcm.length; i += 2) { const v = Math.abs(pcm.readInt16LE(i)); pk = Math.max(pk, v); if (v > 32700) clip++; } writeFileSync(`${OUT}/${name}.wav`, Buffer.concat([h, pcm])); n++; log(name, (pcm.length / rate / 4).toFixed(1) + ' s', 'peak ' + (20 * Math.log10(pk / 32768)).toFixed(1) + ' dB', clip + ' clipped');
  };
  const W = 'const w=__wl,wait=s=>new Promise(r=>setTimeout(r,s*1000)),h=w.houses.home,P=w.land.hills.pads.find(p=>p.kind===\'chowk\'),L=(await import(\'/src/audio/voice.js\'));', field = `${W}w.teleport(330,60);`;
  const line = 'const say=(at)=>L.speak(\'wife\',LINE,{at,vol:1});';
  await ev(`(async()=>{const l=await import('/src/audio/lines.js');window.LINE=l.SAMPLES.wife[0][1];const v=await import('/src/audio/voice.js');await v.voiceReady();v.preload(l.SAMPLES.wife.map(q=>['wife',q[1]]))})()`);
  // a woman speaking walks round you, then away
  await demo('voice', `${field}const x=330,z=60,y=w.hAt(x,z)+1.7;EYE(x,y,z,x,y,z-5);`, 15, `${W}${line}const x=330,z=60,y=w.hAt(x,z)+1.6,m={x,y,z:z-2.5};let t0=performance.now();const iv=setInterval(()=>{const t=(performance.now()-t0)/1000,a=t<8?t/8*6.283:0,r=t<8?2.5:2.5+(t-8)*4;m.x=x+Math.sin(a)*r;m.z=z-Math.cos(a)*r},30);for(let i=0;i<4;i++){const v=say({f:m});await wait((v.T||3)+.35)}clearInterval(iv)`);
  // she is in the cottage, you are outside; the door opens
  await demo('wall', `${W}for(const d of h.doors)d.target=0;const s=h.spots.living,o=h.spots.path;w.teleport(o.x,o.z);const k=.72;EYE(s.x+(o.x-s.x)*k,h.floor+1.6,s.z+(o.z-s.z)*k,s.x,h.floor+1.5,s.z);`, 11, `${W}${line}const s=h.spots.living,at={x:s.x,y:h.floor+1.5,z:s.z};let v=say(at);await wait((v.T||3)+.5);h.doors.forEach(d=>d.target=1);w.ambience.doorSound(false,.4,at);await wait(1);v=say(at);await wait((v.T||3)+.3);say(at)`);
  // into the cottage from the rain
  await demo('rain', `${W}w.setWeather('rain',0);const o=h.spots.path;w.teleport(o.x,o.z);h.doors.forEach(d=>d.target=0);window.__wlEye=null;await wait(3)`, 14, `${W}await wait(6.5);h.doors.forEach(d=>d.target=1);await wait(.6);const s=h.spots.living;w.teleport(s.x,s.z);await wait(1.2);h.doors.forEach(d=>d.target=0)`);
  // a storm: three strikes, at 300 m on the left, 1200 m ahead, 2400 m on the right
  await demo('thunder', `${W}w.setWeather('rain',0);w.teleport(330,60);const x=330,z=60,y=w.hAt(x,z)+1.7;EYE(x,y,z,x,y,z-5);`, 26, `${W}const T=(x,z)=>w.ambience.thunder({x:330+x,y:260,z:60+z},1);T(-300,0);await wait(6);T(0,-1200);await wait(4.5);T(2400,0)`);
  // a goat calls where it stands; you turn to it, walk up, and it is in front of you, louder
  await demo('follow', `${W}w.setWeather('clear',0);w.weather.mode='clear';w.teleport(330,60);const x=330,z=60,y=w.hAt(x,z)+1.7;EYE(x,y,z,x,y,z-5);`, 16, `${W}const G={x:368,y:w.hAt(368,72)+.8,z:72},iv=setInterval(()=>w.ambience.bleat(.5,{x:G.x,y:G.y,z:G.z},1),1900),t0=performance.now(),a1=Math.atan2(38,12);const go=setInterval(()=>{const t=(performance.now()-t0)/1000,a=t<4?Math.PI:t<6?Math.PI+(a1-Math.PI)*(t-4)/2:a1,k=t<6?0:Math.min(.92,(t-6)/9),x=330+38*k,z=60+12*k,y=w.hAt(x,z)+1.7;EYE(x,y,z,x+Math.sin(a)*5,y,z+Math.cos(a)*5)},50);await wait(15.6);clearInterval(iv);clearInterval(go)`);
  // the three guns, near, then the rifle from 400 m
  await demo('guns', `${W}w.teleport(330,60);const x=330,z=60,y=w.hAt(x,z)+1.7;EYE(x,y,z,x,y,z-5);`, 15, `${W}const N=await import('/src/audio/nature.js'),y=w.hAt(330,60)+1.5;N.gunshot({x:330.4,y,z:59},.8,'revolver');await wait(3);N.gunshot({x:330.4,y,z:59},1.1,'shotgun');await wait(3);N.gunshot({x:330.4,y,z:59},1,'rifle');await wait(4);N.gunshot({x:-70,y:y+20,z:60},1,'rifle')`);
  // the square: people, a bell over the roofs, a horse going by
  await demo('village', `${W}w.setWeather('clear',0);w.weather.mode='clear';w.teleport(P.x+10,P.z+10);window.__wlEye=null;`, 14, `${W}const b=w.town.bells[0];await wait(2);for(let i=0;i<3;i++){w.ambience.templeBell(.5,{x:b.x,y:b.y,z:b.z});await wait(1.9)}const m={x:P.x+34,y:w.hAt(P.x+34,P.z+6)+.1,z:P.z+6};const iv=setInterval(()=>{m.x-=.075},30);for(let i=0;i<16;i++){w.ambience.hoof(.16,true,{f:m});await wait(.29)}clearInterval(iv)`);
  // beside a waterfall, turning round once
  await demo('waterfall', `${W}const f=w.ambience.fallsList()?.[0]||{x:0,z:0,y:0};window.FF=f;const x=f.x+16,z=f.z+10,y=w.hAt(x,z)+1.7;w.teleport(x,z);EYE(x,y,z,f.x,y,f.z);await wait(3)`, 10, `${W}const f=FF,x=f.x+16,z=f.z+10,y=w.hAt(x,z)+1.7,a0=Math.atan2(f.x-x,-(f.z-z)),t0=performance.now();const iv=setInterval(()=>{const a=a0+Math.min(1,(performance.now()-t0)/9000)*6.283;EYE(x,y,z,x+Math.sin(a)*5,y,z-Math.cos(a)*5)},30);await wait(9.5);clearInterval(iv)`);
  log(n + ' recordings');
};
