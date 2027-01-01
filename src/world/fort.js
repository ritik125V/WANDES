// Fort Ironmoor awake. Its concrete, with what is painted on it; a dish that goes round; a lamp on every tower that sweeps the ground by night and turns on you
// once they are shooting; the siren; two flak guns. And how it is kept. Outside the wall you are told to turn back. Inside it they need a moment to be sure
// of you, less the nearer they are, and more if you keep low or it is dark: then every one of them shoots. A gun in your hand, a shot, a bomb, a hand on an
// aeroplane or a tank, or flying low over it, and there is no telling you to go. With the alarm up the flak fires at whatever flies, and the
// tank by the gate, which has men in it, at whatever does not. It is not hopeless: there is a hole in the wire at the end of the runway, the flak
// misses what is fast and keeps turning, and a good way off they let you be.
// What stands there: baseYard.js; where: baseSite.js; the men: people.js; the tanks: tank.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BASE, FORT, TOWERS, DECK, PAVED, HANGARS, FLAK, baseAt, offFort, flakAim, POOLS } from './baseSite.js';
import { people, setOn, handGun, sayTo, lookInto } from './people.js';
import { planes, ofArmy } from './planes.js';
import { jeeps } from './jeeps.js';
import { manTank } from './tank.js';
import { army, buildArmy, updateArmy } from './armyKit.js';
import { trace } from './ballistics.js';
import { puff } from './bombs.js';
import { ruinedAt } from './ruins.js';
import { heartOf, shelter } from '../player/shelter.js';
import { siren, gunshot, blast as burst } from '../audio/nature.js';
import { rng, clamp } from '../core/math.js';
import { on, emit } from '../core/events.js';
import { share } from '../core/share.js';

/** hot: so many seconds more they are up in arms; low: under this, over their heads, you are fired at; reach: of the flak, metres; holds: so many hits an aeroplane stands */
export const fort = { hot: 0, low: 90, reach: 1000, holds: 4, sure: 0, onToast: null, shake: null, fired: 0, hits: 0 };
const beams = [], guns = [], spots = []; let pools = null; const R = Math.random; let mat = null, sirenT = 0, dish = null, me = null, scene = null, lookT = 0, told = 0, seenT = 0, flownT = 0, nearT = 0, lost = 0, off0 = false; const tell = (t, ms = 4600) => fort.onToast?.(t, ms);

