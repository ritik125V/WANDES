// People: Microsoft Rocketbox avatars and animations (MIT, https://github.com/microsoft/Microsoft-Rocketbox).
// Downloads the chosen avatars and clips into assets_src/rocketbox, converts them (FBX2glTF), puts the
// textures on (TGA -> PNG, resized), and writes public/assets/people/<id>.glb, one shared clips.glb
// and a portrait per avatar.   node scripts/fetch-people.mjs
import { mkdirSync, existsSync, writeFileSync, readFileSync, chmodSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { PEOPLE, CLIPS } from '../src/world/peopleData.js';

const ROOT = new URL('..', import.meta.url).pathname, SRC = join(ROOT, 'assets_src/rocketbox'), OUT = join(ROOT, 'public/assets/people');
const REPO = 'https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/Assets';
const FBX = join(ROOT, 'node_modules/fbx2gltf/bin/Linux/FBX2glTF'), CLI = join(ROOT, 'node_modules/.bin/gltf-transform');
mkdirSync(SRC, { recursive: true }); mkdirSync(join(OUT, 'portraits'), { recursive: true }); try { chmodSync(FBX, 0o755); } catch (e) { }
async function get(url, file) {
  if (existsSync(file)) return file;
  for (let a = 0; a < 3; a++) {
    try { const r = await fetch(url, { headers: { 'User-Agent': 'wanderlust-asset-fetch' } }); if (!r.ok) throw new Error(r.status + ' ' + url); writeFileSync(file, Buffer.from(await r.arrayBuffer())); console.log('  got', file.replace(ROOT, '')); return file; }
    catch (e) { if (a === 2) throw e; }
  }
}
const io = new NodeIO();
const py = (code, ...args) => execFileSync('python3', ['-I', '-c', code, ...args], { stdio: 'inherit' });

/* ---- the avatars ---- */
const TEX = `
import sys
from PIL import Image
src, dst, size = sys.argv[1], sys.argv[2], int(sys.argv[3])
im = Image.open(src); im = im.convert('RGBA' if dst.endswith('.png') else 'RGB').resize((size, size), Image.LANCZOS)
im.save(dst, **({'optimize': True} if dst.endswith('.png') else {'quality': 88}))
`;
const PORTRAIT = `
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB'); g = im.convert('L').point(lambda v: 255 if v > 12 else 0); im = im.crop(g.getbbox())
h = im.height; im = im.crop((0, 0, im.width, int(h * 0.42))); w = min(im.width, int(im.height * 0.8)); x0 = (im.width - w) // 2
im = im.crop((x0, 0, x0 + w, im.height)).resize((200, 250), Image.LANCZOS); im.save(sys.argv[2], quality=86)
`;
// the outfit alone, for the wardrobe: neck to feet, arms cropped
const OUTFIT = `
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB'); g = im.convert('L').point(lambda v: 255 if v > 12 else 0); im = im.crop(g.getbbox())
h = im.height; w = int(h * 0.34); x0 = (im.width - w) // 2
im = im.crop((x0, int(h * 0.158), x0 + w, h)).resize((120, 300), Image.LANCZOS); im.save(sys.argv[2], quality=86)
`;
for (const p of PEOPLE) {
  const dir = join(SRC, p.id); mkdirSync(dir, { recursive: true });
  const base = `${REPO}/Avatars/${p.group}/${p.id}`, out = join(OUT, p.id + '.glb');
  await get(`${base}/${p.id}.png`, join(dir, 'thumb.png'));
  py(PORTRAIT, join(dir, 'thumb.png'), join(OUT, 'portraits', p.id + '.jpg'));
  if (p.role !== 'child') py(OUTFIT, join(dir, 'thumb.png'), join(OUT, 'portraits', p.id + '_outfit.jpg'));
  if (existsSync(out)) continue;
  console.log(p.id);
  await get(`${base}/Export/${p.id}.fbx`, join(dir, p.id + '.fbx'));
  const raw = join(dir, 'raw'); execFileSync(FBX, ['--binary', '--input', join(dir, p.id + '.fbx'), '--output', raw], { stdio: 'ignore' });
  const doc = await io.read(raw + '.glb'), size = p.hiker || p.player ? 1024 : 512;
  // the textures: body and head colour, and the hair / eyelash card with its alpha
  for (const m of doc.getRoot().listMaterials()) {
    const key = m.getName(), kind = /opacity/.test(key) ? 'opacity' : /head/.test(key) ? 'head' : 'body';
    const tga = join(dir, `${key}_color.tga`); await get(`${REPO}/Avatars/${p.group}/${p.id}/Textures/${key}_color.tga`, tga);
    const img = join(dir, `${kind}.${kind === 'opacity' ? 'png' : 'jpg'}`); py(TEX, tga, img, String(kind === 'opacity' ? size / 2 : size));
    const t = doc.createTexture(kind).setImage(readFileSync(img)).setMimeType(kind === 'opacity' ? 'image/png' : 'image/jpeg');
    m.setBaseColorTexture(t).setBaseColorFactor([1, 1, 1, 1]).setMetallicFactor(0).setRoughnessFactor(kind === 'head' ? 0.6 : 0.85);
    if (kind === 'opacity') m.setAlphaMode('MASK').setAlphaCutoff(0.4).setDoubleSided(true);
    m.setNormalTexture(null).setOcclusionTexture(null).setEmissiveTexture(null).setMetallicRoughnessTexture(null);
  }
  for (const n of doc.getRoot().listNodes()) n.setName(n.getName().replace(/^Bip02/, 'Bip01'));   // the children's rig
  for (const t of doc.getRoot().listTextures()) if (!t.listParents().some(x => x.propertyType === 'Material')) t.dispose();
  for (const a of doc.getRoot().listAnimations()) a.dispose();
  await io.write(raw + '_tex.glb', doc);
  execFileSync(CLI, ['optimize', raw + '_tex.glb', out, '--compress', 'meshopt', '--texture-compress', 'webp', '--simplify', 'false', '--instance', 'false', '--flatten', 'false', '--join', 'false'], { stdio: 'ignore' });
}

// long clips (talk, sit, phone: 30-45 s) are cut to ~10-15 s, at the frame most like the first, so they loop cleanly
function trimLoop(anim, name) {
  const win = /talk|phone|sit/.test(name) ? [9, 15] : /idle/.test(name) ? [7, 12] : null; if (!win) return;
  const chans = anim.listChannels().filter(ch => ch.getTargetPath() === 'rotation');
  const at = (ch, t) => {   // the rotation at time t (nearest key)
    const inp = ch.getSampler().getInput().getArray(), out = ch.getSampler().getOutput().getArray();
    let i = 0; while (i < inp.length - 1 && inp[i + 1] <= t) i++; return out.slice(i * 4, i * 4 + 4);
  };
  const end = Math.max(...anim.listSamplers().map(s => s.getInput().getMax([])[0])); if (end <= win[1] + 1) return;
  const first = chans.map(ch => at(ch, 0)); let best = win[1], bd = 1e9;
  for (let t = win[0]; t <= win[1]; t += 1 / 30) {
    let d = 0; chans.forEach((ch, k) => { const q = at(ch, t), f = first[k]; d += 1 - Math.abs(q[0] * f[0] + q[1] * f[1] + q[2] * f[2] + q[3] * f[3]); });
    if (d < bd) { bd = d; best = t; }
  }
  const orig = new Map();   // the time accessors are shared between channels: cut each once, from its original keys
  for (const s of anim.listSamplers()) { const a = s.getInput(); if (!orig.has(a)) orig.set(a, a.getArray()); }
  const done = new Set();
  for (const s of anim.listSamplers()) {
    const inp = orig.get(s.getInput()), out = s.getOutput().getArray(), n = out.length / inp.length;
    let k = 0; while (k < inp.length && inp[k] <= best + 1e-4) k++;
    if (k >= inp.length) continue;
    const no = out.slice(0, (k + 1) * n); no.set(out.slice(0, n), k * n);   // close the loop on the first pose
    s.getOutput().setArray(no);
    if (!done.has(s.getInput())) { const ni = inp.slice(0, k + 1); ni[k] = best + 1 / 30; s.getInput().setArray(ni); done.add(s.getInput()); }
  }
  console.log('  ', name, 'cut at', best.toFixed(2) + 's of', end.toFixed(1));
}

/* ---- the clips: one file, every clip on the shared skeleton ---- */
const clipsOut = join(OUT, 'clips.glb');
if (!existsSync(clipsOut)) {
  let base = null;
  for (const c of CLIPS) {
    const f = join(SRC, 'clips', c.file); mkdirSync(join(SRC, 'clips'), { recursive: true });
    await get(`${REPO}/Animations/${c.dir}/${c.file}`, f);
    const raw = f.replace(/\.max\.fbx$/, ''); execFileSync(FBX, ['--binary', '--input', f, '--output', raw], { stdio: 'ignore' });
    const doc = await io.read(raw + '.glb'), anim = doc.getRoot().listAnimations()[0];
    anim.setName(c.name);
    for (const ch of anim.listChannels()) {
      const node = ch.getTargetNode(), path = ch.getTargetPath(), nm = node?.getName() || '';
      // keep each body's own proportions: rotations only, except the hips' height (no drift: the game moves them)
      if (path === 'translation' && nm === 'Bip01') {
        const out = ch.getSampler().getOutput(), a = out.getArray().slice();
        for (let i = 0; i < a.length; i += 3) { a[i] = 0; a[i + 2] = 0; }
        out.setArray(a);
      } else if (path !== 'rotation' || /Footsteps|MotionExtraction/.test(nm)) { const s = ch.getSampler(); ch.dispose(); s.dispose(); }
    }
    trimLoop(anim, c.name);
    if (!base) { base = doc; continue; }
    // copy this clip into the first file, matching the bones by name
    const byName = new Map(base.getRoot().listNodes().map(n => [n.getName(), n]));
    const na = base.createAnimation(c.name), buf = base.getRoot().listBuffers()[0];
    for (const ch of anim.listChannels()) {
      const s = ch.getSampler(), tgt = byName.get(ch.getTargetNode().getName()); if (!tgt) continue;
      const inp = base.createAccessor().setType('SCALAR').setArray(s.getInput().getArray().slice()).setBuffer(buf);
      const out = base.createAccessor().setType(s.getOutput().getType()).setArray(s.getOutput().getArray().slice()).setBuffer(buf);
      const ns = base.createAnimationSampler().setInput(inp).setOutput(out).setInterpolation(s.getInterpolation());
      na.addSampler(ns).addChannel(base.createAnimationChannel().setTargetNode(tgt).setTargetPath(ch.getTargetPath()).setSampler(ns));
    }
  }
  const tmp = join(SRC, 'clips_raw.glb'); await io.write(tmp, base);
  execFileSync(CLI, ['resample', tmp, tmp], { stdio: 'ignore' });
  execFileSync(CLI, ['meshopt', tmp, clipsOut], { stdio: 'ignore' });
}
writeFileSync(join(OUT, 'CREDITS.txt'), `Characters and their animations: Microsoft Rocketbox avatar library, https://github.com/microsoft/Microsoft-Rocketbox,
MIT licence (c) Microsoft Corporation. Converted to glTF (FBX2glTF), textures resized, animations trimmed.
chaiwala.glb: "Male_Adult_05". Others: ${PEOPLE.map(p => p.id).join(', ')}.
Clips: ${CLIPS.map(c => c.file.replace('.max.fbx', '')).join(', ')}.
`);
console.log('done');
