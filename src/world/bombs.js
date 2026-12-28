// Bombs, dropped by hand out of the old aeroplanes: a rack of them in each (planes.js: K.rack), filled again standing on any strip. While you
// fly there is a ring on the ground where one would come down if you let it go now, as wide as it does harm; red when somebody or
// something is in it. How they fall: fallStep, pure, used by the ring and by the bomb alike, so it lands where the ring was.
import * as THREE from 'three';
import { hAt, waterAt } from './data.js';
import { gAt } from './bridges.js';
import { solidAt } from './ballistics.js';
import { people, hitPerson, scarePeople } from './people.js';
import { animals, hurtAnimal, scareAnimals, oursAlone } from './animals.js';
import { rouseNear } from './keepers.js';
import { jeeps, topple } from './jeeps.js';
import { panes, breakPane } from './glass.js';
import { planes, wreckPlane } from './planes.js';
import { untouchable } from '../characters/profiles.js';
import { blast as blastSound, bombWhistle } from '../audio/nature.js';
import { emit } from '../core/events.js';
import { share } from '../core/share.js';
import { fallStep } from './flight.js';

/** wide: the metres within which it does harm; onHurt(dmg, from): you were too near; shake(k) */
export const bombs = { wide: 12, onToast: null, onHurt: null, shake: null, aim: null, fell: 0, list: [] };
const DT = 1 / 40; let scene = null, ring = null, body = null, cool = 0, aimT = 0, told = false, clock = 0;

/* ---------- where it comes down ---------- */
function meets(b) { const g = Math.max(gAt(b.x, b.z), waterAt(b.x, b.z)); if (b.y <= g + 0.05) { b.y = g; return true; } const over = b.y - hAt(b.x, b.z); return over < 14 && !!solidAt(b.x, b.y, b.z, over); }
const start = j => { const s = j.S, v = s.speed * Math.cos(s.pitch); return { x: s.x, y: s.y + 0.1, z: s.z, vx: Math.sin(s.yaw) * v, vy: s.vy, vz: Math.cos(s.yaw) * v, t: 0 }; };
export function whereFrom(j) { const b = start(j); while (b.t < 14) { fallStep(b, DT); if (meets(b)) return b; } return null; }

/* ---------- letting one go ---------- */
export function dropBomb(player) {
  const j = player.drive; if (!j?.plane || cool > 0) return false; if (!j.S.air || j.alt < 6) { bombs.onToast?.(j.S.air ? 'Too low: higher first' : 'Get into the air first', 1800); cool = 0.6; return false; }
  if (!(j.bombs > 0)) { bombs.onToast?.('No bombs left. Stand on a strip and the rack is filled again', 3600); cool = 1; return false; }
  j.bombs--; cool = 0.35; const b = start(j); b.m = body.clone(); b.m.visible = true; b.yaw = j.yaw; b.j = j; scene.add(b.m); bombs.list.push(b); bombWhistle(b, whereFrom(j)?.t || 2); return true;
}

