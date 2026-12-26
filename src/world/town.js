// The hill country, as it is in the Kumaon hills: a narrow tarmac road climbing in hairpins with
// white and black parapets on the valley side and dry-stone walls on the hill side, yellow-topped
// milestones, electric poles with sagging wires; Nainital, a small hill town of plastered
// houses in pastel colours with tin roofs, flat concrete tops and black water tanks, shops with
// shutters and painted boards, a stone temple and a square that looks out over the lake;
// Sankri, the stone-and-slate road-head village where the trek starts; and along the treks,
// tin-roofed stalls selling noodles and tea, up to a summit shrine and a viewpoint.
// Where everything stands was laid out with the ground (scripts/hills.mjs, world.meta.hills).
// Geometry is merged per material and per area, with vertex colours, so the whole of it is a few
// draw calls; the small details of an area are drawn only near it.
import { BEDS } from './beds.js';
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, rng, sm, lerp } from '../core/math.js';
import { hAt } from './data.js';
import { land } from './landscape.js';
import { MASSIF, LAKE, LL, HILL, hillLakeD } from './layout.js';
import { pathAt } from './landscape.js';
import { sky } from './sky.js';
import { templeBell } from '../audio/ambience.js';
import { SHOP_KINDS, NAINITAL_SHOPS, SANKRI_SHOPS, MEGHTAL_SHOPS } from './shopData.js';
import { inView } from '../core/facing.js';
import { VIEW, LOAD } from '../core/viewdist.js';
import { patchMaterial } from './textures.js';
import { weld } from '../core/weld.js';
import { oldHouse, oldTapri, trekBoard, isOld, oldAt } from './heritage.js';

export const town = { prompt: '', group: new THREE.Group(), cells: [], stalls: [], bells: [], seats: [], treks: [], shops: [], lamps: [], chowk: null, trailhead: null, onToast: null };
const ELEV = 1340;   // the height the HUD shows for y = 0

/* ---------- sign atlas: every board, milestone and painted word on one texture ---------- */
const AC = 4, AR = 32, CW = 512, CH = 128;
const atlas = { canvas: null, g: null, n: 0, tex: null };
function atlasInit() { atlas.canvas = document.createElement('canvas'); atlas.canvas.width = AC * CW; atlas.canvas.height = AR * CH; atlas.g = atlas.canvas.getContext('2d'); atlas.n = 0; }
// draws a sign into the next cell and returns its UV rectangle [u0, v0, u1, v1]
function sign(lines, { bg = '#f2efe6', fg = '#1a1a1a', border = null, font = 'Manrope, sans-serif', weight = 800, paint = null } = {}) {
  const i = atlas.n++ % (AC * AR), cx = (i % AC) * CW, cy = Math.floor(i / AC) * CH, g = atlas.g;
  g.save(); g.translate(cx, cy);
  g.fillStyle = bg; g.fillRect(0, 0, CW, CH);
  if (border) { g.strokeStyle = border; g.lineWidth = 10; g.strokeRect(8, 8, CW - 16, CH - 16); }
  if (paint) paint(g, CW, CH);
  else {
    const n = lines.length, size = n === 1 ? 62 : n === 2 ? 46 : 34;
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((t, k) => { let s = k === 0 ? size : size * 0.8; g.font = `${k === 0 ? weight : 600} ${s}px ${font}`; while (g.measureText(t).width > CW - 40 && s > 12) { s -= 2; g.font = `${k === 0 ? weight : 600} ${s}px ${font}`; } g.fillText(t, CW / 2, CH / 2 + (k - (n - 1) / 2) * size * 1.02); });
  }
  // a little weather on every board
  for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(80,70,50,${Math.random() * 0.08})`; g.fillRect(Math.random() * CW, Math.random() * CH, 2 + Math.random() * 12, 2 + Math.random() * 6); }
  g.restore();
  return [cx / (AC * CW), 1 - (cy + CH) / (AR * CH), (cx + CW) / (AC * CW), 1 - cy / (AR * CH)];
}

/* ---------- geometry kit: parts gathered per material with vertex colours, merged once ---------- */
const COL = new Map(); const col = c => { if (!COL.has(c)) COL.set(c, new THREE.Color(c)); return COL.get(c); };
class VKit {
  constructor() { this.parts = {}; }
  add(mat, geo, m, c) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.applyMatrix4(m);
    // (one draw for everything solid: each part carries its own picture, roughness, metalness and glow: see MERGE)
    const mg = MERGE[mat], cc = mg?.col ? col(mg.col) : col(c), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = cc.r; a[i * 3 + 1] = cc.g; a[i * 3 + 2] = cc.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    if (mg) {
      const sf = new Uint8Array(n * 4), r = mg.r * 255 | 0, mt = mg.m * 255 | 0, ly = mg.pic ? PICS.indexOf(mg.pic) + 1 : 0, gl = mg.glow || 0;
      for (let i = 0; i < n * 4; i += 4) { sf[i] = r; sf[i + 1] = mt; sf[i + 2] = ly; sf[i + 3] = gl; }
      g.setAttribute('surf', new THREE.BufferAttribute(sf, 4)); mat = mg.to;
    }
    (this.parts[mat] ||= []).push(g);
  }
  build(mats, shadow) {
    const grp = new THREE.Group();
    for (const [k, list] of Object.entries(this.parts)) {
      const m = new THREE.Mesh(weld(mergeGeometries(list)), mats[k]); m.name = 'houses';
      m.castShadow = shadow && !NO_SHADOW.has(k); m.userData.noShadow = !m.castShadow; m.receiveShadow = true; grp.add(m);
      for (const g of list) g.dispose();
    }
    return grp;
  }
}
const NO_SHADOW = new Set(['sign', 'paint']);
/* Every solid material of the town drawn as one: the pictures (plaster, stone, tin...) are the layers of one texture
   array, and each part says which it wears. Measured in Nainital on Medium before this: 345 draws a frame for the town,
   one for each material in each block, and again in every shadow cascade. `to`: seen from outside only, or from both
   sides. glow: 1 a lit window, 2 a lamp. */
const PICS = ['plaster', 'stone', 'tin', 'slate', 'wood', 'concrete', 'vstone', 'lime', 'shutter', 'brick'];
// The photographs carry their own shade: wood reflected 5% of the light and stone 11% before the part's own colour was even
// laid on, so walls and benches out of the sun were black. Each is brought to about 40% (plain white and lime: more), so
// the colour given with a part is the colour it has.
const LIFT = [1, 1.25, 3.4, 2.6, 3.6, 6, 1.8, 4, 1.4, 2, 3];
const pic = (name, r, m = 0, to = 'solid') => ({ to, pic: name, r, m });
const MERGE = {
  plaster: pic('plaster', 0.94), stone: pic('stone', 0.92), stoneD: pic('stone', 0.92, 0, 'both'), tin: pic('tin', 0.55, 0.25), slate: pic('slate', 0.82), wood: pic('wood', 0.85),
  concrete: pic('concrete', 0.92), vstone: pic('vstone', 0.95), lime: pic('lime', 0.96), shutter: pic('shutter', 0.5, 0.3), brick: pic('brick', 0.9),
  metal: { to: 'solid', r: 0.5, m: 0.6 }, brass: { to: 'solid', r: 0.35, m: 1 }, plastic: { to: 'solid', r: 0.45, m: 0 },
  leaf: { to: 'solid', r: 0.8, m: 0 }, wire: { to: 'solid', r: 0.6, m: 0 },
  boat: { to: 'both', r: 0.55, m: 0 }, cloth: { to: 'both', r: 1, m: 0 },
  glass: { to: 'solid', r: 0.1, m: 0, col: '#1a1e22' }, glassLit: { to: 'solid', r: 0.15, m: 0, col: '#1a1e22', glow: 1 },
  bulb: { to: 'solid', r: 0.5, m: 0, col: '#e8e8e8', glow: 2 },
};
function townMaterial(o, U, relief) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
  patchMaterial(mat, 'town-one' + (relief ? 'n' : ''), sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'attribute vec4 surf; varying vec2 vTUv; varying vec2 vRM; flat varying vec2 vLG;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvTUv = uv; vRM = surf.xy / 255.0; vLG = surf.zw;');
    sh.fragmentShader = `uniform float uGlow; uniform highp sampler2DArray tTown; uniform highp sampler2DArray tTownN; varying vec2 vTUv; varying vec2 vRM; flat varying vec2 vLG;
` + sh.fragmentShader
      .replace('#include <map_fragment>', `{ const float LIFT[11] = float[11](${LIFT.map(v => v.toFixed(2)).join()}); diffuseColor.rgb *= min(vec3(1.0), texture(tTown, vec3(vTUv, vLG.x)).rgb * LIFT[int(vLG.x + 0.5)]); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vRM.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vRM.y;')
      .replace('#include <normal_fragment_maps>', relief ? `{
        vec3 mapN = texture(tTownN, vec3(vTUv, vLG.x)).xyz * 2.0 - 1.0, q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition);
        vec2 st0 = dFdx(vTUv), st1 = dFdy(vTUv); vec3 q1p = cross(q1, normal), q0p = cross(normal, q0);
        vec3 T = q1p * st0.x + q0p * st1.x, B = q1p * st0.y + q0p * st1.y; float det = max(dot(T, T), dot(B, B)), k = det == 0.0 ? 0.0 : inversesqrt(det) * faceDirection;
        normal = normalize(T * k * mapN.x + B * k * mapN.y + normal * mapN.z); }` : '')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += (vLG.y > 1.5 ? vec3(1.0, 0.686, 0.352) * 8.0 : vLG.y > 0.5 ? vec3(1.0, 0.479, 0.138) * 4.5 : vec3(0.0)) * uGlow;');
  });
  return mat;
}
// The array is filled on the graphics chip, a layer at a time (no copy of 40 MB kept in the page); layer 0 is plain
// white and flat, for what has no picture. Again after a lost graphics context.
async function fillPictures(renderer, U, relief) {
  const TB = import.meta.env.BASE_URL + 'assets/town/', opt = { imageOrientation: 'flipY', colorSpaceConversion: 'none', premultiplyAlpha: 'none' };
  const flat = (s, c) => { const o = new OffscreenCanvas(s, s), g = o.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, s, s); return createImageBitmap(o); };
  const one = async (arr, s, suffix, blank) => {
    const get = async n => { const b = await (await fetch(TB + n + suffix)).blob(); return createImageBitmap(b, { ...opt, resizeWidth: s, resizeHeight: s, resizeQuality: 'high' }); };
    const maps = await Promise.all([flat(s, blank), ...PICS.map(get)]);
    renderer.initTexture(arr); arr.generateMipmaps = false;   // (made with room for its smaller copies first)
    maps.forEach((im, i) => {
      if (i === maps.length - 1) arr.generateMipmaps = true;   // (its smaller copies once, after the last layer)
      const t = new THREE.Texture(im); t.flipY = false; t.generateMipmaps = false; t.colorSpace = arr.colorSpace;
      renderer.copyTextureToTexture(t, arr, null, new THREE.Vector3(0, 0, i)); t.dispose(); im.close();
    });
  };
  await Promise.all([one(U.tTown.value, U.tTown.value.image.width, '_a.jpg', '#ffffff'), relief && one(U.tTownN.value, U.tTownN.value.image.width, '_n.jpg', '#8080ff')]);
}
function boxUV(g, s) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    if (ax > 0.5) uv.setXY(i, p.getZ(i) * s, p.getY(i) * s); else if (ay > 0.5) uv.setXY(i, p.getX(i) * s, p.getZ(i) * s); else uv.setXY(i, p.getX(i) * s, p.getY(i) * s);
  }
  return g;
}

// areas: geometry is gathered per area (about 220 m square) so far areas can be culled and their
// small details hidden. `K` is the current kit set and `F` the current frame (local -> world).
const AREA = 220, areas = new Map();
let K = null, F = new THREE.Matrix4();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1);
// (Part B, draw calls: the buildings themselves, drawn out to a kilometre, are merged over 2 x 2 areas, so there are
// about a quarter as many of their draws, in the view and in every shadow cascade; small details stay per area)
const blocks = new Map(), BLOCK = AREA * 2;
function areaAt(x, z) {
  const k = Math.floor(x / AREA) + ',' + Math.floor(z / AREA);
  if (!areas.has(k)) {
    const bk = Math.floor(x / BLOCK) + ',' + Math.floor(z / BLOCK);
    if (!blocks.has(bk)) blocks.set(bk, { kit: new VKit(), cx: (Math.floor(x / BLOCK) + 0.5) * BLOCK, cz: (Math.floor(z / BLOCK) + 0.5) * BLOCK });
    areas.set(k, { base: blocks.get(bk).kit, detail: new VKit(), cx: (Math.floor(x / AREA) + 0.5) * AREA, cz: (Math.floor(z / AREA) + 0.5) * AREA });
  }
  return areas.get(k);
}
const _pos = new THREE.Vector3(), _Y = new THREE.Vector3(0, 1, 0);
function frame(x, y, z, yaw) { K = areaAt(x, z); F.compose(_pos.set(x, y, z), _q.setFromAxisAngle(_Y, yaw), _one); }
const L = (x, y, z, rx = 0, ry = 0, rz = 0) => { _e.set(rx, ry, rz, 'YXZ'); _m.compose(_v.set(x, y, z), _q.setFromEuler(_e), _one); return _m.premultiply(F); };
// a box in the current frame; detail = drawn only near
let DRAWN = null;   // (the animation lab asks for every box and post as drawn, to measure how far a body goes into them)
function box(mat, c, w, h, d, x, y, z, ry = 0, rx = 0, rz = 0, s = 0.5, detail = true) { DRAWN?.push({ m: L(x, y, z, rx, ry, rz).clone(), h: [w / 2, h / 2, d / 2] }); if (mat === 'glassLit' || mat === 'bulb') detail = false;   // (lit windows and lamps: seen from far off at night)
  (detail ? K.detail : K.base).add(mat, boxUV(new THREE.BoxGeometry(w, h, d), s), L(x, y, z, rx, ry, rz), c); }
const bbox = (mat, c, w, h, d, x, y, z, ry = 0, rx = 0, rz = 0, s = 0.5) => box(mat, c, w, h, d, x, y, z, ry, rx, rz, s, false);
function cyl(mat, c, r0, r1, h, x, y, z, seg = 10, detail = true, rx = 0, rz = 0) {
  DRAWN?.push({ m: L(x, y, z, rx, 0, rz).clone(), h: [Math.min(r0, r1) * 0.8, h / 2, Math.min(r0, r1) * 0.8] });
  const g = new THREE.CylinderGeometry(r1, r0, h, seg, 1);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.PI * (r0 + r1), uv.getY(i) * h * 0.5);
  (detail ? K.detail : K.base).add(mat, g, L(x, y, z, rx, 0, rz), c);
}
// a rod from a to b (world points), for wires, rails and prongs
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
function rodW(mat, c, a, b, r, seg = 4) {
  _a.subVectors(b, a); const len = _a.length(); if (len < 1e-3) return;
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1, true);
  _q.setFromUnitVectors(_up, _a.normalize()); _m.compose(_b.addVectors(a, b).multiplyScalar(0.5), _q, _one);
  areaAt(a.x, a.z).detail.add(mat, g, _m, c);
}
// a sign board: a plane with its UV rectangle on the atlas, facing +z in the frame
function board(uv, w, h, x, y, z, ry = 0, rx = 0, detail = true) {
  const g = new THREE.PlaneGeometry(w, h), a = g.attributes.uv;
  for (let i = 0; i < a.count; i++) a.setXY(i, lerp(uv[0], uv[2], a.getX(i)), lerp(uv[1], uv[3], a.getY(i)));
  (detail ? K.detail : K.base).add('sign', g, L(x, y, z, rx, ry), '#ffffff');
}
// a triangle gable in the frame's x = const plane... here: a gable end across x at z, rising over width w
function gable(mat, c, w, rise, x, y, z, ry = 0) {
  const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(0, rise); sh.closePath();
  const g = new THREE.ShapeGeometry(sh), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.5, uv.getY(i) * 0.5);
  K.base.add(mat, g, L(x, y, z, 0, ry), c);
}

