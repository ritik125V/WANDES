// The shops of the towns, and the tea stalls: you walk in (the rooms: shopsIn.js), a shopkeeper behind the counter greets you, and
// there is a small menu (E) to buy from. Food is eaten on the spot in first person, tea is sipped, hair is cut in the barber's
// chair, and everything else goes in the bag. The fronts are built with the houses (heritage.js shopFront).
import * as THREE from 'three';
import { farCopy } from '../core/hlod.js';
import { weld } from '../core/weld.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { clamp, sm, lerp, rng } from '../core/math.js';
import { town } from './town.js';
import { sky } from './sky.js';
import { input } from '../ui/input.js';
import { cam, sitDown, standUp } from '../player/player.js';
import { keeperModel, keeperOf } from './chaiwala.js';
import { part, slot, isOver } from '../core/save.js';
import { SHOP_KINDS, TASTE, GOODS, WANTS, shopPlan } from './shopData.js';
import { OUTFITS } from '../player/look.js';
import { days, blink } from '../player/rest.js';
import { biteSound, sipSound, coinSound, bagSound, pourSound, clinkSound, snipSound } from '../audio/ambience.js';
import { inView } from '../core/facing.js';
import { candleLit } from './houses.js';
import { ware, picture, known } from './wares.js';
import { VIEW, LOAD } from '../core/viewdist.js';
import { money, thing } from './names.js';
import { wear, outfitFor } from './clothes.js';
import { applyLook, lookOf } from './looks.js';
import { arms, has, gain, stock, roomFor, count, MOST, ART, VEST_ART } from '../player/arsenal.js';
import { load as gunModel } from '../player/weapons.js';

export const shops = { prompt: '', list: [], open: false, onToast: null, look: null, wear: null, tryOn: null };   // (look(): what you have on; wear(look): put it on)
const START = 120, FULL = 60;   // (enough for a few meals and a haircut; the rest is earned)

/* ---- the purse and the bag (kept between visits) ---- */
const purse = (() => { try { const p = JSON.parse(localStorage.getItem('wl-purse')); if (p && typeof p.money === 'number') return { money: p.money, bag: p.bag || [] }; } catch (e) { } return { money: START, bag: [] }; })();
export const savePurse = () => { if (slot.name !== 'free' || isOver()) return; try {   /* (the story's purse is its own, in its own save) */ localStorage.setItem('wl-purse', JSON.stringify(purse)); } catch (e) { } };
export const getPurse = () => purse;
/** a fresh purse, for a mode of its own (the story); the valley's stays where it is kept */
export function newPurse() { purse.money = START; purse.bag = []; }
/** what a thing fetches: at its best, or at this kind of shop (0: not wanted there) */
export function worth(name, at = null) {
  const n = thing(name); if (GOODS[n]) { const w = WANTS[/meat|beef|Mutton/.test(n) ? 'meat' : 'hide']; return Math.round(GOODS[n] * (at ? w[at] ?? (/kirana|fruits/.test(at) ? 0.6 : 0) : 1)); }
  let best = 0; for (const [k, K] of Object.entries(SHOP_KINDS)) { const it = K.items.find(i => i[0] === n && /bag|hat|scarf/.test(i[2])); if (it && (!at || at === k || /kirana/.test(at))) best = Math.max(best, Math.floor(it[1] * 0.4)); } return best || (at ? 0 : 1);
}
part('purse', { get: () => ({ money: purse.money, bag: purse.bag }), set: v => { purse.money = v.money; purse.bag = v.bag || []; savePurse(); } });

/* ---- materials, shared by every shop ---- */
const M = {
  plain: new THREE.MeshStandardMaterial({ roughness: 0.8, vertexColors: true }),
  metal: new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.8, vertexColors: true }),
  glass: new THREE.MeshStandardMaterial({ color: '#dfeae8', roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false }),
  glow: new THREE.MeshStandardMaterial({ color: '#3a1a0a', emissive: '#ff6a1a', emissiveIntensity: 1.2, roughness: 0.9 }),
};
const COL = new Map(), col = c => { if (!COL.has(c)) COL.set(c, new THREE.Color(c)); return COL.get(c); };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
// gathers one shop's pieces per material, merged into a mesh each at the end
class Kit {
  constructor() { this.parts = {}; }
  add(mat, geo, x, y, z, ry = 0, c = '#ffffff', _ = -1, rx = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo; geo !== g && geo.dispose();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    _e.set(rx, ry, rz, 'YXZ'); g.applyMatrix4(_m.compose(_v.set(x, y, z), _q.setFromEuler(_e), _s.set(1, 1, 1)));
    const cc = col(c), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = cc.r; a[i * 3 + 1] = cc.g; a[i * 3 + 2] = cc.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    (this.parts[mat] ||= []).push(g);
  }
  box(mat, c, w, h, d, x, y, z, ry = 0, _ = -1, rx = 0, rz = 0) { this.add(mat, new THREE.BoxGeometry(w, h, d), x, y, z, ry, c, -1, rx, rz); }
  cyl(mat, c, r0, r1, h, x, y, z, seg = 12, rx = 0, rz = 0) { this.add(mat, new THREE.CylinderGeometry(r1, r0, h, seg), x, y, z, 0, c, -1, rx, rz); }
  ball(mat, c, r, x, y, z, sy = 1) { const g = new THREE.SphereGeometry(r, 10, 7); g.scale(1, sy, 1); this.add(mat, g, x, y, z, 0, c); }
  build() {
    const grp = new THREE.Group();
    for (const [k, list] of Object.entries(this.parts)) {
      const m = new THREE.Mesh(weld(mergeGeometries(list)), M[k]); m.castShadow = k !== 'glass' && k !== 'light'; m.receiveShadow = true; grp.add(m);
      for (const g of list) g.dispose();
    }
    return grp;
  }
}

