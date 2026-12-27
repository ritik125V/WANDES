// The very first morning. The hills at dawn from the air, the name of the thing; the cottage; then a pillow, a ceiling, and Lana
// asleep beside you. She wakes, says a word, and is off downstairs; F, and you are up. Any key goes straight to the bed.
import * as THREE from 'three';
import { rest, wakeFirst, turnToHer } from './rest.js';
import { houses } from '../world/houses.js';
import { hAt } from '../world/data.js';
import * as tg from '../world/together.js';

const $ = id => document.getElementById(id), pause = s => new Promise(r => setTimeout(r, s * 1000)), smooth = k => k * k * (3 - 2 * k);
export const opening = { on: false, shot: '' };
// each view: from, to (metres right of and before the cottage's door, and above the ground there), and what it looks at
const VIEWS = { hills: { T: 7.5, a: [70, 58, 150], b: [30, 46, 105], at: [-20, 8, -60], at2: [-10, 6, -20] }, cottage: { T: 5.2, a: [15, 3.2, 21], b: [9.5, 2.3, 14.5], at: [0, 3.4, 0], at2: [0, 4.2, 0] } };
export async function playOpening(G) {
  const h = houses.home, el = $('open'), p = el.querySelector('p'); if (!h?.bed || opening.on) return; opening.on = true; document.body.classList.add('opening');
  let skip = false; const onSkip = e => { if (e.type === 'keydown' && /^F\d+$|^(Alt|Control|Shift|Meta)/.test(e.key)) return; e.preventDefault(); e.stopPropagation(); skip = true; }; addEventListener('keydown', onSkip, true); addEventListener('pointerdown', onSkip, true);
  const b = h.bed.beside, busy = { hold: true, cancel() { } }; G.player.pos.set(b.x, b.y, b.z); G.player.busy = busy; G.player.speed = 0; rest.on = true; G.setTime(6.35);
  const say = (big, small) => { p.classList.remove('on'); setTimeout(() => { p.innerHTML = '<span></span><small></small>'; p.children[0].style.position = 'static'; p.children[0].style.font = p.children[0].style.color = 'inherit'; p.children[0].textContent = big; p.children[1].textContent = small; if (big) p.classList.add('on'); }, 350); };
  const spot = ([u, y, v]) => { const x = h.x + u * h.cos + v * h.sin, z = h.z - u * h.sin + v * h.cos; return new THREE.Vector3(x, Math.max(h.floor, hAt(x, z)) + y, z); };
  const fade = (on, s) => { const f = $('fade'); f.style.transition = `opacity ${s}s`; f.classList.toggle('on', on); return pause(s); };
  const shot = async name => { const V = VIEWS[name], a = spot(V.a), c = spot(V.b), l = spot(V.at), l2 = spot(V.at2), t0 = performance.now(); opening.shot = name; rest.eye = { pos: a.clone(), at: l.clone() }; while (!skip) { const k = (performance.now() - t0) / 1000 / V.T; if (k >= 1) break; const q = k * 0.6 + smooth(k) * 0.4; rest.eye.pos.lerpVectors(a, c, q); rest.eye.at.lerpVectors(l, l2, q); await new Promise(requestAnimationFrame); } };
  try {
    $('fade').style.transition = 'none'; $('fade').classList.add('on'); el.className = ''; el.hidden = false; void el.offsetWidth; const A = shot('hills'); await pause(0.5); fade(false, 1.6); if (!skip) say('The hill country', 'A spring morning, 1970'); setTimeout(() => { if (!skip) { say('', ''); el.classList.add('logo'); } }, 3400); await A; el.classList.remove('logo'); await fade(true, skip ? 0.25 : 0.7);
    if (!skip) { const B = shot('cottage'); fade(false, 0.9); say('The Hillside Cottage', 'Yours, and Lana\u2019s'); await B; await fade(true, 0.7); }
  } finally {
    say('', ''); rest.eye = null; opening.shot = 'bed'; wakeFirst(G); for (let i = 0; i < 40 && !tg.together.m?.body; i++) await pause(0.1); const quick = skip; skip = false; await pause(quick ? 0.3 : 1); el.classList.add('wide'); $('fade').style.transition = 'opacity .1s'; $('fade').classList.remove('on');
    // (the lids: a slit, shut again, and then open)
    const L = $('lids'), lid = (s, c) => { L.style.setProperty('--lid', s + 's'); L.className = c; return pause(s); }; if (!quick) { await pause(0.7); await lid(1.1, ''); await pause(0.25); await lid(0.35, 'asleep'); await pause(0.35); } await lid(0.9, ''); if (!skip) await pause(0.9); turnToHer(); if (!skip) await pause(2.1); tg.wakesNow(); if (!skip) await pause(2.6);
    removeEventListener('keydown', onSkip, true); removeEventListener('pointerdown', onSkip, true); rest.wait = true; opening.shot = 'wait'; opening.on = false; $('fade').style.transition = ''; setTimeout(() => { el.hidden = true; }, 1500);
    const done = setInterval(() => { if (!rest.on) { clearInterval(done); document.body.classList.remove('opening'); opening.shot = ''; } }, 100);
  }
}
