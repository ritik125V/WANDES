// The bag, and what goes into it from the hunt. Beside an animal you have killed: E, and its meat and hide are yours, once. I opens the
// bag: what is in it, what each thing would fetch, and the food in it can be eaten (it mends you). Selling is done at a counter
// (shops.js), where the price is better with whoever has a use for the thing.
import { getPurse, savePurse, worth } from '../world/shops.js';
import { animals } from '../world/animals.js';
import { people } from '../world/people.js';
import { pocket, rich } from '../world/wits.js';
import { bagSound, biteSound } from '../audio/ambience.js';
import { inView } from '../core/facing.js';
import { money, thing } from '../world/names.js';
import { vitals } from './combat.js';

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

/* ---- the panel ---- */
let el = null, who = null;
function render(msg = '') {
  const L = stacks(), n = getPurse().bag.length;
  el.innerHTML = `<header><div><b>Your bag</b><small>${n} of ${BAG_MAX} things \u00b7 ${money(getPurse().money)}</small></div><button class="x" aria-label="Close">\u2715</button></header>
  <ol>${L.map(([k, c], i) => `<li><button data-i="${i}" ${FOOD[k] ? '' : 'aria-disabled="true"'}><kbd>${i < 9 ? i + 1 : '\u00b7'}</kbd><span>${k}<i>${FOOD[k] ? /Bandage/.test(k) ? 'put on' : 'eat' : 'to sell'} \u00b7 worth ${worth(k)} cr</i></span><em>\u00d7${c}</em></button></li>`).join('') || '<li class="none">Nothing in it yet. Buy at the shops, or hunt</li>'}</ol>${msg ? `<p class="msg" role="status">${msg}</p>` : ''}`;
}
function use(i) {
  const s = stacks()[i]; if (!s) return; const heal = FOOD[s[0]]; if (!heal) { render(`${s[0]}: sell it at a shop, for about ${money(worth(s[0]))}.`); return; }
  if (vitals.hp >= 100) { render('You need nothing now.'); return; } const b = getPurse().bag; b.splice(b.findIndex(q => thing(q) === s[0]), 1); savePurse(); vitals.hp = Math.min(100, vitals.hp + heal); biteSound(0.8, 1); render(`${s[0]}. That is better.`);
}
function onKey(e) {
  if (/^Digit[1-9]$/.test(e.code)) use(+e.code.slice(5) - 1); else if (['Escape', 'KeyI', 'KeyE', 'KeyQ'].includes(e.code)) closeBag(); else if (/^(Key[WASD]|Arrow)/.test(e.code)) { closeBag(); return; } else return;
  e.preventDefault(); e.stopImmediatePropagation();
}
export function toggleBag(player) {
  if (bag.open) { closeBag(); return; } if (player.busy || player.drive || player.mount) return;
  if (!el) { el = document.createElement('div'); el.id = 'bag'; el.className = 'glass'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Your bag'); document.getElementById('hud').append(el); el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; b.dataset.i != null ? use(+b.dataset.i) : closeBag(); }); }
  who = player; bag.open = true; render(); el.hidden = false; player.busy = { cancel: closeBag }; bagSound(0.5); addEventListener('keydown', onKey, true);
}
export function closeBag() { if (!bag.open) return; bag.open = false; el.hidden = true; removeEventListener('keydown', onKey, true); if (who) who.busy = null; }
