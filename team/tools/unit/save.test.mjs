import test from 'node:test'; import assert from 'node:assert/strict';
import * as S from '../../../src/core/save.js'; import { on, once, emit, listeners } from '../../../src/core/events.js';
import { modeOf, stepMode, can } from '../../../src/player/modes.js';
console.warn = () => { };   // (one part is broken on purpose)
let purse = { money: 420, bag: ['Tea'] }, pos = { x: 1.5, z: -3 };
S.part('purse', { get: () => purse, set: v => { purse = v; } }); S.part('pos', { get: () => pos, set: v => { pos = v; } });
S.part('broken', { get: () => { throw new Error('no'); }, set: () => { } });
test('comes back as it was', () => { const r = JSON.parse(JSON.stringify(S.pack(5))); purse = null; pos = null; const w = console.warn; console.warn = () => { }; S.apply(S.unpack(r)); console.warn = w; assert.deepEqual([purse, pos], [{ money: 420, bag: ['Tea'] }, { x: 1.5, z: -3 }]); });
test('a half-written or changed record is not used; the older whole one is', () => { const a = S.pack(1), b = S.pack(2); b.body = b.body.slice(0, -5); assert.equal(S.unpack(b), null); assert.equal(S.newest([b, a, null]).at, 1); });
test('a save from a later game is left alone', () => assert.equal(S.unpack({ ...S.pack(1), v: S.VERSION + 1 }), null));
test('one part that fails to load does not lose the others', () => { S.part('bad', { get: () => 1, set: () => { throw new Error('x'); } }); const r = S.pack(1), w = console.warn; console.warn = () => { }; pos = null; S.apply(S.unpack(r)); console.warn = w; assert.ok(purse && r); });
test('no storage at all: loading finds nothing and does not throw', async () => assert.equal(await S.load('x'), null));
test('events: a listener that throws does not stop the rest; once is once', () => { const e = console.error; console.error = () => { }; let n = 0; const stop = on('t', () => { throw new Error('x'); }); on('t', () => n++); once('t', () => n++); emit('t'); emit('t'); console.error = e; assert.equal(n, 3); stop(); assert.equal(listeners().t, 1); });
test('modes: one at a time, told once', () => { const p = {}; const seen = []; on('mode', m => seen.push(m.from + '>' + m.to)); assert.equal(modeOf(p), 'foot'); stepMode(p, 0.1); p.mount = {}; stepMode(p, 0.1); stepMode(p, 0.1); assert.ok(!can(p, 'walk')); p.mount = null; p.sit = {}; stepMode(p, 0.1); assert.deepEqual(seen, ['foot>mount', 'mount>sit']); });
