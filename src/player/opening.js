// The very first morning: black, and then your eyes open. You lie in the cottage's bed; you look up a moment, sit up, and are on your feet.
// Lana sleeps on beside you (together.js). Any key: up at once. (There was a film before it, and she woke and spoke: the owner wanted neither.)
import { rest, wakeFirst, wakeUp } from './rest.js';
import { houses } from '../world/houses.js';
import * as tg from '../world/together.js';

const $ = id => document.getElementById(id);
export const opening = { on: false, shot: '' };
export async function playOpening(G) {
  if (!houses.home?.bed || opening.on) return; opening.on = true; opening.shot = 'bed'; document.body.classList.add('opening');
  let skip = false; const onSkip = e => { if (e.type === 'keydown' && /^F\d+$|^(Alt|Control|Shift|Meta)/.test(e.key)) return; e.preventDefault(); e.stopPropagation(); skip = true; }; addEventListener('keydown', onSkip, true); addEventListener('pointerdown', onSkip, true);
  const pause = async s => { for (const t = performance.now(); !skip && performance.now() - t < s * 1000;) await new Promise(r => setTimeout(r, 30)); }, L = $('lids'), lid = (s, c) => { L.style.setProperty('--lid', s + 's'); L.className = c; return pause(s); };
  try {
    wakeFirst(G); for (let i = 0; i < 40 && !tg.together.m?.body; i++) await new Promise(r => setTimeout(r, 100)); await pause(0.8);
    // (the lids: a slit, shut again, and then open)
    await lid(1.1, 'half'); await pause(0.25); await lid(0.35, 'asleep'); await pause(0.35); await lid(0.9, ''); await pause(1.3);
  } finally {
    L.className = ''; removeEventListener('keydown', onSkip, true); removeEventListener('pointerdown', onSkip, true); opening.on = false; opening.shot = 'up'; rest.wait = true; wakeUp();
    const done = setInterval(() => { if (!rest.on) { clearInterval(done); document.body.classList.remove('opening'); opening.shot = ''; } }, 100);
  }
}
