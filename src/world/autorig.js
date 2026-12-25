// Rigging and moving a still model of a four-legged animal, all in code.
// The model is measured (where its feet stand, how high its belly and back are, where the neck and
// head reach), a skeleton is placed inside it (hips, spine, chest, neck, head, and three bones in
// each leg), every vertex is bound to the bones near it, and gaits are made procedurally:
// a four-beat walk, a trot on diagonal pairs and a canter or gallop, with the body rising and
// rocking over them, the head nodding, and the neck reaching down to graze.
import { shareLods } from '../core/lodmesh.js';
import * as THREE from 'three';

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const LEGS = ['FL', 'FR', 'HL', 'HR'];
// order of bones in the skeleton
const B = { root: 0, hips: 1, spine: 2, chest: 3, neck: 4, head: 5 };
LEGS.forEach((l, i) => { B[l + '1'] = 6 + i * 3; B[l + '2'] = 7 + i * 3; B[l + '3'] = 8 + i * 3; });
const PARENT = [-1, 0, 1, 2, 3, 4];
LEGS.forEach(l => PARENT.push(l[0] === 'F' ? B.chest : B.hips, B[l + '1'], B[l + '2']));

// gltfScene: a loaded model; length: its nose-to-tail length in metres. Returns a rig to make
// instances from: the skinned geometry, its material, the joints' rest positions, measurements
export function rigQuadruped(gltfScene, length) {
  // one geometry, in the model's own space, as plain floats
  let mesh = null; gltfScene.updateMatrixWorld(true); gltfScene.traverse(o => { if (o.isMesh && !mesh) mesh = o; });
  const src = mesh.geometry, n = src.attributes.position.count, g = new THREE.BufferGeometry();
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(src.attributes.position, i).applyMatrix4(mesh.matrixWorld); P.set([v.x, v.y, v.z], i * 3);
    v.fromBufferAttribute(src.attributes.normal, i).applyMatrix3(nm).normalize(); N.set([v.x, v.y, v.z], i * 3);
  }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  if (src.attributes.uv) g.setAttribute('uv', src.attributes.uv.clone());
  if (src.index) g.setIndex(src.index.clone());
  shareLods(src, g);
  // feet on the ground at y = 0, centred, nose toward +z, scaled to its real length
  g.computeBoundingBox(); let bb = g.boundingBox;
  const longX = bb.max.x - bb.min.x > bb.max.z - bb.min.z;
  if (longX) g.rotateY(-Math.PI / 2);
  g.computeBoundingBox(); bb = g.boundingBox;
  g.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
  g.computeBoundingBox(); bb = g.boundingBox;
  // the head has far more of the mesh than the tail: if the back end is the busier, turn round
  let fr = 0, bk = 0; const L0 = bb.max.z - bb.min.z;
  for (let i = 0; i < n; i++) { const z = P[i * 3 + 2]; if (z > bb.max.z - 0.15 * L0) fr++; else if (z < bb.min.z + 0.15 * L0) bk++; }
  if (bk > fr) { g.rotateY(Math.PI); g.computeBoundingBox(); bb = g.boundingBox; }
  const s = length / (bb.max.z - bb.min.z); g.scale(s, s, s); g.computeBoundingBox(); g.computeBoundingSphere(); bb = g.boundingBox;
  const H = bb.max.y, W = bb.max.x - bb.min.x, zmin = bb.min.z, zmax = bb.max.z, Lz = zmax - zmin;
  const X = i => P[i * 3], Y = i => P[i * 3 + 1], Z = i => P[i * 3 + 2];

  // the four feet: what stands lowest, split front/back and left/right
  const low = []; for (let i = 0; i < n; i++) if (Y(i) < 0.08 * H) low.push(i);
  let zs = 0; for (const i of low) zs += Z(i); zs /= low.length;
  const feet = {};
  for (const l of LEGS) {
    const pick = low.filter(i => (l[0] === 'F' ? Z(i) > zs : Z(i) <= zs) && (l[1] === 'L' ? X(i) > 0 : X(i) <= 0));
    let cx = 0, cz = 0; for (const i of pick) { cx += X(i); cz += Z(i); } cx /= pick.length || 1; cz /= pick.length || 1;
    const ds = pick.map(i => Math.hypot(X(i) - cx, Z(i) - cz)).sort((a, b) => a - b);
    feet[l] = { x: cx, z: cz, r: Math.max(0.02 * H, ds[Math.floor(ds.length * 0.9)] || 0.03) };
  }
  const zHip = (feet.HL.z + feet.HR.z) / 2, zChest = (feet.FL.z + feet.FR.z) / 2;
  // belly and back between the legs, along the middle
  let belly = Infinity, top = 0;
  for (let i = 0; i < n; i++) if (Math.abs(X(i)) < 0.12 * W && Z(i) > zHip + 0.1 * Lz && Z(i) < zChest - 0.1 * Lz) { belly = Math.min(belly, Y(i)); top = Math.max(top, Y(i)); }
  if (!isFinite(belly)) { belly = 0.45 * H; top = 0.8 * H; }
  const spineY = belly + 0.6 * (top - belly), fl = zmax - zChest;
  // neck and head: the mean height of the mesh at points along the front
  const meanY = (z0, z1) => { let sy = 0, c = 0; for (let i = 0; i < n; i++) if (Z(i) > z0 && Z(i) < z1 && Y(i) > belly) { sy += Y(i); c++; } return c ? sy / c : spineY; };
  const nb = new THREE.Vector3(0, spineY + 0.35 * (top - spineY), zChest + 0.12 * fl);
  const hp = new THREE.Vector3(0, meanY(zChest + 0.55 * fl, zChest + 0.7 * fl), zChest + 0.62 * fl);
  const tip = new THREE.Vector3(0, meanY(zmax - 0.08 * fl, zmax + 1), zmax);
  // joints, in model space
  const J = [];
  J[B.root] = new THREE.Vector3(0, 0, (zHip + zChest) / 2);
  J[B.hips] = new THREE.Vector3(0, spineY, zHip);
  J[B.spine] = new THREE.Vector3(0, spineY, (zHip + zChest) / 2);
  J[B.chest] = new THREE.Vector3(0, spineY, zChest);
  J[B.neck] = nb; J[B.head] = hp;
  const upY = belly + 0.35 * (spineY - belly), legLen = upY;
  const midY = l => (l[0] === 'F' ? 0.52 : 0.46) * belly, lowY = 0.13 * belly;
  for (const l of LEGS) { const f = feet[l]; J[B[l + '1']] = new THREE.Vector3(f.x, upY, f.z); J[B[l + '2']] = new THREE.Vector3(f.x, midY(l), f.z); J[B[l + '3']] = new THREE.Vector3(f.x, lowY, f.z); }

  // binding: legs below the belly follow their leg's bones; the rest follows the spine by its
  // place along the body, and the neck and head toward the front
  const SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4), w = new Float32Array(J.length);
  const nh = hp.clone().sub(nb), nhL = nh.length(), ht = tip.clone().sub(hp), htL = ht.length(), bz = 0.05 * Lz;
  const hat = (z, a, b, c) => z <= b ? smooth(a, b, z) : 1 - smooth(b, c, z);
  for (let i = 0; i < n; i++) {
    w.fill(0);
    const x = X(i), y = Y(i), z = Z(i);
    // nearest leg column, and how much this vertex belongs to it
    let leg = null, ld = Infinity; for (const l of LEGS) { const d = Math.hypot(x - feet[l].x, z - feet[l].z); if (d < ld) { ld = d; leg = l; } }
    const R = feet[leg].r * (1 + 2.2 * Math.min(1, y / belly));
    const wl = (1 - smooth(belly - 0.05 * H, belly + 0.07 * H, y)) * (1 - smooth(R * 1.3, R * 2.6, ld));
    if (wl > 0) {
      const m = midY(leg), bb2 = 0.05 * H;
      const a = smooth(m - bb2, m + bb2, y), c = smooth(lowY - bb2 * 0.6, lowY + bb2 * 0.6, y);
      w[B[leg + '1']] += wl * a; w[B[leg + '2']] += wl * (1 - a) * c; w[B[leg + '3']] += wl * (1 - a) * (1 - c);
    }
    const wb = 1 - wl;
    if (wb > 0) {
      // toward the front and above the brisket, the neck and head take over
      const f = smooth(nb.z - bz, nb.z + bz, z) * smooth(belly, nb.y, y);
      const body = wb * (1 - f), front = wb * f;
      const zs2 = Math.min(Math.max(z, zHip), zChest);
      const zSp = J[B.spine].z;
      w[B.hips] += body * (z <= zHip ? 1 : 1 - smooth(zHip, zSp, zs2));
      w[B.spine] += body * (z <= zHip || z >= zChest ? 0 : hat(zs2, zHip, zSp, zChest));
      w[B.chest] += body * (z >= zChest ? 1 : smooth(zSp, zChest, zs2));
      if (front > 0) {
        // where along neck-then-head this vertex lies
        v.set(0, y, z).sub(nb); let sN = v.dot(nh) / nhL;
        let sH = 0; if (sN > nhL) { v.set(0, y, z).sub(hp); sH = Math.max(0, v.dot(ht) / htL); }
        if (sN < nhL) { const a = smooth(-0.1 * nhL, 0.25 * nhL, sN), hh = smooth(0.8 * nhL, 1.05 * nhL, sN); w[B.chest] += front * (1 - a); w[B.neck] += front * a * (1 - hh); w[B.head] += front * a * hh; }
        else w[B.head] += front * (sH > 0 || sN > nhL ? 1 : 0);
      }
    }
    // keep the four strongest
    const idx = [...w.keys()].sort((a, b) => w[b] - w[a]).slice(0, 4); let sum = 0; for (const k of idx) sum += w[k];
    if (sum < 1e-6) { SI[i * 4] = B.spine; SW[i * 4] = 1; continue; }
    idx.forEach((k, j) => { SI[i * 4 + j] = k; SW[i * 4 + j] = w[k] / sum; });
  }
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4));

  // the head can reach the grass: how far the neck must bow
  const reach = tip.clone().sub(nb), a0 = Math.atan2(reach.y, reach.z), want = Math.asin(Math.max(-1, Math.min(1, (0.06 * H - nb.y) / reach.length())));
  return { geometry: g, material: mesh.material, J, legLen, H, W, Lz, graze: Math.min(1.35, Math.max(0.4, a0 - want)) };
}

