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

/* The same for the drawing. three.js goes down the whole tree for the view and again for each shadow map: 5,700 things in the town, of which 1,300 are
   ever drawn (the rest are bones, groups, and parts a far copy stands in for). Here the tree is gone through once a frame, and what can be drawn is
   handed to it as one flat list; the tree is put back as it was when the picture is done. */
const flat = [], held = [], heldKids = [], NONE = [];
function gather(o) {
  if (!o.visible) return; const kids = o.children;
  if (o.isGroup && o.renderOrder) { flat.push(o); return; }   // (a group with a place of its own in the order, the far mountains: kept whole)
  if (o.layers.mask !== 0 && (o.isMesh || o.isLight || o.isPoints || o.isLine || o.isSprite)) { flat.push(o); if (kids.length) { held.push(o); heldKids.push(kids); } }
  for (let i = 0; i < kids.length; i++) gather(kids[i]);
}
export function flatRender(renderer, scene) {
  const draw = renderer.render; let busy = false;
  renderer.render = function (s, camera) {
    if (s !== scene || busy) return draw.call(renderer, s, camera);
    const kids = scene.children, auto = scene.matrixWorldAutoUpdate; if (auto) scene.updateMatrixWorld();
    flat.length = held.length = heldKids.length = 0; for (let i = 0; i < kids.length; i++) gather(kids[i]);
    busy = true; scene.matrixWorldAutoUpdate = false; scene.children = flat; for (const o of held) o.children = NONE;
    try { draw.call(renderer, s, camera); } finally { for (let i = 0; i < held.length; i++) held[i].children = heldKids[i]; scene.children = kids; scene.matrixWorldAutoUpdate = auto; busy = false; }
  };
}
