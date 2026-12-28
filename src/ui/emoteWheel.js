// A wheel of things to do, like the weapons' (wheel.js): the emotes (X), what to say to Lana, and E with nothing before you. It is open for as long as
// the key is held: the mouse leans towards one, and letting go does it, or nothing if none was leant to. On a touch screen a tap opens it and another chooses.
let el = null, items = [], x = 0, y = 0, t0 = 0, told = 0;
// key: the one that holds it open; tapped: opened by a finger or a click, so nothing is held
export const emoteWheel = { open: false, pick: -1, stay: false, key: 'KeyX', tapped: false, onHint: null }; let head = {};
const R1 = 212, R0 = 92, at = (a, r) => [215 + Math.sin(a) * r, 215 - Math.cos(a) * r].map(v => v.toFixed(2)).join(' ');
function build() {
  el = document.createElement('div'); el.id = 'ewheel'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Choose an emote'); document.getElementById('hud').append(el);
  el.addEventListener('pointermove', e => { const g = e.target.closest('[data-i]'); if (g && +g.dataset.i !== emoteWheel.pick) { emoteWheel.pick = +g.dataset.i; draw(); } });
  el.addEventListener('pointerdown', e => { const g = e.target.closest('[data-i]'); if (g) emoteWheel.pick = +g.dataset.i; closeEmoteWheel(!!g); e.preventDefault(); e.stopPropagation(); });
}
document.addEventListener('pointerlockchange', () => el?.classList.toggle('free', !document.pointerLockElement));   // (Esc took the mouse out of the game: then it is clicked)
/** L: [{ icon, label, hint, go }]; title and sub: said in the middle till one is picked; stay: no key is held, so it waits for a click */
export function openEmoteWheel(L, { title = 'Emotes', sub = '', stay = false, onClose = null } = {}) {
  if (emoteWheel.open || !L.length) return; if (!el) build(); items = L; head = { title, sub, onClose }; stay ||= emoteWheel.tapped; x = y = 0; t0 = performance.now(); Object.assign(emoteWheel, { open: true, pick: -1, stay }); el.setAttribute('aria-label', title); const n = L.length, w = Math.PI * 2 / n, gap = 0.008;
  el.innerHTML = `<div class="ring"><svg viewBox="0 0 430 430">${L.map((q, i) => { const a = (i - 0.5) * w + gap, b = (i + 0.5) * w - gap, big = b - a > Math.PI ? 1 : 0; return `<g data-i="${i}" role="button" ><path d="M${at(a, R1)}A${R1} ${R1} 0 ${big} 1 ${at(b, R1)}L${at(b, R0)}A${R0} ${R0} 0 ${big} 0 ${at(a, R0)}Z"/><text x="${215 + Math.sin(i * w) * 155}" y="${215 - Math.cos(i * w) * 155}">${q.icon}</text></g>`; }).join('')}</svg><div class="hub"><b></b><span></span></div></div>`;
  el.querySelectorAll('g').forEach((g, i) => g.setAttribute('aria-label', L[i].label)); el.hidden = false; el.classList.toggle('free', !document.pointerLockElement); draw();
}
export function leanEmotes(dx, dy) { x += dx; y += dy; const l = Math.hypot(x, y); if (l > 90) { x *= 90 / l; y *= 90 / l; } if (l < 22) return; const n = items.length, i = ((Math.round(Math.atan2(x, -y) / (Math.PI * 2 / n)) % n) + n) % n; if (i !== emoteWheel.pick) { emoteWheel.pick = i; draw(); } }
export function stepEmotes(d) { const n = items.length; emoteWheel.pick = emoteWheel.pick < 0 ? 0 : (emoteWheel.pick + d + n) % n; draw(); }
function draw() { el.querySelectorAll('g').forEach((g, i) => g.classList.toggle('on', i === emoteWheel.pick)); const q = items[emoteWheel.pick]; el.querySelector('.hub b').textContent = q ? q.label : head.title; el.querySelector('.hub span').textContent = q ? q.hint || '' : head.sub || (emoteWheel.stay ? 'click one, or Esc' : 'lean the mouse, let go'); }
/** a number key: that one, at once */
export function pickEmote(i) { if (!emoteWheel.open || !items[i]) return; emoteWheel.pick = i; closeEmoteWheel(true); }
/** the key let go (which one): what was leant to is done, and it closes; only tapped, it says how it goes, the first few times */
export function letGoEmotes(key) { if (!emoteWheel.open || emoteWheel.stay || key && key !== emoteWheel.key) return; if (emoteWheel.pick < 0 && performance.now() - t0 < 350 && told++ < 3) emoteWheel.onHint?.(emoteWheel.key.slice(3)); closeEmoteWheel(true); }
export function closeEmoteWheel(take = true) { if (!emoteWheel.open) return; emoteWheel.open = false; el.hidden = true; const q = items[emoteWheel.pick]; head.onClose?.(); if (take && q) q.go(); }