/* ---- what is in each shop ---- */
// (the shops proper: shopsIn.js; here, what stands on the counter of a tea stall)
function fillShop(k, s, R) {
  const jar = (x, y, z, c) => { k.add('glass', new THREE.CylinderGeometry(0.075, 0.075, 0.2, 12), x, y + 0.1, z); k.cyl('plain', c, 0.064, 0.064, 0.13 + R() * 0.03, x, y + 0.08, z, 10); k.cyl('metal', '#8a7a58', 0.055, 0.06, 0.03, x, y + 0.215, z, 10); };
  if (s.tapri) {
    k.cyl('metal', '#5e5a52', 0.12, 0.14, 0.2, -0.6, 1.12, 0.15, 14); k.cyl('metal', '#5e5a52', 0.04, 0.03, 0.04, -0.6, 1.24, 0.15, 8); k.add('metal', new THREE.CylinderGeometry(0.012, 0.022, 0.18, 6), -0.46, 1.16, 0.15, 0, '#5e5a52', -1, 0, -0.9); k.add('metal', new THREE.TorusGeometry(0.1, 0.007, 4, 12, Math.PI), -0.6, 1.24, 0.15, 0, '#3a352c');
    for (let i = 0; i < 3; i++) jar(-0.1 + i * 0.19, 0.98, 0.3, ['#b9905a', '#c8a878', '#8a5a34'][i]); for (let i = 0; i < 6; i++) k.add('glass', new THREE.CylinderGeometry(0.032, 0.026, 0.085, 10), 0.65 + (i % 3) * 0.09, 1.025, 0.1 + (i / 3 | 0) * 0.09);
  }
}

/* ---- setting them up ---- */
export function buildShops(scene) {
  const man = keeperModel(), R = rng(4242); let nth = 0;
  for (const s of town.shops) {
    const root = new THREE.Group(); root.position.set(s.x, s.y, s.z); root.rotation.y = s.yaw; scene.add(root);
    const k = new Kit(); fillShop(k, s, R); const goods = k.build(); root.add(goods);
    // (the shelves are inside, in the building's own shadow: only the open tapri's things throw one)
    if (!s.tapri) goods.traverse(m => { m.castShadow = false; });
    const far = farCopy(goods, { at: 28 * VIEW.small, shadowAt: 25 }); if (!s.tapri && far.far) far.far.castShadow = false;
    const zf = s.D / 2, plan = s.tapri ? null : shopPlan(s.kind, s.W, s.D), out = ([u, v]) => ({ x: s.x + u * Math.cos(s.yaw) + v * Math.sin(s.yaw), z: s.z - u * Math.sin(s.yaw) + v * Math.cos(s.yaw) });
    // the shopkeeper behind the counter, facing out
    let keeper = null;
    if (man) {
      const seed = 31 + nth++ * 5, who = keeperOf(nth), body = SkeletonUtils.clone(who.scene); body.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; } });
      { const L = lookOf({ id: who.id, seed }); wear(body, { ...outfitFor({ g: 'm', role: 'town', seed, job: s.tapri ? 'tea' : 'shop' }, {}), stout: L.stout, glasses: L.glasses || null }); applyLook(body, L); }   // (one scan for them all: each a face of his own)
      const [kx, kz] = s.tapri ? [0.25, -0.45] : plan.keep;
      body.position.set(kx, s.B, kz); body.scale.setScalar(0.96 + R() * 0.08); root.add(body);
      const mixer = new THREE.AnimationMixer(body), acts = {};
      for (const c of who.animations) acts[c.name] = mixer.clipAction(c);
      acts.idle?.play();
      let head = null; body.traverse(b => { if (b.isBone && /Head$/.test(b.name)) head = b; });
      root.updateMatrixWorld(true);
      const face = new THREE.Vector3(kx, s.B + 1.6, kz).applyMatrix4(root.matrixWorld);
      keeper = { skins: [], body, mixer, acts, cur: 'idle', head, face, look: 0, idleT: 5 + R() * 8 };
    }
    root.updateMatrixWorld(true);
    const front = new THREE.Vector3(s.tapri ? 0 : plan.hand[0], s.B + 1.05, s.tapri ? 0.45 : plan.hand[1]).applyMatrix4(root.matrixWorld);
    keeper?.body.traverse(m => { if (m.isMesh) keeper.skins.push(m); });
    shops.list.push({ ...s, far, plan, reach: plan ? plan.reach.map(out) : [s.spot], chair: plan?.chairs ? { ...out(plan.chairs[0]), y: s.y + s.B + 0.49, yaw: s.yaw - Math.PI / 2, name: 'the barber\u2019s chair', barber: true, aside: out([plan.chairs[0][0] + 0.45, plan.chairs[0][1] + 0.85]) } : null, K: SHOP_KINDS[s.kind], root, keeper, front, greetT: -1e9, servedT: -1e9, byeSaid: true });
  }
  buildMenu();
}

