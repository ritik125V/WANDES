// What the game calls things (src/world/names.js): every shown name is the made-up country's; the ids may stay old.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLACES, PEOPLE_NAMES, CROWD_NAMES, TOWNS_FAR, place, person, named, namedAll, money, thing, OLD_THINGS } from '../../../src/world/names.js';
import { SHOP_KINDS } from '../../../src/world/shopData.js';
import * as chapter from '../../../src/story/chapter1.js';
const OLD = /Nainital|Sankri|Meghtal|Megh Tal|Naini|Kedarkantha|Naina|Kosi|Deodar|Bugyal|Himalay|Uttarakhand|Raghav|Sudha|Suraj|Bhairav|Chintu|\bKaka\b|\bTara\b|₹|\bRs\b|[Rr]upee|\bchai\b|\btapri\b|\bdhaba\b|Namaste|[Tt]emple|mandir/;
const strings = (o, out = []) => { if (typeof o === 'string') out.push(o); else if (typeof o === 'function') { for (const f of [{}, { threat: true }]) try { strings(o(f), out); } catch { } } else if (o && typeof o === 'object') for (const v of Object.values(o)) strings(v, out); return out; };
test('no shown name is an old one', () => { for (const s of strings([PLACES, PEOPLE_NAMES, CROWD_NAMES, TOWNS_FAR])) assert.doesNotMatch(s, OLD, s); });
test('ids that have no entry come back unchanged, so nothing is ever blank', () => { assert.equal(place('Somewhere Else'), 'Somewhere Else'); assert.equal(person('nobody-0'), 'nobody-0'); });
test('braces are filled in, whole objects too, and none is left', () => { assert.equal(named('The {Sankri} road'), `The ${place('Sankri')} road`); assert.deepEqual(namedAll({ a: ['{raghav}'] }), { a: [person('raghav')] }); });
test('shops: every name and thing sold is new; money is crowns', () => { for (const k of Object.values(SHOP_KINDS)) for (const s of strings([k.name, k.sub, k.items ?? k.goods ?? []])) assert.doesNotMatch(s, OLD, s); assert.match(money(3), /crown/); });
test('a bag saved before the names changed shows the new ones', () => { for (const k of Object.keys(OLD_THINGS)) assert.doesNotMatch(thing(k), OLD); });
test('the chapter: ids as they were, nothing old and no brace in what is read or said', () => {
  const ch = chapter.default || Object.values(chapter)[0]; assert.ok(ch.people.raghav && ch.people.sudha, 'ids kept'); for (const p of Object.values(ch.people)) assert.doesNotMatch(p.name, OLD);
  for (const g of Object.values(ch.talks)) for (const n of Object.values(g)) for (const s of strings([n.text, (n.choices || []).map(c => c.text)])) { assert.doesNotMatch(s, OLD, s); assert.doesNotMatch(s, /[{}]/, s); }
});