/* ---------- colliders: turned boxes, in a grid ---------- */
const COLL = new Map(), CG = 16;
const SOLIDS = [];
// (noVault: a thing nobody would go over: a tent, a parked jeep; Space at it does nothing but jump)
// (top: where its drawn top really is, for a hand to go on, when it blocks higher than that: a parapet stops a body up
// to 1.2 m, so a jump cannot clear it into the valley, but its concrete is at 0.55)
// (stand: its top can be stood on once climbed: a wall, a bench, a roof. Not a rail or a post (too thin), not a
// thing that blocks higher than it is drawn (a parapet over the valley), not a building's box (drawn far higher))
function solid(x, z, yaw, hw, hd, y0 = -1e3, y1 = 1e3, noVault = false, top = y1, stand = true) {
  const o = { x, z, cs: Math.cos(yaw), sn: Math.sin(yaw), hw, hd, y0, y1, noVault, top, stand: stand && !noVault && top >= y1 - 0.05 && Math.min(hw, hd) >= 0.1 && top < 900 }, r = Math.hypot(hw, hd) + 0.8;
  SOLIDS.push(o); o.tilt = 0;
  for (let a = Math.floor((x - r) / CG); a <= Math.floor((x + r) / CG); a++) for (let b = Math.floor((z - r) / CG); b <= Math.floor((z + r) / CG); b++) { const k = a + ',' + b; if (!COLL.has(k)) COLL.set(k, []); COLL.get(k).push(o); }
  return o;
}
// (tilt: a top that slopes, a stall's tin roof: rise per metre along the box's own z)
const topAt = (o, v) => o.tilt ? o.top + clamp(v, -o.hd, o.hd) * o.tilt : o.top;
// a bench: the seat, that can be stood on, and its back, that cannot (the two were one block as high as the back,
// or nothing at all, so a body went through some benches and stood in the air over others). vb: where the back is.
function seatSolid(u, v, hw, hd, top, vb = null, topB = 0, hb = 0.05) {
  const y = F.elements[13]; solidL(u, v, hw, hd, 0, y - 1, y + top);
  if (vb != null) solidL(u, vb, hw, hb, 0, y - 1, y + topB, false, undefined, false);
}
// (a thing set down by another file, a stall's chairs: its box, as measured)
export function propSolid(x, z, yaw, hw, hd, y, top, noVault = false) { solid(x, z, yaw, hw, hd, y - 1, top, noVault, top, false); }
const postL = (u, v, h, r = 0.06) => { const y = F.elements[13]; solidL(u, v, r, r, 0, y - 1, y + h, true); };
// in the frame: a solid box at local (u, v), size hw x hd
// a street lamp at local (u, y, v) in the current frame: for the night lights (pools on the ground, real lights near you)
function lampAt(u, y, v, k = 1) { const e = F.elements; town.lamps.push([e[12] + u * e[0] + v * e[8], e[13] + y, e[14] + u * e[2] + v * e[10], k]); }   // (k: its share of a street lamp's light)
function solidL(u, v, hw, hd, yawL = 0, y0, y1, noVault, top, stand) { const e = F.elements, x = e[12] + u * e[0] + v * e[8], z = e[14] + u * e[2] + v * e[10]; return solid(x, z, Math.atan2(e[8], e[10]) + yawL, hw, hd, y0, y1, noVault, top ?? y1, stand); }
export function townCollide(p, r) {
  const l = COLL.get(Math.floor(p.x / CG) + ',' + Math.floor(p.z / CG)); if (!l) return;
  for (const o of l) {
    if (p.y < o.y0 - 0.3 || p.y > o.y1) continue;
    const dx = p.x - o.x, dz = p.z - o.z, u = dx * o.cs - dz * o.sn, v = dx * o.sn + dz * o.cs;
    if (o.stand && p.y >= topAt(o, v) - (o.step || 0.05)) continue;   // (on top of it: not in the way)
    const cu = clamp(u, -o.hw, o.hw), cv = clamp(v, -o.hd, o.hd), ex = u - cu, ez = v - cv, d = Math.hypot(ex, ez);
    let nu = u, nv = v;
    if (d > 1e-4) { if (d >= r) continue; nu = cu + ex / d * r; nv = cv + ez / d * r; }
    else { const px = o.hw - Math.abs(u), pz = o.hd - Math.abs(v); if (px < pz) nu = Math.sign(u || 1) * (o.hw + r); else nv = Math.sign(v || 1) * (o.hd + r); }
    p.x = o.x + nu * o.cs + nv * o.sn; p.z = o.z - nu * o.sn + nv * o.cs;
  }
}
// is a ball of radius r at (x, y, z) inside something big enough to hide the view? (for the camera: not posts, rails or poles)
let tiK = null, tiA = 0, tiB = 0;
export function townInside(x, y, z, r) {
  const a = Math.floor(x / CG), b = Math.floor(z / CG);
  if (tiK === null || a !== tiA || b !== tiB) { tiA = a; tiB = b; tiK = COLL.get(a + ',' + b) || 0; }
  if (tiK) for (const o of tiK) {
    if (o.hw < 0.2 && o.hd < 0.2 || y < o.y0 - r) continue;
    const dx = x - o.x, dz = z - o.z, u = dx * o.cs - dz * o.sn, v = dx * o.sn + dz * o.cs;
    if (Math.abs(u) < o.hw + r && Math.abs(v) < o.hd + r && y < topAt(o, v) + r) return true;
  }
  return false;
}
// Something to vault or climb over, straight ahead of feet at (x, y, z) going (dx, dz): looks along the way for the
// first wall, rail or fence standing at body height. Returns { top, enter, exit } (top: its height; enter, exit:
// how far ahead it starts and ends), or null if nothing is there within `far` metres.
export function townVaultScan(x, z, y, dx, dz, far = 2.4, reach = 1.0) {
  let enter = -1, top = -1e9;
  for (let s = 0.15; s <= far; s += 0.05) {
    const px = x + dx * s, pz = z + dz * s, l = COLL.get(Math.floor(px / CG) + ',' + Math.floor(pz / CG));
    let inside = false;
    if (l) for (const o of l) {
      if (o.y1 < y + 0.3 || o.y0 > y + 1.0) continue;   // (not in the way of a body: under the knee, or overhead)
      const ex = px - o.x, ez = pz - o.z, u = ex * o.cs - ez * o.sn, v = ex * o.sn + ez * o.cs;
      if (Math.abs(u) <= o.hw + 0.02 && Math.abs(v) <= o.hd + 0.02) { if (o.noVault) return null; inside = true; top = Math.max(top, topAt(o, v)); }
    }
    if (inside && enter < 0) enter = s;
    else if (!inside && enter >= 0) return { top, enter, exit: s };
    if (enter < 0 && s > reach) return null;   // (nothing close enough to put a hand on, or to reach in a stride or two)
  }
  return null;
}
// something standing at (x, z), within r, between the feet at y and head height (for a landing spot)
export function townBlocked(x, z, y, r = 0.27) {
  const l = COLL.get(Math.floor(x / CG) + ',' + Math.floor(z / CG)); if (!l) return false;
  for (const o of l) { if (o.top < y + 0.3 || o.y0 > y + 1.6) continue; const dx = x - o.x, dz = z - o.z, u = dx * o.cs - dz * o.sn, v = dx * o.sn + dz * o.cs; if (Math.abs(u) < o.hw + r && Math.abs(v) < o.hd + r) return true; }
  return false;
}
export function townSolid(x, z) {
  const l = COLL.get(Math.floor(x / CG) + ',' + Math.floor(z / CG)); if (!l) return false;
  for (const o of l) { const dx = x - o.x, dz = z - o.z, u = dx * o.cs - dz * o.sn, v = dx * o.sn + dz * o.cs; if (Math.abs(u) < o.hw + 0.6 && Math.abs(v) < o.hd + 0.6) return true; }
  return false;
}

/* ---------- keep-clear ground: house fronts, steps, pads and path crossings (no road walls there) ---------- */
const KEEP = [];
function keep(x, z, yaw, hw, hd) { KEEP.push({ x, z, cs: Math.cos(yaw), sn: Math.sin(yaw), hw, hd }); }
function kept(x, z) {
  for (const o of KEEP) { const dx = x - o.x, dz = z - o.z; if (Math.abs(dx * o.cs - dz * o.sn) < o.hw && Math.abs(dx * o.sn + dz * o.cs) < o.hd) return true; }
  return false;
}
// a plot or pad: its whole frontage, from just inside the front out past the road edge
function keepFront(p) { const v = p.hd + 0.9; keep(p.x + Math.sin(p.yaw) * v, p.z + Math.cos(p.yaw) * v, p.yaw, p.hw + 0.4, 1.6); }

/* ---------- floors to stand on (steps, landings): turned boxes with a top height ---------- */
const FLOORS = new Map();
function floorBox(x, z, yaw, hw, hd, y) {
  const o = { x, z, cs: Math.cos(yaw), sn: Math.sin(yaw), hw, hd, y }, r = Math.hypot(hw, hd) + 0.5;
  for (let a = Math.floor((x - r) / CG); a <= Math.floor((x + r) / CG); a++) for (let b = Math.floor((z - r) / CG); b <= Math.floor((z + r) / CG); b++) { const k = a + ',' + b; if (!FLOORS.has(k)) FLOORS.set(k, []); FLOORS.get(k).push(o); }
}
function floorL(u, v, hw, hd, yWorld) { const e = F.elements, x = e[12] + u * e[0] + v * e[8], z = e[14] + u * e[2] + v * e[10]; floorBox(x, z, Math.atan2(e[8], e[10]), hw, hd, yWorld); }

/* ---------- debug: wireframes of every collider (__wl.colliders(true)) ---------- */
let dbg = null;
export function colliderDebug(scene, on) {
  if (dbg) { scene.remove(dbg); dbg.geometry.dispose(); dbg = null; }
  if (!on) return 0;
  const pos = [];
  const boxL = (o, y0, y1, col) => {
    const c = [[-o.hw, -o.hd], [o.hw, -o.hd], [o.hw, o.hd], [-o.hw, o.hd]].map(([u, v]) => [o.x + u * o.cs + v * o.sn, o.z - u * o.sn + v * o.cs]);
    for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4]; for (const y of [y0, y1]) pos.push(a[0], y, a[1], b[0], y, b[1]); pos.push(a[0], y0, a[1], a[0], y1, a[1]); }
  };
  for (const o of SOLIDS) boxL(o, Math.max(o.y0, -50), Math.min(o.y1, 400), 0);
  for (const l of FLOORS.values()) for (const o of l) boxL(o, o.y - 0.02, o.y, 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  dbg = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#ff2a6a', depthTest: false, transparent: true }));
  dbg.renderOrder = 999; scene.add(dbg);
  return SOLIDS.length;
}

/* ---------- the palette of the hills ---------- */
const WALLS = ['#e4dac2', '#e6d6a6', '#bccad2', '#dcc0b2', '#c2cfba', '#ebe7de', '#d6b78e', '#cbc3cf', '#ebdfca', '#d2dadf', '#dfcac6', '#e9e3d3'];
const TINS = ['#9a4a3a', '#4e6a48', '#6e3a36', '#7a7e82', '#8a6448', '#46667a', '#a2604a'];
const FRAMES = ['#f0eee8', '#4a6a46', '#3e5e80', '#5e3e26', '#7a3a34', '#e2dccb'];
const SHOP_BG = [['#2a4a78', '#f4f0e4'], ['#b03a2e', '#fbf0d2'], ['#3a6a42', '#f4f0e4'], ['#e0b43a', '#3a1a0a'], ['#efebe0', '#a8322a'], ['#5a3a62', '#f6e2b0']];

/* ---------- what heritage.js builds with ---------- */
const put = (mat, g, m, c) => K.detail.add(mat, g, m, c);
const TOOLS = { box, bbox, cyl, board, sign, gable, lampAt, put, L, sack: (x, z, ry, k, y, c) => sack(x, z, ry, k, y, c),
  solidL: (...a) => solidL(...a), floorL: (...a) => floorL(...a), seat: (u, y, v, hw, hd, ry, top) => solidL(u, v, hw, hd, ry, F.elements[13] + y - 0.5, F.elements[13] + y + top) };
// (the dice an ordinary village house throws: thrown for an old one too, so every house after it stays as it was)
function throwDice(p, R, W, D) { let n = 3; const nf = Math.max(1, Math.floor(W / 2.2)), ns = Math.max(1, Math.floor(D / 2.6)); for (let f = 0; f < 2; f++) { for (let k = 0; k < nf; k++) if (f || !(p.shop || Math.abs(-W / 2 + (k + 0.5) * W / nf) < 0.9)) n++; n += 2 * ns; } while (n--) R(); }

