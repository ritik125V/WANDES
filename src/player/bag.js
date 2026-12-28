// The bag, and what goes into it from the hunt. Beside an animal you have killed: E, and its meat and hide are yours, once. B opens the
// bag: pictures of all that is in it, what each thing would fetch, and the food in it can be eaten (it mends you). Selling is done at a counter
// (shops.js), where the price is better with whoever has a use for the thing.
import { getPurse, savePurse, worth } from '../world/shops.js';
import { animals } from '../world/animals.js';
import { people } from '../world/people.js';
import { pocket, rich } from '../world/wits.js';
import { bagSound, biteSound } from '../audio/ambience.js';
import { inView } from '../core/facing.js';
import { money, thing } from '../world/names.js';
import { vitals } from './combat.js';
import { GOODS } from '../world/shopData.js';
import { picture } from '../world/wares.js';
import { guns, chooseGun } from './guns.js';
import { WEAPONS } from './weapons.js';
import { ART, arms, has, count, MOST } from './arsenal.js';

export const BAG_MAX = 60;
export const bag = { open: false, prompt: '', onToast: null };
export const CARCASS = {
  sheep: [['Mutton', 3], ['Fleece', 1]], goat: [['Goat meat', 2], ['Goat hide', 1]], yak: [['Yak beef', 6], ['Yak hide', 1]], horse: [['Horse meat', 4], ['Horse hide', 1]], dog: [['Rough pelt', 1]],
};
const FOOD = { 'Dried apricots, 100 g': 18, 'Egg noodles, dried': 8, 'Rusk, a packet': 14, 'Wheat biscuits, 250 g': 14, 'Hill fudge box, 500 g': 30, 'Apple jam jar': 16, 'Loaf of bread': 25, 'Smoked sausage': 35, 'Pork pie': 30, 'Bandage strips': 20 };
export const stacks = () => { const n = new Map(); for (const b of getPurse().bag) n.set(thing(b), (n.get(thing(b)) || 0) + 1); return [...n]; };
export const room = () => BAG_MAX - getPurse().bag.length;

/* ---- the hunt ---- */
let near = null, work = 0;
export function hunt(dt, player) {
  bag.prompt = ''; near = null; if (player.mount || player.drive || player.sit || player.carry) return; let bd = 1e9;
  for (const a of animals.list) { if (!a.dead || a.dead.taken || a.dead.gone || a.dead.t < 1.2 || !a.root.visible) continue; const d = Math.hypot(a.pos.x - player.pos.x, a.pos.z - player.pos.z); if (d < (a.kind === 'horse' || a.kind === 'yak' ? 2.9 : 2.1) && d < bd && Math.abs(a.pos.y - player.pos.y) < 2 && inView(a.pos.x, a.pos.z)) { bd = d; near = a; } }
  // (and people: what is in their pockets, once)
  for (const m of people.list) { const D = m.dead; if (!D || D.robbed || D.gone || !m.body || m.fight?.t < 1.6 || !pocket(m) || Math.abs(m.pos.y - player.pos.y) > 1.6) continue; const d = Math.min(Math.hypot(m.pos.x - player.pos.x, m.pos.z - player.pos.z), m.pool ? Math.hypot(m.pool.x - player.pos.x, m.pool.z - player.pos.z) : 9); if (d < 1.9 && d < bd) { bd = d; near = m; } }
  if (work > 0) { work -= dt; if (!near || player.speed > 0.6) { work = 0; return; } bag.prompt = near.role ? 'Going through the pockets\u2026' : 'Skinning\u2026'; if (work <= 0) near.role ? rob(near) : take(near); return; }
  if (near) bag.prompt = near.role ? rich(near) ? 'Rob the body' : 'Search the body' : near.kind === 'dog' ? 'Take the pelt' : 'Take the meat and hide';
}
export function bagInteract() { if (!near || work > 0) return !!near; work = 1.6; bagSound(0.5); return true; }
function rob(m) {
  const n = pocket(m); m.dead.robbed = true; getPurse().money += n; savePurse(); bagSound(0.7); bag.onToast?.(`You took ${money(n)}`, 3200); people.onRob?.(m, n);
}
function take(a) {
  const got = []; for (const [n, k] of CARCASS[a.kind] || []) { let c = 0; while (c < k && room() > 0) { getPurse().bag.push(n); c++; } if (c) got.push(c > 1 ? `${n} \u00d7${c}` : n); }
  if (!got.length) { bag.onToast?.('The bag is full. Sell something first'); return; } a.dead.taken = true; savePurse(); bagSound(0.9); bag.onToast?.(`In the bag: ${got.join(', ')}. A butcher pays best for meat, a tailor for hides`, 4600);
}

