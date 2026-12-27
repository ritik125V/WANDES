// HUD: place names, travel menu, minimap, toolbar toggles, credits, stats.
import { SHOP_KINDS } from '../world/shopData.js';
import { clamp } from '../core/math.js';
import { world, hAt, mask, waterAt, lakeDist } from '../world/data.js';
import { HALF, M, LAKE, VAL, HILL, hillLakeD } from '../world/layout.js';
import { treesNear } from '../world/flora.js';
import { land, gardenAt } from '../world/landscape.js';
import { PEAK, MASSIF } from '../world/layout.js';
import { hillPlaces } from '../world/town.js';
import { nav, setTarget, clearTarget, routeLength } from './nav.js';
import { showers } from '../world/weather.js';
import { jeeps } from '../world/jeeps.js';
import { net } from '../net/multiplayer.js';
import { place, named } from '../world/names.js';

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
  return places;
}
export function bindTravel(travel) {
  $('travel').innerHTML = places.map((p, i) => `<button data-i="${i}"><i style="background:${p.col}"></i>${p.name}<small>${i < 10 ? (i + 1) % 10 : ''}</small></button>`).join('');
  $('travel').querySelectorAll('button').forEach(b => b.onclick = () => travel(+b.dataset.i));
}

// the character chooser: a portrait for each wanderer, the current one ticked
export function zoneInfo(p) {
  const s = places[4], dS = Math.hypot(p.x - s.x, p.z - s.z), trees = treesNear(p.x, p.z);
  let name = place('Bugyal Meadows');
  const hl = land.hills, near = (k, r) => hl && hl.pads.some(q => q.kind === k && Math.hypot(q.x - p.x, q.z - p.z) < r);
  const inTown = n => hl && hl.plots.some(q => q.town === n && Math.hypot(q.x - p.x, q.z - p.z) < 30);
  const hm = land.houses.find(h => h.kind === 'home');
  if (hm && Math.hypot(p.x - hm.x, p.z - hm.z) < 26) name = place('home'); else if (dS < 45) name = place('Naina Peak');
  else if (near('summit', 40)) name = named('{Kedarkantha} Summit'); else if (near('viewpoint', 35)) name = place('Snow View Point');
  else if (near('chowk', 30)) name = named('{The Mall}, {Nainital}'); else if (inTown('Nainital')) name = place('Nainital');
  else if (near('flats', 26)) name = named('{The Flats}, {Meghtal}'); else if (inTown('Meghtal') || (Math.hypot(p.x - HILL.x, p.z - HILL.z) < 150 && p.y > 110 && hillLakeD(p.x, p.z) > HILL.r + 4)) name = place('Meghtal');
  else if (hillLakeD(p.x, p.z) < HILL.r + 4) name = place('Megh Tal');
  else if (inTown('Sankri') || near('trailhead', 30)) name = place('Sankri'); else if (near('jetty', 18)) name = named('Boat House, {Naini Lake}'); else if (near('stall', 18)) name = hl.pads.find(q => q.kind === 'stall' && Math.hypot(q.x - p.x, q.z - p.z) < 18).name || 'Maggi Point', name = place(name);
  else if (land.road && land.road[Math.round((p.z + HALF) / 2) * M + Math.round((p.x + HALF) / 2)] > 120) name = p.x > 100 && p.z < -150 ? named('The {Meghtal} Road') : 'The Hill Road';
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

/* maps: one shaded-relief picture of the land, drawn once. The corner map is a close view that
   follows the wanderer and turns with the camera (as in most open-world games); M opens the
   whole map, where a click sets a marker to walk to (a route is planned along the roads and
   paths) and F travels straight there. */
const MR = 800, BS = 1280, MINI_STEPS = [60, 120, 240];   // map half-size, base picture size, corner-map reaches (m)
let MINI_R = 120;
// the big map's view: zoom 1..8 about a centre (world metres)
const view = { z: 1, cx: 0, cz: 0 };
const clampView = () => { const m = MR - MR / view.z; view.cx = clamp(view.cx, -m, m); view.cz = clamp(view.cz, -m, m); };
let base, mctx, bctx, bigOpen = false, onTravelTo = null;
export const isBigMapOpen = () => bigOpen;
const toMap = (v, size) => (v / MR + 1) / 2 * size;
function paintBase() {
  base = document.createElement('canvas'); base.width = base.height = BS;
  const g = base.getContext('2d'), img = g.createImageData(BS, BS), px = BS / 900;
  for (let y = 0; y < BS; y++) for (let x = 0; x < BS; x++) {
    const wx = (x / BS * 2 - 1) * MR, wz = (y / BS * 2 - 1) * MR, h = hAt(wx, wz), o = (y * BS + x) * 4;
    const sl = mask(wx, wz, 7) / 100, snow = mask(wx, wz, 3) / 255, forest = mask(wx, wz, 5) / 255, fl = gardenAt(wx, wz) * 1.6;
    let r = 0.36, gg = 0.5, b = 0.22;
    r += 0.15 * clamp(h / 150, 0, 1); gg -= 0.05 * clamp(h / 150, 0, 1);
    r = r * (1 - forest * 0.45); gg = gg * (1 - forest * 0.3); b = b * (1 - forest * 0.3);
    r += fl * 0.12; b += fl * 0.1;
    const rock = clamp((sl - 0.6) * 2 + (h - 170) / 60, 0, 1); r = r + (0.5 - r) * rock; gg = gg + (0.48 - gg) * rock; b = b + (0.45 - b) * rock;
    r += (0.95 - r) * snow; gg += (0.96 - gg) * snow; b += (0.98 - b) * snow;
    if (waterAt(wx, wz) > h) { r = 0.22; gg = 0.42; b = 0.55; }
    const hs = clamp(1 + (hAt(wx - 3, wz - 3) - hAt(wx + 3, wz + 3)) * 0.06, 0.55, 1.45);
    img.data[o] = r * 255 * hs; img.data[o + 1] = gg * 255 * hs; img.data[o + 2] = b * 255 * hs; img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  g.strokeStyle = 'rgba(232,206,160,.85)'; g.lineJoin = 'round';
  const hl = land.hills, trekPts = new Set(hl ? hl.treks.map(t => t.pts.length) : []);
  const line = pts => { g.beginPath(); pts.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](toMap(x, BS), toMap(z, BS))); g.stroke(); };
  for (const t of land.trails) { if (t.narrow && trekPts.has(t.length)) continue; g.lineWidth = (t.narrow ? 1.4 : 2.6) * px; line(t); }
  if (!hl) return;
  // roads: a dark casing and a pale top, like a road map
  g.lineCap = 'round';
  for (const r of hl.roads) { g.strokeStyle = 'rgba(40,36,32,.9)'; g.lineWidth = 5 * px; line(r.pts); g.strokeStyle = '#f4ecd8'; g.lineWidth = 2.6 * px; line(r.pts); }
  // the houses of the town and the village
  g.fillStyle = 'rgba(150,70,50,.95)';
  for (const p of hl.plots) { g.save(); g.translate(toMap(p.x, BS), toMap(p.z, BS)); g.rotate(-p.yaw); g.fillRect(-p.hw * BS / MR / 2, -p.hd * BS / MR / 2, p.hw * BS / MR, p.hd * BS / MR); g.restore(); }
  // the treks: a dashed red line, as on a trekking map
  g.setLineDash([5 * px, 4 * px]); g.strokeStyle = 'rgba(40,10,0,.6)'; g.lineWidth = 3.4 * px; for (const t of hl.treks) line(t.pts);
  g.strokeStyle = '#ff6a2a'; g.lineWidth = 2 * px; for (const t of hl.treks) line(t.pts); g.setLineDash([]);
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
const lab = (g, k, t, x, y, c = '#f6f3ee', size = 12) => { g.font = `700 ${Math.round(size * k / 1.5)}px Manrope, sans-serif`; g.textAlign = 'center'; g.lineWidth = 3.5 * k / 1.5; g.strokeStyle = 'rgba(0,0,0,.7)'; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y); };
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
  for (const j of jeeps.list) {
    const [x, y] = proj(j.pos.x, j.pos.z); if (S && (x < -10 || y < -10 || x > S + 10 || y > S + 10)) continue;
    g.save(); g.translate(x, y); g.rotate(-(j.yaw - turn) + Math.PI);
    g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.roundRect(-5.5 * k, -8.5 * k, 11 * k, 17 * k, 3 * k); g.fill();
    g.fillStyle = j.color; g.beginPath(); g.roundRect(-4.2 * k, -7.2 * k, 8.4 * k, 14.4 * k, 2.2 * k); g.fill();
    g.fillStyle = 'rgba(20,24,28,.85)'; g.fillRect(-3.4 * k, -2.6 * k, 6.8 * k, 1.6 * k);    // the windscreen
    g.fillStyle = '#fff6d0'; g.fillRect(-3.6 * k, -7.4 * k, 1.6 * k, 1.2 * k); g.fillRect(2 * k, -7.4 * k, 1.6 * k, 1.2 * k);   // the lamps
    g.restore();
    if (labels) lab(g, k, 'Jeep', x, y + 17 * k, '#f2ecd2', 11);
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
  g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -11 * k); g.lineTo(7 * k, 8 * k); g.lineTo(0, 4 * k); g.lineTo(-7 * k, 8 * k); g.closePath(); g.stroke(); g.fill(); g.restore();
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
    if (c.lvl < 0.05) continue;
    const [x, y] = proj(c.x, c.z), r = c.r * scale;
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
let travelBtn = null;
export function buildMap(onTeleport) {
  onTravelTo = onTeleport;
  paintBase();
  mctx = $('map').getContext('2d');
  $('map').onclick = () => openBigMap();
  $('maptip').textContent = 'M for the full map';
  const bc = $('bmap'); bctx = bc.getContext('2d');
  // a click sets the marker (on a named place: that place); a click on the marker clears it
  let drag = null, moved = 0;
  const pts = new Map();
  bc.addEventListener('pointerdown', e => { bc.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); drag = { x: e.clientX, y: e.clientY }; moved = 0; });
  bc.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    const r = bc.getBoundingClientRect();
    if (pts.size === 2) {   // pinch
      const [a, b] = [...pts.values()], d0 = Math.hypot(a[0] - b[0], a[1] - b[1]);
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      const [c, d] = [...pts.values()], d1 = Math.hypot(c[0] - d[0], c[1] - d[1]);
      if (d0 > 10) zoomAt(d1 / d0, ((c[0] + d[0]) / 2 - r.left) / r.width, ((c[1] + d[1]) / 2 - r.top) / r.height);
      moved = 99; return;
    }
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag = { x: e.clientX, y: e.clientY }; moved += Math.abs(dx) + Math.abs(dy);
    if (moved > 4) { view.cx -= dx / r.width * 2 * MR / view.z; view.cz -= dy / r.height * 2 * MR / view.z; clampView(); bc.style.cursor = 'grabbing'; }
  });
  const up = e => { pts.delete(e.pointerId); bc.style.cursor = ''; };
  bc.addEventListener('pointerup', up); bc.addEventListener('pointercancel', up);
  bc.addEventListener('wheel', e => { e.preventDefault(); const r = bc.getBoundingClientRect(); zoomAt(Math.exp(-e.deltaY * 0.0015), (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); }, { passive: false });
  // keys: + / - zoom and 0 resets while the big map is open; otherwise - / = change the corner map's reach
  addEventListener('keydown', e => {
    const c = e.code;
    if (!['Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract', 'Digit0', 'Numpad0'].includes(c) || e.target.tagName === 'INPUT') return;
    if (bigOpen) { e.preventDefault(); e.stopImmediatePropagation(); if (c === 'Equal' || c === 'NumpadAdd') zoomAt(1.5); else if (c === 'Minus' || c === 'NumpadSubtract') zoomAt(1 / 1.5); else mapReset(); }
    else if (c === 'Equal' || c === 'Minus') miniReach(c === 'Equal' ? -1 : 1);
  }, true);
  const zb = document.createElement('div'); zb.className = 'zoombtns';
  for (const [t, f] of [['+', 1.5], ['−', 1 / 1.5]]) { const b = document.createElement('button'); b.className = 'glass'; b.textContent = t; b.setAttribute('aria-label', f > 1 ? 'Zoom in' : 'Zoom out'); b.onclick = () => zoomAt(f); zb.appendChild(b); }
  $('bigmap').appendChild(zb);
  bc.onclick = e => {
    if (moved > 4) return;   // that was a drag
    const r = bc.getBoundingClientRect(), x = view.cx + ((e.clientX - r.left) / r.width * 2 - 1) * MR / view.z, z = view.cz + ((e.clientY - r.top) / r.height * 2 - 1) * MR / view.z, snap = 18 / r.width * 2 * MR / view.z;
    if (nav.target && Math.hypot(nav.target.x - x, nav.target.z - z) < snap) { clearTarget(); return; }
    let best = null, bd = snap;
    for (const pl of namedSpots()) { const d = Math.hypot(pl.x - x, pl.z - z); if (d < bd) { bd = d; best = pl; } }
    if (best) setTarget(best.x, best.z, best.name); else setTarget(x, z, 'Marker');
  };
  $('bigmap').querySelector('.x').onclick = closeBigMap;
  travelBtn = document.createElement('button'); travelBtn.className = 'glass travelto'; travelBtn.hidden = true;
  travelBtn.onclick = () => travelToMarker();
  $('bigmap').appendChild(travelBtn);
  $('bigmap').querySelector('p').innerHTML = 'Scroll or pinch to zoom, drag to move <span>\u00b7</span> click to set a marker <span>\u00b7</span> <kbd>F</kbd> travel to the marker <span>\u00b7</span> <kbd>M</kbd> or <kbd>Esc</kbd> to close';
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
  return out;
}
export function travelToMarker() {
  const t = nav.target; if (!t) return false;
  closeBigMap(); onTravelTo(t.x, t.z, t.name); return true;
}
export function openBigMap() {
  if (bigOpen) return;
  bigOpen = true; $('bigmap').classList.add('open'); clampView();
  if (document.pointerLockElement) document.exitPointerLock();
  const c = $('bmap'), px = Math.floor(Math.min(innerWidth * 0.92, innerHeight * 0.8)), dpr = Math.min(devicePixelRatio || 1, 2);
  c.style.width = c.style.height = px + 'px'; c.width = c.height = Math.round(px * dpr);
  $('bigmap').querySelector('.x').focus();
}
export function closeBigMap() { if (!bigOpen) return; bigOpen = false; $('bigmap').classList.remove('open'); $('c').focus(); }
export function drawMap(p, yaw, camYaw = 0) {
  if (!base) return;
  // the corner map: centred on the wanderer, turned so the camera's view points up
  const S = 360, g = mctx, k = S / (2 * MINI_R), cs = Math.cos(camYaw), sn = Math.sin(camYaw);
  const proj = (x, z) => { const dx = (x - p.x) * k, dz = (z - p.z) * k; return [S / 2 + dx * cs - dz * sn, S / 2 + dx * sn + dz * cs]; };
  g.fillStyle = '#2a3a2a'; g.fillRect(0, 0, S, S);
  g.save(); g.translate(S / 2, S / 2); g.rotate(camYaw);
  const sc = k / (BS / (2 * MR)); g.scale(sc, sc); g.translate(-toMap(p.x, BS), -toMap(p.z, BS));
  g.imageSmoothingEnabled = true; g.drawImage(base, 0, 0);
  g.restore();
  showerIcons(g, proj, 1.4, k);
  routeLine(g, proj, 1);
  const now = performance.now() / 1000;
  for (const pl of places) {
    const [x, y] = proj(pl.x, pl.z); if (x < -20 || y < -20 || x > S + 20 || y > S + 20) continue;
    if (pl.haunted) { hauntIcon(g, x, y, 1.1, now); continue; }
    g.fillStyle = pl.col; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 2; g.stroke();
    lab(g, 1.4, pl.name, x, y - 12, '#ffffff', 13);
  }
  hillIcons(g, proj, 1.4, true);
  jeepIcons(g, proj, 1.5, camYaw, false, S);
  friendIcons(g, proj, 1.4, camYaw, false, S);
  // the marker: on the map if near, else held at the edge pointing the way, with its distance
  if (nav.target) {
    let [x, y] = proj(nav.target.x, nav.target.z); const dx = x - S / 2, dy = y - S / 2, m = S / 2 - 22, f = Math.max(Math.abs(dx), Math.abs(dy)) / m;
    if (f > 1) { x = S / 2 + dx / f; y = S / 2 + dy / f; }
    pin(g, x, y + 9, 1.5);
    lab(g, 1.4, fmtDist(routeLength()), x, y + 26, '#ffd870', 12);
  }
  // north, on the rim
  const nx = S / 2 + sn * (S / 2 - 18), ny = S / 2 - cs * (S / 2 - 18);
  g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.arc(nx, ny, 13, 0, 7); g.fill(); lab(g, 1.5, 'N', nx, ny + 6, '#ffffff', 13);
  arrow(g, S / 2, S / 2, yaw - camYaw, 1.2);
  if (bigOpen) drawBig(p, yaw);
}
export const fmtDist = d => d >= 1000 ? (d / 1000).toFixed(1) + ' km' : Math.max(10, Math.round(d / 10) * 10) + ' m';
function drawBig(p, yaw) {
  const c = $('bmap'), S = c.width, k = S / 900, g = bctx, sc = S / (2 * MR) * view.z;
  const proj = (x, z) => [S / 2 + (x - view.cx) * sc, S / 2 + (z - view.cz) * sc];
  // the ground picture: the part of it in view
  const half = MR / view.z, bx = (view.cx - half + MR) / (2 * MR) * BS, by = (view.cz - half + MR) / (2 * MR) * BS, bw = BS / view.z;
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(base, bx, by, bw, bw, 0, 0, S, S);
  if (view.z > 1.4) vectorLayer(g, proj, sc, k);
  showerIcons(g, proj, 1.3 * k, sc);
  routeLine(g, proj, k);
  g.font = `600 ${Math.round(14 * k)}px Manrope, sans-serif`; g.textAlign = 'center';
  const label = (t, x, y) => { g.lineWidth = 4 * k; g.strokeStyle = 'rgba(0,0,0,.65)'; g.strokeText(t, x, y); g.fillStyle = '#f6f3ee'; g.fillText(t, x, y); };
  places.forEach((pl, i) => {
    const [x, y] = proj(pl.x, pl.z); if (x < -40 || y < -40 || x > S + 40 || y > S + 40) return;
    if (pl.haunted) {
      hauntIcon(g, x, y, 1.6 * k, performance.now() / 1000);
      g.lineWidth = 4 * k; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText(`${(i + 1) % 10}  ${pl.name}`, x, y - 20 * k); g.fillStyle = '#ff6a5a'; g.fillText(`${(i + 1) % 10}  ${pl.name}`, x, y - 20 * k);
      return;
    }
    g.fillStyle = pl.col; g.beginPath(); g.arc(x, y, 8 * k, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 2 * k; g.stroke();
    label(`${(i + 1) % 10}  ${pl.name}`, x, y - 13 * k);
  });
  hillIcons(g, proj, 1.5 * k, true);
  jeepIcons(g, proj, 1.9 * k, 0, true);
  friendIcons(g, proj, 1.7 * k, 0, true);
  if (nav.target) { const [x, y] = proj(nav.target.x, nav.target.z); pin(g, x, y, 1.6 * k); lab(g, 1.5 * k, `${nav.target.name} \u00b7 ${fmtDist(routeLength())}`, x, y - 32 * k, '#ffd870', 13); }
  if (travelBtn) { travelBtn.hidden = !nav.target; if (nav.target) travelBtn.innerHTML = `<kbd>F</kbd> Travel to ${nav.target.name}`; }
  // north, and the scale bar
  g.fillStyle = '#f6f3ee'; g.font = `700 ${Math.round(16 * k)}px Manrope, sans-serif`; label('N', 26 * k, 34 * k);
  g.beginPath(); g.moveTo(26 * k, 40 * k); g.lineTo(21 * k, 54 * k); g.lineTo(31 * k, 54 * k); g.closePath(); g.fill();
  const bar = [500, 200, 100, 50, 20, 10].find(m => m * sc < 140 * k) || 10, bxp = S - 24 * k - bar * sc, byp = S - 26 * k;
  g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(bxp - 2 * k, byp - 3 * k, bar * sc + 4 * k, 7 * k); g.fillStyle = '#f6f3ee'; g.fillRect(bxp, byp - 1 * k, bar * sc, 3 * k);
  lab(g, 1.4 * k, bar + ' m', bxp + bar * sc / 2, byp - 8 * k, '#f6f3ee', 11);
  if (view.z > 1.01) lab(g, 1.4 * k, view.z.toFixed(1) + '\u00d7', S - 40 * k, 34 * k, '#f6f3ee', 13);
  arrow(g, ...proj(p.x, p.z), yaw, 1.6 * k);
}
// zoomed in: roads, paths, treks and houses drawn sharp at true scale on top of the picture
function vectorLayer(g, proj, sc, k) {
  const hl = land.hills;
  const line = pts => { g.beginPath(); pts.forEach(([x, z], i) => { const [a, b] = proj(x, z); g[i ? 'lineTo' : 'moveTo'](a, b); }); g.stroke(); };
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.strokeStyle = 'rgba(232,206,160,.9)';
  const trekN = new Set(hl ? hl.treks.map(t => t.pts.length) : []);
  for (const t of land.trails) { if (t.narrow && trekN.has(t.length)) continue; g.lineWidth = Math.max(1.2 * k, (t.narrow ? 1.2 : 2.2) * sc); line(t); }
  if (!hl) return;
  for (const pth of hl.paths || []) { g.lineWidth = Math.max(1 * k, 1.4 * sc); g.strokeStyle = 'rgba(232,206,160,.85)'; line(pth); }
  for (const r of hl.roads) { g.strokeStyle = 'rgba(40,36,32,.95)'; g.lineWidth = Math.max(4 * k, (r.w + 1.2) * sc); line(r.pts); g.strokeStyle = '#f4ecd8'; g.lineWidth = Math.max(2.4 * k, r.w * sc); line(r.pts); }
  g.setLineDash([5 * k, 4 * k]); g.strokeStyle = 'rgba(40,10,0,.6)'; g.lineWidth = 3.4 * k; for (const t of hl.treks) line(t.pts);
  g.strokeStyle = '#ff6a2a'; g.lineWidth = 2 * k; for (const t of hl.treks) line(t.pts); g.setLineDash([]);
  for (const p of hl.plots) {
    const [x, y] = proj(p.x, p.z);
    g.save(); g.translate(x, y); g.rotate(-p.yaw);
    g.fillStyle = p.shop ? 'rgba(200,110,50,.95)' : 'rgba(150,70,50,.95)'; g.strokeStyle = 'rgba(30,15,10,.8)'; g.lineWidth = 1 * k;
    g.fillRect(-p.hw * sc, -p.hd * sc, 2 * p.hw * sc, 2 * p.hd * sc); g.strokeRect(-p.hw * sc, -p.hd * sc, 2 * p.hw * sc, 2 * p.hd * sc);
    g.restore();
    if (view.z >= 3 && p.shopName) lab(g, 1.3 * k, (SHOP_KINDS[p.shop]?.icon ? SHOP_KINDS[p.shop].icon + ' ' : '') + p.shopName, x, y - p.hd * sc - 6 * k, '#ffe0a0', 10);
  }
  if (view.z >= 3) for (const b of hl.benches || []) { const [x, y] = proj(b.x, b.z); g.fillStyle = '#d8b070'; g.strokeStyle = '#2a1a0a'; g.lineWidth = 1 * k; g.fillRect(x - 3 * k, y - 1.5 * k, 6 * k, 3 * k); g.strokeRect(x - 3 * k, y - 1.5 * k, 6 * k, 3 * k); }
}
// zoom about a point on the canvas (fx, fy as 0..1), keeping the world point under it still
function zoomAt(f, fx = 0.5, fy = 0.5) {
  const before = { x: view.cx + (fx - 0.5) * 2 * MR / view.z, z: view.cz + (fy - 0.5) * 2 * MR / view.z };
  view.z = clamp(view.z * f, 1, 8);
  view.cx = before.x - (fx - 0.5) * 2 * MR / view.z; view.cz = before.z - (fy - 0.5) * 2 * MR / view.z;
  clampView();
}
export function mapZoom(f) { zoomAt(f); }
export function mapReset() { view.z = 1; view.cx = view.cz = 0; }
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
<p>Rendering: <a href="https://threejs.org" target="_blank" rel="noopener">three.js</a> (MIT), <a href="https://github.com/pmndrs/postprocessing" target="_blank" rel="noopener">postprocessing</a> (Zlib), <a href="https://github.com/N8python/n8ao" target="_blank" rel="noopener">N8AO</a> (ISC).</p>
<p>The traveller and his wife (prototypes): bodies and faces from Microsoft Rocketbox (MIT), hair, clothes and gear made for this game; cloth from Poly Haven (CC0): caban, brown_leather, poly_wool_herringbone, rough_linen, floral_jacquard.</p>
<p>Recorded sound: <a href="https://freesound.org" target="_blank" rel="noopener">Freesound</a> (CC0), by Jadester64, ganiket, Anzbot, frnk_cnt, xkeril, HenKonen, Nox_Sound, soundandmelodies, simonjeffery13, Sassaby, nicotep and Mariayolanda511. Gunshots: <a href="https://opengameart.org/content/the-free-firearm-sound-library" target="_blank" rel="noopener">The Free Firearm Sound Library</a> (CC0), by Ben Jaszczak, Brian Nelson, Kevin Heras and Matthew Nanney. Loading, and the engine: Freesound (CC0), by TRP, kyles, rammbostein, AugustSandberg, tkane0512, sentryx86, ajoyce86, serøutōnin--deprivəd and one who has left the site. Everything else you hear is generated live in the browser.</p>`;
