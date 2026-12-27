// The name of a town, painted up big as you come into it, like a gang's name on a wall, with whose town it is under it; and the name
// of a gang once it has found out about you. Once in a while, not at every corner: a town left and come back to is named again after
// a few minutes.
import { on } from '../core/events.js';
import { place } from '../world/names.js';
import { GANG_OF } from '../world/wits.js';

const $ = id => document.getElementById(id), AGAIN = 240e3; let T = 0, was = '', seen = new Map(), busy = () => false;
export function paintTitle(name, line, gang = false, secs = 5.2) {
  const el = $('town'); clearTimeout(T); el.className = gang ? 'gang' : ''; el.innerHTML = '<h2></h2><svg viewBox="0 0 600 28" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M8 16C120 4 210 22 330 11S520 8 592 14"/><path pathLength="1" d="M40 25C180 17 320 28 560 21"/></svg><p></p>';
  [...name].forEach((c, i) => { const b = document.createElement('b'); b.textContent = c; b.style.setProperty('--i', i); b.style.setProperty('--r', `${((i * 37) % 7 - 3) * 0.7}deg`); el.firstChild.append(b); }); el.firstChild.setAttribute('aria-label', name);
  for (const [k, t] of line) { const e = document.createElement(k); e.textContent = t; el.lastChild.append(e); }
  el.hidden = false; T = setTimeout(() => { el.classList.add('out'); T = setTimeout(() => { el.hidden = true; }, 750); }, secs * 1000);
}
/** which town a named place is in (its id), or null: the road to a town is not the town */
export const townOf = name => /Road$/.test(name) && !name.includes(',') ? null : Object.keys(GANG_OF).find(id => name === place(id) || name.endsWith(', ' + place(id))) || null;
export function initTitles(isBusy) {
  busy = isBusy;
  on('place', ({ name }) => { const id = townOf(name); if (!id) return; if (id === was && performance.now() - (seen.get(id) ?? -1e9) < AGAIN) { seen.set(id, performance.now()); return; } if (busy() || performance.now() - (seen.get(id) ?? -1e9) < AGAIN) return; was = id; seen.set(id, performance.now()); paintTitle(place(id), [['em', GANG_OF[id]], ['span', ' gang country']]); });
  on('gang', ({ name }) => setTimeout(() => { if (!busy()) paintTitle('The ' + name + ' gang', [['span', 'You hurt one of theirs. They are all coming']], true, 5.6); }, 700));
}
