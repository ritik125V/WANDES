// The day of a household, the house it lives in, and the way there (agenda.js, households.js, ways.js).
import test from 'node:test'; import assert from 'node:assert/strict';
import { agendaOf, nowOf } from '../../../src/world/agenda.js'; import { houseThem } from '../../../src/world/households.js'; import { wayTo, onRoad, wayLength } from '../../../src/world/ways.js';
const all = fn => { for (const child of [false, true]) for (let n = 0; n < 60; n++) for (let day = 1; day < 12; day++) fn({ u: (n * 0.6180339) % 1, child }, day); };
test('a day has no gaps, and ends and begins in bed', () => all((w, d) => { const A = agendaOf(w, d); assert.equal(A[0].from, 0); assert.equal(A.at(-1).to, 24); for (let i = 1; i < A.length; i++) assert.equal(A[i].from, A[i - 1].to); for (const e of A) assert.ok(e.to > e.from); for (const h of [1, 3, 23.9]) { const q = nowOf(w, d, h); assert.equal(q.place, 'home'); assert.equal(q.awake, false); } }));
test('the same whenever it is asked, and not the same every day', () => { const w = { u: 0.37 }; assert.deepEqual(agendaOf(w, 4), agendaOf(w, 4)); assert.notDeepEqual(agendaOf(w, 4), agendaOf(w, 5)); });
test('most are at work in the morning, some at the shop and at tea in a day; children at school, then at play', () => {
  let work = 0, n = 0, shop = 0, tea = 0; all((w, d) => { if (w.child) { assert.equal(nowOf(w, d, 10.5).place, 'school'); assert.equal(nowOf(w, d, 16.5).place, 'play'); return; } n++; work += nowOf(w, d, 10.5).place === 'work'; const P = agendaOf(w, d).map(e => e.place); shop += P.includes('shop'); tea += P.includes('tea'); });
  assert.ok(work / n > 0.95, work / n); assert.ok(shop / n > 0.5 && shop / n < 0.95, shop / n); assert.ok(tea / n > 0.4, tea / n);
});
test('who keeps house is in at ten, and still goes out in the day', () => { for (let n = 0; n < 40; n++) { const w = { u: (n * 0.6180339) % 1, keeps: true }; assert.ok(['home', 'yard', 'tea', 'shop'].includes(nowOf(w, 3, 10.5).place)); assert.ok(agendaOf(w, 3).some(e => e.place !== 'home')); } });
test('hard rain sends them home, a drizzle does not', () => all((w, d) => { if (!w.child) { assert.equal(nowOf(w, d, 10.5, 1).place, 'home'); assert.equal(nowOf(w, d, 10.5, 0.1).place, nowOf(w, d, 10.5).place); } }));
const homes = [...Array(6)].map((_, i) => ({ town: i < 4 ? 'A' : 'B', seed: 700 + i * 37 })), groups = [...Array(12)].map((_, nid) => ({ nid, town: nid % 3 ? 'A' : 'B', n: 1 + nid % 2, child: nid > 9, extra: nid > 7 && nid < 10 ? 1 : 0 }));
test('everybody has a house in their own town, children with somebody grown', () => { const H = houseThem(groups, homes); for (const g of groups) { assert.equal(homes[H.get(g.nid)].town, g.town); if (g.child) assert.ok(groups.some(o => !o.child && H.get(o.nid) === H.get(g.nid))); } assert.ok(new Set(groups.filter(g => g.town === 'A').map(g => H.get(g.nid))).size === 4); });
test('those only strong computers show move nobody else grown', () => { const H = houseThem(groups, homes), K = houseThem(groups.filter(g => !g.extra), homes); for (const g of groups) if (!g.extra && !g.child) assert.equal(H.get(g.nid), K.get(g.nid)); });
test('the way keeps to the road and to its own side, either way', () => {
  const road = [...Array(21)].map((_, i) => [i * 10, 0]), a = { x: 12, z: 8 }, b = { x: 163, z: -9 }, w = wayTo(road, a, b), v = wayTo(road, b, a); assert.deepEqual(w.at(-1), [163, -9]); assert.deepEqual(v.at(-1), [12, 8]);
  for (const p of w.slice(0, -1)) assert.ok(Math.abs(p[1] + 2.4) < 1e-6); for (const p of v.slice(0, -1)) assert.ok(Math.abs(p[1] - 2.4) < 1e-6); assert.ok(wayLength(a, w) < 190); assert.ok(Math.abs(onRoad(road, 55, 3).i - 5.5) < 1e-9); assert.equal(wayTo(road, a, { x: 14, z: 8 }).length, 1);
});
import { findWay } from '../../../src/world/ways.js';
test('round a wall by its gap, and none where there is none', () => {
  const wall = gap => (x, z) => z > 9.4 && z < 11.6 && !(gap && x > 6 && x < 9), step = f => (a, b, x, z) => f(x, z) ? Infinity : 0, W = findWay([0, 0], (x, z) => z >= 20, step(wall(true)));
  assert.ok(W); for (let i = 1; i < W.length; i++) for (let k = 0; k <= 1; k += 0.05) assert.ok(!wall(true)(W[i - 1][0] + (W[i][0] - W[i - 1][0]) * k, W[i - 1][1] + (W[i][1] - W[i - 1][1]) * k)); assert.ok(W.length < 7, W.length); assert.equal(findWay([0, 0], (x, z) => z >= 20, step(wall(false)), { reach: 30 }), null);
});
