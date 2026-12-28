// The emotes -> public/assets/people/emotes.glb, on the Bip01 skeleton, male and female: Microsoft Rocketbox motion capture
// (MIT, https://github.com/microsoft/Microsoft-Rocketbox), as fetch-people.mjs does the everyday clips. node scripts/bake-emotes.mjs [folder for the raw files]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
const ROOT = new URL('..', import.meta.url).pathname, SRC = process.argv[2] || join(ROOT, 'assets_src/rocketbox/clips'), OUT = join(ROOT, 'public/assets/people/emotes.glb');
const REPO = 'https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/Assets/Animations/all_animations_max_motextr_static/';
// name in the game, the capture, at most so many seconds; loop: cut where the pose is most like the first
const TAKE = [['emClap', 'claphands_01', 5], ['emCheer', 'cheer_01', 6], ['emLaugh', 'gestic_laugh_loud', 6], ['emShrug', 'gestic_shrug_01', 4], ['emThink', 'gestic_thoughtful_01', 7], ['emStretch', 'idle_stretch_arms_01', 7],
  ['emYes', 'gestic_listen_accept_03', 4], ['emNo', 'gestic_listen_deny_01', 4], ['emDance', 'dancing_neutral', 12, 'loop'], ['emDanceCool', 'dancing_cool', 12, 'loop'], ['emDanceSilly', 'dancing_silly', 12, 'loop']];
