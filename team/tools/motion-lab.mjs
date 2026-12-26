// Motion test in node, no browser: limbs inside what is vaulted, how suddenly each movement gives way to the next,
// and what the arms do in a standing jump.
// npx vite --port 5173 &   node team/tools/motion-lab.mjs [m|f]
import { createServer } from 'vite';
import { NodeIO } from '@gltf-transform/core';
import { readFileSync } from 'node:fs';
const ROOT = new URL('../..', import.meta.url).pathname, STUB = '\0stub:';
globalThis.self = globalThis; globalThis.window = globalThis; globalThis.ProgressEvent ||= class { constructor(t, o) { Object.assign(this, o); } };
const Req = globalThis.Request, fe = globalThis.fetch, abs = u => typeof u === 'string' && u.startsWith('/') ? 'http://localhost:5173' + u : u;   // (node knows no page address)
globalThis.Request = class extends Req { constructor(u, o) { super(abs(u), o); } }; globalThis.fetch = (u, o) => fe(abs(u), o);
const real = /\/(math|folk|peopleData|player|contact|humanIK|modes|events|motion|moves|behaviour|cast|profiles|moods|gestures|face|leadData)\.js$/, need = {};
for (const f of ['src/player/player.js', 'src/world/folk.js']) for (const m of readFileSync(ROOT + f, 'utf8').matchAll(/^import \{([^}]*)\} from '(\.[^']+)'/gm)) (need[m[2].split('/').pop()] ||= new Set()), m[1].split(',').forEach(n => need[m[2].split('/').pop()].add(n.trim().split(' as ')[0]));
const code = { townClimbScan: '(x, z, y, dx, dz) => { const W = globalThis.LAB.wall; return W ? { top: W.top, enter: W.at - z, exit: W.at - z + W.depth, stand: W.stand } : null; }', townVaultScan: '() => null', rockClimbScan: '() => null', townBlocked: '() => false', townSolid: '() => false',
  hAt: '(x, z) => (globalThis.LAB.grade || 0) * z', waterAt: '() => globalThis.LAB.water ?? -1e4', mIdx: '() => 0', world: '{ MASK: new Uint8Array(8) }', land: '{}', cleanLook: 'l => l || {}', PRESETS: '[]', SHAPE_KEYS: '[]', bodySources: '[]', HALF: '1000', M: '1001', SEAT: 'new (await import("three")).Vector3(0.278, 0.66, -0.45)', STIRRUP: '{ x: 0.32, y: -0.66, z: 0.05 }', setReins: '() => {}', jeeps: '{ list: [] }', jeepSide: '() => 1', jeepFoot: '(j, n, s, v) => j.body.localToWorld(v.set(0.278 + (s === "L" ? 0.115 : -0.115), 0.6, 0.25))', wheelGrip: '(j, s, v) => globalThis.LAB.grip(s, j, v)',
  houseFloor: '() => null', townFloor: '(x, z, y) => { const W = globalThis.LAB.wall; return W && z > W.at && z < W.at + W.depth && y > W.top - 0.6 ? W.top : null; }', rockFloor: '() => null', buildLook: 'async () => globalThis.LAB.look()', footstep: '(s, r, side) => globalThis.LAB.steps.push(side)',
  input: '{ keys: {}, forward: () => globalThis.LAB.f, strafe: () => globalThis.LAB.s, run: () => globalThis.LAB.run, consumeJump: () => { const j = globalThis.LAB.jump; globalThis.LAB.jump = false; return !!j; } }',
};
const srv = await createServer({ root: ROOT, base: 'http://localhost:5173/', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', optimizeDeps: { noDiscovery: true },
  plugins: [{ name: 'lab', enforce: 'pre', resolveId(id, from) { if (id.startsWith('.') && from?.includes('/src/') && !real.test(id)) return STUB + id.split('/').pop(); }, load(id) { if (id.startsWith(STUB)) return [...(need[id.slice(STUB.length)] || [])].map(n => `export const ${n} = ${code[n] || '() => null'};`).join('\n'); } }] });
