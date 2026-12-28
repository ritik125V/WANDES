// The way from one place in a town to another. Every town lies along one road, so it is: out to the road, along it on one's own
// side, and off it again to the place. Pure, tested.
/** road: [[x, z, ..], ..]; the nearest point of it: { i, x, z, d } (on the line, not only its corners) */
export function onRoad(road, x, z) {
  let best = { i: 0, x: road[0][0], z: road[0][1], d: 1e9 };
  for (let i = 0; i < road.length - 1; i++) {
    const [ax, az] = road[i], bx = road[i + 1][0] - ax, bz = road[i + 1][1] - az, k = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1))), px = ax + bx * k, pz = az + bz * k, d = Math.hypot(px - x, pz - z);
    if (d < best.d) best = { i: i + k, x: px, z: pz, d };
  }
  return best;
}
/** points to walk through from a to b ({ x, z }), `side` metres off the middle of the road, to the left of the way they go */
export function wayTo(road, a, b, side = 2.4) {
  if (Math.hypot(a.x - b.x, a.z - b.z) < 9) return [[b.x, b.z]];   // (next door)
  const A = onRoad(road, a.x, a.z), B = onRoad(road, b.x, b.z), dir = B.i >= A.i ? 1 : -1, out = [];
  const put = i => { const k = Math.min(road.length - 2, Math.floor(i)), f = i - k, [ax, az] = road[k], [bx, bz] = road[k + 1], l = Math.hypot(bx - ax, bz - az) || 1, tx = (bx - ax) / l * dir, tz = (bz - az) / l * dir; out.push([ax + (bx - ax) * f + tz * side, az + (bz - az) * f - tx * side]); };
  put(A.i); for (let i = dir > 0 ? Math.floor(A.i) + 1 : Math.ceil(A.i) - 1; dir > 0 ? i < B.i : i > B.i; i += dir) put(i); put(B.i); out.push([b.x, b.z]); return out;
}
export const wayLength = (a, pts) => pts.reduce((s, p) => { const l = Math.hypot(p[0] - s.x, p[1] - s.z); return { x: p[0], z: p[1], l: s.l + l }; }, { x: a.x, z: a.z, l: 0 }).l;
/** the cheapest way over a grid (`cell` metres) from [x, z] to the first point goal(x, z) says yes to. step(x0, z0, x1, z1): what that
    step costs beyond its length, Infinity if there is no going there. As few points as will do; null if there is no way within `reach` */
export function findWay([x0, z0], goal, step, { cell = 1, reach = 60 } = {}) {
  const R = Math.ceil(reach / cell), N = 2 * R + 1, best = new Float64Array(N * N).fill(Infinity), from = new Int32Array(N * N).fill(-1), shut = new Uint8Array(N * N), open = [], X = i => x0 + ((i % N) - R) * cell, Z = i => z0 + ((i / N | 0) - R) * cell;
  const push = (i, c) => { open.push([c, i]); let k = open.length - 1; while (k && open[(k - 1) >> 1][0] > open[k][0]) { const p = (k - 1) >> 1; [open[p], open[k]] = [open[k], open[p]]; k = p; } };
  const pop = () => { const top = open[0], e = open.pop(); if (open.length) { open[0] = e; let k = 0; for (;;) { let c = 2 * k + 1; if (c >= open.length) break; if (c + 1 < open.length && open[c + 1][0] < open[c][0]) c++; if (open[c][0] >= open[k][0]) break; [open[c], open[k]] = [open[k], open[c]]; k = c; } } return top; };
  const s = R * N + R; best[s] = 0; push(s, 0); let end = -1;
  while (open.length) {
    const [c, i] = pop(); if (shut[i]) continue; shut[i] = 1; if (goal(X(i), Z(i))) { end = i; break; } const a = i % N, b = i / N | 0;
    for (let da = -1; da <= 1; da++) for (let db = -1; db <= 1; db++) { if (!da && !db || a + da < 0 || b + db < 0 || a + da >= N || b + db >= N) continue; const j = (b + db) * N + a + da; if (shut[j]) continue; const n = c + Math.hypot(da, db) * cell + step(X(i), Z(i), X(j), Z(j)); if (n < best[j]) { best[j] = n; from[j] = i; push(j, n); } }
  }
  if (end < 0) return null; const L = []; for (let i = end; i >= 0; i = from[i]) L.push([X(i), Z(i)]); L.reverse();
  // (straight on past the points that are not needed)
  const straight = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (cell / 2)); for (let k = 0; k < n; k++) { const p = k / n, q = (k + 1) / n; if (step(a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p, a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q) > 0.01) return false; } return true; };
  const out = [L[0]]; for (let i = 0; i < L.length - 1;) { let j = Math.min(L.length - 1, i + 14); while (j > i + 1 && !straight(L[i], L[j])) j--; out.push(L[j]); i = j; } return out;
}
