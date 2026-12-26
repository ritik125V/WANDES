import test from 'node:test';
import assert from 'node:assert/strict';
import { share, mine, claim, yields, follow } from '../../../src/core/share.js';

test('alone, everything is yours, and claiming changes nothing', () => { const e = { nid: 1 }; share.on = false; assert.ok(mine(e)); claim(e); assert.equal(e.own, undefined); });
test('in a room a thing has one owner, and all agree whose it is, whatever the order of the words', () => {
  share.on = true; share.me = 'c'; const e = { nid: 1, own: 'a', claim: 0 }; assert.ok(!mine(e)); assert.ok(mine({ own: 'a' }), 'without a name it is nobody else\'s business');
  claim(e); assert.ok(mine(e)); assert.equal(e.claim, 1); claim(e); assert.equal(e.claim, 1, 'not counted twice');
  assert.ok(!yields(e, 'a', 0, 0), 'an older word is not believed'); assert.ok(yields(e, 'b', 1, 0), 'of two at once, the first by name'); assert.ok(!yields(e, 'd', 1, 0)); assert.ok(yields(e, 'd', 2, 1)); assert.equal(e.hold, 1);
  const words = [['a', 3], ['b', 5], ['d', 5], ['c', 4]], ends = new Set(); for (const o of [[0, 1, 2, 3], [3, 2, 1, 0], [2, 0, 3, 1], [1, 3, 0, 2]]) { const q = { nid: 2, own: 'a', claim: 0 }; for (const i of o) yields(q, ...words[i], 0); ends.add(q.own + q.claim); } assert.deepEqual([...ends], ['b5']);
  share.on = false;
});
test('one that another moves is walked to where it is, and set there if far', () => {
  share.now = 10; const m = { pos: { x: 0, y: 0, z: 0 }, yaw: 0, net: { x: 2, y: 1, z: 0, yaw: 0.5, sp: 0, at: 10 } }; follow(m, 1 / 60); assert.ok(m.pos.x > 0.1 && m.pos.x < 1); for (let i = 0; i < 90; i++) follow(m, 1 / 60); assert.ok(Math.abs(m.pos.x - 2) < 0.01 && Math.abs(m.yaw - 0.5) < 0.01);
  m.net.x = 50; follow(m, 1 / 60); assert.equal(m.pos.x, 50);
});
