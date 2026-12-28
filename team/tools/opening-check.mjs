// PART=open: the first morning, start to finish. PART=skip: the same, skipped. PART=town: a town's name painted up, a gang's, the telescope. PICS=1 takes pictures.
export default async ({ ev, sleep, log, shot }) => {
  const part = process.env.PART || 'open', P = process.env.PICS; const ok = (n, v) => log(`CHECK ${v === true ? 'ok  ' : 'FAIL'} ${n}${v === true ? '' : ' ' + JSON.stringify(v)}`);
  const wait = async (e, s = 8) => { for (let i = 0; i < s * 10; i++) { if (await ev(e) === true) return true; await sleep(100); } return await ev(`(()=>{const v=${e};return v===true?true:String(v)})()`); };
  for (let i = 0; i < 200 && !(await ev('!!window.__wl').catch(() => 0)); i++) await sleep(300); await sleep(1500);
  await ev(`(()=>{const w=__wl;w.setWeather('clear',0);w.cam.fpv=false;window.T=w.tg.together;window.key=(c,t='keydown')=>document.body.dispatchEvent(new KeyboardEvent(t,{code:c,key:c,bubbles:true}))})()`); const pic = async n => { if (P) await shot('op-' + n); };
  if (part === 'open' || part === 'skip') {
    await ev('__wl.firstMorning();0'); ok('it begins', await wait(`__wl.opening.shot==='hills'`));
    if (part === 'skip') { await sleep(900); await ev(`key('Space')`); ok('any key: to the bed', await wait(`/bed|wait/.test(__wl.opening.shot)`, 4)); }
    else { await sleep(2400); await pic('hills'); await sleep(2700); await pic('title'); ok('the cottage', await wait(`__wl.opening.shot==='cottage'`, 8)); await sleep(2600); await pic('cottage'); ok('the bed', await wait(`__wl.opening.shot==='bed'`, 9)); ok('she lies there asleep', await wait('T.mode==="bed"&&T.asleep===true', 4)); await sleep(2300); await pic('lids'); await sleep(2600); await pic('ceiling'); await sleep(1500); await pic('her'); }
    ok('she wakes', await wait('T.asleep===false', 14)); await sleep(1500); await pic('wakes'); ok('F is asked for', await wait(`__wl.rest.wait&&/Wake up/.test(document.getElementById('prompt').textContent)`, 9)); await sleep(2200); await pic('sits'); await ev(`key('KeyF');key('KeyF','keyup')`); ok('up, and on your feet', await wait('!__wl.rest.on&&!__wl.player.busy', 8)); await sleep(1500); await pic('up'); ok('nothing left over the picture', await wait(`document.getElementById('open').hidden&&!document.body.classList.contains('opening')&&!document.getElementById('lids').className`, 4)); ok('she goes down', await wait('T.m.pos.y<__wl.houses.home.floor+2.2', 30));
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