/* ---------- a hill-town house ---------- */
// local frame: x along the road, z out of the front toward the road, y up from the terrace
function house(p, R, village) {
  const W = 2 * p.hw - 0.5, D = 2 * p.hd - 0.5, FH = 2.85, B = 0.35;
  if (village && isOld(p)) {
    throwDice(p, R, W, D); const K1 = p.shop && SHOP_KINDS[p.shop], SD = 2.3, e = F.elements; if (K1) p.shopName = K1.name;
    const H = oldHouse(TOOLS, p, { W, D, FH, B, SD, K: K1 });
    if (K1) town.shops.push({ kind: p.shop, name: K1.name, x: e[12], y: e[13], z: e[14], yaw: p.yaw, W, D, B, SD, sw: W - 0.8, village, old: true, spot: { x: e[12] + (D / 2 + 0.85) * e[8], z: e[14] + (D / 2 + 0.85) * e[10] } });
    return H;
  }
  const floors = village ? 2 : p.shop ? 2 + (R() < 0.5 ? 1 : 0) : 1 + (R() < 0.75 ? 1 : 0) + (R() < 0.25 ? 1 : 0);
  const wall = village ? (R() < 0.5 ? '#efebe2' : '#e2dccf') : WALLS[R() * WALLS.length | 0], fr = village ? '#5a3a22' : FRAMES[R() * FRAMES.length | 0];
  let balcW = 0;   // (a balcony on the first floor: a shop's board hangs on it)
  const H = B + floors * FH, flat = !village && R() < 0.4, conc = '#d2cec6', grey = '#bdb8ae';
  const e = F.elements, gAt = (u, v) => hAt(e[12] + u * e[0] + v * e[8], e[14] + u * e[2] + v * e[10]);
  // the plinth: dressed stone down into the hillside
  bbox(village ? 'vstone' : 'stone', grey, W + 0.5, B + 3, D + 0.5, 0, B - (B + 3) / 2, 0, 0, 0, 0, 0.45);
  // on the valley side a town house goes on down the slope: one to three more floors below the road
  let below = 0;
  if (!village) { const gb = Math.min(gAt(0, -D / 2 - 1.2), gAt(-W / 3, -D / 2 - 1.2), gAt(W / 3, -D / 2 - 1.2)) - p.y; if (gb < -2.4) below = Math.min(3, Math.floor((-gb + 0.6) / FH)); }
  const y0 = -below * FH;
  if (below) bbox('plaster', wall, W, below * FH + 0.02, D, 0, y0 / 2, 0, 0, 0, 0, 0.45);
  // the walls: a village house has a stone ground floor (the cattle stall, the goth) under whitewashed living rooms
  const SD = 2.3;   // a shop: the ground floor's front is an open room this deep, closed by a shutter at night
  if (p.shop) {
    const gm = village ? 'vstone' : 'plaster', gc = village ? '#c4beb4' : wall, um = village ? 'lime' : 'plaster', sw = W - 0.8;
    if (village) bbox('vstone', gc, W, B, D, 0, B / 2, 0, 0, 0, 0, 0.4);
    bbox(um, wall, W, (floors - 1) * FH, D, 0, B + FH + (floors - 1) * FH / 2, 0, 0, 0, 0, 0.45);   // the floors above
    bbox(gm, gc, W, FH, D - SD, 0, B + FH / 2, -SD / 2, 0, 0, 0, 0.45);                              // the back of the ground floor
    for (const sd of [-1, 1]) bbox(gm, gc, 0.4, FH, SD, sd * (W / 2 - 0.2), B + FH / 2, D / 2 - SD / 2, 0, 0, 0, 0.45);
    bbox(gm, gc, sw, FH - 2.45, 0.3, 0, B + 2.45 + (FH - 2.45) / 2, D / 2 - 0.15, 0, 0, 0, 0.45);   // over the opening
    box('stone', '#b8b2a6', sw, 0.04, SD - 0.05, 0, B + 0.02, D / 2 - SD / 2, 0, 0, 0, 1.6);         // the floor tiles
  } else if (village) { bbox('vstone', '#c4beb4', W, FH + B, D, 0, (FH + B) / 2, 0, 0, 0, 0, 0.4); bbox('lime', wall, W, FH, D, 0, B + FH * 1.5, 0, 0, 0, 0, 0.45); }
  else bbox('plaster', wall, W, floors * FH, D, 0, B + floors * FH / 2, 0, 0, 0, 0, 0.45);
  // the frame of a concrete house shows: corner columns and a beam at every floor
  if (!village) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box('concrete', conc, 0.34, H - y0, 0.34, sx * W / 2, (H + y0) / 2, sz * D / 2, 0, 0, 0, 0.6);
    for (let f = -below + 1; f <= floors; f++) if (f !== 0) box('concrete', conc, W + 0.16, 0.24, D + 0.16, 0, B + f * FH - (f > 0 ? 0 : B), 0, 0, 0, 0, 0.6);
    box('concrete', conc, W + 0.16, 0.24, D + 0.16, 0, B, 0, 0, 0, 0, 0.6);
  } else box('wood', '#4a3020', W + 0.12, 0.2, D + 0.12, 0, B + FH, 0, 0, 0, 0, 0.8);   // the wooden floor beam showing between storeys
  // the roof
  if (flat) {
    bbox('concrete', conc, W + 0.3, 0.2, D + 0.3, 0, H + 0.1, 0);
    for (const [w, d, x, z] of [[W + 0.3, 0.14, 0, D / 2 + 0.08], [W + 0.3, 0.14, 0, -D / 2 - 0.08], [0.14, D + 0.3, W / 2 + 0.08, 0], [0.14, D + 0.3, -W / 2 - 0.08, 0]]) box('plaster', wall, w, 0.8, d, x, H + 0.6, z);
    cyl('plastic', '#151515', 0.55, 0.55, 1.15, W / 2 - 1.0, H + 0.8, -D / 2 + 1.0, 14);          // the black water tank
    cyl('plastic', '#151515', 0.18, 0.12, 0.12, W / 2 - 1.0, H + 1.43, -D / 2 + 1.0, 8);
    if (R() < 0.7) for (const [x, z] of [[-W / 2 + 0.2, D / 2 - 0.2], [-W / 2 + 0.2, -D / 2 + 0.2], [W / 2 - 0.2, D / 2 - 0.2], [W / 2 - 0.2, -D / 2 + 0.2]]) for (let k = 0; k < 4; k++) cyl('metal', '#5a3a2a', 0.012, 0.012, 0.9, x + (k % 2 - 0.5) * 0.12, H + 0.65, z + ((k >> 1) - 0.5) * 0.12, 4);   // rods left for the next floor
    if (R() < 0.5) { bbox('plaster', wall, 2.0, 2.2, 2.2, -W / 2 + 1.3, H + 1.3, -D / 2 + 1.4); bbox('concrete', conc, 2.3, 0.14, 2.5, -W / 2 + 1.3, H + 2.45, -D / 2 + 1.4); box('wood', fr, 0.8, 1.8, 0.06, -W / 2 + 1.3, H + 1.1, -D / 2 + 2.52); }
    if (R() < 0.4) { cyl('metal', '#e8e8e8', 0.3, 0.3, 0.04, W / 2 - 0.6, H + 1.0, D / 2 - 0.6, 12, true, 0.9, 0.3); }   // a dish
  } else {
    const pitch = village ? 0.42 : 0.3 + R() * 0.1, ov = village ? 0.7 : 0.5, run = D / 2 + ov, Lr = run / Math.cos(pitch), rise = (D / 2) * Math.tan(pitch), t = village ? 0.12 : 0.06;
    const mat = village ? 'slate' : 'tin', c = village ? '#9a9aa0' : TINS[R() * TINS.length | 0];
    for (const s of [1, -1]) bbox(mat, c, W + 2 * ov, t, Lr, 0, H + rise - (Lr / 2) * Math.sin(pitch) + t / 2, s * (Lr / 2) * Math.cos(pitch), 0, s * pitch, 0, village ? 0.7 : 0.9);
    for (const s of [1, -1]) gable(village ? 'lime' : 'plaster', wall, D, rise, s * W / 2, H, 0, Math.PI / 2 * s);
    box(mat, c, W + 2 * ov, 0.12, 0.3, 0, H + rise + 0.03, 0);   // ridge cap
    if (village) for (const s of [1, -1]) box('wood', '#4a3020', 0.12, 0.12, Lr, s * (W / 2 + ov - 0.1), H + rise - (Lr / 2) * Math.sin(pitch) - 0.05, 0, 0, s * pitch);   // the barge boards
    if (!village && R() < 0.35) cyl('plastic', '#151515', 0.45, 0.45, 0.9, -W / 4, H + rise + 0.1, -D / 4, 10);
  }
  // windows: a frame, the glass, an iron grille, a sill, and over each a concrete chajja against sun and rain;
  // in the village small windows in deep carved wooden frames with plank shutters
  const win = (x, y, z, ry, w = 0.95, h = 1.2, grille = true) => {
    const sx = Math.sin(ry), sz = Math.cos(ry), o = (d) => [x + sx * d, z + sz * d];
    if (village) {
      w = 0.7; h = 0.85;
      box('wood', '#4a2e1c', w + 0.3, h + 0.3, 0.14, x, y, z, ry, 0, 0, 0.8);
      box('glass', '#ffffff', w, h, 0.04, ...((q) => [q[0], y, q[1]])(o(0.05)), ry);
      box('wood', '#5a3a22', 0.05, h, 0.06, ...((q) => [q[0], y, q[1]])(o(0.08)), ry);
      const [lx, lz] = o(0.1); box('wood', '#3a2416', w + 0.5, 0.12, 0.12, lx, y + h / 2 + 0.2, lz, ry);   // the carved lintel
      const [ax, az] = o(0.12); for (const sd of [-1, 1]) box('wood', '#6a4a2e', w / 2, h, 0.04, ax + Math.cos(ry) * sd * (w * 0.75), y, az - Math.sin(ry) * sd * (w * 0.75), ry + sd * 0.5);   // open shutters
      return;
    }
    box('wood', fr, w + 0.16, h + 0.16, 0.08, x, y, z, ry);
    { const [gx, gz] = o(0.045); box(R() < 0.62 ? 'glassLit' : 'glass', '#ffffff', w, h, 0.04, gx, y, gz, ry); }
    { const [mx, mz] = o(0.07); box('wood', fr, 0.06, h, 0.05, mx, y, mz, ry); }
    { const [sx2, sz2] = o(0.1); box('concrete', conc, w + 0.3, 0.07, 0.22, sx2, y - h / 2 - 0.1, sz2, ry); }
    { const [cx, cz] = o(0.26); box('concrete', conc, w + 0.5, 0.07, 0.5, cx, y + h / 2 + 0.25, cz, ry); }      // the chajja
    if (grille) { const [qx, qz] = o(0.12); for (let k = 1; k < 5; k++) { const t = -w / 2 + k * w / 5; box('metal', '#2a2a2a', 0.022, h, 0.022, qx + Math.cos(ry) * t, y, qz - Math.sin(ry) * t, ry); } box('metal', '#2a2a2a', w, 0.022, 0.022, qx, y, qz, ry); }
  };
  for (let f = -below; f < floors; f++) {
    const y = B + f * FH + 1.5 - (f < 0 ? B : 0), nf = Math.max(1, Math.floor(W / (village ? 2.2 : 2.4))), ns = Math.max(1, Math.floor(D / 2.6));
    const grille = f <= 0 || R() < 0.5;
    for (let k = 0; k < nf; k++) {
      const x = -W / 2 + (k + 0.5) * W / nf;
      if (f === 0 && (p.shop || Math.abs(x) < 0.9)) continue;   // the door or the shop front
      if (f >= 0 || !village) { if (f >= 0) win(x, y, D / 2 + 0.02, 0, undefined, undefined, grille); }
      if (R() < (f < 0 ? 0.9 : 0.7)) win(x, y, -D / 2 - 0.02, Math.PI, undefined, undefined, grille);
    }
    for (let k = 0; k < ns; k++) { const z = -D / 2 + (k + 0.5) * D / ns; if (R() < 0.7) win(W / 2 + 0.02, y, z, Math.PI / 2, undefined, undefined, grille); if (R() < 0.7) win(-W / 2 - 0.02, y, z, -Math.PI / 2, undefined, undefined, grille); }
    // a town balcony: a slab, an iron grille in panels, washing on a line
    if (!village && f > 0 && R() < 0.5) {
      const bw = Math.min(W - 0.6, 3 + R() * 2), by = B + f * FH, gc = fr === '#f0eee8' ? '#2a2a2a' : fr; if (f === 1) balcW = bw;
      box('concrete', conc, bw, 0.14, 1.0, 0, by, D / 2 + 0.5);
      box('metal', gc, bw, 0.05, 0.05, 0, by + 0.95, D / 2 + 0.97); box('metal', gc, bw, 0.04, 0.04, 0, by + 0.12, D / 2 + 0.97); box('metal', gc, bw, 0.03, 0.03, 0, by + 0.55, D / 2 + 0.97);
      for (let k = 0; k <= bw / 0.14; k++) box('metal', '#2a2a2a', 0.018, 0.82, 0.018, -bw / 2 + k * 0.14, by + 0.53, D / 2 + 0.97);
      for (const sd of [-1, 1]) box('metal', gc, 0.04, 0.95, 1.0, sd * bw / 2, by + 0.5, D / 2 + 0.5);
      box('wood', fr, 0.9, 2.1, 0.06, 0, by + 1.1, D / 2 + 0.03);
      if (R() < 0.6) {   // washing on a line
        const cols = ['#a8382e', '#34558a', '#c8a438', '#e8e6e0', '#3e6a44', '#a86a88'];
        box('metal', '#3a3a3a', bw - 0.2, 0.01, 0.01, 0, by + 1.8, D / 2 + 0.75);
        for (let k = 0; k < 4; k++) box('cloth', cols[R() * cols.length | 0], 0.35 + R() * 0.2, 0.5 + R() * 0.3, 0.01, -bw / 2 + 0.5 + k * (bw - 1) / 3, by + 1.45, D / 2 + 0.75);
      }
    }
  }
  // a village house: a carved wooden balcony along the front of the living floor (the chhajja)
  if (village && R() < 0.7) {
    const by = B + FH, bw = W - 0.4; balcW = bw;
    box('wood', '#5a3a22', bw, 0.12, 0.9, 0, by, D / 2 + 0.45, 0, 0, 0, 0.8);
    box('wood', '#4a3020', bw, 0.08, 0.08, 0, by + 0.9, D / 2 + 0.86);
    for (let k = 0; k <= bw / 0.18; k++) cyl('wood', '#6a4a2e', 0.03, 0.03, 0.78, -bw / 2 + k * 0.18, by + 0.5, D / 2 + 0.86, 6);
    for (let k = 0; k <= bw / 0.12; k++) box('wood', '#4a3020', 0.04, k % 2 ? 0.18 : 0.11, 0.02, -bw / 2 + k * 0.12, by - 0.12, D / 2 + 0.9);   // jhallar, the fringe
    for (const sd of [-1, 1]) box('wood', '#4a3020', 0.12, FH * 0.9, 0.12, sd * bw / 2, by + FH * 0.45, D / 2 + 0.86);
  }
  // an AC box or a geyser on the side of some town houses, and the electric meter by the door
  if (!village && R() < 0.35) { const sd = R() < 0.5 ? 1 : -1; box('plastic', '#e8e6e0', 0.3, 0.55, 0.85, sd * (W / 2 + 0.17), B + FH + 1.2, -D / 4); }
  if (!village) { box('plastic', '#d8d4cc', 0.3, 0.4, 0.12, W / 2 - 0.5, B + 1.6, D / 2 + 0.08); box('metal', '#1a1a1a', 0.04, H - B - 1.8, 0.04, W / 2 - 0.5, (H + B + 1.8) / 2 + 0.2, D / 2 + 0.06); }
  // the ground floor front: a door, or a shop
  if (p.shop) {
    const sw = W - 0.8, K = SHOP_KINDS[p.shop], [bg, fg] = K.board;
    p.shopName = K.name;   // (for the zoomed map)
    // the rolling shutter, rolled up into its drum under the lintel, and its side channels
    cyl('shutter', '#9a9c9a', 0.16, 0.16, sw, 0, B + 2.3, D / 2 - 0.05, 12, true, 0, Math.PI / 2);
    for (const sd of [-1, 1]) box('metal', '#6a6c6a', 0.06, 2.3, 0.08, sd * (sw / 2 - 0.03), B + 1.15, D / 2 - 0.02);
    // the board: a printed flex banner on a frame, a little faded
    // (a real shop's board: under a metre high however wide the front; the lettering in the middle of the painted panel)
    // on the wall over the awning, or hung on the front of the balcony where there is one
    { const bh = 0.86, hung = balcW > 0, bw = Math.min((hung ? balcW : sw) + 0.1, bh * 4.2), pw = hung ? balcW + 0.1 : sw + 0.34, y = B + FH + (hung ? 0.47 : 0.5), z = D / 2 + (hung ? 1.02 : 0.05);
      box('metal', bg, pw, bh + 0.06, 0.05, 0, y, z, 0, 0, 0, 0.5, false); board(sign([K.name, K.sub], { bg, fg }), Math.min(bw, pw), bh, 0, y, z + 0.035); }
    if (!village) box('tin', TINS[R() * TINS.length | 0], sw + 0.4, 0.04, 1.1, 0, B + 2.62, D / 2 + 0.5, 0, 0.22);   // a tin awning
    else box('wood', '#5a3a22', sw + 0.4, 0.06, 1.0, 0, B + 2.62, D / 2 + 0.45, 0, 0.18);
    const e = F.elements;
    town.shops.push({ kind: p.shop, name: K.name, x: e[12], y: e[13], z: e[14], yaw: p.yaw, W, D, B, SD, sw, village,
      spot: { x: e[12] + (D / 2 + 0.85) * e[8], z: e[14] + (D / 2 + 0.85) * e[10] } });
  } else if (village) {
    // the kholi: a low door in a deep carved frame of nested wooden posts, a carved lintel, a Ganesh block
    box('wood', '#3a2416', 0.95, 1.85, 0.08, 0, B + 0.93, D / 2 + 0.03);
    for (let k = 0; k < 3; k++) { const o = 0.12 + k * 0.1, dz = D / 2 + 0.05 + k * 0.03; for (const sd of [-1, 1]) box('wood', k % 2 ? '#5a3a22' : '#4a2e1c', 0.1, 1.95 + k * 0.1, 0.1, sd * (0.48 + o - 0.1), B + 0.98 + k * 0.05, dz); box('wood', k % 2 ? '#5a3a22' : '#4a2e1c', 1.15 + o * 2, 0.12, 0.1, 0, B + 1.98 + k * 0.1, dz); }
    for (let k = 0; k < 9; k++) box('wood', '#6a4a2e', 0.08, 0.08, 0.04, -0.6 + k * 0.15, B + 2.3, D / 2 + 0.16);   // the carved row of the lintel
    box('wood', '#8a5a2a', 0.2, 0.22, 0.05, 0, B + 2.12, D / 2 + 0.16);
    box('stone', '#a8a49c', 1.6, 0.18, 0.7, 0, B - 0.09 + 0.09, D / 2 + 0.35);   // the stone threshold
  } else {
    box('wood', fr === '#f0eee8' ? '#5a3a24' : fr, 1.0, 2.1, 0.08, 0, B + 1.05, D / 2 + 0.03);
    box('concrete', conc, 1.4, 0.1, 0.6, 0, B + 2.25, D / 2 + 0.3);                     // a little hood over the door
    if (R() < 0.5) { cyl('cloth', '#e8861a', 0.05, 0.05, 1.0, 0, B + 2.1, D / 2 + 0.1, 6, true, 0, Math.PI / 2); }   // marigolds over the door
  }
  // steps up from the road where the terrace stands higher
  const up = p.y - p.road;
  if (up > 0.3) {
    const n = Math.ceil(up / 0.2), sx = W / 2 - 0.2, st = Math.min(0.3, (W - 1) / n);
    // a flight along the front, from the road (local y = -up) up to the terrace
    // the terrace wall: deep enough to hide the ground's step down to the road; the flight runs along its face
    for (let k = 0; k < n; k++) {
      const hk = (k + 1) * up / n + 0.3, u = sx - (n - 1 - k) * st - st / 2;
      bbox('stone', '#b8b0a4', st, hk, 0.75, u, -up - 0.3 + hk / 2, p.hd + 0.975);
      floorL(u, p.hd + 0.975, st / 2 + 0.02, 0.375, p.y - up + (k + 1) * up / n);
    }
    bbox('stone', '#c0b8ac', W + 0.5, up + 0.3, 0.6, 0, -(up + 0.3) / 2, p.hd + 0.3);
    box('stone', '#a8a094', W + 0.6, 0.08, 0.7, 0, 0.04, p.hd + 0.3);   // its coping
    solidL(0, p.hd + 0.3, (W + 0.5) / 2, 0.3, 0, p.y - up - 1, p.y - 0.12);
  }
  solidL(0, 0, W / 2 + 0.12, D / 2 + 0.12, 0, p.y + y0 - 3, p.y + H + 3, false, undefined, false);
  return H;
}

/* ---------- the temple: a small stone shikhara with a wooden canopy, like those of Jageshwar ---------- */
function temple(x, y, z, yaw) {
  frame(x, y, z, yaw);
  bbox('stone', '#d8d0c0', 4.2, 0.5, 4.6, 0, 0.25, 0, 0, 0, 0, 0.45);
  bbox('stone', '#e0d8c8', 3.0, 2.6, 3.0, 0, 1.8, -0.4, 0, 0, 0, 0.45);
  // the tower: courses stepping in, curving to the top
  for (let k = 0; k < 9; k++) { const t = k / 9, w = 3.0 * (1 - t * t * 0.72); bbox('stone', k % 2 ? '#d4ccbc' : '#e4dccc', w, 0.42, w, 0, 3.3 + k * 0.42, -0.4, 0, 0, 0, 0.45); }
  cyl('stone', '#d8d0c0', 0.75, 0.75, 0.28, 0, 7.2, -0.4, 16, false);              // the amalaka
  cyl('wood', '#5a3a22', 1.6, 0.05, 0.9, 0, 7.8, -0.4, 4, false);                   // the wooden canopy over it
  cyl('brass', '#c8a050', 0.12, 0.05, 0.5, 0, 8.4, -0.4, 8);                        // the kalash
  cyl('wood', '#6a4a2a', 0.03, 0.03, 3, 1.2, 9, -0.4, 4); box('cloth', '#ff7a10', 0.9, 0.5, 0.01, 1.65, 10.2, -0.4);   // the flag
  // the porch: two pillars, a slab, the bell
  for (const s of [1, -1]) bbox('stone', '#d0c8b8', 0.3, 2.4, 0.3, s * 1.2, 1.7, 1.8, 0, 0, 0, 0.45);
  bbox('stone', '#c8c0b0', 3.0, 0.22, 1.6, 0, 3.0, 1.5, 0, 0, 0, 0.45);
  box('wood', '#3a2418', 0.9, 1.9, 0.08, 0, 1.45, 1.12);
  box('cloth', '#c81e14', 0.95, 0.25, 0.02, 0, 2.3, 1.18);
  cyl('brass', '#b08a40', 0.16, 0.1, 0.3, 0, 2.55, 1.8, 10); cyl('metal', '#3a3a3a', 0.01, 0.01, 0.4, 0, 2.85, 1.8, 4);
  solidL(0, -0.4, 1.55, 1.55, 0, y - 1, y + 9, false, undefined, false);
  // the plinth, and a step up to it before the bell (there was none: the bell could not be reached)
  solidL(0, 0, 2.1, 2.3, 0, y - 1, y + 0.5).step = 0.3; floorL(0, 0, 2.1, 2.3, y + 0.5);
  bbox('stone', '#cfc6b4', 1.8, 0.25, 0.42, 0, 0.125, 2.5, 0, 0, 0, 0.45); floorL(0, 2.5, 0.9, 0.23, y + 0.25);
  for (const s of [1, -1]) postL(s * 1.2, 1.8, 2.9, 0.15);   // (the porch's pillars)
  const e = F.elements; town.bells.push({ x: e[12] + 1.8 * e[8], z: e[14] + 1.8 * e[10], y: y + 2.5 });
}

