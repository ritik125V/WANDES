// The weapon wheel, as in GTA: held open with Tab, the world slows, the mouse leans towards one of the five, and letting go
// takes it. On a touch screen it is opened with a tap and a weapon chosen with another.
import { guns, chooseGun } from '../player/guns.js';
import { arms, has, ART } from '../player/arsenal.js';
import { WEAPONS } from '../player/weapons.js';

const ITEMS = [null, 'revolver', 'rifle', 'smg', 'shotgun'], N = ITEMS.length, turn = i => i / N * Math.PI * 2;   // from the top, clockwise
export const wheel = { open: false, pick: 0, touch: false }; let el = null, x = 0, y = 0;
function build() {
  el = document.createElement('div'); el.id = 'wheel'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Choose a weapon');
  const at = (a, r) => `${(50 + Math.sin(a) * r).toFixed(1)}% ${(50 - Math.cos(a) * r).toFixed(1)}%`, w = Math.PI / N - 0.012, spot = (a, r) => { const [x, y] = at(a, r).split(' '); return `left:${x};top:${y}`; };
  el.innerHTML = '<div class="ring">' + ITEMS.map((id, i) => `<button style="clip-path:polygon(50% 50%,${at(turn(i) - w, 75)},${at(turn(i), 75)},${at(turn(i) + w, 75)})" data-i="${i}" tabindex="-1" aria-label="${id ? WEAPONS[id].name : 'Bare hands'}"><svg viewBox="0 0 100 80" aria-hidden="true" style="${spot(turn(i), 34)}"><path d="${ART[id || 'fists']}"/></svg><small style="${spot(turn(i), 34)}"></small></button>`).join('') + '<div class="hub"><b></b><span></span></div></div>';
  document.getElementById('hud').appendChild(el);
  el.addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!wheel.open) return; if (b) wheel.pick = +b.dataset.i; close(!!b); e.preventDefault(); e.stopPropagation(); });
}
export function openWheel(touch = false) {
  if (wheel.open) return; if (!el) build(); wheel.open = true; wheel.touch = touch; x = y = 0; wheel.pick = guns.out ? ITEMS.indexOf(guns.id) : 0; el.hidden = false; el.classList.toggle('touch', touch);
  el.querySelectorAll('small').forEach((s, i) => { const id = ITEMS[i]; s.textContent = !id ? '' : has(id) ? `${arms.loaded[id]} / ${arms.spare[id]}` : 'not yours'; s.parentNode.classList.toggle('none', !!id && !has(id)); }); draw();
}
/** the mouse, while it is open */
export function leanWheel(dx, dy) { x += dx; y += dy; const l = Math.hypot(x, y); if (l > 90) { x *= 90 / l; y *= 90 / l; } if (l < 22) return; const i = (Math.round(Math.atan2(x, -y) / (Math.PI * 2) * N) + N) % N; if (i !== wheel.pick) { wheel.pick = i; draw(); } }
export function stepWheel(d) { wheel.pick = (wheel.pick + d + N) % N; draw(); }
function draw() { el.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i === wheel.pick)); const id = ITEMS[wheel.pick]; el.querySelector('.hub b').textContent = id ? WEAPONS[id].name : 'Bare hands'; el.querySelector('.hub span').textContent = id && !has(id) ? 'The gunsmith sells it' : id ? { revolver: 'Six shots', shotgun: 'Two barrels, close by', rifle: 'Five shots, a telescope', smg: 'Automatic: hold to fire' }[id] : ''; }
export function closeWheel(take = true) { if (wheel.open) close(take); }
function close(take) { wheel.open = false; el.hidden = true; if (take) chooseGun(ITEMS[wheel.pick]); }