/* ---- each frame ---- */
const _f = new THREE.Vector3(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _Y = new THREE.Vector3(0, 1, 0);
function play(kp, name, fade = 0.4, once = false) {
  const a = kp.acts[name]; if (!a || kp.cur === name) return;
  a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = once; a.play();
  const prev = kp.acts[kp.cur]; if (prev) prev.crossFadeTo(a, fade, false);
  kp.cur = name;
}
let near = null, order = null, camRef = null;
/** somebody of the town has been served (daily.js) */
shops.serves = s => { const kp = s.keeper; if (!kp || kp.lent || kp.cur !== 'idle' || order?.s === s) return; play(kp, 'offer', 0.35, true); setTimeout(() => { if (kp.cur === 'offer' && !shops.open) play(kp, 'idle', 0.5); }, 2400); };
export function updateShops(dt, t, player, camera) {
  shops.prompt = ''; camRef = camera;
  if (item) { turn += dt * 0.7; item.rotation.y = turn; }
  const p = player.pos;

  near = null; let nd = 1e9;
  for (const s of shops.list) {
    const d = Math.hypot(s.spot.x - p.x, s.spot.z - p.z), rd = Math.min(...s.reach.map(q => Math.hypot(q.x - p.x, q.z - p.z)));
    s.root.visible = d < 110 * VIEW.small * LOAD.far;
    const e = camera.position; s.far.update(Math.hypot(s.x - e.x, s.z - e.z));
    if (s.keeper?.away || s.keeper?.home && !s.keeper.lent) s.keeper.body.visible = false; if (s.keeper?.lent || s.keeper?.home || s.shut) continue;   // (keepers.js has him)
    if (s.keeper) { s.keeper.body.visible = d < 60 * VIEW.small; const sh = d < 18; if (sh !== s.keeper.sh) { s.keeper.sh = sh; for (const m of s.keeper.skins) m.castShadow = sh; } }
    if (d > 55 || !s.keeper) continue;
    const kp = s.keeper; kp.mixer.update(dt);
    // he turns his head to you; waves and calls out when you come close
    if (kp.head && d < 12) { const want = Math.atan2(p.x - kp.face.x, p.z - kp.face.z) - s.yaw; kp.look += (clamp(Math.atan2(Math.sin(want), Math.cos(want)), -1, 1) - kp.look) * Math.min(1, dt * 3); }
    else kp.look *= 1 - Math.min(1, dt * 2);
    if (kp.head && Math.abs(kp.look) > 0.01) { kp.head.updateWorldMatrix(true, false); kp.head.getWorldQuaternion(_q1); _q2.setFromAxisAngle(_Y, kp.look * 0.8).multiply(_q1); kp.head.parent.getWorldQuaternion(_q1).invert(); kp.head.quaternion.copy(_q1.multiply(_q2)); }
    if (order?.s === s) continue;
    if (kp.scar) { if ((s.room ? s.room.within : d < 4) && Math.abs(p.y - s.y) < 4) { if (t - s.greetT > 60) { s.greetT = t; shops.onToast?.('They have not forgotten what you did. Nothing here is for sale to you.', 4200); } shops.cower?.(s, player); } continue; }
    kp.idleT -= dt;
    if (kp.idleT <= 0 && kp.cur === 'idle') { play(kp, 'idle2', 0.6, true); kp.idleT = 9 + Math.random() * 9; setTimeout(() => { if (kp.cur === 'idle2') play(kp, 'idle', 0.6); }, 4400); }
    if ((s.room ? s.room.within : d < 7) && t - s.greetT > 90 && Math.abs(p.y - s.y) < 4) { s.greetT = t; play(kp, 'wave', 0.35, true); shops.onToast?.(`${s.kind === 'tapri' ? 'Tea seller' : 'Shopkeeper'}: \u201c${s.K.hello}\u201d`); setTimeout(() => { if (kp.cur === 'wave') play(kp, 'idle', 0.5); }, 2600); }
    if (rd < nd && (!s.room || s.room.within) && (rd < 0.9 || inView(s.front.x, s.front.z))) { nd = rd; near = s; }
  }
  if (near && (nd > (near.room ? 1.35 : 1.9) || Math.abs(p.y - near.y - near.B) > 1.4)) near = null;
  if (near && !shops.open && !order && !player.mount && !player.sit) shops.prompt = near.kind === 'tapri' ? 'Order at the tea stall' : near.kind === 'barber' ? 'Sit down in the barber\u2019s chair' : near.kind === 'tailor' ? 'Look through the clothes' : (near.kind === 'butcher' ? 'Buy or sell at ' : 'Buy at ') + near.name;
  if (order) runOrder(dt, t, player, camera); if (chair) runChair(dt, player);
}

/* ---- the menu ---- */
let el = null, cur = null;
function buildMenu() {
  if (el) return;
  el = document.createElement('div'); el.id = 'shop'; el.className = 'glass'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'false'); el.hidden = true;
  document.getElementById('hud')?.appendChild(el) || document.body.appendChild(el);
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tab) { selling = b.dataset.tab === 'sell'; unshow(); render(); } else if (b.dataset.all) sellAll(); else if (b.dataset.i != null) selling ? sell(+b.dataset.i) : choose(+b.dataset.i); else if (b.dataset.buy) buy(sel); else if (b.classList.contains('x')) { closeMenu(); if (chair) standUp(); }
  });
  el.addEventListener('pointerdown', e => e.stopPropagation());
}
// the tailor's rail: five suits of clothes, others after a day or two; and never the one you have on
const PRICE = { 'Winter coat': 160, 'Long winter coat': 160, 'Shepherd\u2019s coat': 140, 'Walking tweeds': 150, 'Sunday tweed': 150, 'Town coat': 130, 'Walking coat and skirt': 150 };
function goods(s) {
  if (s.kind !== 'tailor') return s.K.items; const L = base || shops.look?.() || { g: 'm' }, l = OUTFITS[L.g].filter(o => o[0] !== L.outfit), k = days.n >> 1;
  return l.map((o, i) => l[(i + k) % l.length]).slice(0, 5).map(o => [o[1], PRICE[o[1]] || 80 + o[1].length * 2, 'wear', o[0]]).concat(L.hat === 'none' ? [['Flat cap, to go with it', 40, 'hat', 'topi']] : [['Felt hat, to go with it', 55, 'hat', L.hat === 'bucket' ? 'topi' : 'bucket']]);
}
let selling = false, sel = -1;
const DEED = { armour: 'Buy it', gun: 'Buy it', ammo: 'Buy them', eat: 'Have it', drink: 'Have it', bag: 'Buy it', cut: 'Cut it so', hair: 'Dye it so', trim: 'A cut and a shave', wear: 'Take it', hat: 'Take it', scarf: 'Take it' };
const dot = c => `<b class="dot" style="background:${c}"></b>`, face = (s, n, i) => { const it = goods(s)[i]; if (!selling && it?.[2] === 'hair') return dot(it[3]); if (!selling && it?.[2] === 'scarf') return dot(it[3]); if (!selling && it?.[2] === 'gun') return `<svg class="arm" viewBox="0 0 100 80" aria-hidden="true"><path d="${ART[it[3]]}"/></svg>`; if (!selling && it?.[2] === 'armour') return `<svg class="arm" viewBox="0 0 100 80" aria-hidden="true"><path fill-rule="evenodd" d="${VEST_ART}"/></svg>`; if (!selling && /cut|trim|wear|hat/.test(it?.[2])) return ''; const k = selling ? 'bag' : it[2], src = picture(n, k); return src ? `<img src="${src}" alt="">` : ''; };

