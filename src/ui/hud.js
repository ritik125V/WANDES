// HUD: place names, places, minimap, toolbar toggles, credits, stats.
import { BASE, FORT, PAVED, HANGARS, baseAt, offFort } from '../world/baseSite.js';
import { clamp } from '../core/math.js';
import { world, hAt, mask, waterAt, lakeDist } from '../world/data.js';
import { HALF, M, LAKE, VAL, HILL, SMALL, hillLakeD } from '../world/layout.js';
import { treesNear } from '../world/flora.js';
import { land, gardenAt } from '../world/landscape.js';
import { PEAK, MASSIF } from '../world/layout.js';
import { town, hillPlaces, smallPlaces, farPlaces } from '../world/town.js';
import { nav, setTarget, clearTarget, routeLength } from './nav.js';
import { showers } from '../world/weather.js';
import { jeeps } from '../world/jeeps.js';
import { planes } from '../world/planes.js';
import { STRIPS, stripAt, onStrip } from '../world/strips.js';
import { net } from '../net/multiplayer.js';
import { place, named } from '../world/names.js';
import { OUTER_ROADS, farRoadAt } from '../world/farRoads.js';
import { RAIL, HALTS } from '../world/rail.js';
import { OHALF, FAR_VILLAGES, FAR_STRIPS, MERE, mereD, valeAt, lorneAt, LORNE } from '../world/outerLand.js';
import { inOld } from '../world/outer.js';
import { FAST } from '../core/testSite.js';

const $ = id => document.getElementById(id);
export { $ };
export function toast(t, ms = 2400) { const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove('on'), ms); }
export const loadLog = [];   // (each loading stage and when it began, ms: __wl.loadLog)
export const status = (t, p) => { if (loadLog.at(-1)?.[0] !== t) loadLog.push([t, Math.round(performance.now())]); $('status').textContent = t; if (p != null) { const v = (clamp(p, 0, 1) * 100).toFixed(0); $('bar').style.width = v + '%'; $('bar').parentNode.setAttribute('aria-valuenow', v); } };

export let places = [];
export function buildPlaces() {
  const s = world.meta.summit, r = world.river, ri = Math.floor(r.n * 0.62);
  const tx = r.x[ri + 1] - r.x[ri], tz = r.z[ri + 1] - r.z[ri], tl = Math.hypot(tx, tz);
  // a spot inside the forest with a view out
  let fx = 40, fz = -260, best = -1;
  for (let a = 0; a < 3000; a++) { const x = -200 + (a % 60) * 7, z = -420 + Math.floor(a / 60) * 7, f = mask(x, z, 5); if (f > best && hAt(x, z) < 70 && hAt(x, z) > 15 && mask(x, z, 7) < 35) { best = f; fx = x; fz = z; } }
  // stand on the far side of each garden, looking across it toward the peak
  // (the first point back from the edge that is really among flowers, not in a river gap)
  const gardenSpot = (o, col) => {
    const dx = PEAK.x - o.x, dz = PEAK.z - o.z, l = Math.hypot(dx, dz);
    let f = 0.62; while (f > 0 && gardenAt(o.x - dx / l * o.rs * f, o.z - dz / l * o.rs * f) < 0.7) f -= 0.04;
    f = Math.max(f, 0); return { name: o.name, col, x: o.x - dx / l * o.rs * f, z: o.z - dz / l * o.rs * f, look: [PEAK.x, PEAK.z] };
  };
  const g = land.gardens;
  places = [
    g[0] ? gardenSpot(g[0], '#e48cc2') : { name: 'Valley of Flowers', col: '#e48cc2', x: -20, z: 60, look: [-260, -340] },
    { name: place('Kosi River'), col: '#7fc6d8', x: r.x[ri] - tz / tl * 13, z: r.z[ri] + tx / tl * 13, look: [r.x[ri], r.z[ri]] },
    { name: place('Naini Lake'), col: '#4f9fc9', x: LAKE.x - LAKE.r - 6, z: LAKE.z - 28, look: [LAKE.x, LAKE.z] },
    { name: place('Deodar Forest'), col: '#4d7a3a', x: fx, z: fz, look: [VAL.x, VAL.z] },
    { name: place('Naina Peak'), col: '#f4f7fb', x: s.x, z: s.z, look: [LAKE.x, LAKE.z] },
    // the two largest small gardens get travel spots too (keys 6 and 7)
    ...g.slice(1).sort((a, b) => b.r - a.r).slice(0, 2).map((o, i) => gardenSpot(o, ['#f0b44c', '#b9a0f0'][i])),
  ];
  // the old house in the woods (key 8): stand on the path a little way from its porch
  const hh = land.houses.find(h => h.kind === 'haunted');
  if (hh) places.push({ name: 'The Old House', col: '#8a7a9a', haunted: true, x: hh.x + Math.sin(hh.yaw) * 13, z: hh.z + Math.cos(hh.yaw) * 13, look: [hh.x, hh.z] });
  const hm = land.houses.find(h => h.kind === 'home');
  // the hill town and the trek start (keys 9 and 0); Meghtal after them (in the list and on the map, no key)
  places.push(...hillPlaces());
  if (hm) places.push({ name: place('home'), col: '#d8a868', x: hm.x + Math.sin(hm.yaw) * 15, z: hm.z + Math.cos(hm.yaw) * 15, look: [hm.x, hm.z] });
  places.push(...smallPlaces(), ...farPlaces());
  return places;
}

/** the list of places to go straight to (only on the test address: core/testSite.js) */
export function bindTravel(travel) {
  if (!FAST) return; $('travel').innerHTML = places.map((p, i) => `<button data-i="${i}"><i style="background:${p.col}"></i>${p.name}<small>${i < 10 ? (i + 1) % 10 : ''}</small></button>`).join('');
  $('travel').querySelectorAll('button').forEach(b => b.onclick = () => travel(+b.dataset.i));
}

