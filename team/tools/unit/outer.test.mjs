// The country beyond the old map (world/outerLand.js, outer.js), made from the files as the game makes it.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { HALF, N, H_OFF, H_SCALE } from '../../../src/world/layout.js';
import { layOuter, outerH, outerWater, outerMask, slopeAt } from '../../../src/world/outer.js';
import { FAR_VILLAGES, FAR_STRIPS, MERE, ISLE, EDGE, OHALF, isleUV, villagePlots, offStrip, lorneAt, LORNE, lorne } from '../../../src/world/outerLand.js';
import { OUTER_ROADS, FAR_BRIDGES, LEAVES, farRoadAt, onFarRoad, gradeOld, nearestFar, farWay } from '../../../src/world/farRoads.js';
import { levelStrips } from '../../../src/world/strips.js';
import { BASE, FORT, RUNWAY, baseAt, offFort, GUARDS, BEATS, TANKS, PAVED } from '../../../src/world/baseSite.js';
const file = f => { const b = readFileSync(new URL('../../../public/assets/world/' + f, import.meta.url)); return new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const h = file('height.bin'), H0 = Float32Array.from(h, v => v / H_SCALE - H_OFF); const meta = JSON.parse(readFileSync(new URL('../../../public/assets/world/meta.json', import.meta.url))); levelStrips(H0, N, HALF); gradeOld(H0, meta.hills); layOuter(file('outer.bin'), H0);
const old = (x, z) => H0[(z + HALF) * N + x + HALF], on = (S, u, v) => [S.x + u * Math.cos(S.yaw) + v * Math.sin(S.yaw), S.z - u * Math.sin(S.yaw) + v * Math.cos(S.yaw)];
test('it meets the old map all the way round: no step at any point of its grid', () => { let w = 0; for (let q = -HALF; q <= HALF; q += 4) for (const [x, z] of [[q, HALF], [q, -HALF], [HALF, q], [-HALF, q]]) w = Math.max(w, Math.abs(outerH(x, z) - old(x, z))); assert.ok(w < 0.05, w); });
test('no hole and nothing that is not a number, out to the edge', () => { for (let z = -OHALF; z <= OHALF; z += 37) for (let x = -OHALF; x <= OHALF; x += 37) { const y = outerH(x, z); assert.ok(y > -12 && y < 700, [x, z, y]); } });
test('the lake: a kilometre and a half of open water, deep, with the island in the middle of it', () => { let n = 0; for (let z = -900; z <= 900; z += 20) for (let x = -1240; x <= 1240; x += 20) if (outerWater(MERE.x + x, MERE.z + z) > -100) n += 400; assert.ok(n > 1.4e6, n); assert.ok(outerH(MERE.x - 450, MERE.z) < MERE.lv - 6); assert.equal(outerWater(ISLE.x, ISLE.z), -1000); assert.deepEqual(isleUV(ISLE.x, ISLE.z).map(Math.abs), [0, 0]); });
test('the strips: level, dry, and nothing in the way of coming in', () => { for (const S of FAR_STRIPS) { for (let v = -S.len / 2; v <= S.len / 2; v += 5) for (const u of [-S.hw, 0, S.hw]) { const p = on(S, u, v); assert.ok(Math.abs(outerH(...p) - S.y) < 0.02, S.name); assert.equal(outerWater(...p), -1000); } for (const q of [1, -1]) for (let a = 30; a < 400; a += 10) assert.ok(outerH(...on(S, 0, q * (S.len / 2 + a))) < S.y + a * 0.14, [S.name, q, a]); for (const [, u, v] of S.planes) assert.equal(offStrip(S, ...on(S, u, v)), 0); } });
test('the villages: on level tops two to three kilometres out, their houses apart from each other and on the level', () => { for (const V of FAR_VILLAGES) { const d = Math.hypot(V.x, V.z), P = villagePlots(V); if (V.id !== 'Valeford') assert.ok(d > 2000 && d < 3150, [V.id, d]); assert.ok(d < EDGE - 100); assert.ok(P.length >= 8, [V.id, P.length]); for (const p of P) { for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const c = Math.cos(p.yaw), s = Math.sin(p.yaw), x = p.x + a * p.hw * c + b * p.hd * s, z = p.z - a * p.hw * s + b * p.hd * c; assert.ok(Math.abs(outerH(x, z) - V.y) < 0.05, [V.id, x, z]); } for (const q of P) if (q !== p) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 6.5, V.id); } } });
test('nothing grows in a street or on a strip; woods elsewhere', () => { for (const S of [...FAR_VILLAGES, ...FAR_STRIPS]) assert.equal(outerMask(S.x, S.z, 5), 0); let n = 0; for (let x = -3000; x < 3000; x += 100) for (let z = 1100; z < 3000; z += 100) if (outerMask(x, z, 5) > 120) n++; assert.ok(n > 150, n); assert.ok(slopeAt(FAR_VILLAGES[0].x, FAR_VILLAGES[0].z) < 0.01); });