/* ---- seen before it is bought: hair and clothes on you, anything else turning on the counter. Not taken: all is as it was ---- */
let base = null, item = null, turn = 0, was = null; const wearing = s => /barber|tailor|woollens/.test(s.kind);
function lookAt(s, player) {
  if (was) return; const f = s.front, p = player.pos; was = { yaw: cam.yaw, pitch: cam.pitch, fpv: cam.fpv, py: player.yaw, lock: !!document.pointerLockElement }; if (was.lock) document.exitPointerLock();   // (the mouse free, for the list)
  if (s.kind === 'barber') { if (chair) { was.yaw = chair.yaw; was.pitch = chair.pitch; } cam.yaw = s.chair.yaw + 0.55; cam.pitch = 0.06; view(s.chair.x, s.chair.y + 0.72, s.chair.z, 1.25); }
  else if (wearing(s)) { player.yaw = Math.atan2(p.x - f.x, p.z - f.z); cam.yaw = player.yaw + 0.35; cam.pitch = 0.08; view(p.x, p.y + 1.02, p.z, 2.7); }
  else { cam.yaw = Math.atan2(p.x - f.x, p.z - f.z) + 0.25; cam.pitch = 0.34; view(f.x, f.y + 0.1, f.z, 0.95, true); }
}
function view(x, y, z, dist, hide = false) { cam.show = { x, y, z, dist, dist0: dist, side: dist * (innerWidth > 900 ? 0.2 : 0), hide }; }
function choose(i, again = true) {
  const s = cur, it = goods(s)[i]; if (!it) return; if (i === sel && again) { buy(i); return; } sel = i; const [name, , kind, what] = it, L = shops.look?.();
  if (/cut|hair|wear|hat|scarf|trim/.test(kind)) { if (L && !L.lead && shops.tryOn) { base ||= { ...L }; shops.tryOn(kind === 'cut' ? { ...base, cut: what, hat: 'none' } : kind === 'hair' ? { ...base, hair: what, hat: 'none' } : kind === 'hat' ? { ...base, hat: what } : kind === 'scarf' ? { ...base, scarf: what } : kind === 'wear' ? { ...base, outfit: what, top: null, legs: null, shoes: null } : { ...base }); } putDown(); if (wearing(s) && kind !== 'bag' && cam.show) cam.show.hide = false; }
  else { if (wearing(s) && base) { shops.tryOn(base); base = null; } setOut(s, name, kind); }
  render(L?.lead && /cut|hair|wear|hat|scarf/.test(kind) ? 'That would not suit you. Choose a wanderer of your own in the menu first.' : ''); el.querySelector(`[data-i="${i}"]`)?.scrollIntoView({ block: 'nearest' }); clinkQuiet();
}
const clinkQuiet = () => bagSound(0.18);
const standMat = candleLit(new THREE.MeshStandardMaterial({ color: '#6d4a2c', roughness: 0.6 })), standGeo = new THREE.CylinderGeometry(0.15, 0.16, 0.022, 40);
function setOut(s, name, kind) {
  putDown(); const g = new THREE.Group(), o = kind === 'eat' || kind === 'drink' ? (known(name) && kind === 'eat' && /biscuit|savoury/i.test(name) ? ware(name) : dish(name, kind)) : kind === 'gun' ? new THREE.Group() : ware(name), b = new THREE.Box3().setFromObject(o), z = b.getSize(new THREE.Vector3()), k = clamp(0.25 / Math.max(z.x, z.y, z.z), 0.8, 2.2);
  if (kind === 'gun') gunOn(g, o, goods(s).find(q => q[0] === name)[3]); else o.scale.setScalar(k); o.position.y = 0.024; const t = new THREE.Mesh(standGeo, standMat); t.position.y = 0.011; t.receiveShadow = true; g.add(t, o); g.position.copy(s.front); g.position.y += 0.012; g.userData.own = o; s.root.parent.add(g); item = g;
  if (wearing(s) && cam.show) { /* (socks and gloves, at the outfitter's: held out before you) */ g.position.set(cam.show.x, cam.show.y + 0.12, cam.show.z); g.position.x += Math.sin(cam.yaw) * 0.75; g.position.z += Math.cos(cam.yaw) * 0.75; }
}
// (the gun itself, across the stand, as soon as it is loaded)
function gunOn(g, o, id) { gunModel(id).then(src => { if (item !== g) return; const m = src.clone(true), b = new THREE.Box3().setFromObject(m), c = b.getCenter(new THREE.Vector3()), z = b.getSize(new THREE.Vector3()), k = 0.62 / Math.max(z.x, z.y, z.z); m.position.sub(c); m.position.y += z.y / 2; o.add(m); o.scale.setScalar(k); }).catch(() => { }); }
function putDown() { if (!item) return; item.removeFromParent(); item = null; }
/** the list closed, or another matter: what was only tried on is taken off again */
function unshow(all = false) { putDown(); if (base) { const b = base; base = null; shops.tryOn?.(b); } sel = -1; if (!all || !was) return; cam.show = null; cam.yaw = was.yaw; cam.pitch = was.pitch; if (playerRef && !playerRef.sit) playerRef.yaw = was.py; if (was.lock) try { document.getElementById('c').requestPointerLock()?.catch?.(() => { }); } catch (e) { /* (a click will do it) */ } was = null; }