// the character chooser: a portrait for each wanderer, the current one ticked
/** beyond the old map: the villages, the strips, the lake, the vale */
function farZone(p) {
  if (offFort(p.x, p.z) < 12) return BASE.name;
  const V = FAR_VILLAGES.find(v => Math.hypot(v.x - p.x, v.z - p.z) < 85); if (V) return place(V.id); const S = FAR_STRIPS.find(s => onStrip(s, p.x, p.z, 12)); if (S) return S.name; const H = HALTS.find(h => Math.hypot(h.x - p.x, h.z - p.z) < 60); if (H) return H.name + ' station';
  const w = farRoadAt(p.x, p.z); if (w && w.d < w.r.w / 2 + 1) return w.r.name; const d = mereD(p.x, p.z); if (d < 0.35) return 'Heron Isle'; if (d < 1.12) return MERE.name; const q = lorneAt(p.x, p.z); if (q && q.d < LORNE.w + 6) return LORNE.name; if (valeAt(p.x, p.z).d < 330) return 'Long Vale'; return p.y > 300 ? 'High Fells' : p.z < -1000 ? 'Northern Downs' : p.x < -1000 ? 'Western Fells' : 'Southern Fells';
}
export function zoneInfo(p) {
  if (!inOld(p.x, p.z)) return { name: farZone(p), trees: clamp(treesNear(p.x, p.z) / 25, 0, 1), flowers: 0 };
  const s = places[4], dS = Math.hypot(p.x - s.x, p.z - s.z), trees = treesNear(p.x, p.z);
  let name = place('Bugyal Meadows');
  let small = null; const hl = land.hills, near = (k, r) => hl && hl.pads.some(q => q.kind === k && Math.hypot(q.x - p.x, q.z - p.z) < r);
  const inTown = n => hl && hl.plots.some(q => q.town === n && Math.hypot(q.x - p.x, q.z - p.z) < 30);
  const hm = land.houses.find(h => h.kind === 'home');
  if (hm && Math.hypot(p.x - hm.x, p.z - hm.z) < 26) name = place('home'); else if (dS < 45) name = place('Naina Peak');
  else if (near('summit', 40)) name = named('{Kedarkantha} Summit'); else if (near('viewpoint', 35)) name = place('Snow View Point');
  else if (STRIPS.some(S => !S.far && onStrip(S, p.x, p.z, 4))) name = 'High airstrip';
  else if (near('chowk', 30)) name = named('{The Mall}, {Nainital}'); else if (inTown('Nainital')) name = place('Nainital');
  else if (small = SMALL.find(s => inTown(s.id) || hl?.pads.some(q => q.kind === 'square' && q.town === s.id && Math.hypot(q.x - p.x, q.z - p.z) < 20))) name = place(small.id);
  else if (near('flats', 26)) name = named('{The Flats}, {Meghtal}'); else if (inTown('Meghtal') || (Math.hypot(p.x - HILL.x, p.z - HILL.z) < 150 && p.y > 110 && hillLakeD(p.x, p.z) > HILL.r + 4)) name = place('Meghtal');
  else if (hillLakeD(p.x, p.z) < HILL.r + 4) name = place('Megh Tal');
  else if (inTown('Sankri') || near('trailhead', 30)) name = place('Sankri'); else if (near('jetty', 18)) name = named('Boat House, {Naini Lake}'); else if (near('stall', 18)) name = hl.pads.find(q => q.kind === 'stall' && Math.hypot(q.x - p.x, q.z - p.z) < 18).name || 'Maggi Point', name = place(name);
  else if (land.road && land.road[Math.round((p.z + HALF) / 2) * M + Math.round((p.x + HALF) / 2)] > 120) name = p.x < -340 && p.z < 190 ? place('Blackthorn Road') : p.z > -205 && p.z < -50 && p.x > 330 && p.x < 536 && p.y < 26 ? place('Wrenfield Road') : p.x > -70 && p.x < 160 && p.z < -430 ? place('Cedarfell Road') : p.x > 100 && p.z < -150 ? named('The {Meghtal} Road') : 'The Hill Road';
  else if (Math.hypot(p.x - MASSIF.x, p.z - MASSIF.z) < 300 && p.y > 90) name = place('Kedarkantha');
  else if (p.y > 150) name = place('Himalayan Ridge'); else if (lakeDist(p.x, p.z) < 22) name = place('Naini Lake');
  else if (mask(p.x, p.z, 6) < 16) name = place('Kosi River'); else if (gardenAt(p.x, p.z) > 0.3) name = nearestGarden(p).name; else if (trees > 8) name = place('Deodar Forest'); else if (p.y > 80) name = place('Dayara Bugyal');
  return { name, trees: clamp(trees / 25, 0, 1), flowers: gardenAt(p.x, p.z) };
}
const nearestGarden = p => land.gardens.reduce((a, b) => Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? b : a);
let lastZone = '', zoneT = 0;
// above the corner map: where you are and the time, small. On a trek, one quiet line of how far is left.
const clock = t => { const h = Math.floor(t) % 24, m = Math.floor((t % 1) * 60); return (h % 12 || 12) + ':' + String(m).padStart(2, '0') + (h < 12 ? ' am' : ' pm'); };
export const rename = { map: null };   // (the story's own names for places)
export function showZone(name, tod, trek) {
  name = rename.map?.[name] || name;
  const el = $('place');
  if (name !== lastZone) { lastZone = name; el.querySelector('b').textContent = name; el.style.opacity = 1; zoneT = 6; }
  el.querySelector('time').textContent = clock(tod);
  el.querySelector('small').textContent = trek ? (trek.left > 30 ? (trek.left >= 1000 ? (trek.left / 1000).toFixed(1) + ' km' : Math.round(trek.left / 10) * 10 + ' m') + ' to ' + trek.top + ' \u00b7 \u2191 ' + Math.round(trek.up) + ' m' : 'you made it to ' + trek.top) : '';
  if (trek) el.style.opacity = 1;
}
export function resetZone() { lastZone = ''; }
export function hudTick(dt) { if (zoneT > 0) { zoneT -= dt; if (zoneT <= 0) $('place').style.opacity = 0.7; } }

/* maps: flat and few in colour, like the road map in a glovebox. The areas (woods, heights, snow, water) are one small picture
   painted once; roads, paths and houses are lines and boxes drawn sharp at any size. The corner map follows the wanderer and turns
   with the camera, every frame; M opens the whole map, where a click sets a marker to walk to (a route is planned along the roads
   and paths). */
