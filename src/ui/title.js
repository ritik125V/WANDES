// The loading screen and the title screen.
// Loading: posters of the valley (printed by scripts/ui/posters.py from pictures of the game itself), the people and the land in two
// sheets that drift apart as the mouse moves; click, the arrows or the dots turn them. Beside them what is worth doing before setting
// out (the charger, the graphics card), as this computer stands; a tip; the progress along the bottom. The first poster stands in
// index.html, to be seen before any of this is loaded. Ready: they fade away to the live valley, behind a menu.
import { TIPS } from './scenes.js';
import { gpuName } from './settings.js';
import { kindOf } from './advisor.js';
import { loadPostcards } from './postcards.js';

const $ = id => document.getElementById(id), UI = import.meta.env.BASE_URL + 'assets/ui/';
const POSTERS = [
  ['road', 'The long way round', 'Forty miles of bad road, and somebody to drive it with.'],
  ['lana', 'Lana', 'She remembers everything you do.'],
  ['walk', 'Give me your hand', 'Ask her along. The bread can wait.'],
  ['feud', 'Somebody always comes', 'Kill a man in this valley, and for three days his people look for you.'],
];
// (and between them the player's own postcards, once there are some)
loadPostcards().slice(0, 3).forEach((p, i) => POSTERS.splice(2 + i * 2, 0, ['', String(p.caption || 'Your postcard'), 'From your own travels.', p.img]));
const urls = ([n, , , img]) => img ? [img] : [`${UI}${n}-land.webp`, `${UI}${n}-people.webp`];
const SLIDE = 8000;
let cur = 0, timer = 0, tipT = 0, tipI = 0, done = false;

const fetchNext = i => { for (const u of urls(POSTERS[i % POSTERS.length])) new Image().src = u; };
function show(i, first) {
  cur = (i + POSTERS.length) % POSTERS.length; const [, title, sub] = POSTERS[cur], box = $('slides');
  if (!first) {
    const el = document.createElement('div'); el.className = 'slide in'; for (const u of urls(POSTERS[cur])) { const im = new Image(); im.alt = ''; im.src = u; el.append(im); } box.append(el);
    Promise.all([...el.children].map(im => im.decode().catch(() => { }))).then(() => { el.classList.add('on'); const old = [...box.children].slice(0, [...box.children].indexOf(el)); setTimeout(() => old.forEach(o => o.remove()), 1200); });
  }
  const cap = $('lcap'); cap.classList.remove('on'); setTimeout(() => { cap.innerHTML = '<b></b><span></span>'; cap.firstChild.textContent = title; cap.lastChild.textContent = sub; cap.classList.add('on'); }, first ? 0 : 350);
  [...$('ldots').children].forEach((b, j) => b.setAttribute('aria-current', j === cur)); setTimeout(() => fetchNext(cur + 1), first ? 2500 : 900);
}
function turn(i) { if (done) return; clearInterval(timer); show(i); timer = setInterval(() => show(cur + 1), SLIDE); }
function nextTip() { const t = $('ltip'); t.classList.remove('on'); setTimeout(() => { t.textContent = TIPS[tipI++ % TIPS.length]; t.classList.add('on'); }, 250); }

// what is worth doing first, as this computer stands: done, to be done, or only said
async function ready() {
  const ul = $('lready').querySelector('ul'), kind = kindOf(gpuName()); let b = null; try { b = await navigator.getBattery?.(); } catch (e) { }
  const draw = () => {
    const L = [], pc = b ? Math.round(b.level * 100) : 0;
    L.push(b && !b.charging ? ['bad', `On battery (${pc}%). Plug in the charger: it runs at half the frame rate without it.`] : b ? ['ok', 'Power is plugged in.'] : ['', 'On a laptop, plug in the charger for the best performance.']);
    L.push(kind === 'dedicated' ? ['ok', 'Running on your graphics card.'] : kind === 'software' ? ['bad', 'Graphics acceleration is off in this browser. Turn it on in the browser\u2019s settings, under System.'] : ['', 'Running on built-in graphics. If you have a graphics card, Settings, Your computer shows how to use it.']);
    L.push(document.fullscreenElement ? ['ok', 'Full screen.'] : ['', '<button data-full>Go full screen</button>, and close heavy tabs and videos.']);
    L.push(['', 'Wear headphones: you can hear where people are.']);
    ul.innerHTML = L.map(([c, t]) => `<li class="${c}"><span>${t}</span></li>`).join('');
  };
  draw(); b?.addEventListener('chargingchange', draw); document.addEventListener('fullscreenchange', draw);
  ul.onclick = e => { if (e.target.closest('[data-full]')) document.documentElement.requestFullscreen?.().catch(() => { }); };
}
function keys(e) { if (done || e.target.closest?.('button') && e.code === 'Space') return; if (e.key === 'ArrowRight' || e.code === 'Space') turn(cur + 1); else if (e.key === 'ArrowLeft') turn(cur - 1); }
function drift(e) { const l = $('load'); l.style.setProperty('--mx', ((e.clientX / innerWidth) * 2 - 1).toFixed(3)); l.style.setProperty('--my', ((e.clientY / innerHeight) * 2 - 1).toFixed(3)); }

export function startLoading() {
  tipI = Math.floor(Math.random() * TIPS.length); $('ldots').innerHTML = POSTERS.map(() => '<button></button>').join(''); [...$('ldots').children].forEach((b, i) => { b.ariaLabel = POSTERS[i][1]; b.onclick = () => turn(i); });
  show(0, true); nextTip(); ready(); timer = setInterval(() => show(cur + 1), SLIDE); tipT = setInterval(nextTip, 9000);
  $('ltipb').onclick = () => { clearInterval(tipT); nextTip(); tipT = setInterval(nextTip, 9000); }; $('slides').onclick = () => turn(cur + 1); addEventListener('keydown', keys); addEventListener('pointermove', drift, { passive: true });
}
function endLoading() { done = true; clearInterval(timer); clearInterval(tipT); removeEventListener('keydown', keys); removeEventListener('pointermove', drift); $('load').classList.add('done'); setTimeout(() => { $('load').hidden = true; $('slides').innerHTML = ''; }, 1500); }

/** The world is built: the title menu over the live view. actions: { play, together, character, settings, credits } */
export function showTitle(actions, gpuNote) {
  endLoading();
  document.body.classList.add('title');
  const t = $('title'); t.hidden = false;
  requestAnimationFrame(() => t.classList.add('on'));
  for (const b of t.querySelectorAll('[data-act]')) b.onclick = () => actions[b.dataset.act]?.();
  // arrow keys move between the buttons, as on a console
  const btns = [...t.querySelectorAll('nav button')];
  t.onkeydown = e => {
    const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0; if (!d) return;
    e.preventDefault(); const i = btns.indexOf(document.activeElement); btns[(i + d + btns.length) % btns.length].focus();
  };
  if (gpuNote) { const n = $('tgpu'); n.innerHTML = gpuNote.html; n.hidden = false; n.querySelector('button')?.addEventListener('click', actions.settings); }
  setTimeout(() => btns[0].focus(), 50);
}
export function hideTitle() {
  if (!done) endLoading();
  document.body.classList.remove('title');
  const t = $('title'); t.classList.remove('on'); setTimeout(() => { t.hidden = true; }, 900);
}
