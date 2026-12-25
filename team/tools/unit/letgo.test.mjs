import test from 'node:test'; import assert from 'node:assert/strict';
import * as THREE from 'three';
import { freeAll, sweep } from '../../../src/core/letgo.js';
globalThis.HTMLCanvasElement ||= class { };
test('leaving: meshes, instances, maps and pictures are all let go of, shared ones once', () => {
  let closed = 0; const pic = { width: 8, height: 8, close() { closed++; } }, scene = new THREE.Scene(), g = new THREE.SphereGeometry(1, 64, 64), t = new THREE.Texture(pic), d = new THREE.DataTexture(new Uint8Array(64 * 64 * 4), 64, 64);
  scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t })), new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, alphaMap: d })), new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ uniforms: { a: { value: d } } }), 200));
  const n = freeAll([scene]); assert.equal(closed, 1); assert.ok(n > 100000); assert.equal(g.attributes.position.array.length, 0); assert.equal(d.image.data.length, 0); assert.equal(freeAll([scene]), 0);
});
test('starting: nothing is done when nothing was left behind', async () => { let waits = 0; assert.equal(await sweep(false, () => 40 * 1048576, async () => { waits++; }), 0); assert.equal(waits, 0); });
test('starting: gives up after a few tries, and stops as soon as it has worked', async () => {
  let w = 0; await sweep(false, () => 500 * 1048576, async () => { w++; }); assert.equal(w, 4); w = 0; assert.ok(await sweep(false, () => (w ? 100 : 500) * 1048576, async () => { w++; }) > 0); assert.equal(w, 1);
});
test('built: only after a reload', async () => { let w = 0; const go = l => sweep(true, () => 500 * 1048576, async () => { w++; }, () => l); await go(false); assert.equal(w, 0); await go(true); assert.equal(w, 6); });