mkdirSync(SRC, { recursive: true }); await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const jobs = ['m', 'f'].flatMap(g => TAKE.map(([name, file, max, loop]) => ({ g, name: g + '_' + name, file: `${g}_${file}.max.fbx`, max, loop })));
const left = jobs.filter(j => !existsSync(join(SRC, j.file)));
await Promise.all([0, 1, 2, 3, 4].map(async () => { for (let j; j = left.pop();) { const r = await fetch(REPO + j.file); if (!r.ok) throw new Error(r.status + ' ' + j.file); writeFileSync(join(SRC, j.file), Buffer.from(await r.arrayBuffer())); } }));
let base = null;
for (const j of jobs) {
  const f = join(SRC, j.file), raw = f.replace(/\.max\.fbx$/, ''); if (!existsSync(raw + '.glb')) execFileSync(join(ROOT, 'node_modules/fbx2gltf/bin/Linux/FBX2glTF'), ['--binary', '--input', f, '--output', raw], { stdio: 'ignore' });
  const doc = await io.read(raw + '.glb'), anim = doc.getRoot().listAnimations()[0]; anim.setName(j.name);
  const all = Math.max(...anim.listSamplers().map(s => s.getInput().getMax([])[0])), T0 = s => s.getInput().getArray(), chans = [];
  for (const ch of anim.listChannels()) { const nm = ch.getTargetNode()?.getName() || '', p = ch.getTargetPath(); if ((p === 'translation' && nm === 'Bip01') || (p === 'rotation' && !/Footsteps|MotionExtraction|Finger[0-4]?[12]|Toe0Nub/.test(nm))) chans.push(ch); }
  const at = (ch, t) => { const s = ch.getSampler(), i = T0(s), o = s.getOutput().getArray(), n = o.length / i.length; let k = 0; while (k < i.length - 1 && i[k + 1] <= t) k++; const u = k < i.length - 1 ? Math.max(0, Math.min(1, (t - i[k]) / (i[k + 1] - i[k]))) : 0, a = [...o.slice(k * n, k * n + n)], b = k < i.length - 1 ? [...o.slice(k * n + n, k * n + 2 * n)] : a, sg = n === 4 && a.reduce((q, x, c) => q + x * b[c], 0) < 0 ? -1 : 1, r = a.map((x, c) => x + (b[c] * sg - x) * u); if (n === 4) { const l = Math.hypot(...r); return r.map(x => x / l); } return r; };
  // (they begin quietly: a long one is taken from its liveliest stretch; begun at the stiller moment within half a second of there)
  let end = Math.min(all, j.max), from = 0; const R = chans.filter(c => c.getTargetPath() === 'rotation' && /UpperArm|Forearm|Spine|Head|Thigh/.test(c.getTargetNode().getName())), go = [];
  for (let t = 0; t < all - 0.1; t += 0.1) go.push(R.reduce((q, c) => { const a = at(c, t), b = at(c, t + 0.1); return q + Math.acos(Math.min(1, Math.abs(a.reduce((x, y, i) => x + y * b[i], 0)))); }, 0));
  if (all > j.max + 1) { let best = -1; const w = Math.round(j.max * 10); for (let i = 0; i + w <= go.length; i++) { const e = go.slice(i, i + w).reduce((a, b) => a + b, 0); if (e > best) { best = e; from = i / 10; } } let still = 1e9, at0 = from; for (let k = Math.max(0, Math.round(from * 10) - 5); k <= Math.round(from * 10) + 5 && k < go.length; k++) if (go[k] < still) { still = go[k]; at0 = k / 10; } from = Math.min(at0, all - j.max); }
  if (j.loop) { const F = chans.filter(c => c.getTargetPath() === 'rotation'), f0 = F.map(c => at(c, from)); let bd = 1e9; for (let t = 5; t <= Math.min(all - from, j.max); t += 1 / 30) { let d = 0; F.forEach((c, k) => { const q = at(c, from + t); d += 1 - Math.abs(q.reduce((s, x, i) => s + x * f0[k][i], 0)); }); if (d < bd) { bd = d; end = t; } } }
  // twenty poses a second, all of a clip on one clock; a loop runs into its own first pose over the last 0.4 s
  const n = Math.round(end * 20), times = Float32Array.from({ length: n + 1 }, (_, i) => i / n * end);
  if (!base) { base = doc; for (const a of doc.getRoot().listAnimations()) if (a !== anim) a.dispose(); base.keep = new Map(doc.getRoot().listNodes().map(x => [x.getName(), x])); }
  const buf = base.getRoot().listBuffers()[0], na = base.createAnimation(j.name), inp = base.createAccessor().setType('SCALAR').setArray(times).setBuffer(buf);
  for (const ch of chans) {
    const node = base.keep.get(ch.getTargetNode().getName()); if (!node) continue; const p = ch.getTargetPath(), w = p === 'rotation' ? 4 : 3, o = new Float32Array((n + 1) * w), z = at(ch, from);
    for (let i = 0; i <= n; i++) { let v = at(ch, from + times[i]); if (j.loop) { const u = Math.max(0, 1 - (end - times[i]) / 0.4), k = u * u * (3 - 2 * u); if (k) { const sg = w === 4 && v.reduce((s, x, c) => s + x * z[c], 0) < 0 ? -1 : 1; v = v.map((x, c) => x + (z[c] * sg - x) * k); if (w === 4) { const l = Math.hypot(...v); v = v.map(x => x / l); } } } if (w === 3) v[0] = v[2] = 0; o.set(v, i * w); }
    const s = base.createAnimationSampler().setInput(inp).setOutput(base.createAccessor().setType(w === 4 ? 'VEC4' : 'VEC3').setArray(o).setBuffer(buf)).setInterpolation('LINEAR'); na.addSampler(s).addChannel(base.createAnimationChannel().setTargetNode(node).setTargetPath(p).setSampler(s));
  }
  if (doc === base) { for (const c of anim.listChannels()) c.dispose(); for (const s of anim.listSamplers()) s.dispose(); anim.dispose(); }
  console.log(j.name, 'from', from.toFixed(1), end.toFixed(1) + ' s of ' + all.toFixed(1));
}
const tmp = join(SRC, 'emotes_raw.glb'), CLI = join(ROOT, 'node_modules/.bin/gltf-transform'); await io.write(tmp, base); execFileSync(CLI, ['resample', tmp, tmp], { stdio: 'ignore' }); execFileSync(CLI, ['prune', tmp, tmp, '--keep-leaves', 'true'], { stdio: 'ignore' }); execFileSync(CLI, ['meshopt', tmp, OUT], { stdio: 'ignore' }); console.log(OUT, Math.round(statSync(OUT).size / 1024) + ' KB');
