// Offline: the hill country laid into the baked ground, the way it is in the Kumaon hills.
//  - motor roads (narrow, one lane and a half) climbing at a steady grade, in hairpins where
//    the slope is steep, cut into the hillside and built out on the valley side
//  - Nainital, a small hill town along the road on the slope above the lake: its houses
//    stand on terraces cut beside the road, with a chowk (square) that looks out over the lake
//  - Sankri, the road-head village where the trek begins
//  - treks: footpaths up the mountains at a walkable grade, with a few stalls along the way
// Everything is carved into the 1 m height grid and returned as data for the game.
import { clamp, sm, lerp, rng } from '../src/core/math.js';
import { HALF, N, M, MCELL, LAKE, MASSIF, TOWN, TOWN_UP, VILLAGE, JUNCTION, HILL, SMALL, hillXZ, hillUV, hillLakeD } from '../src/world/layout.js';

export function buildHills(H, WL, RD, log) {
  const hAt = (x, z) => { const gx = clamp(x + HALF, 0, N - 1.001), gz = clamp(z + HALF, 0, N - 1.001), i = gx | 0, j = gz | 0, fx = gx - i, fz = gz - j, k = j * N + i; return (H[k] * (1 - fx) + H[k + 1] * fx) * (1 - fz) + (H[k + N] * (1 - fx) + H[k + N + 1] * fx) * fz; };
  const mk = (x, z) => clamp(Math.round((z + HALF) / MCELL), 0, M - 1) * M + clamp(Math.round((x + HALF) / MCELL), 0, M - 1);
  const wet = (x, z, gap) => WL[mk(x, z)] > -100 || RD[mk(x, z)] < gap || Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + gap;
  const LOCK = new Uint8Array(N * N);   // ground already shaped (a road bed, a terrace): later carving leaves it
  const R = rng(4242);

  /* ---- least-cost routes on a 4 m grid, 32 directions (so a path can hold a gentle grade
          across a steep slope) ---- */
  const G = 4, EXT = 1000, GN = EXT * 2 / G + 1;
  const GH = new Float32Array(GN * GN), GS = new Float32Array(GN * GN), BLK = new Uint8Array(GN * GN);
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
    const x = i * G - EXT, z = j * G - EXT, k = j * GN + i;
    GH[k] = hAt(x, z); GS[k] = Math.hypot(hAt(x + 3, z) - hAt(x - 3, z), hAt(x, z + 3) - hAt(x, z - 3)) / 6;
    BLK[k] = Math.hypot(x, z) > 870 ? 1 : wet(x, z, 9) ? 1 : 0;
  }
  const NB = [];
  for (const [a, b] of [[1, 0], [1, 1], [2, 1], [3, 1], [3, 2]]) for (const [p, q] of [[a, b], [b, a]]) for (const sx of [1, -1]) for (const sz of [1, -1]) {
    const k = `${p * sx},${q * sz}`; if (!NB.some(n => n.k === k)) NB.push({ k, dx: p * sx, dz: q * sz });
  }
  const cell = (x, z) => clamp(Math.round((z + EXT) / G), 0, GN - 1) * GN + clamp(Math.round((x + EXT) / G), 0, GN - 1);
  function route(ax, az, bx, bz, stepCost, used, turnK = 0, share = 0.6) {
    const start = cell(ax, az), goal = cell(bx, bz), gx = goal % GN, gz = Math.floor(goal / GN);
    const cost = new Float32Array(GN * GN).fill(Infinity), from = new Int32Array(GN * GN).fill(-1), done = new Uint8Array(GN * GN);
    const hp = [], push = (f, n) => { hp.push([f, n]); let i = hp.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (hp[p][0] <= hp[i][0]) break; [hp[p], hp[i]] = [hp[i], hp[p]]; i = p; } };
    const pop = () => { const t = hp[0], l = hp.pop(); if (hp.length) { hp[0] = l; let i = 0; for (;;) { const a = i * 2 + 1, b = a + 1; let m = i; if (a < hp.length && hp[a][0] < hp[m][0]) m = a; if (b < hp.length && hp[b][0] < hp[m][0]) m = b; if (m === i) break; [hp[m], hp[i]] = [hp[i], hp[m]]; i = m; } } return t; };
    const est = n => Math.hypot(n % GN - gx, Math.floor(n / GN) - gz) * G;
    cost[start] = 0; push(est(start), start);
    while (hp.length) {
      const [, n] = pop(); if (done[n]) continue; done[n] = 1; if (n === goal) break;
      const nx = n % GN, nz = Math.floor(n / GN), pn = from[n];
      // the way in: turning costs extra, so a road runs in long legs and turns in real hairpins
      let ix = 0, iz = 0; if (pn >= 0) { ix = nx - pn % GN; iz = nz - Math.floor(pn / GN); const l = Math.hypot(ix, iz); ix /= l; iz /= l; }
      for (const { dx, dz } of NB) {
        const mx = nx + dx, mz = nz + dz; if (mx < 0 || mz < 0 || mx >= GN || mz >= GN) continue;
        const m = mz * GN + mx; if (done[m] || (BLK[m] && m !== goal)) continue;
        // halfway too: a long step must not leap a stream
        const hx = nx + (dx >> 1), hz = nz + (dz >> 1); if (BLK[hz * GN + hx] && m !== goal) continue;
        const d = Math.hypot(dx, dz) * G, c = stepCost(d, Math.abs(GH[m] - GH[n]) / d, GS[m], m);
        if (c === Infinity) continue;
        const turn = pn >= 0 ? turnK * (1 - (ix * dx + iz * dz) / Math.hypot(dx, dz)) ** 2 : 0;
        const nc = cost[n] + c * (used && used[m] ? share : 1) + turn;
        if (nc < cost[m]) { cost[m] = nc; from[m] = n; push(nc + est(m), m); }
      }
    }
    if (from[goal] < 0) throw new Error(`no route from ${ax},${az} to ${bx},${bz}`);
    const pts = []; for (let n = goal; n >= 0; n = from[n]) { pts.push([n % GN * G - EXT, Math.floor(n / GN) * G - EXT]); if (used) used[n] = 1; if (n === start) break; }
    return pts.reverse();
  }
  // a motor road: no steeper than 1 in 8, and dearer the steeper; cutting across a steep slope costs too
  const roadCost = (d, g, s) => g > 0.125 ? Infinity : d * (1 + 5 * g + 60 * Math.max(0, g - 0.075) + 0.8 * Math.max(0, s - 0.45));
  // a footpath: up to about 1 in 2.5 where it must
  // (steeper still only as a scramble near a summit: dear, but not impossible)
  const trekCost = (d, g, s) => g > 1.0 ? Infinity : d * (1 + 2.5 * g + 25 * Math.max(0, g - 0.26) + 250 * Math.max(0, g - 0.42) + 0.3 * Math.max(0, s - 0.9));

  // round the corners off, then resample evenly every `step` metres
  function shape(pts, step, iters = 3) {
    for (let k = 0; k < iters; k++) {
      const o = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1]; o.push([ax * 0.75 + bx * 0.25, az * 0.75 + bz * 0.25], [ax * 0.25 + bx * 0.75, az * 0.25 + bz * 0.75]); }
      o.push(pts[pts.length - 1]); pts = o;
    }
    const out = [pts[0]]; let acc = 0;
    for (let i = 1; i < pts.length; i++) {
      let [ax, az] = pts[i - 1]; const [bx, bz] = pts[i]; let seg = Math.hypot(bx - ax, bz - az);
      while (acc + seg >= step) { const t = (step - acc) / seg; ax += (bx - ax) * t; az += (bz - az) * t; out.push([ax, az]); seg = Math.hypot(bx - ax, bz - az); acc = 0; }
      acc += seg;
    }
    out.push(pts[pts.length - 1]);
    return out;
  }
  // heights along a line: the ground, smoothed; for a road, held to a steady grade
  function profile(pts, win, maxG, step, y0 = null, pin = null) {
    const raw = pts.map(([x, z]) => hAt(x, z)), n = raw.length, y = new Array(n);
    for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let k = -win; k <= win; k++) { const j = clamp(i + k, 0, n - 1); s += raw[j]; c++; } y[i] = s / c; }
    // (a branch: it leaves the other road at that road's height, easing to its own line over ~30 m)
    // (level with it until clear of its asphalt, ~12 m, as a real fork is; then easing to its own line)
    if (y0 !== null) for (let i = 0; i < Math.min(n, 22); i++) y[i] = lerp(y0, y[i], clamp((i - 6) / 15, 0, 1));
    // a hairpin is built nearly level (as real ones are): climbing at full grade round a tight turn tilts the
    // inside of the bend, the two sides of the road being metres apart along the line
    const turn = i => { if (i < 3 || i > n - 4) return 0; const a = pts[i - 3], b = pts[i], c = pts[i + 3]; let t = Math.atan2(c[0] - b[0], c[1] - b[1]) - Math.atan2(b[0] - a[0], b[1] - a[1]); return Math.abs(Math.atan2(Math.sin(t), Math.cos(t))); };
    const gAt = new Array(n).fill(maxG); if (maxG) for (let i = 0; i < n; i++) { const t = Math.max(turn(i - 2), turn(i), turn(i + 2)); gAt[i] = maxG * (t > 0.9 ? 0.3 : t > 0.5 ? 0.6 : 1); }
    // (pinned: a stretch held at a set height, e.g. the level Mall along a lake shore; the road eases into it)
    if (pin) for (let i = 0; i < n; i++) { const p = pin(i); if (p !== null) y[i] = p; }
    if (maxG) for (let pass = 0; pass < (pin ? 4 : 3); pass++) {
      if (y0 !== null) for (let i = 0; i <= Math.min(6, n - 1); i++) y[i] = y0;
      if (pin) for (let i = 0; i < n; i++) { const p = pin(i); if (p !== null) y[i] = p; }
      for (let i = 1; i < n; i++) y[i] = clamp(y[i], y[i - 1] - gAt[i] * step, y[i - 1] + gAt[i] * step);
      for (let i = n - 2; i >= 0; i--) y[i] = clamp(y[i], y[i + 1] - gAt[i] * step, y[i + 1] + gAt[i] * step);
    }
    return pts.map((p, i) => [p[0], p[1], y[i]]);
  }

  /* ---- carving ---- */
  // a line: flat across its width; beyond, the ground may rise or fall away no steeper than the
  // cut and fill slopes. Each ground cell follows the nearest piece of line.
  function carveLines(lines, hw, cut, fill, reach, lockW) {
    const B = 8, segs = [], buckets = new Map();
    for (const pts of lines) for (let i = 0; i < pts.length - 1; i++) {
      const s = { a: pts[i], b: pts[i + 1] }; segs.push(s);
      const x0 = Math.min(s.a[0], s.b[0]) - hw - reach, x1 = Math.max(s.a[0], s.b[0]) + hw + reach, z0 = Math.min(s.a[1], s.b[1]) - hw - reach, z1 = Math.max(s.a[1], s.b[1]) + hw + reach;
      for (let bx = Math.floor(x0 / B); bx <= Math.floor(x1 / B); bx++) for (let bz = Math.floor(z0 / B); bz <= Math.floor(z1 / B); bz++) { const k = bx + ',' + bz; if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push(s); }
    }
    for (const [k, list] of buckets) {
      const [bx, bz] = k.split(',').map(Number);
      for (let z = bz * B; z < bz * B + B; z++) for (let x = bx * B; x < bx * B + B; x++) {
        const i = x + HALF, j = z + HALF; if (i < 0 || j < 0 || i >= N || j >= N) continue;
        const c = j * N + i; if (LOCK[c]) continue;
        let bd = 1e9, by = 0;
        for (const { a, b } of list) {
          const ex = b[0] - a[0], ez = b[1] - a[1], l2 = ex * ex + ez * ez || 1, t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / l2, 0, 1);
          const d = Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t); if (d < bd) { bd = d; by = lerp(a[2], b[2], t); }
        }
        if (bd > hw + reach) continue;
        const o = bd - hw;
        H[c] = o <= 0 ? by : clamp(H[c], by - o * fill, by + o * cut);
        if (bd < lockW) LOCK[c] = 1;
      }
    }
  }
  // a level terrace (a rectangle turned by yaw), and the ground round it held to cut and fill slopes
  function carvePad(p, cut = 1.6, fill = 1.4, reach = 12) {
    const cs = Math.cos(p.yaw), sn = Math.sin(p.yaw), r = Math.hypot(p.hw, p.hd) + reach;
    for (let z = Math.floor(p.z - r); z <= p.z + r; z++) for (let x = Math.floor(p.x - r); x <= p.x + r; x++) {
      const i = x + HALF, j = z + HALF; if (i < 0 || j < 0 || i >= N || j >= N) continue;
      const c = j * N + i; if (LOCK[c]) continue;
      const dx = x - p.x, dz = z - p.z, u = dx * cs - dz * sn, v = dx * sn + dz * cs;
      const du = Math.max(0, Math.abs(u) - p.hw), dv = Math.max(0, Math.abs(v) - p.hd), o = Math.hypot(du, dv);
      if (o > reach) continue;
      H[c] = o === 0 ? p.y : clamp(H[c], p.y - o * fill, p.y + o * cut);
      if (o === 0) LOCK[c] = 1;
    }
  }

  /* ---- rectangles: overlap and distance from lines ---- */
  const corners = p => { const cs = Math.cos(p.yaw), sn = Math.sin(p.yaw); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [p.x + a * p.hw * cs + b * p.hd * sn, p.z - a * p.hw * sn + b * p.hd * cs]); };
  function overlap(p, q, gap) {   // separating axes, rectangles grown by gap/2 each
    const A = corners({ ...p, hw: p.hw + gap / 2, hd: p.hd + gap / 2 }), Bc = corners({ ...q, hw: q.hw + gap / 2, hd: q.hd + gap / 2 });
    for (const P of [A, Bc]) for (let i = 0; i < 4; i++) {
      const [ax, az] = P[i], [bx, bz] = P[(i + 1) % 4], nx = az - bz, nz = bx - ax;
      const pa = A.map(([x, z]) => x * nx + z * nz), pb = Bc.map(([x, z]) => x * nx + z * nz);
      if (Math.max(...pa) < Math.min(...pb) || Math.max(...pb) < Math.min(...pa)) return false;
    }
    return true;
  }
  const allRoads = [];
  function distRoad(x, z) {
    let bd = 1e9;
    for (const pts of allRoads) for (let i = 0; i < pts.length - 1; i += 1) {
      const a = pts[i], b = pts[i + 1]; if (Math.abs(a[0] - x) > 40 || Math.abs(a[1] - z) > 40) continue;
      const ex = b[0] - a[0], ez = b[1] - a[1], l2 = ex * ex + ez * ez || 1, t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / l2, 0, 1);
      bd = Math.min(bd, Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t));
    }
    return bd;
  }
  const padSpread = p => { let lo = 1e9, hi = -1e9; for (let a = -1; a <= 1; a += 0.5) for (let b = -1; b <= 1; b += 0.5) { const cs = Math.cos(p.yaw), sn = Math.sin(p.yaw), x = p.x + a * p.hw * cs + b * p.hd * sn, z = p.z - a * p.hw * sn + b * p.hd * cs, h = hAt(x, z); lo = Math.min(lo, h); hi = Math.max(hi, h); } return [lo, hi]; };

  /* ---- 1. roads ---- */
  const RHW = 3.6;   // half the road's width: two lanes with their edges, as on a good hill road
  // where the town road ends: up the hillside past the town's middle
  const townTop = { x: TOWN.x + TOWN_UP.x * 60, z: TOWN.z + TOWN_UP.z * 60 };
  const used = new Uint8Array(GN * GN);
  // (a guard: the router charges for turning but keeps one cost per cell, so its answer can depend on the order it
  // explores in. The two valley roads never go near Meghtal, so they route with its hills walled off: changes up
  // there cannot move them)
  const nearHill = []; for (let k = 0; k < GN * GN; k++) { const x = (k % GN) * G - EXT, z = Math.floor(k / GN) * G - EXT; if (Math.hypot(x - HILL.x, z - HILL.z) < 360 && !BLK[k]) { BLK[k] = 1; nearHill.push(k); } }
  const r1raw = route(JUNCTION.x, JUNCTION.z, townTop.x, townTop.z, roadCost, used, 14);
  const r1 = profile(shape(r1raw, 2), 7, 0.11, 2);
  // The village road is a branch of the town road, not a second road beside it. (Routed on its own, it ran 7-11 m
  // from the town road for ~140 m, climbing away from it: two roads side by side, 4-5 m apart in height by the end,
  // each tilted into the other where their carving met.) It is routed with the town road made cheap, so it follows
  // it as far as it wants to; it leaves at the last cell they share, at the town road's height there: a fork.
  const onR1 = new Set(r1raw.map(([x, z]) => cell(x, z)));
  const raw2 = route(JUNCTION.x, JUNCTION.z, VILLAGE.x, VILLAGE.z, roadCost, used, 14, 0.25);
  let b = 0; while (b + 1 < raw2.length && onR1.has(cell(...raw2[b + 1]))) b++;
  const ib = r1raw.findIndex(([x, z]) => cell(x, z) === cell(...raw2[b]));
  const fork = shape([r1raw[Math.max(0, ib - 1)], r1raw[ib], ...raw2.slice(b + 1)], 2);
  let k1 = 0; r1.forEach((q, i) => { if (Math.hypot(q[0] - fork[0][0], q[1] - fork[0][1]) < Math.hypot(r1[k1][0] - fork[0][0], r1[k1][1] - fork[0][1])) k1 = i; });
  fork[0] = [r1[k1][0], r1[k1][1]];   // (it begins on the town road's centre line)
  // (a route ending where it must curls round at the end, back beside its own last stretch: the road stops
  // before it turns back on itself)
  const near = (q, i) => fork.slice(0, Math.max(0, i - 15)).some(p => Math.hypot(p[0] - q[0], p[1] - q[1]) < 12);
  while (fork.length > 30 && near(fork[fork.length - 1], fork.length - 1)) fork.pop();
  const turnAt = i => { const [a, b, c] = [fork[i - 2], fork[i], fork[i + 2]], ux = b[0] - a[0], uz = b[1] - a[1], vx = c[0] - b[0], vz = c[1] - b[1]; return Math.acos(clamp((ux * vx + uz * vz) / (Math.hypot(ux, uz) * Math.hypot(vx, vz) || 1), -1, 1)); };
  for (let i = Math.max(2, fork.length - 25); i < fork.length - 2; i++) if (turnAt(i) > 1.0) { fork.length = i + 1; break; }   // (a U-turn in the last 50 m)
  const r2 = profile(fork, 7, 0.11, 2, r1[k1][2]);
  log(`village road leaves the town road ${k1 * 2} m from the junction`);
  allRoads.push(r1, r2);
  // flat 0.8 m past the asphalt (the verge and the drain) before the cut rises or the fill falls away: no earth bank
  // standing right at the asphalt's edge
  carveLines([r1, r2], RHW + 0.8, 1.5, 0.9, 30, RHW + 1.2);
  log(`roads: town ${r1.length * 2} m, village ${r2.length * 2} m`);

  /* ---- 1b. the road to Meghtal: narrow, high, a drop on the valley side ----
     It leaves the Nainital road at its bend east of Naini Lake, crosses the low ground north and climbs the
     north-east hills to the lip of Meghtal's bowl; there it becomes the Mall, level along the lake's east shore to
     the Flats at the far end. One lane and a half (5 m), as the high roads are; nothing makes it avoid a steep
     mountainside, so it is cut into one, the hill rising on one side and falling away on the other. */
  for (const k of nearHill) BLK[k] = 0;
  const RHW3 = 2.5, MALL_Y = HILL.lv + 2.6, MA = HILL.r * HILL.stretch + 16, MB = HILL.r + 14;
  const mall = [];
  for (let th = 0.62; th <= 3.3; th += 0.02) { const [x, z] = hillXZ(MA * Math.cos(th), MB * Math.sin(th)); mall.push([x, z]); }
  let k3 = 0; r1.forEach((q, i) => { if (Math.hypot(q[0] - 309, q[1] - 463) < Math.hypot(r1[k3][0] - 309, r1[k3][1] - 463)) k3 = i; });
  const road3Cost = (d, g) => g > 0.125 ? Infinity : d * (1 + 5 * g + 60 * Math.max(0, g - 0.08));
  const raw3 = route(r1[k3][0], r1[k3][1], mall[0][0], mall[0][1], road3Cost, used, 70, 0.9);
  // (from the fork the road heads straight off the Nainital road; a few metres along it, so it leaves at an angle)
  const line3 = shape([[r1[Math.max(0, k3 - 2)][0], r1[Math.max(0, k3 - 2)][1]], ...raw3, ...mall.slice(1)], 2);
  line3[0] = [r1[k3][0], r1[k3][1]];
  // (a hairpin from the router can be a needle: its two legs side by side for 30 m, closer than the road is wide, at
  // different heights. Real ones open out into a loop: legs are pushed apart to 11 m, the line kept smooth)
  {
    const mallFixed = mall.slice(6), fixed = i => i < 8 || mallFixed.some(m => Math.hypot(m[0] - line3[i][0], m[1] - line3[i][1]) < 1.5);   // (the Mall's first 12 m may bend: the climb joins it in a curve)
    const D = 11, n = line3.length, B = 12, fx = line3.map((_, i) => fixed(i));
    for (let it = 0; it < 60; it++) {
      const grid = new Map(); line3.forEach((q, i) => { const k = Math.floor(q[0] / B) + ',' + Math.floor(q[1] / B); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); });
      const mv = line3.map(() => [0, 0]);
      for (let i = 0; i < n; i++) {
        const [x, z] = line3[i], gx = Math.floor(x / B), gz = Math.floor(z / B);
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const j of grid.get((gx + a) + ',' + (gz + b)) || []) {
          if (Math.abs(i - j) < 14) continue;
          const dx = x - line3[j][0], dz = z - line3[j][1], d = Math.hypot(dx, dz) || 0.01; if (d >= D) continue;
          const push = (D - d) * 0.25; mv[i][0] += dx / d * push; mv[i][1] += dz / d * push;
        }
      }
      for (let i = 0; i < n; i++) if (!fx[i]) { line3[i][0] += mv[i][0]; line3[i][1] += mv[i][1]; }
      // (smooth: each point toward the middle of its neighbours, so the push spreads along the road as a curve)
      for (let k = 0; k < 2; k++) for (let i = 2; i < n - 2; i++) if (!fx[i]) { line3[i][0] = line3[i][0] * 0.5 + (line3[i - 1][0] + line3[i + 1][0]) * 0.25; line3[i][1] = line3[i][1] * 0.5 + (line3[i - 1][1] + line3[i + 1][1]) * 0.25; }
    }
    const even = shape(line3.map(q => [q[0], q[1]]), 2, 0); line3.length = 0; line3.push(...even);
  }
  let iMall = 0; line3.forEach((q, i) => { if (Math.hypot(q[0] - mall[0][0], q[1] - mall[0][1]) < Math.hypot(line3[iMall][0] - mall[0][0], line3[iMall][1] - mall[0][1])) iMall = i; });
  const r3 = profile(line3, 7, 0.11, 2, r1[k3][2], i => i >= iMall ? MALL_Y : null);
  let climb3 = 0, steep3 = 0; for (let i = 1; i < r3.length; i++) { climb3 += Math.max(0, r3[i][2] - r3[i - 1][2]); }
  for (let i = 4; i < iMall; i += 2) { const [x, z, y] = r3[i], a = r3[i - 2], b = r3[i + 2], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; if (Math.min(hAt(x + nx * 12, z + nz * 12), hAt(x - nx * 12, z - nz * 12)) < y - 8) steep3++; }
  allRoads.push(r3);
  // (steeper cut and fill than the valley roads: the hill stands up close on one side, the valley drops on the other)
  carveLines([r3], RHW3 + 0.6, 1.8, 1.5, 22, RHW3 + 1.0);
  log(`Meghtal road leaves the Nainital road ${k3 * 2} m from the junction: ${r3.length * 2} m (the Mall ${(r3.length - iMall) * 2} m), climbs ${Math.round(climb3)} m, ${steep3 * 4} m of it above a drop of 8 m or more`);

  /* ---- 2. terraces along the road: houses, the chowk, the village ---- */
  const plots = [], pads = [];
  const clearOf = (p, roadGap) => !corners(p).concat([[p.x, p.z]]).some(([x, z]) => distRoad(x, z) < roadGap || wet(x, z, 6) || Math.hypot(x, z) > 860)
    && !plots.some(q => overlap(p, q, 1.4)) && !pads.some(q => overlap(p, q, 1.4));
  function tryPad(road, i, side, hw, hd, rise, maxSpread, gap = 1.2) {
    const [x, z, y] = road[i], a = road[Math.max(0, i - 2)], b = road[Math.min(road.length - 1, i + 2)];
    const tl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / tl, tz = (b[1] - a[1]) / tl, nx = -tz * side, nz = tx * side;
    const off = RHW + gap + hd, p = { x: x + nx * off, z: z + nz * off, yaw: Math.atan2(-nx, -nz), hw, hd };
    if (!clearOf(p, RHW + 0.5)) return null;
    const [lo, hi] = padSpread(p); if (hi - lo > maxSpread) return null;
    p.y = clamp(hAt(p.x, p.z), y - 0.25, y + rise); p.road = y; p.base = lo;
    return p;
  }
  // the chowk: the square nearest the town's middle, on the lake side, a viewpoint
  let mid = 0; r1.forEach((p, i) => { if (Math.hypot(p[0] - TOWN.x, p[1] - TOWN.z) < Math.hypot(r1[mid][0] - TOWN.x, r1[mid][1] - TOWN.z)) mid = i; });
  let chowk = null;
  for (let k = 0; k < 40 && !chowk; k++) for (const side of [1, -1]) {
    const i = clamp(mid + (k >> 1) * (k & 1 ? 3 : -3), 2, r1.length - 3), [x, z, y] = r1[i], dn = hAt(x + side * -(r1[i + 2][1] - r1[i - 2][1]), z + side * (r1[i + 2][0] - r1[i - 2][0]));
    if (dn > y) continue;   // the downhill side, for the view
    const p = tryPad(r1, i, side, 11, 7, 0, 14, 0.4); if (p) { p.y = y - 0.15; p.kind = 'chowk'; pads.push(p); chowk = p; break; }
  }
  // houses: every few metres along the town's stretch of road, on both sides
  const townStretch = i => Math.hypot(r1[i][0] - TOWN.x, r1[i][1] - TOWN.z) < 115;
  const TOWN_MAX = 30;
  for (let i = 3; i < r1.length - 3; i += 4) {
    if (!townStretch(i)) continue;
    for (const side of [1, -1]) {
      if (R() < 0.3 || plots.length >= TOWN_MAX) continue;   // an empty lot, a garden
      const hw = 3.6 + R() * 1.6, hd = 3.4 + R() * 1.2, p = tryPad(r1, i, side, hw, hd, 3.2, 10);
      if (p) { p.kind = 'house'; p.town = 'Nainital'; p.shop = Math.hypot(p.x - (chowk?.x ?? TOWN.x), p.z - (chowk?.z ?? TOWN.z)) < 75 && p.y - p.road < 0.8; plots.push(p); }
    }
  }
  // a second row up the slope behind the first, reached by steps
  for (const q of plots.slice()) {
    if (q.y - q.road < -0.1 || R() < 0.65 || plots.length >= TOWN_MAX + 8) continue;
    const back = { x: q.x - Math.sin(q.yaw) * (q.hd * 2 + 3.2), z: q.z - Math.cos(q.yaw) * (q.hd * 2 + 3.2), yaw: q.yaw, hw: q.hw * (0.85 + R() * 0.2), hd: q.hd };
    if (!clearOf(back, RHW + 3)) continue;
    const [lo, hi] = padSpread(back); if (hi - lo > 9) continue;
    back.y = clamp(hAt(back.x, back.z), q.y + 1.2, q.y + 5); back.road = q.y; back.base = lo; back.kind = 'house'; back.town = 'Nainital'; back.row = 2; back.shop = false;
    plots.push(back);
  }
  // the village: a few houses along the last stretch of its road, and the road head
  const v0 = r2.length - 1;
  let rh = null;
  for (let i = v0 - 3; i > v0 - 30 && !rh; i -= 2) for (const side of [1, -1]) { rh = tryPad(r2, i, side, 7, 5, 0.4, 12, 0.2); if (rh) break; }
  if (rh) { rh.kind = 'trailhead'; pads.push(rh); }
  let vn = 0;
  for (let i = v0 - 6; i > v0 - 70 && i > 3 && vn < 7; i -= 3) for (const side of [1, -1]) {
    if (R() < 0.3 || vn >= 7) continue;
    const p = tryPad(r2, i, side, 3.4 + R() * 1.2, 3.2 + R(), 2.5, 9);
    if (p) { p.kind = 'house'; p.town = 'Sankri'; p.shop = false; plots.push(p); vn++; }
  }
  // Meghtal: the Flats at the lake's far end (a square on the lake side), and the town dense up the slope above the
  // Mall: a row of houses along it (most of them shops, facing the lake), a second and a third row climbing behind
  // (the Flats lie inside the Mall's turn round the lake's far end: between the road and the water's tip, its front
  // to the road, its back a railing over the lake, as Nainital's do)
  const [fx, fz] = hillXZ(-(HILL.r * HILL.stretch + 6.5), 0);
  const flats = { kind: 'flats', town: 'Meghtal', x: fx, z: fz, y: MALL_Y - 0.15, yaw: 0, hw: 8, hd: 4.5, road: MALL_Y };
  // (front: toward the road, away from the lake: the lake lies along +u from here, the road along -u)
  flats.yaw = Math.atan2(-HILL.ax.x, -HILL.ax.z);
  pads.push(flats);
  const mgFirst = [];
  for (let i = iMall + 2; i < r3.length - 3; i += 3) {
    const [x, z] = r3[i], a = r3[i - 2], b = r3[i + 2], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
    const side = hillLakeD(x + nx * 10, z + nz * 10) > hillLakeD(x, z) ? 1 : -1;   // (away from the lake)
    if (R() < 0.05) continue;
    const hw = 3.0 + R() * 1.4, hd = 3.4 + R() * 1.4, p = tryPad(r3, i, side, hw, hd, 1.2, 11, 0.9);
    if (p) { p.kind = 'house'; p.town = 'Meghtal'; p.shop = R() < 0.9; plots.push(p); mgFirst.push(p); }
  }
  for (const row of [2, 3, 4]) for (const q of plots.filter(p => p.town === 'Meghtal' && (p.row || 1) === row - 1)) {
    if (R() < (row === 4 ? 0.4 : 0.1)) continue;
    const back = { x: q.x - Math.sin(q.yaw) * (q.hd * 2 + 3.0), z: q.z - Math.cos(q.yaw) * (q.hd * 2 + 3.0), yaw: q.yaw, hw: q.hw * (0.85 + R() * 0.25), hd: q.hd };
    if (!clearOf(back, RHW3 + 3)) continue;
    const [lo, hi] = padSpread(back); if (hi - lo > 10) continue;
    back.y = clamp(hAt(back.x, back.z), q.y + 1.5, q.y + 5.5); back.road = q.y; back.base = lo; back.kind = 'house'; back.town = 'Meghtal'; back.row = row; back.shop = false;
    plots.push(back);
  }
  // the junction: a chai stall and a bus shelter by the road
  for (let i = 6; i < 40; i += 2) { const p = tryPad(r1, i, 1, 4, 3, 0.3, 4) || tryPad(r1, i, -1, 4, 3, 0.3, 4); if (p) { p.kind = 'junction'; pads.push(p); break; } }
  for (const p of [...pads, ...plots]) carvePad(p);
  // in front of a raised plot: the ground between its terrace wall and the road (or the row below)
  // is cut down to that level, so the steps rise from flat ground instead of out of an earth bank
  for (const p of plots) {
    const up = p.y - p.road; if (up < 0.3) continue;
    const cs = Math.cos(p.yaw), sn = Math.sin(p.yaw), len = p.row === 2 ? 2.0 : 2.2, uw = p.hw + 0.3, r = Math.hypot(uw, p.hd + len);
    for (let z = Math.floor(p.z - r); z <= p.z + r; z++) for (let x = Math.floor(p.x - r); x <= p.x + r; x++) {
      const dx = x - p.x, dz = z - p.z, u = dx * cs - dz * sn, v = dx * sn + dz * cs;
      if (Math.abs(u) > uw || v <= p.hd || v > p.hd + len) continue;
      const i = x + HALF, j = z + HALF; if (i < 0 || j < 0 || i >= N || j >= N) continue;
      const c = j * N + i; if (LOCK[c] && H[c] < p.road + 0.05) continue;
      if (distRoad(x, z) < RHW + 0.8) continue;   // (never onto the road: it climbs past the house, the yard is level)
      H[c] = p.road; LOCK[c] = 1;
    }
  }
  /* ---- 2b. terraced fields: the stepped farms of a hill village ---- */
  // On the moderate slopes round Sankri (and below the junction) the ground is cut into level
  // treads with steep dry-stone risers between them, each tread STEP metres above the last.
  const STEP = 1.2, fields = [{ x: VILLAGE.x, z: VILLAGE.z, r0: 28, r1: 150 }, { x: JUNCTION.x, z: JUNCTION.z, r0: 45, r1: 120 }];
  {
    const near = (x, z) => plots.some(p => Math.hypot(p.x - x, p.z - z) < Math.hypot(p.hw, p.hd) + 7) || pads.some(p => Math.hypot(p.x - x, p.z - z) < Math.hypot(p.hw, p.hd) + 7);
    const orig = new Map();
    for (const f of fields) for (let z = Math.floor(f.z - f.r1); z <= f.z + f.r1; z++) for (let x = Math.floor(f.x - f.r1); x <= f.x + f.r1; x++) {
      const i = x + HALF, j = z + HALF; if (i < 1 || j < 1 || i >= N - 1 || j >= N - 1) continue;
      const c = j * N + i; if (LOCK[c] || orig.has(c)) continue;
      const d = Math.hypot(x - f.x, z - f.z); if (d > f.r1 || d < f.r0 - 10) continue;
      const sl = Math.hypot(H[c + 1] - H[c - 1], H[c + N] - H[c - N]) / 2;
      if (sl < 0.08 || sl > 0.75 || wet(x, z, 8) || distRoad(x, z) < RHW + 3 || near(x, z)) continue;
      // fade in from the edges of the area and out where the slope gets too steep or flat
      const w = sm(f.r0 - 10, f.r0, d) * sm(f.r1, f.r1 - 25, d) * sm(0.08, 0.14, sl) * sm(0.75, 0.6, sl) * sm(RHW + 3, RHW + 8, distRoad(x, z));
      orig.set(c, [H[c], w]);
    }
    for (const [c, [h, w]] of orig) { const q = h / STEP, fl = Math.floor(q), fr = q - fl; H[c] = lerp(h, STEP * (fl + sm(0.8, 1.0, fr)), w); }
    log(`fields: ${orig.size} m\u00b2 of terraces`);
  }
  log(`town: ${plots.filter(p => p.town === 'Nainital').length} houses, village ${plots.filter(p => p.town === 'Sankri').length}, chowk ${!!chowk}, road head ${!!rh}; Meghtal ${plots.filter(p => p.town === 'Meghtal').length} houses (${plots.filter(p => p.town === 'Meghtal' && p.shop).length} shops), the Flats ${!!flats}`);

  /* ---- 3. treks ---- */
  // the top: the highest ground on average over a few metres (never a lone spike)
  const hAvg = (x, z) => { let s = 0; for (let k = 0; k < 9; k++) s += hAt(x + Math.cos(k * 0.7) * 5 * (k > 0), z + Math.sin(k * 0.7) * 5 * (k > 0)); return s / 9; };
  const highest = (cx, cz, r, maxR = 860) => { let b = null; for (let a = 0; a < 6000; a++) { const rr = Math.sqrt(a / 6000) * r, an = a * 2.39996, x = cx + Math.cos(an) * rr, z = cz + Math.sin(an) * rr; if (Math.hypot(x, z) > maxR) continue; const h = hAvg(x, z); if (!b || h > b[2]) b = [x, z, h]; } return b; };
  // a viewpoint must be a real top: nothing much higher within 60 m of it (else it is a ledge under a wall)
  const localTop = (cx, cz, r, maxR = 850) => {
    const c = []; for (let a = 0; a < 5000; a++) { const rr = Math.sqrt(a / 5000) * r, an = a * 2.39996, x = cx + Math.cos(an) * rr, z = cz + Math.sin(an) * rr; if (Math.hypot(x, z) <= maxR) c.push([x, z, hAvg(x, z)]); }
    c.sort((a, b) => b[2] - a[2]);
    for (const p of c) { let ok = true; for (let k = 0; k < 48 && ok; k++) { const an = k * 0.785, rr = 15 + (k >> 3) * 9; if (hAt(p[0] + Math.cos(an) * rr, p[1] + Math.sin(an) * rr) > p[2] + 2.5) ok = false; } if (ok) return p; }
    return c[0];
  };
  const top1 = highest(MASSIF.x, MASSIF.z, 150), top2 = localTop(TOWN.x + TOWN_UP.x * 260, TOWN.z + TOWN_UP.z * 260, 160);
  log(`tops: ${top1.map(Math.round)} / ${top2.map(Math.round)}`);
  for (let g = 0; g < BLK.length; g++) GH[g] = 0;   // heights again, after the roads and terraces
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) GH[j * GN + i] = hAt(i * G - EXT, j * G - EXT);
  const treks = [];
  const tstart1 = rh ? [rh.x - Math.sin(rh.yaw) * (rh.hd + 1), rh.z - Math.cos(rh.yaw) * (rh.hd + 1)] : [r2[v0][0], r2[v0][1]];
  const topRow = plots.filter(p => p.town === 'Nainital').sort((a, b) => b.y - a.y)[0];
  const tstart2 = topRow ? [topRow.x + Math.cos(topRow.yaw) * (topRow.hw + 2.5), topRow.z - Math.sin(topRow.yaw) * (topRow.hw + 2.5)] : [townTop.x, townTop.z];
  const defs = [
    { name: 'Kedarkantha Trek', from: tstart1, to: top1, top: 'Kedarkantha summit', stalls: [0.3, 0.62], names: ['Juda ka Talab camp', 'Kedarkantha Base Camp'] },
    { name: 'Snow View Trail', from: tstart2, to: top2, top: 'Snow View Point', stalls: [0.5], names: ['Tiffin Top chai'] },
  ];
  for (const d of defs) {
    const pts = profile(shape(route(d.from[0], d.from[1], d.to[0], d.to[1], trekCost, null, 14), 2), 3, 0.5, 2);
    let len = 0, climb = 0; for (let i = 1; i < pts.length; i++) { len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); climb += Math.max(0, pts[i][2] - pts[i - 1][2]); }
    const t = { name: d.name, top: d.top, pts, len: Math.round(len), climb: Math.round(climb), stalls: [] };
    // stalls: a little level ground beside the path, on whichever side needs less digging
    for (const [si, f] of d.stalls.entries()) {
      for (let k = 0; k < 70; k++) {
        const i = clamp(Math.round(pts.length * f) + (k >> 1) * (k & 1 ? 4 : -4), 3, pts.length - 4), [x, z, y] = pts[i], a = pts[i - 2], b = pts[i + 2];
        const tl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / tl, tz = (b[1] - a[1]) / tl;
        let best = null;
        for (const side of [1, -1]) {
          const nx = -tz * side, nz = tx * side, p = { x: x + nx * 4.0, z: z + nz * 4.0, yaw: Math.atan2(-nx, -nz), hw: 2.9, hd: 2.2, y };
          if (pads.some(q => overlap(p, q, 2)) || wet(p.x, p.z, 6)) continue;
          const [lo, hi] = padSpread(p), dig = Math.max(Math.abs(hi - y), Math.abs(lo - y));
          if (dig < 7 && (!best || dig < best.dig)) best = { ...p, dig };
        }
        if (best) { best.kind = 'stall'; best.name = d.names[si]; best.trek = treks.length; best.at = Math.round(f * len); delete best.dig; pads.push(best); t.stalls.push(pads.length - 1); carvePad(best, 1.4, 1.2, 14); break; }
      }
    }
    const end = pts[pts.length - 1];
    const tp = { kind: d.top === 'Snow View Point' ? 'viewpoint' : 'summit', x: end[0], z: end[1], y: end[2], yaw: 0, hw: 4, hd: 4, trek: treks.length };
    carvePad(tp, 1.4, 1.4, 16); pads.push(tp);
    treks.push(t);
  }
  carveLines(treks.map(t => t.pts), 0.9, 1.3, 1.1, 14, 2.0);   // (2 m each side held: nothing later heaps earth onto the path)
  log(`treks: ${treks.map(t => `${t.name} ${t.len} m, climb ${t.climb} m, ${t.stalls.length} stalls`).join('; ')}`);

  // Naini Lake's boating jetty: on the shore nearest the town road, reaching out over the water,
  // with a footpath up to the road
  const paths = [];
  {
    const dx = TOWN.x - LAKE.x, dz = TOWN.z - LAKE.z, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l;
    let rr = LAKE.r * 0.6; while (rr < LAKE.r + 40 && hAt(LAKE.x + ux * rr, LAKE.z + uz * rr) < 1.9) rr += 0.5;
    const sx = LAKE.x + ux * rr, sz = LAKE.z + uz * rr;
    pads.push({ kind: 'jetty', x: sx, z: sz, y: 1.5, yaw: Math.atan2(-ux, -uz), hw: 1.4, hd: 7 });
    let nb = r1[0], nd = 1e9; for (const p of r1) { const d = Math.hypot(p[0] - sx, p[1] - sz); if (d < nd) { nd = d; nb = p; } }
    const pts = profile(shape(route(sx + ux * 3, sz + uz * 3, nb[0], nb[1], trekCost, null, 8), 2), 2, 0.4, 2);
    carveLines([pts], 0.8, 1.2, 1.0, 8, 1.0);
    paths.push(pts);
    log(`jetty at ${Math.round(sx)},${Math.round(sz)}, path ${pts.length * 2} m`);
  }

  /* ---- benches where the view is best: along every trek, in the town, by the lake ----
     The view from a spot is scored by looking out in 32 directions from eye height: how much
     far ground can be seen over the near horizon, how far down it drops away, and whether the
     lake or the snows are in it. A bench faces the best 45 degrees. */
  const VIEW_DIRS = 32;
  function viewOf(x, z) {
    const eye = hAt(x, z) + 1.25, dir = new Float32Array(VIEW_DIRS);
    for (let k = 0; k < VIEW_DIRS; k++) {
      const a = k / VIEW_DIRS * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a);
      let maxAng = -1e9, v = 0, blocked = false;
      for (let d = 6; d < 1700; d *= 1.13) {
        const sx = x + dx * d, sz = z + dz * d; if (Math.abs(sx) > HALF - 4 || Math.abs(sz) > HALF - 4) break;
        const h = hAt(sx, sz), ang = (h - eye) / d;
        if (d < 50 && ang > 0.35) { blocked = true; break; }          // a bank right in front
        if (ang > maxAng) {                                             // this ground can be seen
          const lake = Math.hypot(sx - LAKE.x, sz - LAKE.z) < LAKE.r ? 2.2 : 1, snow = h > 205 ? 1.7 : 1;
          v += Math.min(1, d / 250) * (1 + 3 * Math.max(0, -ang)) * lake * snow;
          maxAng = ang;
        }
      }
      dir[k] = blocked ? 0 : v;
    }
    let best = 0, bk = 0;
    for (let k = 0; k < VIEW_DIRS; k++) { let w = 0; for (let j = -2; j <= 2; j++) w += dir[(k + j + VIEW_DIRS) % VIEW_DIRS] * (j ? 0.8 : 1); if (w > best) { best = w; bk = k; } }
    return { score: best, yaw: bk / VIEW_DIRS * Math.PI * 2 };
  }
  const benches = [];
  const benchSite = (x, z) => {
    if (wet(x, z, 4) || Math.hypot(x, z) > 860) return false;
    const sl = Math.max(Math.abs(hAt(x + 1.5, z) - hAt(x - 1.5, z)), Math.abs(hAt(x, z + 1.5) - hAt(x, z - 1.5))) / 3;
    if (sl > 1.3) return false;
    if ([...pads, ...plots].some(p => Math.hypot(p.x - x, p.z - z) < Math.hypot(p.hw, p.hd) + 4)) return false;
    return true;
  };
  // candidates beside a line (both sides at `off` m), every `step` points
  const along = (pts, off, step, nearRoad) => {
    const out = [];
    for (let i = 2; i < pts.length - 2; i += step) {
      const a = pts[i - 2], b = pts[i + 2], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
      for (const sd of [-1, 1]) {
        const x = pts[i][0] + nx * off * sd, z = pts[i][1] + nz * off * sd;
        if (!benchSite(x, z) || (nearRoad && distRoad(x, z) < RHW + 1.5)) continue;
        // beside the path, at about its height: a bench up a cliff above it was given a level patch of ground, and
        // that patch's earth was heaped up to the bench, a 25 m mound standing at the path's edge
        if (pts[i].length > 2 && Math.abs(hAt(x, z) - pts[i][2]) > 1.5) continue;
        const v = viewOf(x, z);
        // the bench looks away from the path, not back across it
        const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw); if ((fx * nx + fz * nz) * sd < -0.2) continue;
        out.push({ x, z, ...v, i });
      }
    }
    return out;
  };
  const pick = (cands, n, gap, minFrac, tag, extra = {}) => {
    cands.sort((p, q) => q.score - p.score); const top = cands[0]?.score || 0; let got = 0;
    for (const c of cands) {
      if (got >= n || c.score < top * minFrac) break;
      if (benches.some(b => Math.hypot(b.x - c.x, b.z - c.z) < gap)) continue;
      benches.push({ kind: 'bench', where: tag, x: c.x, z: c.z, y: hAt(c.x, c.z), yaw: c.yaw, hw: 1.3, hd: 1.0, score: Math.round(c.score), ...extra }); got++;
    }
    return got;
  };
  const counts = [];
  treks.forEach((t, ti) => { const c = along(t.pts, 3.8, 3, false), sc = c.map(q => q.score).sort((p, q) => q - p); log(`  ${t.name}: ${c.length} bench spots, view ${Math.round(sc[0])}/${Math.round(sc[sc.length >> 1])}`); counts.push(pick(c, Math.round(t.len / 100), 65, 0.2, 'trek', { trek: ti })); });
  // in the town: on the downhill edge of the road; by the lake: along the jetty path and the shore
  const townRoad = r1.filter(p => Math.hypot(p[0] - TOWN.x, p[1] - TOWN.z) < 190);
  counts.push(pick(along(townRoad, RHW + 2.6, 6, true), 7, 45, 0.3, 'town'));
  const shore = []; for (let k = 0; k < 90; k++) { const a = k / 90 * Math.PI * 2; let rr = LAKE.r; while (rr < LAKE.r + 60 && hAt(LAKE.x + Math.cos(a) * rr, LAKE.z + Math.sin(a) * rr) < 2.6) rr += 0.5; shore.push([LAKE.x + Math.cos(a) * (rr + 3), LAKE.z + Math.sin(a) * (rr + 3)]); }
  counts.push(pick(along(shore, 0.01, 2, true).filter(c => Math.hypot(c.x - TOWN.x, c.z - TOWN.z) < 420), 4, 40, 0.3, 'lake'));
  counts.push(pick(along(r2, RHW + 2.6, 8, true), 3, 120, 0.4, 'road'));
  counts.push(pick(along(r3.slice(iMall), RHW3 + 1.7, 3, false).filter(c => hillLakeD(c.x, c.z) < HILL.r + 14), 5, 28, 0.2, 'meghtal'));
  // level ground for each, and some get a tree beside them for shade
  for (const b of benches) {
    carvePad({ ...b, hw: 1.5, hd: 1.2 }, 1.2, 1.2, 6);
    b.y = hAt(b.x, b.z);
    if (R() < 0.45) { const s = R() < 0.5 ? -1 : 1, cs = Math.cos(b.yaw), sn = Math.sin(b.yaw); b.tree = [Math.round((b.x + cs * 2.1 * s - sn * 1.6) * 100) / 100, Math.round((b.z - sn * 2.1 * s - cs * 1.6) * 100) / 100]; }
  }
  log(`benches: ${benches.length} (treks ${counts.slice(0, treks.length).join('+')}, town ${counts[treks.length]}, lake ${counts[treks.length + 1]}, road ${counts[treks.length + 2]}, Meghtal ${counts[treks.length + 3]})`);

  /* ---- 4. the two small towns, after everything else (their own dice, and only ground that nothing has taken) ---- */
  const RS = rng(9091), RHWS = 2.5, small = [];
  for (const S of SMALL) {
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const k = j * GN + i, x = i * G - EXT, z = j * G - EXT; GH[k] = hAt(x, z); GS[k] = Math.hypot(hAt(x + 3, z) - hAt(x - 3, z), hAt(x, z + 3) - hAt(x, z - 3)) / 6; BLK[k] = Math.hypot(x, z) > 850 || wet(x, z, 10) || S.keep.some(q => Math.hypot(x - q[0], z - q[1]) < q[2]) ? 1 : 0; }
    for (const p of [...pads, ...plots]) { const r = Math.hypot(p.hw, p.hd) + 5; for (let z = p.z - r; z <= p.z + r; z += G) for (let x = p.x - r; x <= p.x + r; x += G) if (Math.hypot(x - p.x, z - p.z) < r) BLK[cell(x, z)] = 1; }
    for (const t of treks) for (const [x, z] of t.pts) BLK[cell(x, z)] = 1; for (const r of allRoads) for (const [x, z] of r) for (let a = -10; a <= 10; a += G) for (let b = -10; b <= 10; b += G) BLK[cell(x + a, z + b)] = 1;   // (off the other roads' shoulders)
    // its street: along the slope, or as told; a slow bend in it either way
    const street = []; { const go = sg => { let x = S.x, z = S.z, a = S.dir; const o = []; for (let d = 0; d <= S.half; d += 2) { if (S.dir === null) { let gx = 0, gz = 0; for (let k = 0; k < 16; k++) { const an = k / 16 * Math.PI * 2; for (const r of [9, 18]) { const h = hAt(x + Math.cos(an) * r, z + Math.sin(an) * r); gx += h * Math.cos(an); gz += h * Math.sin(an); } } let b = Math.atan2(gz, -gx); if (a !== null && Math.cos(b - a) < 0) b += Math.PI; if (a === null) { a = b; } else { let e = b - a; e = Math.atan2(Math.sin(e), Math.cos(e)); a += clamp(e, -0.05, 0.05); } if (!d && sg < 0) a += Math.PI; } else { if (!d && sg < 0) a += Math.PI; a += Math.sin(d / S.half * Math.PI) * 0.012 * sg; } if (d) o.push([x, z]); x += Math.sin(a) * 2; z += Math.cos(a) * 2; } return o; }; street.push(...go(-1).reverse(), [S.x, S.z], ...go(1)); }
    // the road to it: from the nearest places on the road it leaves, the cheapest that can be built
    const main = S.from === 1 ? r2 : r3, starts = S.from === 1 ? [main.length - 1] : main.map((q, i) => [i, Math.min(Math.hypot(q[0] - street[0][0], q[1] - street[0][1]), Math.hypot(q[0] - street.at(-1)[0], q[1] - street.at(-1)[1]))]).filter(q => q[0] % 8 === 0 && q[0] < iMall - 60 && q[1] < 330).sort((a, b) => a[1] - b[1]).slice(0, 60).map(q => q[0]);
    // (the line and its heights, for one way of getting there; and what is wrong with it: legs side by side, ground already made at another height)
    const lay = (raw, st, i) => { const line = shape([...raw, ...st.slice(2)], 2, 4); line[0] = [main[i][0], main[i][1]]; const onMain = line.map(([x, z], k) => { if (k > 24) return null; let b = null, bd = 5.2; for (const q of main) { const d = Math.hypot(q[0] - x, q[1] - z); if (d < bd) { bd = d; b = q[2]; } } return b; }), pr = profile(line, 9, 0.1, 2, null, k => onMain[k]); let bad = 0, sep = 99; pr.forEach((p, k) => { if (LOCK[Math.round(p[1] + HALF) * N + Math.round(p[0] + HALF)]) bad = Math.max(bad, Math.abs(hAt(p[0], p[1]) - p[2])); for (let q = 0; q < k - 12; q++) sep = Math.min(sep, Math.hypot(p[0] - pr[q][0], p[1] - pr[q][1])); }); return { pr, bad: Math.max(0, bad - 0.2) * 900 + Math.max(0, 14 - sep) * 80 }; };
    let best = null; for (const i of starts) for (const flip of [false, true]) { const st = flip ? street.slice().reverse() : street, [ax, az] = main[i], [bx, bz] = st[0]; const open = []; for (let z = az - 14; z <= az + 14; z += G) for (let x = ax - 14; x <= ax + 14; x += G) if (!wet(x, z, 6) && BLK[cell(x, z)]) { BLK[cell(x, z)] = 0; open.push(cell(x, z)); }
      let raw; try { raw = route(ax, az, bx, bz, road3Cost, null, 60); } catch (e) { continue; } finally { for (const k of open) BLK[k] = 1; } let c = 0; for (let k = 1; k < raw.length; k++) { const d = Math.hypot(raw[k][0] - raw[k - 1][0], raw[k][1] - raw[k - 1][1]); c += road3Cost(d, Math.abs(hAt(...raw[k]) - hAt(...raw[k - 1])) / d); } c += 40 * (1 - (() => { const p = raw.at(-3) || raw[0], u = [bx - p[0], bz - p[1]], v = [st[4][0] - bx, st[4][1] - bz]; return (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) || 1); })()); const { pr, bad } = lay(raw, st, i); c += bad; if (!best || c < best.c) best = { c, pr, st }; }
    if (!best) throw new Error('no road to ' + S.id);
    const { pr, st } = best;   // (level with the road it leaves until it is off it)
    allRoads.push(pr); carveLines([pr], RHWS + 0.7, 1.6, 1.2, 22, RHWS + 1.1); const i0 = pr.length - st.length + 1;
    // a square, about the middle of the street, and the houses either side of it; then a few behind
    const mine = [], midI = i0 + (st.length >> 1); let sq = null; if (S.square) for (let k = 0; k < 40 && !sq; k++) for (const side of [1, -1]) { const i = clamp(midI + (k >> 1) * (k & 1 ? 2 : -2), i0, pr.length - 4), p = tryPad(pr, i, side, 7.5, 5, 0.3, 11, 0.8); if (p) { p.y = pr[i][2] - 0.1; p.kind = 'square'; p.town = S.id; pads.push(p); mine.push(p); sq = p; break; } }
    for (let i = i0 - 4; i < pr.length - 2; i += 3) for (const side of [1, -1]) { if (RS() < 0.12 || mine.length > S.plots) continue; const p = tryPad(pr, i, side, 3.5 + RS() * 1.2, 3.5 + RS() * 1.0, 2.2, 10, 0.6); if (p) { p.kind = 'house'; p.town = S.id; p.shop = false; plots.push(p); mine.push(p); } }
    for (const q of mine.slice()) { if (q.kind !== 'house' || q.y - q.road < -0.1 || RS() < 0.6 || mine.length > S.plots + 4) continue; const b = { x: q.x - Math.sin(q.yaw) * (q.hd * 2 + 3.2), z: q.z - Math.cos(q.yaw) * (q.hd * 2 + 3.2), yaw: q.yaw, hw: q.hw, hd: q.hd }; if (!clearOf(b, RHWS + 3)) continue; const [lo, hi] = padSpread(b); if (hi - lo > 9) continue; b.y = clamp(hAt(b.x, b.z), q.y + (hi - lo > 1.5 ? 1.0 : 0), q.y + 4.5); b.road = q.y; b.base = lo; b.kind = 'house'; b.town = S.id; b.row = 2; b.shop = false; plots.push(b); mine.push(b); }
    if (sq) mine.filter(p => p.kind === 'house' && !p.row && p.y - p.road < 0.9).sort((a, b) => Math.hypot(a.x - sq.x, a.z - sq.z) - Math.hypot(b.x - sq.x, b.z - sq.z)).slice(0, 4).forEach(p => { p.shop = true; });
    for (const p of mine) carvePad(p);
    for (const p of mine) { const up = p.y - p.road; if (p.kind !== 'house' || up < 0.3) continue; const cs = Math.cos(p.yaw), sn = Math.sin(p.yaw), uw = p.hw + 0.3, r = Math.hypot(uw, p.hd + 2.2); for (let z = Math.floor(p.z - r); z <= p.z + r; z++) for (let x = Math.floor(p.x - r); x <= p.x + r; x++) { const dx = x - p.x, dz = z - p.z, u = dx * cs - dz * sn, v = dx * sn + dz * cs, c = (z + HALF) * N + x + HALF; if (Math.abs(u) > uw || v <= p.hd || v > p.hd + 2.2 || LOCK[c] && H[c] < p.road + 0.05 || distRoad(x, z) < RHWS + 0.8) continue; H[c] = p.road; LOCK[c] = 1; } }
    small.push({ id: S.id, pts: pr, at: i0 }); log(`${S.id}: a road of ${(pr.length - st.length) * 2} m, a street of ${st.length * 2} m, ${mine.filter(p => p.kind === 'house').length} houses (${mine.filter(p => p.shop).length} shops), square ${!!sq}, ${pr[0][2].toFixed(0)} to ${pr.at(-1)[2].toFixed(0)} m`);
  }

  // where the ground is built on (2 m grid): no forest or flower beds there
  const BUILT = new Float32Array(M * M);
  const stamp = (x, z, w) => { const i = Math.round((x + HALF) / MCELL), j = Math.round((z + HALF) / MCELL); if (i >= 0 && j >= 0 && i < M && j < M) BUILT[j * M + i] = Math.max(BUILT[j * M + i], w); };
  const rasterLine = (pts, hw, soft) => { for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1]; for (let t = 0; t <= 1; t += 0.5) { const x = lerp(ax, bx, t), z = lerp(az, bz, t); for (let dz = -hw - soft; dz <= hw + soft; dz += MCELL) for (let dx = -hw - soft; dx <= hw + soft; dx += MCELL) { const d = Math.hypot(dx, dz); if (d <= hw + soft) stamp(x + dx, z + dz, 1 - sm(hw, hw + soft, d)); } } } };
  rasterLine(r1, RHW + 2, 4); rasterLine(r2, RHW + 2, 4); rasterLine(r3, RHW3 + 2, 3); for (const s of small) rasterLine(s.pts, RHWS + 2, 3);
  for (const t of treks) rasterLine(t.pts, 1.2, 2);
  for (const t of paths) rasterLine(t, 1.0, 2);
  // a clearing in front of each bench, so the trees do not block the view
  for (const b of benches) for (let d = 0; d < 48; d += 1.5) for (let a = -0.6; a <= 0.6; a += 1.6 / Math.max(d, 2)) stamp(b.x + Math.sin(b.yaw + a) * d, b.z + Math.cos(b.yaw + a) * d, 1 - sm(30, 48, d) * 0.6);
  for (const p of [...pads, ...plots]) { const cs = Math.cos(p.yaw), sn = Math.sin(p.yaw); for (let a = -p.hw - 3; a <= p.hw + 3; a += 1) for (let b = -p.hd - 3; b <= p.hd + 3; b += 1) stamp(p.x + a * cs + b * sn, p.z - a * sn + b * cs, 1); }

  const r = v => Math.round(v * 100) / 100, P = a => a.map(p => p.map(r));
  const pad = p => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, typeof v === 'number' ? r(v) : v]));
  return {
    roads: [{ name: 'Nainital Road', w: RHW * 2, pts: P(r1) }, { name: 'Sankri Road', w: RHW * 2, pts: P(r2) }, { name: 'Meghtal Road', w: RHW3 * 2, pts: P(r3), mall: iMall }, ...small.map(s => ({ name: s.id + ' Road', w: RHWS * 2, pts: P(s.pts), street: s.at, town: s.id, traffic: true }))],
    plots: plots.map(pad), pads: pads.map(pad), benches: benches.map(pad), treks: treks.map(t => ({ ...t, pts: P(t.pts) })), paths: paths.map(P), fields: fields.map(f => ({ ...f, step: STEP })), BUILT,
  };
}
