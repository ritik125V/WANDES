import test from 'node:test'; import assert from 'node:assert/strict';
import { CSMShader } from 'three/addons/csm/CSMShader.js';
const before = CSMShader.lights_fragment_begin; await import('../../../src/core/lights.js'); const s = CSMShader.lights_fragment_begin;
test('dark lamps are skipped in the shader three.js ships', () => {
  assert.notEqual(s, before); assert.match(s, /if \( pointLight\.color\.r/); assert.match(s, /if \( spotLight\.color\.r/);
  const count = (t, c) => t.split(c).length; assert.equal(count(s, '{'), count(s, '}')); assert.equal(count(s, 'RE_Direct('), count(before, 'RE_Direct('));
});
test('the preprocessor lines stay whole and on their own lines', () => { for (const l of s.split('\n')) if (l.includes('#')) assert.match(l, /^\s*(\/\/|#)|\/\//); });
