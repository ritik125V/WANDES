// The character studio (leads.html on the dev server; not in the shipped game): one person under a studio's light, with any
// clip, any level of detail, as wires, and the numbers of what is drawn. Built by the game's own code (look.js).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildLook, disposeLook, HERO } from '../player/look.js';
import { loadClips, clipsFor } from '../world/folk.js';
import { faceRig, updateFace } from '../world/face.js';
import { carry, WEAPONS } from '../player/weapons.js';
import { skyUniforms } from '../world/sky.js';

const $ = id => document.getElementById(id), q = new URLSearchParams(location.search);
const canvas = $('c'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 0.05, 60);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.2;
scene.background = new THREE.Color('#5d625d');
{ const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.5; }
const sun = new THREE.DirectionalLight('#ffe9cc', 3); sun.position.set(2.2, 3.4, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -1.6, right: 1.6, top: 2.2, bottom: -1.2, near: 0.5, far: 12 }); sun.shadow.normalBias = 0.012; scene.add(sun, sun.target);
const rim = new THREE.DirectionalLight('#cfe0ff', 1.6); rim.position.set(-3, 2.6, -3); scene.add(rim);
skyUniforms.sunDir.value.copy(sun.position).normalize(); skyUniforms.sunCol.value.set('#ffe9cc').multiplyScalar(3 / Math.PI);
const floor = new THREE.Mesh(new THREE.CircleGeometry(4, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#6b6e66', roughness: 1 })); floor.receiveShadow = true; scene.add(floor);
const orbit = new OrbitControls(camera, canvas); orbit.enableDamping = false;
export const VIEWS = { full: [0, 0.95, 4.3], bust: [0, 1.45, 1.75], face: [0, 1.66, 0.85] };
let cur = null, clips = null, mixer = null, act = null, rig = null, lod = 0, playing = true, dt0 = 0, token = 0;
export const want = {};
export function look(view = 'full', yaw = 0, pitch = 0, y = null) { const [, h, d] = VIEWS[view], H = y ?? h * (cur?.k || 1); orbit.target.set(0, H, 0); camera.position.set(Math.sin(yaw) * d * Math.cos(pitch), H + Math.sin(pitch) * d, Math.cos(yaw) * d * Math.cos(pitch)); orbit.update(); }
export async function show(l) {
  const my = ++token, b = await buildLook(l); clips ||= await loadClips(); if (my !== token) { disposeLook(b.root); return; }
  if (cur) { scene.remove(cur.root); disposeLook(cur.root); }
  cur = b; cur.k = l.g === 'f' ? 0.965 : 1; scene.add(b.root); mixer = new THREE.AnimationMixer(b.root); act = null; rig = faceRig(b.root); b.setLod?.(lod); wire(isWire); return b;
}
export function play(name, t = null) { const c = clipsFor(clips, cur.body)[name]; mixer.stopAllAction(); act = c ? mixer.clipAction(c) : null; if (!act) return; act.play(); if (t != null) { act.time = t * c.duration; playing = false; mixer.update(0); } else playing = true; cur.reset?.(); }
let isWire = false; export function wire(on) { isWire = on; cur?.root.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) m.wireframe = on; }); }
export function setLod(n) { lod = n; cur?.setLod?.(n); }
export function step(dt) { if (mixer && playing) mixer.update(dt); cur?.update?.(dt); if (rig) { if (!auto) rig.blinkT = 9; updateFace(rig, dt, want); } }
export function draw() { const w = innerWidth, h = innerHeight; if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio())) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); } renderer.render(scene, camera); }
export function stats() { let v = 0, t = 0, n = 0; const mats = new Set(), tex = new Set(); cur?.root.traverse(o => { if (!o.isMesh || !o.visible) return; n++; const g = o.geometry; v += g.attributes.position.count; t += (g.index ? Math.min(g.index.count, g.drawRange.count) : g.attributes.position.count) / 3; for (const m of [].concat(o.material)) { mats.add(m); for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) tex.add(m[k]); } }); return { meshes: n, vertices: v, triangles: Math.round(t), materials: mats.size, textures: tex.size, draws: renderer.info.render.calls }; }
let auto = true; export const hold = on => { auto = !on; };
let last = performance.now(); renderer.setAnimationLoop(() => { const n = performance.now(), dt = Math.min(0.05, (n - last) / 1000); last = n; if (!auto) return; step(dt); draw(); if ((dt0 += dt) > 0.5) { dt0 = 0; const s = stats(); $('info').textContent = Object.entries(s).map(([k, x]) => `${k} ${x}`).join('   '); } });
HERO.hd = q.get('hd') !== '0';
const bar = $('bar'), pick = (opts, on) => { const s = document.createElement('select'); for (const o of opts) s.add(new Option(o)); s.onchange = () => on(s.value); bar.append(s); return s; };
const LEADS = { Protagonist: { g: 'm', lead: 'hero' }, Wife: { g: 'f', lead: 'wife' }, 'Wanderer (before)': { g: 'm' } };
pick(Object.keys(LEADS), v => show(LEADS[v]).then(() => play(clip.value)));
const clip = pick(['idle', 'walk', 'run', 'look', 'talk', 'sit', 'climb', 'vault', 'jump'], v => play(v)); pick(['full', 'bust', 'face'], v => look(v)); pick(['LOD 0', 'LOD 1', 'LOD 2'], v => setLod(+v.slice(4)));
const wb = document.createElement('button'); wb.textContent = 'Wireframe'; wb.setAttribute('aria-pressed', 'false'); wb.onclick = () => { wire(!isWire); wb.setAttribute('aria-pressed', isWire); }; bar.append(wb);
window.__st = { carry, WEAPONS, show, play, look, step, draw, stats, wire, setLod, hold, want, scene, camera, renderer, sun, rim, THREE, get cur() { return cur; } };
if (!q.has('bare')) show(LEADS[q.has('wife') ? 'Wife' : 'Protagonist']).then(() => { play('idle'); look('full'); }).catch(e => { $('info').textContent = 'Not built yet: ' + e.message; });
