// What a wound leaves: a red mark on whoever was hit, where they were hit; spots on the ground behind them; and under one who
// has died, a pool that spreads for a while. It stays till the next morning, when the dead have been taken away.
import * as THREE from 'three';
import { hAt } from './data.js';
import { townFloor } from './town.js';
import { rng } from '../core/math.js';

const MAX = 70, ground = [], growing = []; let scene = null, mat = null, spots = null, skin = null, flat = null, gi = 0;
const _n = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, 1), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), ray = new THREE.Raycaster();
// one splash: a ragged pool, or a scatter of drops thrown one way
function splash(seed, drops) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), R = rng(seed); g.fillStyle = '#fff'; const dot = (x, y, r) => { g.beginPath(); g.ellipse(x, y, r, r * (0.7 + R() * 0.3), R() * 3, 0, 7); g.fill(); };
  if (!drops) { for (let i = 0; i < 26; i++) { const a = R() * 6.283, d = Math.sqrt(R()) * 34; dot(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 13 + R() * 9); } for (let i = 0; i < 9; i++) { const a = R() * 6.283, d = 46 + R() * 12; dot(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 1.5 + R() * 3); } }
  else { dot(64, 40, 11); for (let i = 0; i < 34; i++) { const k = R(), a = (R() - 0.5) * (0.35 + k * 0.9); dot(64 + Math.sin(a) * k * 88, 38 + Math.cos(a) * k * 82, (1 - k * 0.7) * (1 + R() * 5)); } }
  const t = new THREE.CanvasTexture(c); return t;
}
export function buildBlood(sc, csm) {
  scene = sc; const make = (map, o = {}) => { const m = new THREE.MeshStandardMaterial({ color: '#5e0505', roughness: 0.32, metalness: 0, transparent: true, alphaMap: map, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide, ...o }); csm?.setupMaterial(m); return m; };
  mat = [1, 2, 3].map(i => make(splash(i, false))); spots = [4, 5].map(i => make(splash(i, true))); skin = make(splash(6, false), { color: '#6d0707', roughness: 0.6 });
  flat = new THREE.PlaneGeometry(1, 1, 6, 6);
}
const floor = (x, z, y) => Math.max(hAt(x, z), townFloor(x, z, y + 0.5) ?? -1e9);
/** a mark on the ground at x, z (y: about how high), size across, turned to yaw; laid over the shape of the ground */
function lay(m, x, z, y, size, yaw = Math.random() * 6.283) {
  let o = ground[gi % MAX]; if (!o) { o = ground[gi % MAX] = new THREE.Mesh(flat.clone(), m); o.name = 'blood'; o.receiveShadow = true; o.renderOrder = 2; scene.add(o); } gi++; const i = growing.indexOf(growing.find(q => q.o === o)); if (i >= 0) growing.splice(i, 1);
  o.material = m; o.visible = true; o.position.set(x, floor(x, z, y), z); o.userData = { x, z, y, yaw }; shape(o, size); return o;
}
function shape(o, size) { const { x, z, y, yaw } = o.userData, P = o.geometry.attributes.position, F = flat.attributes.position, c = Math.cos(yaw), s = Math.sin(yaw), y0 = o.position.y; for (let i = 0; i < P.count; i++) { const u = F.getX(i) * size, v = -F.getY(i) * size, px = u * c + v * s, pz = -u * s + v * c, h = floor(x + px, z + pz, y); P.setXYZ(i, px, (Math.abs(h - y0) < 0.6 ? h - y0 : 0) + 0.018, pz); } P.needsUpdate = true; o.geometry.computeVertexNormals(); o.geometry.computeBoundingSphere(); }

/** hit by a bullet that came from o along d (a unit vector): a mark on the clothes there, and spots thrown on behind */
export function bleed(m, o, d) {
  if (!scene || !m.body) return; const root = m.body.root; root.updateMatrixWorld(true); ray.set(o, d); ray.far = 900; const body = [], hits = []; root.traverse(q => { if (q.isSkinnedMesh && q.visible) body.push(q); });
  for (const q of body) { q.boundingSphere = null; q.computeBoundingSphere(); q.raycast(ray, hits); } hits.sort((a, b) => a.distance - b.distance); const h = hits[0];
  if (h?.face) {   // (kept by the bone that carries most of the skin there, so it goes with them as they fall)
    const g = h.object.geometry, ix = g.attributes.skinIndex, w = g.attributes.skinWeight, v = h.face.a, k = [0, 1, 2, 3].reduce((b, i) => w.getComponent(v, i) > w.getComponent(v, b) ? i : b, 0), bone = h.object.skeleton.bones[ix.getComponent(v, k)];
    if (bone) for (let i = 0; i < 2; i++) { const e = new THREE.Mesh(flat, skin), size = i ? 0.09 : 0.17; e.name = 'blood'; e.renderOrder = 2; _n.copy(d).negate(); _q.setFromUnitVectors(_z, _n).multiply(new THREE.Quaternion().setFromAxisAngle(_z, Math.random() * 6)); _p.copy(h.point).addScaledVector(_n, 0.012 + i * 0.004); if (i) { _p.y -= 0.07; _s.set(size * 0.7, size * 1.7, 1); _q.setFromUnitVectors(_z, _n); } else _s.set(size, size, 1); _m.compose(_p, _q, _s); bone.updateWorldMatrix(true, false); _m.premultiply(new THREE.Matrix4().copy(bone.matrixWorld).invert()); _m.decompose(e.position, e.quaternion, e.scale); bone.add(e); (m.marks ||= []).push(e); }
    while (m.marks?.length > 10) m.marks.shift().removeFromParent();
  }
  const yaw = Math.atan2(d.x, d.z); lay(spots[gi % 2], m.pos.x + d.x * 0.75, m.pos.z + d.z * 0.75, m.pos.y, 1.0 + Math.random() * 0.5, yaw); return h?.point;
}
/** under one who lies dead: where the middle of the body has come to rest */
export function pool(m) {
  let hip = null; m.body?.root.traverse(o => { if (!hip && o.isBone && /pelvis|hips?$|spine$/i.test(o.name)) hip = o; }); const p = hip ? hip.getWorldPosition(_p) : m.pos; const x = p.x, z = p.z;
  growing.push({ o: lay(mat[gi % 3], x, z, m.pos.y, 0.25), t: 0, size: 1.15 + Math.random() * 0.4 }); m.pool = { x, z };
}
export function bloodTick(dt) { for (let i = growing.length - 1; i >= 0; i--) { const g = growing[i], t0 = g.t; g.t += dt; if (Math.floor(g.t * 8) !== Math.floor(t0 * 8)) shape(g.o, 0.25 + (g.size - 0.25) * Math.sqrt(Math.min(1, g.t / 14))); if (g.t > 14) growing.splice(i, 1); } }
/** nothing left on someone (their body goes back to be worn by another) */
export function wash(m) { for (const e of m.marks || []) e.removeFromParent(); m.marks = null; }
/** the morning after */
export function washGround() { for (const o of ground) o.visible = false; growing.length = 0; }
export const bloodSeen = () => ground.filter(o => o.visible).length;