/* ---------- a stall on the trek: tin roof, tarp walls, a counter, a stove, chairs ---------- */
function stall(p, label, idx) {
  frame(p.x, p.y, p.z, p.yaw);
  const W = 2 * p.hw - 0.8, D = 2 * p.hd - 0.8, hf = 2.4, hb = 2.0;
  for (const [x, z, h] of [[-W / 2, D / 2, hf], [W / 2, D / 2, hf], [-W / 2, -D / 2, hb], [W / 2, -D / 2, hb]]) bbox('wood', '#5a3e26', 0.12, h, 0.12, x, h / 2, z);
  const pitch = Math.atan2(hf - hb, D);
  bbox('tin', TINS[idx % TINS.length], W + 0.8, 0.05, Math.hypot(D, hf - hb) + 0.7, 0, (hf + hb) / 2 + 0.06, 0, 0, -pitch, 0, 0.9);
  bbox('cloth', '#2a5ab8', W, hb, 0.03, 0, hb / 2, -D / 2);                                 // the blue tarp at the back
  bbox('cloth', '#2a5ab8', 0.03, hb, D, -W / 2, hb / 2, 0);
  box('wood', '#7a5a3a', W * 0.55, 0.95, 0.6, -W * 0.2, 0.48, D / 2 - 0.4);                 // the counter
  box('wood', '#5a3e26', W * 0.55 + 0.06, 0.04, 0.68, -W * 0.2, 0.93, D / 2 - 0.4);           // its worn top
  board(sign([label, 'Tea \u00b7 Noodles \u00b7 Omelette'], { bg: '#f2c21e', fg: '#8a1a0a' }), 2.0, 0.5, W * 0.15, hf - 0.2, D / 2 + 0.08);
  // (the stove, the pot, the glasses, the props and the uncle come from chaiwala.js)
  solidL(0, -D / 2 + 0.1, W / 2 + 0.1, 0.15, 0, p.y - 1, p.y + hb, false, undefined, false); solidL(-W * 0.2, D / 2 - 0.4, W * 0.28, 0.34, 0, p.y - 1, p.y + 0.95);
  solidL(-W / 2, 0, 0.04, D / 2, 0, p.y - 1, p.y + hb, true, undefined, false); for (const x of [-W / 2, W / 2]) postL(x, D / 2, hf);   // (the side tarp, the front posts)
  // the tin roof: only at its own height (you walk under it), to be climbed onto and stood on
  solidL(0, 0, (W + 0.8) / 2, (Math.hypot(D, hf - hb) + 0.7) / 2, 0, p.y + (hf + hb) / 2 - 0.3, p.y + (hf + hb) / 2 + 0.09).tilt = (hf - hb) / D;
  const e = F.elements; town.stalls.push({ x: e[12] + (D / 2 + 1.2) * e[8], z: e[14] + (D / 2 + 1.2) * e[10], y: p.y, label, ox: p.x, oz: p.z, yaw: p.yaw, W, D });
}

/* ---------- prayer flags on a line ---------- */
const FLAG = ['#2a5ab8', '#f0f0f0', '#c02a20', '#2a8a3a', '#e8c020'];
function flags(a, b, n, sag) {
  const p0 = new THREE.Vector3(), p1 = new THREE.Vector3();
  for (let k = 0; k < n; k++) {
    const t0 = k / n, t1 = (k + 1) / n, s0 = Math.sin(Math.PI * t0) * sag, s1 = Math.sin(Math.PI * t1) * sag;
    p0.lerpVectors(a, b, t0).y -= s0; p1.lerpVectors(a, b, t1).y -= s1; rodW('wire', '#6a6050', p0, p1, 0.006, 3);
    const m = p0.clone().lerp(p1, 0.5), g = new THREE.PlaneGeometry(0.24, 0.3); g.translate(0, -0.17, 0);
    _m.makeRotationY(Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2).setPosition(m);
    areaAt(m.x, m.z).detail.add('cloth', g, _m, FLAG[k % 5]);
  }
}

