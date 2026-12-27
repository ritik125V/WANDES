// The weapon wheel, as in GTA: held open with Tab, the world slows, the mouse leans towards one of the five, and letting go
// takes it. On a touch screen it is opened with a tap and a weapon chosen with another.
import { GUNS, guns, chooseGun } from '../player/guns.js';
import { WEAPONS } from '../player/weapons.js';

const ITEMS = [null, 'revolver', 'rifle', 'smg', 'shotgun'], N = ITEMS.length, turn = i => i / N * Math.PI * 2;   // from the top, clockwise
export const ART = {   // (outlines, 100 across)
  fists: 'M30 38c0-7 9-8 11-3 1-8 12-8 13 0 2-7 12-6 12 2 3-5 11-3 11 4v14c0 12-8 19-22 19S30 68 30 56l-4-6c-4-6 1-11 6-7z',
  revolver: 'M8 34h52v-3h4l2 3h10c4 0 6 3 5 7l-2 4c5 6 9 16 10 25 0 5-13 6-15 2-3-9-7-16-13-19-3 4-9 6-14 4-3-1-4-5-3-8H34l-3-5H8zM52 50c0 4 5 5 8 2z',
  shotgun: 'M2 42h56l3-3 4 1 1 3 8 2 24 5v13c0 2-2 3-4 2L70 54c-3 4-9 5-12 3-2-2-2-5-1-7H38l-4 3H20l-3-4H2z',
  smg: 'M2 41h8v-3h26v-3h31v4l7 2 23 4v13c0 2-2 3-4 2L71 53c-3 4-8 5-11 3-2-2-2-4-1-6H47l5 24-9 2-6-26H10v-5H2z',
  rifle: 'M1 45h34v-3h4v-3h-3v-6h30v6h-3v3h4l4 3 27 4v13c0 2-2 3-4 2L70 55c-3 4-8 5-11 3-2-2-2-4-1-6H30l-4 3H14l-2-5H1z',
};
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
  el.querySelectorAll('small').forEach((s, i) => { const id = ITEMS[i]; s.textContent = id ? `${guns.loaded[id]} / ${GUNS[id].rounds}` : ''; }); draw();
}
/** the mouse, while it is open */
export function leanWheel(dx, dy) { x += dx; y += dy; const l = Math.hypot(x, y); if (l > 90) { x *= 90 / l; y *= 90 / l; } if (l < 22) return; const i = (Math.round(Math.atan2(x, -y) / (Math.PI * 2) * N) + N) % N; if (i !== wheel.pick) { wheel.pick = i; draw(); } }
export function stepWheel(d) { wheel.pick = (wheel.pick + d + N) % N; draw(); }
function draw() { el.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i === wheel.pick)); const id = ITEMS[wheel.pick]; el.querySelector('.hub b').textContent = id ? WEAPONS[id].name : 'Bare hands'; el.querySelector('.hub span').textContent = id ? { revolver: 'Six shots', shotgun: 'Two barrels, close by', rifle: 'Five shots, a telescope', smg: 'Automatic: hold to fire' }[id] : ''; }
export function closeWheel(take = true) { if (wheel.open) close(take); }
function close(take) { wheel.open = false; el.hidden = true; if (take) chooseGun(ITEMS[wheel.pick]); }
