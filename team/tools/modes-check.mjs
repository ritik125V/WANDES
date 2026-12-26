// Story and free roam kept apart: look, wardrobe, purse, saves. In a browser profile of its own (drive.mjs makes one).
//   node team/tools/drive.mjs team/tools/modes-check.mjs --url "http://localhost:5173/?test&q=low" --gpu-hidden
export default async ({ ev, sleep, log }) => {
  const up = async () => { await sleep(1500); for (let i = 0; i < 150 && !(await ev('!!window.__wl').catch(() => 0)); i++) await sleep(300); await sleep(1500); };
  const ok = (n, v) => log(`CHECK ${v === true ? 'ok  ' : 'FAIL'} ${n}${v === true ? '' : ' ' + JSON.stringify(v)}`);
  await up(); const L = `{"g":"f","outfit":"Female_Adult_04","face":"Female_Adult_12","hat":"none","pack":null}`;
  await ev(`localStorage.setItem('wl-look',${JSON.stringify(L)});localStorage.setItem('wl-purse','{"money":777,"bag":["Notebook"]}');location.href='/?test&save&q=low&story'`); await up();
  for (let i = 0; i < 50 && !(await ev('__wl.story.on')); i++) await sleep(300); await sleep(1500);
  ok('the story wears the husband', await ev(`__wl.character.look.role==='husband'&&__wl.character.look.g==='m'&&__wl.behaviour().p.label==='Husband'||JSON.stringify(__wl.character.look)`));
  ok('the wardrobe is untouched', await ev(`localStorage.getItem('wl-look')===${JSON.stringify(L)}`));
  await ev(`__wl.setLook({g:'f',outfit:'Female_Adult_07',face:'Female_Adult_07'})`); await ev(`__wl.setCharacter('Meera').catch(()=>{})`); ok('changing the look is refused', await ev(`__wl.character.look.role==='husband'`));
  ok('no Character tab, not even by the keys', await ev(`(()=>{dispatchEvent(new KeyboardEvent('keydown',{code:'KeyP',bubbles:true}));const t=document.querySelector('[data-tab=who]');const m=document.getElementById('menu');const all=[];for(let i=0;i<14;i++){const a=m.querySelector('[role=tab][aria-selected=true]');all.push(a.dataset.tab);a.onkeydown({key:'ArrowDown',preventDefault(){}});}return t.hidden&&getComputedStyle(t).display==='none'&&!all.includes('who')||all.join()})()`));
  ok('a purse of its own', await ev(`__wl.getPurse().money===1500&&__wl.getPurse().bag.length===0`)); await ev(`__wl.getPurse().money=42`); await ev('__wl.save()');
  ok('only one body is the player; Clara is the wife profile', await ev(`__wl.people.list.filter(m=>m.cast).every(m=>m.profile)&&__wl.people.list.some(m=>m.who==='wife'&&m.name==='Clara')`));
  await ev(`location.href='/?test&save&q=low'`); await up();
  ok('free roam: her own look again', await ev(`__wl.character.look.g==='f'&&__wl.character.look.outfit==='Female_Adult_04'&&!__wl.behaviour()||JSON.stringify(__wl.character.look)`)); ok('free roam: her own purse', await ev(`__wl.getPurse().money===777||__wl.getPurse()`)); ok('free roam: the Character tab is there', await ev(`!document.querySelector('[data-tab=who]').hidden`));
  await ev(`__wl.setLook({g:'m',outfit:'Male_Adult_17',face:'Male_Adult_17'})`); ok('free roam: the look can be changed', await ev(`__wl.character.look.outfit==='Male_Adult_17'`)); await ev('__wl.save()');
  await ev(`location.href='/?test&save&q=low&story'`); await up(); await sleep(1500); ok('story again: the husband, and his purse as it was left', await ev(`__wl.character.look.role==='husband'&&__wl.getPurse().money===42||__wl.getPurse()`));
};