/* ---------- along the roads: parapets, retaining walls, milestones, signs, poles and wires ---------- */
// every road's centreline in a grid, to ask whether a point stands on asphalt: on a hairpin the inside edge of
// one stretch runs over the road itself (or over the next stretch), and no barrier may stand there
const RSEG = new Map(), RG = 10;
function indexRoads(roads) {
  RSEG.clear();
  roads.forEach((r, ri) => { for (let i = 0; i < r.pts.length - 1; i++) {
    const a = r.pts[i], b = r.pts[i + 1], seg = [a[0], a[1], b[0], b[1], r.w / 2, ri];
    for (let gx = Math.floor((Math.min(a[0], b[0]) - 8) / RG); gx <= Math.floor((Math.max(a[0], b[0]) + 8) / RG); gx++)
      for (let gz = Math.floor((Math.min(a[1], b[1]) - 8) / RG); gz <= Math.floor((Math.max(a[1], b[1]) + 8) / RG); gz++) { const k = gx + ',' + gz; if (!RSEG.has(k)) RSEG.set(k, []); RSEG.get(k).push(seg); }
  } });
}
// a roadside thing (a sign, a pole, a milestone) may stand here: off every road, with a little room
const offRoad = (x, z, room = 0.25) => roadClear(x, z) >= room;
// how far x, z is outside the nearest road's asphalt (negative: on it); not counting road `skip` (its own)
function roadClear(x, z, skip = -1) {
  let best = 1e9;
  for (const [ax, az, bx, bz, hw, ri] of RSEG.get(Math.floor(x / RG) + ',' + Math.floor(z / RG)) || []) {
    if (ri === skip) continue;
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t) - hw);
  }
  return best;
}
function roadside(road, dest, destDist) {
  const P = road.pts, n = P.length, hw = road.w / 2, step = 2;
  const tan = i => { const a = P[Math.max(0, i - 2)], b = P[Math.min(n - 1, i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const heading = i => { const [tx, tz] = tan(i); return Math.atan2(tx, tz); };
  // bends: where the heading turns more than ~25 degrees over 20 m
  const bend = new Uint8Array(n);
  for (let i = 5; i < n - 5; i++) { let t = heading(i + 5) - heading(i - 5); t = Math.atan2(Math.sin(t), Math.cos(t)); if (Math.abs(t) > 0.45) for (let k = Math.max(0, i - 4); k < Math.min(n, i + 5); k++) bend[k] = 1; }
  // road paint: white edge lines and a broken centre line, laid as thin strips just above the asphalt
  {
    const lines = [[hw - 0.3, 0.12, 0], [-(hw - 0.3), 0.12, 0], [0, 0.1, 1]], pos = [];
    for (const [off, lw, dash] of lines) for (let i = 0; i < n - 1; i++) {
      if (oldAt(P[i][0], P[i][1], 6)) continue;   // (an earth road: nothing painted on it)
      if (dash && (i % 3 === 2 || bend[i])) continue;   // dashes 4 m on, 2 m off; solid... none on the bends (no overtaking)
      const [ax, az, ay] = P[i], [bx, bz, by] = P[i + 1], [tx, tz] = tan(i), [ux, uz] = tan(i + 1);
      const q = (x, z, y, tx, tz, o) => [x - tz * o, y + 0.035, z + tx * o];
      if (kept(ax - tz * off, az + tx * off) && off) continue;   // break the edge line at side roads and steps
      // never across the other road's asphalt: the fork's mouth (the main road's edge line breaks there; the
      // branch's lines begin where it leaves the main road)
      if (roadClear(ax - tz * off, az + tx * off, road.ri) < 0.15 || roadClear(bx - uz * off, bz + ux * off, road.ri) < 0.15) continue;
      if (off && (roadClear(ax - tz * off, az + tx * off) < -0.45 || roadClear(bx - uz * off, bz + ux * off) < -0.45)) continue;   // (on a hairpin the inside line would fold back over the road)
      // in 1 m pieces (not 2 m): each corner is lifted to the ground below, so a strip cannot dip under a bulge of it
      const mx = (ax + bx) / 2, mz = (az + bz) / 2, my = (ay + by) / 2, l = Math.hypot(tx + ux, tz + uz) || 1, mtx = (tx + ux) / l, mtz = (tz + uz) / l;
      const a0 = q(ax, az, ay, tx, tz, off - lw / 2), a1 = q(ax, az, ay, tx, tz, off + lw / 2), m0 = q(mx, mz, my, mtx, mtz, off - lw / 2), m1 = q(mx, mz, my, mtx, mtz, off + lw / 2), b0 = q(bx, bz, by, ux, uz, off - lw / 2), b1 = q(bx, bz, by, ux, uz, off + lw / 2);
      for (const v of [a0, m0, m1, a0, m1, a1, m0, b0, b1, m0, b1, m1]) pos.push(...v);
    }
    // where a branch meets the main road: a broken double give-way line across it, at the main road's edge
    if (road.ri > 0) {
      const g = P.findIndex(q => roadClear(q[0], q[1], road.ri) > 0.4);
      if (g > 0 && g < 40) {
        const [x, z, y] = P[g], [tx, tz] = tan(g);
        for (const back of [0, 0.35]) for (let o = -(hw - 0.4); o < hw - 0.4; o += 0.9) {   // (0.6 m dashes, 0.3 m gaps)
          const o1 = Math.min(o + 0.6, hw - 0.4), cx = x - tx * back, cz = z - tz * back;
          const p0 = [cx - tz * o, y + 0.035, cz + tx * o], p1 = [cx - tz * o1, y + 0.035, cz + tx * o1];
          const w = [tx * 0.075, 0, tz * 0.075];
          const a0 = [p0[0] - w[0], p0[1], p0[2] - w[2]], a1 = [p0[0] + w[0], p0[1], p0[2] + w[2]], b0 = [p1[0] - w[0], p1[1], p1[2] - w[2]], b1 = [p1[0] + w[0], p1[1], p1[2] + w[2]];
          for (const v of [a0, b0, b1, a0, b1, a1]) pos.push(...v);
        }
      }
    }
    // a strip runs over 2 m of grid: lift it by the local ground so it never sinks into the asphalt
    for (let k = 0; k < pos.length; k += 3) pos[k + 1] = Math.max(pos[k + 1], hAt(pos[k], pos[k + 2]) + 0.03);
    for (let k0 = 0; k0 < pos.length; k0 += 36 * 400) {   // in area-sized chunks
      const part = pos.slice(k0, k0 + 36 * 400), g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(part, 3)); g.computeVertexNormals();
      const nn = g.attributes.normal; for (let k = 0; k < nn.count; k++) nn.setXYZ(k, 0, 1, 0);
      areaAt(part[0], part[2]).base.add('paint', g, new THREE.Matrix4(), '#e8e6de');
    }
  }
  // which side falls away: the valley side gets parapets, the hill side a stone wall where the cut is deep.
  // Both are built as continuous runs from one edge point to the next (2 m apart), so they bend with the road
  // without gaps or overlaps, and are made up to the ground below; a wall and its collider are made together.
  const rail = [null, null], wall = [[], []];
  const flushWall = si => {
    const w = wall[si]; wall[si] = [];
    if (w.length < 2) return;   // (a single sample: no wall, and no invisible collider either)
    // a level-ish top: the highest cut nearby, then smoothed (no sawtooth along the slope)
    const hi = w.map((_, k) => Math.max(...w.slice(Math.max(0, k - 2), k + 3).map(q => q[3])));
    const top = hi.map((_, k) => { const sl = hi.slice(Math.max(0, k - 2), k + 3); return sl.reduce((a, b) => a + b, 0) / sl.length; });
    stoneWall(w.map((q, k) => [q[0], q[1], q[2], Math.max(q[2] + 1.2, top[k]), q[4], q[5]]));
  };
  for (let i = 0; i < n; i++) {
    const [x, z, y] = P[i], [tx, tz] = tan(i);
    for (const [si, s] of [[0, 1], [1, -1]]) {
      const nx = -tz * s, nz = tx * s, ex = x + nx * (hw + 0.3), ez = z + nz * (hw + 0.3), out = hAt(x + nx * (hw + 3), z + nz * (hw + 3));
      const clear = kept(ex, ez);   // a house front, steps, a pad or a path crossing: leave the edge open
      const cx = x + nx * (hw + 0.5), cz = z + nz * (hw + 0.5);   // (the barrier: on the outer edge of the verge)
      if (out < y - 1.0 && !clear && roadClear(cx, cz) >= 0.1) {   // (not on the inside of a hairpin: that is road)
        const here = { i, x: cx, z: cz, y, nx, nz, g: hAt(cx, cz), bend: oldAt(cx, cz, 8) ? 0 : bend[i] };
        const prev = rail[si];
        // drawn and solid together, piece by piece: the collider is exactly the piece of parapet between two
        // points, so it ends where the concrete ends (it was a 2.1 m block at every point: ~1 m of invisible
        // wall past each end of a run, and a whole one where a run was a single point, with nothing drawn)
        if (prev && prev.i === i - 1) {
          railSeg(prev, here, s);
        }
        if (here.bend) {   // steel W-beam on a bend: a post at each sample, down to the ground; a reflector every other one
          railPost(here, heading(i), s);
        }
        rail[si] = here;
      } else rail[si] = null;
      // hill side: a retaining wall at the foot of the cut, where the verge ends (the road is carved flat 0.8 m
      // past the asphalt), as tall as the bank a metre behind it
      const fx = x + nx * (hw + 0.75), fz = z + nz * (hw + 0.75), top = hAt(x + nx * (hw + 1.75), z + nz * (hw + 1.75));
      if (top > y + 1.1 && !clear && roadClear(fx + nx * 0.2, fz + nz * 0.2) > 0.25) {
        wall[si].push([fx, fz, y - 0.3, Math.min(top + 0.2, y + 6.5), nx, nz]);
      } else flushWall(si);
    }
  }
  flushWall(0); flushWall(1);
  // milestones every 250 m: whitewashed, a yellow top, the distance on to the next place
  for (let i = 10, d = 0; i < n - 5; i += 125) {
    const [x, z, y] = P[i], [tx, tz] = tan(i), left = 1, nx = -tz * left, nz = tx * left;
    const km = Math.max(0, (destDist - i * step) / 1000);
    if (!offRoad(x + nx * (hw + 0.5), z + nz * (hw + 0.5))) continue;
    frame(x + nx * (hw + 0.5), y, z + nz * (hw + 0.5), heading(i) + Math.PI);
    bbox('concrete', '#f2f0ea', 0.5, 0.6, 0.22, 0, 0.3, 0); solidL(0, 0, 0.26, 0.13, 0, y - 1, y + 0.85);
    cyl('concrete', '#f2c21e', 0.25, 0.25, 0.2, 0, 0.6, 0, 12, true, Math.PI / 2, 0);
    board(sign([dest.toUpperCase(), km.toFixed(1) + ' km'], { bg: '#f2f0ea', fg: '#1a1a1a' }), 0.46, 0.2, 0, 0.36, 0.115);
    d++;
  }
  // hairpins: a warning sign before each, and BLOW HORN painted on the wall
  const hp = sign([], { bg: '#f2f0ea', paint: (g, w, h) => {
    g.fillStyle = '#f2f0ea'; g.fillRect(0, 0, w, h);
    const tri = (cx) => { g.fillStyle = '#c8281e'; g.beginPath(); g.moveTo(cx, 8); g.lineTo(cx + 64, h - 8); g.lineTo(cx - 64, h - 8); g.closePath(); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(cx, 26); g.lineTo(cx + 46, h - 20); g.lineTo(cx - 46, h - 20); g.closePath(); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 7; g.beginPath(); g.moveTo(cx - 12, h - 26); g.lineTo(cx - 12, 66); g.arc(cx, 66, 12, Math.PI, 0); g.lineTo(cx + 12, h - 26); g.stroke(); };
    tri(64); g.fillStyle = '#1a1a1a'; g.font = '800 40px Manrope, sans-serif'; g.textBaseline = 'middle'; g.fillText('HAIRPIN BEND', 150, h / 2); } });
  const horn = sign(['BLOW HORN'], { bg: 'rgba(0,0,0,0)', fg: '#f4f0e0' });
  let lastHp = -100;
  for (let i = 12; i < n - 12; i++) {
    let turn = heading(i + 10) - heading(i - 10); turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    if (Math.abs(turn) < 2.0 || i - lastHp < 30) continue;
    lastHp = i;
    for (const k of [i - 18, i + 18]) {
      if (k < 2 || k > n - 3) continue;
      const [x, z, y] = P[k], [tx, tz] = tan(k), s = k < i ? 1 : -1, side = Math.sign(turn) * -1, nx = -tz * side, nz = tx * side;
      if (!offRoad(x + nx * (hw + 0.6), z + nz * (hw + 0.6))) continue;
      frame(x + nx * (hw + 0.6), y, z + nz * (hw + 0.6), heading(k) + (s > 0 ? Math.PI : 0));
      bbox('metal', '#e8e8e8', 0.06, 2.2, 0.06, 0, 1.1, 0);
      board(hp, 1.3, 0.33, 0, 2.15, 0.04);
    }
    // at the apex: a convex mirror on a pole on the outside, and white-and-black delineator posts round the curve
    {
      const [x, z, y] = P[i], [tx, tz] = tan(i), side = Math.sign(turn), nx = -tz * side, nz = tx * side;
      const mx = x + nx * (hw + 0.9), mz = z + nz * (hw + 0.9);
      if (!kept(mx, mz) && offRoad(mx, mz)) {
        frame(mx, hAt(mx, mz), mz, heading(i) + (side > 0 ? -Math.PI / 2 : Math.PI / 2));
        bbox('metal', '#e06a1a', 0.08, 2.6, 0.08, 0, 1.3, 0); solid(mx, mz, 0, 0.1, 0.1, y - 1, y + 3);
        cyl('metal', '#e06a1a', 0.42, 0.42, 0.06, 0, 2.75, 0.06, 16, true, Math.PI / 2, 0);
        cyl('glassLit', '#ffffff', 0.38, 0.38, 0.02, 0, 2.75, 0.1, 16, true, Math.PI / 2, 0);
      }
      for (let k = i - 10; k <= i + 10; k += 4) {
        if (k < 1 || k > n - 2) continue;
        const [x2, z2, y2] = P[k], [t2x, t2z] = tan(k), px = x2 - t2z * side * -(hw + 0.5), pz = z2 + t2x * side * -(hw + 0.5);
        if (kept(px, pz) || !offRoad(px, pz, 0.15) || oldAt(px, pz, 8)) continue;
        frame(px, hAt(px, pz), pz, heading(k));
        box('concrete', '#f0f0ea', 0.14, 0.75, 0.14, 0, 0.37, 0); box('concrete', '#1a1a1a', 0.15, 0.14, 0.15, 0, 0.55, 0); box('bulb', '#e8b020', 0.155, 0.06, 0.04, 0, 0.66, 0);
      }
    }
    // painted on the wall at the bend
    const [x, z, y] = P[i], [tx, tz] = tan(i);
    for (const s of [1, -1]) { const nx = -tz * s, nz = tx * s; if (hAt(x + nx * (hw + 1.4), z + nz * (hw + 1.4)) > y + 1.6) { frame(x + nx * (hw + 0.12), y, z + nz * (hw + 0.12), heading(i) + (s > 0 ? -Math.PI / 2 : Math.PI / 2)); board(horn, 2.2, 0.55, 0, 1.0, 0, 0); break; } }
  }
  // warning boards: landslide zone where the cut is high, and drive slowly near the town
  const slide = sign(['LANDSLIDE ZONE', 'Drive carefully'], { bg: '#f2c21e', fg: '#1a1a1a' }), slow = sign(['DRIVE SLOWLY', 'Hill road ahead'], { bg: '#f2f0ea', fg: '#a8281e' });
  for (let i = 40, last = -999; i < n - 10; i += 3) {
    if (i - last < 160) continue;
    const [x, z, y] = P[i], [tx, tz] = tan(i);
    for (const s of [1, -1]) {
      const nx = -tz * s, nz = tx * s, high = hAt(x + nx * (hw + 3), z + nz * (hw + 3)) > y + 5, px = x + nx * (hw + 0.6), pz = z + nz * (hw + 0.6);
      if ((!high && i !== 40) || kept(px, pz) || !offRoad(px, pz, 0.9)) continue;
      frame(px, hAt(px, pz), pz, heading(i) + Math.PI);
      for (const o of [-0.55, 0.55]) bbox('metal', '#d8d8d8', 0.06, 2.0, 0.06, o, 1.0, 0);
      board(high ? slide : slow, 1.4, 0.6, 0, 1.75, 0.04); box('metal', '#5a5a5a', 1.44, 0.64, 0.02, 0, 1.75, 0.01);
      solid(px, pz, heading(i), 0.75, 0.08, y - 1, y + 2.2);
      last = i; break;
    }
  }
  // electric poles on the hill side every ~38 m, wires sagging between; street lamps in town
  let prev = null;
  for (let i = 4; i < n - 2; i += 19) {
    const [x, z, y] = P[i], [tx, tz] = tan(i);
    let s = 1; if (hAt(x + tz * (hw + 3), z - tx * (hw + 3)) > hAt(x - tz * (hw + 3), z + tx * (hw + 3))) s = -1;
    const nx = -tz * s, nz = tx * s, px = x + nx * (hw + 0.7), pz = z + nz * (hw + 0.7), py = hAt(px, pz) - 0.2;
    if (kept(px, pz) || !offRoad(px, pz, 0.3)) { prev = null; continue; }
    frame(px, py, pz, heading(i));
    const oldPole = oldAt(px, pz, 12);   // (a tarred trunk for the one line that comes this far; no street lamp)
    if (oldPole) cyl('wood', '#6a5442', 0.13, 0.09, 8.2, 0, 4.1, 0, 9, false); else bbox('concrete', '#a8a49c', 0.2, 8.2, 0.2, 0, 4.1, 0, 0, 0, 0, 0.6);
    // (in this frame local x points across the road; the road lies toward +s x)
    box('metal', '#3a3a3a', 1.4, 0.08, 0.08, 0, 7.8, 0);
    for (const o of [-0.6, 0.6]) cyl('plastic', '#e8e8e0', 0.04, 0.05, 0.14, o, 7.92, 0, 6);
    const lamp = !oldPole && road.town && Math.hypot(px - road.town.x, pz - road.town.z) < (road.ri === 2 ? 240 : 150);
    if (lamp) { box('metal', '#3a3a3a', 1.6, 0.05, 0.05, s * 0.8, 6.2, 0); box('metal', '#3a3a3a', 0.35, 0.1, 0.2, s * 1.55, 6.15, 0); box('bulb', '#ffffff', 0.25, 0.04, 0.14, s * 1.55, 6.08, 0); lampAt(s * 1.55, 6.0, 0); }
    solid(px, pz, 0, 0.14, 0.14, py - 1, py + 9);
    const e = F.elements, ax = [new THREE.Vector3(px - e[0] * 0.6, py + 7.95, pz - e[2] * 0.6), new THREE.Vector3(px + e[0] * 0.6, py + 7.95, pz + e[2] * 0.6)];
    if (prev) for (let w = 0; w < 2; w++) {
      const a = prev[w], b = ax[w], span = a.distanceTo(b), sag = 0.3 + span * 0.018, q0 = new THREE.Vector3(), q1 = new THREE.Vector3();
      if (span > 70) continue;
      for (let k = 0; k < 8; k++) { q0.lerpVectors(a, b, k / 8).y -= Math.sin(Math.PI * k / 8) * sag; q1.lerpVectors(a, b, (k + 1) / 8).y -= Math.sin(Math.PI * (k + 1) / 8) * sag; rodW('wire', '#1a1a1a', q0, q1, 0.012, 3); }
    }
    prev = ax;
  }
}
// a dry-stone retaining wall along a road's cut: a ribbon from the road up to the slope's lip
// a straight piece of a run between two samples a and b (each {x, z, y, nx, nz (outward), g (ground)}):
// a box whose corners follow both ends, `off` out from the sample line, `w` thick, from y + y0 to y + y1
// (y0 = null: from the ground, a little below it)
function prism(mat, c, a, b, off, w, y0, y1) {
  const corner = (p, side, up) => { const o = off + side * w / 2, yy = up ? p.y + y1 : (y0 == null ? Math.min(p.y, p.g) - 0.25 : p.y + y0); return [p.x + p.nx * o, yy, p.z + p.nz * o]; };
  const V = [corner(a, -1, 0), corner(a, 1, 0), corner(a, 1, 1), corner(a, -1, 1), corner(b, -1, 0), corner(b, 1, 0), corner(b, 1, 1), corner(b, -1, 1)];
  const mid = V.reduce((m, v) => [m[0] + v[0] / 8, m[1] + v[1] / 8, m[2] + v[2] / 8], [0, 0, 0]);
  const len = Math.hypot(b.x - a.x, b.z - a.z) || 1, dx = (b.x - a.x) / len, dz = (b.z - a.z) / len, pos = [], nrm = [], uv = [];
  // the faces: inner, outer, top, the two ends (the bottom is in the ground); each turned to face outwards
  for (const [q0, q1, q2, q3, kind] of [[0, 4, 7, 3, 0], [1, 5, 6, 2, 0], [3, 7, 6, 2, 1], [0, 1, 2, 3, 2], [4, 5, 6, 7, 2]]) {
    const A = V[q0], B = V[q1], C = V[q2], D = V[q3];
    const e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
    let nn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const l = Math.hypot(...nn) || 1; nn = nn.map(v => v / l);
    const fc = [(A[0] + C[0]) / 2 - mid[0], (A[1] + C[1]) / 2 - mid[1], (A[2] + C[2]) / 2 - mid[2]];
    const flip = nn[0] * fc[0] + nn[1] * fc[1] + nn[2] * fc[2] < 0;
    const tris = flip ? [A, C, B, A, D, C] : [A, B, C, A, C, D];
    for (const v of tris) {
      pos.push(...v); nrm.push(...(flip ? nn.map(x => -x) : nn));
      // texture: sides along the run and up, the top along and across, the ends across and up
      const along = (v[0] - a.x) * dx + (v[2] - a.z) * dz, across = (v[0] - a.x) * a.nx + (v[2] - a.z) * a.nz;
      uv.push((kind === 2 ? across : along) * 0.5, (kind === 1 ? across : v[1]) * 0.5);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  areaAt(a.x, a.z).base.add(mat, g, new THREE.Matrix4(), c);
}
// the valley-side barrier between two samples: black-and-white parapet on the straights, steel W-beam on the
// bends, with stone made up to the ground under a parapet wherever the ground falls away below it
function railPost(p, yaw, s) {
  const post = p.y + 0.78 - Math.min(p.y, p.g - 0.05);
  frame(p.x, p.y + 0.78 - post, p.z, yaw); bbox('metal', '#7e8488', 0.12, post, 0.12, 0, post / 2, 0);
  if (p.i % 2) { frame(p.x, p.y, p.z, yaw); box('bulb', '#f2b81e', 0.02, 0.08, 0.1, -s * 0.13, 0.62, 0); }
}
function railSeg(a, b, s) {
  const steel = a.bend && b.bend, len = Math.hypot(b.x - a.x, b.z - a.z), yaw = Math.atan2(b.x - a.x, b.z - a.z), o = steel ? -0.05 : 0, nx = (a.nx + b.nx) / 2, nz = (a.nz + b.nz) / 2, mx = (a.x + b.x) / 2 + nx * o, mz = (a.z + b.z) / 2 + nz * o;
  solid(mx, mz, yaw, steel ? 0.11 : 0.15, len / 2 + 0.06, b.y - 1.5, b.y + 1.2, false, b.y + (steel ? 0.78 : 0.55));   // (as thick as it is drawn: the beam on the road's side of its posts)
  DRAWN?.push({ m: new THREE.Matrix4().makeRotationY(yaw).setPosition(mx + nx * (steel ? -0.05 : 0), b.y + (steel ? 0.65 : 0.275), mz + nz * (steel ? -0.05 : 0)), h: [steel ? 0.045 : 0.15, steel ? 0.13 : 0.275, len / 2] });
  if (steel) {
    prism('metal', '#9aa0a4', a, b, -0.1, 0.05, 0.52, 0.78);
    prism('metal', '#80868a', a, b, -0.13, 0.04, 0.6, 0.7);
  } else {
    prism('concrete', a.i % 2 ? '#f0f0ea' : '#1c1c1c', a, b, 0, 0.3, 0, 0.55);
    if (Math.min(a.g, b.g) < Math.max(a.y, b.y) - 0.02) prism('stone', '#b4ab9e', a, b, 0, 0.36, null, 0.02);
  }
}
// A retaining wall of dressed stone, built in 3D: a battered face (leaning back ~1 in 10), a coping on top, a back
// face and an end at each end of the run, so it has thickness from every side. (It was one sheet drawn on both
// faces: a "2D" wall, paper-thin seen end on or from above.) pts: [x, z, foot, top, nx, nz], the face's foot on the
// road side, (nx, nz) pointing into the hill. Its colliders are made here too, one per piece, exactly its size.
const WALL_T = 0.5;
function stoneWall(pts) {
  const pos = [], uv = [], cpos = [], cuv = [];
  // a face from four corners, turned to look along `dir` (outwards): the material draws front faces only
  const quad = (out, o2, A, B, C, D, u0, u1, v0, v1, dir) => {
    const e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
    const nrm = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    let L = [[A, u0, v0], [B, u1, v0], [C, u1, v1], [D, u0, v1]];
    if (nrm[0] * dir[0] + nrm[1] * dir[1] + nrm[2] * dir[2] < 0) L = [L[0], L[3], L[2], L[1]];
    for (const k of [0, 1, 2, 0, 2, 3]) { out.push(...L[k][0]); o2.push(L[k][1] * 0.45, L[k][2] * 0.45); }
  };
  let u = 0;
  const P = pts.map(([x, z, y0, y1, nx, nz]) => {
    const bat = (y1 - y0) * 0.1;   // (the face leans back into the hill as it rises)
    return { f0: [x, y0, z], f1: [x + nx * bat, y1, z + nz * bat], b1: [x + nx * (bat + WALL_T), y1, z + nz * (bat + WALL_T)], b0: [x + nx * (bat + WALL_T), y0 - 0.2, z + nz * (bat + WALL_T)],
      // the coping: a slab a little proud of the face, 12 cm thick
      c0: [x + nx * (bat - 0.05), y1, z + nz * (bat - 0.05)], c1: [x + nx * (bat - 0.05), y1 + 0.12, z + nz * (bat - 0.05)], c2: [x + nx * (bat + WALL_T + 0.03), y1 + 0.12, z + nz * (bat + WALL_T + 0.03)], c3: [x + nx * (bat + WALL_T + 0.03), y1, z + nz * (bat + WALL_T + 0.03)], x, z, y0, y1, nx, nz, bat };
  });
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i], b = P[i + 1], seg = Math.hypot(b.x - a.x, b.z - a.z);
    if (seg > 6) { u += seg; continue; }
    const toRoad = [-(a.nx + b.nx) / 2, 0, -(a.nz + b.nz) / 2], toHill = [-toRoad[0], 0, -toRoad[2]];
    quad(pos, uv, a.f0, b.f0, b.f1, a.f1, u, u + seg, a.y0, a.y1, toRoad);   // face
    quad(pos, uv, b.b0, a.b0, a.b1, b.b1, u + seg, u, a.y0, a.y1, toHill);   // back
    quad(cpos, cuv, a.c0, b.c0, b.c1, a.c1, u, u + seg, 0, 0.12, toRoad); quad(cpos, cuv, a.c1, b.c1, b.c2, a.c2, u, u + seg, 0, 0.5, [0, 1, 0]); quad(cpos, cuv, b.c3, a.c3, a.c2, b.c2, u + seg, u, 0, 0.12, toHill);   // coping: front, top, back
    // its collider: this piece, from the face to the back, foot to top (the top is for a hand: walls this tall are climbed)
    const mx = (a.x + b.x) / 2 + (a.nx + b.nx) / 2 * (WALL_T / 2 + (a.bat + b.bat) / 4), mz = (a.z + b.z) / 2 + (a.nz + b.nz) / 2 * (WALL_T / 2 + (a.bat + b.bat) / 4);
    solid(mx, mz, Math.atan2(b.x - a.x, b.z - a.z), WALL_T / 2 + Math.max(a.bat, b.bat) / 2, seg / 2 + 0.05, Math.min(a.y0, b.y0) - 0.7, Math.max(a.y1, b.y1) + 0.12);
    DRAWN?.push({ m: new THREE.Matrix4().makeRotationY(Math.atan2(b.x - a.x, b.z - a.z)).setPosition(mx, (a.y0 + a.y1 + 0.12) / 2, mz), h: [WALL_T / 2, (a.y1 + 0.12 - a.y0) / 2, seg / 2] });
    u += seg;
  }
  // the two ends, closed
  if (P.length > 1) for (const [e, o] of [[P[0], P[1]], [P[P.length - 1], P[P.length - 2]]]) {
    const out = [e.x - o.x, 0, e.z - o.z];   // (away from the rest of the wall)
    quad(pos, uv, e.f0, e.f1, e.b1, e.b0, 0, WALL_T, e.y0, e.y1, out);
    quad(cpos, cuv, e.c0, e.c1, e.c2, e.c3, 0, 0.6, 0, 0.12, out);
  }
  if (!pos.length) return;
  const mk = (pp, uu) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uu, 2)); g.computeVertexNormals(); return g; };
  areaAt(pts[0][0], pts[0][1]).base.add('stone', mk(pos, uv), new THREE.Matrix4(), '#c0b8ac');
  areaAt(pts[0][0], pts[0][1]).base.add('concrete', mk(cpos, cuv), new THREE.Matrix4(), '#9e9890');
}

