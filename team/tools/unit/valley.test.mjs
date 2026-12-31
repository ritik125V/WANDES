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
test('some are well-off, never those at work, and only they are worth a gang', async () => {
  const w = src('world/wits.js'), cut = n => w.match(new RegExp(`export const ${n} = (.*?);\n`, 's'))[1], { rich, pocket } = new Function(`const hash = m => (m.seed * 7919 + 13) % 200, grown = m => !!m && !m.lent && m.role !== 'child' && !m.cast && !m.profile, fierce = m => grown(m) && (m.fierce ?? hash(m) < 3), rich = ${cut('rich')}, pocket = ${cut('pocket')}; return { rich, pocket }`)();
  const L = Array.from({ length: 1000 }, (_, seed) => ({ role: 'town', seed, fierce: false })), n = L.filter(rich).length; assert.ok(n > 150 && n < 350, n);
  for (const m of L) { const p = pocket(m); assert.ok(rich(m) ? p >= 450 && p <= 1000 : p >= 10 && p < 300, p); } assert.ok(!L.some(m => rich({ ...m, job: 'sweep' }))); assert.equal(pocket({ role: 'child', seed: 1 }), 0); assert.ok(L.every(m => pocket({ ...m, lent: true }) < 300));
});
test('every kind of shop has a sign on the map, and a room of its own', () => {
  const hud = src('ui/hud.js'), T = hud.slice(hud.indexOf('const TRADES'), hud.indexOf('function badge')), inn = src('world/shopsIn.js');
  for (const k of new Set([...NAINITAL_SHOPS, ...MEGHTAL_SHOPS, ...SANKRI_SHOPS])) { assert.ok(T.includes(`'${k}'`), 'sign: ' + k); if (k !== 'tapri') assert.ok(new RegExp(`\\b${k}\\b`).test(inn), 'room: ' + k); }
});