const G = process.argv[2] || 'm';   // (m or f)
const THREE = await srv.ssrLoadModule('three'), P = await srv.ssrLoadModule('/src/player/player.js');
const L = globalThis.LAB = { grade: 0, f: 0, s: 0, run: false, steps: [], grip: (s, j = P.player.drive, v = new THREE.Vector3()) => { const a = (s === 'L' ? 0.3 : Math.PI - 0.3) - Math.max(-0.75, Math.min(0.75, j.steer * 3)); return j.body.localToWorld(v.set(0.278 + Math.cos(a) * 0.185, 1.138 + Math.sin(a) * 0.133, -0.11 + Math.sin(a) * 0.1286)); } };
const doc = await new NodeIO().read(ROOT + `assets_src/rocketbox/clips/${G}_walk_neutral_01.glb`); let hip = 0.9;
const mk = n => { const nm = n.getName().replace(/ /g, '_'), o = /^Bip01_/.test(nm) ? new THREE.Bone() : new THREE.Object3D(); o.name = nm; o.position.fromArray(n.getTranslation()); o.quaternion.fromArray(n.getRotation()); if (nm === 'Bip01') hip = o.position.y; n.listChildren().forEach(c => o.add(mk(c))); return o; };
L.look = () => { const root = new THREE.Group(); doc.getRoot().listScenes()[0].listChildren().forEach(c => root.add(mk(c))); return { root, body: { info: { g: G }, hip }, apply: null, look: {} }; };
const scene = new THREE.Scene(); await P.loadCharacter(scene);
const model = scene.getObjectByName('character'), foot = ['L', 'R'].map(s => model.getObjectByName(`Bip01_${s}_Foot`)), { player, cam, motionDebug: D } = P;
const { PUNCHES } = await srv.ssrLoadModule('/src/world/fight.js'), PUN = Object.values(PUNCHES).map(p => [p.name, p.from, p.ts, p.end]);
let T = 0;
const bn = n => model.getObjectByName('Bip01_' + n), wp = n => bn(n).getWorldPosition(new THREE.Vector3());
const JN = ['L_UpperArm', 'R_UpperArm', 'L_Forearm', 'R_Forearm', 'L_Thigh', 'R_Thigh', 'L_Calf', 'R_Calf', 'Spine', 'Spine1'].map(bn), DT = 1 / 60;
// each joint's turning speed against the body, and how much it changes in one frame: a snap is a big change
let qw = null, ww = null;
function frame(watch) {
  P.updatePlayer(DT, T += DT); scene.updateMatrixWorld(true);
  const q = JN.map(b => b.quaternion.clone()), w = qw ? q.map((a, i) => { const d = a.clone().multiply(qw[i].clone().invert()); if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w); const an = 2 * Math.acos(Math.min(1, d.w)), s = Math.sqrt(Math.max(1e-12, 1 - d.w * d.w)); return new THREE.Vector3(d.x / s, d.y / s, d.z / s).multiplyScalar(an / DT); }) : null;
  if (w && ww && watch) w.forEach((a, i) => { const v = a.length(), j = a.distanceTo(ww[i]); if (v > watch.v) { watch.v = v; watch.vn = JN[i].name.slice(6) + '@' + watch.t.toFixed(2); } if (j > watch.j) { watch.j = j; watch.jn = JN[i].name.slice(6) + '@' + watch.t.toFixed(2); } });
  qw = q; ww = w; if (watch) watch.t += DT;
}
const go = (sec, label, each) => { const w = { v: 0, j: 0, t: 0, vn: '', jn: '' }; for (let i = 0; i < sec * 60; i++) { frame(w); each?.(w.t); } if (label) console.log(label.padEnd(30), 'fastest joint', w.v.toFixed(1), 'rad/s', w.vn.padEnd(18), 'most sudden', w.j.toFixed(1), 'rad/s in a frame', w.jn); return w; };
const still = () => { L.f = 0; L.run = false; L.jump = false; L.wall = null; player.vault = null; player.vy = 0; player.speed = 0; player.pos.set(0, 0, 0); player.yaw = 0; go(1.5); };
cam.yaw = Math.PI;