/* ---- the panel (B): everything you have, each with its picture; what can be eaten or taken in hand, with a click ---- */
let el = null, who = null, pick = 0, list = [];
const ARMS = ['revolver', 'rifle', 'shotgun', 'smg'];
function gather() {
  const L = stacks(), of = f => L.filter(([k]) => f(k)).sort((a, b) => a[0] < b[0] ? -1 : 1), S = [['To hand', ARMS.filter(has).map(id => ({ gun: id, name: WEAPONS[id].name, n: `${arms.loaded[id]} / ${arms.spare[id]}` }))], ['Food and first aid', of(k => FOOD[k])], ['From the hunt', of(k => GOODS[k])], ['Everything else', of(k => !FOOD[k] && !GOODS[k])]];
  list = []; return S.map(([t, q]) => [t, q.map(o => { const it = Array.isArray(o) ? { name: o[0], n: '\u00d7' + o[1], c: o[1] } : o; it.i = list.length; list.push(it); return it; })]).filter(q => q[1].length);
}
const verb = it => it.gun ? guns.out && guns.id === it.gun ? 'Put it away' : 'Take it in hand' : FOOD[it.name] ? /Bandage/.test(it.name) ? 'Put it on' : 'Eat it' : null;
function render(msg = '') {
  const S = gather(), n = getPurse().bag.length; pick = Math.min(pick, list.length - 1); const it = list[pick], v = it && verb(it);
  el.innerHTML = `<header><div><b>Your bag</b><small>${n} of ${BAG_MAX} things</small></div><em class="sum">${getPurse().money.toLocaleString('en')} cr</em><button class="x" aria-label="Close">\u2715</button></header>
  <div class="things">${S.map(([t, q]) => `<h4>${t}</h4><div class="tiles">${q.map(o => `<button data-i="${o.i}" aria-pressed="${o.i === pick}" title="${o.name}">${o.gun ? `<svg viewBox="0 0 100 80" aria-hidden="true"><path d="${ART[o.gun]}"/></svg>` : `<img src="${picture(o.name)}" alt="">`}<span>${o.name}</span><i>${o.n}</i></button>`).join('')}</div>`).join('')}${n ? '' : '<p class="none">Nothing else in it yet. Buy at the shops, or hunt.</p>'}</div>
  <footer>${it ? `<div><b>${it.name}</b><span>${msg || (it.gun ? `${arms.loaded[it.gun]} in it, ${arms.spare[it.gun]} more in your pocket. You can carry ${MOST[it.gun]}${count(it.gun) ? '' : '; the gunsmith sells them'}.` : `${FOOD[it.name] ? `Mends you by ${FOOD[it.name]}. ` : ''}Worth ${money(worth(it.name))}${it.c > 1 ? ' each' : ''}${GOODS[it.name] ? ', where they have a use for it' : ''}.`)}</span></div>${v ? `<button class="use">${v} <kbd>\u21b5</kbd></button>` : ''}` : ''}</footer>`;
}
function use(i) {
  const it = list[i]; if (!it) return; pick = i; if (it.gun) { closeBag(); chooseGun(guns.out && guns.id === it.gun ? null : it.gun); return; } const heal = FOOD[it.name]; if (!heal) { render(`Sell it at a shop, for about ${money(worth(it.name))}.`); return; }
  if (vitals.hp >= 100) { render('You need nothing now.'); return; } const b = getPurse().bag; b.splice(b.findIndex(q => thing(q) === it.name), 1); savePurse(); vitals.hp = Math.min(100, vitals.hp + heal); biteSound(0.8, 1); render('That is better.');
}
// (the arrows go from tile to tile, up and down by where they stand)
function step(c) {
  const T = [...el.querySelectorAll('.tiles button')], a = T[pick]?.getBoundingClientRect(); if (!a) return; if (c === 'ArrowLeft' || c === 'ArrowRight') pick = (pick + (c === 'ArrowRight' ? 1 : -1) + T.length) % T.length;
  else { const d = c === 'ArrowDown' ? 1 : -1; let bs = 1e9; T.forEach((t, i) => { const r = t.getBoundingClientRect(), dy = (r.top - a.top) * d; if (dy > 8 && dy * 3 + Math.abs(r.left - a.left) < bs) { bs = dy * 3 + Math.abs(r.left - a.left); pick = i; } }); }
  choose(pick);
}
function choose(i) { const y = el.querySelector('.things').scrollTop; pick = i; render(); el.querySelector('.things').scrollTop = y; el.querySelectorAll('.tiles button')[pick]?.scrollIntoView({ block: 'nearest' }); }
function onKey(e) {
  if (['Escape', 'KeyB', 'KeyI', 'KeyE', 'KeyQ'].includes(e.code)) closeBag(); else if (/^Arrow/.test(e.code)) step(e.code); else if (/^(Enter|NumpadEnter|Space)$/.test(e.code)) use(pick); else if (/^Key[WASD]/.test(e.code)) { closeBag(); return; } else if (!/^Digit/.test(e.code)) return;
  e.preventDefault(); e.stopImmediatePropagation();
}
export function toggleBag(player) {
  if (bag.open) { closeBag(); return; } if (player.busy || player.drive || player.mount) return;
  if (!el) { el = document.createElement('div'); el.id = 'bag'; el.className = 'glass'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Your bag'); document.getElementById('hud').append(el);
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.i != null) +b.dataset.i === pick ? use(pick) : choose(+b.dataset.i); else b.classList.contains('use') ? use(pick) : closeBag(); }); }
  who = player; bag.open = true; pick = 0; gather(); pick = Math.max(0, list.findIndex(q => !q.gun)); render(); el.hidden = false; player.busy = { cancel: closeBag }; bagSound(0.5); addEventListener('keydown', onKey, true); if (document.pointerLockElement) document.exitPointerLock();
}
export function closeBag() { if (!bag.open) return; bag.open = false; el.hidden = true; removeEventListener('keydown', onKey, true); if (who) who.busy = null; }
