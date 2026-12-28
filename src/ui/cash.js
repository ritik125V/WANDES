// What is in the purse, at the top right, as in GTA: it runs up or down to the new sum, and what came or went stands under it for a
// moment, green or red. It watches the purse itself, so whatever earns or spends needs to know nothing of it.
import { getPurse } from '../world/shops.js';
let el = null, sum = null, seen = null, shown = null;
export function updateCash(dt) {
  const m = getPurse().money; if (!el) { el = document.createElement('div'); el.id = 'cash'; el.innerHTML = '<b></b><div aria-live="polite"></div>'; document.getElementById('hud').append(el); sum = el.firstChild; seen = shown = m; sum.textContent = m.toLocaleString('en') + ' cr'; }
  if (m !== seen) {
    const d = m - seen, i = document.createElement('i'); seen = m; i.className = d > 0 ? 'up' : 'down'; i.textContent = (d > 0 ? '+' : '\u2212') + Math.abs(d).toLocaleString('en') + ' cr'; const box = el.lastChild; while (box.children.length > 2) box.firstChild.remove(); box.append(i); setTimeout(() => i.remove(), 2800);
    sum.className = ''; void sum.offsetWidth; sum.className = i.className;
  }
  if (shown !== m) { const step = Math.max(1, Math.abs(m - shown) * Math.min(1, dt * 7)); shown = Math.abs(m - shown) <= step ? m : shown + Math.sign(m - shown) * step; sum.textContent = Math.round(shown).toLocaleString('en') + ' cr'; }
}
