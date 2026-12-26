// The wanderer's real movement code (src/player/player.js) in node: no browser, no GPU. The world is a plain slope;
// the body is the bare skeleton with the real clips (from the dev server). Prints speeds, which clips play, and how
// far a planted foot slides.   npx vite --port 5173 &   node team/tools/walk-lab.mjs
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
  hAt: '(x, z) => (globalThis.LAB.grade || 0) * z', waterAt: '() => -1e4', mIdx: '() => 0', world: '{ MASK: new Uint8Array(8) }', land: '{}', cleanLook: 'l => l || {}', PRESETS: '[]', SHAPE_KEYS: '[]', bodySources: '[]', HALF: '1000', M: '1001', SEAT: '{}',
  houseFloor: '() => null', townFloor: '() => null', rockFloor: '() => null', buildLook: 'async () => globalThis.LAB.look()', footstep: '(s, r, side) => globalThis.LAB.steps.push(side)',
  input: '{ keys: {}, forward: () => globalThis.LAB.f, strafe: () => globalThis.LAB.s, run: () => globalThis.LAB.run, consumeJump: () => false }',
};
const srv = await createServer({ root: ROOT, base: 'http://localhost:5173/', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', optimizeDeps: { noDiscovery: true },
  plugins: [{ name: 'lab', enforce: 'pre', resolveId(id, from) { if (id.startsWith('.') && from?.includes('/src/') && !real.test(id)) return STUB + id.split('/').pop(); }, load(id) { if (id.startsWith(STUB)) return [...(need[id.slice(STUB.length)] || [])].map(n => `export const ${n} = ${code[n] || '() => null'};`).join('\n'); } }] });
const G = process.argv[2] || 'm';   // (m or f)
const THREE = await srv.ssrLoadModule('three'), P = await srv.ssrLoadModule('/src/player/player.js');
const L = globalThis.LAB = { grade: 0, f: 0, s: 0, run: false, steps: [] };
const doc = await new NodeIO().read(ROOT + `assets_src/rocketbox/clips/${G}_walk_neutral_01.glb`); let hip = 0.9;
const mk = n => { const nm = n.getName().replace(/ /g, '_'), o = /^Bip01_/.test(nm) ? new THREE.Bone() : new THREE.Object3D(); o.name = nm; o.position.fromArray(n.getTranslation()); o.quaternion.fromArray(n.getRotation()); if (nm === 'Bip01') hip = o.position.y; n.listChildren().forEach(c => o.add(mk(c))); return o; };
L.look = () => { const root = new THREE.Group(); doc.getRoot().listScenes()[0].listChildren().forEach(c => root.add(mk(c))); return { root, body: { info: { g: G }, hip }, apply: null, look: {} }; };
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
cam.yaw = Math.PI; run(1, 0, 'standing');
L.f = 1; run(1.2, 6, 'setting off'); run(3, 60, 'walking');
L.f = 0; run(1.6, 6, 'stopping');
L.f = -1; run(1.8, 6, 'turning round from standing');
L.f = 0; run(2); L.f = 1; run(3, 0, 'back and on'); L.f = -1; run(2, 12, 'reversing at a walk');
for (const g of [0.3, 0.6, -0.3, -0.6]) { L.f = 0; L.grade = g; P.teleport?.(0, 0); player.pos.y = 0; player.yaw = 0; cam.yaw = Math.PI; run(1); L.f = 1; run(4, 0); run(2, 60, 'slope ' + g); }
L.grade = 0; L.f = 0; run(1); L.f = 1; L.run = true; run(4, 60, 'running'); L.f = 0; run(1.5, 15, 'stopping from a run'); L.run = false;
player.limp = true; L.f = 1; run(4, 60, 'limping');
await srv.close(); process.exit(0);
