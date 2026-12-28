// People: Microsoft Rocketbox avatars and animations (MIT, https://github.com/microsoft/Microsoft-Rocketbox).
// Downloads the chosen avatars and clips into assets_src/rocketbox, converts them (FBX2glTF), puts the
// textures on (TGA -> PNG, resized), and writes public/assets/people/<id>.glb, one shared clips.glb
// and a portrait per avatar.   node scripts/fetch-people.mjs
import { mkdirSync, existsSync, writeFileSync, readFileSync, chmodSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { PEOPLE, CLIPS, FACE } from '../src/world/peopleData.js';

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

const GAITS = `gaits.glb: walkStart and walkStop from Microsoft Rocketbox (MIT). The walking styles from the 100STYLE dataset,
I. Mason, S. Starke, T. Komura, "Real-Time Style Modelling of Human Locomotion via Feature-Wise Transformations and
Local Motion Phases" (2022), https://ianxmason.github.io/100style/, CC BY 4.0; changed: single cycles cut out, looped and
retargeted to the Rocketbox skeleton.
emotes.glb: from Microsoft Rocketbox (MIT), trimmed: claphands_01, cheer_01, gestic_laugh_loud, gestic_shrug_01, gestic_thoughtful_01,
idle_stretch_arms_01, gestic_listen_accept_03, gestic_listen_deny_01, dancing_neutral, dancing_cool, dancing_silly.
`;
/* ---- the avatars ---- */
const TEX = `
import sys
from PIL import Image
src, dst, size = sys.argv[1], sys.argv[2], int(sys.argv[3])
im = Image.open(src); im = im.convert('RGBA' if dst.endswith('.png') else 'RGB').resize((size, size), Image.LANCZOS)
im.save(dst, **({'optimize': True} if dst.endswith('.png') else {'quality': 88}))
`;
// The relief maps: glTF wants green pointing up. Rocketbox's do, but not every one (Male_Adult_06's head is
// the other way up), so it is worked out from the map itself: read the right way round, the slopes of a real surface agree with each other.
const NORMAL = `
import sys
from PIL import Image, ImageOps
src, dst, size = sys.argv[1], sys.argv[2], int(sys.argv[3])
im = Image.open(src).convert('RGB'); px = im.resize((512, 512)).load(); g = d = 0.0
def s(x, y, k):
    v = px[x, y]; return (v[k] / 127.5 - 1) / max(v[2] / 127.5 - 1, 0.2)
for y in range(1, 511, 2):
    for x in range(1, 511, 2):
        a = s(x, y + 1, 0) - s(x, y - 1, 0); b = s(x + 1, y, 1) - s(x - 1, y, 1)
        if 0.02 < abs(a) + abs(b) < 1.5: g += abs(a + b); d += abs(a - b)
im = im.resize((size, size), Image.LANCZOS)
if d < g:
    r, gr, b = im.split(); im = Image.merge('RGB', (r, ImageOps.invert(gr), b))
im.save(dst); print('   relief', src.split('/')[-1], 'green down, turned' if d < g else 'green up')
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
// the names of the expression shapes, in the order of the morph targets (FBX2glTF leaves the names out)
function shapeNames(fbx, mesh) {
  const names = [...readFileSync(fbx).toString('latin1').matchAll(/([\w .]+)\x00\x01SubDeformerS/g)].map(m => m[1].split('.').pop());
  return names.length === mesh.listPrimitives()[0].listTargets().length ? names : null;
}
// 175 expression shapes -> the game's eight (peopleData.js FACE), on the head and its hair and lashes only; the body
// becomes a mesh of its own without any
function condenseFace(doc, dir, id) {
  const root = doc.getRoot(), node = root.listNodes().find(n => n.getMesh()), mesh = node.getMesh(), buf = root.listBuffers()[0];
  const names = shapeNames(join(dir, id + '_facial.fbx'), mesh); if (!names) throw new Error('no expression names in ' + id);
  const bodyMesh = doc.createMesh('body'), faceMesh = doc.createMesh('face').setExtras({ targetNames: Object.keys(FACE) });
  for (const pr of mesh.listPrimitives()) {
    const old = pr.listTargets(), isBody = !/_head|_opacity/.test(pr.getMaterial().getName()), mixes = isBody ? [] : Object.values(FACE).map(mix => {
      const a = new Float32Array(pr.getAttribute('POSITION').getCount() * 3);
      for (const [n, k] of Object.entries(mix)) { const i = names.indexOf(n); if (i < 0) throw new Error(id + ' lacks ' + n); const src = old[i].getAttribute('POSITION').getArray(); for (let j = 0; j < a.length; j++) a[j] += src[j] * k; }
      return a;
    });
    for (const t of old) pr.removeTarget(t);
    for (const a of mixes) pr.addTarget(doc.createPrimitiveTarget().setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(a).setBuffer(buf)));
    mesh.removePrimitive(pr); (isBody ? bodyMesh : faceMesh).addPrimitive(pr);
  }
  faceMesh.setWeights(Object.keys(FACE).map(() => 0));
  node.setMesh(bodyMesh); const f = doc.createNode('face').setMesh(faceMesh).setSkin(node.getSkin()), par = root.listNodes().find(n => n.listChildren().includes(node));
  if (par) par.addChild(f); else root.listScenes()[0].addChild(f);
  mesh.dispose();
}
for (const p of PEOPLE) {
  const dir = join(SRC, p.id); mkdirSync(dir, { recursive: true });
  const base = `${REPO}/Avatars/${p.group}/${p.id}`, out = join(OUT, p.id + '.glb');
  await get(`${base}/${p.id}.png`, join(dir, 'thumb.png'));
  py(PORTRAIT, join(dir, 'thumb.png'), join(OUT, 'portraits', p.id + '.jpg'));
  if (p.role !== 'child') py(OUTFIT, join(dir, 'thumb.png'), join(OUT, 'portraits', p.id + '_outfit.jpg'));
  if (existsSync(out)) continue;
  console.log(p.id);
  await get(`${base}/Export/${p.id}_facial.fbx`, join(dir, p.id + '_facial.fbx'));
  const raw = join(dir, 'raw_facial'); execFileSync(FBX, ['--binary', '--input', join(dir, p.id + '_facial.fbx'), '--output', raw], { stdio: 'ignore' });
  const doc = await io.read(raw + '.glb'), size = 1024;
  // the textures: body and head colour, and the hair / eyelash card with its alpha
  for (const m of doc.getRoot().listMaterials()) {
    const key = m.getName(), kind = /opacity/.test(key) ? 'opacity' : /head/.test(key) ? 'head' : 'body';
    const tga = join(dir, `${key}_color.tga`); await get(`${REPO}/Avatars/${p.group}/${p.id}/Textures/${key}_color.tga`, tga);
    const img = join(dir, `${kind}.${kind === 'opacity' ? 'png' : 'jpg'}`); py(TEX, tga, img, String(kind === 'opacity' ? size / 2 : size));
    const t = doc.createTexture(kind).setImage(readFileSync(img)).setMimeType(kind === 'opacity' ? 'image/png' : 'image/jpeg');
    m.setBaseColorTexture(t).setBaseColorFactor([1, 1, 1, 1]).setMetallicFactor(0).setRoughnessFactor(kind === 'head' ? 0.6 : 0.85);
    if (kind === 'opacity') m.setAlphaMode('MASK').setAlphaCutoff(0.4).setDoubleSided(true);
    m.setNormalTexture(null);
    if (kind !== 'opacity') {
      const nt = join(dir, `${key}_normal.tga`), nf = join(dir, `${kind}_normal.png`); await get(`${REPO}/Avatars/${p.group}/${p.id}/Textures/${key}_normal.tga`, nt); if (!existsSync(nf)) py(NORMAL, nt, nf, String(size));
      m.setNormalTexture(doc.createTexture(kind + '_normal').setImage(readFileSync(nf)).setMimeType('image/png'));
    }
    m.setOcclusionTexture(null).setEmissiveTexture(null).setMetallicRoughnessTexture(null);
  }
  condenseFace(doc, dir, p.id);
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
writeFileSync(join(OUT, 'CREDITS.txt'), readFileSync(join(OUT, 'CREDITS.txt'), 'utf8') + `Faces: the avatars' expression shapes, mixed down to ${Object.keys(FACE).length}.\n` + GAITS);
console.log('done');
