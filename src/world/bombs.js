// Bombs, dropped by hand out of the old aeroplanes: a rack of them in each (planes.js: K.rack), filled again standing on any strip. While you
// fly there is a ring on the ground where one would come down if you let it go now, as wide as it does harm; red when somebody or
// something is in it. The bomber has two, great ones, under a parachute: a hundred metres each way, and a cloud over it (mushroom.js).
// What they leave, and how it is put right in two or three days: ruins.js. How they fall: fallStep, pure, used by the ring and by the bomb alike, so it lands where the ring was.
import * as THREE from 'three';
import { hAt, waterAt } from './data.js';
import { gAt } from './bridges.js';
import { solidAt } from './ballistics.js';
import { people, hitPerson, scarePeople, diesToo } from './people.js';
import { animals, hurtAnimal, scareAnimals, oursAlone } from './animals.js';
import { rouseNear, keepersFall } from './keepers.js';
import { jeeps, topple, mend, leaveJeep } from './jeeps.js';
import { panes, breakPane } from './glass.js';
import { planes, wreckPlane, planeHome } from './planes.js';
import { tankHit } from './tank.js';
import { ruins, addRuin, burnOut, cool as coolDown, mending } from './ruins.js';
import { buildMushroom, updateMushroom, rise } from './mushroom.js';
import { houses } from './houses.js';
import { days } from '../player/rest.js';
import { untouchable } from '../characters/profiles.js';
import { blast as blastSound, greatBlast, bombWhistle, wantBlasts } from '../audio/nature.js';
import { emit } from '../core/events.js';
import { share } from '../core/share.js';
import { fallStep } from './flight.js';

/** wide: the metres within which it does harm; onHurt(dmg, from): you were too near; shake(k) */
export const bombs = { wide: 12, great: 100, high: 45, onToast: null, onHurt: null, shake: null, aim: null, sighting: false, fell: 0, list: [] };
const DT = 1 / 40; let scene = null, ring = null, body = null, cool = 0, aimT = 0, greatT = 0, told = null, clock = 0;

/* ---------- where it comes down ---------- */
function meets(b) { const g = Math.max(gAt(b.x, b.z), waterAt(b.x, b.z)); if (b.y <= g + 0.05) { b.y = g; return true; } const over = b.y - hAt(b.x, b.z); return over < 14 && !!solidAt(b.x, b.y, b.z, over); }
const start = j => { const s = j.S, v = s.speed * Math.cos(s.pitch); return { x: s.x, y: s.y + 0.1, z: s.z, vx: Math.sin(s.yaw) * v, vy: s.vy, vz: Math.cos(s.yaw) * v, t: 0, chute: !!j.K.great }; };
const wideOf = j => j.K.great ? bombs.great : bombs.wide, nearHome = (p, r) => !!houses.home && Math.hypot(p.x - houses.home.x, p.z - houses.home.z) < r;
export function whereFrom(j) { const b = start(j); while (b.t < (b.chute ? 60 : 14)) { fallStep(b, b.chute ? DT * 2 : DT); if (meets(b)) return b; } return null; }

/* ---------- letting one go ---------- */
export function dropBomb(player) {
  const j = player.drive; if (!j?.plane || cool > 0) return false; if (!j.K.rack) { bombs.onToast?.('This one was made for stunts: it carries no bombs', 2400); cool = 1; return false; } if (!j.S.air || j.alt < 6) { bombs.onToast?.(j.S.air ? 'Too low: higher first' : 'Get into the air first', 1800); cool = 0.6; return false; }
  const G = j.K.great, p = whereFrom(j); if (G && j.bombs > 0 && j.alt < bombs.high) { bombs.onToast?.(`Too low for this one: ${bombs.high} metres up, or it takes you with it`, 2600); cool = 0.8; return false; }
  if (p && nearHome(p, G ? 135 : 24)) { bombs.onToast?.('Not here. That is your own home down there', 2600); cool = 0.8; return false; }
  if (!(j.bombs > 0)) { bombs.onToast?.('No bombs left. Stand on a strip and the rack is filled again', 3600); cool = 1; return false; }
  j.bombs--; cool = 0.35; const b = start(j); b.m = (G ? great : body).clone(); b.m.visible = true; b.chute = !!G; b.yaw = j.yaw; b.j = j; scene.add(b.m); bombs.list.push(b); bombWhistle(b, p?.t || 2); if (G) bombs.onToast?.('It is away. Full speed, and get clear', 3600); return true;
}

