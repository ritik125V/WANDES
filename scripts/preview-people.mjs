// Preview only (nothing here goes into the game): Rocketbox avatars at full quality, with the colour, normal and
// specular maps the game build drops, the facial version (expression shapes), and a wider set of clips.
// Writes assets_src/preview/people/<id>.glb and assets_src/preview/people/clips.glb for tools/assets.html.
//   node scripts/preview-people.mjs
import { mkdirSync, existsSync, writeFileSync, readFileSync, chmodSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';

const ROOT = new URL('..', import.meta.url).pathname, SRC = join(ROOT, 'assets_src/preview/rb'), OUT = join(ROOT, 'assets_src/preview/people');
const REPO = 'https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/Assets';
const FBX = join(ROOT, 'node_modules/fbx2gltf/bin/Linux/FBX2glTF'), CLI = join(ROOT, 'node_modules/.bin/gltf-transform');
mkdirSync(SRC, { recursive: true }); mkdirSync(OUT, { recursive: true }); try { chmodSync(FBX, 0o755); } catch (e) { }
async function get(url, file) {
  if (existsSync(file)) return file;
  for (let a = 0; a < 3; a++) {
    try { const r = await fetch(url, { headers: { 'User-Agent': 'wanderlust-asset-fetch' } }); if (!r.ok) throw new Error(r.status + ' ' + url); writeFileSync(file, Buffer.from(await r.arrayBuffer())); return file; }
    catch (e) { if (a === 2) throw e; }
  }
}
const py = (code, ...args) => execFileSync('python3', ['-I', '-c', code, ...args], { stdio: 'inherit' });
const io = new NodeIO();

// a spread of ages, builds and work clothes the game does not have yet
const AVATARS = [
  'Adults/Male_Adult_01', 'Adults/Male_Adult_06', 'Adults/Male_Adult_09', 'Adults/Male_Adult_12', 'Adults/Male_Adult_19',
  'Adults/Female_Adult_02', 'Adults/Female_Adult_05', 'Adults/Female_Adult_10', 'Adults/Female_Adult_16',
  'Children/Male_Child_02', 'Children/Female_Child_01',
  'Professions/Gardener_Male_01', 'Professions/Construction_Male_02', 'Professions/Chef_Female_01', 'Professions/Sports_Female_01',
  // two the game already has, to compare the full maps with what it ships now
  'Adults/Male_Adult_04', 'Adults/Female_Adult_04',
];
const CLIPS = [
  ['xy', 'walk_neutral_02'], ['xy', 'walk_stroll_01'], ['xy', 'walk_slow_02'], ['xy', 'walk_fast_01'], ['xy', 'walk_cool_01'],
  ['xy', 'walk_bruised'], ['xy', 'walk_drunk'], ['xy', 'walk_start'], ['xy', 'walk_stop'], ['xy', 'walk_to_run'],
  ['xy', 'run_slow_01'], ['xy', 'run_fast_01'], ['xy', 'run_start'], ['xy', 'run_stop'], ['xy', 'crouch_in'], ['xy', 'crouch_out'],
  ['xyz', 'turn_left_60_to_walk'], ['xyz', 'turn_right_120_to_walk'], ['xyz', 'turn_left_180'], ['xyz', 'waiting_walk'],
  ['xyz', 'sit_down_chair_01'], ['xyz', 'sit_stand_up_chair_01'],
  ['static', 'idle_breathe_01'], ['static', 'idle_look_around_02'], ['static', 'idle_dust_01'], ['static', 'idle_scratch_head_01'],
  ['static', 'idle_nervous_01'], ['static', 'crouch_idle'], ['static', 'take_picture'], ['static', 'drink_drinking'],
  ['static', 'umbrella_idle_01'], ['static', 'hold_bag_idle'], ['static', 'cheer_01'], ['static', 'claphands_01'],
  ['static', 'gestic_laugh_loud'], ['static', 'gestic_listen_accept_01'], ['static', 'sit_chair_idle_yawn'], ['static', 'dancing_neutral'],
];

const TEX = `
import sys
from PIL import Image
src, dst, kind = sys.argv[1], sys.argv[2], sys.argv[3]
im = Image.open(src)
if kind == 'spec':
    # specular -> glTF metallic-roughness: G = roughness (shinier where the specular map is brighter), B = metal 0
    g = im.convert('L').point(lambda v: int(255 - v * 0.75))
    z = Image.new('L', im.size, 0); im = Image.merge('RGB', (z, g, z))
elif kind == 'opacity': im = im.convert('RGBA')
else: im = im.convert('RGB')
im.save(dst, quality=92) if dst.endswith('.jpg') else im.save(dst, optimize=True)
`;
for (const a of AVATARS) {
  const id = a.split('/')[1], dir = join(SRC, id), out = join(OUT, id + '.glb');
  mkdirSync(dir, { recursive: true });
  await get(`${REPO}/Avatars/${a}/${id}.png`, join(OUT, id + '.png'));
  if (existsSync(out)) continue;
  console.log(id);
  try {
  await get(`${REPO}/Avatars/${a}/Export/${id}_facial.fbx`, join(dir, id + '.fbx'));
  const raw = join(dir, 'raw'); execFileSync(FBX, ['--binary', '--input', join(dir, id + '.fbx'), '--output', raw], { stdio: 'ignore' });
  const doc = await io.read(raw + '.glb');
  for (const m of doc.getRoot().listMaterials()) {
    const key = m.getName(), kind = /opacity/.test(key) ? 'opacity' : /head/.test(key) ? 'head' : 'body';
    const tex = async (suffix, k, ext) => { const t = join(dir, `${key}_${suffix}.tga`);
      // some avatars name it f110_head_color_a rather than f110_A_head_color
      const alt = key.replace(/_([A-Za-z])_(\w+)$/, (m0, l, rest) => `_${rest}_${suffix}_${l.toLowerCase()}`);
      try { await get(`${REPO}/Avatars/${a}/Textures/${key}_${suffix}.tga`, t); }
      catch (e) { if (alt === key) throw e; await get(`${REPO}/Avatars/${a}/Textures/${alt}.tga`, t); } const f = join(dir, `${key}_${suffix}.${ext}`); py(TEX, t, f, k); return doc.createTexture(key + suffix).setImage(readFileSync(f)).setMimeType(ext === 'png' ? 'image/png' : 'image/jpeg'); };
    m.setBaseColorTexture(await tex('color', kind === 'opacity' ? 'opacity' : 'color', kind === 'opacity' ? 'png' : 'jpg')).setBaseColorFactor([1, 1, 1, 1]).setMetallicFactor(0).setRoughnessFactor(1);
    if (kind === 'opacity') { m.setAlphaMode('MASK').setAlphaCutoff(0.4).setDoubleSided(true); m.setNormalTexture(null).setMetallicRoughnessTexture(null); }
    else { m.setNormalTexture(await tex('normal', 'normal', 'png')); m.setMetallicRoughnessTexture(await tex('specular', 'spec', 'jpg')); }
    m.setOcclusionTexture(null).setEmissiveTexture(null);
  }
  for (const n of doc.getRoot().listNodes()) n.setName(n.getName().replace(/^Bip02/, 'Bip01'));
  for (const t of doc.getRoot().listTextures()) if (!t.listParents().some(x => x.propertyType === 'Material')) t.dispose();
  for (const an of doc.getRoot().listAnimations()) an.dispose();
  await io.write(raw + '_tex.glb', doc);
  execFileSync(CLI, ['optimize', raw + '_tex.glb', out, '--compress', 'meshopt', '--texture-compress', 'webp', '--texture-size', '2048', '--simplify', 'false', '--instance', 'false', '--flatten', 'false', '--join', 'false', '--prune', 'false'], { stdio: 'ignore' });
  } catch (e) { console.log('  skipped', id, e.message); }
}

/* the clips, male set (shared skeleton), root moves kept as in the source except the drift on the ground */
const clipsOut = join(OUT, 'clips.glb');
if (!existsSync(clipsOut)) {
  let base = null; mkdirSync(join(SRC, 'clips'), { recursive: true });
  for (const [d, name] of CLIPS) {
    const file = `m_${name}.max.fbx`, f = join(SRC, 'clips', file);
    await get(`${REPO}/Animations/all_animations_max_motextr_${d}/${file}`, f);
    const raw = f.replace(/\.max\.fbx$/, ''); execFileSync(FBX, ['--binary', '--input', f, '--output', raw], { stdio: 'ignore' });
    const doc = await io.read(raw + '.glb'), anim = doc.getRoot().listAnimations()[0]; anim.setName(name);
    for (const ch of anim.listChannels()) {
      const node = ch.getTargetNode(), path = ch.getTargetPath(), nm = node?.getName() || '';
      if (path === 'translation' && nm === 'Bip01') { const o = ch.getSampler().getOutput(), v = o.getArray().slice(); for (let i = 0; i < v.length; i += 3) { v[i] = 0; v[i + 2] = 0; } o.setArray(v); }
      else if (path !== 'rotation' || /Footsteps|MotionExtraction/.test(nm)) { const s = ch.getSampler(); ch.dispose(); s.dispose(); }
    }
    if (!base) { base = doc; continue; }
    const byName = new Map(base.getRoot().listNodes().map(n => [n.getName(), n]));
    const na = base.createAnimation(name), buf = base.getRoot().listBuffers()[0];
    for (const ch of anim.listChannels()) {
      const s = ch.getSampler(), tgt = byName.get(ch.getTargetNode().getName()); if (!tgt) continue;
      const inp = base.createAccessor().setType('SCALAR').setArray(s.getInput().getArray().slice()).setBuffer(buf);
      const o = base.createAccessor().setType(s.getOutput().getType()).setArray(s.getOutput().getArray().slice()).setBuffer(buf);
      const ns = base.createAnimationSampler().setInput(inp).setOutput(o).setInterpolation(s.getInterpolation());
      na.addSampler(ns).addChannel(base.createAnimationChannel().setTargetNode(tgt).setTargetPath(ch.getTargetPath()).setSampler(ns));
    }
  }
  for (const m of base.getRoot().listMeshes()) m.dispose();
  const tmp = join(SRC, 'clips_raw.glb'); await io.write(tmp, base);
  execFileSync(CLI, ['resample', tmp, tmp], { stdio: 'ignore' });
  execFileSync(CLI, ['meshopt', tmp, clipsOut], { stdio: 'ignore' });
}
writeFileSync(join(OUT, 'list.json'), JSON.stringify({ avatars: AVATARS.map(a => a.split('/')[1]).filter(id => existsSync(join(OUT, id + '.glb'))), clips: CLIPS.map(c => c[1]) }));
console.log('done');
