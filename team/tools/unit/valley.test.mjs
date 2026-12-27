// Who is armed, who is dangerous, what they stand (wits.js reads only the person); and the words Lana needs for every moment.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { LANA, HIS, CROWD, FEEL } from '../../../src/audio/lines.js'; import { SHOP_KINDS, GOODS, WANTS, NAINITAL_SHOPS, MEGHTAL_SHOPS, SANKRI_SHOPS } from '../../../src/world/shopData.js';
const src = f => readFileSync(new URL('../../../src/' + f, import.meta.url), 'utf8');
test('Lana has words for every moment the game asks for', () => {
  const t = src('world/together.js'), asked = [...t.matchAll(/say\('(\w+)'/g), ...t.matchAll(/ask\('\w+', '(\w+)'/g)].map(m => m[1]), have = new Set(LANA.map(l => l[0])); for (const k of asked) assert.ok(have.has(k), k);
  for (const [, k] of t.matchAll(/ask\('(\w+)'/g)) assert.ok(HIS[k], 'his ' + k); assert.ok(LANA.length > 3 * Object.keys(HIS).length, 'she says more than he does');
});
test('every shout has words and a feeling', () => { const t = src('world/people.js') + src('world/revenge.js'); for (const k of ['scream', 'murder', 'killed', 'run', 'inside', 'hit', 'leg', 'agony', 'warn', 'blood', 'pay', 'found', 'forthem']) { assert.ok(CROWD.adult[k], k); assert.ok(FEEL[k], 'feel ' + k); assert.ok(t.includes(`'${k}'`), 'used ' + k); } });
test('what is hunted can be sold in every town; barber, outfitter, butcher and baker are there', () => {
  const all = [...NAINITAL_SHOPS, ...MEGHTAL_SHOPS, ...SANKRI_SHOPS]; for (const k of ['barber', 'tailor', 'butcher', 'bakery']) assert.ok(all.includes(k), k); for (const k of all) assert.ok(SHOP_KINDS[k], k);
  for (const L of [NAINITAL_SHOPS, MEGHTAL_SHOPS, SANKRI_SHOPS]) assert.ok(L.some(k => WANTS.meat[k]), 'meat: ' + L); for (const n of Object.keys(GOODS)) assert.ok(GOODS[n] > 0); const t = src('player/bag.js'); for (const n of Object.keys(GOODS)) assert.ok(t.includes(`'${n}'`), n);
});