/* ---------- the blast ---------- */
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** mine: it was yours, and does its harm from here (a friend's does it in their game, and only what it does to houses, jeeps and the ground is done here too) */
export function blast(x, y, z, mine = true, player = null, G = false, shell = null) {   // (shell: out of a tank: { wide, theirs: fired at you, struck: what it was })
  const at = { x, y, z }, R = G ? bombs.great : shell ? shell.wide : bombs.wide, wet = waterAt(x, z) > hAt(x, z) + 0.3 && y < waterAt(x, z) + 0.6; bombs.fell++; const off = player ? Math.hypot(player.pos.x - x, player.pos.y - y, player.pos.z - z) : 1e9;
  if (G) { rise(x, y, z); greatBlast(at); if (off < 1600) flash(1 - off / 2200); if (off < 900) setTimeout(() => bombs.shake?.(3.4 * (1 - off / 900)), off / 343 * 1000); } else { show(at, wet); blastSound(at); if (off < 120) bombs.shake?.(1.3 * (1 - off / 120)); }
  if ((!wet || G) && !shell) addRuin(x, y, z, G);
  const d2 = o => flat(o.pos, at), burns = G ? 58 : R * 0.45; if (mine && player?.drive && !player.drive.plane && !player.drive.tank && d2(player.drive) < burns) leaveJeep(player);
  for (const j of jeeps.list) {
    const d = d2(j); if (j.tank) { if (!j.remote && j !== shell?.struck && d < (G ? 80 : R * 0.75)) tankHit(j, G ? 100 : 60 * (1 - d / R), 'bomb', player); continue; } if (d > R * 0.75 || j.remote || player?.drive === j) continue; const dx = (j.pos.x - x) / (d || 1), dz = (j.pos.z - z) / (d || 1), v = 9 * (1 - d / R);
    if (mine && j.npc) jeeps.onKnock?.(j, 14, dx, dz); if (!j.fall && d < R * 0.6) topple(j, dx * Math.cos(j.yaw) - dz * Math.sin(j.yaw) > 0 ? -1 : 1); if (mine || d >= burns) j.push = { x: dx * v, z: dz * v, spin: (d % 1 - 0.5) * 3 }; if (d < burns) burnOut(j); }
  for (const j of planes.list) if (j !== player?.drive && !j.remote && d2(j) < (G ? 80 : R * 0.7)) { wreckPlane(j); burnOut(j); }
  if (!mine) return; if (share.on) share.ev?.({ e: 'bomb', i: 0, w: shell ? shell.wide : 0, x: +x.toFixed(1), y: +y.toFixed(1), z: +z.toFixed(1), g: G ? 1 : 0 });
  if (G) for (const i of keepersFall(at, 72)) if (share.on) share.ev?.({ e: 'keeper', i });
  if (shell?.theirs) { if (off < R && player && !player.drive?.tank) bombs.onHurt?.(58 * (1 - off / R) + 8, at); return; }   // (the army's own: it is you they fire at)
  rouseNear(at, G ? 0 : 24); scareAnimals(at, G ? 600 : 220); const kill = people.onKill; let feud = 0;   // (nobody can say who it was that let the great one go: one family at most is after you)
  if (G) people.onKill = (...a) => { if (!feud++) kill?.(...a); };
  try {
    for (const m of [...people.list]) {
      if (m.dead || flat(m.pos, at) >= R || Math.abs(m.pos.y - y) > (G ? 70 : R)) continue; const d = Math.hypot(m.pos.x - x, m.pos.y + 0.9 - y, m.pos.z - z);
      if (m.body) { if (m.room && d > (G ? 70 : 6)) continue; hitPerson(m, G ? 420 * (1 - d / R) + 25 : 300 * Math.max(0.12, 1 - d / R), { x, z }, 'gun'); }   // (walls keep it off whoever is in a room)
      else if (G && d < 72 && !m.g.away && !m.lent && !m.home && m.nid < 900 && !untouchable(m)) { diesToo(m, m.pos.x, m.pos.z, m.yaw, false, days.n, true); if (m.dead && share.on) share.ev?.({ e: 'dead', i: m.nid, x: +m.pos.x.toFixed(2), z: +m.pos.z.toFixed(2), y: +m.yaw.toFixed(2), s: 0 }); }
    }
  } finally { people.onKill = kill; }
  scarePeople(at, G ? 320 : 90);
  for (const a of animals.list) if (!a.dead && flat(a.pos, at) < R && !oursAlone(a)) hurtAnimal(a, (G ? 700 : 300) * (1 - flat(a.pos, at) / R), at);
  // (windows: of the great one those beyond the houses that fall in)
  let n = 0; const a = G ? 95 : 0, b = G ? 170 : 21; for (let i = 0; i < panes.length && n < 14; i++) { const p = panes[i]; if (Math.abs(p.x - x) > b || Math.abs(p.z - z) > b) continue; const d = Math.hypot(p.x - x, p.y - y, p.z - z); if (d < b && d > a && (!G || i % 5 === 0) && breakPane(i, new THREE.Vector3(p.x - x, 0, p.z - z).normalize())) n++; }
  if (off < R && !player?.drive?.tank) bombs.onHurt?.((G ? 260 : 95) * (1 - off / R) + 8, at); emit('bomb', at);
}
mending.find = (plane, i) => (plane ? planes.list : jeeps.list)[i]; mending.back = o => { if (o.plane) planeHome(o); else mend(o); }; mending.wreck = o => { if (o.plane) wreckPlane(o); };
// the light of it: the whole sight goes white, and comes back slowly (much less, for whoever has asked for little movement)
let white = null; function flash(k) {
  if (k <= 0) return; if (!white) { white = document.createElement('div'); white.id = 'flash'; white.style.cssText = 'position:fixed;inset:0;background:#fffaf0;pointer-events:none;opacity:0;z-index:5'; document.body.append(white); }
  const most = (matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.35 : 0.97) * Math.min(1, 0.35 + k); white.animate([{ opacity: most }, { opacity: most, offset: 0.12 }, { opacity: most * 0.35, offset: 0.4 }, { opacity: 0 }], { duration: 3400, easing: 'ease-out' });
}

/* ---------- what is seen of it: fire, smoke, earth thrown up, a scorched place ---------- */
const N = 900, U = { uT: { value: 0 }, uLight: { value: 1 } }; let cloud = null, ci = 0, last = -99;
function bit(p, v, c, size, life, kind) {
  const a = cloud.geometry.attributes, j = ci; ci = (ci + 1) % N; a.aP.setXYZW(j, p[0], p[1], p[2], clock); a.aV.setXYZW(j, v[0], v[1], v[2], life); a.aC.setXYZW(j, c[0], c[1], c[2], c[3]); a.aK.setXYZW(j, size, kind, Math.random() * 6.283, Math.random());
  for (const q of [a.aP, a.aV, a.aC, a.aK]) { q.addUpdateRange(j * 4, 4); q.needsUpdate = true; } last = clock; cloud.visible = true;
}
const rnd = (a, b) => a + Math.random() * (b - a), round = r => { const a = Math.random() * 6.283, k = Math.sqrt(Math.random()) * r; return [Math.cos(a) * k, Math.sin(a) * k]; };
/** a ball of smoke, with fire in it or not: from a gun, or burst in the air (tank.js, fort.js) */
export function puff(x, y, z, size = 2, hot = false) { if (!cloud) return; const g = rnd(0.1, 0.24); if (hot) bit([x, y, z], [rnd(-1, 1), rnd(0, 2), rnd(-1, 1)], [1, rnd(0.5, 0.8), 0.25, 1], size * 1.3, 0.28, 0); bit([x, y, z], [rnd(-1, 1), rnd(0.4, 1.6), rnd(-1, 1)], [g, g, g, 0.7], size, rnd(1.4, 3), 1); }
/** steam or smoke from a chimney: how it goes, how grey, how thick, how big, how long it lasts (railway.js) */
export const steam = (x, y, z, vx, vy, vz, g, a, size, life) => { if (cloud) bit([x, y, z], [vx, vy, vz], [g, g, g, a], size, life, 1); };
/** something heavy into the lake: columns of spray, and foam that lies there a while */
export function splash(x, y, z, k = 1) { if (!cloud) return; for (let n = 0; n < k; n++) show({ x: x + rnd(-1.5, 1.5) * n, y, z: z + rnd(-1.5, 1.5) * n }, true); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, r = rnd(2, 4); bit([x + Math.cos(a) * r, y + 0.2, z + Math.sin(a) * r], [Math.cos(a) * rnd(2, 5), rnd(0.4, 1.6), Math.sin(a) * rnd(2, 5)], [0.8, 0.86, 0.9, 0.26], rnd(0.6, 1.3), rnd(1.4, 2.6), 1); } }
function show(at, wet) {
  const { x, y, z } = at; if (!cloud) return;
  if (wet) { for (let i = 0; i < 46; i++) { const [a, b] = round(1.6); bit([x + a, y, z + b], [a * 1.5, rnd(7, 19), b * 1.5], [0.8, 0.88, 0.92, 0.75], rnd(0.7, 1.8), rnd(2, 3.4), 2); } return; }
  for (let i = 0; i < 26; i++) { const [a, b] = round(2.2); bit([x + a, y + rnd(0.4, 2), z + b], [a * 3.4, rnd(2, 8), b * 3.4], [1, rnd(0.42, 0.75), 0.16, 1], rnd(2.4, 4.4), rnd(0.35, 0.8), 0); }
  for (let i = 0; i < 40; i++) { const [a, b] = round(2.6), g = rnd(0.07, 0.2); bit([x + a, y + rnd(0.3, 2), z + b], [a * 1.7, rnd(2.5, 9), b * 1.7], [g, g * 0.95, g * 0.88, 0.75], rnd(2.4, 4.6), rnd(4, 9), 1); }
  for (let i = 0; i < 44; i++) { const [a, b] = round(1.2), g = rnd(0.6, 1.1); bit([x + a, y + 0.2, z + b], [a * rnd(4, 9), rnd(6, 17), b * rnd(4, 9)], [0.2 * g, 0.145 * g, 0.09 * g, 1], rnd(0.12, 0.5), rnd(1.4, 2.8), 2); }
}
// it goes on burning and smoking for a while
let smokeT = 0;
function smoulder(dt, player) {
  coolDown(dt); if ((smokeT -= dt) > 0) return; smokeT = 0.16; const L = ruins.list.filter(r => r.heat > 0.05 && Math.hypot(r.x - player.pos.x, r.z - player.pos.z) < 420); if (!L.length) return;
  for (let n = 0; n < Math.min(3, L.length); n++) { const r = L[Math.random() * L.length | 0], [a, b] = round(r.great ? 60 : 4.5), x = r.x + a, z = r.z + b, y = hAt(x, z), g = rnd(0.05, 0.15), big = r.great ? 2.2 : 1; bit([x, y + 0.5, z], [0, rnd(1.4, 3) * big, 0], [g, g, g * 0.95, 0.5 * r.heat + 0.12], rnd(1.2, 2.6) * big, rnd(5, 9), 1); if (Math.random() < r.heat) bit([x, y + 0.4, z], [0, rnd(0.6, 1.6), 0], [1, rnd(0.4, 0.6), 0.14, 1], rnd(0.7, 1.7) * big, rnd(0.4, 0.9), 0); }
}

