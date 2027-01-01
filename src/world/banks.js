// The banks awake. Five of them (bankSite.js), each kept by men in dark blue with guns in their hands. You may walk in and look about like anybody. A gun in your
// hand, a shot, a blow at one of them, a step behind the counter while somebody looks, and the bell on the wall goes: then they all shoot. The round door wants
// fourteen seconds at its lock with you beside it, and then there is what lies inside, pile by pile. It is not yours yet: what you carry out is counted when you are
// clear of them, and if they put you down with it, it goes back. Three days, and the vault is full again. In a room with friends the vault keeps shut (as the fort keeps quiet).
import * as THREE from 'three';
import { BANKS, BANK, POSTS, bankAt, inBank } from './bankSite.js';
import { LAMPS, PANES, PANE, BLOCKS } from './bankHall.js';
import { town } from './town.js';
import { people, setOn, handGun, sayTo } from './people.js';
import { houses } from './houses.js';
import { trace } from './ballistics.js';
import { getPurse, savePurse } from './shops.js';
import { puff } from './bombs.js';
import { heartOf } from '../player/shelter.js';
import { days } from '../player/rest.js';
import { bankBell, gunClick, gunWork } from '../audio/nature.js';
import { patchMaterial } from './textures.js';
import { on, emit } from '../core/events.js';
import { part } from '../core/save.js';
import { share } from '../core/share.js';
import { clamp, rng } from '../core/math.js';

/** sack: what you carry and have not got away with yet; lock: s at the door; refill: days */
export const banks = { list: [], sack: 0, hot: null, prompt: '', onToast: null, lock: 14, refill: 3, near: null };
const tell = (t, ms = 4200) => banks.onToast?.(t, ms), cr = n => n.toLocaleString('en') + ' cr', R = Math.random;
const SHARE = [0.26, 0.2, 0.2, 0.18, 0.16], PILES = [[-2.5, -5.35], [-0.9, -5.35], [0.9, -5.35], [2.5, -5.35], [0, -4.15]], TILLS = [[-6.25, -0.78], [-3.5, -0.78], [-0.8, -0.78]], TILL = 150;
let me = null, lookT = 0, bellT = 0, el = null, ui = '';

