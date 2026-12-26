// Contact test in node, no browser: do the hands and feet reach what they should, and does anything snap?
// npx vite --port 5173 &   node team/tools/contact-lab.mjs [m|f]
import { createServer } from 'vite';
import { NodeIO } from '@gltf-transform/core';
import { readFileSync } from 'node:fs';
const ROOT = new URL('../..', import.meta.url).pathname, STUB = '\0stub:';
globalThis.self = globalThis; globalThis.window = globalThis; globalThis.ProgressEvent ||= class { constructor(t, o) { Object.assign(this, o); } };
const Req = globalThis.Request, fe = globalThis.fetch, abs = u => typeof u === 'string' && u.startsWith('/') ? 'http://localhost:5173' + u : u;   // (node knows no page address)
globalThis.Request = class extends Req { constructor(u, o) { super(abs(u), o); } }; globalThis.fetch = (u, o) => fe(abs(u), o);
const real = /\/(math|folk|peopleData|player|contact|humanIK|modes|events|motion|moves|behaviour|cast|profiles|moods|gestures|face|leadData)\.js$/, need = {};
for (const f of ['src/player/player.js', 'src/world/folk.js']) for (const m of readFileSync(ROOT + f, 'utf8').matchAll(/^import \{([^}]*)\} from '(\.[^']+)'/gm)) (need[m[2].split('/').pop()] ||= new Set()), m[1].split(',').forEach(n => need[m[2].split('/').pop()].add(n.trim().split(' as ')[0]));
const code = {
  hAt: '(x, z) => (globalThis.LAB.grade || 0) * z', waterAt: '() => globalThis.LAB.water ?? -1e4', mIdx: '() => 0', world: '{ MASK: new Uint8Array(8) }', land: '{}', cleanLook: 'l => l || {}', PRESETS: '[]', SHAPE_KEYS: '[]', bodySources: '[]', HALF: '1000', M: '1001', SEAT: 'new (await import("three")).Vector3(0.278, 0.66, -0.45)', STIRRUP: '{ x: 0.32, y: -0.66, z: 0.05 }', setReins: '() => {}', jeeps: '{ list: [] }', jeepSide: '() => 1', jeepFoot: '(j, n, s, v) => j.body.localToWorld(v.set(0.278 + (s === "L" ? 0.115 : -0.115), 0.6, 0.25))', wheelGrip: '(j, s, v) => globalThis.LAB.grip(s, j, v)',
  houseFloor: '() => null', townFloor: '() => null', rockFloor: '() => null', buildLook: 'async () => globalThis.LAB.look()', footstep: '(s, r, side) => globalThis.LAB.steps.push(side)',
  input: '{ keys: {}, forward: () => globalThis.LAB.f, strafe: () => globalThis.LAB.s, run: () => globalThis.LAB.run, consumeJump: () => false }',
};
const srv = await createServer({ root: ROOT, base: 'http://localhost:5173/', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', optimizeDeps: { noDiscovery: true },
  plugins: [{ name: 'lab', enforce: 'pre', resolveId(id, from) { if (id.startsWith('.') && from?.includes('/src/') && !real.test(id)) return STUB + id.split('/').pop(); }, load(id) { if (id.startsWith(STUB)) return [...(need[id.slice(STUB.length)] || [])].map(n => `export const ${n} = ${code[n] || '() => null'};`).join('\n'); } }] });
const G = process.argv[2] || 'm';   // (m or f)
const THREE = await srv.ssrLoadModule('three'), P = await srv.ssrLoadModule('/src/player/player.js');
const L = globalThis.LAB = { grade: 0, f: 0, s: 0, run: false, steps: [], grip: (s, j = P.player.drive, v = new THREE.Vector3()) => { const a = (s === 'L' ? 0.3 : Math.PI - 0.3) - Math.max(-0.75, Math.min(0.75, j.steer * 3)); return j.body.localToWorld(v.set(0.278 + Math.cos(a) * 0.185, 1.138 + Math.sin(a) * 0.133, -0.11 + Math.sin(a) * 0.1286)); } };
const doc = await new NodeIO().read(ROOT + `assets_src/rocketbox/clips/${G}_walk_neutral_01.glb`); let hip = 0.9;
const mk = n => { const nm = n.getName().replace(/ /g, '_'), o = /^Bip01_/.test(nm) ? new THREE.Bone() : new THREE.Object3D(); o.name = nm; o.position.fromArray(n.getTranslation()); o.quaternion.fromArray(n.getRotation()); if (nm === 'Bip01') hip = o.position.y; n.listChildren().forEach(c => o.add(mk(c))); return o; };
L.look = () => { const root = new THREE.Group(); doc.getRoot().listScenes()[0].listChildren().forEach(c => root.add(mk(c))); return { root, body: { info: { g: G }, hip }, apply: null, look: {} }; };
if (process.env.ROLE) P.character.look = { role: process.env.ROLE };   // (husband: the same tests with his own way of moving laid over)
const scene = new THREE.Scene(); await P.loadCharacter(scene);
const model = scene.getObjectByName('character'), foot = ['L', 'R'].map(s => model.getObjectByName(`Bip01_${s}_Foot`)), { player, cam, motionDebug: D } = P;
let T = 0; const v = new THREE.Vector3();
function run(sec, every, label) {
  let last = [null, null], slide = 0, planted = 0; if (label) console.log('\n' + label);
  for (let i = 0; i < sec * 60; i++) {
    P.updatePlayer(1 / 60, T += 1 / 60); scene.updateMatrixWorld(true);
    foot.forEach((f, k) => { f.getWorldPosition(v); const h = v.y - L.grade * v.z, low = h < 0.125 + Math.abs(L.grade) * 0.03; if (low && last[k]) { slide += Math.hypot(v.x - last[k].x, v.z - last[k].z); planted += 1 / 60; } last[k] = low ? v.clone() : null; });
    if (every && i % every === 0) console.log(T.toFixed(2), 'v', player.speed.toFixed(2), 'yaw', player.yaw.toFixed(2), 'one', D.one.name || '-', D.one.w.toFixed(2), JSON.stringify(D.weights()));
    for (const o of [player.pos.x, player.pos.y, player.pos.z, player.speed, model.quaternion.w]) if (!Number.isFinite(o)) throw new Error('not a number at ' + T);
  }
  console.log('  planted feet slide', (slide / Math.max(planted, 1e-3)).toFixed(2), 'm/s; body', player.speed.toFixed(2), 'm/s; steps heard', L.steps.length); L.steps.length = 0;
}
console.log('gaits', Object.fromEntries(Object.entries(D.gait()).map(([k, g]) => [k, +g.speed.toFixed(2)])), 'steps', Object.keys(D.step()).map(k => [k, D.step()[k].hits]));

