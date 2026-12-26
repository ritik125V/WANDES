// The menu: one button in the corner opens a full-screen menu with everything in it
// (travel, time and weather, sound, graphics, display, controls, credits). P opens it; Esc or P closes it.
// While it is open the walk is paused for input, and the mouse is released.
import { $ } from './hud.js';

/** tabs not to be had in this mode (the wardrobe, in the story) */
export function hideTabs(names) { for (const b of menu().querySelectorAll('[role=tab]')) b.hidden = names.includes(b.dataset.tab); if (names.includes(current)) showTab('world'); }
let current = 'travel', onChange = () => {}, lastFocus = null, openedAt = 0;
const menu = () => $('menu');
export const isMenuOpen = () => menu().classList.contains('open');

export function openMenu(tab) {
  if (tab) showTab(tab);
  if (isMenuOpen()) return;
  lastFocus = document.activeElement;
  if (document.pointerLockElement) document.exitPointerLock();
  openedAt = performance.now();
  menu().classList.add('open'); $('bMenu').setAttribute('aria-expanded', 'true');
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
  onTab(name);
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
      if (d) { e.preventDefault(); let j = i; do j = (j + d + tabs.length) % tabs.length; while (tabs[j].hidden); const n = tabs[j]; showTab(n.dataset.tab); n.focus(); }
    };
  });
  showTab(current);
  $('bMenu').onclick = () => toggleMenu();
  menu().querySelector('.resume').onclick = closeMenu;
  // Esc: closes the menu when it is open; otherwise it only frees the mouse (the browser does that), as the user
  // asked: the pause menu is P (as in GTA) or the menu button.
  addEventListener('keydown', e => {
    if (e.code === 'KeyP' && isMenuOpen() && e.target.tagName !== 'INPUT' && performance.now() - openedAt > 300) { e.preventDefault(); closeMenu(); return; }
    if (e.code !== 'Escape') return;
    if (document.body.classList.contains('title')) { if (isMenuOpen()) { e.preventDefault(); closeMenu(); } return; }   // (from the title screen: back to it)
    if (!document.getElementById('intro').classList.contains('gone')) return;
    e.preventDefault();
    if (!isMenuOpen() && onEscape?.()) return;          // something else (the big map) closed first
    if (isMenuOpen() && performance.now() - openedAt > 300) closeMenu();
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
