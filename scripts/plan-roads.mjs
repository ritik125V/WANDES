// The roads of the country beyond the old map: from the ends of the old map's own roads, through its rim, down into Long Vale, round the lake and up to
// every village. Worked out as a road builder would: the cheapest way over the ground that never climbs more than one in eight, round a hill or back and
// forth up it in hairpins where it must, over the river as seldom as may be, along a road already there wherever one goes that way.
//   node scripts/plan-roads.mjs      (after bake-outer.mjs; writes src/world/outerRoads.js)
import { readFileSync, writeFileSync } from 'node:fs';
import { HALF, N, H_OFF, H_SCALE } from '../src/world/layout.js';
import { layOuter, outerH, slopeAt, inOld } from '../src/world/outer.js';
import { FAR_VILLAGES, FAR_STRIPS, OHALF, EDGE, MERE, mereD, lorneAt, LORNE, offStrip, TOP_R } from '../src/world/outerLand.js';
import { levelStrips, STRIPS, onStrip } from '../src/world/strips.js';
import { offFort, GATE_AT, BASE } from '../src/world/baseSite.js';
const DIR = new URL('../public/assets/world/', import.meta.url).pathname, t0 = Date.now(), log = (...m) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', ...m);
const file = f => { const b = readFileSync(DIR + f); return new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }, H0 = Float32Array.from(file('height.bin'), v => v / H_SCALE - H_OFF), meta = JSON.parse(readFileSync(DIR + 'meta.json')), hills = meta.hills;
levelStrips(H0, N, HALF); layOuter(file('outer.bin'), H0, false);
const hOld = (x, z) => H0[Math.round(z + HALF) * N + Math.round(x + HALF)], h = (x, z) => inOld(x, z) ? hOld(x, z) : outerH(x, z);
const wat = file('water.bin'), WM = Math.round(Math.sqrt(wat.length)), wet = (x, z) => { const c = 2 * HALF / (WM - 1), i = Math.round((x + HALF) / c), j = Math.round((z + HALF) / c); return wat[j * WM + i] / H_SCALE - H_OFF > hOld(x, z) + 0.05; };
/* ---- the ground on a grid of 16 m; where no road may go */
const G = 16, R = 3376, n = 2 * R / G + 1, K = n * n, H = new Float32Array(K), bad = new Float32Array(K), X = i => -R + i * G;
for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
  const x = X(i), z = X(j), k = j * n + i; H[k] = h(x, z);
  if (inOld(x, z)) { const r = Math.hypot(x, z); if (r < 400 || wet(x, z) || STRIPS.some(S => !S.far && onStrip(S, x, z, 25)) || [...hills.plots, ...hills.pads].some(p => Math.hypot(p.x - x, p.z - z) < 26) || (hills.fields || []).some(f => Math.hypot(x - f.x, z - f.z) < f.r1 * 0.8)) bad[k] = 1e9; else bad[k] = hills.treks.some(t => t.pts.some(p => Math.hypot(p[0] - x, p[1] - z) < 14)) ? 1.5 : 0; continue; }
  if (mereD(x, z) < 1.05 || offFort(x, z) < 12) bad[k] = 1e9; const q = lorneAt(x, z); if (q && q.d < LORNE.w + 16) bad[k] = 9; if (FAR_STRIPS.some(S => offStrip(S, x, z) < 14)) bad[k] = 1e9;
  for (const V of FAR_VILLAGES) { const dx = x - V.x, dz = z - V.z, d = Math.hypot(dx, dz); if (d < TOP_R + 4) bad[k] = 1e9; }   // (its street is a road already: the others end at it)
}
/* ---- the ways one may go on from a place: 32 of them, 16 to 70 m long; which way one is going counts (a bend costs) */
const D = []; for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) { const g = (p, q) => q ? g(q, p % q) : Math.abs(p); if ((a || b) && g(a, b) === 1 && Math.hypot(a, b) < 4.3) D.push([a, b, Math.hypot(a, b) * G, Math.atan2(a, b)]); }
D.sort((p, q) => p[3] - q[3]); const ND = D.length; let STEEP = 0.118; log('ways', ND, 'cells', K);
const turn = Array.from({ length: ND * ND }, (_, q) => { const a = D[q / ND | 0], b = D[q % ND]; let t = Math.abs(a[3] - b[3]); if (t > Math.PI) t = 2 * Math.PI - t; return t > (Math.min(a[2], b[2]) < 30 ? 1.2 : 1.9) ? 1e9 : 46 * t * t / Math.min(a[2], b[2]) * 12 ** (t > 1.1 ? 0.6 : 0.3) * 0.55; });
const onNet = new Uint8Array(K);
function way(from, goal, seedDirs) {   // from: [[k, extra]]; goal: Set or a cell
  const S = K * ND, cost = new Float32Array(S).fill(Infinity), prev = new Int32Array(S).fill(-1), done = new Uint8Array(S); let cap = 1 << 20, hp = new Int32Array(cap), hf = new Float32Array(cap), hn = 0;
  const gi = goal % n, gj = (goal / n) | 0, est = k => { const dx = k % n - gi, dz = ((k / n) | 0) - gj; return Math.max(Math.hypot(dx, dz) * G, Math.abs(H[k] - H[goal]) / 0.15) * 0.98; };
  const push = (s, f) => { if (hn + 2 >= cap) { cap *= 2; const a = new Int32Array(cap), b = new Float32Array(cap); a.set(hp); b.set(hf); hp = a; hf = b; } let i = ++hn; while (i > 1) { const p = i >> 1; if (hf[p] <= f) break; hp[i] = hp[p]; hf[i] = hf[p]; i = p; } hp[i] = s; hf[i] = f; };
  const pop = () => { const t = hp[1], l = hp[hn], f = hf[hn--]; let i = 1; for (;;) { let c = i * 2; if (c > hn) break; if (c < hn && hf[c + 1] < hf[c]) c++; if (hf[c] >= f) break; hp[i] = hp[c]; hf[i] = hf[c]; i = c; } hp[i] = l; hf[i] = f; return t; };
  for (const [k, e, dir] of from) for (let d = 0; d < ND; d++) { let t = dir === undefined ? 0 : Math.abs(Math.atan2(Math.sin(D[d][3] - dir), Math.cos(D[d][3] - dir))); if (t > 2.2) continue; const s = k * ND + d; cost[s] = e + t * 20; push(s, cost[s] + est(k)); }
  while (hn > 0) { const s = pop(); if (done[s]) continue; done[s] = 1; const k = (s / ND) | 0, d0 = s % ND, i = k % n, j = (k / n) | 0; if (k === goal) { const L = []; for (let q = s; q >= 0; q = prev[q]) L.push((q / ND) | 0); return { L: L.reverse(), cost: cost[s] }; }
    for (let d = 0; d < ND; d++) { const T = turn[d0 * ND + d]; if (T > 1e8) continue; const [a, b, l] = D[d], i1 = i + a, j1 = j + b; if (i1 < 0 || j1 < 0 || i1 >= n || j1 >= n) continue; const k1 = j1 * n + i1, s1 = k1 * ND + d; if (done[s1] || bad[k1] > 1e8) continue;
      const g = Math.abs(H[k1] - H[k]) / l; const inside = Math.abs(X(i)) < 1040 && Math.abs(X(j)) < 1040; if (g > (inside ? 0.15 : STEEP)) continue; let cut = 0, w = 0, m = Math.max(1, Math.round(l / (inside ? 8 : 12))); let no = false; for (let q = 1; q < m; q++) { const t = q / m, x = i + a * t, z = j + b * t, kk = Math.round(z) * n + Math.round(x), y = inside ? hOld(Math.max(-HALF, Math.min(HALF, X(x))), Math.max(-HALF, Math.min(HALF, X(z)))) : outerH(X(x), X(z)); const dy = Math.abs(y - H[k] - (H[k1] - H[k]) * t); cut += dy; if (dy > 22) { no = true; break; } w = Math.max(w, bad[kk]); if (bad[kk] > 1e8) no = true; } if (no) continue;
      // (cuttings and banks are dear, so is ground that falls away across the road)
      const gx = (H[k1 + 1] - H[k1 - 1]) / 32, gz = (H[k1 + n] - H[k1 - n]) / 32, cross = Math.abs(gx * b - gz * a) * G / l, c = cost[s] + l * (onNet[k] && onNet[k1] ? 0.3 : 1 + (g / 0.075) ** 2 * 0.5 + cross * cross * 3.5 + Math.max(w, bad[k1])) + cut * (inside ? 2 : 4) + T; if (c < cost[s1]) { cost[s1] = c; prev[s1] = s; push(s1, c + est(k1) * 0.3 ** 0); } }
  } return null;
}
const cell = (x, z) => Math.round((z + R) / G) * n + Math.round((x + R) / G), pos = k => [X(k % n), X((k / n) | 0)];
/* ---- from the row of cells to a road: a smooth line every 4 m, with an even climb */
function lay(P, ends) {
  let L = P.map(p => [...p]); const fine = (L, st) => { const o = [L[0]]; let c = 0; for (let i = 1; i < L.length; i++) { let a = L[i - 1], b = L[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), q = st - c; while (q <= l) { o.push([a[0] + (b[0] - a[0]) * q / l, a[1] + (b[1] - a[1]) * q / l]); q += st; } c = l - (q - st); } const e = L[L.length - 1], f = o[o.length - 1]; if (Math.hypot(e[0] - f[0], e[1] - f[1]) > st * 0.5) o.push([...e]); else o[o.length - 1] = [...e]; return o; };
  L = fine(L, 4); for (let r = 0; r < 11; r++) { const q = L.map(p => [...p]); for (let i = 1; i < L.length - 1; i++) for (const c of [0, 1]) L[i][c] = (q[i - 1][c] + q[i][c] * 2 + q[i + 1][c]) / 4; } L = fine(L, 4);
  // (over the river on the straight, and level)
  const lq = p => { const q = inOld(...p) ? null : lorneAt(...p); return q ? q.d : 1e9; }, over = new Map(); for (let c = 6; c < L.length - 6; c++) { const d = lq(L[c]); if (d > 6 || d > lq(L[c - 1]) || d >= lq(L[c + 1])) continue; const lv = lorneAt(...L[c]).lv + 2.7, p = L[c - 5], q = L[c + 5]; for (let i = -5; i <= 5; i++) { const t = (i + 5) / 10; L[c + i] = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; over.set(c + i, lv); } c += 6; }
  const y = L.map(([x, z]) => { const q = inOld(x, z) ? null : lorneAt(x, z), g = h(x, z); return q && q.d < LORNE.w + 14 ? Math.max(g, q.lv + 2.6) : g; }); if (ends[0] != null) y[0] = ends[0]; if (ends[1] != null) y[y.length - 1] = ends[1]; const fix = y.map((_, i) => over.has(i) || (i === 0 && ends[0] != null) || (i === y.length - 1 && ends[1] != null)), g0 = (over.forEach((v, i) => { y[i] = v; }), [...y]), most = q => (inOld(q[0], q[1]) ? 0.155 : 0.125) * 4;
  for (let r = 0; r < 60; r++) { const q = [...y]; for (let i = 1; i < y.length - 1; i++) if (!fix[i]) y[i] = (q[i - 1] + q[i] * 2 + q[i + 1]) / 4 * 0.97 + g0[i] * 0.03; }
  for (let r = 0; r < 4000; r++) { let c = 0; for (let i = 1; i < y.length; i++) { const d = y[i] - y[i - 1], e = Math.abs(d) - most(L[i]) * Math.min(1, Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]) / 4); if (e > 1e-3) { c++; const m = Math.sign(d) * e / 2 * (fix[i] || fix[i - 1] ? 2 : 1); if (!fix[i]) y[i] -= m; if (!fix[i - 1]) y[i - 1] += m; } } if (!c) break; }
  for (let r = 0; r < 3; r++) { const q = [...y]; for (let i = 1; i < y.length - 1; i++) if (!fix[i]) y[i] = (q[i - 1] + q[i] * 2 + q[i + 1]) / 4; }
  return L.map((p, i) => [p[0], p[1], y[i]]);
}
const roads = [], net = [];   // net: [cell, x, z, y]
const add = (name, w, L) => { roads.push({ name, w, pts: L }); for (const p of L) { const k = cell(p[0], p[1]); net.push([k, ...p]); for (const a of [0, 1, -1]) for (const b of [0, n, -n]) { const q = k + a + b, [x, z] = pos(q), d = Math.hypot(x - p[0], z - p[1]); if (d < 11) { onNet[q] = 1; H[q] = p[2]; bad[q] = 0; } } }
  for (const p of L) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const q = cell(p[0], p[1]) + a + b * n; if (!onNet[q] && bad[q] < 1) bad[q] = 1.6;   /* (not close beside one that is there) */ } let len = 0, up = 0, cut = 0, at = 0; for (let i = 1; i < L.length; i++) { const l = Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); len += l; up = Math.max(up, Math.abs(L[i][2] - L[i - 1][2]) / l); const q = Math.abs(L[i][2] - h(L[i][0], L[i][1])); if (q > cut) { cut = q; at = L[i].map(Math.round); } } log(name, (len / 1000).toFixed(2) + ' km', 'steepest', up.toFixed(3), 'deepest cutting or bank', cut.toFixed(1), 'at', String(at)); };
