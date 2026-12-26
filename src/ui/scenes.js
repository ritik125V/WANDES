// Painted scenes for the loading screen: the hill country in layered ridges, haze and silhouettes,
// drawn as SVG so they cost nothing to download. Each is seeded, so a scene looks the same every time.
// Once the game has been played, real postcards (frames caught at good moments, see postcards.js) join them.

import { place, named } from '../world/names.js';

const W = 1600, H = 900;
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const mix = (a, b, t) => { const p = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16)); const A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };

// a ridge line: midpoint displacement between two heights, roughness r, as a closed path to the bottom
function ridge(R, y0, y1, amp, r = 0.55, peaks = 0) {
  let pts = [[0, y0], [W, y1]];
  for (let d = 0, a = amp; d < 8; d++, a *= r) {
    const n = [];
    for (let i = 0; i < pts.length - 1; i++) { const [x0, ya] = pts[i], [x1, yb] = pts[i + 1]; n.push(pts[i], [(x0 + x1) / 2, (ya + yb) / 2 + (R() - 0.5) * 2 * a]); }
    n.push(pts[pts.length - 1]); pts = n;
  }
  // a few sharp summits pushed up out of the line
  for (let k = 0; k < peaks; k++) { const c = Math.floor(R() * pts.length), w = 6 + Math.floor(R() * 10), h = amp * (0.6 + R()); for (let i = -w; i <= w; i++) { const p = pts[c + i]; if (p) p[1] -= h * (1 - Math.abs(i) / (w + 1)); } }
  return pts;
}
const path = pts => 'M' + pts.map(p => p[0].toFixed(0) + ' ' + p[1].toFixed(0)).join('L') + `L${W} ${H}L0 ${H}Z`;
const line = pts => 'M' + pts.map(p => p[0].toFixed(0) + ' ' + p[1].toFixed(0)).join('L');
const yAt = (pts, x) => { for (let i = 0; i < pts.length - 1; i++) if (pts[i + 1][0] >= x) { const t = (x - pts[i][0]) / (pts[i + 1][0] - pts[i][0] || 1); return pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t; } return pts[pts.length - 1][1]; };

