// What goes into the shadow maps, and into which of them.
// - depthOnly: a shadow map is a depth picture, but three.js also paints a colour one beside it that nothing reads.
//   Not painting it lets the chip skip the shading of everything solid.
// - gate: how many of a mesh's instances are drawn, by who asks: the view, the sharp map near you, or the wide ones.
//   (three.js has one castShadow for all maps; the count is read after these hooks, so it can differ for each)
import * as THREE from 'three';

export function depthOnly(renderer) {
  THREE.Object3D.prototype.onBeforeShadow = (r, o, c, s, g, mat) => { mat.colorWrite = false; };
  const sm = renderer.shadowMap, draw = sm.render;
  sm.render = function (...a) { draw.apply(sm, a); renderer.state.buffers.color.setMask(true); };   // (or the view would not be cleared)
}
export function gate(mesh, csm, { view = m => m.userData.n, near = view, wide = near }) {
  const nearCam = csm?.lights[0]?.shadow.camera;
  mesh.onBeforeRender = () => { mesh.userData.n = mesh.count; mesh.count = view(mesh); };
  mesh.onBeforeShadow = (r, o, c, sc, g, mat) => { mat.colorWrite = false; mesh.userData.n = mesh.count; mesh.count = (sc === nearCam ? near : wide)(mesh); };
  mesh.onAfterRender = mesh.onAfterShadow = () => { mesh.count = mesh.userData.n; };
  return mesh;
}
// The order things are drawn in: those of one shader together. three.js goes by the material alone, and each time the shader changes
// all the lights and shadow maps' places are handed over again (in the town a third of the processor's time).
export function byShader(renderer) {
  const id = m => m._pid ??= renderer.properties.get(m).currentProgram?.id;
  renderer.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || (id(a.material) || 0) - (id(b.material) || 0) || a.material.id - b.material.id || a.z - b.z || a.id - b.id);
}
export const none = () => 0;
