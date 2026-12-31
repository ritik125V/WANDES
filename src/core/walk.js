// Every frame three.js goes through all the things of the scene, thirteen thousand of them, and works out again where each is, also those
// that are hidden, and the parts of jeeps that stand still. This goes past them: a hidden thing is not looked at until it is shown, nor one
// marked `asleep` (jeeps.js: it stands there, and you are not near). When it is looked at again, all in it is worked out anew.
import * as THREE from 'three';
const plain = THREE.Object3D.prototype.updateMatrixWorld;
function go(o, force) {
  if (!o.visible || o.asleep) { if (force || !o.passed) o.passed = true; return; }
  if (o.passed) { o.passed = false; force = true; }
  if (o.updateMatrixWorld !== plain) { o.updateMatrixWorld(force); return; }   // (skins, cameras: their own way, with all in them)
  if (o.matrixAutoUpdate) o.updateMatrix();
  if (o.matrixWorldNeedsUpdate || force) { if (o.matrixWorldAutoUpdate) { if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); else o.matrixWorld.copy(o.matrix); } o.matrixWorldNeedsUpdate = false; force = true; }
  for (const c of o.children) go(c, force);
}
export function quickWalk(scene) { scene.updateMatrixWorld = function (force) { if (this.matrixAutoUpdate) this.updateMatrix(); if (this.matrixWorldNeedsUpdate || force) { this.matrixWorld.copy(this.matrix); this.matrixWorldNeedsUpdate = false; force = true; } for (const c of this.children) go(c, force); }; }
