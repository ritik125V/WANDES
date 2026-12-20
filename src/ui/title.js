// The loading screen and the title screen.
// Loading: full-screen pictures of the hills (painted scenes, and the player's own postcards once there are
// some) that drift slowly and cross-fade, each with its place and the light it was seen in; a tip; the
// progress along the bottom. Ready: the pictures fade away to the live valley behind a menu: enter the
// valley, play together, character, settings, credits.
import { SCENES, TIPS } from './scenes.js';
import { loadPostcards } from './postcards.js';

const $ = id => document.getElementById(id);
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SLIDE = 7000;
let slides = [], cur = -1, timer = 0, tipT = 0, tipI = 0;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// the pictures: the player's postcards first (their own valley), painted scenes between and after
function pictures() {
  const pc = loadPostcards().map(p => ({ url: p.img, title: p.caption || 'Your postcard', sub: 'from your travels' }));
  const order = SCENES.map((s, i) => i).sort(() => Math.random() - 0.5);
  const out = [];
  for (let i = 0; i < Math.max(order.length, pc.length); i++) {
    if (pc[i]) out.push(pc[i]);
    if (i < order.length) out.push({ scene: SCENES[order[i]] });
  }
  return out;
}
function urlOf(p) {
  if (p.url) return p.url;
  p.url = URL.createObjectURL(new Blob([p.scene.make()], { type: 'image/svg+xml' }));
  p.title = p.scene.title; p.sub = p.scene.sub; return p.url;
}

function show(i) {
  const box = $('slides'), p = slides[i % slides.length], el = document.createElement('div');
  el.className = 'slide' + (REDUCED ? '' : ' drift' + (i % 3));
  el.style.backgroundImage = `url("${urlOf(p)}")`;
  box.append(el);
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
  const old = [...box.children].slice(0, -1);
  setTimeout(() => old.forEach(o => o.remove()), 1600);
  const cap = $('lcap'); cap.classList.remove('on');
  setTimeout(() => { cap.innerHTML = `<b>${esc(p.title)}</b><span>${esc(p.sub)}</span>`; cap.classList.add('on'); }, 500);
  // the next one is drawn now, while this one shows, so the change is never a stall
  const nx = slides[(i + 1) % slides.length]; if (nx) setTimeout(() => urlOf(nx), 1200);
}
function nextTip() { const t = $('ltip'); t.classList.remove('on'); setTimeout(() => { t.textContent = TIPS[tipI++ % TIPS.length]; t.classList.add('on'); }, 400); }

export function startLoading() {
  slides = pictures(); tipI = Math.floor(Math.random() * TIPS.length);
  show(cur = 0); nextTip();
  timer = setInterval(() => show(++cur), SLIDE);
  tipT = setInterval(nextTip, 9000);
}

/** The world is built: the title menu over the live view. actions: { play, together, character, settings, credits } */
export function showTitle(actions, gpuNote) {
  clearInterval(timer); clearInterval(tipT);
  document.body.classList.add('title');
  $('load').classList.add('done');
  setTimeout(() => { $('load').hidden = true; $('slides').innerHTML = ''; slides.forEach(p => p.scene && p.url && URL.revokeObjectURL(p.url)); }, 1600);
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
  document.body.classList.remove('title');
  const t = $('title'); t.classList.remove('on'); setTimeout(() => { t.hidden = true; }, 900);
}
