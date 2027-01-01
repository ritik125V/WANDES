// PART=open: the first morning: your eyes open, you get up, Lana sleeps on. PART=skip: the same, skipped. PART=town: a town's name painted up, a gang's, the telescope. PICS=1 takes pictures.
export default async ({ ev, sleep, log, shot }) => {
  const part = process.env.PART || 'open', P = process.env.PICS; const ok = (n, v) => log(`CHECK ${v === true ? 'ok  ' : 'FAIL'} ${n}${v === true ? '' : ' ' + JSON.stringify(v)}`);
  const wait = async (e, s = 8) => { for (let i = 0; i < s * 10; i++) { if (await ev(e) === true) return true; await sleep(100); } return await ev(`(()=>{const v=${e};return v===true?true:String(v)})()`); };
  for (let i = 0; i < 200 && !(await ev('!!window.__wl').catch(() => 0)); i++) await sleep(300); await sleep(1500);
  await ev(`(()=>{const w=__wl;w.setWeather('clear',0);w.cam.fpv=false;window.T=w.tg.together;window.key=(c,t='keydown')=>document.body.dispatchEvent(new KeyboardEvent(t,{code:c,key:c,bubbles:true}))})()`); const pic = async n => { if (P) await shot('op-' + n); };
  if (part === 'open' || part === 'skip') {
    await ev('__wl.firstMorning();0'); ok('straight to the bed, eyes shut', await ev(`__wl.rest.on&&__wl.opening.shot==='bed'&&document.getElementById('lids').className==='asleep'`)); ok('no film before it', await ev(`!document.getElementById('open')`)); await pic('black');
    if (part === 'skip') { await sleep(600); await ev(`key('Space')`); ok('any key: up at once', await wait(`__wl.opening.shot!=='bed'`, 1)); }
    else { ok('a slit', await wait(`document.getElementById('lids').className==='half'`, 6)); await sleep(900); await pic('slit'); ok('the eyes open', await wait(`document.getElementById('lids').className===''`, 5)); await sleep(1100); await pic('open'); }
    ok('she sleeps on', await ev('T.mode==="bed"&&T.asleep===true')); await sleep(1900); await pic('sits'); ok('up by yourself, and on your feet', await wait('!__wl.rest.on&&!__wl.player.busy&&!document.body.classList.contains("opening")&&!document.getElementById("lids").className', 8)); await sleep(1200); await pic('up');
    await sleep(5000); ok('and she sleeps still', await ev('T.mode==="bed"&&T.asleep===true')); await ev('__wl.setTime(9.05)'); ok('until nine', await wait('T.asleep===false', 6)); ok('she goes down', await wait('T.m.pos.y<__wl.houses.home.floor+2.2', 30));
  } else {
    if (part === 'town') {
    const go = (n, d = 0) => ev(`(()=>{const p=__wl.land.hills.pads.find(p=>p.kind===${JSON.stringify(n)});__wl.teleport(p.x+${d},p.z)})()`); await ev('__wl.setTime(11)'); await go('chowk'); ok('the town is named', await wait(`!document.getElementById('town').hidden`, 6)); await sleep(650); await pic('town0'); await sleep(1300); await pic('town'); log('said', await ev(`document.getElementById('town').textContent`)); ok('and goes', await wait(`document.getElementById('town').hidden`, 9));
    await go('stall'); await sleep(900); await go('chowk'); await sleep(1500); ok('not again at once', await ev(`document.getElementById('town').hidden`)); await ev(`__wl.emit('gang',{name:'Harlow'})`); await sleep(2600); await pic('gang'); ok('a gang by its name', await ev(`/Harlow gang/.test(document.getElementById('town').textContent)`)); await sleep(5000);
    }
    if (part === 'town' || part === 'scope') {
    await ev(`__wl.chooseGun('rifle')`); await sleep(1200); await ev('__wl.cam.pitch=0.02;__wl.gun.setAim(true)'); ok('through the telescope', await wait(`document.getElementById('gunui').classList.contains('scope')`, 6)); await sleep(500); await pic('scope'); await ev(`document.getElementById('gunui').classList.add('on')`); await pic('scope-on');
    }
  }
};