// ---- contact-lab: each hand and foot against the thing it should be touching, and the biggest jump of any joint in a frame
const C = await srv.ssrLoadModule('/src/player/contact.js'); const bn = n => model.getObjectByName('Bip01_' + n), wp = n => bn(n).getWorldPosition(new THREE.Vector3());
const J = ['Head', 'Pelvis', 'L_Hand', 'R_Hand', 'L_Foot', 'R_Foot']; let prev = null;
function go(sec, label, probe) { let jump = 0, who = ''; for (let i = 0; i < sec * 60; i++) { P.updatePlayer(1 / 60, T += 1 / 60); scene.updateMatrixWorld(true); const now = J.map(wp); if (prev) now.forEach((q, k) => { const d = q.distanceTo(prev[k]); if (!Number.isFinite(d)) throw new Error('NaN ' + label); if (d > jump) { jump = d; who = J[k] + '@' + (i / 60).toFixed(2); } }); prev = now; } console.log(label.padEnd(26), 'fastest', (jump * 60).toFixed(1), 'm/s', who, probe ? '| ' + probe() : ''); }
const cm = v => (v * 100).toFixed(0) + 'cm', f3 = v => v.toArray().map(x => +x.toFixed(2)).join(',');
const palm = (s, t) => cm(wp(s + '_Finger1').distanceTo(t));
cam.yaw = Math.PI; go(1, 'standing');
player.pos.set(0, 0, 3); go(0.2, '(moved)'); player.walkTo(0, 1.5, Math.PI, () => P.sitDown({ x: 0, y: 0.5, z: 1, yaw: Math.PI })); go(4, 'walk to bench, sit', () => 'pelvis ' + f3(wp('Pelvis')) + ' feet y ' + wp('L_Foot').y.toFixed(2) + ' ' + wp('R_Foot').y.toFixed(2));
P.standUp(); go(1.5, 'stand up');
const seat = new THREE.Vector3(3, 1.45, 3), a = { seat, pitch: 0, rp: 0, roll: 0, tilt: new THREE.Quaternion(), yaw: 0, speed: 0, pos: new THREE.Vector3(3, 0, 3) }; player.pos.set(4, 0, 3); player.yaw = -Math.PI / 2; go(0.5, '(moved)'); player.mount = a; player.yaw = 0; go(2, 'on the horse', () => 'reins ' + palm('L', new THREE.Vector3(3.075, 1.78, 3.4)) + ' ' + palm('R', new THREE.Vector3(2.925, 1.78, 3.4)) + ' feet from seat ' + f3(wp('L_Foot').sub(seat)) + ' ' + f3(wp('R_Foot').sub(seat)));
player.mount = null; player.pos.set(4, 0, 3); go(1.5, 'off the horse');
let dogp = new THREE.Vector3(player.pos.x + Math.sin(player.yaw) * 0.75, 0.6, player.pos.z + Math.cos(player.yaw) * 0.75), best = 9; P.touch(v => v.copy(dogp), { T: 1.9, low: 0.44 });
for (let i = 0; i < 100; i++) { P.updatePlayer(1 / 60, T += 1 / 60); scene.updateMatrixWorld(true); best = Math.min(best, wp('L_Finger1').distanceTo(dogp), wp('R_Finger1').distanceTo(dogp)); } console.log('dog: nearest a hand came', cm(best)); prev = null; go(1, 'after the dog');
player.drive = { body: new THREE.Group(), steer: 0 }; L.wheel = 1; player.drive.body.position.set(5, 0, 5); player.yaw = 0; go(2, 'in the jeep', () => 'rim ' + ['L', 'R'].map(s => palm(s, L.grip(s))).join(' ') + ' pelvis ' + f3(wp('Pelvis').sub(player.drive.body.position)));
player.drive.steer = 0.25; go(1, 'steering', () => 'rim ' + ['L', 'R'].map(s => palm(s, L.grip(s))).join(' ')); player.drive = null; player.pos.set(6.4, 0, 4.5); go(1.5, 'out of the jeep');
L.water = 3; go(3, 'treading water (surface 3)', () => 'head y ' + wp('Head').y.toFixed(2)); L.f = 1; go(3, 'swimming', () => 'head ' + wp('Head').y.toFixed(2) + ' pelvis ' + wp('Pelvis').y.toFixed(2) + ' foot ' + wp('L_Foot').y.toFixed(2)); L.f = 0; L.water = -1e4;
await srv.close(); process.exit(0);