let great = null;
export function buildBombs(sc, low = false) {
  scene = sc; buildMushroom(sc, low); const olive = new THREE.MeshStandardMaterial({ color: '#4a4c38', roughness: 0.6, metalness: 0.3 }); body = new THREE.Group();
  const add = (g, m = olive) => { const o = new THREE.Mesh(g, m); o.castShadow = true; body.add(o); }; add(new THREE.LatheGeometry([[0, 0.42], [0.07, 0.36], [0.12, 0.22], [0.125, 0], [0.09, -0.22], [0.035, -0.4], [0, -0.42]].map(p => new THREE.Vector2(...p)).reverse(), 14).rotateX(Math.PI / 2)); for (const a of [0, 1, 2, 3]) add(new THREE.BoxGeometry(0.012, 0.15, 0.2).translate(0, 0.1, -0.4).rotateZ(a * Math.PI / 2));
  // the great one: as long as a man, fat, with a box of fins and its parachute
  great = new THREE.Group(); const put = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = true; great.add(o); return o; }, dark = new THREE.MeshStandardMaterial({ color: '#23251f', roughness: 0.55, metalness: 0.4 }), red = new THREE.MeshStandardMaterial({ color: '#8f2a1c', roughness: 0.6 }), cloth = new THREE.MeshStandardMaterial({ color: '#e4ddc8', roughness: 0.9, side: THREE.DoubleSide });
  put(new THREE.LatheGeometry([[0, 1.15], [0.28, 1.05], [0.52, 0.72], [0.6, 0.25], [0.58, -0.2], [0.42, -0.75], [0.24, -1.15], [0, -1.2]].map(p => new THREE.Vector2(...p)).reverse(), 24).rotateX(Math.PI / 2), dark); put(new THREE.TorusGeometry(0.59, 0.03, 8, 28).translate(0, 0, 0.3), red); for (const [w, h, x, y] of [[1, 0.03, 0, 0.5], [1, 0.03, 0, -0.5], [0.03, 1, 0.5, 0], [0.03, 1, -0.5, 0]]) put(new THREE.BoxGeometry(w, h, 0.55).translate(x, y, -1.2), dark);
  const chute = put(new THREE.SphereGeometry(2.6, 24, 8, 0, 6.283, 0, 1.25).rotateX(-Math.PI / 2).translate(0, 0, -4.6), cloth); chute.name = 'chute'; for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283, A = new THREE.Vector3(Math.cos(a) * 2.46, Math.sin(a) * 2.46, -5.4), B = new THREE.Vector3(0, 0, -1.4), l = A.distanceTo(B); chute.add(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, l, 4).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), A.clone().sub(B).normalize())).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2), cloth)); }
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.instanceCount = N; for (const n of ['aP', 'aV', 'aC', 'aK']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(THREE.DynamicDrawUsage); if (n === 'aP') a.array.fill(-999); g.setAttribute(n, a); }
  // (kind 0: fire, 1: smoke, that rises, slows and goes with the wind, 2: earth or water, that falls again)
  cloud = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 aP, aV, aC, aK; uniform float uT; varying vec4 vC; varying vec2 vP; varying float vK, vS, vF;
      void main(){ float t = uT - aP.w, f = t / aV.w; vP = uv * 2.0 - 1.0; vK = aK.y; vS = aK.w * 40.0; vF = f; if (f < 0.0 || f > 1.0) { gl_Position = vec4(0., 0., 2., 1.); return; }
        float drag = (1.0 - exp(-1.7 * t)) / 1.7; vec3 p = aP.xyz + (aK.y > 1.5 ? vec3(aV.x * t, aV.y * t - 4.9 * t * t, aV.z * t) : aV.xyz * drag + (aK.y > 0.5 ? vec3(0.5, 0.9, 0.3) * t : vec3(0.0)));
        float s = aK.x * (aK.y > 1.5 ? 1.0 : aK.y > 0.5 ? 0.7 + 2.2 * sqrt(f) : 0.6 + 0.9 * sqrt(f)), a = aK.z + (aK.y > 0.5 ? t * 0.25 : 0.0); vec2 o = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * s;
        vec4 mv = viewMatrix * vec4(p, 1.0); mv.xy += o; gl_Position = projectionMatrix * mv; vC = vec4(aC.rgb, aC.a * (1.0 - f) * smoothstep(0.0, 0.06, t)); }`,
    fragmentShader: `uniform float uLight; varying vec4 vC; varying vec2 vP; varying float vK, vS, vF; float h(vec2 p){ vec3 q = fract(p.xyx * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.0), f.x), f.y); }
      void main(){ float r = length(vP), e = n(vP * 2.2 + vS) * 0.6 + n(vP * 5.0 + vS) * 0.4, a = vC.a * smoothstep(1.0, 0.35, r + (e - 0.5) * 0.7) * smoothstep(1.0, 0.72, r); if (a < 0.01) discard;
        if (vK < 0.5) { vec3 c = mix(vC.rgb * 2.2, vec3(3.0, 2.3, 1.1), smoothstep(0.7, 0.1, r + vF)); gl_FragColor = vec4(c * a, a * 0.35); } else gl_FragColor = vec4(vC.rgb * uLight * (0.7 + 0.6 * e) * a, a); }` }));
  cloud.frustumCulled = false; cloud.visible = false; cloud.renderOrder = 6; scene.add(cloud);
  // the ring where it would fall: through whatever stands before it, or a wood would hide it
  // (but not through the aeroplane it is seen past: to the depth test it is all 32 m off)
  const m = new THREE.MeshBasicMaterial({ color: '#fff3d0', transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false }); ring = new THREE.Group(); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 at32 = projectionMatrix * vec4(0.0, 0.0, -32.0, 1.0); gl_Position.z = at32.z / at32.w * gl_Position.w;'); };
  for (const [name, bands, w, l, o] of [['small', [[0.93, 1], [0.2, 0.25]], 0.035, 0.3, 0.62], ['great', [[0.982, 1], [0.06, 0.07]], 0.01, 0.14, 0.9]]) { const g = new THREE.Group(); g.name = name; for (const q of [...bands.map(([a, b]) => new THREE.RingGeometry(a, b, 96)), ...[0, 1, 2, 3].map(k => new THREE.PlaneGeometry(w, l).translate(0, o, 0).rotateZ(k * Math.PI / 2))]) { const e = new THREE.Mesh(q.rotateX(-Math.PI / 2), m); e.renderOrder = 20; e.frustumCulled = false; g.add(e); } ring.add(g); }
  ring.userData.m = m; ring.visible = false; ring.scale.setScalar(bombs.wide); scene.add(ring);
}
const _n = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion();
export function updateBombs(dt, player, day = 1) {
  if (!scene) return; clock += dt; cool = Math.max(0, cool - dt); U.uT.value = clock; U.uLight.value = 0.22 + 0.9 * day; if (cloud.visible && clock - last > 10) cloud.visible = false; updateMushroom(dt, day); smoulder(dt, player);
  for (let i = bombs.list.length - 1; i >= 0; i--) {
    const b = bombs.list[i]; let hit = false; b.left = (b.left || 0) + dt; while (b.left >= DT && !hit) { b.left -= DT; fallStep(b, DT); hit = meets(b) || b.t > (b.chute ? 62 : 16); }
    b.m.position.set(b.x, b.y, b.z); b.m.rotation.set(Math.atan2(-b.vy, Math.hypot(b.vx, b.vz)), b.yaw, 0, 'YXZ'); if (hit) { b.m.removeFromParent(); bombs.list.splice(i, 1); if (b.t < (b.chute ? 62 : 16)) blast(b.x, b.y, b.z, true, player, b.chute); } else if (b.chute) { const o = b.m.getObjectByName('chute'), k = Math.min(1, Math.max(0.02, (b.t - 0.5) / 0.9)); o.visible = b.t > 0.5; o.scale.set(k, k, 0.4 + 0.6 * k); }
  }
  for (const j of planes.list) { j.bombs ??= j.K.rack; if (j.bombs < j.K.rack && !j.S.air && j.speed < 0.5 && planes.stripNear(j.pos.x, j.pos.z, 6)) { j.fillT = (j.fillT || 0) + dt; if (j.fillT > (j.K.great ? 25 : 0.7)) { j.fillT = 0; j.bombs++; if (j.bombs === j.K.rack && player.drive === j) bombs.onToast?.(j.K.great ? 'Another great bomb hangs in the belly' : 'The rack is full', 2400); } } }
  if (player.drive?.plane || player.drive?.tank) wantBlasts(); const j = player.drive?.plane ? player.drive : null, on = !!j && j.S.air && j.alt > 6 && !!j.K.rack && !(j.K.great && !(j.bombs > 0)); if (!on) { ring.visible = false; bombs.aim = null; return; }
  if (told !== j.K) { told = j.K; bombs.onToast?.(j.K.great ? `B: the bombsight, to set a target. A click lets a nuclear bomb go at once. There are ${j.K.rack}. It wants ${bombs.high} metres of height, and takes everything inside the ring` : `B: the bombsight, to set a target. A click lets a bomb go at once, where the ring is. ${j.bombs} of them`, 6500); }
  if (!j.K.great || (greatT -= dt) <= 0) { greatT = 0.1; bombs.aim = whereFrom(j); } const p = bombs.aim; ring.scale.setScalar(wideOf(j)); ring.children[0].visible = !j.K.great; ring.children[1].visible = !!j.K.great; ring.visible = !!p && !bombs.sighting; if (!p) return; const e = 2.5; _n.set(hAt(p.x - e, p.z) - hAt(p.x + e, p.z), 2 * e, hAt(p.x, p.z - e) - hAt(p.x, p.z + e)).normalize(); _q.setFromUnitVectors(UP, _n); ring.position.set(p.x, p.y + 0.3, p.z); ring.quaternion.copy(_q);
  if ((aimT -= dt) <= 0) { aimT = 0.12; const R = wideOf(j), c = q => Math.abs(q.x - p.x) < R && Math.abs(q.z - p.z) < R && flat(q, p) < R; bombs.target = people.list.some(m => m.body && !m.dead && !m.room && !untouchable(m) && !m.cast && c(m.pos)) || jeeps.list.some(o => c(o.pos)) || planes.list.some(o => o !== j && !o.wreck && c(o.pos)) || animals.list.some(a => !a.dead && !oursAlone(a) && c(a.pos)); }
  const m = ring.userData.m; m.color.set(!(j.bombs > 0) ? '#8a8a8a' : bombs.target ? '#ff3b28' : '#fff3d0');
}