/* ---------- the places ---------- */
// Meghtal's Mall: lamp posts all along its lake side (iron posts, glass lanterns), every 12 m
function meghtalMall(road) {
  const P = road.pts, n = P.length, hw = road.w / 2;
  for (let i = road.mall + 2; i < n - 2; i += 6) {
    const [x, z, y] = P[i], a = P[i - 2], b = P[i + 2], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l;
    // (the lake side: whichever side is nearer the water)
    let nx = -tz, nz = tx; if (hillLakeD(x + nx * 8, z + nz * 8) > hillLakeD(x - nx * 8, z - nz * 8)) { nx = -nx; nz = -nz; }
    const px = x + nx * (hw + 0.8), pz = z + nz * (hw + 0.8), py = Math.max(y, hAt(px, pz));
    if (kept(px, pz)) continue;
    frame(px, py, pz, Math.atan2(tx, tz));
    bbox('metal', '#1e2a22', 0.12, 0.5, 0.12, 0, 0.25, 0); box('metal', '#1e2a22', 0.07, 3.3, 0.07, 0, 1.9, 0);
    box('glassLit', '#ffffff', 0.3, 0.42, 0.3, 0, 3.75, 0); box('metal', '#1e2a22', 0.38, 0.06, 0.38, 0, 4.0, 0); box('metal', '#1e2a22', 0.36, 0.05, 0.36, 0, 3.52, 0);
    lampAt(0, 3.7, 0);
    solid(px, pz, 0, 0.1, 0.1, py - 1, py + 4.1);
  }
}
function chowk(p, R, name = 'Nainital', title = 'The Mall \u00b7 Lake View') {
  frame(p.x, p.y, p.z, p.yaw);
  const W = p.hw * 2, D = p.hd * 2;
  // the view railing round the back and sides (green iron), with benches looking out
  const rail = (x0, z0, x1, z1) => { const len = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0); box('metal', '#2e6a3a', 0.06, 0.06, len, (x0 + x1) / 2, 0.95, (z0 + z1) / 2, ry); box('metal', '#2e6a3a', 0.05, 0.05, len, (x0 + x1) / 2, 0.5, (z0 + z1) / 2, ry); for (let k = 0; k <= len / 2; k++) { const t = k / (len / 2); box('metal', '#2e6a3a', 0.07, 1.0, 0.07, lerp(x0, x1, t), 0.5, lerp(z0, z1, t)); } };
  rail(-W / 2, -D / 2, W / 2, -D / 2); rail(-W / 2, -D / 2, -W / 2, D / 2 - 1.5); rail(W / 2, -D / 2, W / 2, D / 2 - 6);
  solidL(0, -D / 2, W / 2, 0.06, 0, p.y - 2, p.y + 1.3, false, p.y + 0.98);   // (the railing as drawn: its top rail at 0.95)
  solidL(-W / 2, -0.75, 0.06, (D - 1.5) / 2, 0, p.y - 2, p.y + 1.3, false, p.y + 0.98); solidL(W / 2, -3, 0.06, (D - 6) / 2, 0, p.y - 2, p.y + 1.3, false, p.y + 0.98);
  for (const x of [-W / 3, 0, W / 3 - 2]) { seatHere(x, 0.5, -D / 2 + 1.2, p.yaw + Math.PI, 'The Mall'); bbox('wood', '#6a4a2a', 1.8, 0.07, 0.45, x, 0.46, -D / 2 + 1.2); bbox('wood', '#6a4a2a', 1.8, 0.4, 0.06, x, 0.75, -D / 2 + 1.42, 0, -0.15); for (const s of [-1, 1]) box('metal', '#2a2a2a', 0.06, 0.46, 0.45, x + s * 0.8, 0.23, -D / 2 + 1.2); seatSolid(x, -D / 2 + 1.2, 0.9, 0.225, 0.495, -D / 2 + 1.44, 0.95); }
  board(sign([title, name + ' \u00b7 ' + (Math.round(ELEV + p.y)).toLocaleString('en-US') + ' m'], { bg: '#2e5a3a', fg: '#f6f0d8', border: '#e8d8a0' }), 2.4, 0.6, -W / 2 + 2.2, 1.9, D / 2 - 1.2, 0);
  for (const s of [-1, 1]) box('wood', '#4a3422', 0.1, 1.9, 0.1, -W / 2 + 2.2 + s * 1.1, 0.95, D / 2 - 1.25); for (const s of [-1, 1]) postL(-W / 2 + 2.2 + s * 1.1, D / 2 - 1.25, 1.9);
  // lamp posts at the corners
  for (const [x, z] of [[-W / 2 + 0.5, -D / 2 + 0.5], [W / 2 - 0.5, -D / 2 + 0.5], [-W / 2 + 0.5, D / 2 - 0.5]]) { lampAt(x, 3.45, z); solidL(x, z, 0.08, 0.08, 0, p.y - 1, p.y + 4, true);   // (T16 F7: the post stops you)
    box('metal', '#2a2a2a', 0.1, 3.4, 0.1, x, 1.7, z); box('glassLit', '#ffffff', 0.32, 0.4, 0.32, x, 3.55, z); box('metal', '#2a2a2a', 0.42, 0.06, 0.42, x, 3.78, z); }
  temple(...(() => { const e = F.elements, u = W / 2 - 3.2, v = D / 2 - 3.2; return [e[12] + u * e[0] + v * e[8], p.y, e[14] + u * e[2] + v * e[10], p.yaw + Math.PI]; })());
  // a raised stone bed of marigolds in the middle, and a flagpole
  frame(p.x, p.y, p.z, p.yaw);
  bbox('stone', '#c8c0b0', 3.0, 0.5, 2.0, -2, 0.25, 0); box('concrete', '#5a4430', 2.7, 0.06, 1.7, -2, 0.5, 0);
  for (let k = 0; k < 40; k++) { const u = -3.25 + (k % 8) * 0.36, v = -0.7 + Math.floor(k / 8) * 0.35; const e = F.elements; BEDS.push([e[12] + u * e[0] + v * e[8], p.y + 0.52, e[14] + u * e[2] + v * e[10], k]); }
  cyl('metal', '#d8d8d8', 0.05, 0.035, 7, -0.2, 3.5, 0.6, 8);
  box('cloth', '#ff7a10', 1.1, 0.7, 0.01, 0.37, 6.6, 0.6);
  solidL(-2, 0, 1.5, 1.0, 0, p.y - 1, p.y + 0.52); postL(-0.2, 0.6, 7);
  // the tapri along the left railing, facing into the square
  tapri(p, -W / 2 + 1.6, 0.6, Math.PI / 2);
}
// a tea tapri: a plank counter under a blue tarp on bamboo poles, a bench in front; (u, v) on the pad, facing ry
function tapri(p, u, v, ry) {
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw), wx = p.x + u * c + v * s, wz = p.z - u * s + v * c, yaw = p.yaw + ry;
  frame(wx, p.y, wz, yaw);
  // (local: x along the counter, +z toward the customer)
  const old = oldAt(wx, wz); if (old) oldTapri(TOOLS, p); else {
  bbox('wood', '#7a5a3a', 2.2, 0.95, 0.55, 0, 0.475, 0.2, 0, 0, 0, 1.2);                 // the counter: planks
  for (let k = 0; k < 5; k++) box('wood', k % 2 ? '#6a4a2e' : '#7e5e3e', 2.22, 0.02, 0.57, 0, 0.12 + k * 0.19, 0.2);
  bbox('wood', '#8a6a48', 2.3, 0.05, 0.65, 0, 0.97, 0.22);                                // its top
  bbox('wood', '#6a4a2e', 2.2, 1.0, 0.06, 0, 1.45, -0.95);                                // the back: a shelf board
  box('wood', '#7a5a3a', 2.1, 0.04, 0.3, 0, 1.3, -0.8); box('wood', '#7a5a3a', 2.1, 0.04, 0.3, 0, 1.7, -0.8);
  for (const [x, z] of [[-1.15, 0.5], [1.15, 0.5], [-1.15, -1.0], [1.15, -1.0]]) cyl('wood', '#a8905a', 0.045, 0.04, 2.45, x, 1.22, z, 6);
  bbox('cloth', '#2a5a9a', 2.8, 0.03, 2.2, 0, 2.42, -0.2, 0, 0.12);                       // the blue tarp
  box('cloth', '#2a5a9a', 2.8, 0.35, 0.02, 0, 2.3, 0.88, 0, 0.05);
  board(sign(['TEA', 'Buns \u00b7 Noodles \u00b7 Omelette'], { bg: '#f2f0ea', fg: '#a8281e' }), 1.3, 0.38, 0, 2.05, 0.53);
  // the bench in front, for sitting with the glass
  bbox('wood', '#6a4a2e', 1.6, 0.06, 0.36, 0, 0.45, 1.75); for (const x of [-0.7, 0.7]) bbox('wood', '#5a3e26', 0.06, 0.45, 0.32, x, 0.22, 1.75);
  }
  seatHere(0, 0.5, 1.75, yaw + Math.PI, 'the tea stall'); seatSolid(0, 1.75, 0.8, 0.18, 0.48);
  solidL(0, -0.25, 1.2, 0.8, 0, p.y - 1, p.y + 2.4);
  const e = F.elements;
  town.shops.push({ kind: 'tapri', name: SHOP_KINDS.tapri.name, x: wx, y: p.y, z: wz, yaw, W: 2.2, D: 1.1, B: 0, SD: 0, sw: 2.2, tapri: true, old,
    spot: { x: wx + 1.15 * e[8], z: wz + 1.15 * e[10] } });
}
function junction(p) {
  frame(p.x, p.y, p.z, p.yaw);
  // the bus shelter
  bbox('concrete', '#d8d4cc', 3.6, 2.4, 0.15, 0, 1.2, -1.2); for (const s of [-1, 1]) bbox('concrete', '#d8d4cc', 0.15, 2.4, 1.6, s * 1.75, 1.2, -0.5);
  bbox('tin', '#2e5a7a', 4.0, 0.06, 2.4, 0, 2.5, -0.3, 0, -0.08); bbox('concrete', '#b8b4ac', 3.2, 0.08, 0.45, 0, 0.45, -0.9);
  board(sign(['BUS STOP', 'Nainital \u00b7 Sankri \u00b7 Valley'], { bg: '#f2c21e', fg: '#1a1a1a' }), 2.0, 0.5, 0, 2.1, -1.1);
  solidL(0, -1.2, 1.8, 0.1, 0, p.y - 1, p.y + 2.6);
  for (const s of [-1, 1]) solidL(s * 1.75, -0.5, 0.075, 0.8, 0, p.y - 1, p.y + 2.4, true, undefined, false); seatSolid(0, -0.9, 1.6, 0.225, 0.49);
  // the signpost to the two places
  bbox('metal', '#e8e8e8', 0.08, 2.6, 0.08, p.hw - 0.6, 1.3, p.hd - 0.4); solidL(p.hw - 0.6, p.hd - 0.4, 0.1, 0.1, 0, p.y - 1, p.y + 3);
  board(sign(['Nainital \u2192', 'Hill station'], { bg: '#1e6a3a', fg: '#ffffff' }), 1.4, 0.35, p.hw - 0.6, 2.35, p.hd - 0.35);
  board(sign(['\u2190 Sankri', 'Trek start \u00b7 Kedarkantha'], { bg: '#1e6a3a', fg: '#ffffff' }), 1.4, 0.35, p.hw - 0.6, 1.9, p.hd - 0.35);
}
// a full jute sack standing on the ground: bulging, slumped to one side, its neck gathered and tied
function sack(x, z, ry, k, y = 0, c = '#a08a5c') {
  const g = new THREE.CylinderGeometry(0.5, 0.5, 1, 18, 16, true), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const h = P.getY(i) + 0.5, a = Math.atan2(P.getZ(i), P.getX(i));
    const u = h / 0.88, r = h < 0.88 ? 0.09 + 0.2 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u - 0.4) / 0.6, 2.6)), 0.55) - (h < 0.04 ? 0.03 : 0) : 0.09 + (h - 0.88) * 0.45;
    const f = r * (1 + 0.05 * Math.sin(a * 5 + h * 9) + 0.03 * Math.sin(a * 11 - h * 6));
    P.setXYZ(i, Math.cos(a) * f * 1.12 + h * h * 0.07, h * 0.74, Math.sin(a) * f * 0.9);
  }
  g.scale(k, k, k); g.deleteAttribute('uv'); g.deleteAttribute('normal'); const w = mergeVertices(g, 1e-3); w.computeVertexNormals(); K.detail.add('cloth', w, L(x, y, z, 0, ry), c);
}
function trailhead(p, trek) {
  frame(p.x, p.y, p.z, p.yaw);
  // the trek board: two posts and a painted map
  const climb = trek ? trek.climb : 0, len = trek ? (trek.len / 1000).toFixed(1) : '?';
  for (const s of [-1, 1]) bbox('wood', '#4a3422', 0.14, 2.6, 0.14, -p.hw + 2 + s * 1.3, 1.3, -p.hd + 1);
  if (oldAt(p.x, p.z)) board(trekBoard(TOOLS, 'KEDARKANTHA PATH', `${len} km · Summit ${Math.round(ELEV + (trek ? trek.pts.at(-1)[2] : 0)).toLocaleString('en-US')} m · Forest Range Office`), 2.8, 0.75, -p.hw + 2, 1.95, -p.hd + 1.08);
  else board(sign(['KEDARKANTHA TREK', `${len} km \u00b7 climb ${climb} m \u00b7 summit ${Math.round(ELEV + (trek ? trek.pts.at(-1)[2] : 0)).toLocaleString('en-US')} m`, 'Start here \u2191  Carry water \u00b7 Do not litter'], { bg: '#2a4a2a', fg: '#f6f0d8', border: '#d8c890' }), 2.8, 1.0, -p.hw + 2, 1.95, -p.hd + 1.08);
  bbox('wood', '#5a3e26', 3.2, 0.12, 0.3, -p.hw + 2, 2.55, -p.hd + 1); for (const s of [-1, 1]) postL(-p.hw + 2 + s * 1.3, -p.hd + 1, 2.6, 0.08);
  // (the parked jeep is a real one: jeeps.js)
  // the village name and some sacks of potatoes waiting for the jeep
  for (let k = 0; k < 4; k++) sack(-1 + k * 0.6, p.hd - 1.0, k * 1.3, 0.92 + (k * 37 % 10) / 50);
  frame(p.x, p.y, p.z, p.yaw);
  if (oldAt(p.x, p.z)) board(trekBoard(TOOLS, 'SANKRI', 'Motor road ends here'), 1.6, 0.4, -p.hw + 0.8, 1.8, p.hd - 0.6);
  else board(sign(['SANKRI', 'Road ends \u00b7 Trek begins'], { bg: '#f2f0ea', fg: '#1a1a1a', border: '#1a1a1a' }), 1.6, 0.4, -p.hw + 0.8, 1.8, p.hd - 0.6);
  box('wood', '#4a3422', 0.1, 1.8, 0.1, -p.hw + 0.8, 0.9, p.hd - 0.65); postL(-p.hw + 0.8, p.hd - 0.65, 1.8);
  tapri(p, -p.hw + 2.4, 1.0, Math.PI / 2);   // and a tapri, for the chai before the climb
}
function summit(p, name) {
  frame(p.x, p.y, p.z, p.yaw);
  // a cairn with a trident, red cloth and bells, and flags strung out from it
  for (let k = 0; k < 6; k++) bbox('stone', '#a8a49c', 1.6 - k * 0.22, 0.35, 1.5 - k * 0.2, 0, 0.18 + k * 0.35, 0, k * 0.5);
  const e = F.elements, top = new THREE.Vector3(p.x, p.y + 2.2, p.z);
  cyl('metal', '#2a2a2a', 0.03, 0.03, 1.6, 0, 2.9, 0, 5);
  for (const o of [-0.18, 0, 0.18]) cyl('metal', '#2a2a2a', 0.02, 0.008, o ? 0.35 : 0.45, o, 3.8, 0, 4);
  box('metal', '#2a2a2a', 0.4, 0.03, 0.03, 0, 3.62, 0);
  box('cloth', '#c8141e', 0.3, 0.5, 0.02, 0.05, 3.1, 0.05, 0.3);
  for (const o of [-0.25, 0.25]) cyl('brass', '#b08a40', 0.07, 0.05, 0.12, o, 3.3, 0, 8);
  solidL(0, 0, 0.9, 0.85, 0, p.y - 1, p.y + 4);
  for (let k = 0; k < 3; k++) {
    const a = k * 2.1 + 0.4, r = 6.5, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, y = hAt(x, z);
    frame(x, y, z, 0); bbox('wood', '#5a4a3a', 0.08, 1.6, 0.08, 0, 0.8, 0);
    flags(top, new THREE.Vector3(x, y + 1.55, z), 14, 0.35);
  }
  frame(p.x, p.y, p.z, p.yaw);
  board(sign([name, (Math.round(ELEV + p.y)).toLocaleString('en-US') + ' m'], { bg: '#f2f0ea', fg: '#8a1a0a', border: '#8a1a0a' }), 1.4, 0.35, 2.4, 1.25, 0.6, 0.5);
  box('wood', '#4a3422', 0.08, 1.2, 0.08, 2.4, 0.6, 0.55); postL(2.4, 0.55, 1.2);
}
function viewpoint(p, name) {
  frame(p.x, p.y, p.z, p.yaw);
  bbox('wood', '#6a4a2a', 1.8, 0.07, 0.45, 0, 0.46, -1.5); bbox('wood', '#6a4a2a', 1.8, 0.4, 0.06, 0, 0.75, -1.72, 0, 0.15);
  for (const s of [-1, 1]) box('wood', '#5a3a22', 0.07, 0.46, 0.45, s * 0.8, 0.23, -1.5);
  board(sign([name, (Math.round(ELEV + p.y)).toLocaleString('en-US') + ' m'], { bg: '#2e5a3a', fg: '#f6f0d8' }), 1.6, 0.4, 2.2, 1.6, 0, -0.6);
  box('wood', '#4a3422', 0.1, 1.6, 0.1, 2.2, 0.8, -0.05); postL(2.2, -0.05, 1.6); seatSolid(0, -1.5, 0.9, 0.225, 0.495, -1.73, 0.95);
  const a = new THREE.Vector3(p.x - 3, p.y + 2.4, p.z - 3), b = new THREE.Vector3(p.x + 3, p.y + 2.2, p.z + 3);
  for (const q of [a, b]) { frame(q.x, hAt(q.x, q.z), q.z, 0); bbox('wood', '#5a4a3a', 0.08, q.y - hAt(q.x, q.z) + 0.05, 0.08, 0, (q.y - hAt(q.x, q.z)) / 2, 0); }
  flags(a, b, 18, 0.5);
}

