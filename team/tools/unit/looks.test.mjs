// Everybody's own face and build (world/looks.js): the same each time, no two alike, and within bounds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { lookOf } from '../../../src/world/lookOf.js';

const many = (o, n = 1000) => Array.from({ length: n }, (_, seed) => lookOf({ ...o, seed }));
test('a person looks the same every time, and another does not', () => {
  assert.deepEqual(lookOf({ id: 'Male_Adult_14', seed: 5 }), lookOf({ id: 'Male_Adult_14', seed: 5 }));
  assert.equal(new Set(many({ id: 'Male_Adult_14' }).map(l => JSON.stringify(l))).size, 1000);
});
test('beards of every kind on men, none on women and children', () => {
  const n = [0, 0, 0, 0, 0]; for (const l of many({ id: 'Male_Adult_14' })) n[l.beard]++; assert.ok(n.every(k => k > 60), String(n));
  assert.ok(many({ id: 'Female_Adult_09', g: 'f' }).every(l => !l.beard)); assert.ok(many({ id: 'Male_Child_01', role: 'child' }).every(l => !l.beard && !l.lines));
});
test('nobody is a giant, a dwarf or a monster', () => {
  for (const g of ['m', 'f']) for (const l of many({ id: 'Male_Adult_14', g })) { assert.ok(l.tall > 0.9 && l.tall < 1.08); assert.ok(l.stout >= 0 && l.stout < 0.07); assert.ok(Object.values(l.shape).every(v => Math.abs(v) < 9)); assert.ok(l.skin.every(v => v > 0.45 && v < 1.25)); }
});
