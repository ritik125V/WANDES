// Houses: a few old log cabins scattered over the middle of the map, and one weathered two-storey
// house hidden in the dark woods. Every door opens with E; you can walk into all of them.
//   cabins     a lived-in single room: bed, table, oil lamp, iron stove, shelf, rug.
//   old house  a hall with a ticking long-case clock, a candle chandelier, a cold fireplace and a
//              portrait; stairs up to a bedroom. While you are inside, the house is not still:
//              footsteps on the other floor, whispers, knocks, things that fall, a chair that has
//              moved, a wardrobe that opens, candles that gutter, a door that slams behind you.
//
// Built from code (no model files): log, plank, shingle and stone textures are painted on canvases
// at load; each house is a handful of merged meshes, one per material. Placement and the cleared
// yards come from landscape.js (land.houses).
// Lamplight: the two lamps nearest the wanderer light only the houses' own materials and the
// wanderer (a few lines added to those shaders), so the rest of the world pays nothing for it.
import { weathered, wetFolk } from './weathered.js';
import { share } from '../core/share.js';
import * as THREE from 'three';
import { farCopy } from '../core/hlod.js';
import { weld } from '../core/weld.js';
import { VIEW } from '../core/viewdist.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, sm, lerp, rng } from '../core/math.js';
import { land } from './landscape.js';
import { hAt } from './data.js';
import { sky } from './sky.js';
import { weather } from './weather.js';
import { patchMaterial } from './textures.js';
import { clockTick, clockStrike, creak, doorSound, slam, hauntLevel, thud, knock, stepsElsewhere, whisper, skitter } from '../audio/ambience.js';
import { inView } from '../core/facing.js';
import { addPane } from './glass.js';
import { buildHome } from './home.js';

export const houses = { list: [], haunted: null, home: null, homes: [], shops: [], inside: 0, prompt: '', hall: false, lamps: [] };   // (lamps: other lights near by that shine on the same things: { at, I })

/* ---------- textures painted at load ---------- */
export function canvasTex(w, h, paint, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); paint(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const R0 = rng(5);
const grain = (g, w, h, base, dark, n, vertical = true) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    const p = R0() * (vertical ? w : h), a = 0.05 + R0() * 0.18;
    g.strokeStyle = `rgba(${dark},${a})`; g.lineWidth = 0.6 + R0() * 2.2; g.beginPath();
    for (let s = 0; s <= 16; s++) { const q = s / 16 * (vertical ? h : w), o = Math.sin(s * 0.7 + i) * 2 + (R0() - 0.5) * 2; vertical ? g.lineTo(p + o, q) : g.lineTo(q, p + o); }
    g.stroke();
  }
  // knots
  for (let i = 0; i < 4; i++) { const x = R0() * w, y = R0() * h; g.fillStyle = `rgba(${dark},0.35)`; g.beginPath(); g.ellipse(x, y, 3 + R0() * 4, 6 + R0() * 8, 0, 0, 7); g.fill(); }
};
function makeTextures() {
  const T = {};
  // log: grain along its length (v)
  T.log = canvasTex(256, 256, (g, w, h) => grain(g, w, h, '#9a9a9a', '40,30,20', 90));
  // planks: vertical boards with dark gaps
  T.plank = canvasTex(256, 256, (g, w, h) => {
    grain(g, w, h, '#a0a0a0', '40,30,20', 70);
    for (let i = 0; i < 5; i++) { const x = i * w / 5; g.fillStyle = `rgba(255,255,255,${R0() * 0.12})`; g.fillRect(x, 0, w / 5, h); g.fillStyle = 'rgba(20,14,8,0.85)'; g.fillRect(x, 0, 3, h); }
    for (let i = 0; i < 10; i++) { g.fillStyle = 'rgba(30,30,30,0.7)'; g.fillRect(R0() * w, R0() * h, 3, 3); }   // nail heads
  });
  // shingles: rows of overlapping split wood, staggered
  T.shingle = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#7a7a7a'; g.fillRect(0, 0, w, h);
    const rows = 8, rh = h / rows;
    for (let r = 0; r < rows; r++) {
      let x = (r % 2) * -14;
      while (x < w) {
        const sw = 18 + R0() * 22, v = 90 + R0() * 70;
        g.fillStyle = `rgb(${v},${v * 0.97},${v * 0.92})`; g.fillRect(x + 1, r * rh, sw - 2, rh);
        g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x + 1, r * rh + rh - 4, sw - 2, 4);
        x += sw;
      }
    }
  });
  // field stone and mortar
  T.stone = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#6a665e'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const x = R0() * w, y = R0() * h, rx = 10 + R0() * 18, ry = 7 + R0() * 11, v = 120 + R0() * 70;
      g.fillStyle = `rgb(${v},${v * 0.97},${v * 0.9})`; g.beginPath(); g.ellipse(x, y, rx, ry, R0() * 3, 0, 7); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 2; g.stroke();
    }
  });
  // slate: rows of thick grey stone slabs, staggered, edges chipped (the roofs of the hills)
  T.slate = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#262626'; g.fillRect(0, 0, w, h);
    const rows = 6, rh = h / rows;
    for (let r = 0; r < rows; r++) {
      let x = (r % 2) * -24;
      while (x < w) {
        const sw = 36 + R0() * 26, v = 95 + R0() * 55, y = r * rh;
        g.fillStyle = `rgb(${v},${v},${v * 1.04})`; g.beginPath(); g.moveTo(x + 2, y); g.lineTo(x + sw - 2, y); g.lineTo(x + sw - 3 - R0() * 5, y + rh - 3); g.lineTo(x + 3 + R0() * 5, y + rh - 2); g.fill();
        g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x + 2, y + rh - 6, sw - 4, 6);
        x += sw;
      }
    }
    for (let i = 0; i < 500; i++) { g.fillStyle = R0() < 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.1)'; g.fillRect(R0() * w, R0() * h, 2, 2); }
  });
  // rope strung across a charpai
  T.weave = canvasTex(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = '#c8b080'; g.lineWidth = 5;
    for (let i = -w; i < w * 2; i += 12) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); g.beginPath(); g.moveTo(i, h); g.lineTo(i + h, 0); g.stroke(); }
  });
  // a striped cotton dhurrie
  T.dhurrie = canvasTex(256, 160, (g, w, h) => {
    const C = ['#8a2a1e', '#2a3a6a', '#c8962a', '#e8dcc0', '#8a2a1e', '#e8dcc0'];
    for (let y = 0, i = 0; y < h; i++) { const bh = 8 + (i % 3) * 8; g.fillStyle = C[i % C.length]; g.fillRect(0, y, w, bh); y += bh; }
    g.fillStyle = 'rgba(0,0,0,0.12)'; for (let i = 0; i < 1500; i++) g.fillRect(R0() * w, R0() * h, 2, 1);
  }, false);
  // clock face: aged paper, roman numerals
  T.face = canvasTex(256, 256, (g, w) => {
    const c = w / 2; g.fillStyle = '#d8ccb0'; g.beginPath(); g.arc(c, c, c, 0, 7); g.fill();
    const rg = g.createRadialGradient(c, c, c * 0.3, c, c, c); rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(1, 'rgba(70,50,20,0.5)'); g.fillStyle = rg; g.fill();
    g.strokeStyle = '#2a2015'; g.lineWidth = 3; g.beginPath(); g.arc(c, c, c * 0.92, 0, 7); g.stroke();
    g.fillStyle = '#2a2015'; g.font = 'bold 26px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const N = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    N.forEach((s, i) => { const a = i / 12 * Math.PI * 2; g.save(); g.translate(c + Math.sin(a) * c * 0.74, c - Math.cos(a) * c * 0.74); g.rotate(a); g.fillText(s, 0, 0); g.restore(); });
  }, false);
  // portrait: a pale face in the dark, eyes in shadow
  T.portrait = canvasTex(128, 160, (g, w, h) => {
    g.fillStyle = '#16120e'; g.fillRect(0, 0, w, h);
    const rg = g.createRadialGradient(w / 2, h * 0.42, 4, w / 2, h * 0.42, w * 0.5); rg.addColorStop(0, 'rgba(90,70,50,0.9)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(0, 0, w, h);
    g.fillStyle = '#b8a890'; g.beginPath(); g.ellipse(w / 2, h * 0.4, 22, 30, 0, 0, 7); g.fill();
    g.fillStyle = '#0c0a08'; g.beginPath(); g.ellipse(w / 2 - 9, h * 0.37, 5, 4, 0, 0, 7); g.ellipse(w / 2 + 9, h * 0.37, 5, 4, 0, 0, 7); g.fill();
    g.fillStyle = '#1c1612'; g.fillRect(w / 2 - 34, h * 0.62, 68, h * 0.4);
    g.fillStyle = 'rgba(0,0,0,0.35)'; for (let i = 0; i < 300; i++) g.fillRect(R0() * w, R0() * h, 1, 1);
  }, false);
  // cobweb: radial threads and a loose spiral, on transparent
  T.web = canvasTex(256, 256, (g, w) => {
    g.strokeStyle = 'rgba(230,230,225,0.75)'; g.lineWidth = 1.2;
    for (let i = 0; i < 9; i++) { const a = i / 8 * Math.PI / 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * w, Math.sin(a) * w); g.stroke(); }
    for (let r = 20; r < w; r += 16 + R0() * 10) { g.beginPath(); for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2, rr = r * (0.9 + 0.1 * Math.sin(i * 2)); g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.stroke(); }
  }, false);
  // old rug
  T.rug = canvasTex(256, 160, (g, w, h) => {
    g.fillStyle = '#4a1c18'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8a6a3a'; g.lineWidth = 6; g.strokeRect(12, 12, w - 24, h - 24);
    g.lineWidth = 2; g.strokeRect(26, 26, w - 52, h - 52); g.fillStyle = 'rgba(138,106,58,0.6)'; g.beginPath(); g.ellipse(w / 2, h / 2, 40, 26, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(60,50,40,0.5)'; for (let i = 0; i < 1500; i++) g.fillRect(R0() * w, R0() * h, 2, 2);
  }, false);
  // candle flame
  T.flame = canvasTex(32, 64, (g, w, h) => {
    const rg = g.createRadialGradient(w / 2, h * 0.65, 1, w / 2, h * 0.6, h * 0.45); rg.addColorStop(0, 'rgba(255,250,220,1)'); rg.addColorStop(0.3, 'rgba(255,190,90,0.9)'); rg.addColorStop(1, 'rgba(255,120,20,0)');
    g.fillStyle = rg; g.beginPath(); g.ellipse(w / 2, h * 0.6, w * 0.42, h * 0.42, 0, 0, 7); g.fill();
  }, false);
  return T;
}