/* ---------- benches at the viewpoints ---------- */
// a seat in the current frame: (u, v) local, y = seat top above the frame, facing world yaw
function seatHere(u, y, v, yaw, name) {
  const e = F.elements; town.seats.push({ x: e[12] + u * e[0] + v * e[8], z: e[14] + u * e[2] + v * e[10], y: e[13] + y, yaw, name });
}
// the bench faces local +z (the view). Park benches in the town and by the lake, forest-department
// plank benches on the lower trek, stone slab benches up high where no wood grows
function bench(b, R) {
  frame(b.x, b.y, b.z, b.yaw);
  const high = b.high ?? (b.where === 'trek' && b.y > 150), park = b.where !== 'trek';
  // a flagstone base, deep enough to sit into the slope
  bbox('stone', park ? '#b8b0a2' : '#8e887c', 2.7, 1.4, 2.0, 0, -0.64, -0.1, 0, 0, 0, 1.0);
  const top = 0.06;
  if (park) {           // green cast-iron ends, wooden slats, a back of slats
    for (const s of [-1, 1]) {
      box('metal', '#2e5a3a', 0.07, 0.46, 0.5, s * 0.85, top + 0.23, 0); box('metal', '#2e5a3a', 0.07, 0.5, 0.07, s * 0.85, top + 0.7, -0.27, 0, -0.18);
      box('metal', '#2e5a3a', 0.07, 0.05, 0.45, s * 0.85, top + 0.66, -0.02);     // armrest
    }
    for (let k = 0; k < 4; k++) box('wood', '#8a5a32', 1.84, 0.035, 0.1, 0, top + 0.46, -0.18 + k * 0.12);
    for (let k = 0; k < 3; k++) box('wood', '#8a5a32', 1.84, 0.09, 0.03, 0, top + 0.6 + k * 0.12, -0.29 - k * 0.02, 0, -0.18);
  } else if (!high) {   // a plank bench on log legs with a plank back
    for (const s of [-1, 1]) { cyl('wood', '#5a3e26', 0.09, 0.08, 0.46, s * 0.75, top + 0.23, 0.02, 7); cyl('wood', '#5a3e26', 0.07, 0.06, 0.9, s * 0.75, top + 0.45, -0.26, 7); }
    box('wood', '#7a5434', 1.9, 0.07, 0.42, 0, top + 0.47, 0, 0, 0, 0, 0.8);
    box('wood', '#7a5434', 1.9, 0.22, 0.05, 0, top + 0.78, -0.27, 0, -0.12, 0, 0.8);
  } else {              // two stone blocks under a slab, a low dry-stone back
    for (const s of [-1, 1]) box('stone', '#9a948a', 0.4, 0.42, 0.42, s * 0.7, top + 0.21, 0, R() * 0.1, 0, 0, 1.0);
    box('stone', '#aaa49a', 1.9, 0.1, 0.5, 0, top + 0.47, 0, (R() - 0.5) * 0.04, 0, 0, 1.0);
    box('stone', '#8a847a', 2.0, 0.34, 0.26, 0, top + 0.66, -0.36, 0, 0, 0, 1.0);
  }
  floorL(0, -0.1, 1.35, 1.0, b.y + top);   // (the flagstones: feet go on them, not into them)
  if (park) seatSolid(0, 0, 0.92, 0.25, top + 0.48, -0.31, top + 0.89); else if (!high) seatSolid(0, 0, 0.95, 0.21, top + 0.505, -0.28, top + 0.89); else seatSolid(0, 0, 0.95, 0.25, top + 0.52, -0.36, top + 0.83, 0.13);
  seatHere(0, top + 0.5, 0.02, b.yaw, b.where === 'trek' ? 'A bench with a view' : b.where === 'lake' ? 'A bench by Naini Lake' : 'A bench on the hill road');
}

/* ---------- along the treks: a path you can follow ---------- */
// edging stones, stone steps on the steep pitches, a cairn every so often, and boards giving the
// distance on to the top
function trekside(t) {
  const P = t.pts, n = P.length, R = rng(900 + n);
  const tan = i => { const a = P[Math.max(0, i - 2)], b = P[Math.min(n - 1, i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  let left = 0; const rem = new Float32Array(n); for (let i = n - 2; i >= 0; i--) rem[i] = rem[i + 1] + Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]);
  for (let i = 2; i < n - 2; i++) {
    const [x, z] = P[i], [tx, tz] = tan(i), yaw = Math.atan2(tx, tz);
    // edging stones, on alternate sides
    if (i % 2 === 0) {
      const s = (i / 2) % 2 ? 1 : -1, o = 1.45 + R() * 0.3, sx = x - tz * s * o, sz = z + tx * s * o;
      frame(sx, hAt(sx, sz) - 0.06, sz, R() * 6.28);
      const v = 150 + R() * 50 | 0; box('stone', `rgb(${v},${v - 4},${v - 10})`, 0.3 + R() * 0.2, 0.18 + R() * 0.14, 0.25 + R() * 0.18, 0, 0.08, 0, 0, R() * 0.3, R() * 0.3, 1.2);
    }
    // stone steps where it climbs steeply
    const g = (hAt(P[i + 1][0], P[i + 1][1]) - hAt(x, z)) / Math.hypot(P[i + 1][0] - x, P[i + 1][1] - z);
    if (Math.abs(g) > 0.3) { frame(x, hAt(x, z) - 0.05, z, yaw); box('stone', '#a8a298', 1.6, 0.5, 0.42, 0, -0.16, 0, 0, 0, 0, 1.0); }
    // a cairn every 60 m
    if (i % 30 === 15) {
      const s = (i / 30 | 0) % 2 ? 1 : -1, cx = x - tz * s * 2.0, cz = z + tx * s * 2.0, cy = hAt(cx, cz);
      frame(cx, cy, cz, R() * 6.28);
      for (let k = 0; k < 4; k++) box('stone', k % 2 ? '#9a968e' : '#b4aea4', 0.55 - k * 0.11, 0.2, 0.5 - k * 0.1, 0, 0.1 + k * 0.19, 0, k * 0.7, 0, 0, 1.2);
      solid(cx, cz, 0, 0.28, 0.28, cy - 1, cy + 0.8);   // (the cairn's top stone at ~0.77)
    }
    // a board every 400 m: how far to the top, facing those coming up
    if (i % 200 === 40 && rem[i] > 150) {
      const s = 1, bx = x - tz * s * 2.1, bz = z + tx * s * 2.1, by = hAt(bx, bz);
      frame(bx, by, bz, yaw + Math.PI);
      bbox('wood', '#4a3422', 0.09, 1.5, 0.09, 0, 0.75, 0); postL(0, 0, 1.5);
      board(sign([t.top + ' \u2191', (rem[i] / 1000).toFixed(1) + ' km \u00b7 keep to the path'], { bg: '#2a4a2a', fg: '#f6f0d8' }), 1.1, 0.3, 0, 1.4, 0.06);
    }
  }
}
/* ---------- a trek campsite: dome tents round a fire by the stall ---------- */
const TENTS = ['#e86a10', '#f2c21e', '#2a8a4a', '#2a5ab8', '#c8281e'];
function campsite(st, R) {
  const spots = [];
  for (let k = 0; k < 160 && spots.length < 4; k++) {
    const a = R() * 6.28, r = 5 + R() * 16, x = st.x + Math.cos(a) * r, z = st.z + Math.sin(a) * r;
    const sl = Math.max(Math.abs(hAt(x + 1.2, z) - hAt(x - 1.2, z)), Math.abs(hAt(x, z + 1.2) - hAt(x, z - 1.2))) / 2.4;
    if (sl > 0.65 || pathAt(x, z) > 0.1 || townSolid(x, z) || spots.some(q => Math.hypot(q[0] - x, q[1] - z) < 3.4)) continue;
    spots.push([x, z]);
  }
  spots.forEach(([x, z], i) => {
    const y = Math.max(hAt(x - 1, z), hAt(x + 1, z), hAt(x, z - 1.2), hAt(x, z + 1.2)), yaw = Math.atan2(st.x - x, st.z - z);
    frame(x, y - 0.05, z, yaw);
    const th = 1.2 + (y - Math.min(hAt(x - 1.3, z), hAt(x + 1.3, z), hAt(x, z - 1.5), hAt(x, z + 1.5))) * 1.5;
    bbox('stone', '#8a8478', 2.4, th, 2.8, 0, -th / 2, 0, 0, 0, 0, 1.0);   // a levelled stone terrace under it
    const g = new THREE.SphereGeometry(1.1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, 0.78, 1.3);
    K.detail.add('cloth', g, L(0, 0, 0), TENTS[(i + (R() * 5 | 0)) % TENTS.length]);
    box('cloth', '#2a2a2a', 0.7, 0.75, 0.04, 0, 0.36, 1.32, 0, -0.25);   // the open door
    for (const s of [-1, 1]) cyl('wire', '#c8c8c8', 0.008, 0.008, 1.8, s * 1.4, 0.2, 0.6, 3, true, 0, s * 1.1);   // guy lines
    solidL(0, 0, 1.0, 1.3, 0, y - 1, y + 1.5, true);   // (a tent: not to be vaulted)
  });
  console.log('town: camp', st.label, spots.length, 'tents');
  // the fire: a ring of stones, logs, embers that glow after dark
  const a = R() * 6.28, fx = st.x + Math.cos(a) * 4.2, fz = st.z + Math.sin(a) * 4.2;
  if (pathAt(fx, fz) < 0.1 && !townSolid(fx, fz)) {
    frame(fx, hAt(fx, fz) - 0.03, fz, 0);
    for (let k = 0; k < 9; k++) box('stone', '#7a766e', 0.22, 0.16, 0.18, Math.cos(k * 0.7) * 0.55, 0.06, Math.sin(k * 0.7) * 0.55, k * 0.7);
    for (let k = 0; k < 3; k++) cyl('wood', '#3a2618', 0.06, 0.06, 0.8, 0, 0.12, 0, 6, true, Math.PI / 2, k * 1.05);
    box('bulb', '#ffffff', 0.4, 0.05, 0.4, 0, 0.1, 0);
  }
}
/* ---------- Naini Lake: the boating jetty, the ticket booth, rowing boats and sailing boats ---------- */
const HULLS = ['#c8281e', '#2a5ab8', '#2a8a4a', '#f2c21e', '#e86a10', '#7a3ac8', '#1aa0b8'];
function hullGeo(len, w, h) {
  const sh = new THREE.Shape(), L2 = len / 2;
  sh.moveTo(0, L2); sh.bezierCurveTo(w * 0.45, L2 * 0.6, w / 2, 0, w / 2, -L2 * 0.6); sh.quadraticCurveTo(w / 2, -L2, 0, -L2); sh.quadraticCurveTo(-w / 2, -L2, -w / 2, -L2 * 0.6); sh.bezierCurveTo(-w / 2, 0, -w * 0.45, L2 * 0.6, 0, L2);
  const g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: 8 });
  g.rotateX(-Math.PI / 2); g.rotateY(Math.PI);   // shape y (length) -> +z the bow, extrusion -> up
  return g;
}
// one boat as parts added to kit `k` (in the current frame)
function boat(k, R, sail) {
  const c = HULLS[R() * HULLS.length | 0], len = sail ? 4.2 : 3.6, w = sail ? 1.5 : 1.35;
  k.add('boat', hullGeo(len, w, 0.42), L(0, -0.12, 0), c);
  k.add('boat', hullGeo(len * 0.9, w * 0.82, 0.05), L(0, 0.27, 0), '#5a4430');                       // inside
  for (const z of [-0.6, 0.5]) k.add('boat', boxUV(new THREE.BoxGeometry(w * 0.8, 0.05, 0.28), 1), L(0, 0.3, z), '#e8e0d0');   // seats
  if (sail) {
    k.add('boat', new THREE.CylinderGeometry(0.035, 0.045, 4.4, 6), L(0, 2.4, 0.5), '#e8e8e8');
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0, 3.8); sh.lineTo(1.9, 0.2); sh.closePath();
    k.add('boat', new THREE.ShapeGeometry(sh), L(0, 0.55, 0.45, 0, Math.PI / 2), '#f6f4ee');
  } else if (R() < 0.6) {   // a striped canopy on four posts
    for (const [a, b] of [[-0.5, -0.9], [0.5, -0.9], [-0.5, 0.2], [0.5, 0.2]]) k.add('boat', new THREE.CylinderGeometry(0.02, 0.02, 1.2, 4), L(a, 0.9, b), '#e8e8e8');
    k.add('boat', boxUV(new THREE.BoxGeometry(1.2, 0.05, 1.4), 1), L(0, 1.5, -0.35), R() < 0.5 ? '#f6f4ee' : c);
  }
}
const drifting = [];
function jetty(p, R) {
  frame(p.x, LL, p.z, p.yaw);   // local +z points out over the water
  const DL = 14;
  bbox('wood', '#7a5a3a', 2.8, 0.14, DL, 0, 0.55, DL / 2 - 1, 0, 0, 0, 0.8);
  for (let k = 0; k <= DL / 2; k++) for (const s of [-1, 1]) bbox('wood', '#4a3422', 0.16, 3.2, 0.16, s * 1.3, -1.0, k * 2 - 1, 0, 0, 0, 0.8);
  for (let k = 0; k <= DL / 2; k++) box('wood', '#5a4028', 0.08, 0.9, 0.08, 1.35, 1.05, k * 2 - 1);
  box('wood', '#6a4a2a', 0.08, 0.08, DL, 1.35, 1.45, DL / 2 - 1);
  // boats tied along the free side, nose in
  for (let k = 0; k < 5; k++) { frame(...(() => { const e = F.elements, u = -2.6, v = 1.5 + k * 2.3; return [e[12] + u * e[0] + v * e[8], LL + 0.12, e[14] + u * e[2] + v * e[10]]; })(), p.yaw - Math.PI / 2 + (R() - 0.5) * 0.15); boat(K.detail, R, false); frame(p.x, LL, p.z, p.yaw); }
  // the ticket booth on the shore
  const e = F.elements, bx = e[12] - 3 * e[8] + 2.6 * e[0], bz = e[14] - 3 * e[10] + 2.6 * e[2], by = hAt(bx, bz);
  frame(bx, by, bz, p.yaw);
  bbox('plaster', '#f0ece2', 2.2, 2.3, 1.8, 0, 1.15, 0); bbox('tin', '#2e5a7a', 2.8, 0.06, 2.4, 0, 2.4, 0, 0, 0.12);
  box('glass', '#ffffff', 1.0, 0.7, 0.04, 0, 1.4, 0.92);
  board(sign(['BOATING \u00b7 NAINI LAKE', 'Rowing Rs 210 \u00b7 Paddle Rs 300 \u00b7 Life jacket must'], { bg: '#1e4a8a', fg: '#ffffff' }), 2.2, 0.55, 0, 2.05, 0.93);
  solidL(0, 0, 1.15, 0.95, 0, by - 1, by + 2.5);
  frame(p.x, LL, p.z, p.yaw); solidL(1.35, DL / 2 - 1, 0.05, DL / 2, 0, LL, LL + 1.49, false, undefined, false);   // (the jetty's rail)
  town.deck = { x: p.x, z: p.z, cs: Math.cos(p.yaw), sn: Math.sin(p.yaw), hw: 1.4, v0: -1.5, v1: DL - 1, y: LL + 0.62 };
  // boats out on the water, drifting and bobbing (each one draw call)
  for (let k = 0; k < 5; k++) {
    const kit = new VKit(); F.identity(); boat(kit, R, k >= 3);
    const g = kit.build(town.mats, true); town.group.add(g);
    drifting.push({ g, a: R() * 6.28, r: LAKE.r * (0.25 + R() * 0.35), w: (R() < 0.5 ? 1 : -1) * (0.012 + R() * 0.01), ph: R() * 6 });
  }
}
// the jetty's deck to stand on
export function townFloor(x, z, y) {
  let best = null;
  const d = town.deck;
  if (d) { const dx = x - d.x, dz = z - d.z, u = dx * d.cs - dz * d.sn, v = dx * d.sn + dz * d.cs; if (Math.abs(u) < d.hw && v > d.v0 && v < d.v1 && y > d.y - 0.9) best = d.y; }
  // steps and landings: the highest tread under the feet that is no more than a step up
  const l = FLOORS.get(Math.floor(x / CG) + ',' + Math.floor(z / CG));
  if (l) for (const o of l) {
    if (o.y > y + 0.45 || (best != null && o.y <= best)) continue;
    const dx = x - o.x, dz = z - o.z;
    if (Math.abs(dx * o.cs - dz * o.sn) < o.hw && Math.abs(dx * o.sn + dz * o.cs) < o.hd) best = o.y;
  }
  // the top of a wall, a bench, a stall's roof, once up there (not reached by walking: you are stopped at its side)
  const c = COLL.get(Math.floor(x / CG) + ',' + Math.floor(z / CG));
  if (c) for (const o of c) {
    if (!o.stand) continue;
    const dx = x - o.x, dz = z - o.z, v = dx * o.sn + dz * o.cs, tp = topAt(o, v);
    if (tp > y + 0.25 || tp < y - 0.6 || (best != null && tp <= best)) continue;
    if (Math.abs(dx * o.cs - dz * o.sn) < o.hw + 0.05 && Math.abs(v) < o.hd + 0.05) best = tp;
  }
  return best;
}
// For a climb (double Space): the first thing ahead of feet at (x, y, z) going (dx, dz), within `reach`, standing
// anywhere from the knee to `maxUp` over the feet. Returns { top, enter, exit, stand, noVault } (exit null: it
// goes on further than `far`, like a roof), or null. Its top is that of the highest thing at the first step it is
// met, and the far edge is where nothing that high is left under the line.
export function townClimbScan(x, z, y, dx, dz, maxUp = 3.2, reach = 1.6, far = 4) {
  let enter = -1, top = -1e9, stand = false, off = null;
  for (let s = 0.15; s <= far; s += 0.05) {
    const px = x + dx * s, pz = z + dz * s, l = COLL.get(Math.floor(px / CG) + ',' + Math.floor(pz / CG));
    let here = -1e9, st = false, nv = false;
    if (l) for (const o of l) {
      if (o.y1 < y + 0.3 || o.y0 > y + maxUp) continue;
      const ex = px - o.x, ez = pz - o.z, u = ex * o.cs - ez * o.sn, v = ex * o.sn + ez * o.cs;
      if (Math.abs(u) <= o.hw + 0.02 && Math.abs(v) <= o.hd + 0.02 && topAt(o, v) > here) { here = topAt(o, v); st = o.stand; nv = o.noVault; }
    }
    if (enter < 0) {
      if (here > -1e9) { if (nv) return { noVault: true }; enter = s; top = here; stand = st; }
      else if (s > reach) return null;
    } else if (off == null) {   // (past its top: over the edge, or on to something lower, a bench's seat behind its back)
      if (here < top - 0.3) { if (here < y + 0.3) return { top, enter, exit: s, stand }; off = s; }
    } else if (here < y + 0.3) return { top, enter, exit: s, stand, step: off };
    else if (s - off > 0.8) return { top, enter, exit: off, stand };
  }
  return enter < 0 ? null : { top, enter, exit: off, stand };
}