// one animal from a rig: a group holding the skinned mesh and its own skeleton
export function makeQuad(rig, material) {
  const bones = rig.J.map(() => new THREE.Bone());
  rig.J.forEach((p, i) => { const par = PARENT[i]; if (par < 0) bones[i].position.copy(p); else { bones[i].position.copy(p).sub(rig.J[par]); bones[par].add(bones[i]); } });
  const mesh = new THREE.SkinnedMesh(rig.geometry, material || rig.material);
  mesh.add(bones[0]); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones));
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = 'animals';
  const group = new THREE.Group(); group.add(mesh); group.rotation.order = 'YXZ';
  return { group, mesh, bones, rest: bones.map(b => b.position.clone()), phase: Math.random(), look: 0, lookT: 0, graze: 0, gait: [1, 0, 0, 0] };
}

// gaits: per leg FL FR HL HR, when in the cycle it leaves the ground; how much of the cycle it stands;
// swing, knee lift, stride (in leg lengths); body bob
const GAITS = {
  walk: { off: [0.25, 0.75, 0, 0.5], stance: 0.64, A: 0.28, K: 0.75, stride: 2.3, bob: 0.012, beats: 2 },
  trot: { off: [0, 0.5, 0.5, 0], stance: 0.5, A: 0.42, K: 1.0, stride: 2.9, bob: 0.03, beats: 2 },
  run: { off: [0.42, 0.55, 0, 0.12], stance: 0.36, A: 0.62, K: 1.15, stride: 4.2, bob: 0.055, beats: 1 },
};
const GN = ['walk', 'trot', 'run'];
function legSwing(G, p) {
  if (p < G.stance) return [-G.A + 2 * G.A * (p / G.stance), 0.08];                       // planted: the leg sweeps back
  const q = (p - G.stance) / (1 - G.stance), e = q * q * (3 - 2 * q);
  return [G.A - 2 * G.A * e, Math.sin(Math.PI * q)];                                         // lifted: forward, knee folded
}
// speed in m/s; walkAt/runAt: where the gaits change; graze 0..1; turn: heading change rate
export function poseQuad(rig, q, dt, speed, walkAt, runAt, graze, turn, t, write = true) {
  // which gait, smoothly
  const tw = speed < 0.08 ? [1, 0, 0, 0] : speed < walkAt ? [0, 1, 0, 0] : speed < runAt ? [0, 0, 1, 0] : [0, 0, 0, 1];
  for (let i = 0; i < 4; i++) q.gait[i] += (tw[i] - q.gait[i]) * Math.min(1, dt * 4);
  let stride = 0, gw = 0; for (let i = 0; i < 3; i++) { stride += q.gait[i + 1] * GAITS[GN[i]].stride; gw += q.gait[i + 1]; }
  stride = (gw > 0.01 ? stride / gw : 2.3) * rig.legLen;
  q.phase = (q.phase + dt * Math.max(speed, 0) / stride) % 1;
  q.graze += (graze - q.graze) * Math.min(1, dt * 1.5);
  q.lookT -= dt; if (q.lookT <= 0) { q.lookTo = (Math.random() - 0.5) * 1.2 * q.gait[0]; q.lookT = 2 + Math.random() * 5; }
  q.look += ((q.lookTo || 0) - q.look) * Math.min(1, dt * 1.2);
  if (!write) return;
  const b = q.bones, ph = q.phase;
  // legs
  for (let li = 0; li < 4; li++) {
    const l = LEGS[li], fore = l[0] === 'F';
    let up = 0, k = 0;
    for (let gi = 0; gi < 3; gi++) { const wgt = q.gait[gi + 1]; if (wgt < 0.01) continue; const G = GAITS[GN[gi]], [sw, lift] = legSwing(G, (ph + G.off[li]) % 1); up += wgt * sw; k += wgt * lift * G.K; }
    b[B[l + '1']].rotation.set(-up, 0, 0);
    b[B[l + '2']].rotation.set(fore ? k * 0.9 : -k * 0.75, 0, 0);
    b[B[l + '3']].rotation.set(fore ? k * 0.55 : k * 0.45, 0, 0);
  }
  // body: rises and falls with the beats, rocks in the canter, leans into turns
  let bob = 0, rock = 0;
  for (let gi = 0; gi < 3; gi++) { const G = GAITS[GN[gi]], wgt = q.gait[gi + 1]; bob += wgt * G.bob * Math.cos(ph * Math.PI * 2 * G.beats); if (gi === 2) rock = wgt * 0.07 * Math.sin(ph * Math.PI * 2); }
  b[B.hips].position.copy(q.rest[B.hips]); b[B.hips].position.y += bob * rig.H - q.graze * 0.01 * rig.H;
  b[B.root].rotation.set(rock, 0, Math.max(-0.08, Math.min(0.08, -turn * 0.05)));
  b[B.spine].rotation.set(0, turn * 0.12, 0); b[B.chest].rotation.set(-rock * 0.5, turn * 0.1, 0);
  // neck and head: nod with the walk, bow to graze (chewing), look about when standing
  const nod = (q.gait[1] * 0.06 + q.gait[2] * 0.035) * Math.sin(ph * Math.PI * 4) + q.gait[3] * 0.08 * Math.sin(ph * Math.PI * 2 + 1);
  b[B.neck].rotation.set(q.graze * rig.graze + nod - q.gait[3] * 0.12, turn * 0.15 + q.look * (1 - q.graze), 0);
  b[B.head].rotation.set(q.graze * (0.3 + 0.05 * Math.sin(t * 7)) + 0.03 * Math.sin(t * 0.9), q.look * 0.4, 0);
}
