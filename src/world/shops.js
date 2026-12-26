// The shops of Nainital and Sankri, and the tea tapris: what is inside (shelves of packets, sacks of atta
// and rice, sweets in a glass case, sweaters on a rail), a shopkeeper behind the counter who greets you,
// and a small menu (E) to buy from, in rupees. Food is eaten on the spot in first person, tea is sipped,
// and everything else goes in the bag. The fronts themselves are built with the houses (town.js).
import * as THREE from 'three';
import { farCopy } from '../core/hlod.js';
import { weld } from '../core/weld.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { clamp, sm, lerp, rng } from '../core/math.js';
import { town } from './town.js';
import { sky } from './sky.js';
import { input } from '../ui/input.js';
import { cam } from '../player/player.js';
import { keeperModel } from './chaiwala.js';
import { part, slot } from '../core/save.js';
import { SHOP_KINDS, TASTE } from './shopData.js';
import { biteSound, sipSound, coinSound, bagSound, pourSound, clinkSound } from '../audio/ambience.js';
import { inView } from '../core/facing.js';
import { VIEW, LOAD } from '../core/viewdist.js';

export const shops = { prompt: '', list: [], open: false, onToast: null };

/* ---- the purse and the bag (kept between visits) ---- */
const purse = (() => { try { const p = JSON.parse(localStorage.getItem('wl-purse')); if (p && typeof p.money === 'number') return { money: Math.max(p.money, 300), bag: p.bag || [] }; } catch (e) { } return { money: 1500, bag: [] }; })();
const savePurse = () => { if (slot.name !== 'free') return; try {   /* (the story's purse is its own, in its own save) */ localStorage.setItem('wl-purse', JSON.stringify(purse)); } catch (e) { } };
export const getPurse = () => purse;
/** a fresh purse, for a mode of its own (the story); the valley's stays where it is kept */
export function newPurse() { purse.money = 1500; purse.bag = []; }
part('purse', { get: () => ({ money: purse.money, bag: purse.bag }), set: v => { purse.money = v.money; purse.bag = v.bag || []; savePurse(); } });

/* ---- goods: one atlas of made-up packaging, 8 x 8 cells ---- */
const CELLS = 8, PX = 128;
const PACK = [['NAMKEEN', '#e8301e', '#ffd21e'], ['BISCUIT', '#e86a10', '#ffffff'], ['NOODLES', '#ffcf1e', '#c8180e'], ['CHIPS', '#2a7ad8', '#ffffff'], ['MASALA', '#8a1a12', '#ffd84a'],
  ['TEA', '#1e6a3a', '#f2e6a0'], ['SOAP', '#f2f2ee', '#2a6ad8'], ['TOFFEE', '#d83a8a', '#ffffff'], ['PEANUTS', '#3aa04a', '#fff3c0'], ['ATTA', '#f2e2b0', '#a8281e'], ['DAAL', '#f2c21e', '#3a2a0a'],
  ['OIL', '#f2d21e', '#1a5a2a'], ['RICE', '#ffffff', '#1e4a8a'], ['SALT', '#2a5ac8', '#ffffff'], ['MATHRI', '#8a3ac8', '#ffffff'], ['RUSK', '#c8842a', '#ffffff']];