/* ---------- the blast ---------- */
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** mine: it was yours, and does its harm from here (a friend's does it in their game, and is only seen and heard here) */
export function blast(x, y, z, mine = true, player = null) {
  const at = { x, y, z }, R = bombs.wide, wet = waterAt(x, z) > hAt(x, z) + 0.3 && y < waterAt(x, z) + 0.6; bombs.fell++; show(at, wet); blastSound(at); const off = player ? Math.hypot(player.pos.x - x, player.pos.y - y, player.pos.z - z) : 1e9; if (off < 120) bombs.shake?.(1.3 * (1 - off / 120));
  if (!mine) return; if (share.on) share.ev?.({ e: 'bomb', i: 0, x: +x.toFixed(1), y: +y.toFixed(1), z: +z.toFixed(1) });
  rouseNear(at, 24); scareAnimals(at, 220); const near = people.list.filter(m => m.body && !m.dead && flat(m.pos, at) < R && Math.abs(m.pos.y - y) < R);
  for (const m of near) { const d = Math.hypot(m.pos.x - x, m.pos.y + 0.9 - y, m.pos.z - z); if (m.room && d > 3.5) continue; hitPerson(m, 300 * Math.max(0.12, 1 - d / R), { x, z }, 'gun'); }   // (walls keep it off whoever is in a room)
  scarePeople(at, 90);
  for (const a of animals.list) if (!a.dead && flat(a.pos, at) < R && !oursAlone(a)) hurtAnimal(a, 300 * (1 - flat(a.pos, at) / R), at);
  for (const j of jeeps.list) { const d = flat(j.pos, at); if (d > R * 0.75 || j.remote || player?.drive === j) continue; const dx = (j.pos.x - x) / (d || 1), dz = (j.pos.z - z) / (d || 1), v = 9 * (1 - d / R); if (!j.fall && d < R * 0.6) topple(j, dx * Math.cos(j.yaw) - dz * Math.sin(j.yaw) > 0 ? -1 : 1); j.push = { x: dx * v, z: dz * v, spin: (d % 1 - 0.5) * 3 }; }
  for (const j of planes.list) if (j !== player?.drive && !j.remote && !j.wreck && flat(j.pos, at) < R * 0.7) wreckPlane(j);
  let n = 0; for (let i = 0; i < panes.length && n < 14; i++) { const p = panes[i]; if (Math.abs(p.x - x) < 22 && Math.abs(p.z - z) < 22 && Math.hypot(p.x - x, p.y - y, p.z - z) < 21 && breakPane(i, new THREE.Vector3(p.x - x, 0, p.z - z).normalize())) n++; }
  if (off < R) bombs.onHurt?.(95 * (1 - off / R) + 8, at); emit('bomb', at);
}

/* ---------- what is seen of it: fire, smoke, earth thrown up, a scorched place ---------- */
const N = 420, U = { uT: { value: 0 }, uLight: { value: 1 } }; let cloud = null, ci = 0, last = -99; const scars = []; let si = 0;
function bit(p, v, c, size, life, kind) {
  const a = cloud.geometry.attributes, j = ci; ci = (ci + 1) % N; a.aP.setXYZW(j, p[0], p[1], p[2], clock); a.aV.setXYZW(j, v[0], v[1], v[2], life); a.aC.setXYZW(j, c[0], c[1], c[2], c[3]); a.aK.setXYZW(j, size, kind, Math.random() * 6.283, Math.random());
  for (const q of [a.aP, a.aV, a.aC, a.aK]) { q.addUpdateRange(j * 4, 4); q.needsUpdate = true; } last = clock; cloud.visible = true;
}
const rnd = (a, b) => a + Math.random() * (b - a), round = r => { const a = Math.random() * 6.283, k = Math.sqrt(Math.random()) * r; return [Math.cos(a) * k, Math.sin(a) * k]; };
function show(at, wet) {
  const { x, y, z } = at; if (!cloud) return;
  if (wet) { for (let i = 0; i < 46; i++) { const [a, b] = round(1.6); bit([x + a, y, z + b], [a * 1.5, rnd(7, 19), b * 1.5], [0.8, 0.88, 0.92, 0.75], rnd(0.7, 1.8), rnd(2, 3.4), 2); } return; }
  for (let i = 0; i < 26; i++) { const [a, b] = round(2.2); bit([x + a, y + rnd(0.4, 2), z + b], [a * 3.4, rnd(2, 8), b * 3.4], [1, rnd(0.42, 0.75), 0.16, 1], rnd(2.4, 4.4), rnd(0.35, 0.8), 0); }
  for (let i = 0; i < 40; i++) { const [a, b] = round(2.6), g = rnd(0.07, 0.2); bit([x + a, y + rnd(0.3, 2), z + b], [a * 1.7, rnd(2.5, 9), b * 1.7], [g, g * 0.95, g * 0.88, 0.75], rnd(2.4, 4.6), rnd(4, 9), 1); }
  for (let i = 0; i < 44; i++) { const [a, b] = round(1.2), g = rnd(0.6, 1.1); bit([x + a, y + 0.2, z + b], [a * rnd(4, 9), rnd(6, 17), b * rnd(4, 9)], [0.2 * g, 0.145 * g, 0.09 * g, 1], rnd(0.12, 0.5), rnd(1.4, 2.8), 2); }
  if (Math.abs(y - hAt(x, z)) < 1.2) scar(x, z);
}
function scar(x, z) {   // (laid on the ground as it lies)
  const o = scars[si] ||= new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 10, 10).rotateX(-Math.PI / 2), scars[0]?.material || new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: U,
    vertexShader: 'varying vec2 vP; void main(){ vP = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uLight; varying vec2 vP; void main(){ float a = atan(vP.y, vP.x), r = length(vP) * (1.0 + 0.10 * sin(a * 7.0) + 0.07 * sin(a * 17.0 + 1.0)); float s = 1.0 - smoothstep(0.25, 0.95, r); gl_FragColor = vec4(mix(vec3(0.02), vec3(0.09, 0.065, 0.04), smoothstep(0.1, 0.5, r)) * uLight, s * 0.9); }' })); si = (si + 1) % 14;
  const P = o.geometry.attributes.position, G = 7.4, y = hAt(x, z); for (let i = 0; i < P.count; i++) { const u = (i % 11) / 10 - 0.5, v = (i / 11 | 0) / 10 - 0.5; P.setXYZ(i, u * G, hAt(x + u * G, z + v * G) - y + 0.05, v * G); } P.needsUpdate = true; o.geometry.computeBoundingSphere(); o.position.set(x, y, z); o.renderOrder = 1; if (!o.parent) scene.add(o);
}