// a deodar: a narrow cone of drooping tiers
function deodar(x, y, h, col) {
  const w = h * 0.34; let d = `M${x} ${y - h}`;
  const tiers = 7;
  for (let i = 1; i <= tiers; i++) { const t = i / tiers, ty = y - h + h * 0.92 * t, tw = w * (0.25 + 0.75 * t); d += `L${(x + tw).toFixed(1)} ${ty.toFixed(1)}L${(x + tw * 0.45).toFixed(1)} ${(ty - h * 0.03).toFixed(1)}`; }
  for (let i = tiers; i >= 1; i--) { const t = i / tiers, ty = y - h + h * 0.92 * t, tw = w * (0.25 + 0.75 * t); d += `L${(x - tw * 0.45).toFixed(1)} ${(ty - h * 0.03).toFixed(1)}L${(x - tw).toFixed(1)} ${ty.toFixed(1)}`; }
  return `<path d="${d}Z" fill="${col}"/><rect x="${x - h * 0.02}" y="${y - h * 0.1}" width="${h * 0.04}" height="${h * 0.12}" fill="${col}"/>`;
}
// a hill-town house: plastered walls, a tin roof pitched over, small windows (lit after dusk)
function house(R, x, y, w, h, wall, roof, lit) {
  const rh = w * 0.28; let s = `<rect x="${x}" y="${y - h}" width="${w}" height="${h}" fill="${wall}"/><path d="M${x - 4} ${y - h}L${x + w / 2} ${y - h - rh}L${x + w + 4} ${y - h}Z" fill="${roof}"/>`;
  const cols = Math.max(1, Math.floor(w / 18)), rows = Math.max(1, Math.floor(h / 22));
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const on = lit && R() < 0.55; s += `<rect x="${x + 5 + c * (w - 10) / cols}" y="${y - h + 6 + r * (h - 8) / rows}" width="${Math.max(3, (w - 10) / cols - 6)}" height="${Math.max(4, (h - 8) / rows - 9)}" fill="${on ? '#ffcf7a' : 'rgba(0,0,0,.35)'}"${on ? ' filter="url(#glow)"' : ''}/>`; }
  return s;
}
// prayer flags strung between two points, sagging
function flags(R, x0, y0, x1, y1, n = 18) {
  const C = ['#2f6fd6', '#f4f1ea', '#d93a2b', '#2f9a4a', '#f2c230']; let s = `<path d="M${x0} ${y0}Q${(x0 + x1) / 2} ${(y0 + y1) / 2 + 40} ${x1} ${y1}" stroke="rgba(30,25,20,.6)" stroke-width="1.5" fill="none"/>`;
  for (let i = 1; i < n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * ((y0 + y1) / 2 + 40) + t * t * y1; s += `<path d="M${x.toFixed(1)} ${y.toFixed(1)}l${(9 + R() * 3).toFixed(1)} ${(1 + R() * 3).toFixed(1)}l-1 ${(12 + R() * 3).toFixed(1)}l-${(8 + R() * 2).toFixed(1)} -2z" fill="${C[i % 5]}" opacity=".92"/>`; }
  return s;
}
const DEFS = `<defs><filter id="glow" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="soft"><feGaussianBlur stdDeviation="14"/></filter><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 .07 0"/></filter></defs>`;
function sky(id, stops) { return `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`; }
// ridges from far (pale, hazy) to near (dark), with optional snow on the furthest
function range(R, n, top, bottom, far, near, haze, snow) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const t = i / Math.max(1, n - 1), y = top + (bottom - top) * Math.pow(t, 1.15), amp = (i === 0 && snow ? 170 : 110 - 60 * t);
    const pts = ridge(R, y + (R() - 0.5) * 80, y + (R() - 0.5) * 80, amp, 0.52, i === 0 && snow ? 5 : 1);
    const col = mix(mix(far, near, t), haze, (1 - t) * 0.35);
    s += `<path d="${path(pts)}" fill="${col}"/>`;
    if (i === 0 && snow) s += `<path d="${path(pts)}" fill="url(#snow)" opacity=".95"/>`;
    if (i < n - 1) s += `<rect x="0" y="${y - 40}" width="${W}" height="140" fill="${haze}" opacity=".18" filter="url(#soft)"/>`;
  }
  return s;
}
const svg = body => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">${DEFS}${body}<rect width="${W}" height="${H}" filter="url(#grain)"/></svg>`;

export const SCENES = [
  { title: place('Naini Lake'), sub: place('Nainital') + ', 1,938 m · dusk', make: () => {
    const R = rng(11);
    let s = `<defs>${sky('s', [[0, '#2a2f5a'], [0.45, '#c8687a'], [0.7, '#f3a25e'], [1, '#f7c98a']])}${sky('snow', [[0, '#fff3ea'], [0.25, '#f3c6c0'], [0.4, 'rgba(0,0,0,0)']])}</defs>`;
    s += `<rect width="${W}" height="${H}" fill="url(#s)"/><circle cx="1130" cy="455" r="46" fill="#ffe0a8" opacity=".95" filter="url(#glow)"/>`;
    s += range(R, 3, 360, 470, '#8a6f8f', '#3c3550', '#f2a070', true);
    // the town climbing the far shore, its lights coming on
    const shore = ridge(R, 520, 540, 60, 0.5);
    s += `<path d="${path(shore)}" fill="#2a2a3a"/>`;
    for (let k = 0; k < 120; k++) { const x = R() * W, y = yAt(shore, x) + 8 + R() * 50; s += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(1.2 + R() * 1.6).toFixed(1)}" fill="#ffd38a" filter="url(#glow)"/>`; }
    // the lake: the sky again, darker, broken by ripples, with the lights drawn down into it
    s += `<rect x="0" y="600" width="${W}" height="300" fill="#3b3352"/><rect x="0" y="600" width="${W}" height="300" fill="url(#s)" opacity=".35" transform="scale(1,-1) translate(0,-1500)"/>`;
    for (let k = 0; k < 90; k++) { const x = R() * W, y = 610 + R() * 280; s += `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${(30 + R() * 140).toFixed(0)}" height="1.6" fill="#ffd9a8" opacity="${(0.08 + R() * 0.25).toFixed(2)}"/>`; }
    for (let k = 0; k < 5; k++) { const x = 200 + R() * 1200, y = 700 + R() * 140; s += `<path d="M${x} ${y}l70 0l-12 12l-46 0z" fill="#1d1a28"/><path d="M${x + 30} ${y}l0 -34l22 30z" fill="#e8e0d0" opacity=".85"/>`; }
    s += `<path d="M0 900L0 760Q200 740 330 790T620 900Z" fill="#141620"/>` + deodar(90, 800, 300, '#141620') + deodar(210, 830, 220, '#141620');
    return svg(s);
  } },
  { title: place('Kedarkantha'), sub: 'the summit trail, 3,800 m · first light', make: () => {
    const R = rng(23);
    let s = `<defs>${sky('s', [[0, '#7fa6d8'], [0.5, '#e8c2cf'], [0.85, '#ffe2c4']])}${sky('snow', [[0, '#ffffff'], [0.3, '#ffe8e8'], [0.55, 'rgba(0,0,0,0)']])}</defs>`;
    s += `<rect width="${W}" height="${H}" fill="url(#s)"/>`;
    s += range(R, 4, 330, 640, '#b7b4cf', '#2f3b3c', '#f5d6cf', true);
    // the snowfield and the trail across it
    s += `<path d="M0 900L0 700Q400 640 800 690T1600 660L1600 900Z" fill="#eef1f6"/><path d="M0 900L0 760Q500 700 900 760T1600 740L1600 900Z" fill="#dfe6ef"/>`;
    s += `<path d="M560 900Q700 800 820 760T1040 690" stroke="#b9c2cf" stroke-width="10" fill="none" stroke-linecap="round" stroke-dasharray="2 18"/>`;
    for (let k = 0; k < 4; k++) { const x = 860 + k * 46, y = 745 - k * 15; s += `<circle cx="${x}" cy="${y - 22}" r="5" fill="#2a2a30"/><rect x="${x - 5}" y="${y - 17}" width="10" height="18" rx="3" fill="${['#c0392b', '#2e6da4', '#e1a43a', '#3c7d4c'][k]}"/>`; }
    for (let k = 0; k < 7; k++) s += deodar(1250 + k * 55 + R() * 30, 730 + R() * 40, 120 + R() * 90, '#1f2d27');
    s += flags(R, 300, 650, 560, 600);
    return svg(s);
  } },
  { title: named('The {Sankri} road'), sub: 'the lower valley, 1,920 m · afternoon', make: () => {
    const R = rng(37);
    let s = `<defs>${sky('s', [[0, '#5f95cf'], [0.6, '#b7d3e8'], [1, '#e6eef0']])}${sky('snow', [[0, '#ffffff'], [0.3, '#eef2f8'], [0.5, 'rgba(0,0,0,0)']])}</defs>`;
    s += `<rect width="${W}" height="${H}" fill="url(#s)"/>`;
    for (let k = 0; k < 6; k++) { const x = R() * W, y = 80 + R() * 150; s += `<ellipse cx="${x}" cy="${y}" rx="${120 + R() * 160}" ry="${18 + R() * 20}" fill="#fff" opacity=".55" filter="url(#soft)"/>`; }
    s += range(R, 3, 300, 470, '#9db0c6', '#4d6448', '#cfdde6', true);
    // terraced fields stepping down the slope
    const slope = ridge(R, 520, 600, 40, 0.45);
    s += `<path d="${path(slope)}" fill="#6f8a3e"/>`;
    for (let k = 0; k < 14; k++) { const y = 560 + k * 24; s += `<path d="M0 ${y + (R() - 0.5) * 10}Q${400 + R() * 300} ${y - 18} ${W} ${y + (R() - 0.5) * 20}" stroke="${k % 2 ? '#8aa34c' : '#5d7632'}" stroke-width="10" fill="none" opacity=".75"/>`; }
    // the road switching back across the hill, with a jeep on it
    s += `<path d="M-20 820L700 760Q820 750 760 715L420 660Q360 650 420 630L1000 590Q1120 575 1060 548L760 515" stroke="#7b7770" stroke-width="22" fill="none" stroke-linejoin="round"/>`;
    s += `<path d="M-20 820L700 760Q820 750 760 715L420 660Q360 650 420 630L1000 590Q1120 575 1060 548L760 515" stroke="#efe9d8" stroke-width="1.4" fill="none" stroke-dasharray="12 14"/>`;
    s += `<g transform="translate(560 653)"><rect x="-26" y="-20" width="52" height="16" rx="3" fill="#e9e4d2"/><rect x="-14" y="-32" width="30" height="13" rx="2" fill="#d8d2bd"/><circle cx="-16" cy="-3" r="6" fill="#222"/><circle cx="17" cy="-3" r="6" fill="#222"/></g>`;
    for (let k = 0; k < 6; k++) s += house(R, 1180 + k * 62, 640 - k * 6, 46 + R() * 14, 34 + R() * 20, ['#e8dcc4', '#c9d8e0', '#f0e2b6', '#d9b9a4'][k % 4], ['#7a2e24', '#3d5c7a', '#6b6b6b'][k % 3], false);
    for (let k = 0; k < 5; k++) s += deodar(40 + k * 70 + R() * 20, 900, 260 + R() * 120, '#22301f');
    return svg(s);
  } },
  { title: 'Valley of Flowers', sub: 'the high meadows, 3,600 m · after the rain', make: () => {
    const R = rng(51);
    let s = `<defs>${sky('s', [[0, '#8fa9b8'], [0.55, '#d5dfdc'], [1, '#eef0e6']])}${sky('snow', [[0, '#ffffff'], [0.35, '#f1f4f4'], [0.55, 'rgba(0,0,0,0)']])}</defs>`;
    s += `<rect width="${W}" height="${H}" fill="url(#s)"/>`;
    s += range(R, 4, 250, 560, '#a9b8bc', '#3f6340', '#dfe6e2', true);
    for (let k = 0; k < 4; k++) s += `<rect x="0" y="${380 + k * 60}" width="${W}" height="80" fill="#fff" opacity=".22" filter="url(#soft)"/>`;
    s += `<path d="M0 900L0 650Q500 600 900 640T1600 620L1600 900Z" fill="#5c8a3a"/><path d="M0 900L0 720Q600 680 1000 720T1600 700L1600 900Z" fill="#4c7a30"/>`;
    // the river, braided over stones
    s += `<path d="M1600 640Q1200 690 980 700T560 780T0 860" stroke="#cfe3ea" stroke-width="14" fill="none" opacity=".9"/>`;
    const C = ['#e85d9a', '#f4f0f6', '#f7c948', '#8f6ad8', '#e9483b', '#ffffff', '#5b8ee6'];
    for (let k = 0; k < 900; k++) { const x = R() * W, y = 660 + Math.pow(R(), 0.8) * 240, r = 1 + (y - 640) / 260 * 3.6 * R(); s += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(1)}" fill="${C[k % C.length]}" opacity=".9"/>`; }
    return svg(s);
  } },
  { title: place('The Mall'), sub: place('Nainital') + ' · lamps lit', make: () => {
    const R = rng(67);
    let s = `<defs>${sky('s', [[0, '#131a33'], [0.55, '#3a3c66'], [1, '#7b5d78']])}${sky('snow', [[0, '#cfd6ee'], [0.3, '#8f97b8'], [0.5, 'rgba(0,0,0,0)']])}</defs>`;
    s += `<rect width="${W}" height="${H}" fill="url(#s)"/>`;
    for (let k = 0; k < 140; k++) s += `<circle cx="${(R() * W).toFixed(0)}" cy="${(R() * 330).toFixed(0)}" r="${(R() * 1.3).toFixed(1)}" fill="#fff" opacity="${(0.3 + R() * 0.6).toFixed(2)}"/>`;
    s += `<circle cx="1320" cy="140" r="34" fill="#f3efe2" filter="url(#glow)"/>`;
    s += range(R, 2, 330, 420, '#3d4466', '#1f2238', '#5a5a80', true);
    // hill houses stacked up the slope behind the promenade, windows lit
    for (let row = 0; row < 4; row++) for (let k = 0; k < 14; k++) { const w = 50 + R() * 40; s += house(R, k * 120 + R() * 40 - 40 + row * 30, 520 + row * 55, w, 34 + R() * 26, mix('#55506a', '#8a7f8c', R()), ['#5a2a26', '#2c3d52', '#4a4a4a'][k % 3], true); }
    // the promenade: a railing, lamp posts and their pools of light
    s += `<rect x="0" y="720" width="${W}" height="180" fill="#2a2730"/><rect x="0" y="716" width="${W}" height="6" fill="#4a5a44"/>`;
    for (let x = 0; x < W; x += 26) s += `<rect x="${x}" y="690" width="3" height="28" fill="#3a4a38"/>`;
    s += `<rect x="0" y="688" width="${W}" height="4" fill="#3a4a38"/>`;
    for (let k = 0; k < 6; k++) { const x = 120 + k * 280; s += `<ellipse cx="${x}" cy="790" rx="130" ry="34" fill="#ffcf7a" opacity=".18" filter="url(#soft)"/><rect x="${x - 3}" y="600" width="6" height="140" fill="#1b1b20"/><circle cx="${x}" cy="598" r="11" fill="#ffe2a0" filter="url(#glow)"/>`; }
    for (let k = 0; k < 14; k++) { const x = R() * W, y = 770 + R() * 90, h = 46 + (y - 760) * 0.4; s += `<rect x="${x}" y="${y - h}" width="${h * 0.26}" height="${h}" rx="${h * 0.12}" fill="#121218"/><circle cx="${x + h * 0.13}" cy="${y - h - h * 0.1}" r="${h * 0.12}" fill="#121218"/>`; }
    s += flags(R, 0, 620, 520, 650, 22);
    return svg(s);
  } },
  { title: 'Rain on the ridge', sub: 'the hill road to ' + place('Sankri') + ' · rain coming in', make: () => {
    const R = rng(79);
    let s = `<defs>${sky('s', [[0, '#4d5660'], [0.6, '#8a949a'], [1, '#b7bdbd']])}${sky('snow', [[0, '#d9dee2'], [0.3, '#aeb6bc'], [0.5, 'rgba(0,0,0,0)']])}</defs>`;
    s += `<rect width="${W}" height="${H}" fill="url(#s)"/>`;
    for (let k = 0; k < 10; k++) s += `<ellipse cx="${R() * W}" cy="${100 + R() * 260}" rx="${200 + R() * 260}" ry="${40 + R() * 50}" fill="${mix('#3c444c', '#9aa2a8', R())}" opacity=".7" filter="url(#soft)"/>`;
    s += range(R, 4, 330, 640, '#8c969b', '#26362c', '#a9b1b4', false);
    for (let k = 0; k < 12; k++) s += deodar(R() * W, 700 + R() * 80, 140 + R() * 120, '#1d2a22');
    // the crash barrier and parapet along the road's edge
    s += `<path d="M0 860L1600 800L1600 900L0 900Z" fill="#3a3c3e"/><path d="M0 846L1600 788" stroke="#c9c6bd" stroke-width="8"/><path d="M0 838L1600 781" stroke="#e0b52a" stroke-width="3" stroke-dasharray="26 26"/>`;
    for (let x = 30; x < W; x += 90) s += `<rect x="${x}" y="${840 - x * 0.036}" width="8" height="34" fill="#9a9890"/>`;
    for (let k = 0; k < 520; k++) { const x = R() * (W + 200), y = R() * H; s += `<path d="M${x.toFixed(0)} ${y.toFixed(0)}l-9 ${(24 + R() * 20).toFixed(0)}" stroke="#e8eef2" stroke-width="1" opacity="${(0.15 + R() * 0.3).toFixed(2)}"/>`; }
    return svg(s);
  } },
];
export const TIPS = [
  'Sit on a bench (E) and the game draws the view at its best. V switches between first and third person.',
  'A friend can sit on the other half of a bench, ride behind you on a horse, or climb into your jeep: up to four in one.',
  'Running uses energy (the yellow bar). Stop for a moment to get your breath back.',
  'M opens the map. Click to set a marker and follow the purple route; J takes you straight there.',
  'Calm a wild horse by standing still beside it and pressing E. C whistles your horse back.',
  'Hot laptop? Settings, Your computer: put Chrome on the graphics card, and limit the frame rate.',
  'At a tea stall, the old man brews it strong. Ask him with E.',
  'Time flows: a whole day in one real hour. T jumps an hour ahead.',
  'X opens emotes: wave, bow, dance. Next to a friend, hold hands and walk together.',
  'The weather changes by itself, and the heights see more rain and snow than the valley.',
];