/* ---------- the concrete, laid in slabs, and what is painted on it ---------- */
function concrete() {
  const N = 1024, c = Object.assign(document.createElement('canvas'), { width: N, height: N }), g = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const lay = im => { const r = rng(77); g.fillStyle = '#a5a39b'; g.fillRect(0, 0, N, N); if (im) { g.drawImage(im, 0, 0, N, N); g.fillStyle = 'rgba(176,173,162,.42)'; g.fillRect(0, 0, N, N); }
    for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const k = r(); g.fillStyle = k < 0.5 ? `rgba(60,58,50,${0.05 + r() * 0.09})` : `rgba(225,222,208,${0.04 + r() * 0.08})`; g.fillRect(i * N / 2, j * N / 2, N / 2, N / 2); }
    for (let i = 0; i < 9; i++) { const x = 90 + r() * (N - 180), y = 90 + r() * (N - 180), w = 14 + r() * 62, q = g.createRadialGradient(x, y, 0, x, y, w); q.addColorStop(0, `rgba(26,23,18,${0.25 + r() * 0.3})`); q.addColorStop(0.55, 'rgba(30,27,21,.18)'); q.addColorStop(1, 'rgba(30,27,21,0)'); g.save(); g.translate(x, y); g.rotate(r() * 3); g.scale(1, 0.55 + r() * 0.5); g.translate(-x, -y); g.fillStyle = q; g.fillRect(x - w, y - w, 2 * w, 2 * w); g.restore(); }
    g.lineCap = 'round'; for (let i = 0; i < 7; i++) { let x = r() * N, y = r() * N; g.strokeStyle = `rgba(34,32,27,${0.3 + r() * 0.3})`; g.lineWidth = 0.8 + r() * 1.4; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 22; k++) g.lineTo(x += (r() - 0.5) * 40, y += r() * 24); g.stroke(); }
    // the joints: tar, run over and squeezed out, grass in some of them
    for (const [a, b] of [[0, 1], [1, 1], [0, 0], [1, 0]]) for (let k = 0; k < N; k += 4) { const w = 5 + r() * 4, p = a * N / 2 + (r() - 0.5) * 2; g.fillStyle = r() < 0.07 ? 'rgba(74,82,44,.8)' : 'rgba(28,26,23,.72)'; for (const o of a ? [p] : [p, N + p]) b ? g.fillRect(o - w / 2, k, w, 5) : g.fillRect(k, o - w / 2, 5, w); }
    t.needsUpdate = true; };
  lay(null); new THREE.ImageLoader().load(import.meta.env.BASE_URL + 'assets/town/apron_a.jpg', lay); return t;
}
/** the same slab must not be seen to come again every ten metres: it is laid over with itself, far larger */
const unlike = m => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{ vec3 a = texture2D(map, vMapUv * 0.093 + 0.31).rgb, b = texture2D(map, vMapUv * 0.023 + 0.17).rgb; diffuseColor.rgb *= clamp(0.45 + 0.75 * (a.g + b.g) / 0.72, 0.6, 1.25); }'); }; return m; };
/** a flat piece, in the base's own frame, in small enough squares */
function sheet(u0, v0, u1, v1, y, turn = 0, cu = 0, cv = 0) { const g = new THREE.PlaneGeometry(u1 - u0, v1 - v0, Math.max(1, Math.round((u1 - u0) / 40)), Math.max(1, Math.round((v1 - v0) / 40))).rotateX(-Math.PI / 2).translate((u0 + u1) / 2, 0, (v0 + v1) / 2); if (turn) g.rotateY(turn); g.translate(cu, y, cv); const P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) / 10, P.getZ(i) / 10); return g; }
function pave() {
  const g = mergeGeometries(PAVED.map((p, i) => sheet(...p, 0.03 + i * 0.002))), m = new THREE.Mesh(g, unlike(new THREE.MeshStandardMaterial({ map: concrete(), color: '#c4c2ba', roughness: 0.93, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }))), W = [], Y = [], Q = (L, ...a) => L.push(sheet(...a)), mid = -70, hw = 12;
  for (let v = -150; v < 150; v += 24) Q(W, mid - 0.45, v, mid + 0.45, v + 13, 0.05); for (const s of [-1, 1]) { Q(W, mid + s * hw - 0.3, -188, mid + s * hw + 0.3, 188, 0.05); for (let k = 0; k < 8; k++) Q(W, mid - 10.4 + k * 2.75, s > 0 ? 166 : -184, mid - 9 + k * 2.75, s > 0 ? 184 : -166, 0.05); for (const e of [-1, 1]) Q(W, mid + e * 5.2 - 1, s > 0 ? 118 : -134, mid + e * 5.2 + 1, s > 0 ? 134 : -118, 0.05); }
  // (its number, at each end, to be read as you come in)
  const seg = (L, s, cu, cv, a) => { for (const [x0, y0, x1, y1] of s) L.push(sheet(x0, -y1, x1, -y0, 0.05, a, cu, cv)); }, one = [[-0.4, -3, 0.4, 3]], three = [[0.9, -3, 1.6, 3], [-1.6, -3, 1.6, -2.3], [-1.6, 2.3, 1.6, 3], [-1.0, -0.3, 1.6, 0.4]];
  seg(W, three, mid - 2.2, 152, 0); seg(W, one, mid + 2.2, 152, 0); seg(W, one, mid + 2.2, -152, Math.PI); seg(W, three, mid - 2.2, -152, Math.PI);
  for (const v of HANGARS) { Q(Y, mid + hw, v - 0.15, -14, v + 0.15, 0.05); Q(Y, -40.15, v, -39.85, 40, 0.05); } Q(Y, -39.85, 39.85, mid + hw, 40.15, 0.05); for (const u of [51.85, 36]) Q(Y, u, u < 40 ? -40 : 122, u + 0.3, u < 40 ? 108 : 196, 0.05); Q(Y, -10, 107.85, 90, 108.15, 0.05); for (const [u, v] of [[56, -24], [68, -24], [80, -24], [92, -24]]) Q(Y, u - 0.1, v - 13, u + 0.1, v, 0.05);
  // a place for something that comes straight down
  { const cu = 34, cv = -152; for (let k = 0; k < 30; k++) { const a = k / 30 * Math.PI * 2; Y.push(sheet(-0.72, -0.18, 0.72, 0.18, 0.05, -a + Math.PI / 2, cu + Math.cos(a) * 7, cv + Math.sin(a) * 7)); } for (const s of [-1, 1]) Q(Y, cu + s * 2 - 0.4, cv - 3.2, cu + s * 2 + 0.4, cv + 3.2, 0.05); Q(Y, cu - 1.7, cv - 0.4, cu + 1.7, cv + 0.4, 0.05); }
  const paint = (L, c) => { const o = new THREE.Mesh(mergeGeometries(L), new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -16, transparent: true, opacity: 0.86 })); o.renderOrder = 1; return o; }, G = new THREE.Group(); G.add(m, paint(W, '#e6e2d4'), paint(Y, '#d9a92f')); G.traverse(o => { if (o.isMesh) { o.receiveShadow = true; o.name = 'base'; } }); G.position.set(BASE.x, BASE.y, BASE.z); G.rotation.y = BASE.yaw; return G;
}
/* ---------- the flak: two barrels on a mount that turns ---------- */
function flakGun() {
  const tint = (g, c) => { g = g.toNonIndexed(); g.deleteAttribute('uv'); const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }, B = (w, h, d, x, y, z, c, rx = 0) => tint(new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z), c), C = (r, l, x, y, z, c) => tint(new THREE.CylinderGeometry(r, r, l, 10).rotateX(Math.PI / 2).translate(x, y, z), c);
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.2 }), turn = new THREE.Group(), up = new THREE.Group(), o = '#4a5038', d = '#2c2e28'; const base = new THREE.Mesh(mergeGeometries([tint(new THREE.CylinderGeometry(0.75, 0.95, 0.7, 18).translate(0, 0.65, 0), o), B(1.7, 0.14, 1.7, 0, 1.06, 0, d), B(0.12, 0.9, 0.9, 0.62, 1.55, 0, o), B(0.12, 0.9, 0.9, -0.62, 1.55, 0, o), B(0.5, 0.1, 0.5, 0, 1.3, -1.2, d), B(0.5, 0.6, 0.08, 0, 1.6, -1.45, d)]), m);
  const L = []; for (const s of [-1, 1]) L.push(C(0.055, 3.4, s * 0.24, 0, 1.9, d), C(0.09, 0.4, s * 0.24, 0, 3.5, d), B(0.26, 0.32, 1.3, s * 0.24, 0, -0.1, o)); L.push(B(1.9, 1.0, 0.06, 0, 0.1, 0.75, o, -0.15), B(1.1, 0.12, 0.3, 0, -0.1, 0, d)); const top = new THREE.Mesh(mergeGeometries(L), m); base.castShadow = top.castShadow = true; up.add(top); up.position.y = 1.75; turn.add(base, up); base.name = top.name = 'base'; return { turn, up };
}
const tracers = []; let tI = 0;
function radar() { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#8f948a', roughness: 0.7, metalness: 0.3, side: THREE.DoubleSide }), d = new THREE.Mesh(new THREE.SphereGeometry(4.4, 26, 10, 0, Math.PI * 2, 0, 0.78).scale(1, 0.5, 0.55).rotateX(-Math.PI / 2).translate(0, 1.2, -2.6), m), a = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6).rotateX(Math.PI / 2).translate(0, 1.2, 1.1), m), b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9).translate(0, 0.4, -0.2), m); g.add(d, a, b); g.traverse(o => { o.castShadow = true; o.name = 'base'; }); return g; }

export function buildFort(sc) {
  scene = sc; sc.add(pave()); const L = 62, g = new THREE.ConeGeometry(5.4, L, 20, 1, true).translate(0, -L / 2, 0).rotateX(-Math.PI / 2);   // (the point at the lamp, the beam along +z)
  mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, c: { value: new THREE.Color('#ffe9b8') } },
    vertexShader: 'varying float vD; varying vec3 vN, vV; void main(){ vD = position.z; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: `uniform float k; uniform vec3 c; varying float vD; varying vec3 vN, vV; void main(){ float e = pow(abs(dot(vN, vV)), 1.6); gl_FragColor = vec4(c * k * e * exp(-vD / 18.0) * smoothstep(${L}.0, 24.0, vD), 1.0); }` });
  for (const [u, v] of TOWERS) { const [x, z] = baseAt(u, v), m = new THREE.Mesh(g, mat); m.position.set(x, BASE.y + DECK + 2.3, z); m.rotation.order = 'YXZ'; m.visible = false; sc.add(m); beams.push({ m, a0: BASE.yaw + Math.atan2(-u, -v), a: 0 }); }
  // what the lamps throw on the ground: pools that stay, and one to each searchlight that goes about
  { const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), q = c.getContext('2d'), h = q.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 8; i++) { const r = i / 8, k = (1 - r * r) ** 2 / (1 + 2.2 * r * r) * 255 | 0; h.addColorStop(r, `rgb(${k},${k},${k})`); } q.fillStyle = h; q.fillRect(0, 0, 128, 128); const map = new THREE.CanvasTexture(c), made = col => new THREE.MeshBasicMaterial({ map, color: col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -24 }), disc = r => new THREE.PlaneGeometry(2 * r, 2 * r).rotateX(-Math.PI / 2);
    pools = new THREE.Mesh(mergeGeometries(POOLS.map(([u, v, r]) => { const [x, z] = baseAt(u, v); return disc(r).translate(x, BASE.y + 0.09, z); })), made('#000')); pools.visible = false; pools.renderOrder = 2; sc.add(pools); const sm = made('#000'), sg = disc(1); for (const _ of TOWERS) { const m = new THREE.Mesh(sg, sm); m.visible = false; m.renderOrder = 2; m.position.y = BASE.y + 0.12; sc.add(m); spots.push(m); } }
  buildArmy(sc); for (const [u, v] of FLAK) { const [x, z] = baseAt(u, v), q = flakGun(); army.flaks.push({ q, x, z }); q.turn.position.set(x, BASE.y, z); sc.add(q.turn); guns.push({ ...q, x, y: BASE.y + 1.75, z, a: BASE.yaw, e: 0.5, t: 0, n: 0 }); }
  const [x, z] = baseAt(86, -168); dish = radar(); dish.position.set(x, BASE.y + 8.3, z); sc.add(dish);
  const tm = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.6, 1), transparent: true, opacity: 0.9, toneMapped: false, depthWrite: false, fog: false }); for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 9), tm); m.visible = false; sc.add(m); tracers.push({ m, t: 0, T: 0, v: new THREE.Vector3() }); }
}
/** every one of them up in arms */
export function alarm(why) { if (share.on) return; const was = fort.hot > 0; fort.hot = Math.max(fort.hot, 75); if (!was) { if (me) { last.x = me.pos.x; last.z = me.pos.z; last.t = 0; last.n = 1; last.r = 0; } tell(why, 4400); emit('alarm', { at: BASE.name }); lost = 0; } }
on('bomb', at => { if (offFort(at.x, at.z) < 60) alarm('Bombs on Fort Ironmoor. The whole of it is up in arms'); });
on('gunshot', at => { if (offFort(at.x, at.z) < 45 && me && Math.hypot(me.pos.x - at.x, me.pos.z - at.z) < 12) alarm('They have heard the shot. The whole fort is up in arms'); });
on('blackout', () => { fort.hot = 0; told = seenT = 0; for (const j of planes.list) j.hits = 0; });
planes.onTake = j => { if (ofArmy(j) && offFort(j.pos.x, j.pos.z) === 0) alarm('They have seen you at the aeroplane. The whole fort is up in arms'); };
jeeps.onArmy = j => { if (offFort(j.pos.x, j.pos.z) < 10) alarm(`They have seen you take ${j.name}. The whole fort is up in arms`); };
const _g = new THREE.Vector3(), _d = new THREE.Vector3(), free = m => !m.fight || /^(return|look)$/.test(m.fight.mode) || m.fight.mode === 'go' && !!m.fight.sp, last = { x: 0, z: 0, t: 0, n: 0 };
const sees = (m, p, d) => { _g.set(m.pos.x, m.pos.y + 1.55, m.pos.z); _d.set(p.pos.x - m.pos.x, p.pos.y + (p.drive ? 1.3 : heartOf(p)) - _g.y, p.pos.z - m.pos.z).normalize(); return !trace(_g, _d, 0.6, d - (p.drive ? 2.6 : 1)); };
// an eye over the middle of the picture that opens as they grow sure of you
let eyeE = null; function eye(k) { if (!eyeE) { eyeE = document.createElement('div'); eyeE.id = 'watched'; eyeE.innerHTML = '<svg viewBox="0 0 48 24" aria-hidden="true"><path d="M2 12Q24-7 46 12Q24 31 2 12Z"/><circle cx="24" cy="12" r="5.500"/></svg><i></i>'; document.body.append(eyeE); } eyeE.classList.toggle('on', k > 0.04); eyeE.style.setProperty('--k', k.toFixed(2)); }
// what they make of you: three times a second
function watch(p, night) {
  const off = offFort(p.pos.x, p.pos.z), air = !!p.drive?.S?.air, inside = off === 0 && !air; people.guards = off < 110 ? 22 : people.bankGuards || 0; if (fort.hot <= 0 && off > 260) { told = 0; seenT = 0; if (eyeE) eye(0); return; } if (p.knockedOut || share.on) return;
  const L = people.list.filter(m => m.army && !m.bank && !m.dead && m.body); for (const m of L) if (free(m) && m.dist < 80) handGun(m);
  if (air) { seenT = 0; flownT = off < 40 && p.drive.alt < fort.low ? flownT + 0.35 : 0; if (flownT > 1.5) alarm('You are too low over Fort Ironmoor. The flak has you'); if (off < 420 && !told) { told = 1; tell('This is closed sky. Stay high, or the flak of Fort Ironmoor fires', 4600); } }
  else {
    // (theirs from outside, going slowly: they take you for one of their own, until you are close to somebody)
    const low = shelter.low > 0.5, theirs = p.drive?.army && !p.drive.tank && Math.abs(p.drive.speed) < 9, far = (theirs ? 9 : p.drive ? 75 : low ? 26 : 58) * (night > 0.5 ? low ? 0.6 : 0.75 : 1), by = L.filter(m => m.dist < (fort.hot > 0 ? 95 : m.post && !theirs ? far * 2 : far) && (!m.fx || fort.hot > 0 || m.dist < 7 || Math.cos(Math.atan2(p.pos.x - m.pos.x, p.pos.z - m.pos.z) - m.yaw) > -0.25) && sees(m, p, m.dist)).sort((a, b) => a.dist - b.dist), m = by[0]; fort.by = by.length;
    if (m && p.gunOut && !p.drive && off < 40) alarm('They have seen the gun. The whole fort is up in arms');
    if (p.drive?.tank && p.drive.army && m && off < 10) alarm('They have seen you in their tank. The whole fort is up in arms');
    if (fort.hot <= 0) {
      if (!inside && off < 45 && m && told < 1) { told = 1; tell('Military land. Turn back: inside the wall they shoot', 5000); sayTo(m, 'leave'); }
      seenT = inside && m ? seenT + 0.35 * (night > 0.5 ? 0.62 : 1) * (m.dist < 12 ? 2.2 : m.dist < 28 ? 1.2 : 0.7) : Math.max(0, seenT - 0.14); if (inside && m && told < 2 && seenT > 0.5) { told = 2; tell('A sentry has noticed you. Get out of sight, or they shoot', 3600); sayTo(m, 'oi'); }
      // (the two nearest turn to where they saw something, and come to see what it is; the men on the towers stay where they are)
      if (inside && m && seenT > 0.5 && (last.n -= 0.35) <= 0) { last.n = 2.5; L.filter(q => !q.post && q.dist < 60 && q.dist > 7 && free(q)).sort((a, b) => a.dist - b.dist).slice(0, 2).forEach((q, i) => { const a = Math.atan2(q.pos.x - p.pos.x, q.pos.z - p.pos.z) + (i ? 0.5 : -0.2); lookInto(q, p, p.pos.x + Math.sin(a) * 6, p.pos.z + Math.cos(a) * 6, 1.7); }); }
      if (seenT > 4.2) alarm('They are sure of you now. The whole fort is up in arms'); if (seenT <= 0 && told === 2 && !inside) told = 1;
      const at = !p.drive && inside && planes.list.find(j => ofArmy(j) && Math.hypot(j.pos.x - p.pos.x, j.pos.z - p.pos.z) < 6); nearT = at && m && m.dist < 24 ? nearT + 0.35 : 0; if (nearT > 1.6) alarm('They have seen you at the aeroplane. The whole fort is up in arms');
    } else {
      // (out of their sight: four of them go to where you were seen last, and look round it, wider each time)
      if (by.length) { last.x = p.pos.x; last.z = p.pos.z; last.t = 0; last.n = 3; last.r = 3; } else if (inside || off < 60) { last.t += 0.35; if (last.t > 3 && (last.n -= 0.35) <= 0 && (last.x || last.z)) { last.n = 7; last.r = Math.min(34, (last.r || 3) + 7); const S = L.filter(q => !q.post && free(q) && Math.hypot(q.pos.x - last.x, q.pos.z - last.z) < 130).sort((a, b) => Math.hypot(a.pos.x - last.x, a.pos.z - last.z) - Math.hypot(b.pos.x - last.x, b.pos.z - last.z)).slice(0, 4); S.forEach((q, i) => { const a = i * 1.57 + R() * 0.9; lookInto(q, p, last.x + Math.sin(a) * last.r, last.z + Math.cos(a) * last.r, 3.1, 2.5); }); fort.searching = S.length; if (S.length && R() < 0.5) sayTo(S[0], 'who'); } }
      if (by.length) fort.hot = Math.max(fort.hot, 45); for (const q of by) if (free(q) && (q.drawT = (q.drawT ?? R() * 0.9) - 0.35) <= 0) { q.drawT = undefined; setOn(q, p, R() < 0.4 ? 'who' : 'asked'); } }
  }
  fort.sure = fort.hot > 0 ? 0 : clamp(seenT / 4.2, 0, 1); eye(fort.sure);
}
/** the flak at an aeroplane: a shell from each gun about once a second, that bursts near it, or in it */
function flak(dt, p) {
  const j = p.drive?.plane && p.drive.S.air ? p.drive : null; for (const G of guns) {
    G.broken = !!ruinedAt(G.x, G.z); const d = j ? Math.hypot(j.pos.x - G.x, j.pos.y - G.y, j.pos.z - G.z) : 1e9, on = fort.hot > 0 && j && !G.broken && d < fort.reach && j.alt > 5 && !share.on; let a = G.a, e = G.broken ? -0.25 : 0.5;
    if (on) { const T = d / 420, s = j.S, v = s.speed; const x = j.pos.x + Math.sin(s.yaw) * Math.cos(s.pitch) * v * T - G.x, z = j.pos.z + Math.cos(s.yaw) * Math.cos(s.pitch) * v * T - G.z, y = j.pos.y + s.vy * T - G.y; a = Math.atan2(x, z); e = clamp(Math.atan2(y, Math.hypot(x, z)), -0.05, 1.45); }
    const da = Math.atan2(Math.sin(a - G.a), Math.cos(a - G.a)); G.a += clamp(da, -1.5 * dt, 1.5 * dt); G.e += clamp(e - G.e, -1.1 * dt, 1.1 * dt); G.turn.rotation.y = G.a; G.up.rotation.x = -G.e; if (!on) { G.n = 0; G.t = 1.6; continue; }
    if ((G.t -= dt) > 0 || Math.abs(da) > 0.12 || Math.abs(e - G.e) > 0.15) continue; G.t = 0.75 + R() * 0.5; G.n++; fort.fired++;
    // (how well they shoot: worse the further and the faster; a turn, a roll, a dive just now spoils their aim, a straight line is a gift. The bomber turns slowly: what it can do counts for more)
    const s = j.S, busy = Math.min(1, (j.K.great ? 1.9 : 1) * (Math.abs(s.wp || 0) * 0.9 + Math.abs(s.wr || 0) * 0.45 + Math.abs(Math.sin(s.roll)) * 0.55)), hit = R() < flakAim(d, s.speed, busy, G.n), T = d / 420, S = tracers[tI++ % tracers.length];
    _g.set(Math.sin(G.a) * Math.cos(G.e), Math.sin(G.e), Math.cos(G.a) * Math.cos(G.e)); S.m.position.set(G.x, G.y, G.z).addScaledVector(_g, 3.6); S.v.copy(_g).multiplyScalar(420); S.m.lookAt(_d.copy(S.m.position).add(_g)); S.m.visible = true; S.t = 0; S.T = T; S.hit = hit ? j : null; S.miss = 7 + R() * 16; puff(S.m.position.x, S.m.position.y, S.m.position.z, 0.7, true); gunshot({ x: G.x, y: G.y, z: G.z }, 1.3, 'shotgun');
  }
  for (const S of tracers) if (S.m.visible) { S.t += dt; S.m.position.addScaledVector(S.v, dt); if (S.t < S.T) continue; S.m.visible = false; const q = S.hit || (p.drive?.plane ? p.drive : null); if (!q) continue;
    const r = S.hit ? 1.5 : S.miss, b = R() * 6.28, h = R() * 2 - 1, k = Math.sqrt(1 - h * h), x = q.pos.x + Math.cos(b) * k * r, y = q.pos.y + h * r, z = q.pos.z + Math.sin(b) * k * r; for (let i = 0; i < 3; i++) puff(x + R() - 0.5, y + R() - 0.5, z + R() - 0.5, 2.2 + R() * 2, i < 1); burst({ x, y, z }); if (r < 14) fort.shake?.(0.5 * (1 - r / 16));
    if (S.hit && p.drive === q && q.S.air) { q.hits = (q.hits || 0) + 1; fort.hits++; fort.shake?.(1.5); q.S.wr += (R() - 0.5) * 2.2; const left = fort.holds + (q.K.great ? 1 : 0) - q.hits; if (left > 0) tell(left > 1 ? `Hit. It stands ${Math.ceil(left)} more like that. Turn, roll, get low behind a hill` : 'Hit again. One more and the engine goes', 2600); else if (!q.dead) { q.dead = true; tell('The engine is gone. Bring it down somewhere flat', 5000); } } }
  // a trail of smoke behind one that was hit
  if (p.drive?.hits > 1 && p.drive.plane && p.drive.S.air && R() < dt * 14 * Math.min(1, p.drive.hits / 4)) puff(p.drive.pos.x - Math.sin(p.drive.yaw) * 5, p.drive.pos.y, p.drive.pos.z - Math.cos(p.drive.yaw) * 5, 1.2 + R(), !!p.drive.dead && R() < 0.4);
}
/** each frame. busy: a story is told, and nobody is after you */
export function updateFort(dt, t, p, night, busy) {
  updateArmy(dt, p.pos, jeeps.list);
  if (!beams.length) return; me = p; const off = offFort(p.pos.x, p.pos.z), was = fort.hot; if (off < 900 && dish) dish.rotation.y = t * 0.9; if (busy) { fort.hot = 0; }
  if (fort.hot > 0) { fort.hot = Math.max(0, fort.hot - dt * (off > 700 ? 2.5 : 1)); lost = off > (p.drive?.S?.air ? fort.reach : 420) ? lost + dt : 0; if (lost > 4) fort.hot = 0; if (was > 0 && fort.hot <= 0 && !p.knockedOut) { if (!fort.chased) tell(off > 200 ? `You have got away from ${BASE.name}` : 'It is quiet again at Fort Ironmoor. They have gone back to their posts', 4600); emit('lost', { name: BASE.name }); told = 1; seenT = 0; } }
  if (!busy && (lookT -= dt) <= 0) { lookT = 0.35; watch(p, night); }
  if (off < 1500 || fort.hot > 0 || tracers.some(s => s.m.visible)) flak(dt, p);
  // the tank by the gate: men in it as long as the alarm is up, unless it is yours
  const T = jeeps.list.find(j => j.army && j.tank); if (T) { const home = offFort(T.pos.x, T.pos.z) === 0; T.crewed = fort.hot > 0 && p.drive !== T && !T.charred && !T.mine && !T.stolen && home && !share.on; if (T.crewed && !p.drive?.S?.air && !p.knockedOut) { const d = Math.hypot(p.pos.x - T.pos.x, p.pos.z - T.pos.z); if ((T.eyeT = (T.eyeT || 0) - dt) <= 0) { T.eyeT = 0.3; _g.set(T.pos.x, T.pos.y + 2.1, T.pos.z); _d.set(p.pos.x - T.pos.x, p.pos.y + 1.1 - _g.y, p.pos.z - T.pos.z).normalize(); T.eye = d < 260 && !trace(_g, _d, 3.6, d - 2.8); } if (d < 260) manTank(T, dt, p, T.eye, !!p.drive); } }
  const lit = night > 0.35 && off < 420; mat.uniforms.k.value = 0.34 * Math.min(1, (night - 0.35) * 4);
  pools.visible = night > 0.35 && off < 900; if (pools.visible) { const k = Math.min(1, (night - 0.35) * 4); pools.material.color.setRGB(0.24 * k, 0.185 * k, 0.105 * k); spots[0].material.color.setRGB(0.36 * k, 0.36 * k, 0.32 * k); }
  beams.forEach((b, i) => {
    const o = spots[i]; b.m.visible = lit; if (!lit) { o.visible = false; return; } const q = b.m.position, d = Math.hypot(p.pos.x - q.x, p.pos.z - q.z), at = fort.hot > 0 && d < 170; const want = at ? Math.atan2(p.pos.x - q.x, p.pos.z - q.z) : b.a0 + Math.sin(t * (0.21 + i * 0.013) + i * 1.9) * 1.25, w = Math.atan2(Math.sin(want - b.a), Math.cos(want - b.a)); b.a += w * (1 - Math.exp(-(at ? 3 : 1.6) * dt)); b.m.rotation.set(at ? Math.atan2(q.y - p.pos.y - 1, Math.max(d, 1)) : 0.2, b.a, 0);
    { const a = Math.max(0.06, b.m.rotation.x), r = (q.y - BASE.y) / Math.tan(a), x = q.x + Math.sin(b.a) * r, z = q.z + Math.cos(b.a) * r; o.visible = offFort(x, z) === 0; o.position.x = x; o.position.z = z; o.rotation.y = b.a; o.scale.set(3 + r * 0.05, 1, Math.min(26, (3 + r * 0.05) / Math.sin(a) * 0.6)); }
  });
  if (fort.hot > 0 && off < 700 && (sirenT -= dt) <= 0) { sirenT = 5.4; const [x, z] = baseAt(8, 32); siren({ x, y: BASE.y + 15, z }); } else if (!(fort.hot > 0)) sirenT = Math.max(0, sirenT - dt);
}