export function buildBombs(sc) {
  scene = sc; const olive = new THREE.MeshStandardMaterial({ color: '#4a4c38', roughness: 0.6, metalness: 0.3 }); body = new THREE.Group();
  const add = (g, m = olive) => { const o = new THREE.Mesh(g, m); o.castShadow = true; body.add(o); }; add(new THREE.LatheGeometry([[0, 0.42], [0.07, 0.36], [0.12, 0.22], [0.125, 0], [0.09, -0.22], [0.035, -0.4], [0, -0.42]].map(p => new THREE.Vector2(...p)).reverse(), 14).rotateX(Math.PI / 2)); for (const a of [0, 1, 2, 3]) add(new THREE.BoxGeometry(0.012, 0.15, 0.2).translate(0, 0.1, -0.4).rotateZ(a * Math.PI / 2));
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.instanceCount = N; for (const n of ['aP', 'aV', 'aC', 'aK']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(THREE.DynamicDrawUsage); if (n === 'aP') a.array.fill(-999); g.setAttribute(n, a); }
  // (kind 0: fire, 1: smoke, that rises, slows and goes with the wind, 2: earth or water, that falls again)
  cloud = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 aP, aV, aC, aK; uniform float uT; varying vec4 vC; varying vec2 vP; varying float vK, vS, vF;
      void main(){ float t = uT - aP.w, f = t / aV.w; vP = uv * 2.0 - 1.0; vK = aK.y; vS = aK.w * 40.0; vF = f; if (f < 0.0 || f > 1.0) { gl_Position = vec4(0., 0., 2., 1.); return; }
        float drag = (1.0 - exp(-1.7 * t)) / 1.7; vec3 p = aP.xyz + (aK.y > 1.5 ? vec3(aV.x * t, aV.y * t - 4.9 * t * t, aV.z * t) : aV.xyz * drag + (aK.y > 0.5 ? vec3(0.5, 0.9, 0.3) * t : vec3(0.0)));
        float s = aK.x * (aK.y > 1.5 ? 1.0 : aK.y > 0.5 ? 0.7 + 2.2 * sqrt(f) : 0.6 + 0.9 * sqrt(f)), a = aK.z + (aK.y > 0.5 ? t * 0.25 : 0.0); vec2 o = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * s;
        vec4 mv = viewMatrix * vec4(p, 1.0); mv.xy += o; gl_Position = projectionMatrix * mv; vC = vec4(aC.rgb, aC.a * (1.0 - f) * smoothstep(0.0, 0.03, f)); }`,
    fragmentShader: `uniform float uLight; varying vec4 vC; varying vec2 vP; varying float vK, vS, vF; float h(vec2 p){ return fract(sin(dot(p, vec2(12.7, 78.2))) * 4375.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.0), f.x), f.y); }
      void main(){ float r = length(vP), e = n(vP * 2.2 + vS) * 0.6 + n(vP * 5.0 + vS) * 0.4, a = vC.a * smoothstep(1.0, 0.35, r + (e - 0.5) * 0.7); if (a < 0.01) discard;
        if (vK < 0.5) { vec3 c = mix(vC.rgb * 2.2, vec3(3.0, 2.3, 1.1), smoothstep(0.7, 0.1, r + vF)); gl_FragColor = vec4(c * a, a * 0.35); } else gl_FragColor = vec4(vC.rgb * uLight * (0.7 + 0.6 * e) * a, a); }` }));
  cloud.frustumCulled = false; cloud.visible = false; cloud.renderOrder = 6; scene.add(cloud);
  // the ring where it would fall: through whatever stands before it, or a wood would hide it
  const r = []; for (const [a, b] of [[0.93, 1], [0.2, 0.25]]) r.push(new THREE.RingGeometry(a, b, 48)); const cross = [0, 1, 2, 3].map(k => new THREE.PlaneGeometry(0.035, 0.3).translate(0, 0.62, 0).rotateZ(k * Math.PI / 2)); ring = new THREE.Group(); const m = new THREE.MeshBasicMaterial({ color: '#fff3d0', transparent: true, opacity: 0.85, depthTest: false, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false });
  for (const q of [...r, ...cross]) { const o = new THREE.Mesh(q.rotateX(-Math.PI / 2), m); o.renderOrder = 20; o.frustumCulled = false; ring.add(o); } ring.userData.m = m; ring.visible = false; ring.scale.setScalar(bombs.wide); scene.add(ring);
}
const _n = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion();
export function updateBombs(dt, player, day = 1) {
  if (!scene) return; clock += dt; cool = Math.max(0, cool - dt); U.uT.value = clock; U.uLight.value = 0.22 + 0.9 * day; if (cloud.visible && clock - last > 10) cloud.visible = false;
  for (let i = bombs.list.length - 1; i >= 0; i--) {
    const b = bombs.list[i]; let hit = false; b.left = (b.left || 0) + dt; while (b.left >= DT && !hit) { b.left -= DT; fallStep(b, DT); hit = meets(b) || b.t > 16; }
    b.m.position.set(b.x, b.y, b.z); b.m.rotation.set(Math.atan2(-b.vy, Math.hypot(b.vx, b.vz)), b.yaw, 0, 'YXZ'); if (hit) { b.m.removeFromParent(); bombs.list.splice(i, 1); if (b.t < 16) blast(b.x, b.y, b.z, true, player); }
  }
  for (const j of planes.list) { j.bombs ??= j.K.rack; if (j.bombs < j.K.rack && !j.S.air && j.speed < 0.5 && planes.stripNear(j.pos.x, j.pos.z, 6)) { j.fillT = (j.fillT || 0) + dt; if (j.fillT > 0.7) { j.fillT = 0; j.bombs++; if (j.bombs === j.K.rack && player.drive === j) bombs.onToast?.('The rack is full', 2000); } } }
  const j = player.drive?.plane ? player.drive : null, on = !!j && j.S.air && j.alt > 6; if (!on) { ring.visible = false; bombs.aim = null; return; }
  if (!told) { told = true; bombs.onToast?.(`B or a click lets a bomb go: it falls where the ring is. ${j.bombs} of them`, 6500); }
  const p = bombs.aim = whereFrom(j); ring.visible = !!p; if (!p) return; const e = 2.5; _n.set(hAt(p.x - e, p.z) - hAt(p.x + e, p.z), 2 * e, hAt(p.x, p.z - e) - hAt(p.x, p.z + e)).normalize(); _q.setFromUnitVectors(UP, _n); ring.position.set(p.x, p.y + 0.3, p.z); ring.quaternion.copy(_q);
  if ((aimT -= dt) <= 0) { aimT = 0.12; const R = bombs.wide, c = q => Math.abs(q.x - p.x) < R && Math.abs(q.z - p.z) < R && flat(q, p) < R; bombs.target = people.list.some(m => m.body && !m.dead && !m.room && !untouchable(m) && !m.cast && c(m.pos)) || jeeps.list.some(o => c(o.pos)) || planes.list.some(o => o !== j && !o.wreck && c(o.pos)) || animals.list.some(a => !a.dead && !oursAlone(a) && c(a.pos)); }
  const m = ring.userData.m; m.color.set(!(j.bombs > 0) ? '#8a8a8a' : bombs.target ? '#ff3b28' : '#fff3d0');
}
