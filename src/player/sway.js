// What hangs from a body and swings: the skirts of a coat, a shawl, long hair, a satchel. Chains of bones moved by a small
// spring model after the body is posed: weight, inertia, wind, a pull back to where the body carries them, and the legs,
// neck and shoulders as round bars they may not enter. No cloth is simulated: the mesh follows the bones like any other.
//   full: springs. simple (weak machines, far off): only kept out of the legs, no swing. Costs are in PHASE-5.md.
import * as THREE from 'three';

const V = () => new THREE.Vector3(), _a = V(), _b = V(), _d = V(), _o = V(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _s = V();
export const SWAY = { full: true, wind: new THREE.Vector3() };   // (set by the quality preset and the weather)
const BARS = {   // which bones make the bars, and their thickness (metres): [from, to, radius key or number]
  legs: [['L_Thigh', 'L_Calf', 0], ['R_Thigh', 'R_Calf', 0], ['L_Calf', 'L_Foot', 1], ['R_Calf', 'R_Foot', 1], ['L_Foot', 'L_Toe0', 0.05], ['R_Foot', 'R_Toe0', 0.05]],
  trunk: [['Pelvis', 'Spine1', 0.125], ['Spine1', 'Spine2', 0.115], ['L_Thigh', 'L_Calf', 0], ['R_Thigh', 'R_Calf', 0]],
  neck: [['Neck', 'Head', 0.062], ['L_UpperArm', 'R_UpperArm', 0.085]],
};
const AT = [1, 0.72, 0.42];   // where along a link it is tested
export class Sway {
  constructor(root, spec) {
    this.root = root; const by = {}; root.traverse(o => { if (o.isBone) by[o.name] = o; }); const bone = n => by[n] || by['Bip01_' + n] || by['Bip01 ' + n];
    this.bars = {}; for (const k in BARS) this.bars[k] = BARS[k].map(([a, b, r]) => ({ a: bone(a), b: bone(b), r: r % 1 ? r : spec.legs?.[r] ?? 0.08, p: V(), q: V() })).filter(x => x.a && x.b);
    this.chains = spec.chains.map(c => {
      const bones = c.bones.map(bone).filter(Boolean); if (!bones.length) return null;
      const links = []; for (let i = 0; i < bones.length; i++) { const next = bones[i + 1]; if (!next && !c.tip) break; links.push({ bone: bones[i], off: next ? next.position.clone() : new THREE.Vector3(...c.tip), rest: bones[i].quaternion.clone(), x: V(), v: V(), w: V(), d: V(), L: 0 }); if (!next) break; }
      return { ...c, links, parent: bones[0].parent, q: new THREE.Quaternion(), o: V() };
    }).filter(Boolean);
    this.ring = this.chains.filter(c => c.ring); this.deep = Math.max(0, ...this.chains.map(c => c.links.length)); this.last = V(); this.fresh = true;
    this.lie = 0;   // (0..1: the body is lying or getting into bed: a skirt goes with the legs, not down from the waist)
    this.planes = null;   // (in a jeep: its floor and its side, as [normal, distance]; what hangs stays inside)
  }
  reset() { this.fresh = true; }
  /** after the body is posed: dt seconds; simple: no springs */
  update(dt, simple = !SWAY.full) {
    if (!this.chains.length) return; const parents = new Set(this.chains.map(c => c.parent)); for (const p of parents) p.updateWorldMatrix(true, false);
    for (const k in this.bars) for (const b of this.bars[k]) { b.a.updateWorldMatrix(true, false); b.b.updateWorldMatrix(true, false); b.p.setFromMatrixPosition(b.a.matrixWorld); b.q.setFromMatrixPosition(b.b.matrixWorld); }
    const at = _a.setFromMatrixPosition(this.chains[0].parent.matrixWorld); if (at.distanceToSquared(this.last) > 1) this.fresh = true; this.last.copy(at);
    dt = Math.min(dt, 0.05); const steps = dt > 0.022 ? 2 : 1, h = dt / steps;
    for (const c of this.chains) { c.parent.matrixWorld.decompose(_b, c.q, _s); c.scale = _s.x; c.o.copy(c.links[0].bone.position).applyMatrix4(c.parent.matrixWorld); if (this.lie > 0) (c.hang ||= V()).copy(c.o); c.pull = 1 - Math.exp(-(c.stiff + (c.hit === 'legs' ? 26 * this.lie : 0)) * h); c.calm = Math.exp(-c.drag * h); }
    const ring = this.ring, still = this.fresh || simple;
    for (let k = 0; k < this.deep; k++) {   // link by link, all chains together: a skirt's chains hold one another
      for (const c of this.chains) {
        const l = c.links[k]; if (!l) continue; const L = l.L = l.off.length() * c.scale, x = l.x, v = l.v, o = c.o, bars = this.bars[c.hit] || [];
        _q.copy(c.q).multiply(l.rest); l.w.copy(l.off).multiplyScalar(c.scale).applyQuaternion(_q); if (this.lie > 0 && c.hit === 'legs') this.along(c, k, l.w); l.w.add(o);   // where the body would carry it
        if (still) { x.copy(l.w); v.set(0, 0, 0); this.solve(x, o.x, o.y, o.z, L, bars, c.pad); }
        else for (let s = 0; s < steps; s++) {
          const px = x.x, py = x.y, pz = x.z; v.multiplyScalar(c.calm); v.y -= 9.8 * h * 0.55; v.addScaledVector(SWAY.wind, h);
          x.x += v.x * h; x.y += v.y * h; x.z += v.z * h; x.x += (l.w.x - x.x) * c.pull; x.y += (l.w.y - x.y) * c.pull; x.z += (l.w.z - x.z) * c.pull;
          this.solve(x, o.x, o.y, o.z, L, bars, c.pad);
          v.set((x.x - px) / h, (x.y - py) / h, (x.z - pz) / h); const sp = v.length(); if (sp > 9) v.multiplyScalar(9 / sp);
        }
      }
      // cloth pushed out by a leg takes its neighbours with it
      for (let n = 0; n < ring.length; n++) { const l = ring[n].links[k]; if (l) l.d.subVectors(l.x, l.w); }
      for (let n = 0; n < ring.length; n++) { const l = ring[n].links[k], a = ring[(n + ring.length - 1) % ring.length].links[k], b = ring[(n + 1) % ring.length].links[k]; if (!l) continue; _d.copy(a.d).add(b.d).multiplyScalar(0.5).sub(l.d).multiplyScalar(0.4); l.x.add(_d); const c = ring[n]; this.solve(l.x, c.o.x, c.o.y, c.o.z, l.L, this.bars[c.hit], c.pad); }
      // each bone turned so that its end lies there
      for (const c of this.chains) { const l = c.links[k]; if (!l) continue; _q.copy(c.q).multiply(l.rest); _o.copy(l.off).applyQuaternion(_q).normalize(); _d.subVectors(l.x, c.o).normalize(); _r.setFromUnitVectors(_o, _d).multiply(_q); l.bone.quaternion.copy(_q.copy(c.q).invert().multiply(_r)); c.q.copy(_r); c.o.copy(l.x); }
    }
    this.fresh = false;
  }
  // lying down: a link of the skirt laid along the leg on its side of the body (along both, in the middle), a little out from it
  along(c, k, w) {
    const B = this.bars.legs, L = B[0], R = B[1], low = k >= c.links.length * 0.6; if (B.length < 4) return;
    _s.subVectors(L.p, R.p); const n = _s.lengthSq() || 1, m = _b.addVectors(L.p, R.p).multiplyScalar(0.5), s = Math.min(1, Math.max(0, 0.5 + _o.subVectors(c.hang, m).dot(_s) / n));
    const a = B[low ? 2 : 0], b = B[low ? 3 : 1], len = w.length(); _d.subVectors(a.q, a.p).normalize().multiplyScalar(s).addScaledVector(_s.subVectors(b.q, b.p).normalize(), 1 - s).normalize();
    _o.addScaledVector(_d, -_o.dot(_d)).normalize(); _d.addScaledVector(_o, low ? 0.02 : 0.1).normalize(); w.multiplyScalar(1 / len).lerp(_d, this.lie).normalize().multiplyScalar(len);
  }
  // out of the bars (the end of the link, and its middle), at its own length from where it hangs
  solve(x, ox, oy, oz, L, bars, pad) {
    for (let k = 0; k < (this.planes ? 4 : 2); k++) {
      for (const b of bars) for (const m of AT) {
        const cx = ox + (x.x - ox) * m, cy = oy + (x.y - oy) * m, cz = oz + (x.z - oz) * m, dx = b.q.x - b.p.x, dy = b.q.y - b.p.y, dz = b.q.z - b.p.z, t = Math.min(1, Math.max(0, ((cx - b.p.x) * dx + (cy - b.p.y) * dy + (cz - b.p.z) * dz) / (dx * dx + dy * dy + dz * dz || 1)));
        const ex = cx - b.p.x - dx * t, ey = cy - b.p.y - dy * t, ez = cz - b.p.z - dz * t, d = Math.hypot(ex, ey, ez), r = b.r + pad; if (d < r && d > 1e-5) { const f = (r - d) / d / m; x.x += ex * f; x.y += ey * f; x.z += ez * f; }
      }
      if (this.planes) for (const p of this.planes) { const d = x.x * p.x + x.y * p.y + x.z * p.z - p.w; if (d < pad) { const f = pad - d; x.x += p.x * f; x.y += p.y * f; x.z += p.z * f; } }
      const dx = x.x - ox, dy = x.y - oy, dz = x.z - oz, d = Math.hypot(dx, dy, dz) || 1; x.x = ox + dx / d * L; x.y = oy + dy / d * L; x.z = oz + dz / d * L;
    }
  }
}