const near = k => { let b = null, d = 1e9; const [x, z] = pos(k); for (const q of net) { const e = Math.hypot(q[1] - x, q[2] - z); if (e < d) { d = e; b = q; } } return b; };
const gate = (V, e) => [V.x + Math.sin(V.yaw) * e * (TOP_R + 6), V.z + Math.cos(V.yaw) * e * (TOP_R + 6)], street = V => [1, -1].map(e => ({ V, e, p: gate(V, e) })), byId = id => FAR_VILLAGES.find(V => V.id === id);
const head = (r, end) => { const P = r.pts, i = end ? P.length - 1 : 0, q = end ? i - 6 : 6; return { x: P[i][0], z: P[i][1], y: P[i][2], dir: Math.atan2(P[i][0] - P[q][0], P[i][1] - P[q][1]) }; };
// (a village's street belongs to the net: one may go through it)
function village(V) { const s = Math.sin(V.yaw), c = Math.cos(V.yaw); for (let v = -TOP_R - 4; v <= TOP_R + 4; v += 4) { const x = V.x + s * v, z = V.z + c * v, k = cell(x, z); net.push([k, x, z, V.y, V, v]); } }
/** a road from anywhere on the net (or from the end of an old road) to the nearer end of a village's street, or to a place */
function road(name, w, from, to, only) {
  const goals = to.id ? street(to).filter(g => !only || g.e === only) : [{ p: to.p }]; let best = null;
  for (const g of goals) { const k = cell(...g.p); bad[k] = 0; let src; if (from.old) { src = []; for (const o of from.old) for (let i = 4; i < o.pts.length - 4; i += 3) { const q = o.pts[i]; if (Math.hypot(q[0], q[1]) < 380 || [...hills.plots, ...hills.pads].some(p => Math.hypot(p.x - q[0], p.z - q[1]) < 34)) continue; const kk = cell(q[0], q[1]); bad[kk] = 0; H[kk] = q[2]; src.push([kk, 0]); } for (const q of net) if (!q[4]) { if (bad[q[0]] > 1e8) bad[q[0]] = 0; src.push([q[0], 0]); } } else if (from.x !== undefined && !from.id) { const q = [from.x + Math.sin(from.dir) * 24, from.z + Math.cos(from.dir) * 24], kk = cell(...q); bad[kk] = 0; H[kk] = from.y; src = [[kk, 0, from.dir]]; } else if (from.id) { src = street(from).map(g => { const c = cell(...g.p); bad[c] = 0; return [c, 0, from.yaw + (g.e < 0 ? Math.PI : 0)]; }); } else { const u = new Map(); for (const q of from.id ? net.filter(q => q[4] && q[4].id === from.id && Math.abs(q[5]) > TOP_R) : net) if (!(q[4] && Math.abs(q[5]) < TOP_R)) { if (bad[q[0]] > 1e8) bad[q[0]] = 0; u.set(q[0], [q[0], 0, q[4] ? q[4].yaw + (q[5] < 0 ? Math.PI : 0) : undefined]); } src = [...u.values()]; }
    const W = way(src, k); if (W && (!best || W.cost < best.W.cost)) best = { W, g, k }; }
  if (!best) { if (STEEP < 0.15) { STEEP += 0.016; const r = road(name, w, from, to, only); STEEP -= 0.016; return r; } log('NO WAY for', name); return false; } let P = best.W.L.map(pos), y0; const [sx, sz] = P[0], nq = net.length ? near(best.W.L[0]) : null; if (from.old && !(nq && Math.hypot(nq[1] - sx, nq[2] - sz) < 13)) { let d = 1e9; for (const o of from.old) for (const q of o.pts) { const e = Math.hypot(q[0] - P[0][0], q[1] - P[0][1]); if (e < d && Math.hypot(q[0], q[1]) > 380) { d = e; y0 = q[2]; best.q = q; } } P[0] = [best.q[0], best.q[1]]; } else if (from.x !== undefined && !from.id) { P.unshift([from.x, from.z]); y0 = from.y; } else { const q = near(best.W.L[0]); P[0] = [q[1], q[2]]; y0 = q[3];   // (while it goes along a road that is there, it is that road)
    let i = 0; while (i + 1 < best.W.L.length - 1 && onNet[best.W.L[i + 1]] && Math.hypot(...[0, 1].map(c => near(best.W.L[i + 1])[c + 1] - pos(best.W.L[i + 1])[c])) < 13) i++; if (i) { const q = near(best.W.L[i]); P = P.slice(i); P[0] = [q[1], q[2]]; y0 = q[3]; } }
  P[P.length - 1] = best.g.p; let y1 = null; if (to.id) { P.push([to.x + (best.g.p[0] - to.x) * 0.87, to.z + (best.g.p[1] - to.z) * 0.87]); y1 = to.y; } add(name, w, lay(P, [y0, y1])); if (to.y && !to.id) { const r = roads.at(-1).pts; r.at(-1)[2] = to.y; } if (to.id && !net.some(q => q[4] === to)) village(to); return true;
}
const old = id => hills.roads.find(r => r.name === id);
for (const V of FAR_VILLAGES) { const k0 = gate(V, 1), k1 = gate(V, -1); for (const p of [k0, k1]) H[cell(...p)] = V.y; }
const S = JSON.parse(process.env.ONLY || 'null');
const plan = [
  ['Vale Road', 6.4, { old: [old('Nainital Road'), old('Sankri Road')] }, byId('Valeford')], ['Windhollow Road', 5.4, {}, byId('Windhollow')], ['Eaglesmoor Road', 5.4, {}, byId('Eaglesmoor')], ['Silvermere Road', 6.4, {}, { p: [1296, 650] }], ['Stonecrest Road', 5.4, {}, byId('Stonecrest')],
  ['Skyreach Road', 5.4, { old: [old('Meghtal Road'), old('Cedarfell Road')] }, byId('Skyreach')], ['Larkrise Road', 5.4, {}, byId('Larkrise')], ['Ravenshaw Road', 5.4, { old: [old('Blackthorn Road'), old('Sankri Road')] }, byId('Ravenshaw')], ['Frostwick Road', 5.4, {}, byId('Frostwick')], ['North Road', 5.4, byId('Frostwick'), byId('Skyreach')], ['Ironmoor Road', 6.4, {}, { p: GATE_AT, y: BASE.y }],
];
for (const q of plan) if (!S || S.includes(q[0])) road(...q);
// (a road that crosses itself or another at another height cannot be made)
{ const A = roads.flatMap((r, a) => r.pts.map((p, i) => [...p, a, i])), g = new Map(), q = (x, z) => Math.floor(x / 12) * 9973 + Math.floor(z / 12); for (const p of A) { const k = q(p[0], p[1]); if (!g.has(k)) g.set(k, []); g.get(k).push(p); } const seen = new Set();
  for (const p of A) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of g.get(q(p[0] + a * 12, p[1] + b * 12)) || []) if ((o[3] > p[3] || (o[3] === p[3] && o[4] > p[4] + 9)) && Math.hypot(o[0] - p[0], o[1] - p[1]) < 10 && Math.abs(o[2] - p[2]) > 2.2) { const t = roads[p[3]].name + ' / ' + roads[o[3]].name + ' ' + Math.round(p[0] / 80) + ',' + Math.round(p[1] / 80); if (!seen.has(t)) log('too near:', roads[p[3]].name, '/', roads[o[3]].name, 'at', p.slice(0, 2).map(Math.round).join(','), 'heights', p[2].toFixed(0), o[2].toFixed(0)); seen.add(t); } }
writeFileSync(process.env.OUT || new URL('../src/world/outerRoads.js', import.meta.url), `// Made by scripts/plan-roads.mjs: the roads beyond the old map. w: how wide; pts: every four metres or so, x, z and how high, one after another, in decimetres (each the step from the one before)
const R = [\n${roads.map(r => { let p = [0, 0, 0]; return `  { name: ${JSON.stringify(r.name)}, w: ${r.w}, d: ${JSON.stringify(r.pts.flatMap(q => { const a = q.map(v => Math.round(v * 10)), o = a.map((v, i) => v - p[i]); p = a; return o; }))} },`; }).join('\n')}\n];
/** [{ name, w, pts: [[x, z, y], ...] }] */
export const OUTER_ROADS = R.map(({ name, w, d }) => { const pts = [], p = [0, 0, 0]; for (let i = 0; i < d.length; i += 3) { for (let c = 0; c < 3; c++) p[c] += d[i + c]; pts.push(p.map(v => v / 10)); } return { name, w, pts, far: true }; });\n`); log('written');