const C = { pack: 0, med: 16, sweet: 24, book: 28, news: 32, cal: 33, knit: 36, shawl: 40, pco: 44, rusk: 15 };
const atlas = (() => {
  const c = document.createElement('canvas'); c.width = c.height = CELLS * PX; const x = c.getContext('2d');
  const cell = (i, f) => { x.save(); x.translate((i % CELLS) * PX, Math.floor(i / CELLS) * PX); x.beginPath(); x.rect(0, 0, PX, PX); x.clip(); f(); x.restore(); };
  const txt = (t, y, size, col, w = 800) => { x.fillStyle = col; x.font = `${w} ${size}px Manrope, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, PX / 2, y, PX - 10); };
  PACK.forEach(([n, bg, fg], i) => cell(i, () => {
    x.fillStyle = bg; x.fillRect(0, 0, PX, PX);
    const g = x.createLinearGradient(0, 0, PX, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.42, 'rgba(255,255,255,.35)'); g.addColorStop(0.55, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, PX, PX);
    x.fillStyle = 'rgba(0,0,0,.18)'; for (let k = 0; k < 5; k++) x.fillRect(0, k * 3, PX, 1);
    txt(n, 52, 24, fg, 900); x.beginPath(); x.arc(PX / 2, 92, 16, 0, 7); x.fillStyle = 'rgba(255,255,255,.75)'; x.fill(); txt('\u20b910', 92, 12, '#1a1a1a');
  }));
  const medC = ['#2a7ad8', '#d83a2a', '#3aa04a', '#e8a01e', '#8a3ac8', '#1aa0a0', '#e86aa0', '#5a5a5a'];
  for (let i = 0; i < 8; i++) cell(C.med + i, () => { x.fillStyle = '#f4f4f0'; x.fillRect(0, 0, PX, PX); x.fillStyle = medC[i]; x.fillRect(0, 70, PX, 22); x.fillRect(0, 0, 18, PX); txt(['FEBRIL', 'COLDEX', 'ORAL-S', 'BALMEX', 'VITA C', 'DIGEX', 'LOZEN', 'CALMIN'][i], 40, 20, '#2a2a2a'); txt('10 tablets', 104, 11, '#5a5a5a', 600); });
  const swC = [['#c8281e', '#f2c21e'], ['#f2c21e', '#c8281e'], ['#1e6a3a', '#f2e6a0'], ['#e86aa0', '#ffffff']];
  swC.forEach(([bg, fg], i) => cell(C.sweet + i, () => { x.fillStyle = bg; x.fillRect(0, 0, PX, PX); x.strokeStyle = fg; x.lineWidth = 4; x.strokeRect(8, 8, PX - 16, PX - 16); txt('SWEETS', 50, 22, fg, 900); txt('pure ghee', 82, 13, fg, 600); }));
  ['#1e4a8a', '#c8281e', '#2a7a3a', '#e8b020'].forEach((bg, i) => cell(C.book + i, () => { x.fillStyle = bg; x.fillRect(0, 0, PX, PX); x.fillStyle = '#f4f0e4'; x.fillRect(16, 40, PX - 32, 34); txt('NOTEBOOK', 57, 14, '#1a1a1a'); }));
  cell(C.news, () => { x.fillStyle = '#ecebe4'; x.fillRect(0, 0, PX, PX); txt('PAHADI SAMACHAR', 14, 12, '#1a1a1a', 900); x.fillStyle = '#5a5a5a'; for (let k = 0; k < 14; k++) x.fillRect(8 + (k % 2) * 60, 30 + Math.floor(k / 2) * 13, 52, 5); x.fillStyle = '#8a8a8a'; x.fillRect(8, 30, 52, 40); });
  cell(C.cal, () => { x.fillStyle = '#f4f0e4'; x.fillRect(0, 0, PX, PX); const g = x.createLinearGradient(0, 8, 0, 70); g.addColorStop(0, '#5a8ad8'); g.addColorStop(1, '#cfe0f0'); x.fillStyle = g; x.fillRect(8, 8, PX - 16, 64); x.fillStyle = '#f8f8f8'; x.beginPath(); x.moveTo(8, 72); x.lineTo(40, 30); x.lineTo(62, 52); x.lineTo(86, 22); x.lineTo(120, 72); x.fill(); x.fillStyle = '#a8281e'; for (let k = 0; k < 28; k++) x.fillRect(12 + (k % 7) * 15, 80 + Math.floor(k / 7) * 11, 9, 6); });
  const knC = ['#a8281e', '#2a4a78', '#3a5a3a', '#8a6a4a'];
  knC.forEach((bg, i) => cell(C.knit + i, () => { x.fillStyle = bg; x.fillRect(0, 0, PX, PX); x.strokeStyle = 'rgba(255,255,255,.25)'; x.lineWidth = 3; for (let k = 0; k < 16; k++) { x.beginPath(); x.moveTo(k * 8, 0); x.lineTo(k * 8 + 4, PX); x.stroke(); } x.fillStyle = 'rgba(255,255,255,.7)'; for (let k = 0; k < 8; k++) x.fillRect(k * 16 + 4, 46, 8, 8); }));
  const shC = [['#7a1a2a', '#e8b040'], ['#1e3a5a', '#e8d8a0'], ['#3a2a1a', '#c89a5a'], ['#5a2a6a', '#e8c070']];
  shC.forEach(([bg, fg], i) => cell(C.shawl + i, () => { x.fillStyle = bg; x.fillRect(0, 0, PX, PX); x.fillStyle = fg; for (let k = 0; k < 4; k++) x.fillRect(0, 10 + k * 30, PX, 4); for (let k = 0; k < 6; k++) { x.beginPath(); x.ellipse(12 + k * 22, 64, 6, 10, 0.5, 0, 7); x.fill(); } }));
  cell(C.pco, () => { x.fillStyle = '#f2c21e'; x.fillRect(0, 0, PX, PX); txt('PUBLIC', 44, 22, '#1a1a1a', 900); txt('TELEPHONE', 84, 18, '#a8281e', 900); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
})();

/* ---- materials, shared by every shop ---- */
const M = {
  goods: new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.55, vertexColors: true, side: THREE.DoubleSide }),
  plain: new THREE.MeshStandardMaterial({ roughness: 0.8, vertexColors: true }),
  metal: new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.8, vertexColors: true }),
  glass: new THREE.MeshStandardMaterial({ color: '#dfeae8', roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false }),
  light: new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#f4f8ff', emissiveIntensity: 0, roughness: 0.4 }),
  glow: new THREE.MeshStandardMaterial({ color: '#3a1a0a', emissive: '#ff6a1a', emissiveIntensity: 1.2, roughness: 0.9 }),
  cross: new THREE.MeshStandardMaterial({ color: '#1a8a3a', emissive: '#22d24a', emissiveIntensity: 0, roughness: 0.4 }),
};
const COL = new Map(), col = c => { if (!COL.has(c)) COL.set(c, new THREE.Color(c)); return COL.get(c); };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
// gathers one shop's pieces per material, merged into a mesh each at the end
class Kit {
  constructor() { this.parts = {}; }
  add(mat, geo, x, y, z, ry = 0, c = '#ffffff', cell = -1, rx = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo; geo !== g && geo.dispose();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (cell >= 0) { const uv = g.attributes.uv, u0 = (cell % CELLS) / CELLS, v0 = 1 - (Math.floor(cell / CELLS) + 1) / CELLS; for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + clamp(uv.getX(i), 0, 1) / CELLS * 0.98 + 0.001, v0 + clamp(uv.getY(i), 0, 1) / CELLS * 0.98 + 0.001); }
    _e.set(rx, ry, rz, 'YXZ'); g.applyMatrix4(_m.compose(_v.set(x, y, z), _q.setFromEuler(_e), _s.set(1, 1, 1)));
    const cc = col(c), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = cc.r; a[i * 3 + 1] = cc.g; a[i * 3 + 2] = cc.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    (this.parts[mat] ||= []).push(g);
  }
  box(mat, c, w, h, d, x, y, z, ry = 0, cell = -1, rx = 0, rz = 0) { this.add(mat, new THREE.BoxGeometry(w, h, d), x, y, z, ry, c, cell, rx, rz); }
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
// a row of packets along a shelf from x0 to x1 at height y (the shelf's top), depth z
function packets(k, R, x0, x1, y, z, cells, h = 0.2, w = 0.13, ry = 0) {
  for (let x = x0 + w / 2; x < x1 - w / 2; x += w + 0.015 + R() * 0.02) {
    const hh = h * (0.85 + R() * 0.3);
    k.box('goods', '#ffffff', w, hh, 0.06, x, y + hh / 2, z, ry + (R() - 0.5) * 0.1, cells[R() * cells.length | 0]);
    if (R() < 0.6) k.box('goods', '#e8e8e8', w, hh, 0.06, x, y + hh / 2, z - 0.08, ry, cells[R() * cells.length | 0]);
  }
}
function shelves(k, x0, x1, z, d, ys, wood = '#7a5a3a') {
  for (const y of ys) k.box('plain', wood, x1 - x0, 0.03, d, (x0 + x1) / 2, y, z);
  for (const x of [x0 + 0.02, x1 - 0.02]) k.box('plain', wood, 0.04, ys.at(-1) - ys[0] + 0.3, d, x, (ys[0] + ys.at(-1)) / 2, z);
}
function jars(k, R, x0, n, y, z, fills, step = 0.17) {
  for (let i = 0; i < n; i++) {
    const x = x0 + i * step;
    k.add('glass', new THREE.CylinderGeometry(0.07, 0.07, 0.24, 12), x, y + 0.12, z);
    k.cyl('plain', fills[i % fills.length], 0.062, 0.062, 0.15 + R() * 0.05, x, y + 0.09, z, 10);
    k.cyl('plain', '#c8281e', 0.075, 0.075, 0.035, x, y + 0.255, z, 12);
  }
}
function sack(k, x, y, z, fill) {
  k.cyl('plain', '#d8cfb0', 0.2, 0.23, 0.42, x, y + 0.21, z, 12);
  k.add('plain', new THREE.TorusGeometry(0.205, 0.035, 6, 14), x, y + 0.42, z, 0, '#c8bc98', -1, Math.PI / 2);
  k.cyl('plain', fill, 0.19, 0.19, 0.02, x, y + 0.405, z, 12);
}
// a strip of sachets hanging from (x, y) down: the hill shop's signature
function strip(k, R, x, y, z, n = 6) {
  k.box('plain', '#2a2a2a', 0.01, n * 0.17, 0.01, x, y - n * 0.085, z);
  for (let i = 0; i < n; i++) k.box('goods', '#ffffff', 0.14, 0.15, 0.012, x, y - 0.09 - i * 0.17, z + 0.01, (R() - 0.5) * 0.3, C.pack + [0, 3, 7, 8, 4][(i + (x * 10 | 0)) % 5]);
}
function scale(k, x, y, z) { k.box('plain', '#e8e6e0', 0.28, 0.08, 0.3, x, y + 0.04, z); k.box('plain', '#1a2a1a', 0.14, 0.04, 0.01, x, y + 0.05, z + 0.151); k.cyl('metal', '#c8c8c8', 0.13, 0.13, 0.015, x, y + 0.09, z, 16); }
function tube(k, x, y, z, w = 1.2) { k.box('plain', '#e8e8e8', w + 0.06, 0.05, 0.06, x, y, z); k.cyl('light', '#ffffff', 0.016, 0.016, w, x, y - 0.03, z + 0.01, 6, 0, Math.PI / 2); }

function fillShop(k, s, R) {
  const { B, sw } = s, kind = SHOP_KINDS[s.kind]?.look || s.kind, zf = s.D / 2, z0 = zf - s.SD, ys = [B + 0.35, B + 0.8, B + 1.25, B + 1.7, B + 2.1];
  const xL = -sw / 2 + 0.06, xR = sw / 2 - 0.06, zb = z0 + 0.2, cz = zf - 0.35, cx0 = -sw / 2 + 0.05, cx1 = sw / 2 - 0.8, cw = cx1 - cx0, ccx = (cx0 + cx1) / 2;
  if (s.old) return oldGoods(k, s, R);
  if (kind === 'tapri') return tapriGoods(k, R);
  // back wall panel, the shelves along it, and a tube light above
  k.box('plain', s.village ? '#d8d0c0' : '#ece8de', sw - 0.02, 2.4, 0.02, 0, B + 1.2, z0 + 0.012);
  const wood = s.village ? '#5a3a22' : kind === 'chemist' ? '#f0f0ec' : '#7a5a3a';
  tube(k, 0, B + 2.38, z0 + 0.06, Math.min(1.2, sw - 0.6));
  // the calendar and the shop's licence by the side
  k.box('goods', '#ffffff', 0.32, 0.45, 0.01, -sw / 2 + 0.015, B + 1.9, zf - 1.2, Math.PI / 2, C.cal);
  const counter = (glassTop) => {
    if (glassTop) {
      k.box('plain', wood === '#f0f0ec' ? '#e8e6e0' : '#6a4a2e', cw, 0.55, 0.55, ccx, B + 0.275, cz);
      k.add('glass', new THREE.BoxGeometry(cw, 0.42, 0.55), ccx, B + 0.76, cz);
      k.box('metal', '#c8c8c8', cw, 0.02, 0.56, ccx, B + 0.98, cz); for (const x of [cx0, cx1]) k.box('metal', '#c8c8c8', 0.02, 0.44, 0.56, x, B + 0.76, cz);
      k.box('metal', '#d8d8d8', cw - 0.05, 0.012, 0.5, ccx, B + 0.58, cz);   // the tray inside
    } else { k.box('plain', '#6a4a2e', cw, 0.95, 0.55, ccx, B + 0.475, cz); k.box('plain', '#8a6a48', cw + 0.04, 0.03, 0.58, ccx, B + 0.965, cz); }
  };
  if (kind === 'kirana' || kind === 'kirana2') {
    shelves(k, xL, xR, zb, 0.36, ys, wood);
    for (const y of ys.slice(0, 4)) packets(k, R, xL + 0.05, xR - 0.05, y + 0.015, zb + 0.06, [0, 1, 2, 3, 4, 5, 6, 9, 10, 11, 12, 13, 14, 15]);
    packets(k, R, xL + 0.05, xR - 0.05, ys[4] + 0.015, zb + 0.06, [9, 11, 12], 0.32, 0.2);   // big bags of atta and rice on top
    counter(false);
    jars(k, R, cx0 + 0.2, Math.min(6, Math.max(2, Math.floor((cw - 0.9) / 0.2))), B + 0.98, cz + 0.12, ['#e8301e', '#f2c21e', '#3aa04a', '#e86aa0', '#8a4a1a'], 0.2);
    scale(k, cx1 - 0.25, B + 0.98, cz - 0.08);
    for (let i = 0; i < 4; i++) sack(k, sw / 2 - 0.35, B, z0 + 0.65 + i * 0.47, ['#f4f2ea', '#efe4c4', '#e8b81e', '#8a2a1a'][i]);
    for (let x = -sw / 2 + 0.3; x < sw / 2 - 0.2; x += 0.36) if (Math.abs(x) > 0.75) strip(k, R, x, B + 2.42, zf - 0.22, 4 + (R() * 3 | 0));
    for (let i = 0; i < 3; i++) k.box('plain', '#c8281e', 0.42, 0.3, 0.32, -sw / 2 + 0.3, B + 0.15 + i * 0.31, z0 + 0.62);   // crates of soft drinks
  } else if (kind === 'mithai') {
    shelves(k, xL, xR, zb, 0.36, ys.slice(1), wood);
    for (const y of ys.slice(1, 4)) packets(k, R, xL + 0.05, xR - 0.05, y + 0.015, zb + 0.06, [C.sweet, C.sweet + 1, C.sweet + 2, C.sweet + 3], 0.08, 0.24);
    counter(true);
    // trays of sweets in the case: barfi, ladoo, gulab jamun, bal mithai, kaju katli
    const sw2 = [['#f4f0e0', 'box'], ['#f29a1e', 'ball'], ['#5a2a12', 'ball'], ['#6a3a1a', 'box'], ['#e8e0c8', 'box'], ['#3a8a3a', 'box']];
    for (let t = 0; t < Math.floor(cw / 0.32); t++) {
      const [c, sh] = sw2[t % sw2.length], tx = cx0 + 0.18 + t * 0.32;
      k.box('metal', '#d0d0d0', 0.3, 0.015, 0.42, tx, B + 0.6, cz);
      for (let i = 0; i < 12; i++) { const px = tx - 0.1 + (i % 4) * 0.066, pz = cz - 0.12 + Math.floor(i / 4) * 0.12; if (sh === 'ball') k.ball('plain', c, 0.03, px, B + 0.64, pz); else k.box('plain', c, 0.055, 0.03, 0.055, px, B + 0.625, pz); }
    }
    // the halwai's kadhai of jalebi at the front corner, on a stove
    const kx = sw / 2 - 0.4;
    k.box('plain', '#2a2a2a', 0.5, 0.75, 0.5, kx, B + 0.375, cz);
    k.box('glow', '#ffffff', 0.3, 0.06, 0.02, kx, B + 0.62, cz + 0.251);
    const kad = new THREE.SphereGeometry(0.28, 16, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2); k.add('metal', kad, kx, B + 0.98, cz, 0, '#5a5a5a');
    k.cyl('plain', '#6a4a10', 0.25, 0.25, 0.01, kx, B + 0.9, cz, 16);
    for (let i = 0; i < 7; i++) { const a = i * 0.9; k.add('plain', new THREE.TorusGeometry(0.045, 0.01, 4, 12), kx + Math.cos(a) * 0.13, B + 0.91, cz + Math.sin(a) * 0.13, 0, '#f2901e', -1, Math.PI / 2); }
    k.box('metal', '#c8c8c8', 0.4, 0.02, 0.3, ccx - cw / 2 + 0.3, B + 1.0, cz - 0.05);   // a plate of jalebi on the counter
    for (let i = 0; i < 6; i++) k.add('plain', new THREE.TorusGeometry(0.04, 0.01, 4, 12), ccx - cw / 2 + 0.2 + (i % 3) * 0.1, B + 1.02, cz - 0.1 + Math.floor(i / 3) * 0.1, 0, '#f2901e', -1, Math.PI / 2);
  } else if (kind === 'chemist') {
    shelves(k, xL, xR, zb, 0.3, ys, wood);
    for (const y of ys) packets(k, R, xL + 0.04, xR - 0.04, y + 0.015, zb + 0.04, [16, 17, 18, 19, 20, 21, 22, 23], 0.12, 0.1);
    counter(true);
    for (let i = 0; i < Math.floor(cw / 0.12) - 1; i++) k.box('goods', '#ffffff', 0.1, 0.06, 0.14, cx0 + 0.1 + i * 0.12, B + 0.62, cz, 0, 16 + i % 8);
    // the green cross by the door, lit at night
    const x = -s.W / 2 + 0.2, y = B + 2.0, z = zf + 0.06;
    k.box('cross', '#ffffff', 0.36, 0.12, 0.04, x, y, z); k.box('cross', '#ffffff', 0.12, 0.36, 0.04, x, y, z);
  } else if (kind === 'woollens') {
    // a rail of sweaters across the back, shawls folded on the side shelves, caps on the counter
    k.cyl('metal', '#a8a8a8', 0.015, 0.015, sw - 0.3, 0, B + 2.15, zb + 0.15, 6, 0, Math.PI / 2);
    for (let x = -sw / 2 + 0.35; x < sw / 2 - 0.3; x += 0.36) { k.box('goods', '#ffffff', 0.42, 0.62, 0.04, x, B + 1.8, zb + 0.15 + (R() - 0.5) * 0.04, (R() - 0.5) * 0.2, C.knit + (R() * 4 | 0)); k.box('plain', '#2a2a2a', 0.3, 0.02, 0.02, x, B + 2.12, zb + 0.15); }
    shelves(k, xL, xR, zb + 0.4, 0.4, ys.slice(0, 3), wood);
    for (const y of ys.slice(0, 3)) for (let x = xL + 0.25; x < xR - 0.2; x += 0.42) for (let n = 0; n < 3; n++) k.box('goods', '#ffffff', 0.38, 0.07, 0.3, x, y + 0.05 + n * 0.075, zb + 0.4, (R() - 0.5) * 0.1, C.shawl + (R() * 4 | 0));
    counter(false);
    for (let i = 0; i < Math.floor(cw / 0.25); i++) { const g = new THREE.SphereGeometry(0.1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2); k.add('goods', g, cx0 + 0.15 + i * 0.25, B + 0.98, cz, 0, '#ffffff', C.knit + i % 4); k.ball('plain', ['#f2f0ea', '#c8281e', '#2a4a78'][i % 3], 0.035, cx0 + 0.15 + i * 0.25, B + 1.09, cz); }
    for (const x of [-sw / 2 + 0.3, sw / 2 - 0.3]) k.box('goods', '#ffffff', 0.4, 1.0, 0.02, x, B + 1.9, zf - 0.2, 0, C.shawl + (R() * 4 | 0));   // shawls hung at the sides of the opening
  } else if (kind === 'bakery') {
    shelves(k, xL, xR, zb, 0.36, ys, wood);
    for (const y of ys.slice(0, 3)) packets(k, R, xL + 0.05, xR - 0.05, y + 0.015, zb + 0.06, [C.rusk, 1, 1, 15], 0.22, 0.16);
    for (const y of ys.slice(3)) for (let x = xL + 0.12; x < xR - 0.1; x += 0.26) k.box('plain', '#c8904a', 0.22, 0.12, 0.12, x, y + 0.075, zb + 0.06);   // loaves
    counter(true);
    for (let i = 0; i < Math.floor(cw / 0.12) - 1; i++) { const x = cx0 + 0.1 + i * 0.12; if (i % 3 === 0) k.ball('plain', '#b8722a', 0.05, x, B + 0.63, cz - 0.1, 0.6); else if (i % 3 === 1) k.add('plain', new THREE.ConeGeometry(0.03, 0.13, 8), x, B + 0.62, cz + 0.08, 0, '#d8a050', -1, 0, Math.PI / 2); else k.box('plain', '#4a2a1a', 0.08, 0.05, 0.08, x, B + 0.615, cz); }
    jars(k, R, cx0 + 0.15, 4, B + 0.98, cz + 0.12, ['#d8a050', '#b8722a', '#e8c890', '#8a5a2a'], 0.2);
  } else if (kind === 'books') {
    shelves(k, xL, xR, zb, 0.3, ys, wood);
    for (const y of ys) packets(k, R, xL + 0.04, xR - 0.04, y + 0.015, zb + 0.04, [C.book, C.book + 1, C.book + 2, C.book + 3], 0.28, 0.04);
    counter(false);
    for (let i = 0; i < 4; i++) for (let n = 0; n < 5; n++) k.box('goods', '#ffffff', 0.22, 0.012, 0.3, cx0 + 0.2 + i * 0.28, B + 0.99 + n * 0.013, cz, (n % 2) * 0.05, C.book + i);
    k.box('plain', '#1a1a1a', 0.2, 0.08, 0.16, cx1 - 0.2, B + 1.02, cz); k.box('plain', '#2a2a2a', 0.05, 0.05, 0.18, cx1 - 0.2, B + 1.09, cz);   // the public telephone
    k.box('goods', '#ffffff', 0.5, 0.3, 0.02, s.W / 2 - 0.45, B + 2.15, zf + 0.06, 0, C.pco);
    // the newspaper rack out in front
    const nx = -sw / 2 + 0.4;
    k.box('plain', '#5a3a22', 0.6, 0.04, 0.4, nx, B + 0.85, zf + 0.3, 0, -1, -0.5);
    for (let i = 0; i < 3; i++) k.box('goods', '#ffffff', 0.32, 0.01, 0.42, nx - 0.18 + i * 0.18, B + 0.88, zf + 0.3, 0, C.news, -0.5);
    for (const x of [nx - 0.25, nx + 0.25]) k.box('plain', '#5a3a22', 0.04, 0.85, 0.04, x, B + 0.42, zf + 0.42);
  } else if (kind === 'dhaba') {
    shelves(k, xL, xR, zb, 0.3, ys.slice(1, 4), wood);
    for (const y of ys.slice(1, 4)) for (let x = xL + 0.12; x < xR - 0.1; x += 0.2) k.cyl('metal', '#b8b8b8', 0.07, 0.07, 0.14, x, y + 0.085, zb + 0.04, 10);   // masala tins
    // the mud chulha with its fire, and the big degchis on it
    k.box('plain', '#8a5a3a', cw, 0.6, 0.6, ccx, B + 0.3, cz); k.box('plain', '#a07050', cw + 0.04, 0.05, 0.64, ccx, B + 0.62, cz);
    for (let i = 0; i < Math.min(3, Math.floor(cw / 0.55)); i++) { const x = cx0 + 0.3 + i * 0.55; k.box('glow', '#ffffff', 0.22, 0.14, 0.02, x, B + 0.3, cz + 0.301); k.cyl('metal', '#a8a8a8', 0.2, 0.22, 0.32, x, B + 0.81, cz, 14); k.cyl('metal', '#c0c0c0', 0.21, 0.21, 0.02, x, B + 0.98, cz, 14); }
    for (let n = 0; n < 8; n++) k.cyl('metal', '#d0d0d0', 0.15, 0.13, 0.012, cx1 - 0.2, B + 0.65 + n * 0.014, cz - 0.1, 16);   // the thalis
  }
}
// the shops of the old corner: shelves, hearth and sacks are built with the house (heritage.js); here, what is on the counter
function oldGoods(k, s, R) {
  const { B, sw } = s, cz = s.D / 2 - 0.35, x0 = -sw / 2 + 0.25, jar = (x, y, z, c) => { k.add('glass', new THREE.CylinderGeometry(0.075, 0.075, 0.2, 12), x, y + 0.1, z); k.cyl('plain', c, 0.064, 0.064, 0.13 + R() * 0.03, x, y + 0.08, z, 10); k.cyl('metal', '#8a7a58', 0.055, 0.06, 0.03, x, y + 0.215, z, 10); };
  if (s.tapri) {
    k.cyl('metal', '#5e5a52', 0.12, 0.14, 0.2, -0.6, 1.12, 0.15, 14); k.cyl('metal', '#5e5a52', 0.04, 0.03, 0.04, -0.6, 1.24, 0.15, 8); k.add('metal', new THREE.CylinderGeometry(0.012, 0.022, 0.18, 6), -0.46, 1.16, 0.15, 0, '#5e5a52', -1, 0, -0.9); k.add('metal', new THREE.TorusGeometry(0.1, 0.007, 4, 12, Math.PI), -0.6, 1.24, 0.15, 0, '#3a352c');
    for (let i = 0; i < 3; i++) jar(-0.1 + i * 0.19, 0.98, 0.3, ['#b9905a', '#c8a878', '#8a5a34'][i]); for (let i = 0; i < 6; i++) k.add('glass', new THREE.CylinderGeometry(0.032, 0.026, 0.085, 10), 0.65 + (i % 3) * 0.09, 1.025, 0.1 + (i / 3 | 0) * 0.09);
  } else if (s.kind === 'dhaba') for (let n = 0; n < 7; n++) k.cyl('metal', '#a08850', 0.15, 0.13, 0.012, sw / 2 - 1.05, B + 0.69 + n * 0.014, cz - 0.1, 16);
  else for (let i = 0; i < 5; i++) jar(x0 + i * 0.21, B + 0.97, cz + 0.1, ['#b0552e', '#c9a24a', '#7d8a4a', '#8a4a30', '#d8c8a0'][i]);
}
function tapriGoods(k, R) {
  {
    // the kettle on a little stove, jars of rusk and biscuits, glasses on a tray, sachets on strings
    k.box('plain', '#1c1c1e', 0.36, 0.09, 0.28, -0.6, 1.0 + 0.045, 0.15); k.box('glow', '#ffffff', 0.12, 0.02, 0.12, -0.6, 1.1, 0.15);
    k.cyl('metal', '#9a9a9a', 0.11, 0.13, 0.22, -0.6, 1.21, 0.15, 14); k.cyl('metal', '#9a9a9a', 0.03, 0.03, 0.03, -0.6, 1.335, 0.15, 8);
    k.add('metal', new THREE.CylinderGeometry(0.012, 0.022, 0.18, 6), -0.47, 1.25, 0.15, 0, '#9a9a9a', -1, 0, -0.9);
    k.add('metal', new THREE.TorusGeometry(0.09, 0.008, 4, 12, Math.PI), -0.6, 1.33, 0.15, 0, '#3a3a3a');
    jars(k, R, -0.15, 4, 1.0, 0.28, ['#c8904a', '#e8c890', '#b8722a', '#d8a050'], 0.16);
    k.box('metal', '#c8c8c8', 0.34, 0.015, 0.22, 0.75, 1.0, 0.15);
    for (let i = 0; i < 6; i++) k.add('glass', new THREE.CylinderGeometry(0.03, 0.026, 0.085, 10), 0.65 + (i % 3) * 0.09, 1.05, 0.1 + Math.floor(i / 3) * 0.09);
    for (const x of [-1.0, -0.75, 0.75, 1.0]) strip(k, R, x, 2.22, 0.82, 3 + (R() * 2 | 0));   // at the sides, above the eye: you look over the counter, not through packets
    packets(k, R, -1.0, 1.0, 1.32, -0.82, [0, 1, 2, 7, 15], 0.18, 0.12);
    packets(k, R, -1.0, 1.0, 1.72, -0.82, [1, 3, 4, 8], 0.18, 0.12);
    k.cyl('plain', '#c8281e', 0.13, 0.13, 0.5, 0.9, 0.25, -0.6, 12);   // the gas cylinder
  }
}

/* ---- setting them up ---- */
export function buildShops(scene) {
  const man = keeperModel(), R = rng(4242);
  for (const s of town.shops) {
    const root = new THREE.Group(); root.position.set(s.x, s.y, s.z); root.rotation.y = s.yaw; scene.add(root);
    const k = new Kit(); fillShop(k, s, R); const goods = k.build(); root.add(goods);
    // (the shelves are inside, in the building's own shadow: only the open tapri's things throw one)
    if (!s.tapri) goods.traverse(m => { m.castShadow = false; });
    const far = farCopy(goods, { at: 28 * VIEW.k, shadowAt: 25 }); if (!s.tapri && far.far) far.far.castShadow = false;
    const zf = s.D / 2;
    // the shopkeeper behind the counter, facing out
    let keeper = null;
    if (man) {
      const body = SkeletonUtils.clone(man.scene); body.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; } });
      const kx = s.tapri ? 0.25 : clamp(s.sw * 0.12, -0.5, 0.5), kz = s.tapri ? -0.45 : zf - 1.05;
      body.position.set(kx, s.B, kz); body.scale.setScalar(0.96 + R() * 0.08); root.add(body);
      const mixer = new THREE.AnimationMixer(body), acts = {};
      for (const c of man.animations) acts[c.name] = mixer.clipAction(c);
      acts.idle?.play();
      let head = null; body.traverse(b => { if (b.isBone && /Head$/.test(b.name)) head = b; });
      root.updateMatrixWorld(true);
      const face = new THREE.Vector3(kx, s.B + 1.6, kz).applyMatrix4(root.matrixWorld);
      keeper = { skins: [], body, mixer, acts, cur: 'idle', head, face, look: 0, idleT: 5 + R() * 8 };
    }
    root.updateMatrixWorld(true);
    const front = new THREE.Vector3(s.tapri ? 0 : clamp(s.sw * 0.12, -0.5, 0.5), s.B + 1.05, s.tapri ? 0.45 : zf - 0.1).applyMatrix4(root.matrixWorld);
    keeper?.body.traverse(m => { if (m.isMesh) keeper.skins.push(m); });
    shops.list.push({ ...s, far, K: SHOP_KINDS[s.kind], root, keeper, front, greetT: -1e9, servedT: -1e9, byeSaid: true });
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
export function updateShops(dt, t, player, camera) {
  shops.prompt = ''; camRef = camera;
  const p = player.pos, glow = sm(0.05, 0.6, sky.night + (1 - sky.day) * 0.4);
  M.light.emissiveIntensity = 0.6 + glow * 3.5; M.cross.emissiveIntensity = 0.4 + glow * 3;
  near = null; let nd = 1e9;
  for (const s of shops.list) {
    const d = Math.hypot(s.spot.x - p.x, s.spot.z - p.z);
    s.root.visible = d < 110 * VIEW.k * LOAD.far;
    const e = camera.position; s.far.update(Math.hypot(s.x - e.x, s.z - e.z));
    if (s.keeper) { s.keeper.body.visible = d < 60 * VIEW.k; const sh = d < 18; if (sh !== s.keeper.sh) { s.keeper.sh = sh; for (const m of s.keeper.skins) m.castShadow = sh; } }
    if (d > 55 || !s.keeper) continue;
    const kp = s.keeper; kp.mixer.update(dt);
    // he turns his head to you; waves and calls out when you come close
    if (kp.head && d < 12) { const want = Math.atan2(p.x - kp.face.x, p.z - kp.face.z) - s.yaw; kp.look += (clamp(Math.atan2(Math.sin(want), Math.cos(want)), -1, 1) - kp.look) * Math.min(1, dt * 3); }
    else kp.look *= 1 - Math.min(1, dt * 2);
    if (kp.head && Math.abs(kp.look) > 0.01) { kp.head.updateWorldMatrix(true, false); kp.head.getWorldQuaternion(_q1); _q2.setFromAxisAngle(_Y, kp.look * 0.8).multiply(_q1); kp.head.parent.getWorldQuaternion(_q1).invert(); kp.head.quaternion.copy(_q1.multiply(_q2)); }
    if (order?.s === s) continue;
    kp.idleT -= dt;
    if (kp.idleT <= 0 && kp.cur === 'idle') { play(kp, 'idle2', 0.6, true); kp.idleT = 9 + Math.random() * 9; setTimeout(() => { if (kp.cur === 'idle2') play(kp, 'idle', 0.6); }, 4400); }
    if (d < 7 && t - s.greetT > 90 && Math.abs(p.y - s.y) < 4) { s.greetT = t; play(kp, 'wave', 0.35, true); shops.onToast?.(`${s.kind === 'tapri' ? 'Tea seller' : 'Shopkeeper'}: \u201c${s.K.hello}\u201d`); setTimeout(() => { if (kp.cur === 'wave') play(kp, 'idle', 0.5); }, 2600); }
    if (d < nd && inView(s.root.position.x, s.root.position.z)) { nd = d; near = s; }
  }
  if (near && (nd > 1.9 || Math.abs(p.y - near.y - near.B) > 1.4)) near = null;
  if (near && !shops.open && !order && !player.mount && !player.sit) shops.prompt = near.kind === 'tapri' ? 'Order at the tapri' : 'Buy at ' + near.name;
  if (order) runOrder(dt, t, player, camera);
}

/* ---- the menu ---- */
let el = null, cur = null;
function buildMenu() {
  if (el) return;
  el = document.createElement('div'); el.id = 'shop'; el.className = 'glass'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'false'); el.hidden = true;
  document.getElementById('hud')?.appendChild(el) || document.body.appendChild(el);
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.i != null) buy(+b.dataset.i); else if (b.classList.contains('x')) closeMenu();
  });
}
function render(msg = '') {
  const s = cur, K = s.K;
  el.innerHTML = `<header><div><b>${K.name}</b><small>${K.sub || 'Tea \u00b7 snacks'}</small></div><button class="x" aria-label="Close">\u2715</button></header>
  <ol>${K.items.map(([n, pr, kind], i) => `<li><button data-i="${i}" ${purse.money < pr ? 'aria-disabled="true"' : ''}><kbd>${i + 1}</kbd><span>${n}<i>${kind === 'eat' ? 'eat here' : kind === 'drink' ? 'drink here' : 'take away'}</i></span><em>\u20b9${pr}</em></button></li>`).join('')}</ol>
  <footer><span>Purse <b>\u20b9${purse.money}</b></span><span>${purse.bag.length ? 'Bag: ' + bagText() : 'Bag: empty'}</span></footer>${msg ? `<p class="msg">${msg}</p>` : ''}`;
}
const bagText = () => { const n = {}; for (const b of purse.bag) n[b] = (n[b] || 0) + 1; return Object.entries(n).map(([k, v]) => v > 1 ? `${k} \u00d7${v}` : k).join(', '); };
function onKey(e) {
  if (!shops.open) return;
  if (/^Digit[1-9]$/.test(e.code)) { buy(+e.code.slice(5) - 1); }
  else if (e.code === 'Escape' || e.code === 'KeyE' || e.code === 'KeyQ') closeMenu();
  else if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) { closeMenu(); return; }
  else return;
  e.preventDefault(); e.stopImmediatePropagation();
}
let playerRef = null;
export function shopInteract(player) {
  if (shops.open || order || !near || player.mount || player.sit) return false;
  cur = near; playerRef = player; shops.open = true; render(); el.hidden = false;
  window.addEventListener('keydown', onKey, true);
  player.busy = { cancel: () => closeMenu() };
  if (cur.keeper) play(cur.keeper, 'talk', 0.3);
  return true;
}
function closeMenu() {
  if (!shops.open) return;
  shops.open = false; el.hidden = true; window.removeEventListener('keydown', onKey, true);
  if (!order && playerRef) playerRef.busy = null;
  if (cur?.keeper && !order) play(cur.keeper, 'idle', 0.5);
}
function buy(i) {
  const s = cur, it = s?.K.items[i]; if (!it) return;
  const [name, price, kind] = it;
  if (purse.money < price) { render(`Not enough money for the ${name.toLowerCase()}.`); return; }
  purse.money -= price; savePurse(); coinSound(0.8);
  if (kind === 'bag') {
    purse.bag.push(name); savePurse(); bagSound(0.8);
    if (s.keeper) { play(s.keeper, 'offer', 0.3, true); setTimeout(() => { if (s.keeper.cur === 'offer' && shops.open) play(s.keeper, 'talk', 0.4); }, 2200); }
    render(`${name}: in your bag. Dhanyavaad!`); return;
  }
  // food and drink: he makes it, hands it over, and you have it right there, in first person
  closeMenu(); startOrder(s, name, kind);
}

/* ---- having it on the spot ---- */
const glassMat = new THREE.MeshStandardMaterial({ color: '#dfe8e8', roughness: 0.05, transparent: true, opacity: 0.25, depthWrite: false });
const steelMat = new THREE.MeshStandardMaterial({ color: '#c8c8cc', roughness: 0.3, metalness: 0.85 });
const leafMat = new THREE.MeshStandardMaterial({ color: '#6a7a3a', roughness: 0.8 });
const foodMat = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 });
// a thing to hold: what it looks like, by name
function dish(name, kind) {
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
  if (/jalebi/.test(n)) { plate(); for (let i = 0; i < 5; i++) bites.push(add(new THREE.TorusGeometry(0.03, 0.008, 5, 14), foodMat('#f29a1e'), -0.05 + (i % 3) * 0.05, 0.02, -0.03 + Math.floor(i / 3) * 0.06, Math.PI / 2)); }
  else if (/samosa/.test(n)) { plate(0.08, false); const m = add(new THREE.ConeGeometry(0.045, 0.07, 3), foodMat('#c88a3a'), 0, 0.04); bites.push(m); blob(0.015, '#3a8a2a', 0.05, 0.03); }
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
  else if (/singori/.test(n)) { bites.push(add(new THREE.ConeGeometry(0.025, 0.09, 6), leafMat, 0, 0.045)); }
  else if (/biscuit|rusk|savoury|toffee|lozenge|chocolate/.test(n)) {
    const c = /chocolate/.test(n) ? '#5a2a8a' : /toffee/.test(n) ? '#d83a8a' : /savoury/.test(n) ? '#e8301e' : /lozenge/.test(n) ? '#2a7ad8' : '#e86a10';
    bites.push(add(new THREE.BoxGeometry(0.1, 0.14, 0.025), foodMat(c), 0, 0.07));
  } else blob(0.04, '#c8904a', 0, 0);
  g.userData.bites = bites; g.userData.crisp = /biscuit|rusk|savoury|samosa|fan|jalebi|roll|toast|omelette/.test(n) ? 1 : 0;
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
  if (input.forward() !== 0 || input.strafe() !== 0 || Math.hypot(player.pos.x - o.s.spot.x, player.pos.z - o.s.spot.z) > 4) endOrder(true);
}