/* ---------- lamplight (only on materials that ask for it) ---------- */
const lampU = { uLPos: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uLI: { value: [0, 0] }, uLCol: { value: new THREE.Color(1, 0.62, 0.3) } };
export function candleLit(mat) {
  patchMaterial(mat, 'lamp2', s => {
    Object.assign(s.uniforms, lampU);
    s.fragmentShader = 'uniform vec3 uLPos[2]; uniform float uLI[2]; uniform vec3 uLCol;\n' + s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      for (int i = 0; i < 2; i++) {
        if (uLI[i] <= 0.0) continue;
        vec3 Lc = uLPos[i] + vViewPosition; float dc = length(Lc);
        float att = uLI[i] / (1.0 + dc * dc * 0.55) * (1.0 - smoothstep(8.0, 13.0, dc));
        reflectedLight.directDiffuse += BRDF_Lambert(diffuseColor.rgb) * uLCol * att * (0.08 + 0.92 * max(dot(normal, Lc / dc), 0.0));
      }`);
  });
  return mat;
}

/* ---------- geometry kit: parts collected per material, merged once ---------- */
export class Kit {
  constructor() { this.parts = {}; this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); }
  add(mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    this.e.set(rx, ry, rz); this.q.setFromEuler(this.e);
    this.m.compose(new THREE.Vector3(x, y, z), this.q, new THREE.Vector3(1, 1, 1));
    let g = geo.index ? geo.toNonIndexed() : geo;
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.applyMatrix4(this.m);
    (this.parts[mat] ||= []).push(g);
  }
  // a box with world-scale texture coordinates (s = repeats per metre)
  box(mat, w, h, d, x, y, z, rx, ry, rz, s = 0.5) { this.add(mat, boxUV(new THREE.BoxGeometry(w, h, d), s), x, y, z, rx, ry, rz); }
  // a log or post along an axis
  cyl(mat, r, len, x, y, z, axis = 'y', seg = 8, rx = 0, ry = 0, rz = 0) {
    const g = new THREE.CylinderGeometry(r, r, len, seg, 1);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 * Math.PI * r * 1.2, uv.getY(i) * len * 0.6);
    if (axis === 'x') g.rotateZ(Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2);
    this.add(mat, g, x, y, z, rx, ry, rz);
  }
  build(mats, castShadow = true) {
    const grp = new THREE.Group();
    for (const [k, list] of Object.entries(this.parts)) {
      const m = new THREE.Mesh(weld(mergeGeometries(list)), mats[k]); m.castShadow = castShadow; m.receiveShadow = true; m.name = 'houses'; grp.add(m);
      for (const g of list) g.dispose();
    }
    return grp;
  }
}
export function boxUV(g, s) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    if (ax > 0.5) uv.setXY(i, p.getZ(i) * s, p.getY(i) * s);
    else if (ay > 0.5) uv.setXY(i, p.getX(i) * s, p.getZ(i) * s);
    else uv.setXY(i, p.getX(i) * s, p.getY(i) * s);
  }
  return g;
}
// a gable end: a triangle in the house's z-y plane, `t` thick, at x
export function gable(kit, mat, x, half, y0, rise, t) {
  const sh = new THREE.Shape(); sh.moveTo(-half, 0); sh.lineTo(half, 0); sh.lineTo(0, rise); sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false });
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.5, uv.getY(i) * 0.5);
  g.translate(0, 0, -t / 2); g.rotateY(Math.PI / 2);
  kit.add(mat, g, x, y0, 0);
}
// a pitched roof over a w x d plan, ridge along x, from wall top y0
export function roof(kit, mat, w, d, y0, pitch, ov, t = 0.14, sag = 0) {
  const run = d / 2 + ov, L = run / Math.cos(pitch), rise = (d / 2) * Math.tan(pitch);
  for (const s of [1, -1]) {
    const cy = y0 + rise - (L / 2) * Math.sin(pitch) + t / 2 * Math.cos(pitch), cz = s * (L / 2) * Math.cos(pitch);
    kit.box(mat, w + 2 * ov, t, L, 0, cy, cz, s * pitch + sag * s, 0, sag * 0.3, 0.45);
  }
  return rise;
}


/* ---------- shared pieces ---------- */
const LOG = 0.16;   // (half a wall's thickness)
// laced walls, an old way of building in the hills: courses of cedar beams and dry
// stone, one over the other; [bottom, top, wood?] from the floor, to the wall plate
const KC = [];
for (let i = 0; i < 6; i++) KC.push([i * 0.48, i * 0.48 + 0.2, true], [i * 0.48 + 0.2, i * 0.48 + 0.48, false]);
KC.push([2.88, 3.04, true]);
const KTOP = 3.04;
// a kath-kuni wall along x (at z = c) or along z (at x = c), cut round openings [a0, a1, y0, y1];
// the beams run past the corners, the stone fills between
function kathRun(kit, axis, c, stoneLen, woodLen, th, openings, wood, stone) {
  for (const [ya, yb, isWood] of KC) {
    const len = isWood ? woodLen : stoneLen;
    let segs = [[-len / 2, len / 2]];
    for (const o of openings) if (yb > o[2] + 0.01 && ya < o[3] - 0.01) segs = segs.flatMap(([p, q]) => (o[1] <= p || o[0] >= q) ? [[p, q]] : [[p, o[0]], [o[1], q]]);
    for (const [p, q] of segs) {
      if (q - p < 0.05) continue;
      const m = (p + q) / 2, t = isWood ? th + 0.05 : th, hh = yb - ya, yc = (ya + yb) / 2, mat = isWood ? wood : stone;
      if (axis === 'x') kit.box(mat, q - p, hh, t, m, yc, c, 0, 0, 0, 0.6); else kit.box(mat, t, hh, q - p, c, yc, m, 0, 0, 0, 0.6);
    }
  }
}
// a string of prayer flags from a to b, sagging; `mat(i)` picks each flag's cloth (null: torn away)
function flagLine(kit, a, b, n, sag, mat) {
  const dx = b.x - a.x, dz = b.z - a.z, ry = Math.atan2(-dz, dx), L = Math.hypot(dx, dz, b.y - a.y);
  let prev = a.clone();
  for (let i = 1; i <= n; i++) {
    const t = i / n, p = a.clone().lerp(b, t); p.y -= sag * 4 * t * (1 - t);
    const mid = prev.clone().add(p).multiplyScalar(0.5), seg = p.clone().sub(prev);
    const cord = new THREE.CylinderGeometry(0.006, 0.006, seg.length(), 3); cord.rotateZ(Math.PI / 2);
    kit.add('cord', cord, mid.x, mid.y, mid.z, 0, Math.atan2(-seg.z, seg.x), Math.atan2(seg.y, Math.hypot(seg.x, seg.z)));
    const m = i < n ? mat(i) : null;
    if (m) kit.add(m, new THREE.PlaneGeometry(Math.min(0.22, L / n * 0.8), 0.28), p.x, p.y - 0.15, p.z, 0, ry, 0);
    prev = p;
  }
}
// a plank wall along local x (-len/2..len/2) with openings [x0, x1, y0, y1], storeys and all
function wallWithOpenings(kit, mat, len, ht, th, openings, place) {
  const xs = [-len / 2, len / 2]; for (const o of openings) xs.push(o[0], o[1]); xs.sort((a, b) => a - b);
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i], b = xs[i + 1]; if (b - a < 1e-3) continue;
    const mid = (a + b) / 2, os = openings.filter(q => mid > q[0] && mid < q[1]).sort((p, q) => p[2] - q[2]);
    let y = 0;
    for (const o of os) { if (o[2] - y > 1e-3) place(kit, mat, b - a, o[2] - y, th, mid, (y + o[2]) / 2); y = o[3]; }
    if (ht - y > 1e-3) place(kit, mat, b - a, ht - y, th, mid, (y + ht) / 2);
  }
}
// a window set in a wall opening (centre cx, cy, cz; the wall's outward side is local +z after ry)
export function windowIn(kit, frame, glass, cx, cy, cz, ry, w, h, depth, style, R) {
  const c = Math.cos(ry), s = Math.sin(ry), at = (u, v, wz) => [cx + u * c + wz * s, cy + v, cz - u * s + wz * c];
  for (const [bw, bh, u, v] of [[w + 0.14, 0.09, 0, h / 2], [w + 0.14, 0.09, 0, -h / 2], [0.09, h, -w / 2, 0], [0.09, h, w / 2, 0]]) kit.box(frame, bw, bh, depth, ...at(u, v, 0), 0, ry, 0);
  if (style === 'boards') { for (let i = 0; i < 3; i++) kit.box(frame, w + 0.35, 0.16, 0.05, ...at(0, -h / 3 + i * h / 3, depth / 2 + 0.03), 0, ry, (R() - 0.5) * 0.6, 0.8); return; }
  if (style === 'broken') { kit.box(frame, 0.04, h, 0.05, ...at(0.1, 0, 0), 0, ry, 0.3); return; }
  kit.box(frame, 0.04, h, 0.05, ...at(0, 0, 0), 0, ry, 0); kit.box(frame, w, 0.04, 0.05, ...at(0, 0, 0), 0, ry, 0);
  kit.add(glass, new THREE.PlaneGeometry(w, h), ...at(0, 0, 0.005), 0, ry, 0); PANES.push([new THREE.Matrix4().makeRotationY(ry).setPosition(cx, cy, cz), w, h, glass === 'pane']);
}
const PANES = [];   // (of the house just being built, by its own measure)
export function chair(k, mat, x, y0, z, ry, fallen = false) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const parts = [[0.45, 0.05, 0.45, 0, 0.46, 0], [0.45, 0.55, 0.05, 0, 0.75, -0.2], [0.04, 0.46, 0.04, -0.2, 0.23, -0.2], [0.04, 0.46, 0.04, 0.2, 0.23, -0.2], [0.04, 0.46, 0.04, -0.2, 0.23, 0.2], [0.04, 0.46, 0.04, 0.2, 0.23, 0.2]];
  for (const [w, hh, d, u, v, wz] of parts) {
    if (fallen) k.box(mat, w, hh, d, x + u * c + (v - 0.25) * s, y0 + 0.24 - wz, z - u * s + (v - 0.25) * c, -Math.PI / 2, ry, 0);
    else k.box(mat, w, hh, d, x + u * c + wz * s, y0 + v, z - u * s + wz * c, 0, ry, 0);
  }
}
// a hinged door: hinge at local (u, v), lying along x (turned by ry about its hinge), swinging to its own back
export function makeDoor(h, mats, mat, u, v, w, ht, ry = 0) {
  const g = new THREE.Group(); g.position.set(u, 0, v); g.rotation.y = ry;
  const leaf = new THREE.Mesh(boxUV(new THREE.BoxGeometry(w, ht, 0.07), 0.8), mats[mat]); leaf.position.set(w / 2, ht / 2, 0); leaf.castShadow = leaf.receiveShadow = true;
  // (both knobs in one mesh: every door in a street is drawn with as few pieces as may be)
  const k1 = new THREE.Mesh(mergeGeometries([0.06, -0.06].map(z => new THREE.SphereGeometry(0.04, 8, 6).translate(w - 0.12, ht * 0.47, z))), mats.brass);
  g.add(leaf, k1); g.userData.knobs = k1; g.userData.leaf = leaf;
  h.doors.push({ u, v, w, ry, ex: Math.cos(ry), ez: -Math.sin(ry), grp: g, open: 0, target: 0 });
  return g;
}
// an oil lamp or candle: small body, glowing glass, a flickering flame (a light source of the house)
export function lamp(h, mats, flameMat, x, y, z, I, kind = 'oil') {
  const g = new THREE.Group(); g.position.set(x, y, z);
  if (kind === 'oil') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.04, 12), mats.brass); base.position.y = 0.02;
    const font = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), mats.brass); font.position.y = 0.09; font.scale.y = 0.75;
    const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.17, 12, 1, true), mats.lampGlass); gl.position.y = 0.23;
    g.add(base, font, gl);
  } else if (kind === 'diya') {
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.022, 0.028, 12), mats.clay); bowl.position.y = 0.014; g.add(bowl);
  }
  const f = new THREE.Sprite(flameMat); f.scale.set(kind === 'diya' ? 0.025 : 0.035, kind === 'diya' ? 0.05 : 0.07, 1); f.position.y = kind === 'oil' ? 0.2 : 0.045; f.userData.ph = Math.random() * 10; g.add(f);
  h.lights.push({ local: new THREE.Vector3(x, y + 0.2, z), base: I, I, flames: [f] });
  return g;
}

/* ---------- the cabins ---------- */
const CW = 7, CD = 5.4;
function buildCabin(h, mats, flameMat) {
  const kit = new Kit(), R = rng(31 + h.seed), fb = h.lo - h.floor - 0.35, hw = CW / 2, hd = CD / 2;
  h.doors = []; h.lights = []; h.fallables = [];
  kit.box('stone', CW + 0.7, -fb - 0.13, CD + 0.7, 0, (fb - 0.13) / 2, 0, 0, 0, 0, 0.6);
  kit.box('plank', CW - 0.15, 0.12, CD - 0.15, 0, -0.06, 0, 0, 0, 0, 0.7);            // floorboards
  // log walls: openings for the door and four windows
  const DOOR = [-1.85, -0.75, 0, 2.12], TH = 0.34, WIN = (a, b) => [a, b, 0.96, 1.92];
  kathRun(kit, 'x', hd, CW + TH, CW + TH + 0.4, TH, [DOOR, WIN(1.05, 1.95)], 'log', 'stone');
  kathRun(kit, 'x', -hd, CW + TH, CW + TH + 0.4, TH, [WIN(-0.45, 0.45)], 'log', 'stone');
  kathRun(kit, 'z', hw, CD - TH, CD + TH + 0.4, TH, [WIN(-0.25, 0.65)], 'log', 'stone');
  kathRun(kit, 'z', -hw, CD - TH, CD + TH + 0.4, TH, [WIN(-0.85, 0.05)], 'log', 'stone');
  const top = KTOP, pitch = 0.5;
  kit.box('plank', CW - 0.1, 0.08, CD - 0.1, 0, top - 0.12, 0, 0, 0, 0, 0.7);          // ceiling
  gable(kit, 'plank', hw, hd + LOG, top - 0.05, (hd + LOG) * Math.tan(pitch), 0.1);
  gable(kit, 'plank', -hw, hd + LOG, top - 0.05, (hd + LOG) * Math.tan(pitch), 0.1);
  const rise = roof(kit, 'slate', CW + 0.4, CD + 2 * LOG, top - 0.05, pitch, 0.6, 0.12);
  kit.cyl('log', 0.13, CW + 1.6, 0, top + rise + 0.05, 0, 'x');
  // stone chimney on the outside of the right gable, behind the stove
  const cx = hw + LOG + 0.5, cz = -1.6;
  kit.box('stone', 1.0, top + rise + 1.1 - fb, 1.0, cx, (top + rise + 1.1 + fb) / 2, cz, 0, 0, 0, 0.6);
  kit.box('stone', 1.15, 0.15, 1.15, cx, top + rise + 1.15, cz, 0, 0, 0, 0.6);
  // porch: deck, posts, lean-to roof, steps
  const pz = hd + LOG + 0.95;
  kit.box('plank', CW + 0.3, 0.14, 1.9, 0, -0.07, pz, 0, 0, 0, 0.8);
  for (const px of [-hw + 0.15, hw - 0.15]) { kit.cyl('log', 0.09, 2.3, px, 1.15, pz + 0.8); kit.cyl('log', 0.09, -fb, px, fb / 2, pz + 0.8); }
  kit.cyl('log', 0.09, CW + 0.3, 0, 2.3, pz + 0.8, 'x');
  const pl = Math.hypot(2.1, top - 0.25 - 2.3);
  kit.box('slate', CW + 0.7, 0.1, pl + 0.3, 0, (top - 0.25 + 2.3) / 2 + 0.08, pz - 0.05, Math.atan2(top - 0.25 - 2.3, 2.1));
  const stepF = []; flight(kit, h, 'stone', -1.3, 1.4, pz + 0.95, -0.07, fb - 0.4, stepF);
  // door frame, windows and shutters, a lantern by the door
  for (const [w, hh, x, y] of [[0.12, 2.16, -1.91, 1.08], [0.12, 2.16, -0.69, 1.08], [1.5, 0.16, -1.3, 2.2]]) kit.box('carve', w, hh, 0.42, x, y, hd);
  // a wreath of dried leaves on the wall by the door
  for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; kit.add(i % 5 ? 'tulsi' : 'ochre', new THREE.IcosahedronGeometry(0.05, 0), -0.36 + Math.cos(a) * 0.15, 1.35 + Math.sin(a) * 0.15, hd + 0.2); }
  windowIn(kit, 'blueF', 'glass', 1.5, 1.44, hd, 0, 0.9, 0.96, 0.4, 'glass', R);
  windowIn(kit, 'blueF', 'glass', 0, 1.44, -hd, Math.PI, 0.9, 0.96, 0.4, 'glass', R);
  windowIn(kit, 'blueF', 'glass', hw, 1.44, 0.2, Math.PI / 2, 0.9, 0.96, 0.4, 'glass', R);
  windowIn(kit, 'blueF', 'glass', -hw, 1.44, -0.4, -Math.PI / 2, 0.9, 0.96, 0.4, 'glass', R);
  for (const sd of [-1, 1]) kit.box('blueF', 0.45, 0.96, 0.04, 1.5 + sd * 0.78, 1.44, hd + 0.27 + R() * 0.05, 0, sd * (0.15 + R() * 0.25), 0, 0.8);
  // the verandah: turned balusters along the edge, and the jhallar, a fringe of wooden drops under the eave
  const rz = pz + 0.8;
  for (const [a, b] of [[-hw - 0.15, -2.05], [-0.55, hw + 0.15]]) { kit.box('carve', b - a, 0.07, 0.09, (a + b) / 2, 0.86, rz); kit.box('carve', b - a, 0.05, 0.07, (a + b) / 2, 0.12, rz); for (let x = a + 0.1; x < b - 0.05; x += 0.17) kit.cyl('carve', 0.025, 0.72, x, 0.48, rz, 'y', 6); }
  for (const sd of [-1, 1]) { const x = sd * (hw + 0.1); kit.box('carve', 0.09, 0.07, rz - hd - 0.4, x, 0.86, (rz + hd + 0.4) / 2); for (let z = hd + 0.5; z < rz - 0.05; z += 0.17) kit.cyl('carve', 0.025, 0.72, x, 0.48, z, 'y', 6); }
  for (let i = 0, x = -hw - 0.2; x <= hw + 0.2; i++, x += 0.12) kit.box('carve', 0.04, i % 2 ? 0.2 : 0.13, 0.025, x, 2.2 - (i % 2 ? 0.1 : 0.065), pz + 0.9);
  kit.box('iron', 0.18, 0.26, 0.18, -0.4, 1.95, hd + 0.3); kit.add('glass', new THREE.BoxGeometry(0.13, 0.17, 0.13), -0.4, 1.95, hd + 0.3);
  // woodpile against the back wall, a bench on the porch
  for (let r = 0; r < 4; r++) for (let i = 0; i < 9 - r * 2; i++) kit.cyl('log', 0.09 + R() * 0.03, 0.55, -2.4 + (i + r) * 0.2 + R() * 0.03, 0.1 + r * 0.17, -(hd + LOG + 0.4), 'z', 6);
  kit.box('plank', 1.5, 0.06, 0.4, 1.6, 0.46, pz - 0.3, 0, 0, 0, 0.8); for (const x of [0.95, 2.25]) kit.box('plank', 0.06, 0.44, 0.36, x, 0.22, pz - 0.3);
  // inside: a bed with a chest at its foot, table and chairs, an iron stove, a shelf, a rug
  // a wooden bed frame strung with rope, a quilt folded at its foot, a pillow
  const bx = -2.75, bz = -1.5;
  for (const [a, b] of [[-0.45, -0.93], [0.45, -0.93], [-0.45, 0.93], [0.45, 0.93]]) kit.cyl('woodC', 0.045, 0.5, bx + a, 0.25, bz + b, 'y', 8);
  for (const sd of [-1, 1]) { kit.box('woodC', 0.06, 0.07, 1.92, bx + sd * 0.45, 0.46, bz); kit.box('woodC', 0.96, 0.07, 0.06, bx, 0.46, bz + sd * 0.93); }
  kit.add('weave', new THREE.PlaneGeometry(0.86, 1.82), bx, 0.465, bz, -Math.PI / 2, 0, 0);
  kit.box('wool', 0.85, 0.14, 0.45, bx, 0.54, bz + 0.62); kit.box('linen', 0.5, 0.09, 0.3, bx, 0.51, bz - 0.72);
  kit.box('woodC', 0.85, 0.45, 0.5, -2.75, 0.23, 0.05); kit.box('iron', 0.87, 0.03, 0.52, -2.75, 0.44, 0.05);
  kit.box('woodC', 1.3, 0.06, 0.8, 0.6, 0.76, -1.4); for (const [a, b] of [[-0.58, -0.33], [0.58, -0.33], [-0.58, 0.33], [0.58, 0.33]]) kit.box('woodC', 0.06, 0.74, 0.06, 0.6 + a, 0.37, -1.4 + b);
  chair(kit, 'woodC', 0.6, 0, -0.7, Math.PI); chair(kit, 'woodC', 1.55, 0, -1.4, -Math.PI / 2);
  const sx = hw - 0.55;
  // a clay hearth on the floor, its mouth to the room, a copper pot on it
  kit.box('clay', 0.8, 0.08, 0.72, sx, 0.04, cz);
  for (const sd of [-1, 1]) kit.box('clay', 0.6, 0.3, 0.16, sx, 0.23, cz + sd * 0.25);
  kit.box('clay', 0.14, 0.3, 0.66, sx + 0.23, 0.23, cz); kit.box('ash', 0.4, 0.03, 0.34, sx - 0.04, 0.095, cz);
  kit.cyl('jar', 0.17, 0.2, sx, 0.48, cz, 'y', 14); kit.cyl('jar', 0.12, 0.04, sx, 0.6, cz, 'y', 14);
  kit.box('woodC', 1.3, 0.04, 0.26, 1.9, 1.55, -hd + 0.3);
  for (let i = 0; i < 5; i++) { const m = i % 2 ? 'brass' : 'jar'; if (i % 2) { kit.add(m, new THREE.SphereGeometry(0.075, 12, 8), 1.4 + i * 0.25, 1.65, -hd + 0.3); kit.cyl(m, 0.03, 0.06, 1.4 + i * 0.25, 1.74, -hd + 0.3, 'y', 10); } else kit.cyl(m, 0.05 + R() * 0.02, 0.12 + R() * 0.08, 1.4 + i * 0.25, 1.65, -hd + 0.3, 'y', 10); }
  kit.cyl('brass', 0.16, 0.012, 2.45, 1.73, -hd + 0.25, 'z', 20);   // a brass plate stood on its edge
  // a wall shelf: a candle, a jug, two books
  const mx = -1.0, mz = -hd + 0.3;
  kit.box('carve', 0.6, 0.04, 0.24, mx, 1.2, mz); for (const sd of [-1, 1]) kit.box('carve', 0.04, 0.18, 0.18, mx + sd * 0.22, 1.1, mz); kit.box('bookA', 0.04, 0.2, 0.15, mx - 0.2, 1.32, mz); kit.box('bookB', 0.035, 0.18, 0.15, mx - 0.15, 1.31, mz); kit.cyl('jar', 0.05, 0.14, mx - 0.02, 1.29, mz, 'y', 10);
  kit.add('rugC', new THREE.PlaneGeometry(2.2, 1.5), 0.1, 0.012, 0.7, -Math.PI / 2, 0, 0);
  // a tub of herbs before the steps
  const gy = h.lo - h.floor, tx = 0.7, tz = pz + 1.75;
  kit.cyl('woodC', 0.3, gy + 0.45 - fb, tx, (gy + 0.45 + fb) / 2, tz, 'y', 12); kit.cyl('iron', 0.31, 0.04, tx, gy + 0.32, tz, 'y', 12);
  for (let i = 0; i < 9; i++) kit.add('tulsi', new THREE.IcosahedronGeometry(0.09 + R() * 0.05, 0), tx + (R() - 0.5) * 0.35, gy + 0.55 + R() * 0.2, tz + (R() - 0.5) * 0.35);
  const grp = kit.build(mats);
  grp.add(makeDoor(h, mats, 'door', -1.85, hd, 1.1, 2.06));
  grp.add(lamp(h, mats, flameMat, mx + 0.14, 1.22, mz + 0.05, 0.45, 'diya'));
  grp.add(lamp(h, mats, flameMat, 0.6, 0.79, -1.4, 1.5));
  grp.position.set(h.x, h.floor, h.z); grp.rotation.y = h.yaw;
  // where the wanderer can stand, and what stops them (house-local; walls: x0 z0 x1 z1 half-thickness [y0 y1])
  h.floors = [[-hw - 0.35, hw + 0.35, -hd - 0.35, pz + 0.95, 0], ...stepF];
  h.walls = [[-hw, -hd, hw, -hd, 0.16], [hw, -hd, hw, hd, 0.16], [-hw, hd, -hw, -hd, 0.16], [-hw, hd, -1.85, hd, 0.16], [-0.75, hd, hw, hd, 0.16],
    [cx - 0.5, cz - 0.5, cx - 0.5, cz + 0.5, 0], [cx + 0.5, cz - 0.5, cx + 0.5, cz + 0.5, 0], [cx - 0.5, cz - 0.5, cx + 0.5, cz - 0.5, 0], [cx - 0.5, cz + 0.5, cx + 0.5, cz + 0.5, 0],
    [-2.2, -2.55, -2.2, -0.45, 0.02], [-3.3, -0.45, -2.2, -0.45, 0.02],
    [-hw - 0.2, rz, -2.05, rz, 0.05], [-0.55, rz, hw + 0.2, rz, 0.05], [-hw - 0.1, hd + 0.4, -hw - 0.1, rz, 0.05], [hw + 0.1, hd + 0.4, hw + 0.1, rz, 0.05],
    [1.1, pz - 0.3, 2.1, pz - 0.3, 0.2, -5, 0.45], [-2.4, -(hd + LOG + 0.4), -0.8, -(hd + LOG + 0.4), 0.25, -5, 0.75]];   // (the porch's bench, the woodpile)
  h.posts = [[-hw + 0.15, pz + 0.8, 0.12], [hw - 0.15, pz + 0.8, 0.12], [-2.75, 0.05, 0.42], [0.6, -1.4, 0.62], [0.6, -0.7, 0.24], [1.55, -1.4, 0.24], [sx, cz, 0.42], [tx, tz, 0.36]];
  h.rooms = [[-hw + 0.2, hw - 0.2, -hd + 0.2, hd - 0.2, -0.5, top - 0.15]];
  return grp;
}

/* ---------- the old house in the woods: two storeys ---------- */
const HW = 10, HD = 8, H1 = 3.2, H2 = 3.0, HT = H1 + H2, WT = 0.18;
const SX = HW / 2 - 1.3, SZ0 = -2.4, SZ1 = 1.6;      // the stairwell: x > SX, z from SZ0 to SZ1
function buildHaunted(h, mats, T, flameMat) {
  const kit = new Kit(), ik = new Kit(), R = rng(666), fb = h.lo - h.floor - 0.35, hw = HW / 2, hd = HD / 2, gy = h.lo - h.floor;
  h.doors = []; h.lights = []; h.fallables = [];
  kit.box('stoneH', HW + 0.5, -fb - 0.13, HD + 0.5, 0, (fb - 0.13) / 2, 0, 0, 0, 0, 0.6);
  kit.box('floorH', HW, 0.12, HD, 0, -0.06, 0, 0, 0, 0, 0.7);
  // the upper floor (and the hall's ceiling), open over the stairs; the top ceiling
  for (const [x0, x1, z0, z1] of [[-hw, SX, -hd, hd], [SX, hw, -hd, SZ0], [SX, hw, SZ1, hd]]) kit.box('floorH', x1 - x0, 0.2, z1 - z0, (x0 + x1) / 2, H1 - 0.1, (z0 + z1) / 2, 0, 0, 0, 0.7);
  kit.box('plankH', HW, 0.12, HD, 0, HT + 0.06, 0, 0, 0, 0, 0.7);
  // walls: two storeys of weathered boards
  const up = (a, b) => [a, b, H1 + 0.9, H1 + 2.1];
  // the ground storey in kath-kuni courses, the upper storey in boards
  const along = (z, ry) => (k, m, w, hh, th, u, v) => {
    const c = Math.cos(ry), s = Math.sin(ry), put = (mm, y0, y1, t) => k.box(mm, w, y1 - y0, t, u * c + z * s, (y0 + y1) / 2, -u * s + z * c, 0, ry, 0, 0.55);
    const ya = v - hh / 2, yb = v + hh / 2;
    for (const [a, b, wood] of KC) { const lo = Math.max(a, ya), hi = Math.min(b, yb); if (hi - lo > 1e-3) put(wood ? 'beamH' : 'stoneH', lo, hi, wood ? th + 0.05 : th); }
    if (yb > KTOP + 1e-3) put(m, Math.max(ya, KTOP), yb, th);
  };
  wallWithOpenings(kit, 'plankH', HW + WT, HT, WT, [[-0.7, 0.7, 0, 2.3], [-3.6, -2.4, 1.0, 2.2], [2.4, 3.6, 1.0, 2.2], up(-3.4, -2.4), up(-0.5, 0.5), up(2.4, 3.4)], along(hd, 0));
  wallWithOpenings(kit, 'plankH', HW + WT, HT, WT, [[-3.4, -2.4, 1.1, 2.2], [1.4, 2.4, 1.1, 2.2], up(-3.4, -2.4), up(1.0, 2.0)], along(-hd, 0));
  wallWithOpenings(kit, 'plankH', HD, HT, WT, [[-0.6, 0.6, 1.1, 2.2], up(-0.6, 0.6)], along(hw, Math.PI / 2));
  wallWithOpenings(kit, 'plankH', HD, HT, WT, [[0, 1.0, 1.1, 2.2], up(-0.6, 0.6)], along(-hw, Math.PI / 2));
  for (const [x, z] of [[hw, hd], [-hw, hd], [hw, -hd], [-hw, -hd]]) kit.box('logH', 0.3, HT + 0.2, 0.3, x, HT / 2, z);
  for (const s of [1, -1]) { kit.box('logH', HW + 0.4, 0.18, 0.1, 0, H1, s * (hd + 0.13)); kit.box('logH', 0.1, 0.18, HD + 0.4, s * (hw + 0.13), H1, 0); }
  const pitch = 0.82;
  gable(kit, 'plankH', hw, hd + 0.1, HT + 0.1, (hd + 0.1) * Math.tan(pitch), 0.12);
  gable(kit, 'plankH', -hw, hd + 0.1, HT + 0.1, (hd + 0.1) * Math.tan(pitch), 0.12);
  const rise = roof(kit, 'slateH', HW + 0.3, HD + 0.2, HT + 0.1, pitch, 0.5, 0.15, 0.025);   // the roof has sagged
  kit.box('stoneH', 1.0, rise + 1.2, 1.0, -hw + 0.45, HT + (rise + 1.2) / 2, 1.4, 0, 0, 0, 0.6);   // the chimney, broken
  kit.box('stoneH', 0.5, 0.5, 0.6, -hw + 0.3, HT + rise + 1.4, 1.6, 0.2, 0, 0.3, 0.6);
  // windows: dark glass, boarded up, or broken open
  const g = 'glassH';
  windowIn(kit, 'blueH', g, -3.0, 1.6, hd, 0, 1.2, 1.2, WT + 0.06, 'glass', R);
  windowIn(kit, 'blueH', g, 3.0, 1.6, hd, 0, 1.2, 1.2, WT + 0.06, 'boards', R);
  windowIn(kit, 'blueH', g, -2.9, H1 + 1.5, hd, 0, 1.0, 1.2, WT + 0.06, 'broken', R);
  windowIn(kit, 'blueH', g, 0, H1 + 1.5, hd, 0, 1.0, 1.2, WT + 0.06, 'glass', R);
  windowIn(kit, 'blueH', g, 2.9, H1 + 1.5, hd, 0, 1.0, 1.2, WT + 0.06, 'boards', R);
  windowIn(kit, 'blueH', g, -2.9, 1.65, -hd, Math.PI, 1.0, 1.1, WT + 0.06, 'glass', R);
  windowIn(kit, 'blueH', g, 1.9, 1.65, -hd, Math.PI, 1.0, 1.1, WT + 0.06, 'glass', R);
  windowIn(kit, 'blueH', g, -2.9, H1 + 1.5, -hd, Math.PI, 1.0, 1.2, WT + 0.06, 'glass', R);
  windowIn(kit, 'blueH', g, 1.5, H1 + 1.5, -hd, Math.PI, 1.0, 1.2, WT + 0.06, 'broken', R);
  windowIn(kit, 'blueH', g, hw, 1.65, 0, Math.PI / 2, 1.2, 1.1, WT + 0.06, 'glass', R);
  windowIn(kit, 'blueH', g, hw, H1 + 1.5, 0, Math.PI / 2, 1.2, 1.2, WT + 0.06, 'boards', R);
  windowIn(kit, 'blueH', g, -hw, 1.65, -0.5, -Math.PI / 2, 1.0, 1.1, WT + 0.06, 'glass', R);
  windowIn(kit, 'blueH', g, -hw, H1 + 1.5, 0, -Math.PI / 2, 1.2, 1.2, WT + 0.06, 'broken', R);
  kit.box('plankH', 0.55, 1.2, 0.04, -4.15, 1.3, hd + 0.25, 0, 0.5, 0.45, 0.8);   // a shutter hanging by one hinge
  for (const [w, hh, x, y] of [[0.12, 2.4, -0.76, 1.2], [0.12, 2.4, 0.76, 1.2], [1.6, 0.12, 0, 2.36]]) kit.box('logH', w, hh, WT + 0.08, x, y, hd);
  // front porch: sagging deck, posts, roof, broken railing, steps
  const pz = hd + 1.15;
  kit.box('floorH', 6.4, 0.12, 2.2, 0, -0.08, pz, 0.02, 0, 0, 0.7);
  for (const px of [-3, 3]) { kit.box('logH', 0.18, H1 + 2.4, 0.18, px, (H1 + 2.4) / 2, pz + 0.95); kit.box('logH', 0.18, -fb, 0.18, px, fb / 2, pz + 0.95); }
  // over the porch, the upper storey's carved balcony under its own slate roof; its jhallar hangs askew
  kit.box('floorH', 6.6, 0.14, 2.2, 0, H1 - 0.05, pz - 0.02, 0, 0, 0, 0.7);
  for (let i = 0, x = -3.3; x <= 3.3; i++, x += 0.12) if (R() > 0.12) kit.box('logH', 0.04, i % 2 ? 0.22 : 0.14, 0.025, x, H1 - 0.12 - (i % 2 ? 0.11 : 0.07), pz + 1.1, 0, 0, (R() - 0.5) * 0.25);
  kit.box('logH', 6.6, 0.08, 0.1, 0, H1 + 0.95, pz + 1.05, 0, 0, 0.02);
  for (let x = -3.2; x <= 3.2; x += 0.18) if (R() > 0.15) kit.cyl('logH', 0.028, 0.9, x, H1 + 0.5, pz + 1.05, 'y', 6);
  for (const sd of [-1, 1]) { kit.box('logH', 0.1, 0.08, 2.0, sd * 3.25, H1 + 0.95, pz + 0.05); for (let z = hd + 0.3; z < pz + 1.0; z += 0.18) kit.cyl('logH', 0.028, 0.9, sd * 3.25, H1 + 0.5, z, 'y', 6); }
  kit.box('slateH', 7.2, 0.1, Math.hypot(2.4, 0.5) + 0.2, 0, H1 + 2.6, pz + 0.05, Math.atan2(0.5, 2.4), 0, 0.03);
  // a dead creeper over the door; rags left on a washing line from the balcony to the fence
  for (let i = 0; i <= 14; i++) { const x = -0.8 + i * 0.114, sg = 0.08 * Math.sin(i / 14 * Math.PI); if (R() > 0.2) kit.add('marigoldD', new THREE.IcosahedronGeometry(0.035, 0), x, 2.46 - sg, hd + 0.16); }
  flagLine(kit, new THREE.Vector3(3, H1 + 2.3, pz + 0.95), new THREE.Vector3(7.6, gy + 1.0, 3.5), 16, 0.7, () => R() > 0.35 ? 'rag' : null);
  for (const sd of [-1, 1]) { kit.box('logH', 0.08, 0.08, 2.1, sd * 3.05, 0.85, pz); for (let i = 0; i < 4; i++) kit.box('logH', 0.06, 0.85, 0.06, sd * 3.05, 0.42, pz - 0.9 + i * 0.55); }
  kit.box('logH', 1.9, 0.08, 0.08, -2.0, 0.85, pz + 0.95); kit.box('logH', 1.6, 0.07, 0.07, 2.0, 0.35, pz + 1.15, 0.4, 0.3, 0.5);
  const stepH = []; flight(kit, h, 'stoneH', 0, 1.6, pz + 1.1, -0.02, fb - 0.4, stepH, R);   // solid steps down to the real ground
  // the yard: three old gravestones and a broken fence
  for (let i = 0; i < 3; i++) {
    const gx = -6.5 - i * 1.4, gz = 3 + i * 1.6, tilt = (R() - 0.5) * 0.35, ht = 0.7 + R() * 0.3;
    kit.box('stoneH', 0.55, ht, 0.12, gx, ht / 2 + gy, gz, tilt * 0.4, 0.4, tilt, 0.8);
    kit.cyl('stoneH', 0.275, 0.12, gx, ht + gy, gz, 'z', 10, tilt * 0.4, 0.4, tilt);
  }
  for (let i = 0; i < 9; i++) { const lean = (R() - 0.5) * 0.5; kit.box('logH', 0.08, 1.1, 0.08, 7.6, 0.2 + gy, -5 + i * 1.3, lean, 0, lean); }
  kit.box('logH', 0.06, 0.08, 6, 7.6, 0.6 + gy, -2.4, 0.05, 0, 0.12);
  const grp = kit.build(mats);

  /* the hall (ground floor) */
  const fx = -hw + 0.45;
  ik.box('stoneH', 0.7, 1.4, 1.9, fx, 0.7, 1.4); ik.box('ash', 0.4, 0.9, 1.0, fx + 0.17, 0.45, 1.4); ik.box('logH', 0.9, 0.1, 2.2, fx + 0.1, 1.45, 1.4);
  ik.box('stoneH', 0.6, HT - 1.4, 1.2, fx - 0.05, 1.4 + (HT - 1.4) / 2, 1.4);              // the flue, up through both floors
  ik.box('woodH', 0.06, 1.05, 0.85, fx + 0.27, 2.35, 1.4); ik.add('portrait', new THREE.PlaneGeometry(0.68, 0.88), fx + 0.31, 2.35, 1.4, 0, Math.PI / 2, 0);
  ik.box('woodH', 1.7, 0.07, 0.95, 1.2, 0.78, 0.9); for (const [a, b] of [[-0.75, -0.4], [0.75, -0.4], [-0.75, 0.4], [0.75, 0.4]]) ik.box('woodH', 0.07, 0.76, 0.07, 1.2 + a, 0.38, 0.9 + b);
  chair(ik, 'woodH', 1.2, 0, 1.7, Math.PI); chair(ik, 'woodH', 2.5, 0, 0.1, 0.9, true);
  ik.box('woodH', 1.8, 2.2, 0.4, -hw + 0.3, 1.1, -2.3, 0, Math.PI / 2, 0);
  for (let sh = 0; sh < 4; sh++) {
    ik.box('woodH', 0.36, 0.04, 1.7, -hw + 0.3, 0.25 + sh * 0.55, -2.3);
    let z = -3.15; while (z < -1.45) { const bw = 0.05 + R() * 0.06, bh = 0.25 + R() * 0.15; if (R() > 0.12) ik.box(R() > 0.5 ? 'bookA' : 'bookB', 0.22, bh, bw, -hw + 0.32, 0.27 + sh * 0.55 + bh / 2, z + bw / 2, 0, 0, R() > 0.85 ? 0.3 : 0); z += bw + 0.01; }
  }
  ik.add('rug', new THREE.PlaneGeometry(3.4, 2.2), -0.4, 0.012, 0.6, -Math.PI / 2, 0, 0);
  // a shelf nobody has dusted: a jug on its side, a cold candle, a row of books, a hand bell
  const nx = -1.4, nz = -hd + 0.24;
  ik.box('woodH', 0.8, 0.04, 0.26, nx, 1.35, nz); for (const sd of [-1, 1]) ik.box('woodH', 0.04, 0.2, 0.2, nx + sd * 0.3, 1.24, nz); for (let i = 0; i < 5; i++) ik.box(i % 2 ? 'bookA' : 'bookB', 0.035, 0.18 + (i % 3) * 0.02, 0.15, nx - 0.3 + i * 0.04, 1.46, nz, 0, 0, i === 4 ? 0.25 : 0);
  ik.cyl('jar', 0.05, 0.16, nx + 0.08, 1.42, nz, 'x', 10); ik.cyl('wax', 0.02, 0.05, nx + 0.24, 1.395, nz, 'y', 8); ik.add('brass', new THREE.SphereGeometry(0.05, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), nx + 0.34, 1.37, nz);
  ik.cyl('brass', 0.2, 0.015, 1.0, 0.82, 0.75, 'y', 24); ik.add('brass', new THREE.SphereGeometry(0.08, 12, 8), 1.55, 0.89, 1.0); ik.cyl('brass', 0.035, 0.06, 1.55, 0.98, 1.0, 'y', 10);
  // the long-case clock against the back wall (case; the moving parts are separate)
  const cz = -hd + 0.36;
  ik.box('mahog', 0.62, 0.55, 0.44, 0, 0.28, cz); ik.box('mahog', 0.48, 1.2, 0.36, 0, 1.15, cz); ik.box('mahog', 0.6, 0.62, 0.42, 0, 2.06, cz);
  ik.box('mahog', 0.68, 0.08, 0.48, 0, 2.4, cz); ik.cyl('mahog', 0.21, 0.42, 0, 2.43, cz, 'z', 16);
  for (const x of [-0.27, 0.27]) ik.cyl('brass', 0.03, 0.62, x, 2.06, cz + 0.2, 'y', 6);
  ik.add('faceT', new THREE.CircleGeometry(0.2, 32), 0, 2.06, cz + 0.215);
  ik.add('glassC', new THREE.PlaneGeometry(0.32, 0.95), 0, 1.15, cz + 0.185);
  // the stairs: sixteen steps up the right wall from the front, a banister, a railing round the stairwell
  for (let k = 1; k <= 16; k++) ik.box('floorH', 1.25, k * 0.2, 0.25, (SX + hw) / 2 + 0.02, k * 0.1, SZ1 - (k - 0.5) * 0.25, 0, 0, 0, 0.7);
  const rl = Math.hypot(SZ1 - SZ0, H1);
  ik.box('woodH', 0.07, 0.07, rl, SX, (H1 + 2.0) / 2 + 0.05, (SZ0 + SZ1) / 2, Math.atan2(H1, SZ1 - SZ0), 0, 0);
  for (let i = 0; i <= 8; i++) { const z = SZ1 - i * 0.5, top = 0.95 + (SZ1 - z) / (SZ1 - SZ0) * H1; ik.box('woodH', 0.04, top - (SZ1 - z) / (SZ1 - SZ0) * H1, 0.04, SX, (top + (SZ1 - z) / (SZ1 - SZ0) * H1) / 2, z); }
  ik.box('woodH', 0.07, 0.07, SZ1 - SZ0, SX, H1 + 1.0, (SZ0 + SZ1) / 2); ik.box('woodH', 1.3, 0.07, 0.07, (SX + hw) / 2, H1 + 1.0, SZ1);
  for (let i = 0; i <= 10; i++) ik.box('woodH', 0.035, 1.0, 0.035, SX, H1 + 0.5, SZ0 + i * 0.4);
  for (let i = 0; i <= 3; i++) ik.box('woodH', 0.035, 1.0, 0.035, SX + i * 0.43, H1 + 0.5, SZ1);
  /* the bedroom (upstairs) */
  const by = H1;
  ik.box('woodH', 1.5, 0.35, 2.1, -3.6, by + 0.35, -2.6); ik.box('linenH', 1.4, 0.16, 2.0, -3.6, by + 0.6, -2.6); ik.box('linenH', 1.45, 0.05, 1.3, -3.6, by + 0.7, -2.2, 0, 0, 0.04);
  for (const [a, b] of [[-0.72, -1.02], [0.72, -1.02], [-0.72, 1.02], [0.72, 1.02]]) ik.cyl('woodH', 0.05, 2.1, -3.6 + a, by + 1.05, -2.6 + b, 'y', 8);
  ik.box('woodH', 1.5, 1.0, 0.08, -3.6, by + 0.85, -3.62);
  for (const s of [-1, 1]) { ik.box('woodH', 1.5, 0.06, 0.06, -3.6, by + 2.1, -2.6 + s * 1.02); ik.box('woodH', 0.06, 0.06, 2.1, -3.6 + s * 0.72, by + 2.1, -2.6); }
  const cloth = new THREE.PlaneGeometry(1.4, 0.9); ik.add('clothH', cloth, -3.6, by + 1.68, -1.6, 0.25, 0, 0.08);   // torn canopy hanging down
  ik.box('woodH', 0.5, 0.6, 0.45, -2.4, by + 0.3, -3.4);
  ik.box('woodH', 1.0, 0.5, 0.55, -3.6, by + 0.25, -1.1); for (const s of [-0.3, 0.3]) ik.box('iron', 0.03, 0.52, 0.57, -3.6 + s, by + 0.26, -1.1);
  ik.box('woodH', 0.6, 2.1, 1.25, -hw + 0.35, by + 1.05, 2.8); ik.box('woodH', 0.03, 2.0, 0.6, -hw + 0.66, by + 1.05, 3.1);
  ik.box('woodH', 0.7, 1.25, 0.05, -0.8, by + 1.45, -hd + 0.12); ik.add('mirror', new THREE.PlaneGeometry(0.58, 1.12), -0.8, by + 1.45, -hd + 0.15);
  ik.add('rug', new THREE.PlaneGeometry(2.4, 1.6), -1.2, by + 0.012, 0.4, -Math.PI / 2, 0, 0.4);
  // cobwebs high in the corners, both floors
  for (const yy of [H1 - 0.22, HT - 0.02]) for (const [x, z, ry] of [[-hw, -hd, 0], [hw, -hd, -Math.PI / 2], [-hw, hd, Math.PI / 2], [hw, hd, Math.PI]]) {
    const wg = new THREE.PlaneGeometry(1.4, 1.4); wg.translate(0.7, -0.7, 0);
    ik.add('web', wg, x + (x < 0 ? 0.1 : -0.1), yy, z + (z < 0 ? 0.1 : -0.1), 0, ry + Math.PI / 4, 0);
  }
  const inner = ik.build(mats, false);

  /* moving parts */
  const P = {};
  P.pend = new THREE.Group(); P.pend.position.set(0, 1.62, cz + 0.08);
  const rod = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.8, 0.01), mats.brass); rod.position.y = -0.4;
  const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.02, 20), mats.brass); bob.rotation.x = Math.PI / 2; bob.position.y = -0.82;
  P.pend.add(rod, bob);
  const hand = (len, w) => { const hg = new THREE.BoxGeometry(w, len, 0.006); hg.translate(0, len / 2 - 0.02, 0); const m = new THREE.Mesh(hg, mats.iron); m.position.set(0, 2.06, cz + 0.225); return m; };
  P.hHour = hand(0.11, 0.018); P.hMin = hand(0.17, 0.011);
  for (let i = 0; i < 2; i++) { const wgt = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 12), mats.brass); wgt.position.set(i ? 0.12 : -0.12, 1.25 - i * 0.18, cz - 0.02); grp.add(wgt); }
  // chandelier over the hall
  P.ch = new THREE.Group(); P.ch.position.set(0, H1 - 0.2, 0.3);
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.8, 5), mats.iron); chain.position.y = -0.4;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.025, 6, 40), mats.iron); ring.rotation.x = Math.PI / 2; ring.position.y = -0.8;
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), mats.iron); hub.position.y = -0.8; P.ch.add(chain, ring, hub);
  const flames = [];
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2, x = Math.cos(a) * 0.55, z = Math.sin(a) * 0.55;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.55, 4), mats.iron); arm.position.set(x / 2, -0.8, z / 2); arm.rotation.set(0, -a, Math.PI / 2); P.ch.add(arm);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.03, 0.04, 8), mats.iron); cup.position.set(x, -0.77, z);
    const hgt = 0.08 + R() * 0.1, candle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, hgt, 8), mats.wax); candle.position.set(x, -0.75 + hgt / 2, z);
    const f = new THREE.Sprite(flameMat); f.scale.set(0.05, 0.1, 1); f.position.set(x, -0.75 + hgt + 0.045, z); f.userData.ph = R() * 10;
    P.ch.add(cup, candle, f); flames.push(f);
  }
  const webC = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), mats.web); webC.position.set(0.3, -0.45, 0); webC.rotation.y = 0.6; P.ch.add(webC);
  h.lights.push({ local: new THREE.Vector3(0, H1 - 1.0, 0.3), base: 2.4, I: 2.4, flames });
  // rocking chair by the fireplace
  P.rock = new THREE.Group(); P.rock.position.set(-3.0, 0, 0.6); P.rock.rotation.y = -Math.PI / 2 + 0.3;
  const rk = new Kit();
  for (const sd of [-0.22, 0.22]) { const tg = new THREE.TorusGeometry(1.1, 0.025, 4, 14, 0.75); tg.rotateZ(-Math.PI / 2 - 0.375); tg.rotateY(Math.PI / 2); rk.add('woodH', tg, sd, 1.1, 0); }
  rk.box('woodH', 0.5, 0.05, 0.5, 0, 0.45, 0); for (const [u, w] of [[-0.22, 0.2], [0.22, 0.2], [-0.22, -0.2], [0.22, -0.2]]) rk.box('woodH', 0.04, 0.42, 0.04, u, 0.24, w);
  for (let i = 0; i < 5; i++) rk.box('woodH', 0.05, 0.75, 0.03, -0.2 + i * 0.1, 0.85, -0.24, -0.18, 0, 0);
  rk.box('woodH', 0.52, 0.06, 0.06, 0, 1.22, -0.31);
  P.rocker = rk.build(mats, false); P.rock.add(P.rocker);
  // upstairs: the chair at the window (it will not stay put), the wardrobe door, the bedside lamp
  const tc = new Kit(); chair(tc, 'woodH', 0, 0, 0, 0); P.turnChair = tc.build(mats, false); P.turnChair.position.set(-0.2, H1, 2.8);
  P.ward = new THREE.Group(); P.ward.position.set(-hw + 0.66, H1, 2.2);
  const wl = new THREE.Mesh(boxUV(new THREE.BoxGeometry(0.03, 2.0, 0.6), 0.8), mats.woodH); wl.position.set(0, 1.05, 0.3); P.ward.add(wl);
  grp.add(lamp(h, mats, flameMat, -2.4, H1 + 0.6, -3.4, 1.4));
  // things that can fall: a book from the shelf, a candlestick from the mantel, a picture upstairs
  const fall = (obj, level, p1, r1) => { obj.userData = { p0: obj.position.clone(), r0: obj.rotation.clone(), p1: new THREE.Vector3(...p1), r1: new THREE.Euler(...r1), t: -1, level }; h.fallables.push(obj); grp.add(obj); };
  const book = new THREE.Mesh(boxUV(new THREE.BoxGeometry(0.22, 0.3, 0.07), 1), mats.bookA); book.position.set(-hw + 0.34, 1.97, -1.6); fall(book, 0, [-4.1, 0.04, -1.3], [Math.PI / 2, 0.6, 0]);
  const stick = new THREE.Group(); stick.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.25, 10), mats.brass), new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.16, 8), mats.wax));
  stick.children[0].position.y = 0.125; stick.children[1].position.y = 0.33; stick.position.set(-4.15, 1.5, 0.8); fall(stick, 0, [-3.5, 0.05, 1.0], [0, 0.4, Math.PI / 2]);
  const pic = new THREE.Group(); pic.add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.7, 0.55), mats.woodH)); const pp = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.58), mats.portrait); pp.rotation.y = -Math.PI / 2; pp.position.x = -0.03; pic.add(pp);
  pic.position.set(hw - 0.12, H1 + 1.8, 2.8); fall(pic, 1, [hw - 0.55, H1 + 0.03, 2.8], [0, 0, Math.PI / 2]);
  P.flames = flames;
  for (const o of [P.pend, P.hHour, P.hMin, P.ch, P.rock, P.turnChair, P.ward]) grp.add(o);
  grp.add(inner);
  grp.add(makeDoor(h, mats, 'doorH', -0.7, hd, 1.4, 2.28));
  grp.position.set(h.x, h.floor, h.z); grp.rotation.y = h.yaw;
  h.parts = P; h.clock = new THREE.Vector3(0, 2.0, cz);
  // floors: the hall, the porch and its steps, the sixteen stairs, the upper floor round the stairwell
  h.floors = [[-hw, hw, -hd, hd + 0.1, 0], [-3.2, 3.2, hd, pz + 1.1, -0.02]];
  h.floors.push(...stepH);
  for (let k = 1; k <= 16; k++) h.floors.push([SX + 0.05, hw, SZ1 - k * 0.25, SZ1 - (k - 1) * 0.25 + (k === 1 ? 0.05 : 0), k * 0.2]);
  h.floors.push([-hw, SX, -hd, hd, H1], [SX, hw, -hd, SZ0, H1], [SX, hw, SZ1, hd, H1]);
  // walls: x0 z0 x1 z1 half-thickness [y0 y1] (heights above the hall floor)
  const UP = [H1 - 0.4, 9], DN = [-1, H1 - 0.4];
  h.walls = [[-hw, -hd, hw, -hd, 0.09], [hw, -hd, hw, hd, 0.09], [-hw, hd, -hw, -hd, 0.09], [-hw, hd, -0.7, hd, 0.09], [0.7, hd, hw, hd, 0.09],
    [SX, -hd, SX, SZ1 - 0.25, 0.04, ...DN], [SX, SZ0, SX, SZ1, 0.04, ...UP], [SX, SZ1, hw, SZ1, 0.04, ...UP],
    [fx + 0.36, 0.45, fx + 0.36, 2.35, 0, ...DN], [-hw + 0.52, -3.2, -hw + 0.52, -1.4, 0, ...DN],
    [-2.85, -3.65, -2.85, -1.55, 0, ...UP], [-hw, -1.55, -2.85, -1.55, 0, ...UP], [-hw + 0.66, 2.15, -hw + 0.66, 3.45, 0, ...UP], [fx + 0.26, 0.8, fx + 0.26, 2.0, 0, ...UP]];
  h.posts = [[1.2, 0.9, 0.75, ...DN], [0, cz, 0.38, ...DN], [-3.0, 0.6, 0.42, ...DN], [2.5, 0.1, 0.4, ...DN], [-3, pz + 0.95, 0.14], [3, pz + 0.95, 0.14],
    [-2.4, -3.4, 0.35, ...UP], [-3.6, -1.1, 0.5, ...UP], [-0.2, 2.8, 0.35, ...UP]];
  h.rooms = [[-hw + 0.1, hw - 0.1, -hd + 0.1, hd - 0.1, -0.5, H1 - 0.05], [-hw + 0.1, hw - 0.1, -hd + 0.1, hd - 0.1, H1 - 0.05, HT]];
  h.state = { slammed: false, slamT: 0, lastHour: -1, tick: 0, kick: 0, rockT: 0, rock: 0, evT: 6, flicker: 0, wardT: 0, used: {} };
  return grp;
}

/* ---------- build ---------- */
// The stone of the houses is a photograph (Poly Haven, CC0: public/assets/town), brought up to the brightness the colours laid on it expect
let stonePics = null;
export async function loadHousePics() {
  const B = import.meta.env.BASE_URL + 'assets/town/', get = async n => createImageBitmap(await (await fetch(B + n)).blob());
  try { const [a, n] = await Promise.all([get('vstone_a.jpg'), get('vstone_n.jpg')]); const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); g.filter = 'brightness(2.5) saturate(1.25)'; g.drawImage(a, 0, 0, 1024, 1024); const t = o => { o.wrapS = o.wrapT = THREE.RepeatWrapping; o.anisotropy = 8; return o; }, m = document.createElement('canvas'); m.width = m.height = 512; m.getContext('2d').drawImage(n, 0, 0, 512, 512); stonePics = { map: t(new THREE.CanvasTexture(c)), normalMap: t(new THREE.CanvasTexture(m)) }; stonePics.map.colorSpace = THREE.SRGBColorSpace; } catch (e) { console.warn('stone pictures', e); }
}
export function buildHouses(scene) {
  const T = makeTextures(); if (stonePics) T.stone = stonePics.map;
  const std = o => new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0, ...o });
  const mats = {
    log: std({ map: T.log, color: '#8a5c3a' }), plank: std({ map: T.plank, color: '#8a6a4c' }), door: std({ map: T.plank, color: '#5a3e28' }),
    shingle: std({ map: T.shingle, color: '#7a5e48', roughness: 0.92 }), stone: std({ map: T.stone, color: '#b0aaa0' }),
    glass: std({ color: '#1a1e22', roughness: 0.12, emissive: new THREE.Color('#ffb060'), emissiveIntensity: 0, side: THREE.DoubleSide }),
    iron: std({ color: '#26221e', roughness: 0.6, metalness: 0.7 }), woodC: std({ map: T.log, color: '#7a5636' }),
    linen: std({ color: '#d8d0bc', roughness: 1 }), wool: std({ color: '#7a2e22', roughness: 1 }), jar: std({ color: '#b06a3a', roughness: 0.35, metalness: 0.85 }),
    rugC: std({ map: T.dhurrie, roughness: 1 }),
    slate: std({ map: T.slate, color: '#9a9aa0', roughness: 0.8 }), slateH: std({ map: T.slate, color: '#62645f', roughness: 0.9 }),
    blueF: std({ map: T.plank, color: '#3f7ab0' }), blueH: std({ map: T.plank, color: '#3c4e5a' }), beamH: std({ map: T.log, color: '#5e4028' }), carve: std({ map: T.log, color: '#7a4a2a' }),
    clay: std({ color: '#8a5a3a', roughness: 1 }), weave: std({ map: T.weave, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1 }),
    lime: std({ color: '#e6e2d8', roughness: 0.95 }), ochre: std({ color: '#b8622a', roughness: 0.9 }), redcloth: std({ color: '#a01e18', roughness: 1 }),
    marigold: std({ color: '#ff9a1a', roughness: 0.8 }), marigoldD: std({ color: '#6a4220', roughness: 1 }), leaf: std({ color: '#3e6a26', roughness: 0.8, side: THREE.DoubleSide }),
    tulsi: std({ side: THREE.DoubleSide, color: '#2e5a22', roughness: 0.85 }), cord: std({ color: '#8a8070', roughness: 1 }), rag: std({ color: '#7a7466', roughness: 1, side: THREE.DoubleSide }),
    f0: std({ color: '#2a5ab8', roughness: 1, side: THREE.DoubleSide }), f1: std({ color: '#e8e8e0', roughness: 1, side: THREE.DoubleSide }), f2: std({ color: '#c02a20', roughness: 1, side: THREE.DoubleSide }),
    f3: std({ color: '#2a8a3a', roughness: 1, side: THREE.DoubleSide }), f4: std({ color: '#e8c020', roughness: 1, side: THREE.DoubleSide }),
    lampGlass: std({ color: '#ffffff', roughness: 0.1, transparent: true, opacity: 0.35, emissive: new THREE.Color('#ffb060'), emissiveIntensity: 1.2 }),
    // the old house: grey, weathered, dim
    plankH: std({ map: T.plank, color: '#6a645c' }), logH: std({ map: T.log, color: '#5a524a' }), floorH: std({ map: T.plank, color: '#5a4a3c' }),
    doorH: std({ map: T.plank, color: '#3e342c' }), shingleH: std({ map: T.shingle, color: '#4a4440', roughness: 0.95 }), stoneH: std({ map: T.stone, color: '#8a8680' }),
    glassH: std({ color: '#0c0e10', roughness: 0.2, transparent: true, opacity: 0.85, side: THREE.DoubleSide }), woodH: std({ map: T.log, color: '#4a3424' }),
    mahog: std({ map: T.log, color: '#5a2a18', roughness: 0.55 }), brass: std({ color: '#b08d57', roughness: 0.35, metalness: 1 }),
    faceT: std({ map: T.face, roughness: 0.7 }), glassC: std({ color: '#202020', roughness: 0.05, transparent: true, opacity: 0.25 }),
    portrait: std({ map: T.portrait, roughness: 0.6 }), rug: std({ map: T.rug, roughness: 1 }), ash: std({ color: '#141210', roughness: 1 }),
    web: std({ map: T.web, transparent: true, alphaTest: 0.2, side: THREE.DoubleSide, depthWrite: false, roughness: 1 }),
    bookA: std({ color: '#4a2020' }), bookB: std({ color: '#25303a' }), wax: std({ color: '#e8e0cc', roughness: 0.5, emissive: new THREE.Color('#ff9a40'), emissiveIntensity: 0.15 }),
    linenH: std({ color: '#8a8478', roughness: 1 }), clothH: std({ color: '#6a6458', roughness: 1, side: THREE.DoubleSide, transparent: true, opacity: 0.8 }),
    mirror: std({ color: '#3c4042', roughness: 0.08, metalness: 1 }),   // old, tarnished
  };
  for (const k in mats) if (k !== 'glass' && k !== 'glassH' && k !== 'lampGlass') candleLit(mats[k]);
  // lit windows glow only toward the outside: from inside, the glass shows the dark beyond
  patchMaterial(mats.glass, 'glowOut', sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  if (!gl_FrontFacing) totalEmissiveRadiance = vec3(0.0);'); });
  if (stonePics) for (const k of ['stone', 'stoneH']) mats[k].normalMap = stonePics.normalMap; for (const k of ['log', 'plank', 'door', 'shingle', 'stone', 'slate', 'slateH', 'blueF', 'blueH', 'beamH', 'carve', 'lime', 'ochre', 'plankH', 'logH', 'doorH', 'shingleH', 'stoneH', 'woodC']) weathered(mats[k]); weathered(mats.glass, { panes: true });
  houses.mats = mats; houses.pics = T;
  const flameMat = new THREE.SpriteMaterial({ map: T.flame, color: new THREE.Color(3, 2.4, 1.6), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false });
  houses.flameMat = flameMat;
  for (const h of land.houses) {
    h.cos = Math.cos(h.yaw); h.sin = Math.sin(h.yaw);
    const g = h.kind === 'haunted' ? buildHaunted(h, mats, T, flameMat) : h.kind === 'home' ? buildHome(h, mats, flameMat) : buildCabin(h, mats, flameMat);
    h.cos = Math.cos(h.yaw); h.sin = Math.sin(h.yaw); h.group = g;
    scene.add(g); houses.list.push(h); g.updateMatrixWorld(true); for (const [m, w, hh, see] of PANES.splice(0)) addPane(m.premultiply(g.matrixWorld), w, hh, 0.03, see);
    h.far = farCopy(g, { at: 90 * VIEW.small });   // (core/hlod.js: 41 to 90 draws each, at any distance)
    if (h.kind === 'haunted') houses.haunted = h; if (h.kind === 'home') houses.home = h;
  }
}

/* ---------- the wanderer and the houses ---------- */
// world <-> house-local (x right, z out of the front door)
export const toLocal = (h, x, z) => { const dx = x - h.x, dz = z - h.z; return [dx * h.cos - dz * h.sin, dx * h.sin + dz * h.cos]; };
export const toWorld = (h, u, v) => [h.x + u * h.cos + v * h.sin, h.z - u * h.sin + v * h.cos];
// a flight of solid stone steps out from a porch edge (local z0, at height top) down to the real ground,
// however far it falls away; each tread is a floor. Returns the z where the flight ends.
export function flight(kit, h, mat, x, w, z0, top, fb, floors, R) {
  const RISE = 0.18, RUN = 0.32;
  let y = top, z = z0;
  for (let k = 0; k < 14; k++) {
    const [wx, wz] = toWorld(h, x, z + RUN * 0.5), g = hAt(wx, wz) - h.floor;
    if (y - g < 0.1) break;
    const ny = Math.max(g, y - RISE);
    kit.box(mat, w, ny - fb + 0.05, RUN + 0.04, x, (ny + fb) / 2, z + RUN / 2, 0, 0, R ? (R() - 0.5) * 0.03 : 0, 0.7);
    floors.push([x - w / 2, x + w / 2, z, z + RUN, ny]);
    y = ny; z += RUN;
  }
  return z;
}
function nearHouse(x, z, r) { for (const h of houses.list) { const R = Math.max(r, h.reach || 0); if (Math.abs(x - h.x) < R && Math.abs(z - h.z) < R) return h; }
  // (the town's homes stand close together: the nearest one)
  let best = null, bd = r * r; for (const L of [houses.homes, houses.shops]) for (const h of L) { const dx = x - h.x, dz = z - h.z, d = dx * dx + dz * dz; if (d < bd) { bd = d; best = h; } } return best;
}
/** the house (not a shop) whose walls stand round this point, stairs and all, or null; `out`: so much further out counts too, m */
export function indoors(x, z, y, out = 0) {
  const h = nearHouse(x, z, 16); if (!h?.rooms?.length || houses.shops.includes(h)) return null;
  const b = h.bounds ||= h.rooms.reduce((b, r) => [Math.min(b[0], r[0]), Math.max(b[1], r[1]), Math.min(b[2], r[2]), Math.max(b[3], r[3]), Math.max(b[4], r[5])], [1e9, -1e9, 1e9, -1e9, -1e9]), [u, v] = toLocal(h, x, z), ry = y - h.floor;
  return u > b[0] - out && u < b[1] + out && v > b[2] - out && v < b[3] + out && ry > -1.5 && ry < b[4] ? h : null;
}
const roomAt = (h, u, v, ry) => h.rooms.find(r => u > r[0] && u < r[1] && v > r[2] && v < r[3] && ry > r[4] && ry < r[5]);

/** the room of a house a wanderer standing at p is in, or undefined */
export const roomNow = (h, p) => { const [u, v] = toLocal(h, p.x, p.z); return roomAt(h, u, v, p.y - h.floor + 0.1); };
// between two points, how much of a house: its shell when only one of them is inside (an open door lets most of it through),
// a floor when one is upstairs. For the ears
const houseAt = p => { for (const L of [houses.list, houses.homes, houses.shops]) for (const h of L) { if (Math.abs(p.x - h.x) > 14 || Math.abs(p.z - h.z) > 14) continue; const [u, v] = toLocal(h, p.x, p.z), y = p.y - h.floor; if (h.rooms.some(r => u > r[0] - 0.2 && u < r[1] + 0.2 && v > r[2] - 0.2 && v < r[3] + 0.2 && y > r[4] - 0.3 && y < r[5] + 0.3)) return h; } return null; };
const outer = (h, d) => { const u = d.u + d.ex * d.w / 2, v = d.v + d.ez * d.w / 2, r = s => h.rooms.some(q => u - d.ez * s > q[0] && u - d.ez * s < q[1] && v + d.ex * s > q[2] && v + d.ex * s < q[3]); return !(r(0.6) && r(-0.6)); };   // (a door to the open air, not between two rooms)
export function shellBetween(a, b) {
  const A = houseAt(a), B = houseAt(b); if (A === B) return A && Math.abs(a.y - b.y) > 2.1 ? 0.45 : 0; let w = 0;
  for (const h of [A, B]) if (h) w += 0.75 - 0.5 * Math.max(0, ...h.doors.filter(d => d.outer ??= outer(h, d)).map(d => d.open)); return Math.min(1, w);
}

// the floor under a point at height y (the highest one within a step of it), or null
export function houseFloor(x, z, y) {
  const h = nearHouse(x, z, 14); if (!h) return null;
  const [u, v] = toLocal(h, x, z), ry = y - h.floor;
  let best = null;
  for (const [x0, x1, z0, z1, fy] of h.floors) {
    if (u > x0 && u < x1 && v > z0 && v < z1 && fy <= ry + (fy < 1.5 ? 1.8 : 0.7) && (best === null || fy > best)) best = fy;
  }
  return best === null ? null : h.floor + best;
}
// push a circle (radius r) out of walls, doors and furniture at its height
// (ball: for a shot, whose height p.y is. Furniture keeps people off to the ceiling, but stops a ball only as high as it stands: the eighth of a
// wall's numbers, the sixth of a post's)
export function houseCollide(p, r, ball = false) {
  const h = nearHouse(p.x, p.z, 16); if (!h) return;
  let [u, v] = toLocal(h, p.x, p.z);
  const ry = p.y - h.floor;
  const segs = h.barred ? h.walls.concat(h.barred) : h.walls.slice();
  for (const d of h.doors) if (d.open < 0.35) segs.push([d.u, d.v, d.u + d.ex * d.w, d.v + d.ez * d.w, 0.04, (d.y || -4.9) - 0.1, d.y ? 50 : h.upper || h.airy ? 2.4 : 50]);
  for (const [x0, z0, x1, z1, th = 0, y0 = -5, y1 = 50, top] of segs) {
    if (ry < y0 - 0.2 || ry > (ball ? top ?? y1 : y1)) continue;
    const ex = x1 - x0, ez = z1 - z0, l2 = ex * ex + ez * ez, t = clamp(((u - x0) * ex + (v - z0) * ez) / l2, 0, 1);
    const cx = x0 + ex * t, cz = z0 + ez * t, dx = u - cx, dz = v - cz, d = Math.hypot(dx, dz), m = r + th;
    if (d < m && d > 1e-4) { u = cx + dx / d * m; v = cz + dz / d * m; }
  }
  for (const [px, pz, pr, y0 = -5, y1 = 50, top] of h.posts) {
    if (ry < y0 - 0.2 || ry > (ball ? top ?? y1 : y1)) continue;
    const dx = u - px, dz = v - pz, d = Math.hypot(dx, dz), m = pr + r; if (d < m && d > 1e-4) { u = px + dx / d * m; v = pz + dz / d * m; }
  }
  [p.x, p.z] = toWorld(h, u, v);
}
/** the same walls, doors and posts as boxes in the world: fn({ x, z, cs, sn, hw, hd, y0, y1 }) */
export function houseNear(x, z, r, fn) {
  const h = nearHouse(x, z, 16 + r); if (!h) return; const segs = h.barred ? h.walls.concat(h.barred) : h.walls.slice(), c0 = toWorld(h, 0, 0), c1 = toWorld(h, 1, 0), ux = c1[0] - c0[0], uz = c1[1] - c0[1];
  for (const d of h.doors) if (d.open < 0.35) segs.push([d.u, d.v, d.u + d.ex * d.w, d.v + d.ez * d.w, 0.04, (d.y || -4.9) - 0.1, d.y ? 50 : 2.4]);
  for (const [a0, b0, a1, b1, th = 0, y0 = -5, y1 = 50] of segs) { const l = Math.hypot(a1 - a0, b1 - b0) || 1e-3, ex = (a1 - a0) / l, ez = (b1 - b0) / l, [mx, mz] = toWorld(h, (a0 + a1) / 2, (b0 + b1) / 2), [nx, nz] = toWorld(h, ex, ez); fn({ x: mx, z: mz, cs: nx - c0[0], sn: -(nz - c0[1]), hw: l / 2 + th, hd: Math.max(0.05, th), y0: h.floor + y0, y1: h.floor + y1 }); }
  for (const [px, pz, pr, y0 = -5, y1 = 50] of h.posts) { const [wx, wz] = toWorld(h, px, pz); fn({ x: wx, z: wz, cs: ux, sn: -uz, hw: pr, hd: pr, y0: h.floor + y0, y1: h.floor + y1 }); }
}
// (on the cottage's stairs neither floor's room will do: the well itself, both floors high, and less of the room at its foot the higher one is)
const stairRoom = (h, u, v, ry) => { const q = h.flight; if (q && (u - q.u) * q.s > 0 && v < q.hole && v > q.vt - 0.25) { const k = Math.floor(ry / q.FH + 1e-3); if (ry - k * q.FH > 0.15 && k < q.n - 1) return [-q.X, q.X, -q.Z, q.Z, -0.5, q.n * q.FH - 0.1]; } const s = h.stairs; return s && ry > 0.15 && ry < h.upper - 0.1 && u > s[0] && u < s[1] && v < s[3] ? [s[0] - 1.4, s[1] + clamp(2.6 - ry * 1.6, 0.35, 2.6), s[2], s[3] + 0.35, -0.5, h.upper + 2.6] : null; };
// indoors the camera stays in the room: it slides in along its line to the wanderer
export function houseCamera(camera, target) {
  if (houses.inside < 0.5) return;
  const h = nearHouse(target.x, target.z, 14); if (!h) return;
  const [tu, tv] = toLocal(h, target.x, target.z), room = stairRoom(h, tu, tv, target.y - h.floor - 1.5) || roomAt(h, tu, tv, target.y - h.floor); if (!room) return;
  const [cu, cv] = toLocal(h, camera.position.x, camera.position.z), m = 0.3;
  let k = 1;
  const lim = (o, d, lo, hi) => { if (o + d * k > hi && d > 0) k = Math.min(k, Math.max(0, (hi - o) / d)); if (o + d * k < lo && d < 0) k = Math.min(k, Math.max(0, (lo - o) / d)); };
  lim(tu, cu - tu, room[0] + m, room[1] - m); lim(tv, cv - tv, room[2] + m, room[3] - m);
  const ty = target.y - h.floor, dy = camera.position.y - target.y; lim(ty, dy, room[4] + 0.4, room[5] - 0.25);
  const [wx, wz] = toWorld(h, tu + (cu - tu) * k, tv + (cv - tv) * k);
  camera.position.set(wx, target.y + dy * k, wz);
  camera.lookAt(target);
}
const doorPt = d => panOf(d.grp.localToWorld(new THREE.Vector3(d.w * 0.6, 1.1, 0)));   // (where a door is heard: at the leaf)
// E: open or close the nearest door within reach
export function interact(player, direct = false) {
  const n = nearestDoor(player); if (!n) return false;
  // standing off from it: a step up to the handle first, then the hand on it (moving: it just opens)
  if (!direct && player.walkTo && player.speed < 0.3 && n.d.open < 0.1) {
    const d = n.d, sd = doorSide(n.h, d, player.pos), a = d.w - 0.3, [x, z] = toWorld(n.h, d.u + d.ex * a - d.ez * sd * 0.44, d.v + d.ez * a + d.ex * sd * 0.44), [hx, hz] = toWorld(n.h, d.u + d.ex * a, d.v + d.ez * a);
    if (Math.hypot(player.pos.x - x, player.pos.z - z) > 0.1) { player.walkTo(x, z, Math.atan2(hx - x, hz - z), () => interact(player, true)); return true; }
  }
  n.d.target = n.d.target > 0.5 ? 0 : 1; if (share.on) share.ev({ e: 'door', h: doorHouse(n.h), d: n.h.doors.indexOf(n.d), o: n.d.target }); n.d.wait = n.e < 1.5 && player.speed < 0.3 ? 0.4 : 0;   // (once the hand is on it)
  if (n.e < 1.5) houses.onTouch?.(v => n.d.grp.localToWorld(v.set(n.d.w - 0.16, 1.02, doorSide(n.h, n.d, player.pos) * 0.05)), { T: 1.1, grip: 0.6 });   // (a hand on the door as it swings)
  if (n.d.target) { if (!doorSound(false, 0.4, doorPt(n.d))) creak(0.1, 1.0, doorPt(n.d)); } else setTimeout(() => { if (!doorSound(true, 0.46, doorPt(n.d))) thud(0.25, doorPt(n.d)); }, 450);
  return true;
}
// (the houses by number, the same in everybody's game: the town's from 100)
const doorHouse = h => { const i = houses.list.indexOf(h); return i >= 0 ? i : 100 + houses.homes.indexOf(h); }, houseBy = n => n < 100 ? houses.list[n] : houses.homes[n - 100];
/** a door that a friend opened or shut; quiet: it was so before you came */
export function doorIs(hi, di, open, quiet) { const d = houseBy(hi)?.doors[di], to = open ? 1 : 0; if (!d || d.target === to) return; d.target = to; d.wait = 0; if (quiet) return; if (to) { if (!doorSound(false, 0.4, doorPt(d))) creak(0.1, 1.0, doorPt(d)); } else setTimeout(() => { if (!doorSound(true, 0.46, doorPt(d))) thud(0.25, doorPt(d)); }, 450); }
export const doorsOpen = () => { const o = []; for (const L of [houses.list, houses.homes]) for (const h of L) h.doors.forEach((d, i) => { if (d.target > 0.5) o.push([doorHouse(h), i]); }); return o; };
/** exactly these stand open */
export function doorsAre(l) { const on = new Set(l.map(([h, d]) => h + ':' + d)); for (const L of [houses.list, houses.homes]) for (const h of L) h.doors.forEach((d, i) => doorIs(doorHouse(h), i, on.has(doorHouse(h) + ':' + i), true)); }
// which side of a door somebody stands: 1 its front, -1 the side it swings to
const doorSide = (h, d, p) => { const [u, v] = toLocal(h, p.x, p.z); return (v - d.v) * d.ex - (u - d.u) * d.ez < 0 ? -1 : 1; };
function nearestDoor(player) {
  const h = nearHouse(player.pos.x, player.pos.z, 16); if (!h) return null;
  const [u, v] = toLocal(h, player.pos.x, player.pos.z);
  const ry = player.pos.y - h.floor;
  let best = null;
  for (const d of h.doors) { if (Math.abs(ry - (d.y || 0)) > 1.6) continue; const mu = d.u + d.ex * d.w / 2, mv = d.v + d.ez * d.w / 2, e = Math.hypot(u - mu, v - mv), [wx, wz] = toWorld(h, mu, mv); if (e < 2.0 && (!best || e < best.e) && inView(wx, wz)) best = { d, e, h }; }
  return best;
}

const _v = new THREE.Vector3(), _r = new THREE.Vector3();
// where a sound is, for the panner (audio/ambience.js, out)
const panOf = p => ({ x: p.x, y: p.y, z: p.z });
const worldOf = (h, u, y, v) => { const [x, z] = toWorld(h, u, v); return new THREE.Vector3(x, h.floor + y, z); };

export function updateHouses(dt, t, player, camera, scene) {
  if (!houses.list.length) return;
  // cabin windows glow from dusk; the wood shines a little when wet
  houses.mats.glass.emissiveIntensity = sm(0.05, 0.6, sky.night + (1 - sky.day) * 0.4) * 2.2;
  for (const k of ['log', 'plank', 'slate', 'stoneW', 'stone', 'slateH', 'plankH', 'stoneH', 'logH']) houses.mats[k].roughness = 0.9 - 0.45 * weather.wet;
  for (const h of houses.list) h.far.update(Math.hypot(h.x - camera.position.x, h.z - camera.position.z));
  // doors swing toward where they were told to go
  for (const L of [houses.list, houses.homes]) for (const h of L) for (const d of h.doors) {
    if (d.wait > 0) { d.wait -= dt; continue; }
    const sp = d.slam > 0 ? 9 : 2.2; if (d.slam > 0) d.slam -= dt;
    d.open += (d.target - d.open) * Math.min(1, dt * sp); d.grp.rotation.y = d.ry + d.open * 1.55;
  }
  const nd = nearestDoor(player);
  houses.prompt = nd ? (nd.d.target > 0.5 ? 'Close the door' : 'Open the door') : '';
  // inside any house: the sky's light hardly reaches in
  const near = nearHouse(player.pos.x, player.pos.z, 14);
  let inside = false;
  if (near) { const [u, v] = toLocal(near, player.pos.x, player.pos.z); inside = !!roomAt(near, u, v, player.pos.y - near.floor + 0.1); }
  houses.hall = inside && near === houses.haunted;
  houses.inside += ((inside ? 1 : 0) - houses.inside) * Math.min(1, dt * 2);
  wetFolk.value = weather.wet * (1 - houses.inside);
  scene.environmentIntensity = 1 - (near && (near === houses.home || near.airy) ? 0.5 : 0.75) * houses.inside;   // (the cottage has good windows)
  if (houses.haunted) updateHaunted(houses.haunted, dt, t, player, camera, inside && near === houses.haunted);
  // lamps: flicker; the two nearest to the wanderer light the house materials
  const cand = [];
  for (const L of [houses.list, houses.homes, houses.shops]) for (const h of L) {
    if (!h.group || h.group.visible === false && h.airy) continue;
    if (Math.abs(player.pos.x - h.x) > 45 || Math.abs(player.pos.z - h.z) > 45) continue;
    for (const L of h.lights) {
      let fl = 0;
      for (const f of L.flames) { const k = 0.8 + 0.2 * Math.sin(t * 13 + f.userData.ph) * Math.sin(t * 7.3 + f.userData.ph * 2); f.scale.y = (f.userData.sy ||= f.scale.y) * k; fl += k; }
      L.I = L.base * (L.flames.length ? fl / L.flames.length : 1) * (h.dim ?? 1);
      const w = h.group.localToWorld(_v.copy(L.local)); cand.push([w.distanceTo(player.pos), w.clone(), L.I]);
    }
  }
  for (const L of houses.more ? houses.lamps.concat(houses.more) : houses.lamps) cand.push([L.at.distanceTo(player.pos), L.at.clone(), L.I * (0.95 + 0.05 * Math.sin(t * 9 + L.at.x))]);
  cand.sort((a, b) => a[0] - b[0]);
  for (let i = 0; i < 2; i++) {
    const c = cand[i];
    lampU.uLI.value[i] = c ? c[2] : 0;
    if (c) lampU.uLPos.value[i].copy(c[1]).applyMatrix4(camera.matrixWorldInverse);
  }
}

/* the old house is not still */
const EV_DOWN = ['steps', 'steps', 'fall', 'whisper', 'knock', 'skitter', 'flicker', 'rock', 'turn'];
const EV_UP = ['steps', 'fall', 'whisper', 'knock', 'skitter', 'flicker', 'wardrobe', 'slamBelow'];
const rnd = (a, b) => a + Math.random() * (b - a);
function hauntEvent(h, s, upper, camera) {
  const P = h.parts, list = upper ? EV_UP : EV_DOWN, pan = p => panOf(p, camera);
  for (let tries = 0; tries < 8; tries++) {
    const ev = list[Math.random() * list.length | 0];
    if (s.used[ev]) continue;
    switch (ev) {
      case 'steps': stepsElsewhere(3 + (Math.random() * 5 | 0), 0.3, pan(worldOf(h, rnd(-4, 3), 0, rnd(-3, 3))), upper ? 450 : 650); return;
      case 'fall': { const f = h.fallables.find(m => m.userData.t < 0 && m.userData.level === (upper ? 1 : 0)); if (!f) continue; f.userData.t = 0; return; }
      case 'whisper': whisper(0.07, pan(worldOf(h, rnd(-3, 3), 1.6, rnd(-3, 3)))); return;
      case 'knock': knock(2 + (Math.random() * 3 | 0), 0.3, pan(worldOf(h, rnd(-4, 4), 0, -HD / 2))); return;
      case 'skitter': skitter(0.06, pan(worldOf(h, rnd(-4, 4), 0, rnd(-3, 3)))); return;
      case 'flicker': s.flicker = 1.4 + Math.random(); return;
      case 'rock': s.rockT = 25; creak(0.05, 0.6, pan(worldOf(h, -3, 0, 0.6))); return;
      // while you are downstairs, the chair upstairs turns round to face the stairs
      case 'turn': P.turnChair.rotation.y = -2.3; s.used.turn = true; stepsElsewhere(2, 0.2, pan(worldOf(h, 0, 0, 2.8)), 450); return;
      case 'wardrobe': s.wardT = 0.001; s.used.wardrobe = true; creak(0.12, 2.6, pan(worldOf(h, -4.3, H1, 2.5))); return;
      case 'slamBelow': { const d = h.doors[0]; if (d.open < 0.3) continue; d.target = 0; d.slam = 0.4; slam(0.6, doorPt(d)); return; }
    }
  }
}
function updateHaunted(h, dt, t, player, camera, inside) {
  const s = h.state, P = h.parts;
  const [u, v] = toLocal(h, player.pos.x, player.pos.z), dist = Math.hypot(player.pos.x - h.x, player.pos.z - h.z);
  const ry = player.pos.y - h.floor, upper = ry > H1 - 0.6;
  hauntLevel(inside ? 0.5 : sm(40, 12, dist) * 0.15);
  // the clock: a two-second pendulum, hands at the time of day; its tick fills the hall and
  // grows as you come near it (quieter through the floor upstairs); it strikes the hours
  P.pend.rotation.z = 0.16 * Math.sin(t * Math.PI);
  const tick = Math.floor(t), clockW = h.group.localToWorld(_v.copy(h.clock)), dc = clockW.distanceTo(camera.position);
  if (tick !== s.tick) {
    s.tick = tick;
    if (dc < 20) clockTick(0.2, tick % 2, panOf(clockW));
  }
  P.hHour.rotation.z = -(sky.tod % 12) / 12 * Math.PI * 2; P.hMin.rotation.z = -(sky.tod % 1) * Math.PI * 2;
  const hour = Math.floor(sky.tod);
  if (s.lastHour >= 0 && hour !== s.lastHour && dist < 40) clockStrike(hour % 12 || 12, 1, panOf(h.group.localToWorld(_v.copy(h.clock))));
  s.lastHour = hour;
  // once you are well into the hall, the front door slams behind you, and the clock strikes
  const door = h.doors[0];
  if (inside && !upper && v < HD / 2 - 3 && !s.slammed) {
    s.slammed = true; s.kick = 1; s.flicker = 0.8;
    if (door.open > 0.2) { door.target = 0; door.slam = 0.4; slam(0.9, doorPt(door)); }
    setTimeout(() => clockStrike(hour % 12 || 12, 1, panOf(h.group.localToWorld(_v.copy(h.clock)))), 1400);
  }
  // other things happen while you are inside, every so often
  if (inside) { s.evT -= dt; if (s.evT <= 0) { hauntEvent(h, s, upper, camera); s.evT = rnd(9, 22); } }
  // the chandelier sways; a slam sets it swinging; candles gutter now and then
  s.kick *= Math.exp(-dt * 0.6);
  P.ch.rotation.z = 0.025 * Math.sin(t * 0.8) + s.kick * 0.12 * Math.sin(t * 2.6);
  P.ch.rotation.x = 0.02 * Math.sin(t * 0.63 + 1) + s.kick * 0.06 * Math.cos(t * 2.3);
  s.flicker -= dt;
  h.dim = s.flicker > 0 ? 0.1 + 0.4 * Math.random() * Math.random() : 1;
  // the rocking chair rocks when you are near it, or when it feels like it
  const nearChair = inside && !upper && Math.hypot(u + 3.0, v - 0.6) < 3.5;
  s.rockT -= dt;
  const want = nearChair || s.rockT > 0 ? 1 : 0;
  s.rock += (want - s.rock) * Math.min(1, dt * (want ? 0.8 : 0.15));
  P.rocker.rotation.x = 0.13 * s.rock * Math.sin(t * 1.9);
  if (want && Math.random() < dt * 0.4) creak(0.04, 0.5, panOf(worldOf(h, -3, 0.5, 0.6), camera));
  // the wardrobe door, once it starts, creeps open
  if (s.wardT > 0) { s.wardT += dt; P.ward.rotation.y = Math.min(1.3, s.wardT * 0.3); }
  // things falling: they drop, turn over and hit the floor
  for (const f of h.fallables) {
    const U = f.userData; if (U.t < 0) continue;
    const prevT = U.t; U.t += dt;
    const T = Math.sqrt(2 * Math.max(0.05, U.p0.y - U.p1.y) / 9.8), k = Math.min(1, U.t / T);
    f.position.set(lerp(U.p0.x, U.p1.x, k), Math.max(U.p1.y, U.p0.y - 4.9 * U.t * U.t), lerp(U.p0.z, U.p1.z, k));
    f.rotation.set(lerp(U.r0.x, U.r1.x, k), lerp(U.r0.y, U.r1.y, k), lerp(U.r0.z, U.r1.z, k));
    if (prevT < T && U.t >= T) thud(0.5, panOf(f.getWorldPosition(_v)));
  }
  // when you have gone well away, the house quietly puts itself back
  if (!inside && dist > 60 && s.slammed) {
    s.slammed = false; s.used = {}; s.wardT = 0; P.ward.rotation.y = 0; P.turnChair.rotation.y = 0; s.evT = 6;
    for (const f of h.fallables) { const U = f.userData; U.t = -1; f.position.copy(U.p0); f.rotation.copy(U.r0); }
  }
}
