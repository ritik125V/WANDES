// The menu: one button in the corner opens a full-screen menu with everything in it
// (time and weather, sound, graphics, display, controls, credits). P opens it; Esc or P closes it.
// While it is open the walk is paused for input, and the mouse is released.
import { $ } from './hud.js';
import { FAST } from '../core/testSite.js';
// (a page more on the test address)
if (FAST) {
  document.querySelector('#menu [role=tablist]').insertAdjacentHTML('afterbegin', '<button role="tab" data-tab="travel">Travel</button>');
  document.querySelector('#menu .mmain').insertAdjacentHTML('afterbegin', '<section role="tabpanel" data-pane="travel"><h3>Travel</h3><p class="sub">Only on the test site. Go straight to a place, or set a marker on the map (M): J takes you there.</p><div id="travel"></div></section>');
}

/** tabs not to be had in this mode (the wardrobe, in the story) */
export function hideTabs(names) { for (const b of menu().querySelectorAll('[role=tab]')) b.hidden = names.includes(b.dataset.tab); if (names.includes(current)) showTab('world'); }
let current = FAST ? 'travel' : 'world', onChange = () => {}, lastFocus = null, openedAt = 0;
const menu = () => $('menu');
export const isMenuOpen = () => menu().classList.contains('open');

export function openMenu(tab) {
  if (tab) showTab(tab);
  if (isMenuOpen()) return;
  lastFocus = document.activeElement;
  if (document.pointerLockElement) document.exitPointerLock();
  openedAt = performance.now();
  menu().classList.add('open'); panel(null); $('bMenu').setAttribute('aria-expanded', 'true');
  onChange(true);
  menu().querySelector(`[data-tab="${current}"]`).focus();
}
export function closeMenu() {
  if (!isMenuOpen()) return;
  menu().classList.remove('open'); $('bMenu').setAttribute('aria-expanded', 'false');
  onChange(false);
  (lastFocus && lastFocus !== document.body ? lastFocus : $('c')).focus?.();
}
export const toggleMenu = tab => (isMenuOpen() && (!tab || tab === current) ? closeMenu() : openMenu(tab));

function showTab(name) {
  if (menu().querySelector(`[data-tab="${name}"]`)?.hidden) return;
  current = name;
  for (const b of menu().querySelectorAll('[role=tab]')) { const on = b.dataset.tab === name; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; }
  for (const s of menu().querySelectorAll('[role=tabpanel]')) s.classList.toggle('on', s.dataset.pane === name);
  menu().classList.toggle('info', ['graphics', 'sound', 'world', 'display'].includes(name)); menu().querySelector('.mmain').scrollTop = 0; panel(null);
  onTab(name);
}
// what the setting under the mouse (or the keys) does, at the right
const ABOUT = { graphics: ['Graphics', 'How the valley is drawn. Lower settings run cooler and smoother; Recommended picks what suits this computer.'], sound: ['Sound', 'What you hear, and how loud. Headphones tell you where it comes from.'], world: ['Time & weather', 'The hour and the sky, as you like them.'], display: ['Display', 'What is on the screen besides the valley.'] };
function panel(row) {
  const box = $('mInfo'), [t, p] = row ? [row.querySelector('label').firstChild.textContent, row.querySelector('small:not(.warn)')?.textContent || ''] : ABOUT[current] || ['', '']; if (box.dataset.t === t + p) return; box.dataset.t = t + p;
  box.querySelector('h4').textContent = t; box.querySelector('p').textContent = p;
}
let onTab = () => {};

/** canvas: the 3D view (focused on close). onOpenChange(open), onTabShown(name). */
export function bindMenu({ onOpenChange, onTabShown, onEscape }) {
  onChange = onOpenChange || onChange; onTab = onTabShown || onTab;
  const tabs = [...menu().querySelectorAll('[role=tab]')];
  tabs.forEach((b, i) => {
    b.id = 'tab-' + b.dataset.tab; b.onclick = () => showTab(b.dataset.tab);
    menu().querySelector(`[data-pane="${b.dataset.tab}"]`).setAttribute('aria-labelledby', b.id);
    b.onkeydown = e => {
      const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (d) { e.preventDefault(); let j = i; do j = (j + d + tabs.length) % tabs.length; while (tabs[j].hidden); const n = tabs[j]; showTab(n.dataset.tab); n.focus(); n.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); }
    };
  });
  for (const n of ['pointerover', 'focusin']) menu().querySelector('.mmain').addEventListener(n, e => { const r = e.target.closest?.('.row'); if (r) panel(r); });
  showTab(current);
  $('bMenu').onclick = () => toggleMenu();
  menu().querySelector('.resume').onclick = closeMenu;
  // Esc opens the menu and closes it, as P does. While the mouse is held by the game the browser keeps Esc to itself and only lets
  // the mouse go: main.js opens the menu on that (pointerlockchange).
  addEventListener('keydown', e => {
    if (e.code === 'KeyP' && isMenuOpen() && e.target.tagName !== 'INPUT' && performance.now() - openedAt > 300) { e.preventDefault(); closeMenu(); return; }
    if (e.code !== 'Escape') return;
    if (document.body.classList.contains('title')) { if (isMenuOpen()) { e.preventDefault(); closeMenu(); } return; }   // (from the title screen: back to it)
    if (!document.getElementById('intro').classList.contains('gone')) return;
    e.preventDefault();
    if (!isMenuOpen() && onEscape?.()) return;          // something else (the big map) closed first
    if (isMenuOpen()) { if (performance.now() - openedAt > 300) closeMenu(); } else if (!e.repeat) openMenu();
  });
}

/* rows: the same look as the graphics settings */
// def: { key, label, type: 'seg' | 'range', opts, min, max, step, fmt, hint }; get(key) -> value; set(key, value)
export function buildRows(el, defs, get, set) {
  el.innerHTML = '';
  const render = () => {
    for (const d of defs) {
      const v = get(d.key), node = el.querySelector(`#m-${d.key}`);
      if (d.type === 'seg') for (const b of node.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.v === JSON.stringify(v));
      else { node.value = v; node.nextElementSibling.textContent = d.fmt(v); }
      if (d.show) node.closest('.row').hidden = !d.show();
    }
  };
  for (const d of defs) {
    const row = document.createElement('div'); row.className = 'row';
    row.innerHTML = `<label for="m-${d.key}">${d.label}</label>`;
    if (d.type === 'seg') {
      const seg = document.createElement('div'); seg.className = 'seg'; seg.id = 'm-' + d.key; seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', d.label);
      for (const [v, t] of d.opts) { const b = document.createElement('button'); b.textContent = t; b.dataset.v = JSON.stringify(v); b.onclick = () => { set(d.key, v); render(); }; seg.append(b); }
      row.append(seg);
    } else {
      const w = document.createElement('div'); w.className = 'rng';
      w.innerHTML = `<input id="m-${d.key}" type="range" min="${d.min}" max="${d.max}" step="${d.step}"><output></output>`;
      w.querySelector('input').addEventListener('input', e => { set(d.key, +e.target.value); render(); });
      row.append(w);
    }
    if (d.hint) { const h = document.createElement('small'); h.textContent = d.hint; row.append(h); }
    el.append(row);
  }
  render();
  return render;
}