/* ---------- light: the hall has its own ---------- */
const NL = LAMPS.length + 1, U = { uBk: { value: Array.from({ length: NL }, () => new THREE.Vector3()) }, uBkI: { value: 1 } }, AT = Array.from({ length: NL }, () => new THREE.Vector3());
export const bankLit = m => { patchMaterial(m, 'bank', s => { Object.assign(s.uniforms, U); s.fragmentShader = `uniform vec3 uBk[${NL}]; uniform float uBkI;\n` + s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  reflectedLight.indirectDiffuse *= 0.5; reflectedLight.indirectDiffuse += BRDF_Lambert(diffuseColor.rgb) * vec3(1.0, 0.86, 0.66) * 0.75 * uBkI;
  for (int i = 0; i < ${NL}; i++) { vec3 q = uBk[i] + vViewPosition; float d = length(q); q /= d; float a = uBkI * 9.0 / (1.0 + d * d * 0.8); reflectedLight.directDiffuse += BRDF_Lambert(diffuseColor.rgb) * vec3(1.0, 0.8, 0.54) * a * (0.12 + 0.88 * max(dot(normal, q), 0.0)); reflectedLight.directSpecular += vec3(1.0, 0.82, 0.58) * a * 0.12 * (1.0 - material.roughness) * pow(max(dot(normal, normalize(q + normalize(vViewPosition))), 0.0), mix(160.0, 12.0, material.roughness)); }`); }); return m; };

/* ---------- the door, the money, the glass ---------- */
let steel = null, brass = null, dark = null, notes = null, gold = null, sackM = null, pane = null;
function stuff() {
  if (steel) return; const tx = (n, s) => { const t = new THREE.TextureLoader().load(import.meta.env.BASE_URL + 'assets/town/' + n + '.jpg'); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(s, s); return t; }, a = tx('plate_a', 0.8); a.colorSpace = THREE.SRGBColorSpace;
  steel = bankLit(new THREE.MeshStandardMaterial({ map: a, normalMap: tx('plate_n', 0.8), color: '#c9d0ce', roughness: 0.34, metalness: 0.45 })); brass = bankLit(new THREE.MeshStandardMaterial({ color: '#d6a24c', roughness: 0.24, metalness: 0.55 })); dark = bankLit(new THREE.MeshStandardMaterial({ color: '#2c3030', roughness: 0.4, metalness: 0.5 })); gold = bankLit(new THREE.MeshStandardMaterial({ color: '#f0b93a', roughness: 0.22, metalness: 0.6 })); sackM = bankLit(new THREE.MeshStandardMaterial({ color: '#b3a27c', roughness: 0.95 }));
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 64 }), g = c.getContext('2d'); g.fillStyle = '#9fb08a'; g.fillRect(0, 0, 128, 64); g.strokeStyle = '#3d5a3c'; g.lineWidth = 3; g.strokeRect(5, 5, 118, 54); g.lineWidth = 1; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(64, 32, 13 + i * 5, 22 - i, 0, 0, 7); g.stroke(); } g.fillStyle = '#3d5a3c'; g.font = '700 15px Georgia'; g.fillText('50', 10, 22); g.fillText('50', 99, 54); g.fillStyle = '#efe6cf'; g.fillRect(52, 0, 24, 64); g.fillStyle = '#a3332a'; g.fillRect(56, 0, 3, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; notes = bankLit(new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 }));
  pane = new THREE.MeshStandardMaterial({ color: '#9fb4b8', roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false });
}
const mesh = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; o.name = 'bank'; return o; }, disc = (r, h, n = 48, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n).rotateX(Math.PI / 2);
function vaultDoor() {
  const r = BANK.vault.r, hinge = new THREE.Group(), door = new THREE.Group(), wheel = new THREE.Group(); hinge.add(door); door.position.x = r + 0.3; hinge.position.x = -(r + 0.3);
  door.add(mesh(disc(r + 0.16, 0.16), steel, 0, 0, 0.16), mesh(disc(r - 0.02, 0.42, 48, r + 0.02), steel, 0, 0, -0.08), mesh(disc(r - 0.16, 0.05), dark, 0, 0, 0.25), mesh(disc(r - 0.24, 0.07, 48, r - 0.3), steel, 0, 0, 0.28), mesh(new THREE.TorusGeometry(r + 0.06, 0.035, 10, 56), brass, 0, 0, 0.24), mesh(disc(r - 0.1, 0.03), brass, 0, 0, -0.3));
  const bolts = []; for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283; door.add(mesh(new THREE.SphereGeometry(0.035, 10, 8), dark, Math.cos(a) * (r + 0.1), Math.sin(a) * (r + 0.1), 0.24)); if (k % 2) { const b = mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.3, 14).rotateZ(Math.PI / 2), brass, Math.cos(a) * r, Math.sin(a) * r, -0.16, 0, 0, a); b.userData.a = a; door.add(b); bolts.push(b); const rod = mesh(new THREE.CylinderGeometry(0.028, 0.028, r - 0.35, 10).rotateZ(Math.PI / 2), dark, Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, 0.33, 0, 0, a); door.add(rod); } }
  wheel.position.z = 0.46; wheel.add(mesh(new THREE.TorusGeometry(0.34, 0.028, 10, 40), brass), mesh(disc(0.11, 0.12, 24), brass)); for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283; wheel.add(mesh(new THREE.CylinderGeometry(0.02, 0.026, 0.42, 10).translate(0, 0.21, 0), brass, 0, 0, 0, 0, 0, a), mesh(new THREE.SphereGeometry(0.045, 12, 10), dark, -Math.sin(a) * 0.43, Math.cos(a) * 0.43, 0)); } door.add(mesh(disc(0.07, 0.3, 18), dark, 0, 0, 0.36), wheel);
  for (const s of [-1, 1]) { door.add(mesh(disc(0.1, 0.07, 30), dark, s * 0.24, 0.62, 0.33), mesh(disc(0.055, 0.1, 20), brass, s * 0.24, 0.62, 0.36)); hinge.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.34, 20), dark, -0.1, s * 0.62, 0.16), mesh(new THREE.BoxGeometry(0.62, 0.2, 0.13), steel, 0.24, s * 0.62, 0.24)); }
  return { hinge, wheel, bolts };
}
function ring() { const r = BANK.vault.r, s = new THREE.Shape(), q = r + 0.3; s.moveTo(-q, -BANK.vault.h); s.lineTo(q, -BANK.vault.h); s.lineTo(q, q); s.lineTo(-q, q); s.closePath(); const h = new THREE.Path(); h.absarc(0, 0, r + 0.03, 0, Math.PI * 2, true); s.holes.push(h); const g = new THREE.Group(); g.add(mesh(new THREE.ExtrudeGeometry(s, { depth: 0.34, bevelEnabled: false, curveSegments: 40 }), steel, 0, 0, -0.17)); for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283; if (Math.sin(a) * (r + 0.2) > -BANK.vault.h + 0.05) g.add(mesh(new THREE.SphereGeometry(0.035, 10, 8), dark, Math.cos(a) * (r + 0.21), Math.sin(a) * (r + 0.21), 0.18)); } return g; }
// a pile: bundles of notes, a sack or two, some gold
function pile(n, r) {
  const g = new THREE.Group(), B = new THREE.BoxGeometry(0.17, 0.06, 0.08), add = (x, y, z, a) => { const o = mesh(B, notes, x, y, z, 0, a); o.castShadow = false; g.add(o); }; const cart = n === 4;
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { const h = 2 + (r() * 4 | 0); for (let k = 0; k < h; k++) add(-0.5 + i * 0.19, 0.03 + k * 0.061, -0.12 + j * 0.1, (r() - 0.5) * 0.12); }
  if (cart || n % 2) for (let i = 0; i < 5; i++) for (let k = 0; k < (i % 2 ? 2 : 1); k++) g.add(mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.2, 4, 1).rotateY(Math.PI / 4).rotateX(Math.PI / 2), gold, -0.4 + i * 0.13, 0.035 + k * 0.07, 0.21, 0, 0, 0)); if (!cart) { const s = mesh(new THREE.SphereGeometry(0.2, 18, 12), sackM, 0.62, 0.17, 0); s.scale.set(0.9, 0.95, 0.85); g.add(s, mesh(new THREE.CylinderGeometry(0.1, 0.05, 0.12, 12), sackM, 0.62, 0.38, 0)); } return g;
}
export function buildBanks(sc) {
  stuff(); for (const [i, B] of BANKS.entries()) {
    const g = new THREE.Group(), r = rng(300 + i), V = BANK.vault, y = B.y + BANK.up, K = { B, i, y, g, inside: town.bankRooms[i], door: vaultDoor(), open: 0, work: 0, taken: new Set(), day: 0, hot: 0, piles: [], tills: [], guards: [], block: town.bankDoors[i], x: B.x, z: B.z, name: 'Bank', kind: 'bank' };
    g.position.set(B.x, y, B.z); g.rotation.y = B.yaw; const d = new THREE.Group(); d.position.set(V.u, V.h, BANK.back); d.add(ring(), K.door.hinge); g.add(d); K.w = K.door.hinge;
    PILES.forEach(([u, v], n) => { const p = pile(n, r); p.position.set(u, n === 4 ? 0.85 : 1.07, v - (n === 4 ? 0 : 0.78)); g.add(p); K.piles.push(p); if (n < 4) { const q = pile(n + 1, r); q.position.set(0, -0.55, 0); p.add(q); } }); TILLS.forEach(([u, v]) => { const p = new THREE.Group(); for (let k = 0; k < 4; k++) { const o = mesh(new THREE.BoxGeometry(0.17, 0.05, 0.08), notes, k * 0.2 - 0.3, 0.86, 0.35); p.add(o); } p.position.set(u, 0, v); g.add(p); K.tills.push(p); });
    for (const [u, v, a] of PANES) { const p = mesh(new THREE.PlaneGeometry(PANE[0], PANE[1]), pane, u, PANE[2], v, 0, a); p.castShadow = false; p.material.side = THREE.DoubleSide; g.add(p); } g.visible = K.inside.visible = false; sc.add(g, K.inside); banks.list.push(K);
  }
  show(); me = null;
}
const shut = K => K.open < 1 && !(K.day && days.n - K.day < banks.refill && K.was);
function setBlock(K) { const b = K.block, o = K.open > 0.55; b.y0 = o ? -1e4 : K.B.y - 1; b.y1 = b.top = o ? -9e3 : K.B.y + 6; }
// (as the save, or the days, have it)
function show() { for (const K of banks.list) { if (K.day && days.n - K.day >= banks.refill) { K.day = 0; K.taken.clear(); K.open = K.work = 0; } K.piles.forEach((p, i) => { p.visible = !K.taken.has(i); }); K.tills.forEach((p, i) => { p.visible = !K.taken.has(10 + i); }); swing(K); setBlock(K); } }
function swing(K) { const e = clamp((K.open - 0.25) / 0.75, 0, 1), s = e * e * (3 - 2 * e); K.w.rotation.y = -s * 1.95; K.door.wheel.rotation.z = -Math.min(1, K.open * 4) * 7 - K.work * 0.35; const b = Math.min(1, K.open * 5) * 0.16; for (const o of K.door.bolts) { const r = BANK.vault.r - b; o.position.x = Math.cos(o.userData.a) * r; o.position.y = Math.sin(o.userData.a) * r; } }
part('banks', { get: () => ({ sack: banks.sack, L: banks.list.map(K => [K.day, [...K.taken], K.open >= 1 ? 1 : 0]) }), set: v => { banks.sack = Math.max(0, +v?.sack || 0); banks.list.forEach((K, i) => { const q = v?.L?.[i]; K.day = +q?.[0] || 0; K.taken = new Set(q?.[1] || []); K.open = q?.[2] ? 1 : 0; K.work = 0; K.hot = 0; }); show(); } });

/* ---------- the bell ---------- */
export function bell(K, why) { if (share.on || !K) return; const was = K.hot > 0; K.hot = Math.max(K.hot, 60); K.know = 9; if (was) return; bellT = 0; banks.hot = K; tell(why, 4600); emit('alarm', { at: 'the bank' }); emit('robbery', { at: K.B.town }); }
on('gunshot', at => { if (me) for (const K of banks.list) if (Math.hypot(at.x - K.x, at.z - K.z) < 32 && Math.hypot(me.pos.x - at.x, me.pos.z - at.z) < 12) bell(K, 'They have heard the shot. The bell is ringing, and every guard of the bank is after you'); });
on('bomb', at => { for (const K of banks.list) if (Math.hypot(at.x - K.x, at.z - K.z) < 45) bell(K, 'The bell of the bank is ringing. Its guards shoot'); });
on('blackout', () => { const had = banks.sack; banks.sack = 0; for (const K of banks.list) { K.hot = K.work = 0; } banks.hot = null; if (had) setTimeout(() => tell(`The bank has its ${cr(had)} back`, 4600), 3600); });
const _g = new THREE.Vector3(), _d = new THREE.Vector3(), free = m => !m.fight || /^(return|look|calm)$/.test(m.fight.mode);
const sees = (m, p, d) => { _g.set(m.pos.x, m.pos.y + 1.55, m.pos.z); _d.set(p.pos.x - m.pos.x, p.pos.y + heartOf(p) - _g.y, p.pos.z - m.pos.z).normalize(); return !trace(_g, _d, 0.6, d - 0.8); };
const within = (K, p) => { const [u, v] = inBank(K.B, p.pos.x, p.pos.z); return Math.abs(u) < BANK.hw && Math.abs(v) < BANK.hd && p.pos.y < K.y + 4 ? [u, v] : null; };
function watch(K, p, d) {
  const L = people.list.filter(m => m.bank === K.B.id && !m.dead && m.body); K.guards = L; for (const m of L) if (free(m)) handGun(m); if (p.knockedOut || share.on) return;
  const at = within(K, p), by = L.filter(m => m.dist < (K.hot > 0 ? 70 : 24) && sees(m, p, m.dist)); K.seen = by.length;
  if (K.hot <= 0) {
    const m = by[0]; if (L.some(m => m.fight && !free(m))) { bell(K, 'You have laid hands on a guard. The bell is ringing'); return; }
    if (m && p.gunOut && !p.drive && d < 24) { K.gunT = (K.gunT || 0) + 0.3; if (K.gunT === 0.3) { tell('Put the gun away, or they shoot', 2400); sayTo(m, 'oi'); } if (K.gunT > 1.4) bell(K, 'They have seen the gun. The bell is ringing, and every guard of the bank is after you'); } else K.gunT = 0;
    if (at && at[1] < BANK.counter - 0.2 && m) { K.backT = (K.backT || 0) + 0.3; if (K.backT === 0.3) { tell('Nobody goes behind the counter. Back, or they shoot', 2600); sayTo(m, 'leave'); } if (K.backT > 2.4) bell(K, 'You were told. The bell is ringing, and every guard of the bank is after you'); } else K.backT = Math.max(0, (K.backT || 0) - 0.1);
    if (!K.told && at) { K.told = true; tell(`The Valley & Northern Bank. ${L.length ? 'Its guards are armed' : 'Nobody is on guard'}. The vault is behind the counter`, 5200); }
  } else { if (by.length) { K.hot = Math.max(K.hot, 40); K.know = 9; } else K.know = (K.know ?? 9) - 0.3; for (const m of K.know > 0 ? L : by) if (free(m) && (m.drawT = (m.drawT ?? (by.includes(m) ? R() * 0.7 : 0.8 + R() * 2.2)) - 0.3) <= 0) { m.drawT = undefined; setOn(m, p, R() < 0.4 ? 'who' : 'asked'); } }
}
/* ---------- your side of it ---------- */
const spot = (K, u, v, p, r) => { const [x, z] = bankAt(K.B, u, v); return Math.hypot(x - p.pos.x, z - p.pos.z) < r; };
function offer(K, p) {
  banks.prompt = ''; K.at = null; const q = within(K, p); if (!q || p.drive || p.mount || p.busy || p.knockedOut) return; if (q[1] > BANK.counter) return;
  if (K.open < 1 && spot(K, 0, BANK.back + 0.9, p, 1.5)) { if (!K.working && K.open === 0) { K.at = 'lock'; banks.prompt = K.work > 0 ? 'Go on with the lock' : 'Break the lock of the vault'; } return; }
  if (K.open >= 1) for (let i = 0; i < PILES.length; i++) if (!K.taken.has(i) && spot(K, PILES[i][0], i === 4 ? PILES[i][1] : PILES[i][1] + 0.6, p, i === 4 ? 1.15 : 0.95)) { K.at = i; banks.prompt = `Take the money (${cr(worthOf(K, i))})`; return; }
  for (let i = 0; i < TILLS.length; i++) if (!K.taken.has(10 + i) && spot(K, ...TILLS[i], p, 0.9)) { K.at = 10 + i; banks.prompt = 'Empty the till'; return; }
}
const worthOf = (K, i) => i >= 10 ? TILL : Math.round(K.B.take * SHARE[i] / 50) * 50;
export function bankInteract(p) {
  const K = banks.near; if (!K || K.at == null || !banks.prompt) return false; if (share.on) { tell('With friends about, the vault stays shut', 3000); return true; }
  if (K.at === 'lock') { K.working = true; tell('Stay at the lock until it gives', 2800); if (K.guards.length && K.hot <= 0 && K.seen) bell(K, 'They have seen you at the vault. The bell is ringing'); return true; }
  const i = K.at, n = worthOf(K, i); K.taken.add(i); K.day ||= days.n; K.was = true; banks.sack += n; show(); gunWork({ f: p.pos, dy: 1 }, 'shotgun', 'Shut', 0.3); tell(`${cr(n)} in the bag. ${i < 10 && PILES.every((_, q) => K.taken.has(q)) ? 'The vault is empty. Get clear of them' : 'It is yours once you are clear of them'}`, 3200);
  if (K.hot <= 0) { if (K.seen) bell(K, 'They have seen you take it. The bell is ringing'); else K.hush = 25; } return true;
}
function gauge(K) { if (!el) { el = document.createElement('div'); el.id = 'heist'; el.innerHTML = '<b></b><i><u></u></i><span></span>'; document.body.append(el); } const work = K?.working && K.open === 0, k = `${banks.sack}|${work ? Math.round(K.work / banks.lock * 50) : ''}|${K?.hot > 0 ? 1 : 0}`; if (k === ui) return; ui = k; el.classList.toggle('on', !!(work || banks.sack)); el.classList.toggle('work', !!work); el.classList.toggle('hot', K?.hot > 0); el.children[0].textContent = work ? 'The lock of the vault' : `In the bag: ${cr(banks.sack)}`; el.querySelector('u').style.width = work ? K.work / banks.lock * 100 + '%' : 0; el.children[2].textContent = work ? 'Stay beside it' : 'Get clear of the guards'; }
/** each frame; busy: a story is told */
export function updateBanks(dt, p, camera, busy) {
  me = p; if (!banks.list.length) return; let N = null, nd = 1e9; for (const K of banks.list) { const d = Math.hypot(p.pos.x - K.x, p.pos.z - K.z); K.g.visible = K.inside.visible = d < 110; if (d < nd) { nd = d; N = K; } }
  if (!N) return;   // (no place to speak of: between two seats, for a frame)
  if (banks.near !== N) { banks.near = N; } people.bankGuards = nd < 90 ? 7 : 0; banks.prompt = ''; if (busy) { for (const K of banks.list) K.hot = 0; gauge(null); return; }
  if (nd < 110) { const c = Math.cos(N.B.yaw), s = Math.sin(N.B.yaw); [...LAMPS, [0, -4.5]].forEach(([u, v], i) => { AT[i].set(N.x + u * c + v * s, N.y + (i < LAMPS.length ? 3.5 : 4.2), N.z - u * s + v * c); U.uBk.value[i].copy(AT[i]).applyMatrix4(camera.matrixWorldInverse); }); houses.more = nd < 14 ? [...AT].sort((a, b) => a.distanceToSquared(p.pos) - b.distanceToSquared(p.pos)).slice(0, 2).map(at => ({ at, I: 2.6 })) : null; if (days.n !== N.dayWas) { N.dayWas = days.n; show(); } } else houses.more = null;
  if (nd < 90 && (lookT -= dt) <= 0) { lookT = 0.3; watch(N, p, nd); }
  if (nd < 30) offer(N, p); const K = N;
  // at the lock: as long as you stand there
  if (K.working) { const there = nd < 20 && spot(K, 0, BANK.back + 0.9, p, 1.7) && !p.knockedOut && !p.drive; if (!there) { K.working = false; if (!p.knockedOut && K.open === 0) tell('You have left the lock. What is done of it stays done', 2600); } else if (K.open === 0) { K.work += dt; if ((K.tick = (K.tick || 0) - dt) <= 0) { K.tick = 0.11 + R() * 0.2; const [x, z] = bankAt(K.B, (R() - 0.5) * 0.4, BANK.back + 0.4); gunClick({ x, y: K.y + 1.4, z }, R() < 0.25 ? 'stone' : 'tin', 0.5); if (R() < 0.3) puff(x, K.y + 1.4, z, 0.12); } if (K.work >= banks.lock) { K.open = 0.001; K.was = true; gunWork({ f: p.pos, dy: 1.2 }, 'rifle', 'Open', 1); tell('The lock has given. Five piles of it, and the guards are on their way', 3600); if (K.hot <= 0 && K.guards.length) bell(K, 'The vault has a bell of its own. They are coming'); } swing(K); } }
  if (K.open > 0 && K.open < 1) { K.open = Math.min(1, K.open + dt / 3.4); K.working = false; swing(K); setBlock(K); if (K.open >= 1) { K.day ||= days.n; gunClick({ x: K.x, y: K.y + 1, z: K.z }, 'stone', 1); } }
  if (K.hush > 0 && (K.hush -= dt) <= 0 && nd < 60) bell(K, 'The bank has found the money gone. The bell is ringing');
  for (const q of banks.list) if (q.hot > 0) { q.hot = Math.max(0, q.hot - dt); if (q === K && nd < 220 && (bellT -= dt) <= 0) { bellT = 3.9; const [x, z] = bankAt(q.B, 6.4, BANK.hd + 0.4); bankBell({ x, y: q.y + 4.8, z }, 4); } const d = Math.hypot(p.pos.x - q.x, p.pos.z - q.z); if (d > 170) q.hot = 0; if (q.hot <= 0 && !p.knockedOut) { if (banks.hot === q) banks.hot = null; if (!banks.sack) tell('The bell has stopped. Nobody from the bank is after you any more', 3600); } }
  if (banks.sack > 0 && !p.knockedOut && !banks.list.some(q => q.hot > 0) && nd > 70) { const n = banks.sack; banks.sack = 0; getPurse().money += n; savePurse(); tell(`You are clear of them, and ${cr(n)} better off`, 5600); emit('robbed', { n }); }
  gauge(K);
}