const ground = (x, z) => Math.abs(x) <= HALF && Math.abs(z) <= HALF ? old(Math.round(x), Math.round(z)) : outerH(x, z), hw = V => [V.x, V.z];
test('a road to every village from the old map, never steeper than a jeep climbs, without a step', () => {
  const s = nearestFar(...LEAVES[0])[0]; for (const V of FAR_VILLAGES) { const [n, d] = nearestFar(...hw(V)); assert.ok(d < 5, V.id); const w = farWay(s, n); assert.ok(w && w.length > 100, V.id); for (let i = 1; i < w.length; i++) assert.ok(Math.hypot(w[i][0] - w[i - 1][0], w[i][1] - w[i - 1][1]) < 80, V.id); }
  for (const r of OUTER_ROADS) for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i]; assert.ok(Math.abs(b[2] - a[2]) / Math.max(1, Math.hypot(b[0] - a[0], b[1] - a[1])) < 0.2, [r.name, i, a, b]); }
});
test('the ground made to fit the roads: dry, and as high as they are, but for the river under its bridges', () => {
  let n = 0, off = 0; const bad = []; for (const r of OUTER_ROADS) for (let i = 2; i < r.pts.length - 2; i++) { const [x, z] = r.pts[i]; if (FAR_BRIDGES.some(b => Math.hypot(b.x - x, b.z - z) < b.h + 4)) continue; n++; if (Math.max(Math.abs(x), Math.abs(z)) > HALF) assert.equal(outerWater(x, z), -1000, r.name + ' ' + i); const e = Math.abs(ground(x, z) - farRoadAt(x, z).y); if (e > 0.6) { off++; bad.push([r.name, i, x | 0, z | 0, +e.toFixed(1)]); } } assert.ok(off < n * 0.012, JSON.stringify([off, n, bad.slice(0, 12)]));
});
test('no road through a house, on a strip or in the lake; a bridge wherever one meets the river', () => {
  for (const V of FAR_VILLAGES) for (const p of villagePlots(V)) assert.ok(!onFarRoad(p.x, p.z, 1), V.id); for (const S of FAR_STRIPS) for (let v = -S.len / 2; v <= S.len / 2; v += 6) assert.ok(!onFarRoad(...on(S, 0, v), 3), S.name);
  assert.ok(FAR_BRIDGES.length >= 1); for (const r of OUTER_ROADS) for (const p of r.pts) { const L = lorneAt(p[0], p[1]); if (L && L.d < LORNE.w) assert.ok(FAR_BRIDGES.some(b => Math.hypot(b.x - p[0], b.z - p[1]) < b.h + 1), r.name); }
});
test('the River Lorne runs downhill all the way to the lake', () => { for (let i = 1; i < lorne.length; i++) assert.ok(lorne[i][2] <= lorne[i - 1][2] + 0.05, i); assert.ok(Math.abs(lorne.at(-1)[2] - MERE.lv) < 0.5); });

test('the army\u2019s base: far from everybody, flat within its wall, dry, a runway with nothing before it, and a road to its gate', () => {
  for (const V of FAR_VILLAGES) assert.ok(Math.hypot(V.x - BASE.x, V.z - BASE.z) > 1100, V.id); for (const r of OUTER_ROADS) if (r.name !== 'Ironmoor Road') for (const p of r.pts) assert.ok(offFort(p[0], p[1]) > 600, r.name);
  for (let u = FORT.u0 - 4; u <= FORT.u1 + 4; u += 8) for (let v = FORT.v0 - 4; v <= FORT.v1 + 4; v += 8) { const [x, z] = baseAt(u, v); assert.ok(Math.abs(outerH(x, z) - BASE.y) < 0.02, [u, v, outerH(x, z)]); assert.equal(outerWater(x, z), -1000); }
  for (const e of [1, -1]) for (let a = 210; a < 640; a += 10) { const [x, z] = baseAt(-70, e * a); assert.ok(outerH(x, z) < BASE.y + 4 + (a - 200) * 0.09, [e, a, outerH(x, z)]); }
  const R = OUTER_ROADS.find(r => r.name === 'Ironmoor Road'); assert.ok(R, 'the road'); const e = R.pts.at(-1), g = baseAt(FORT.gu, FORT.v1 + 16); assert.ok(Math.hypot(e[0] - g[0], e[1] - g[1]) < 6); assert.ok(farWay(nearestFar(...LEAVES[0])[0], nearestFar(...g)[0]));
  for (const [u, v] of [...GUARDS, ...BEATS.flat(), ...TANKS]) assert.ok(Math.abs(u) < FORT.u1 && Math.abs(v) < FORT.v1 + 6, [u, v]);
});