/* ---------- build ---------- */
function townMats(lite, renderer) {
  // real materials (Poly Haven, CC0: public/assets/town): albedo with occlusion, and a normal map except on Low
  const arr = (s, srgb, an) => { const t = new THREE.DataArrayTexture(null, s, s, PICS.length + 1); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = an; t.needsUpdate = true; return t; };
  town.glow = { value: 0 };
  const U = { uGlow: town.glow, tTown: { value: arr(lite ? 512 : 1024, true, lite ? 4 : 8) }, tTownN: { value: lite ? null : arr(512, false, 4) } };
  town.ready = fillPictures(renderer, U, !lite).catch(e => console.warn('town pictures', e));
  renderer.domElement.addEventListener('webglcontextrestored', () => setTimeout(() => fillPictures(renderer, U, !lite).catch(() => { }), 0));
  atlas.tex = new THREE.CanvasTexture(atlas.canvas); atlas.tex.colorSpace = THREE.SRGBColorSpace; atlas.tex.anisotropy = 8;
  const mats = {
    solid: townMaterial({}, U, !lite), both: townMaterial({ side: THREE.DoubleSide }, U, !lite),
    paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
    sign: new THREE.MeshStandardMaterial({ map: atlas.tex, roughness: 0.75, side: THREE.DoubleSide, alphaTest: 0.5 }),
  };
  town.mats = mats;
  return mats;
}
function buildAreas(mats) {
  // meshes, area by area
  for (const b of blocks.values()) {
    const g = b.kit.build(mats, true); town.group.add(g);
    town.cells.push({ cx: b.cx, cz: b.cz, detail: null, group: g, r: BLOCK * 0.71 });
  }
  for (const a of areas.values()) {
    const detail = a.detail.build(mats, true); town.group.add(detail);
    town.cells.push({ cx: a.cx, cz: a.cz, detail, group: null, r: AREA * 0.71 });
  }
}
/* ---- the animation lab's yard (animations.html): the same builders, each piece put down on flat ground at (x, z).
   Nothing here is made for the lab: change a bench above and the lab's bench changes. Returns what was drawn, box by box. ---- */
export function buildYard(scene, at, renderer) {
  atlasInit(); areas.clear(); blocks.clear(); COLL.clear(); FLOORS.clear(); SOLIDS.length = 0;
  const mats = townMats(false, renderer), R = rng(5); DRAWN = [];
  // the road's edge, as roadside() makes it: parapet, steel barrier, the retaining wall
  const run = (o, bend) => { let prev = null; for (let i = 0; i < 4; i++) { const p = { i, x: o.x - 3 + i * 2, z: o.z, y: 0, nx: 0, nz: 1, g: 0, bend }; if (prev) railSeg(prev, p, 1); if (bend) railPost(p, Math.PI / 2, 1); prev = p; } };
  run(at.parapet, 0); run(at.barrier, 1);
  stoneWall([-4, -2, 0, 2, 4].map(d => [at.wall.x + d, at.wall.z, -0.3, at.wall.h, 0, 1]));
  stall({ x: at.stall.x, y: 0, z: at.stall.z, yaw: Math.PI, hw: 2.9, hd: 2.2 }, 'Tiffin Top Tea', 0);
  bench({ ...at.park, y: 0, yaw: 0, where: 'town' }, R); bench({ ...at.plank, y: 0, yaw: 0, where: 'trek', high: false }, R); bench({ ...at.slab, y: 0, yaw: 0, where: 'trek', high: true }, R);
  chowk({ ...at.mall, y: 0, yaw: 0, hw: 11, hd: 7 }, R);
  atlas.tex.needsUpdate = true; buildAreas(mats); scene.add(town.group);
  const out = DRAWN; DRAWN = null; return out;
}
export function buildTown(scene, lite, renderer) {
  const hl = land.hills; if (!hl) return;
  atlasInit(); areas.clear(); COLL.clear(); FLOORS.clear(); SOLIDS.length = 0; KEEP.length = 0;
  const mats = townMats(lite, renderer);
  const R = rng(1717);
  // roads first (their furniture), then the town, the village, the places
  const chowkPad = hl.pads.find(p => p.kind === 'chowk'), thPad = hl.pads.find(p => p.kind === 'trailhead'), flatsPad = hl.pads.find(p => p.kind === 'flats');
  town.chowk = chowkPad; town.trailhead = thPad; town.flats = flatsPad;
  // ground to keep open at the road's edge: every plot and pad front, and wherever a trek or path meets a road
  for (const p of [...hl.plots, ...hl.pads]) keepFront(p);
  for (const p of hl.plots) keep(p.x, p.z, p.yaw, p.hw + 1.5, p.hd + 1.5);   // (and its sides: no rail through a shop)
  const crossings = [...hl.treks.map(t => t.pts), ...(hl.paths || [])];
  for (const r of hl.roads) for (let i = 0; i < r.pts.length; i += 2) {
    const [x, z] = r.pts[i];
    for (const pts of crossings) for (let k = 0; k < pts.length; k += 2) { const q = pts[k]; if (Math.abs(q[0] - x) + Math.abs(q[1] - z) < r.w / 2 + 3) { keep(q[0], q[1], 0, 3, 3); break; } }
  }
  indexRoads(hl.roads); town.roads = hl.roads; town.roadClear = roadClear;   // (and for the tests)
  hl.roads.forEach((r, i) => {
    const len = (r.pts.length - 1) * 2;
    roadside({ ...r, ri: i, town: [chowkPad, thPad, flatsPad][i] }, ['Nainital', 'Sankri', 'Meghtal'][i], len);
  });
  // the shops: Nainital's in plot order, and in Sankri the two houses nearest the road head
  town.shops = [];
  hl.plots.filter(p => p.shop && p.town === 'Nainital').forEach((p, i) => { p.shop = NAINITAL_SHOPS[i % NAINITAL_SHOPS.length]; });
  hl.plots.filter(p => p.shop && p.town === 'Meghtal').forEach((p, i) => { p.shop = MEGHTAL_SHOPS[i] || false; });
  if (thPad) hl.plots.filter(p => p.town === 'Sankri').sort((a, b) => Math.hypot(a.x - thPad.x, a.z - thPad.z) - Math.hypot(b.x - thPad.x, b.z - thPad.z)).slice(0, SANKRI_SHOPS.length).forEach((p, i) => { p.shop = SANKRI_SHOPS[i]; });
  for (const p of hl.plots) { frame(p.x, p.y, p.z, p.yaw); house(p, R, p.town === 'Sankri'); }
  if (chowkPad) chowk(chowkPad, R);
  if (flatsPad) chowk(flatsPad, R, 'Meghtal', 'The Flats \u00b7 Megh Tal');
  if (hl.roads[2]) meghtalMall(hl.roads[2]);
  // the town's gateway: an arch over the road where the houses begin, with its name
  if (chowkPad) {
    const r1 = hl.roads[0].pts; let gi = r1.findIndex(q => Math.hypot(q[0] - chowkPad.x, q[1] - chowkPad.z) < 140);
    if (gi > 4) {
      const [x, z, y] = r1[gi], a = r1[gi - 2], b = r1[gi + 2], yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
      frame(x, y, z, yaw);   // (local x runs across the road: a pillar on each side)
      for (const s of [-1, 1]) { bbox('plaster', '#e8dcbc', 0.5, 5.2, 0.5, s * 3.6, 2.6, 0); solidL(s * 3.6, 0, 0.3, 0.3, 0, y - 1, y + 6); }
      bbox('plaster', '#c8541e', 7.8, 0.9, 0.5, 0, 5.4, 0); bbox('tin', '#9a3a26', 8.4, 0.08, 1.1, 0, 5.95, 0);
      board(sign(['Welcome to NAINITAL', 'Altitude ' + Math.round(ELEV + y).toLocaleString('en-US') + ' m \u00b7 Drive slowly \u00b7 Keep the hills clean'], { bg: '#c8541e', fg: '#fff6d8' }), 6.4, 0.8, 0, 5.4, 0.26);
      board(sign(['Thank you for visiting', 'Nainital \u00b7 Come again'], { bg: '#c8541e', fg: '#fff6d8' }), 6.4, 0.8, 0, 5.4, -0.26, Math.PI);
    }
  }
  for (const p of hl.pads) if (p.kind === 'junction') junction(p);
  // Meghtal's gateway, where the climb meets the Mall
  if (hl.roads[2]?.mall) {
    const r3 = hl.roads[2].pts, gi = Math.max(4, hl.roads[2].mall - 3), [x, z, y] = r3[gi], a = r3[gi - 2], b = r3[gi + 2], yaw = Math.atan2(b[0] - a[0], b[1] - a[1]), hw = hl.roads[2].w / 2 + 0.9;
    frame(x, y, z, yaw);
    for (const s of [-1, 1]) { bbox('plaster', '#e8dcbc', 0.5, 5.2, 0.5, s * hw, 2.6, 0); solidL(s * hw, 0, 0.3, 0.3, 0, y - 1, y + 6); }
    bbox('plaster', '#2e5a7a', hw * 2 + 0.6, 0.9, 0.5, 0, 5.4, 0); bbox('tin', '#1e3a5a', hw * 2 + 1.2, 0.08, 1.1, 0, 5.95, 0);
    board(sign(['Welcome to MEGHTAL', 'Altitude ' + Math.round(ELEV + y).toLocaleString('en-US') + ' m \u00b7 The town above the clouds'], { bg: '#2e5a7a', fg: '#fff6d8' }), hw * 2 - 0.6, 0.8, 0, 5.4, 0.26);   // (as Nainital's: the road runs on into the town)
    board(sign(['Thank you for visiting', 'Meghtal \u00b7 Drive slowly down the hill'], { bg: '#2e5a7a', fg: '#fff6d8' }), hw * 2 - 0.6, 0.8, 0, 5.4, -0.26, Math.PI);
  }
  // where the Snow View Point trail leaves the town: a small board by the path
  const t2 = hl.treks[1];
  if (t2) {
    const [x, z] = t2.pts[3], a = t2.pts[1], b = t2.pts[6], yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
    frame(x + Math.cos(yaw) * 1.6, hAt(x + Math.cos(yaw) * 1.6, z - Math.sin(yaw) * 1.6), z - Math.sin(yaw) * 1.6, yaw + Math.PI);
    for (const s of [-1, 1]) bbox('wood', '#4a3422', 0.1, 1.9, 0.1, s * 0.75, 0.95, 0);
    board(sign(['SNOW VIEW TRAIL \u2191', `${(t2.len / 1000).toFixed(1)} km \u00b7 climb ${t2.climb} m \u00b7 views of the lake and the snows`], { bg: '#2a4a2a', fg: '#f6f0d8', border: '#d8c890' }), 1.8, 0.45, 0, 1.6, 0.06);
  }
  if (thPad) trailhead(thPad, hl.treks[0]);
  hl.pads.filter(p => p.kind === 'stall').forEach((p, i) => stall(p, p.name || 'Noodle Point', i));
  for (const t of hl.treks) trekside(t);
  town.stalls.forEach((st, i) => { if (/camp/i.test(st.label)) campsite(st, R); });
  for (const p of hl.pads) if (p.kind === 'jetty') jetty(p, R);
  for (const b of hl.benches || []) bench(b, R);
  // a chai stall at the road head too
  for (const p of hl.pads) {
    if (p.kind === 'summit') summit(p, 'KEDARKANTHA');
    if (p.kind === 'viewpoint') viewpoint(p, 'SNOW VIEW POINT');
  }
  // prayer flags across the trek here and there (near the stalls)
  for (const st of town.stalls) { const a = new THREE.Vector3(st.x - 3, st.y + 3, st.z), b = new THREE.Vector3(st.x + 3, st.y + 2.6, st.z + 2); flags(a, b, 12, 0.3); for (const q of [a, b]) { frame(q.x, hAt(q.x, q.z), q.z, 0); bbox('wood', '#5a4a3a', 0.07, q.y - hAt(q.x, q.z) + 0.05, 0.07, 0, (q.y - hAt(q.x, q.z)) / 2, 0); } }
  atlas.tex.needsUpdate = true;
  if (atlas.n > AC * AR) console.warn('town: sign atlas overflow', atlas.n); else console.log('town: signs', atlas.n, '/', AC * AR);
  buildAreas(mats);
  town.treks = hl.treks.map(t => {
    // distance left to the top and climb left, from each point
    const n = t.pts.length, left = new Float32Array(n), up = new Float32Array(n);
    for (let i = n - 2; i >= 0; i--) { const a = t.pts[i], b = t.pts[i + 1]; left[i] = left[i + 1] + Math.hypot(b[0] - a[0], b[1] - a[1]); up[i] = up[i + 1] + Math.max(0, b[2] - a[2]); }
    return { ...t, left, up };
  });
  scene.add(town.group);
}

/* ---------- each frame ---------- */
let lastNear = 0;
export function updateTown(dt, t, player, camera) {
  if (!town.cells.length) return;
  const cx = camera.position.x, cz = camera.position.z;
  for (const c of town.cells) {
    // (distance to the block's nearest edge, near enough, so a big block next to you is never hidden)
    const d = Math.max(0, Math.hypot(c.cx - cx, c.cz - cz) - c.r + AREA * 0.71), G = 1100 * Math.max(1, VIEW.k), D = 300 * VIEW.k * LOAD.far;
    if (c.group) c.group.visible = d < (c.group.visible ? G * 1.06 : G);
    if (c.detail) {
      c.detail.visible = d < (c.detail.visible ? D * 1.08 : D);
      // (small things cast shadows only near you: further off they are too small to see in the far cascades, but
      // each still cost a draw in every one of them)
      const sh = d < 150 * LOAD.far; if (sh !== c.sh) { c.sh = sh; for (const m of c.detail.children) m.castShadow = sh && !m.userData.noShadow; }
    }
  }   // (Part C, F6: a band, so standing on the line does not flicker)
  for (const b of drifting) {
    b.a += b.w * dt; const x = LAKE.x + Math.cos(b.a) * b.r, z = LAKE.z + Math.sin(b.a) * b.r;
    b.g.position.set(x, LL + 0.1 + Math.sin(t * 1.3 + b.ph) * 0.04, z);
    b.g.rotation.set(Math.sin(t * 1.1 + b.ph) * 0.03, b.a + (b.w > 0 ? Math.PI : 0), Math.sin(t * 0.9 + b.ph) * 0.05);
  }
  const glow = sm(0.05, 0.6, sky.night + (1 - sky.day) * 0.4);
  town.glow.value = glow;
  // what the wanderer can do here
  town.prompt = ''; town.near = null;
  const p = player.pos;
  for (const b of town.bells) if (Math.hypot(b.x - p.x, b.z - p.z) < 2.6 && inView(b.x, b.z)) { town.prompt = 'Ring the temple bell'; town.near = b; }
  if (!player.sit && !player.mount && !player.carry && !player.drive) for (const s of town.seats) if (Math.hypot(s.x - p.x, s.z - p.z) < 1.9 && Math.abs(s.y - 0.5 - p.y) < 1.2 && inView(s.x, s.z)) { town.prompt = 'Sit and take in the view'; town.near = s; }
}
const FOOD = ['A plate of hot noodles and a glass of strong tea. Just right up here.', 'Noodles with onion and green chilli, eaten looking at the mountains.', 'Ginger chai in a small glass. Warm hands again.', 'Bun-omelette and chai. The stall owner says the summit is not far now.'];
export function townInteract(player) {
  const p0 = player.pos;
  const n = town.near; if (!n) return false;
  if (n.yaw != null) { town.onSit?.(n); return true; }
  if (n.label) { town.onToast?.(FOOD[Math.random() * FOOD.length | 0]); return true; }
  // (up to it first, near enough for the hand to reach)
  const ring = () => { town.onTouch?.(v => v.set(n.x, Math.min(n.y - 0.06, p0.y + 2.02), n.z), { T: 1.2, grip: 0.7 }); setTimeout(() => templeBell(0.5), 250); };
  const dx = p0.x - n.x, dz = p0.z - n.z, d = Math.hypot(dx, dz) || 1;
  if (d > 0.45 && player.speed < 0.3 && player.walkTo) player.walkTo(n.x + dx / d * 0.12, n.z + dz / d * 0.12, Math.atan2(-dx, -dz), ring); else ring();
  return true;
}
// where on a trek the wanderer is: the trek's name, how far to the top and how much climb is left
export function trekInfo(p) {
  for (const t of town.treks) {
    let bi = -1, bd = 7;
    for (let i = 0; i < t.pts.length; i += 2) { const q = t.pts[i], d = Math.abs(q[0] - p.x) + Math.abs(q[1] - p.z); if (d < bd) { bd = d; bi = i; } }
    if (bi >= 0) return { name: t.name, top: t.top, left: t.left[bi], up: t.up[bi] };
  }
  return null;
}
// for the map and the HUD: where things are
export function hillPlaces() {
  const hl = land.hills; if (!hl) return [];
  const out = [];
  const ch = hl.pads.find(p => p.kind === 'chowk'), th = hl.pads.find(p => p.kind === 'trailhead');
  if (ch) out.push({ name: 'Nainital', col: '#e0a050', hill: 'town', x: ch.x - Math.sin(ch.yaw) * 2, z: ch.z - Math.cos(ch.yaw) * 2, look: [ch.x - Math.sin(ch.yaw) * 60, ch.z - Math.cos(ch.yaw) * 60] });
  if (th) out.push({ name: 'Sankri \u00b7 Trek start', col: '#c86a3a', hill: 'trek', x: th.x, z: th.z, look: [MASSIF.x, MASSIF.z] });
  const fl = hl.pads.find(p => p.kind === 'flats');
  if (fl) out.push({ name: 'Meghtal', col: '#7ab0e0', hill: 'town', x: fl.x + Math.sin(fl.yaw) * 2, z: fl.z + Math.cos(fl.yaw) * 2, look: [HILL.x, HILL.z] });
  return out;
}
