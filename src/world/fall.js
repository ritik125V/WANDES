// A body that dies falls by its own weight. At that moment it is taken out of its animation as it stands, running or turned, and becomes fifteen weights held
// together by bones: what struck it pushes the place it struck, the legs give way (at once from a ball in the head, slowly from one in the chest, towards the
// side of a leg that was hit), the knees bend only as knees do, and it comes to rest as the ground lies: along a slope, over a step, against a wall.
// (who dies, and when: people.js. A body come back to, or from a saved game, lies in the old pose.)
import * as THREE from 'three';
import { clamp } from '../core/math.js';
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
// 0 1 hips (L R), 2 3 shoulders, 4 head, 5 6 elbows, 7 8 hands, 9 10 knees, 11 12 ankles, 13 neck
const HL = 0, HR = 1, SL = 2, SR = 3, HD = 4, EL = 5, ER = 6, WL = 7, WR = 8, KL = 9, KR = 10, AL = 11, AR = 12, NK = 13, N = 14;
const RAD = [0.11, 0.11, 0.1, 0.1, 0.1, 0.05, 0.05, 0.045, 0.045, 0.065, 0.065, 0.07, 0.07, 0.09], MASS = [11, 11, 9, 9, 5, 2, 2, 1.2, 1.2, 5, 5, 2.5, 2.5, 6];
const NAMES = { pelvis: 'Pelvis', spine: 'Spine', spine1: 'Spine1', spine2: 'Spine2', neck: 'Neck', head: 'Head', cL: 'L_Clavicle', cR: 'R_Clavicle', uL: 'L_UpperArm', uR: 'R_UpperArm', fL: 'L_Forearm', fR: 'R_Forearm', hL: 'L_Hand', hR: 'R_Hand', tL: 'L_Thigh', tR: 'R_Thigh', kL: 'L_Calf', kR: 'R_Calf', aL: 'L_Foot', aR: 'R_Foot' }, ORDER = Object.keys(NAMES);
export function bonesFor(root) { const B = {}; root.traverse(o => { if (o.isBone) for (const k of ORDER) if (!B[k] && o.name.replace(/\s/g, '_').endsWith('_' + NAMES[k])) B[k] = o; }); return ORDER.every(k => B[k]) ? B : null; }
const _a = V(), _b = V(), _c = V(), _d = V(), _x = V(), _y = V(), _z = V(), _m = new THREE.Matrix4(), _q = Q(), _p = Q(), _r = Q();
const frame = (P, l, r, u0a, u0b, u1a, u1b, out) => { _x.subVectors(P[l], P[r]).normalize(); _y.addVectors(P[u1a], P[u1b]).sub(P[u0a]).sub(P[u0b]).normalize(); _z.crossVectors(_x, _y).normalize(); _x.crossVectors(_y, _z).normalize(); return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); };
/** hit: { at, d, k, kind }: where it struck, which way it was going, how hard; speed, yaw: how they were going; floor(x, z, y): the ground there */
export function startFall(inst, { hit = null, speed = 0, yaw = 0, floor, wall = null, random = Math.random } = {}) {
  const B = inst.fallBones ??= bonesFor(inst.root) || 0; if (!B) return null; inst.root.updateMatrixWorld(true);
  const at = k => V().setFromMatrixPosition(B[k].matrixWorld), P = [at('tL'), at('tR'), at('uL'), at('uR'), at('head'), at('fL'), at('fR'), at('hL'), at('hR'), at('kL'), at('kR'), at('aL'), at('aR'), at('neck')];
  _a.addVectors(P[SL], P[SR]).multiplyScalar(0.5); _b.subVectors(P[HD], P[NK]).normalize(); P[HD].addScaledVector(_b, 0.1);   // (the middle of the skull, not where it turns)
  const R = { inst, B, P, O: P.map(p => p.clone()), P0: P.map(p => p.clone()), W0: {}, W: {}, t: 0, still: 0, done: false, left: 0, floor, wall, top: 0, thud: 0, sticks: [], leg: [1, 1], lean: V(), low: Math.min(...P.map(p => p.y)), rise: hit?.up ? hit.up + 1.5 : 0.9, fast: hit?.kind === 'blast' ? 11 : hit?.kind === 'car' ? 8 : 5.5 };
  for (const k of ORDER) R.W0[k] = B[k].getWorldQuaternion(Q()); R.T0 = frame(P, HL, HR, HL, HR, SL, SR, Q()); R.C0 = frame(P, SL, SR, HL, HR, SL, SR, Q()); _a.addVectors(P[HL], P[HR]).multiplyScalar(0.5); R.off = at('pelvis').sub(_a).applyQuaternion(R.T0.clone().invert());
  const st = (a, b, k = 1) => R.sticks.push([a, b, P[a].distanceTo(P[b]), k]); for (const [a, b] of [[HL, HR], [SL, SR], [HL, SL], [HR, SR], [HL, SR], [HR, SL], [NK, SL], [NK, SR], [HD, NK], [SL, EL], [SR, ER], [EL, WL], [ER, WR], [HL, KL], [HR, KR], [KL, AL], [KR, AR]]) st(a, b); for (const [a, b] of [[NK, HL], [NK, HR]]) st(a, b, 0.6);
  // (no nearer than: the shin to the thigh, the hand to the shoulder, the head to the chest, limb to limb)
  const L = (a, b) => P[a].distanceTo(P[b]), leg = L(HL, KL) + L(KL, AL), arm = L(SL, EL) + L(EL, WL); R.legs = leg; R.near = [[HL, AL, leg * 0.52], [HR, AR, leg * 0.5], [SL, WL, arm * 0.4], [SR, WR, arm * 0.4], [HD, SL, 0.2], [HD, SR, 0.2], [HD, HL, 0.5], [HD, HR, 0.5], [KL, KR, 0.13], [AL, AR, 0.12], [WL, HL, 0.13], [WR, HR, 0.13], [WL, HR, 0.16], [WR, HL, 0.16], [EL, HL, 0.14], [ER, HR, 0.14], [WL, WR, 0.09], [KL, SL, 0.44], [KR, SR, 0.42], [KL, SR, 0.46], [KR, SL, 0.46], [EL, SR, 0.3], [ER, SL, 0.3], [HD, KL, 0.25], [HD, KR, 0.25]];
  // how they were going, and the blow
  const dt = 1 / 120, v = P.map(() => V().set(Math.sin(yaw) * speed, 0, Math.cos(yaw) * speed)); let zone = 'body';
  if (hit?.d) { const k = hit.k ?? 1; let best = NK, bd = 1e9; if (hit.at) P.forEach((p, i) => { const D = p.distanceTo(hit.at) - RAD[i]; if (D < bd) { bd = D; best = i; } }); zone = best === HD ? 'head' : best >= KL && best <= AR || (best <= HR && hit.at && hit.at.y < P[best].y - 0.08) ? 'leg' : best >= EL && best <= WR ? 'arm' : 'body';
    P.forEach((p, i) => { const D = hit.at ? p.distanceTo(hit.at) : 0.4, f = hit.kind === 'blast' || hit.kind === 'car' ? 1 : 0.32 + 1.5 * Math.exp(-D * D * 14); v[i].addScaledVector(hit.d, k * f * (1 + (random() - 0.5) * 0.3)); }); if (hit.up) for (const u of v) u.y += hit.up * (0.8 + random() * 0.4); if (zone === 'leg') R.leg[best === HR || best === KR || best === AR ? 1 : 0] = 0; }
  P.forEach((p, i) => R.O[i].copy(p).addScaledVector(v[i], -dt)); R.zone = zone;
  // how long the legs still hold: not at all from a ball in the head; a moment, swaying, from others
  R.hold = zone === 'head' ? 0.03 : zone === 'leg' ? 0.16 : hit?.kind === 'blast' || hit?.kind === 'car' ? 0.01 : 0.24 + random() * 0.4; const a = random() * 6.28; R.lean.set(Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.5); R.stand = P[HL].y - Math.min(P[AL].y, P[AR].y) > leg * 0.72;
  return R;
}
function solve(R, h) {
  const { P, O, near } = R; R.t += h; const tone = R.stand ? Math.exp(-Math.max(0, R.t - R.hold * 0.4) / R.hold * 1.6) : 0, drag = Math.exp(-(0.35 + 4 * Math.max(0, R.t - 1.5)) * h);   // (a body that has come down lies: it does not creep on down a slope for seconds)
  for (let i = 0; i < N; i++) { const p = P[i], o = O[i]; _a.subVectors(p, o).multiplyScalar(drag); if (_a.length() > R.fast * h) _a.setLength(R.fast * h); if (_a.y > R.rise * h) _a.y = R.rise * h; o.copy(p);   // (nobody flies up from a bullet: what pushes the weights apart must not become speed)
    p.add(_a); p.y -= 9.8 * h * h; }
  // (the legs while they hold carry what is above them, and give under it)
  if (tone > 0.02) for (const s of [0, 1]) { const H = P[HL + s], A = P[AL + s], w = R.leg[s]; if (!w) continue; const full = R.legs * (0.93 + 0.05 * tone), d = H.distanceTo(A), want = full * tone + d * (1 - tone); if (d < want) { _a.subVectors(H, A).multiplyScalar((want - d) / d * 0.85 * tone); H.add(_a); O[HL + s].add(_a); P[SL + s].addScaledVector(_a, 0.8); O[SL + s].addScaledVector(_a, 0.8); } P[SL + s].addScaledVector(R.lean, h * h * 2.2 * tone); }
  for (let it = 0; it < 9; it++) {
    for (const [a, b, l, k] of R.sticks) { _a.subVectors(P[b], P[a]); const d = _a.length() || 1e-6, wa = 1 / MASS[a], wb = 1 / MASS[b], f = (d - l) / d / (wa + wb) * k; P[a].addScaledVector(_a, f * wa); P[b].addScaledVector(_a, -f * wb); }
    for (const [a, b, l] of near) { _a.subVectors(P[b], P[a]); const d = _a.length() || 1e-6; if (d >= l) continue; const wa = 1 / MASS[a], wb = 1 / MASS[b], f = (d - l) / d / (wa + wb) * 0.5; P[a].addScaledVector(_a, f * wa); P[b].addScaledVector(_a, -f * wb); }
    // knees bend forward, elbows back
    _x.subVectors(P[HL], P[HR]); _y.subVectors(P[NK], _b.addVectors(P[HL], P[HR]).multiplyScalar(0.5)); _z.crossVectors(_x, _y).normalize();
    for (const [a, k, b, s] of [[HL, KL, AL, 1], [HR, KR, AR, 1], [SL, EL, WL, -1], [SR, ER, WR, -1]]) { _a.addVectors(P[a], P[b]).multiplyScalar(0.5); const u = _b.subVectors(P[k], _a).dot(_z) * s; if (u < 0.015) { _c.copy(_z).multiplyScalar((0.015 - u) * s * 0.4); P[k].add(_c); P[a].addScaledVector(_c, -0.25); P[b].addScaledVector(_c, -0.5); } }
    if (it % 3 === 2) for (let i = 0; i < N; i++) { const p = P[i], g = R.G[i] + RAD[i]; if (p.y < g) { const o = O[i], vy = o.y - p.y, into = g - p.y; if (it === 2 && vy > 0.02 && i < 5) R.thud = Math.max(R.thud, vy / h); p.y = Math.min(g, p.y + 0.03); o.y = p.y; const f = Math.min(1, 0.16 + into * 14 + (i >= AL && i <= AR ? 0.3 : 0)); o.x += (p.x - o.x) * f; o.z += (p.z - o.z) * f; } }
  }
}
/** dt on; true while it moves. R.thud: how hard it has just come down (taken by whoever plays the sound) */
export function stepFall(R, dt) {
  if (R.done) return false; R.left = Math.min(0.1, R.left + dt); const h = 1 / 120;
  const low = R.low = Math.min(...R.P.map(p => p.y)); R.G = R.P.map(p => { const y = Math.min(p.y, low + 0.45), g = R.floor(p.x, p.z, y); return g > low + 0.6 ? low - 0.05 : g; }); const was = R.P.map(p => p.clone());
  while (R.left >= h) { R.left -= h; solve(R, h); }
  if (R.wall) for (let i = 0; i < N; i++) { const p = R.P[i]; if (R.wall(p.x, p.z, p.y)) { const o = was[i]; if (!R.wall(o.x, o.z, p.y)) { p.x = R.O[i].x = o.x; p.z = R.O[i].z = o.z; } } }
  let move = 0; for (let i = 0; i < N; i++) move = Math.max(move, was[i].distanceTo(R.P[i]) / Math.max(dt, 1e-3)); R.still = move < 0.14 ? R.still + dt : 0; if (R.t > 1.2 && R.still > 0.35 || R.t > 7) R.done = true; return true;
}
const swing = (base, from, to, out) => { _c.copy(from).applyQuaternion(base).normalize(); _d.copy(to).normalize(); return out.setFromUnitVectors(_c, _d).multiply(base); };
/** the bones, as the weights now lie */
export function poseFall(R, inst = R.inst) {
  const { P, P0, W0, W } = R, B = inst.fallBones ??= bonesFor(inst.root) || 0; if (!B) return; inst.hips0 ??= B.pelvis.position.clone(); const T = frame(P, HL, HR, HL, HR, SL, SR, Q()).multiply(_p.copy(R.T0).invert()), C = frame(P, SL, SR, HL, HR, SL, SR, Q()).multiply(_p.copy(R.C0).invert());
  const set = (k, q) => { (W[k] ||= Q()).copy(q).multiply(W0[k]); }, dir = (a, b) => [_x.subVectors(P0[b], P0[a]), _y.subVectors(P[b], P[a])]; set('pelvis', T); for (const [k, s] of [['spine', 0.25], ['spine1', 0.55], ['spine2', 1]]) set(k, _r.copy(T).slerp(C, s)); for (const k of ['cL', 'cR']) set(k, C);
  swing(C, ...dir(NK, HD), _q); set('neck', _r.copy(C).slerp(_q, 0.5)); set('head', _q);
  for (const [b, a, c, d, u, f, e] of [[C, SL, EL, WL, 'uL', 'fL', 'hL'], [C, SR, ER, WR, 'uR', 'fR', 'hR'], [T, HL, KL, AL, 'tL', 'kL', 'aL'], [T, HR, KR, AR, 'tR', 'kR', 'aR']]) { const up = swing(b, ...dir(a, c), Q()); set(u, up); const lo = swing(up, ...dir(c, d), Q()); set(f, lo); set(e, lo); }
  // (from the hips outwards: each turned in what it hangs on)
  const root = B.pelvis.parent; root.updateWorldMatrix(true, false); _a.addVectors(P[HL], P[HR]).multiplyScalar(0.5).add(_b.copy(R.off).applyQuaternion(frame(P, HL, HR, HL, HR, SL, SR, _r))); B.pelvis.position.copy(root.worldToLocal(_a));
  const world = new Map(); const wq = o => { if (!o) return Q(); let q = world.get(o); if (q) return q; for (const k of ORDER) if (B[k] === o) { world.set(o, W[k]); return W[k]; } q = o === root ? o.getWorldQuaternion(Q()) : wq(o.parent).clone().multiply(o.quaternion); world.set(o, q); return q; };
  for (const k of ORDER) B[k].quaternion.copy(_q.copy(wq(B[k].parent)).invert()).multiply(W[k]);
}
/** the hips back where the clips want them: no clip moves them there, and whoever has this body next would stand in the ground or over it */
export const unpose = inst => { if (inst.hips0) inst.fallBones.pelvis.position.copy(inst.hips0); };
/** where it lies: the middle of the hips */
export const liesAt = R => _a.addVectors(R.P[HL], R.P[HR]).multiplyScalar(0.5);
/** which part a ball has struck: 'head', 'body', 'arm' or 'leg' */
export function partHit(inst, at) { const B = inst.fallBones ??= bonesFor(inst.root) || 0; if (!B || !at) return 'body'; let best = 'body', bd = 1e9; const seg = (a, b, r, n) => { _a.setFromMatrixPosition(B[a].matrixWorld); _b.setFromMatrixPosition(B[b].matrixWorld).sub(_a); const t = clamp(_c.subVectors(at, _a).dot(_b) / (_b.lengthSq() || 1), 0, b === 'head' ? 2.4 : 1), d = _c.copy(_a).addScaledVector(_b, t).distanceTo(at) - r; if (d < bd) { bd = d; best = n; } };
  seg('pelvis', 'neck', 0.16, 'body'); seg('uL', 'uR', 0.1, 'body'); seg('neck', 'head', 0.1, 'head'); for (const s of ['L', 'R']) { seg('u' + s, 'f' + s, 0.05, 'arm'); seg('f' + s, 'h' + s, 0.045, 'arm'); seg('t' + s, 'k' + s, 0.08, 'leg'); seg('k' + s, 'a' + s, 0.06, 'leg'); } return best; }