const FARM = 3400, ZMIN = 800 / FARM;   // (the whole country, when zoomed all the way out)
const MR = 800, BS = 1024, MINI_STEPS = [60, 120, 240];   // map half-size, base picture size, corner-map reaches (m)
const INK = { land: [84, 78, 58], wood: [66, 74, 50], high: [101, 92, 72], snow: [172, 166, 146], water: [46, 92, 107], edge: '#1c1210', road: '#ecdcb4', rim: '#2b2118', path: '#b7a278', house: '#8a755a', shop: '#c07c3f' };
let MINI_R = 120, miniR = 120, lastT = 0;
/** who is after you, and about: main.js sets it (revenge.js) */
export const marks = { hunters: null, shops: null, gangs: null };
// the big map: where it is going (view) and where it is (eye): zoom 1..10 about a centre (world metres)
const view = { z: 1, cx: 0, cz: 0 }, eye = { z: 1, cx: 0, cz: 0 }, fling = { x: 0, z: 0 }, held = new Set();
const clampView = () => { const m = Math.max(0, FARM - MR / view.z * 0.9); const c = $('bmap'), wide = Math.max(1, c.width / c.height), mx = clamp(FARM - MR / view.z * wide * 0.7, 0, m); view.cx = clamp(view.cx, -mx, mx); view.cz = clamp(view.cz, -m, m); };   // (not far past the edge of the valley)
let base, wide = null, mctx, bctx, bigOpen = false, onTravelTo = null, travelBtn = null;
export const isBigMapOpen = () => bigOpen;
const step01 = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function paintBase() { base = paint(MR); wide = paint(OHALF); }
function paint(MR) {
  const base = document.createElement('canvas'); base.width = base.height = BS;
  const g = base.getContext('2d'), img = g.createImageData(BS, BS), D = img.data;
  const L = new Float32Array(BS * BS), px = 2 * MR / BS; for (let y = 0; y < BS; y++) for (let x = 0; x < BS; x++) L[y * BS + x] = hAt(((x + 0.5) / BS * 2 - 1) * MR, ((y + 0.5) / BS * 2 - 1) * MR);
  for (let y = 0; y < BS; y++) for (let x = 0; x < BS; x++) {
    const wx = ((x + 0.5) / BS * 2 - 1) * MR, wz = ((y + 0.5) / BS * 2 - 1) * MR, i = y * BS + x, h = L[i], o = i * 4, rim = 1 - step01(HALF - 260, HALF - 20, Math.max(Math.abs(wx), Math.abs(wz)) + Math.sin(wx * 0.021) * 45 + Math.sin(wz * 0.027 + 1) * 45), inside = Math.max(Math.abs(wx), Math.abs(wz)) < HALF;
    // (the light falls from the north-west: every hill has its shade. The snow of the old valley ends softly, not along a line)
    const dx = (L[x < BS - 1 ? i + 1 : i] - L[x ? i - 1 : i]) / (2 * px), dz = (L[y < BS - 1 ? i + BS : i] - L[y ? i - BS : i]) / (2 * px), light = 1 + clamp((dx + dz) * 0.42, -0.3, 0.26);
    const high = step01(88, 96, h) * 0.6 + step01(165, 175, h) * 0.4, wood = step01(70, 120, mask(wx, wz, 5)), snow = step01(100, 150, mask(wx, wz, 3)) * (inside ? rim : 1), wet = step01(-0.12, 0.12, waterAt(wx, wz) - h);
    for (let c = 0; c < 3; c++) { let v = INK.land[c]; v += (INK.high[c] - v) * high; v += (INK.wood[c] - v) * wood * (1 - high * 0.5); v += (INK.snow[c] - v) * snow; v *= light; v += (INK.water[c] - v) * wet; D[o + c] = v; } D[o + 3] = 255;
  }
  g.putImageData(img, 0, 0); return base;
}
// the lines and boxes, in metres, made once
let W = null;
function ways() {
  if (W) return W; W = { roads: [], wide: new Path2D(), narrow: new Path2D(), treks: new Path2D(), house: new Path2D(), shop: new Path2D() };
  const hl = land.hills, trekN = new Set(hl ? hl.treks.map(t => t.pts.length) : []), line = (P, pts) => pts.forEach(([x, z], i) => P[i ? 'lineTo' : 'moveTo'](x, z));
  for (const t of land.trails) if (!(t.narrow && trekN.has(t.length))) line(t.narrow ? W.narrow : W.wide, t);
  if (!hl) return W; for (const t of hl.paths || []) line(W.narrow, t); for (const t of hl.treks) line(W.treks, t.pts); for (const r of hl.roads) { const P = new Path2D(); line(P, r.pts); W.roads.push([P, r.w]); }
  for (const S of STRIPS) { const L = new Path2D(); line(L, [stripAt(S, 0, -S.len / 2), stripAt(S, 0, S.len / 2)]); W.roads.push([L, S.paved ? 24 : 11]); }
  // the army's base: its wall, in red, and what stands in it
  { const sq = (P, u0, v0, u1, v1) => { [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].forEach(([u, v], i) => P[i ? 'lineTo' : 'moveTo'](...baseAt(u, v))); P.closePath(); }, B = W.base = { zone: new Path2D(), paved: new Path2D() }; sq(B.zone, FORT.u0, FORT.v0, FORT.u1, FORT.v1); for (const p of PAVED) sq(B.paved, ...p); for (const v of HANGARS) sq(W.house, -14, v - 13, 12, v + 13); for (const b of [[5, 29, 11, 35], [-13, 67, 17, 81], [75, -5, 97, 1], [75, 11, 97, 17], [75, 51, 97, 57], [75, 67, 97, 73], [56, -38, 98, -25], [58, -71, 68, -61], [73, -71, 83, -61], [88, -71, 98, -61]]) sq(W.house, ...b); }
  for (const V of FAR_VILLAGES) { const P = new Path2D(), s = Math.sin(V.yaw), c = Math.cos(V.yaw); line(P, [[V.x - s * 60, V.z - c * 60], [V.x + s * 62, V.z + c * 62]]); W.roads.push([P, 5]); }
  for (const r of OUTER_ROADS) { const P = new Path2D(); line(P, r.pts); W.roads.push([P, r.w]); }
  W.rail = new Path2D(); W.halts = new Path2D(); line(W.rail, [...RAIL, RAIL[0]]); for (const H of HALTS) { const c = Math.cos(H.yaw), s = Math.sin(H.yaw); [[-7, -26], [7, -26], [7, 26], [-7, 26]].forEach(([u, v], i) => W.halts[i ? 'lineTo' : 'moveTo'](H.x + c * u + s * v, H.z - s * u + c * v)); W.halts.closePath(); }
  for (const p of [...hl.plots, ...town.far || []]) { const P = p.shop ? W.shop : W.house, c = Math.cos(p.yaw), n = Math.sin(p.yaw); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], i) => { const u = a * p.hw, v = b * p.hd; P[i ? 'lineTo' : 'moveTo'](p.x + u * c + v * n, p.z - u * n + v * c); }); P.closePath(); }
  return W;
}
export const mapInto = (g, x, z, sc, w, h) => ground(g, w, h, x, z, sc, 1.4);   // (for the bombsight's own map)
/** the land on a canvas w by h: (cx, cz) in the middle, sc canvas points to a metre; k: how thick a thin line is */
function ground(g, w, h, cx, cz, sc, k) {
  const L = ways(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = INK.edge; g.fillRect(0, 0, w, h); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.setTransform(sc, 0, 0, sc, w / 2 - cx * sc, h / 2 - cz * sc); g.drawImage(wide, -OHALF, -OHALF, 2 * OHALF, 2 * OHALF); g.drawImage(base, -MR, -MR, 2 * MR, 2 * MR); g.lineJoin = g.lineCap = 'round'; const px = k / sc;
  g.strokeStyle = INK.path; g.lineWidth = Math.max(px, 1.1); g.stroke(L.narrow); g.lineWidth = Math.max(1.5 * px, 2); g.stroke(L.wide);
  g.setLineDash([5 * px, 4 * px]); g.strokeStyle = '#d9692a'; g.lineWidth = Math.max(1.6 * px, 1); g.stroke(L.treks); g.setLineDash([]);
  if (L.base) { g.fillStyle = 'rgba(170,40,30,.34)'; g.fill(L.base.zone); g.strokeStyle = '#d8402f'; g.lineWidth = Math.max(1.6 * px, 1.4); g.stroke(L.base.zone); g.fillStyle = 'rgba(214,206,186,.5)'; g.fill(L.base.paved); }
  g.strokeStyle = INK.rim; for (const [P, r] of L.roads) { g.lineWidth = Math.max(4.6 * px, r + 1.6); g.stroke(P); } g.strokeStyle = INK.road; for (const [P, r] of L.roads) { g.lineWidth = Math.max(2.8 * px, r); g.stroke(P); }
  // the railway: black, with white laid along it in lengths
  g.strokeStyle = '#26241f'; g.lineWidth = Math.max(3.4 * px, 4.4); g.stroke(L.rail); g.setLineDash([Math.max(7 * px, 9), Math.max(7 * px, 9)]); g.strokeStyle = '#f4efe2'; g.lineWidth = Math.max(1.7 * px, 2.4); g.stroke(L.rail); g.setLineDash([]); g.fillStyle = '#b0301f'; g.strokeStyle = '#f4efe2'; g.lineWidth = Math.max(1.2 * px, 2); g.fill(L.halts); g.stroke(L.halts);
  g.lineWidth = 0.8 * px; g.strokeStyle = INK.rim; g.fillStyle = INK.house; g.fill(L.house); g.fillStyle = INK.shop; g.fill(L.shop); if (sc > 1) { g.stroke(L.house); g.stroke(L.shop); }
  g.setTransform(1, 0, 0, 1, 0, 0);
}
// Somebody about the place is out for revenge: a red zone round your own arrow, that breathes. It tells you there is danger, and by how
// strong it is how near; not who, nor from where.
let danger = 0, dangerT = 0;
function dangerZone(g, x, y, r) {
  const now = performance.now(), dt = Math.min(0.1, (now - dangerT) / 1000), p = me.p; dangerT = now; let d = 1e9; if (p) for (const m of marks.hunters?.() || []) d = Math.min(d, Math.hypot(m.pos.x - p.x, m.pos.z - p.z));
  const want = d > 1e8 ? 0 : clamp(1.1 - d / 260, 0.45, 1); danger += (want - danger) * (1 - Math.exp(-3 * dt)); if (danger < 0.02) return;
  const b = 0.5 + 0.5 * Math.sin(now / (danger > 0.8 ? 190 : 420)), R = r * (0.96 + 0.06 * b), G = g.createRadialGradient(x, y, 0, x, y, R); G.addColorStop(0, `rgba(226,34,26,${0.2 * danger})`); G.addColorStop(1, `rgba(226,34,26,${(0.38 + 0.14 * b) * danger})`);
  g.fillStyle = G; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); g.strokeStyle = `rgba(255,70,54,${(0.6 + 0.35 * b) * danger})`; g.lineWidth = r * 0.035; g.stroke();
}
// The shops, each with the sign of its trade. Where they stand too close for the size of the map, the rarer trades come first, and
// the others show as you come nearer.
const TRADES = [   // [name, the kinds of shop, colour, the sign on a square of 24]
  ['Bank', ['bank'], '#8a6a1c', 'M3.500 9.500L12 4l8.500 5.500zM5.500 10v7.500M9.800 10v7.500M14.200 10v7.500M18.500 10v7.500M3.500 20h17'],
  ['Barber', ['barber'], '#a8322a', 'M7 4L16.500 16.500M17 4L7.500 16.500M4 18.500a2.500 2.500 0 1 0 5 0a2.500 2.500 0 1 0-5 0M15 18.500a2.500 2.500 0 1 0 5 0a2.500 2.500 0 1 0-5 0'],
  ['Clothes', ['tailor'], '#3a6a8c', 'M8 4L3 8l2.500 3.500L7.500 10v10h9V10l2 1.500L21 8l-5-4a4 3.500 0 0 1-8 0z'],
  ['Guns and bullets', ['gunsmith'], '#3a3f3a', 'M3 8h17v4h-8l-1 3H8l-1.500 5H3l2-8H3zM12 12v2.500'],
  ['Butcher', ['butcher'], '#8a2a4a', 'M3 6h12v9H7a4 4 0 0 1-4-4zM15 8.500h6M6.500 9.300h.1'],
  ['Groceries', ['kirana', 'kirana2'], '#4a7a3a', 'M3.500 10h17l-2 9.500h-13zM8 10l3-6M16 10l-3-6'],
  ['Chemist', ['chemist'], '#2e8a6a', 'M12 4.500v15M4.500 12h15'],
  ['Baker', ['bakery'], '#b8762a', 'M4 10a4 4 0 0 1 4-4h8a4 4 0 0 1 2 7.400V19H6v-5.600A4 4 0 0 1 4 10z'],
  ['Fruit', ['fruits'], '#4a7a3a', 'M12 8c-5-3-8 1-7 6 1 4 4 6 7 4.500 3 1.500 6-.5 7-4.500 1-5-2-9-7-6zM12 8c0-2 1-4 3-4.500'],
  ['Woollens', ['woollens'], '#6a4a8c', 'M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0M6 7c5 1 9 5 11 11M11 4.200c4 2 7 5 8.600 9M4.300 13c3 1 5 3 6 6.500'],
  ['Meals', ['dhaba', 'momos'], '#c8582a', 'M3 12h18a9 8 0 0 1-18 0zM9 8.500c-1.200-1.500 1.200-2.500 0-4M14.500 8.500c-1.200-1.500 1.200-2.500 0-4'],
  ['Tea and coffee', ['cafe', 'tapri'], '#8a5a34', 'M5 9.500h11v5.500a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 10.500h1.500a2.500 2.500 0 0 1 0 5H16M8.500 6.500c-1-1.200 1-2.200 0-3.500M12.500 6.500c-1-1.200 1-2.200 0-3.500'],
  ['Sweets', ['mithai'], '#c04a7a', 'M8.500 12a3.500 3.500 0 1 0 7 0a3.500 3.500 0 1 0-7 0M8.500 12L4 8.500v7zM15.500 12L20 8.500v7z'],
  ['Books and post', ['books'], '#4a5a7a', 'M12 6.500c-2-1.500-5-2-8-1.500v13c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V5c-3-.5-6 0-8 1.500zM12 6.500v13'],
  ['Gifts', ['curio'], '#7a5a2a', 'M5 11.500h14V20H5zM4 7.500h16v4H4zM12 7.500V20M12 7.500C8 7 7.500 3.500 10 3.500s2 4 2 4c0 0-.5-4 2-4s2 3.500-2 4'],
  ['Candles', ['candles'], '#8a6a2a', 'M9 11.500h6V20H9zM12 11.500V9.500M12 9c-2.200-1.600-1-3.600 0-5.500 1 1.900 2.200 3.900 0 5.500z'],
];
function badge(T) {   // (a round sign, drawn once)
  if (T.c) return T.c; const c = T.c = Object.assign(document.createElement('canvas'), { width: 72, height: 72 }), g = c.getContext('2d'); g.fillStyle = T[2]; g.strokeStyle = '#f6ecd0'; g.lineWidth = 5; g.beginPath(); g.arc(36, 36, 31, 0, 7); g.fill(); g.stroke();
  g.translate(16, 16); g.scale(40 / 24, 40 / 24); g.lineWidth = 2.3; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(T[3])); return c;
}
const spread = new Map();   // how far apart (m) -> which shops
function shopsShown(gap) {
  const n = marks.shops?.length || 0, key = Math.round(Math.log2(Math.max(gap, 0.5)) * 6), was = spread.get(key); if (was?.n === n) return was.L; const d = 2 ** (key / 6), L = [];
  for (const T of TRADES) for (const s of marks.shops || []) if (T[1].includes(s.kind) && !L.some(o => Math.hypot(o.s.x - s.x, o.s.z - s.z) < d)) L.push({ s, T }); spread.set(key, { n, L }); return L;
}
function shopIcons(g, proj, r, sc, w, h, names) {
  const L = shopsShown(r * 1.9 / sc), put = [];
  for (const { s, T } of L) { const [x, y] = proj(s.x, s.z); if (x < -r || y < -r || x > w + r || y > h + r) continue; g.drawImage(badge(T), x - r, y - r, 2 * r, 2 * r); if (names) put.push([s.name, x, y]); }
  const had = []; for (const [t, x, y] of put) { const hw = t.length * r * 0.3; if (had.some(q => Math.abs(q[1] - y) < r * 1.2 && Math.abs(q[0] - x) < q[2] + hw)) continue; had.push([x, y, hw]); lab(g, r / 9, t, x, y - r * 1.35, '#f3cf94', 13); }
}
// The houses the gangs keep: a black square with crossed red strokes, as on the board by their doors; in gold where they hold Lana
function gangIcons(g, proj, r, w, h, names) {
  for (const G of marks.gangs?.() || []) {
    const [x, y] = proj(G.x, G.z); if (x < -r || y < -r || x > w + r || y > h + r) continue; if (G.held) { const b = 0.5 + 0.5 * Math.sin(performance.now() / 260); g.fillStyle = `rgba(255,205,80,${0.25 + 0.25 * b})`; g.beginPath(); g.arc(x, y, r * (1.7 + 0.35 * b), 0, 7); g.fill(); }
    g.fillStyle = '#16110f'; g.strokeStyle = G.held ? '#ffd257' : '#c2362b'; g.lineWidth = r * 0.18; g.beginPath(); g.roundRect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7, r * 0.3); g.fill(); g.stroke(); g.strokeStyle = '#e2493a'; g.lineCap = 'round'; g.lineWidth = r * 0.24; g.beginPath(); for (const s of [-1, 1]) { g.moveTo(x - s * r * 0.42, y - r * 0.42); g.lineTo(x + s * r * 0.42, y + r * 0.42); } g.stroke();
    if (names || G.held) lab(g, r / 9, G.held ? 'Lana' : `${G.name} gang`, x, y - r * 1.35, G.held ? '#ffd257' : '#ff9a86', 13);
  }
}
/** the key beside the big map: what is sold where; a click marks the nearest */
function shopKey() {
  const el = document.createElement('div'); el.className = 'shopkey'; el.innerHTML = '<b>Shops</b>'; const has = TRADES.filter(T => (marks.shops || []).some(s => T[1].includes(s.kind)));
  for (const T of has) { const b = document.createElement('button'), i = new Image(); i.src = badge(T).toDataURL(); i.alt = ''; b.append(i, T[0]); b.title = 'Mark the nearest'; b.onclick = () => { const p = me.p; if (!p) return; let best = null, bd = 1e9; for (const s of marks.shops) if (T[1].includes(s.kind)) { const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < bd) { bd = d; best = s; } } if (!best) return; const q = best.spot || best; setTarget(q.x, q.z, best.name); view.z = Math.max(view.z, 6.5); view.cx = best.x; view.cz = best.z; clampView(); }; el.append(b); }
  $('bigmap').appendChild(el);
}
// the old house: a crooked black house with one lit window, in a red glow
function hauntIcon(g, x, y, k, t) {
  g.save(); g.translate(x, y);
  const pulse = 0.55 + 0.25 * Math.sin(t * 2.2);
  const rg = g.createRadialGradient(0, 0, 2 * k, 0, 0, 16 * k); rg.addColorStop(0, `rgba(200,20,20,${pulse})`); rg.addColorStop(1, 'rgba(120,0,0,0)');
  g.fillStyle = rg; g.beginPath(); g.arc(0, 0, 16 * k, 0, 7); g.fill();
  g.rotate(-0.08);
  g.fillStyle = '#0d0a0c'; g.strokeStyle = 'rgba(230,60,60,.95)'; g.lineWidth = 1.4 * k;
  g.beginPath(); g.moveTo(-7 * k, 7 * k); g.lineTo(-7 * k, -2 * k); g.lineTo(0, -9 * k); g.lineTo(7 * k, -2 * k); g.lineTo(7 * k, 7 * k); g.closePath(); g.fill(); g.stroke();
  g.fillRect(3 * k, -9 * k, 2.2 * k, 5 * k);                                   // broken chimney
  g.fillStyle = '#ffb347'; g.fillRect(-1.5 * k, 0, 3 * k, 3 * k);              // one lit window
  g.restore();
}
const lab = (g, k, t, x, y, c = '#f6f3ee', size = 12) => { g.font = `700 ${Math.round(size * k / 1.5)}px 'Barlow Condensed', Manrope, sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 3.5 * k / 1.5; g.strokeStyle = 'rgba(28,18,16,.8)'; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y); };
// the hill country on the maps: stalls (a steaming cup), the trek start (a flag), the summit and
// the viewpoint (a peak), with names; proj(x, z) gives the point on the canvas
function hillIcons(g, proj, k, labels) {
  const hl = land.hills; if (!hl) return;
  for (const p of hl.pads) {
    const [x, y] = proj(p.x, p.z);
    if (p.kind === 'stall') {
      g.fillStyle = '#fff4d8'; g.strokeStyle = '#4a2a10'; g.lineWidth = 1.2 * k; g.beginPath(); g.roundRect(x - 3.5 * k, y - 2 * k, 7 * k, 6 * k, 1.5 * k); g.fill(); g.stroke();
      g.beginPath(); g.arc(x + 4 * k, y + 1 * k, 1.8 * k, -1.5, 1.5); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.moveTo(x - 1 * k, y - 3 * k); g.quadraticCurveTo(x - 2.5 * k, y - 5 * k, x - 1 * k, y - 7 * k); g.moveTo(x + 1.5 * k, y - 3 * k); g.quadraticCurveTo(x, y - 5 * k, x + 1.5 * k, y - 7 * k); g.stroke();
      if (labels) lab(g, k, place(p.name) || 'Tea', x, y + 13 * k, '#ffe0a0', 10);
    } else if (p.kind === 'trailhead') {
      g.strokeStyle = '#1a1a1a'; g.lineWidth = 1.5 * k; g.beginPath(); g.moveTo(x, y + 5 * k); g.lineTo(x, y - 8 * k); g.stroke();
      g.fillStyle = '#ff6a2a'; g.beginPath(); g.moveTo(x, y - 8 * k); g.lineTo(x + 8 * k, y - 5 * k); g.lineTo(x, y - 2 * k); g.closePath(); g.fill();
      if (labels) { const t = hl.treks[0]; lab(g, k, 'Trek start', x, y + 16 * k, '#ffb080'); if (t) lab(g, k, `${place(t.name)} \u00b7 ${(t.len / 1000).toFixed(1)} km \u00b7 \u2191${t.climb} m`, x, y + 28 * k, '#ffb080', 10); }
    } else if (p.kind === 'summit' || p.kind === 'viewpoint') {
      g.fillStyle = p.kind === 'summit' ? '#ffffff' : '#ffd080'; g.strokeStyle = '#2a1a10'; g.lineWidth = 1.3 * k; g.beginPath(); g.moveTo(x, y - 6 * k); g.lineTo(x + 6 * k, y + 4 * k); g.lineTo(x - 6 * k, y + 4 * k); g.closePath(); g.fill(); g.stroke();
      if (labels) { const t = hl.treks[p.trek]; lab(g, k, t ? place(t.top) : '', x, y - 10 * k, '#ffffff', 13); if (t && p.kind === 'viewpoint') lab(g, k, `${place(t.name)} \u00b7 ${(t.len / 1000).toFixed(1)} km`, x, y + 16 * k, '#ffd080', 10); }
    } else if (p.kind === 'jetty') {
      g.fillStyle = '#ffffff'; g.strokeStyle = '#1a3a5a'; g.lineWidth = 1.2 * k; g.beginPath(); g.moveTo(x - 5 * k, y); g.quadraticCurveTo(x, y + 5 * k, x + 5 * k, y); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(x, y - 1 * k); g.lineTo(x, y - 8 * k); g.lineTo(x + 4 * k, y - 2 * k); g.closePath(); g.fill(); g.stroke();
      if (labels) lab(g, k, 'Boating', x, y + 14 * k, '#cfe8ff', 10);
    }
  }
}
// the old jeeps where they stand: a little jeep seen from above, in its own colour, nose the way it faces
function jeepIcons(g, proj, k, turn, labels, S) {
  for (const j of planes.list) {   // (and the aeroplanes: a little cross with a tail)
    if (j.wreck) continue; const [x, y] = proj(j.pos.x, j.pos.z); if (S && (x < -10 || y < -10 || x > S + 10 || y > S + 10)) continue;
    g.save(); g.translate(x, y); g.rotate(-(j.yaw - turn) + Math.PI); g.lineWidth = 1.6 * k; g.strokeStyle = 'rgba(0,0,0,.6)'; g.fillStyle = j.K.c.body; g.beginPath(); g.roundRect(-1.5 * k, -8 * k, 3 * k, 16 * k, 1.4 * k); g.roundRect(-9 * k, -4.6 * k, 18 * k, 3.6 * k, 1.4 * k); g.roundRect(-3.8 * k, 5.4 * k, 7.6 * k, 2.4 * k, 1 * k); g.stroke(); g.fill(); g.restore();
    if (labels) lab(g, k, 'Aeroplane', x, y + 18 * k, '#f2ecd2', 11);
  }
  for (const j of jeeps.list) {
    if (!j.mine) continue;   // (only what you have made yours)
    const [x, y] = proj(j.pos.x, j.pos.z); if (S && (x < -10 || y < -10 || x > S + 10 || y > S + 10)) continue;
    g.save(); g.translate(x, y); g.rotate(-(j.yaw - turn) + Math.PI);
    g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.roundRect(-5.5 * k, -8.5 * k, 11 * k, 17 * k, 3 * k); g.fill();
    g.fillStyle = j.color; g.beginPath(); g.roundRect(-4.2 * k, -7.2 * k, 8.4 * k, 14.4 * k, 2.2 * k); g.fill();
    g.fillStyle = 'rgba(20,24,28,.85)'; g.fillRect(-3.4 * k, -2.6 * k, 6.8 * k, 1.6 * k);    // the windscreen
    g.fillStyle = '#fff6d0'; g.fillRect(-3.6 * k, -7.4 * k, 1.6 * k, 1.2 * k); g.fillRect(2 * k, -7.4 * k, 1.6 * k, 1.2 * k);   // the lamps
    g.restore();
    if (labels) lab(g, k, j.cart ? 'Your cart' : j.tank ? 'Your tank' : 'Your jeep', x, y + 17 * k, '#f2ecd2', 11);
  }
}
// the friends in the room: a dot in their colour, pointing the way they face, their name on the big map
function friendIcons(g, proj, k, turn, labels, S) {
  for (const r of net.remotes.values()) {
    if (!r.snaps.length) continue;
    const [x, y] = proj(r.pos.x, r.pos.z); if (S && (x < -10 || y < -10 || x > S + 10 || y > S + 10)) continue;
    g.save(); g.translate(x, y);
    g.strokeStyle = r.color; g.lineWidth = 2 * k; g.beginPath(); g.arc(0, 0, 10.5 * k, 0, Math.PI * 2); g.stroke();   // (a ring: seen even under your own arrow)
    g.rotate(-(r.yaw - turn) + Math.PI);
    g.fillStyle = r.color; g.strokeStyle = 'rgba(0,0,0,.75)'; g.lineWidth = 1.6 * k;
    g.beginPath(); g.moveTo(0, -8 * k); g.lineTo(5.5 * k, 5 * k); g.lineTo(0, 2.5 * k); g.lineTo(-5.5 * k, 5 * k); g.closePath(); g.fill(); g.stroke();
    g.restore();
    if (labels) lab(g, k, r.name, x, y - 12 * k, r.color, 12);
  }
}
function arrow(g, x, y, yaw, k) {
  g.save(); g.translate(x, y); g.rotate(-yaw + Math.PI);
  g.fillStyle = '#f6ecd0'; g.strokeStyle = '#1c1210'; g.lineWidth = 2.4 * k; g.lineJoin = 'round'; g.beginPath(); g.moveTo(0, -11 * k); g.lineTo(7 * k, 8 * k); g.lineTo(0, 4 * k); g.lineTo(-7 * k, 8 * k); g.closePath(); g.stroke(); g.fill(); g.restore();
}
// the marker: a gold pin
function pin(g, x, y, k) {
  g.save(); g.translate(x, y);
  g.fillStyle = '#ffc63a'; g.strokeStyle = '#3a2400'; g.lineWidth = 1.8 * k;
  g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-7 * k, -9 * k, -7 * k, -18 * k, 0, -18 * k); g.bezierCurveTo(7 * k, -18 * k, 7 * k, -9 * k, 0, 0); g.fill(); g.stroke();
  g.fillStyle = '#3a2400'; g.beginPath(); g.arc(0, -12 * k, 2.6 * k, 0, 7); g.fill(); g.restore();
}
// passing showers: a grey-blue patch with falling rain, a bolt in the thunder ones
function showerIcons(g, proj, k, scale) {
  for (const c of showers) {
    if (c.lvl < 0.05 || Math.abs(c.x) > MR || Math.abs(c.z) > MR) continue;
    const [x, y] = proj(c.x, c.z), r = c.r * scale; if (!Number.isFinite(x + y + r)) continue;
    const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, `rgba(70,90,120,${0.55 * c.lvl})`); rg.addColorStop(1, 'rgba(70,90,120,0)');
    g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.strokeStyle = `rgba(200,225,255,${0.4 + 0.5 * c.lvl})`; g.lineWidth = 1.6 * k; g.lineCap = 'round';
    g.fillStyle = 'rgba(230,236,245,.95)'; g.beginPath(); g.arc(x - 3 * k, y - 4 * k, 4 * k, 0, 7); g.arc(x + 3 * k, y - 5 * k, 5 * k, 0, 7); g.arc(x + 7 * k, y - 3 * k, 3.5 * k, 0, 7); g.fill();
    g.beginPath(); for (let i = 0; i < 3; i++) { g.moveTo(x - 3 * k + i * 4 * k, y + 1 * k); g.lineTo(x - 5 * k + i * 4 * k, y + 6 * k); } g.stroke();
    if (c.storm) { g.fillStyle = '#ffd43a'; g.beginPath(); g.moveTo(x + 9 * k, y - 2 * k); g.lineTo(x + 5 * k, y + 5 * k); g.lineTo(x + 8 * k, y + 5 * k); g.lineTo(x + 6 * k, y + 10 * k); g.lineTo(x + 12 * k, y + 2 * k); g.lineTo(x + 9 * k, y + 2 * k); g.closePath(); g.fill(); }
  }
}
const routeLine = (g, proj, k) => {
  const r = nav.route; if (!r || r.length < 2) return;
  g.lineJoin = 'round'; g.lineCap = 'round';
  for (const [w, c] of [[7 * k, 'rgba(40,20,60,.75)'], [4 * k, '#c86cff']]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); r.forEach(([x, z], i) => { const [a, b] = proj(x, z); g[i ? 'lineTo' : 'moveTo'](a, b); }); g.stroke(); }
};
export function buildMap(onTeleport) {
  onTravelTo = onTeleport;
  paintBase();
  mctx = $('map').getContext('2d');
  $('map').onclick = () => openBigMap();
  $('maptip').textContent = 'M for the full map';
  const bc = $('bmap'); bctx = bc.getContext('2d');
  // a click sets the marker (on a named place: that place); a click on the marker clears it
  let drag = null, moved = 0;
  const pts = new Map(), k = () => bc.width / bc.clientWidth / bigScale(view.z), where = e => { const r = bc.getBoundingClientRect(); return [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2]; };   // (metres to a point of the screen; and where on it, from the middle)
  bc.addEventListener('pointerdown', e => { bc.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); drag = { x: e.clientX, y: e.clientY, t: performance.now() }; moved = 0; fling.x = fling.z = 0; });
  bc.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    if (pts.size === 2) {   // pinch
      const [a, b] = [...pts.values()], d0 = Math.hypot(a[0] - b[0], a[1] - b[1]);
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      const [c, d] = [...pts.values()], d1 = Math.hypot(c[0] - d[0], c[1] - d[1]);
      if (d0 > 10) zoomAt(d1 / d0, ...where({ clientX: (c[0] + d[0]) / 2, clientY: (c[1] + d[1]) / 2 }));
      moved = 99; return;
    }
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y, now = performance.now(), gap = Math.max(8, now - drag.t) / 1000; drag = { x: e.clientX, y: e.clientY, t: now }; moved += Math.abs(dx) + Math.abs(dy);
    if (moved > 4) { const m = k(), a = Math.min(1, gap * 25); view.cx -= dx * m; view.cz -= dy * m; eye.cx -= dx * m; eye.cz -= dy * m; fling.x += (-dx * m / gap - fling.x) * a; fling.z += (-dy * m / gap - fling.z) * a; clampView(); bc.style.cursor = 'grabbing'; }
  });
  const up = e => { pts.delete(e.pointerId); bc.style.cursor = ''; if (performance.now() - (drag?.t || 0) > 70 || moved <= 4) fling.x = fling.z = 0; };   // (let go while moving: it glides on a little)
  bc.addEventListener('pointerup', up); bc.addEventListener('pointercancel', up);
  bc.addEventListener('wheel', e => { e.preventDefault(); zoomAt(Math.exp(-e.deltaY * 0.0018), ...where(e)); }, { passive: false });
  // keys: + / - zoom and 0 resets while the big map is open; otherwise - / = change the corner map's reach
  addEventListener('keyup', e => held.delete(e.code), true); addEventListener('blur', () => held.clear());
  addEventListener('keydown', e => {
    const c = e.code; if (bigOpen && PAN[c]) { e.preventDefault(); e.stopImmediatePropagation(); held.add(c); return; }
    if (!['Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract', 'Digit0', 'Numpad0'].includes(c) || e.target.tagName === 'INPUT') return;
    if (bigOpen) { e.preventDefault(); e.stopImmediatePropagation(); if (c === 'Equal' || c === 'NumpadAdd') zoomAt(1.5); else if (c === 'Minus' || c === 'NumpadSubtract') zoomAt(1 / 1.5); else mapReset(); }
    else if (c === 'Equal' || c === 'Minus') miniReach(c === 'Equal' ? -1 : 1);
  }, true);
  const zb = document.createElement('div'); zb.className = 'zoombtns';
  for (const [t, f] of [['+', 1.5], ['−', 1 / 1.5]]) { const b = document.createElement('button'); b.className = 'glass'; b.textContent = t; b.setAttribute('aria-label', f > 1 ? 'Zoom in' : 'Zoom out'); b.onclick = () => zoomAt(f); zb.appendChild(b); }
  $('bigmap').appendChild(zb);
  bc.onclick = e => {
    if (moved > 4) return;   // that was a drag
    const m = bc.width / bc.clientWidth / bigScale(eye.z), [u, v] = where(e), x = eye.cx + u * m, z = eye.cz + v * m, snap = 18 * m; if (Math.hypot(x, z) > FARM - 30) return;
    if (nav.target && Math.hypot(nav.target.x - x, nav.target.z - z) < snap) { clearTarget(); return; }
    let best = null, bd = snap;
    for (const pl of namedSpots()) { const d = Math.hypot(pl.x - x, pl.z - z); if (d < bd) { bd = d; best = pl; } }
    if (best) setTarget((best.at || best).x, (best.at || best).z, best.name); else setTarget(x, z, 'Marker');
  };
  $('bigmap').querySelector('.x').onclick = closeBigMap;
  if (FAST) { travelBtn = document.createElement('button'); travelBtn.className = 'glass travelto'; travelBtn.hidden = true; travelBtn.onclick = () => travelToMarker(); $('bigmap').appendChild(travelBtn); } shopKey();
  $('bigmap').querySelector('p').innerHTML = `Scroll to zoom, drag or <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> to move <span>\u00b7</span> click to set a marker <span>\u00b7</span> ${FAST ? '<kbd>F</kbd> travel to it <span>\u00b7</span> ' : ''}<i class="hunt"></i> danger: somebody is after you <span>\u00b7</span> <kbd>M</kbd> or <kbd>Esc</kbd> to close`;
}
// places with names, for snapping the marker to
function namedSpots() {
  const out = places.map(p => ({ x: p.x, z: p.z, name: p.name })), hl = land.hills;
  if (hl) for (const p of hl.pads) {
    const t = hl.treks[p.trek];
    if (p.kind === 'stall') out.push({ x: p.x, z: p.z, name: place(p.name) || 'Tea stall' });
    else if ((p.kind === 'summit' || p.kind === 'viewpoint') && t) out.push({ x: p.x, z: p.z, name: place(t.top) });
    else if (p.kind === 'jetty') out.push({ x: p.x, z: p.z, name: named('Boating, {Naini Lake}') });
  }
  const r = (eye.z > 1.8 ? 15 : 10.5) * Math.min($('bmap').width, $('bmap').height) / 800; for (const { s } of shopsShown(r * 1.9 / bigScale(eye.z))) out.push({ x: s.x, z: s.z, name: s.name, at: s.spot });   // (those you can see; the marker stands before the door)
  return out;
}
export function travelToMarker() {
  const t = nav.target; if (!FAST || !t) return false;
  closeBigMap(); onTravelTo(t.x, t.z, t.name); return true;
}
export function openBigMap() {
  if (bigOpen) return;
  bigOpen = true; $('bigmap').classList.add('open'); held.clear(); fling.x = fling.z = 0;
  if (document.pointerLockElement) document.exitPointerLock();
  // (it opens on where you stand, and draws back a little)
  view.z = 2.6; view.cx = me.p?.x || 0; view.cz = me.p?.z || 0; sizeBig(); clampView(); Object.assign(eye, view, { z: 4.5 }); bigT = performance.now(); requestAnimationFrame(bigFrame);
  $('bigmap').querySelector('.x').focus();
}
export function closeBigMap() { if (!bigOpen) return; bigOpen = false; held.clear(); $('bigmap').classList.remove('open'); $('c').focus(); }
const PAN = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] }, me = { p: null, yaw: 0 }; let bigT = 0;
function sizeBig() { const c = $('bmap'), d = Math.min(devicePixelRatio || 1, 1.5), w = Math.round(innerWidth * d), h = Math.round(innerHeight * d); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } }
const bigScale = z => Math.min($('bmap').width, $('bmap').height) / (2 * MR) * z;   // (canvas points to a metre)
// the big map has frames of its own, at the screen's rate: the valley behind it is drawn seldom
function bigFrame(now) {
  if (!bigOpen) return; requestAnimationFrame(bigFrame); const dt = clamp((now - bigT) / 1000, 0, 0.1); bigT = now; sizeBig();
  if (held.size) { let x = 0, z = 0; for (const c of held) { x += PAN[c][0]; z += PAN[c][1]; } const l = Math.hypot(x, z) || 1, v = 900 / view.z; fling.x += (x / l * v - fling.x) * (1 - Math.exp(-10 * dt)); fling.z += (z / l * v - fling.z) * (1 - Math.exp(-10 * dt)); }
  if (fling.x || fling.z) { view.cx += fling.x * dt; view.cz += fling.z * dt; clampView(); if (!held.size) { const f = Math.exp(-5 * dt); fling.x *= f; fling.z *= f; if (Math.hypot(fling.x, fling.z) < 1) fling.x = fling.z = 0; } }
  // (one over the zoom goes evenly, with the centre: so what is under the pointer stays under it)
  const a = 1 - Math.exp(-11 * dt), i = 1 / eye.z; eye.z = 1 / (i + (1 / view.z - i) * a); eye.cx += (view.cx - eye.cx) * a; eye.cz += (view.cz - eye.cz) * a; drawBig(me.p, me.yaw);
}
let tile = null;   // the land round about, drawn once every hundred metres or so and only moved and turned in between
function landTile(p) {
  const T = tile ||= { c: Object.assign(document.createElement('canvas'), { width: 1400, height: 1400 }), sc: 0, x: 1e9, z: 0 }, sc = Math.min(3, 216 / MINI_R);
  if (T.sc !== sc || Math.hypot(p.x - T.x, p.z - T.z) > 700 / sc - miniR * 1.42 - 2) { T.sc = sc; T.x = p.x; T.z = p.z; ground(T.c.getContext('2d'), 1400, 1400, p.x, p.z, sc, 1.7); } return T;
}
export function drawMap(p, yaw, camYaw = 0) {
  me.p = p; me.yaw = yaw; if (!base || bigOpen || $('mapbox').hidden) return;
  // the corner map: centred on the wanderer, turned so the camera's view points up; at speed it reaches further
  const now = performance.now(), dt = clamp((now - lastT) / 1000, 0, 0.2); lastT = now; const far = Math.hypot(p.x - (me.x ?? p.x), p.z - (me.z ?? p.z)) / Math.max(dt, 0.004); me.x = p.x; me.z = p.z; if (far < 120) me.v = (me.v || 0) + (far - (me.v || 0)) * (1 - Math.exp(-2 * dt));
  miniR += (MINI_R * (1 + 0.5 * clamp(((me.v || 0) - 6) / 12, 0, 1) + 1.1 * clamp(((me.v || 0) - 20) / 25, 0, 1)) - miniR) * (1 - Math.exp(-2.5 * dt));
  const S = 360, g = mctx, k = S / (2 * miniR), cs = Math.cos(camYaw), sn = Math.sin(camYaw), T = landTile(p);
  const proj = (x, z) => { const dx = (x - p.x) * k, dz = (z - p.z) * k; return [S / 2 + dx * cs - dz * sn, S / 2 + dx * sn + dz * cs]; };
  g.setTransform(1, 0, 0, 1, S / 2, S / 2); g.rotate(camYaw); g.scale(k / T.sc, k / T.sc); g.drawImage(T.c, -700 - (p.x - T.x) * T.sc, -700 - (p.z - T.z) * T.sc); g.setTransform(1, 0, 0, 1, 0, 0);
  showerIcons(g, proj, 1.4, k);
  routeLine(g, proj, 1.5);
  for (const pl of places) {
    const [x, y] = proj(pl.x, pl.z); if (x < -20 || y < -20 || x > S + 20 || y > S + 20) continue;
    if (pl.haunted) { hauntIcon(g, x, y, 1.1, now / 1000); continue; } spot(g, x, y, 6.5, pl.col);
  }
  hillIcons(g, proj, 1.4, false); shopIcons(g, proj, 17, k, S, S, false); gangIcons(g, proj, 15, S, S, false);
  jeepIcons(g, proj, 1.5, camYaw, false, S);
  friendIcons(g, proj, 1.4, camYaw, false, S);
  // the marker: on the map if near, else held at the edge pointing the way, with its distance
  if (nav.target) {
    let [x, y] = proj(nav.target.x, nav.target.z); const dx = x - S / 2, dy = y - S / 2, m = S / 2 - 22, f = Math.max(Math.abs(dx), Math.abs(dy)) / m;
    if (f > 1) { x = S / 2 + dx / f; y = S / 2 + dy / f; }
    pin(g, x, y + 9, 1.5);
    lab(g, 2, fmtDist(routeLength()), x, y + 28, '#f3c65a', 14);
  }
  // north, on the rim
  const nx = S / 2 + sn * (S / 2 - 18), ny = S / 2 - cs * (S / 2 - 18);
  g.fillStyle = 'rgba(28,18,16,.8)'; g.beginPath(); g.arc(nx, ny, 13, 0, 7); g.fill(); lab(g, 1.5, 'N', nx, ny + 6, '#f1e0b9', 17);
  dangerZone(g, S / 2, S / 2, Math.max(50 * k, 58)); arrow(g, S / 2, S / 2, yaw - camYaw, 1.35);
}
const spot = (g, x, y, r, col) => { g.fillStyle = col; g.strokeStyle = '#f1e0b9'; g.lineWidth = r * 0.34; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); };
export const fmtDist = d => d >= 1000 ? (d / 1000).toFixed(1) + ' km' : Math.max(10, Math.round(d / 10) * 10) + ' m';
function drawBig(p, yaw) {
  const c = $('bmap'), S = c.width, H = c.height, k = Math.min(S, H) / 800, g = bctx, sc = bigScale(eye.z);
  const proj = (x, z) => [S / 2 + (x - eye.cx) * sc, H / 2 + (z - eye.cz) * sc], out = (x, y) => x < -40 || y < -40 || x > S + 40 || y > H + 40;
  ground(g, S, H, eye.cx, eye.cz, sc, 1.15 * k);
  if (eye.z > 5) for (const b of land.hills?.benches || []) { const [x, y] = proj(b.x, b.z); g.fillStyle = '#d8b070'; g.fillRect(x - 3 * k, y - 1.2 * k, 6 * k, 2.4 * k); }
  showerIcons(g, proj, 1.3 * k, sc);
  routeLine(g, proj, k);
  const all = eye.z < 0.62;   // (the whole country: the old valley's own signs would lie one on another)
  if (!all) { hillIcons(g, proj, 1.4 * k, eye.z > 1.8); shopIcons(g, proj, (eye.z > 1.8 ? 15 : 10.5) * k, sc, S, H, eye.z > 5); gangIcons(g, proj, (eye.z > 1.8 ? 14 : 9) * k, S, H, eye.z > 3); }
  const put = [];
  places.forEach(pl => {
    const [x, y] = proj(pl.x, pl.z); if (out(x, y)) return; if (all && !pl.far) { if (!pl.haunted) spot(g, x, y, 3 * k, pl.col); return; } if (pl.haunted) hauntIcon(g, x, y, 1.5 * k, performance.now() / 1000); else spot(g, x, y, 6.5 * k, pl.col);
    // (a name that would lie across another goes below its place)
    const w = pl.name.length * 3.9 * k, up = y - (pl.haunted ? 19 : 12) * k, hit = v => put.some(q => Math.abs(q[1] - v) < 17 * k && Math.abs(q[0] - x) < q[2] + w), ty = hit(up) ? y + 23 * k : up; put.push([x, ty, w]);
    lab(g, 1.5 * k, pl.name, x, ty, pl.haunted ? '#e8604c' : '#f6ecd0', 18);
  });
  if (all) lab(g, 1.5 * k, 'The Valley', ...proj(0, -40), '#f3c65a', 20); if (eye.z < 1.6) for (const [n, x, z] of [[MERE.name, MERE.x - 380, MERE.z + 330], ['Long Vale', 700, 1690], ['High Fells', 1500, 2950], ['Northern Downs', 300, -2300], ['Western Fells', -2300, 1500]]) lab(g, 1.5 * k, n, ...proj(x, z), n === MERE.name ? '#a9d4e4' : '#d8c9a0', 17);
  if (all) for (const j of planes.list) { if (j.S.air) continue; const [x, y] = proj(j.pos.x, j.pos.z); if (Math.hypot(j.pos.x, j.pos.z) > 1000) lab(g, 1.2 * k, '\u2708', x + 11 * k, y + 5 * k, '#f3c65a', 15); }
  if (!all) jeepIcons(g, proj, 1.5 * k, 0, eye.z > 1.8);
  friendIcons(g, proj, 1.7 * k, 0, true);
  if (nav.target) { const [x, y] = proj(nav.target.x, nav.target.z); pin(g, x, y, 1.6 * k); lab(g, 1.5 * k, `${nav.target.name} \u00b7 ${fmtDist(routeLength())}`, x, y - 32 * k, '#f3c65a', 17); }
  if (travelBtn) { travelBtn.hidden = !nav.target; if (nav.target && travelBtn.to !== nav.target.name) { travelBtn.to = nav.target.name; travelBtn.innerHTML = '<kbd>F</kbd> '; travelBtn.append('Travel to ' + nav.target.name); } }
  // the scale
  const bar = [1000, 500, 200, 100, 50, 20, 10].find(m => m * sc < 140 * k) || 10, x0 = 28 * k, y0 = H - 66 * k;
  g.fillStyle = INK.edge; g.fillRect(x0 - 2 * k, y0 - 3 * k, bar * sc + 4 * k, 7 * k); g.fillStyle = '#f1e0b9'; g.fillRect(x0, y0 - 1 * k, bar * sc, 3 * k); lab(g, 1.5 * k, bar + ' m', x0 + bar * sc / 2, y0 - 8 * k, '#f1e0b9', 14);
  if (p) { const [x, y] = proj(p.x, p.z); dangerZone(g, x, y, Math.max(50 * sc, 40 * k)); arrow(g, x, y, yaw, 1.5 * k); }
}
// zoom about a point of the screen (from its middle), keeping the world point under it still
function zoomAt(f, u = 0, v = 0) {
  const r = $('bmap'), q = r.width / r.clientWidth, a = q / bigScale(view.z), z = clamp(view.z * f, ZMIN, 10), b = q / bigScale(z); fling.x = fling.z = 0;
  view.cx += u * (a - b); view.cz += v * (a - b); view.z = z; clampView();
}
export function mapZoom(f) { zoomAt(f); }
export function mapReset() { const p = me.p, out = p && Math.max(Math.abs(p.x), Math.abs(p.z)) > MR; view.z = out ? ZMIN : 1; view.cx = view.cz = 0; }
export function miniReach(dir) { const i = clamp(MINI_STEPS.indexOf(MINI_R) + dir, 0, MINI_STEPS.length - 1); MINI_R = MINI_STEPS[i]; return MINI_R; }
export const CREDITS = `<h3>Credits</h3>
<p>Ground textures, rocks and plant scans: <a href="https://polyhaven.com" target="_blank" rel="noopener">Poly Haven</a> (CC0): leafy_grass, forest_leaves_04, lichen_rock, rocks_ground_02, snow_02, river_small_rocks, rock_07, rock_09, boulder_01, rock_moss_set_02, grass_medium_01/02, dandelion_01, celandine_01, flower_ursinia, flower_gazania, periwinkle_plant, shrub_sorrel_01, fern_02.</p>
<p>Building materials: Poly Haven (CC0): painted_plaster_wall, concrete_wall_008, stone_wall_04, worn_corrugated_iron, slate_floor_02, weathered_planks, painted_metal_shutter, castle_wall_slates, red_brick_03, white_rough_plaster.</p>
<p>Trees: <a href="https://github.com/dgreenheck/ez-tree" target="_blank" rel="noopener">EZ-Tree</a> by Dan Greenheck (MIT), bark textures from Poly Haven and TextureCan.</p>
<p>Your wanderer and the people about: the <a href="https://github.com/microsoft/Microsoft-Rocketbox" target="_blank" rel="noopener">Microsoft Rocketbox</a> avatar library (MIT).</p>
<p>Ways of walking: the <a href="https://ianxmason.github.io/100style/" target="_blank" rel="noopener">100STYLE</a> dataset (Mason, Starke and Komura, 2022), <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>, cut to single cycles and fitted to the Rocketbox skeleton.</p>
<p>Fighting, falling, getting up, vaulting and emotes: motion capture from <a href="https://www.mixamo.com" target="_blank" rel="noopener">Adobe Mixamo</a>, fitted to the Rocketbox skeleton.</p>
<p>The tea seller: Male_Adult_05 and its motions from the <a href="https://github.com/microsoft/Microsoft-Rocketbox" target="_blank" rel="noopener">Microsoft Rocketbox</a> avatar library (MIT).</p>
<p>All the voices (prototypes): made with <a href="https://huggingface.co/hexgrad/Kokoro-82M" target="_blank" rel="noopener">Kokoro-82M</a> (Apache-2.0), blended from its own stock voices; no real person is imitated.</p>
<p>The people, the hikers and the characters you can play: 29 avatars and their motions from the <a href="https://github.com/microsoft/Microsoft-Rocketbox" target="_blank" rel="noopener">Microsoft Rocketbox</a> avatar library (MIT), converted with FBX2glTF. Rucksacks, caps and poles are drawn in the game.</p>
<p>Stall props: Poly Haven (CC0): pot_enamel_01, metal_jug, tea_set_01, food_ginger_01, wicker_basket_01, wooden_crate_01, Lantern_01, painted_wooden_bench, yellow_onion, metal_stool_01.</p>
<p>Horse: "Title Midnight - Rigged &amp; Animated Western Horse" by <a href="https://sketchfab.com/3d-models/title-midnight-rigged-animated-western-horse-3802d005903c4a4d8d0d689367f77b15" target="_blank" rel="noopener">Hoodbooger420</a>, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; coats recoloured, simplified.</p>
<p>Dog: "Barry" by the PetFlow team, the University of Hong Kong (<a href="https://github.com/jackysywk/barry" target="_blank" rel="noopener">CC BY 4.0</a>), textures resized.</p>
<p>The jeeps: based on <a href="https://sketchfab.com/3d-models/willy-jeep-b635f6d5a7a045cf9bae3cc71952cd23" target="_blank" rel="noopener">"Willy Jeep"</a> by <a href="https://sketchfab.com/AnilkumarG" target="_blank" rel="noopener">Ranger_08</a> (<a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>), simplified, the markings painted out and one repainted white.</p>
<p>At Fort Ironmoor: <a href="https://sketchfab.com/3d-models/the-m47-patton-3afd8e654079411abe0b8a51a2364014" target="_blank" rel="noopener">"The M47 Patton"</a> by GM3Dscan, <a href="https://sketchfab.com/3d-models/military-truck-12-ton-5d19c751b12849eeb390d637b2b686a1" target="_blank" rel="noopener">"Military Truck 1/2 Ton"</a> by Arion Digital, <a href="https://sketchfab.com/3d-models/ural-4320-f953c51a5dbc4a15949f4dcc0905c4e8" target="_blank" rel="noopener">"Ural 4320"</a> by Brout and <a href="https://sketchfab.com/3d-models/mobile-anti-aircraft-gun-40mm-2ca7a58415fb472399716013d4d34785" target="_blank" rel="noopener">"Mobile Anti Aircraft Gun 40mm"</a> by artfletch (all <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; simplified, cut into moving parts, markings painted out); drums, crates, barriers and tyres from Poly Haven (CC0). Fire and smoke: <a href="https://unity.com/blog/engine-platform/free-vfx-image-sequences-flipbooks" target="_blank" rel="noopener">Unity Labs</a> (CC0).</p>
<p>Rendering: <a href="https://threejs.org" target="_blank" rel="noopener">three.js</a> (MIT), <a href="https://github.com/pmndrs/postprocessing" target="_blank" rel="noopener">postprocessing</a> (Zlib), <a href="https://github.com/N8python/n8ao" target="_blank" rel="noopener">N8AO</a> (ISC).</p>
<p>The traveller and his wife (prototypes): bodies and faces from Microsoft Rocketbox (MIT), hair, clothes and gear made for this game; cloth from Poly Haven (CC0): caban, brown_leather, poly_wool_herringbone, rough_linen, floral_jacquard.</p>
<p>Recorded sound: <a href="https://freesound.org" target="_blank" rel="noopener">Freesound</a> (CC0), by Jadester64, ganiket, Anzbot, frnk_cnt, xkeril, HenKonen, Nox_Sound, soundandmelodies, simonjeffery13, Sassaby, nicotep and Mariayolanda511. Gunshots: <a href="https://opengameart.org/content/the-free-firearm-sound-library" target="_blank" rel="noopener">The Free Firearm Sound Library</a> (CC0), by Ben Jaszczak, Brian Nelson, Kevin Heras and Matthew Nanney. Loading, and the engine: Freesound (CC0), by TRP, kyles, rammbostein, AugustSandberg, tkane0512, sentryx86, ajoyce86, serøutōnin--deprivəd and one who has left the site. Everything else you hear is generated live in the browser.</p>`;
