import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'; import { MeshoptSimplifier } from 'meshoptimizer';
import { weld, thin, bands } from '../../../src/core/weld.js'; await MeshoptSimplifier.ready; await null;
const flat = g => { const p = g.attributes.position, i = g.index; return Array.from({ length: i ? i.count : p.count }, (_, k) => { const v = i ? i.getX(k) : k; return Object.values(g.attributes).map(a => Array.from({ length: a.itemSize }, (_, c) => a.getComponent(v, c)).join()).join('|'); }).join('\n'); };
const boxes = () => mergeGeometries([0, 1, 2].map(k => { const g = new THREE.BoxGeometry(1, 2, 3).toNonIndexed().translate(k * 4, 0, 0); g.setAttribute('surf', new THREE.BufferAttribute(new Uint8Array(36 * 4).fill(k), 4)); return g; }));
test('weld: the same triangles from fewer corners', () => { const a = boxes(), want = flat(a.clone()), b = weld(a); assert.equal(b.attributes.position.count, 72); assert.equal(flat(b), want); });
test('thin: far fewer triangles, still within the error', () => { const g = new THREE.SphereGeometry(1, 96, 64).toNonIndexed(), n = g.attributes.position.count, b = thin(g, 0.02); assert.ok(b.index.count < n / 8, b.index.count + ' of ' + n); b.computeBoundingSphere(); assert.ok(Math.abs(b.boundingSphere.radius - 1) < 0.05); });
test('bands: every square once', () => { const s = new Set(); bands(33, (j, i) => s.add(j * 33 + i)); assert.equal(s.size, 33 * 33); });