const sells = s => { const n = new Map(); for (const b of purse.bag) { const w = worth(b, s.kind); if (w > 0) { const k = thing(b); n.set(k, [(n.get(k)?.[0] || 0) + 1, w]); } } return [...n]; };
/** why it cannot be bought now, or '' */
function bar([, pr, kind, id]) { return kind === 'armour' && arms.vest >= 99 ? 'You are wearing one, as good as new' : kind === 'gun' && has(id) ? 'You have one already' : kind === 'ammo' && !has(id) ? 'You have no gun for them' : kind === 'ammo' && !roomFor(id) ? `You carry ${MOST[id]}, and that is all you can` : purse.money < pr ? 'Not enough money' : ''; }
const about = ([, , kind, id]) => kind === 'armour' ? arms.vest > 0 ? `yours has ${Math.ceil(arms.vest)}% left; a new one in its place` : 'you stand four times as much, until it is shot through' : kind === 'gun' ? has(id) ? 'yours already' : `comes loaded; you can carry ${MOST[id]} bullets` : kind === 'ammo' ? has(id) ? `you have ${count(id)} of ${MOST[id]}` : 'you have no gun for them' : KIND[kind];
const KIND = { eat: 'eat here', drink: 'drink here', bag: 'take away', trim: 'scissors, hot towel, razor', cut: 'scissors and clippers', hair: 'washed in, rinsed out', wear: 'try it on, and keep it', hat: 'put it on', scarf: 'round your neck' };
function render(msg = '') {
  const s = cur, K = s.K, S = sells(s), rows = selling ? S.map(([n, [c, w]], i) => [n, w, `\u00d7${c} in your bag`]) : goods(s).map(it => [it[0], it[1], about(it), bar(it)]);
  el.innerHTML = `<header><div><b>${K.name}</b><small>${K.sub || 'Tea \u00b7 snacks'}</small></div><button class="x" aria-label="Close">\u2715</button></header>
  <div class="tabs" role="group"><button data-tab="buy" aria-pressed="${!selling}">Buy</button><button data-tab="sell" aria-pressed="${selling}">Sell${S.length ? ` (${S.reduce((a, q) => a + q[1][0], 0)})` : ''}</button><small><kbd>R</kbd></small></div>
  <ol>${rows.map(([n, pr, sub, no], i) => `<li><button data-i="${i}" ${no ? 'aria-disabled="true"' : ''} ${selling ? '' : `aria-pressed="${i === sel}"`}><kbd>${i < 9 ? i + 1 : '\u00b7'}</kbd>${face(s, n, i)}<span>${n}<i>${sub}</i></span><em>${selling ? '+' : ''}${pr} <small>cr</small></em></button></li>`).join('') || '<li class="none">Nothing in your bag that they would buy</li>'}${selling && S.length ? `<li><button data-all="1"><kbd>0</kbd><span>Sell all of it</span><em>+${S.reduce((a, q) => a + q[1][0] * q[1][1], 0)} <small>cr</small></em></button></li>` : ''}</ol>
  ${!selling && rows[sel] ? `<button class="buy" data-buy="1" ${rows[sel][3] ? 'aria-disabled="true"' : ''}>${rows[sel][3] ? rows[sel][3] : `${DEED[goods(s)[sel][2]] || 'Buy it'} \u00b7 ${rows[sel][1]} cr`} <kbd>\u21b5</kbd></button>` : `<p class="tip">${selling ? '' : wearing(s) ? 'Choose one to see it on you.' : ''}</p>`}
  <footer><span>Purse <b>${money(purse.money)}</b></span><span>Bag: ${purse.bag.length} of ${FULL}</span></footer>${msg ? `<p class="msg" role="status">${msg}</p>` : ''}`;
}
function sell(i) {
  const s = cur, q = sells(s)[i]; if (!q) return; const [n, [, w]] = q; purse.bag.splice(purse.bag.findIndex(b => thing(b) === n), 1); purse.money += w; savePurse(); coinSound(0.8); if (s.keeper && s.keeper.cur !== 'offer') { play(s.keeper, 'offer', 0.3, true); setTimeout(() => { if (s.keeper.cur === 'offer' && shops.open) play(s.keeper, 'talk', 0.4); }, 2200); } render(`${n}: sold for ${money(w)}.`);
}
function sellAll() { let sum = 0, n = 0; purse.bag = purse.bag.filter(b => { const w = worth(b, cur.kind); if (w <= 0) return true; sum += w; n++; return false; }); if (!n) return; purse.money += sum; savePurse(); coinSound(1); render(`${n} ${n === 1 ? 'thing' : 'things'} sold for ${money(sum)}. A pleasure.`); }
function onKey(e) {
  if (!shops.open) return;
  if (/^Digit[1-9]$/.test(e.code)) { const i = +e.code.slice(5) - 1; selling ? sell(i) : choose(i); }
  else if (!selling && /^Arrow(Up|Down)$/.test(e.code)) { const n = goods(cur).length; choose(sel < 0 ? 0 : (sel + (e.code === 'ArrowDown' ? 1 : -1) + n) % n, false); }
  else if (!selling && /^(Enter|NumpadEnter)$/.test(e.code)) buy(sel);
  else if (e.code === 'Digit0' && selling) sellAll();
  else if (e.code === 'KeyR') { selling = !selling; unshow(); render(); }
  else if (e.code === 'Escape' || e.code === 'KeyE' || e.code === 'KeyQ') { closeMenu(); if (chair) standUp(); }
  else if (['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) { closeMenu(); if (chair) standUp(); return; }
  else return;
  e.preventDefault(); e.stopImmediatePropagation();
}
let playerRef = null;
export function shopInteract(player) {
  if (shops.open || order || chair || !near || player.mount || player.sit) return false;
  if (near.chair) { sitForIt(near, player); return true; }
  cur = shops.at = near; playerRef = player; shops.open = true; selling = false; sel = -1; lookAt(near, player); el.hidden = false; if (wearing(near)) render(); else choose(0);
  window.addEventListener('keydown', onKey, true);
  player.busy = { cancel: () => closeMenu() };
  if (cur.keeper) play(cur.keeper, 'talk', 0.3);
  return true;
}
function closeMenu() {
  if (!shops.open) return;
  shops.open = false; el.hidden = true; unshow(true); window.removeEventListener('keydown', onKey, true);
  if (!order && playerRef) playerRef.busy = null;
  if (cur?.keeper && !order) play(cur.keeper, 'idle', 0.5);
}
function buy(i) {
  const s = cur, it = s && goods(s)[i]; if (!it) return; sel = i;
  const [name, price, kind, what] = it;
  if (purse.money < price) { render(`Not enough money for the ${name.toLowerCase()}.`); return; } if (bar(it)) { render(bar(it) + '.'); return; }
  if (kind === 'bag' && purse.bag.length >= FULL) { render('Your bag is full. Sell something first.'); return; }
  if (/hair|cut|wear|hat|scarf|trim/.test(kind)) {
    const L = base || shops.look?.(); if (kind !== 'trim' && (!L || L.lead || !shops.wear)) { render('That would not suit you. Choose a wanderer of your own in the menu first.'); return; } if (kind === 'hair' && L.hair === what) { render('It is that colour already.'); return; } if (kind === 'cut' && (L.cut || null) === what) { render(what ? 'It is that short already.' : 'It has grown as long as it will.'); return; }
    purse.money -= price; savePurse(); coinSound(0.8); if (chair) { const at = [cam.show, cam.yaw, cam.pitch]; if (was) was.lock = false; closeMenu(); [cam.show, cam.yaw, cam.pitch] = at; chair.job = { t: 0, name, kind, what, n: 0 }; if (s.keeper) play(s.keeper, 'work', 0.4); return; }
    // (tried on already: they stay on)
    if (base) { base = null; shops.wear({ ...L, ...(kind === 'hat' ? { hat: what } : kind === 'scarf' ? { scarf: what } : { outfit: what, top: null, legs: null, shoes: null }) }); if (s.keeper) { play(s.keeper, 'offer', 0.3, true); setTimeout(() => { if (s.keeper.cur === 'offer' && shops.open) play(s.keeper, 'talk', 0.4); }, 2200); } sel = -1; render(`${name.split(',')[0]}: yours. It fits as if it were made for you.`); return; }
    closeMenu(); if (s.keeper) { play(s.keeper, 'work', 0.4); setTimeout(() => play(s.keeper, 'idle', 0.6), 3200); }
    blink(() => shops.wear({ ...L, ...(kind === 'hat' ? { hat: what } : kind === 'scarf' ? { scarf: what } : { outfit: what, top: null, legs: null, shoes: null }) }), 900); shops.onToast?.(`${name.split(',')[0]}. It fits as if it were made for you.`); return;
  }
  purse.money -= price; savePurse(); coinSound(0.8);
  if (kind === 'armour') { arms.vest = 100; bagSound(0.9); clinkSound(0.5); if (s.keeper) { play(s.keeper, 'offer', 0.3, true); setTimeout(() => { if (s.keeper.cur === 'offer' && shops.open) play(s.keeper, 'talk', 0.4); }, 2200); } render(`${name}: on you already, over the coat. The grey bar under the map is what it has left.`); return; }
  if (kind === 'gun' || kind === 'ammo') {
    const n = kind === 'gun' ? +gain(what) : stock(what, it[4]); bagSound(0.8); clinkSound(0.5); if (s.keeper) { play(s.keeper, 'offer', 0.3, true); setTimeout(() => { if (s.keeper.cur === 'offer' && shops.open) play(s.keeper, 'talk', 0.4); }, 2200); }
    render(kind === 'gun' ? `${name}: yours, and loaded. Tab held chooses it.` : `${n} more. You have ${count(what)} now.`); return;
  }
  if (kind === 'bag') {
    purse.bag.push(name); savePurse(); bagSound(0.8);
    if (s.keeper) { play(s.keeper, 'offer', 0.3, true); setTimeout(() => { if (s.keeper.cur === 'offer' && shops.open) play(s.keeper, 'talk', 0.4); }, 2200); }
    coinSound(0.4); render(`${name}: in your bag. Thank you!`); return;
  }
  // food and drink: he makes it, hands it over, and you have it right there, in first person
  closeMenu(); startOrder(s, name, kind);
}

/* ---- in the barber's chair: a cloth about you, he behind you with the scissors, the glass before you ---- */
let chair = null; const TUFTS = 16; const _yaw = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const cloth = (() => { let g = null; return () => { if (!g) { const L = [[0.31, -0.16], [0.31, -0.04], [0.305, 0.06], [0.295, 0.15], [0.28, 0.22], [0.262, 0.32], [0.25, 0.42], [0.225, 0.5], [0.16, 0.56], [0.09, 0.6], [0.072, 0.635]].map(p => new THREE.Vector2(...p)); g = new THREE.LatheGeometry(L, 40); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), low = clamp(1 - y / 0.6, 0, 1), a = Math.atan2(x, z), lap = sm(0.27, 0.14, y); const f = 1 + 0.045 * Math.sin(a * 9) * low; p.setXYZ(i, x * f, y - Math.max(0, z) * lap * 0.1, z * f * (z > 0 ? 0.72 + 1.15 * lap : 0.6)); } g.computeVertexNormals(); } return g; }; })();
const clothMat = candleLit(new THREE.MeshStandardMaterial({ color: '#cfc6b0', roughness: 0.95, side: THREE.DoubleSide, envMapIntensity: 0.45 })), hairMat = new THREE.MeshStandardMaterial({ color: '#3a281b', roughness: 0.9 }), tuftGeo = new THREE.BoxGeometry(0.045, 0.006, 0.01);
function sitForIt(s, player) {
  playerRef = player; player.busy = { hold: true, cancel() { } }; blink(() => {
    player.busy = null; const L = shops.look?.(), hat = L && !L.lead && L.hat !== 'none' ? L.hat : null; if (hat) shops.wear?.({ ...L, hat: 'none' });   // (hats off; you get it back when you stand up)
    const cape = new THREE.Mesh(cloth(), clothMat); cape.castShadow = cape.receiveShadow = true; cape.position.set(s.chair.x, s.chair.y + 0.0, s.chair.z); cape.rotation.y = s.chair.yaw; const tufts = Array.from({ length: TUFTS }, () => { const m = new THREE.Mesh(tuftGeo, hairMat); m.visible = false; return m; }); s.root.parent.add(cape, ...tufts);
    chair = { s, hat, cape, tufts, job: null, fpv: cam.fpv, yaw: cam.yaw, pitch: cam.pitch, pop: 0 }; cam.fpv = false; sitDown(s.chair); cam.yaw = s.chair.yaw + 0.75; cam.pitch = 0.1; openAt(s, player);
  }, 350);
}
function openAt(s, player, msg) { cur = shops.at = s; playerRef = player; shops.open = true; selling = false; sel = -1; lookAt(s, player); render(msg); el.hidden = false; window.addEventListener('keydown', onKey, true); if (s.keeper) play(s.keeper, 'talk', 0.3); }
function runChair(dt, player) {
  const c = chair, s = c.s, kp = s.keeper, J = c.job;
  if (player.sit !== s.chair) {   // you got up (or something got you up)
    chair = null; if (shops.open) closeMenu(); cam.show = null; c.cape.removeFromParent(); for (const m of c.tufts) m.removeFromParent(); cam.fpv = c.fpv; if (kp) { kp.body.rotation.y = 0; if (!kp.lent) play(kp, 'idle', 0.5); }
    if (!player.sit && !player.knockedOut && Math.hypot(player.pos.x - s.x, player.pos.z - s.z) < 6) { player.pos.x = s.chair.aside.x; player.pos.z = s.chair.aside.z; cam.yaw = c.yaw; cam.pitch = c.pitch; } const L = shops.look?.(); if (c.hat && L && L.hat === 'none') shops.wear?.({ ...L, hat: c.hat }); return;
  }
  if (kp && !kp.lent) kp.body.rotation.y += _yaw(kp.body.rotation.y, -Math.PI / 2) * Math.min(1, dt * 4);
  for (const m of c.tufts) if (m.visible && m.userData.v) { m.userData.v = Math.min(1.1, m.userData.v + dt * 2.4); m.position.y -= m.userData.v * dt; m.position.x += m.userData.dx * dt; m.position.z += m.userData.dz * dt; m.rotation.x += dt * 5; if (m.position.y < s.y + s.B + 0.03) { m.position.y = s.y + s.B + 0.03; m.rotation.x = 0; m.userData.v = 0; } }
  if (!J) return; J.t += dt; const end = J.kind === 'hair' ? 3.6 : 5.2;
  if (kp?.away || kp?.lent) { c.job = null; standUp(); return; }   // (he has other things on his mind)
  if (J.kind !== 'hair' && J.t > 0.7 + J.n * 0.42 && J.t < end - 0.7) { J.n++; snipSound(0.7, { x: s.chair.x, y: s.chair.y + 1, z: s.chair.z }); const m = c.tufts[J.n % TUFTS], a = Math.random() * 6.3; m.visible = true; m.position.set(s.chair.x + Math.sin(a) * 0.13, s.chair.y + 0.86, s.chair.z + Math.cos(a) * 0.13); m.rotation.set(0, a, 0); m.userData.v = 0.05; m.userData.dx = Math.sin(a) * 0.32; m.userData.dz = Math.cos(a) * 0.32; } else if (J.kind === 'hair' && J.t > 0.6 + J.n * 1.3 && J.t < end - 0.8) { J.n++; pourSound(0.6, { x: s.chair.x, y: s.chair.y + 0.8, z: s.chair.z }, 1.1); }
  if (J.t < end || J.done) return; J.done = true; const L = shops.look?.();
  blink(() => { if (chair !== c) return; c.job = null; if (J.kind !== 'trim' && L) shops.wear({ ...L, ...(J.kind === 'cut' ? { cut: J.what } : { hair: J.what }) }); openAt(s, player, J.kind === 'trim' ? 'A trim, a hot towel, a splash of bay rum. A new person.' : J.kind === 'cut' && !J.what ? 'Give it a week, he says. It is faster than that.' : 'The barber turns the glass for you. It suits you.'); }, 500);
}