console.log('\nVAULTS: deepest a limb goes into the thing (cm), its place and moment');
for (const run of [false, true]) for (const [h, depth] of [[0.45, 0.45], [0.5, 1.2], [0.62, 0.4], [0.75, 0.6], [0.9, 0.3], [1.05, 0.5]]) {
  still(); player.pos.z = -4; L.f = 1; L.run = run; L.wall = null; go(run ? 1 : 1.2); const at = player.pos.z + (run ? 1.3 : 0.9);
  L.wall = { at, top: h, depth, stand: false }; L.jump = true; frame(); frame(); frame(); L.jump = true;
  let on = 0, worst = 0, who = '', kind = '', t = 0; const w = { v: 0, j: 0, t: 0, vn: '', jn: '' }, sum = {};
  for (let i = 0; i < 160; i++) {
    frame(w); const V = player.vault; if (V) { on = 1; kind = V.kind; } else if (on) break; if (!V) continue;
    const pts = []; for (const s of ['L', 'R']) { const a = wp(s + '_Thigh'), b = wp(s + '_Calf'), c = wp(s + '_Foot'); for (const k of [0, 0.25, 0.5, 0.75, 1]) pts.push([s + ' thigh ' + k, a.clone().lerp(b, k), 0.075 - 0.02 * k]); for (const k of [0.33, 0.66]) pts.push([s + ' calf ' + k, b.clone().lerp(c, k), 0.05]); pts.push([s + ' foot', c, 0.04]); }
    for (const [n, p, r] of pts) { const inside = Math.min(p.z - at + r, at + depth - p.z + r, h - p.y + r); if (inside > (sum[n] || 0.01)) sum[n] = inside; if (inside > worst) { worst = inside; who = n + ' @' + V.t.toFixed(2); } }
  }
  console.log((run ? 'run ' : 'walk ') + h + ' x ' + depth, kind.padEnd(6), 'deepest', (worst * 100).toFixed(0).padStart(3), who.padEnd(22), 'sudden', w.j.toFixed(1), w.jn, '|', Object.entries(sum).filter(e => e[1] > 0.03).map(([n, v]) => n + ':' + (v * 100).toFixed(0)).join(' '));
}

console.log('\nPUNCHES');
for (const [n, f, ts, end] of PUN) { still(); P.playMove(n, f, ts, (end - f) / ts); go(1.4, n + ' from standing'); still(); L.f = 1; go(1.2); P.playMove(n, f, ts, (end - f) / ts); go(1.4, n + ' from a walk'); }
still(); for (let i = 0; i < 4; i++) { const [n, f, ts, end] = PUN[i % 2]; P.playMove(n, f, ts, (end - f) / ts); go(0.52, 'one after another ' + (i + 1)); }

console.log('\nSTANDING JUMP: the hands against the shoulders (forward, up, cm) and the elbow');
still(); L.jump = true; let log = [];
go(1.4, 'standing jump', t => { if (Math.round(t * 60) % 4) return; const o = ['L', 'R'].map(s => { const u = wp(s + '_UpperArm'), h = wp(s + '_Hand'), e = wp(s + '_Forearm'); return [(h.z - u.z) * 100, (h.y - u.y) * 100].map(x => x.toFixed(0)).join('/') + ' ' + (Math.PI - u.clone().sub(e).angleTo(h.clone().sub(e))).toFixed(1); }); log.push(t.toFixed(2) + ' y' + player.pos.y.toFixed(2) + '  ' + o.join('  ')); });
console.log(log.join('\n'));

console.log('\nCHANGES');
still(); L.f = 1; go(1.2, 'standing to walking'); go(1.5, '(walking on)'); L.run = true; go(1.5, 'walking to running'); go(1.5, '(running on)'); L.run = false; go(1.2, 'running to walking'); L.f = 0; go(1.2, 'walking to standing');
L.f = 1; L.run = true; go(1.6, 'standing to running'); L.f = 0; L.run = false; go(1.8, 'running to standing');
L.f = 1; go(1.5); L.jump = true; go(1.4, 'jump at a walk'); L.run = true; go(1.5); L.jump = true; go(1.4, 'jump at a run'); L.f = -1; go(1.6, 'turned round at a run'); L.f = 0; L.run = false; go(1.5, 'stopped after it'); L.f = 1; go(1.5, 'turned round from standing');
still(); player.pos.y = 1.6; player.ground = false; go(1.4, 'dropped 1.6 m');
await srv.close(); process.exit(0);