/* ---- having it on the spot ---- */
const glassMat = new THREE.MeshStandardMaterial({ color: '#dfe8e8', roughness: 0.05, transparent: true, opacity: 0.25, depthWrite: false });
const steelMat = new THREE.MeshStandardMaterial({ color: '#c8c8cc', roughness: 0.3, metalness: 0.85 });
const leafMat = new THREE.MeshStandardMaterial({ color: '#6a7a3a', roughness: 0.8 });
const foodMat = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 });
// a thing to hold: what it looks like, by name
export function dish(name, kind) {
  const g = new THREE.Group(), add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); g.add(m); return m; };
  const n = name.toLowerCase(); let bites = [];
  if (kind === 'drink') {
    const steel = n === 'tea';   // the hill kitchen's tea comes in a steel glass
    add(new THREE.CylinderGeometry(0.034, 0.027, 0.09, 14, 1, true), steel ? steelMat : glassMat, 0, 0.045);
    const tea = add(new THREE.CylinderGeometry(0.031, 0.026, 1, 14), foodMat('#7a4a22'), 0, 0.04); tea.scale.y = 0.07;
    g.userData.level = l => { tea.scale.y = Math.max(0.002, 0.07 * l); tea.position.y = 0.006 + tea.scale.y / 2; tea.visible = l > 0.03; };
    return g;
  }
  const plate = (r = 0.11, steel = true) => add(new THREE.CylinderGeometry(r, r * 0.85, 0.012, 20), steel ? steelMat : leafMat, 0, 0.006);
  const blob = (r, c, x, z, sy = 0.5) => { const m = add(new THREE.SphereGeometry(r, 12, 8), foodMat(c), x, 0.012 + r * sy * 0.6, z); m.scale.y = sy; bites.push(m); return m; };
  if (/honey fritters/.test(n)) { plate(); for (let i = 0; i < 5; i++) bites.push(add(new THREE.TorusGeometry(0.03, 0.008, 5, 14), foodMat('#f29a1e'), -0.05 + (i % 3) * 0.05, 0.02, -0.03 + Math.floor(i / 3) * 0.06, Math.PI / 2)); }
  else if (/pasty/.test(n)) { plate(0.08, false); const m = add(new THREE.ConeGeometry(0.045, 0.07, 3), foodMat('#c88a3a'), 0, 0.04); bites.push(m); blob(0.015, '#3a8a2a', 0.05, 0.03); }
  else if (/jamun/.test(n)) { add(new THREE.CylinderGeometry(0.06, 0.045, 0.04, 16), steelMat, 0, 0.02); blob(0.025, '#5a2412', -0.02, 0, 1); blob(0.025, '#5a2412', 0.022, 0.005, 1); }
  else if (/ rice$/.test(n)) { plate(0.14); blob(0.06, '#f4f2ea', -0.035, 0, 0.5); blob(0.045, /beans/.test(n) ? '#7a2a1a' : '#e8b81e', 0.05, -0.02, 0.4); blob(0.02, '#a8401a', 0.05, 0.06, 0.5); }
  else if (/potatoes/.test(n)) { plate(); for (let i = 0; i < 7; i++) { const m = add(new THREE.BoxGeometry(0.03, 0.025, 0.03), foodMat('#d8a020'), -0.05 + (i % 4) * 0.03, 0.025, -0.02 + Math.floor(i / 4) * 0.04, 0, i); bites.push(m); } }
  else if (/noodles, a/.test(n)) { plate(); blob(0.07, '#e8c040', 0, 0, 0.35); blob(0.012, '#3a8a2a', 0.03, 0.02); }
  else if (/omelette/.test(n)) { plate(); for (const y of [0.02, 0.05]) bites.push(add(new THREE.BoxGeometry(0.1, 0.02, 0.1), foodMat('#e8d0a0'), 0, y)); bites.push(add(new THREE.BoxGeometry(0.1, 0.012, 0.1), foodMat('#f2c83a'), 0, 0.035)); }
  else if (/millet/.test(n)) { plate(); bites.push(add(new THREE.CylinderGeometry(0.07, 0.07, 0.008, 18), foodMat('#5a3a2a'), 0, 0.018)); blob(0.015, '#f2e28a', 0, 0, 0.5); }
  else if (/bun/.test(n)) { blob(0.045, '#b8722a', 0, 0, 0.65); }
  else if (/cream roll/.test(n)) { bites.push(add(new THREE.ConeGeometry(0.025, 0.11, 10), foodMat('#d8a050'), 0, 0.03, 0, 0, Math.PI / 2)); }
  else if (/cake/.test(n)) { bites.push(add(new THREE.BoxGeometry(0.07, 0.045, 0.04), foodMat('#4a2a1a'), 0, 0.02)); }
  else if (/fan/.test(n)) { const m = add(new THREE.CylinderGeometry(0.05, 0.05, 0.012, 16), foodMat('#e0b060'), 0, 0.01); m.scale.z = 0.6; bites.push(m); }
  else if (/fudge/.test(n)) { plate(0.07, false); for (let i = 0; i < 3; i++) bites.push(add(new THREE.BoxGeometry(0.03, 0.025, 0.03), foodMat('#6a3a1a'), -0.03 + i * 0.03, 0.02)); }
  else if (/milk sweet/.test(n)) { bites.push(add(new THREE.ConeGeometry(0.025, 0.09, 6), leafMat, 0, 0.045)); }
  else if (/biscuit|rusk|savoury|toffee|lozenge|chocolate/.test(n)) {
    const c = /chocolate/.test(n) ? '#5a2a8a' : /toffee/.test(n) ? '#d83a8a' : /savoury/.test(n) ? '#e8301e' : /lozenge/.test(n) ? '#2a7ad8' : '#e86a10';
    bites.push(add(new THREE.BoxGeometry(0.1, 0.14, 0.025), foodMat(c), 0, 0.07));
  } else blob(0.04, '#c8904a', 0, 0);
  g.userData.bites = bites; g.userData.crisp = /biscuit|rusk|savoury|pasty|fan|honey fritters|roll|toast|omelette/.test(n) ? 1 : 0;
  return g;
}
let saved = null, oldNear = 0.3;
function nearFix(on) { if (!camRef) return; if (on) { oldNear = camRef.near; camRef.near = 0.04; } else camRef.near = oldNear; camRef.updateProjectionMatrix(); }
function startOrder(s, name, kind) {
  const player = playerRef, item = dish(name, kind); item.visible = false; item.traverse(m => { if (m.isMesh) m.frustumCulled = false; });
  s.root.parent.add(item);
  order = { s, name, kind, item, t: 0, step: 0 };
  saved = { fpv: cam.fpv }; nearFix(true);
  const f = s.keeper ? s.keeper.face : s.front;
  player.yaw = Math.atan2(f.x - player.pos.x, f.z - player.pos.z); cam.yaw = player.yaw + Math.PI; cam.pitch = 0.12; cam.fpv = true;
  player.busy = { cancel: () => endOrder(true) };
  if (s.keeper) play(s.keeper, 'work', 0.4);
  if (kind === 'drink') setTimeout(() => order?.s === s && pourSound(0.8, 0, 1.6), 900);
}
function endOrder(cancelled) {
  const o = order; if (!o) return;
  o.item.removeFromParent(); o.item.traverse(m => { if (m.isMesh) { m.geometry.dispose(); } });
  if (o.s.keeper) play(o.s.keeper, 'idle', 0.5);
  cam.fpv = saved?.fpv ?? false; nearFix(false);
  if (playerRef) playerRef.busy = null;
  if (!cancelled) shops.onToast?.(TASTE[o.name] || `${o.name}. Just what you needed.`);
  order = null;
}
const _cp = new THREE.Vector3();
function runOrder(dt, t, player, camera) {
  const o = order; o.t += dt; const T = o.t;
  camera.updateMatrixWorld();
  const view = (x, y, z) => _cp.set(x, y, z).applyQuaternion(camera.quaternion).add(camera.position);
  if (o.step === 0 && T > 2.4) { o.step = 1; if (o.s.keeper) play(o.s.keeper, 'offer', 0.35, true); clinkSound(0.5); o.item.visible = true; o.item.position.copy(o.s.front); o.from = o.s.front.clone(); }
  if (o.step === 1) {
    const k = sm(2.6, 3.6, T); o.item.position.lerpVectors(o.from, view(0.16, -0.2, -0.48), k); o.item.quaternion.slerp(camera.quaternion, k);
    if (T > 3.7) { o.step = 2; o.eatT = 0; o.n = 0; if (o.s.keeper) play(o.s.keeper, 'idle', 0.6); }
  }
  if (o.step === 2) {
    o.eatT += dt; const D = o.eatT, at = [0.8, 3.0, 5.2];
    let lift = 0; for (const t0 of at) lift = Math.max(lift, sm(t0, t0 + 0.5, D) * (1 - sm(t0 + 1.0, t0 + 1.5, D)));
    o.item.position.copy(view(lerp(0.16, 0.02, lift), lerp(-0.2, o.kind === 'drink' ? -0.18 : -0.15, lift), lerp(-0.48, -0.24, lift)));
    o.item.quaternion.copy(camera.quaternion); o.item.rotateX((o.kind === 'drink' ? 0.6 : 0.5) * lift);
    if (o.n < 3 && D > at[o.n] + 0.55) {
      o.n++;
      if (o.kind === 'drink') { sipSound(0.9); o.item.userData.level?.(1 - o.n / 3.2); }
      else { biteSound(0.9, o.item.userData.crisp); const b = o.item.userData.bites || []; const per = Math.ceil(b.length / 3); for (let i = 0; i < per && b.length; i++) { const m = b.pop(); m.visible = false; } }
    }
    if (D > 6.9) { endOrder(false); return; }
  }
  if (input.forward() !== 0 || input.strafe() !== 0 || Math.min(...o.s.reach.map(q => Math.hypot(player.pos.x - q.x, player.pos.z - q.z))) > 4) endOrder(true);
}
