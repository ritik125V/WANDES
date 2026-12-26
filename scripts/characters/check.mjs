// Is this file ready to be a character, or their clips? node scripts/characters/check.mjs <file.glb> [more.glb]
// Looks at the skeleton, the face, the size and the clips against what the game expects (team/CHARACTERS.md); exit code 1
// if something would not work. Warnings are things that work but may look wrong.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { statSync } from 'node:fs';
import { FACE } from '../../src/world/peopleData.js';
import { LEAD_FACE } from '../../src/player/leadData.js';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }); await MeshoptDecoder.ready;
const side = s => ['Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot'].map(b => `Bip01_${s}_${b}`), NEED = ['Bip01', 'Bip01_Pelvis', 'Bip01_Spine', 'Bip01_Spine1', 'Bip01_Neck', 'Bip01_Head', ...side('L'), ...side('R')], GOOD = ['Bip01_Spine2', 'Bip01_L_Toe0', 'Bip01_R_Toe0', ...['L', 'R'].flatMap(s => ['Finger0', 'Finger1', 'Finger2', 'Finger3', 'Finger4'].map(f => `Bip01_${s}_${f}`))];
const SHAPES = [...Object.keys(FACE), ...Object.keys(LEAD_FACE)], CORE = Object.keys(FACE).length; let bad = 0;
for (const file of process.argv.slice(2)) {
  const doc = await io.read(file), R = doc.getRoot(), say = (ok, t) => { if (ok === false) bad++; console.log(`  ${ok === false ? 'NO  ' : ok === null ? 'warn' : 'ok  '} ${t}`); }, names = new Map(R.listNodes().map(n => [n.getName().replace(/ /g, '_'), n]));
  console.log(`${file} (${(statSync(file).size / 1e6).toFixed(1)} MB)`);
  const miss = NEED.filter(n => !names.has(n)); say(!miss.length, miss.length ? 'bones missing: ' + miss.join(', ') : `the skeleton: ${NEED.length} bones the game moves`); const less = GOOD.filter(n => !names.has(n)); if (less.length) say(null, 'without ' + less.join(', ') + ': no grip or toes there');
  if (!miss.length) { const h = names.get('Bip01').getTranslation()[1]; say(h > 0.4 && h < 1.4, `hips ${h.toFixed(2)} m up (metres, Y up${h > 1.4 || h < 0.4 ? ': is the file in centimetres, or lying down?' : ''})`); const L = names.get('Bip01_L_Thigh'), K = names.get('Bip01_L_Calf'); if (L && K) say(Math.hypot(...K.getTranslation()) > 0.15, 'the leg has length'); }
  let tris = 0, face = null; for (const m of R.listMeshes()) for (const p of m.listPrimitives()) { tris += (p.getIndices()?.getCount() || p.getAttribute('POSITION').getCount()) / 3; const n = p.listTargets().length; if (n) { const t = m.getExtras().targetNames || []; if (!face || n > face.n) face = { n, t, mesh: m.getName() }; } }
  if (R.listMeshes().length) {
    say(R.listSkins().length > 0, `${R.listSkins().length} skin(s), ${Math.round(tris).toLocaleString('en')} triangles in all levels, ${R.listMaterials().length} materials`); if (R.listMaterials().length > 6) say(null, 'more than 6 materials: each is a draw, and one more in every shadow');
    if (!face) say(null, 'no face shapes: the face will stay still'); else { const want = SHAPES.slice(0, face.n >= SHAPES.length ? SHAPES.length : CORE), named = face.t.length && !/^\d+$/.test(face.t[0]); say(face.n >= CORE, `${face.n} face shapes on ${face.mesh} (${CORE} for a face that lives, ${SHAPES.length} for close-ups)`); if (named) { const off = want.filter((s, i) => face.t[i] !== s); say(!off.length, off.length ? `face shapes in another order: they go by place, and must run ${want.join(', ')}` : 'in the order the game reads them'); } else say(null, 'the shapes have no names: their order cannot be checked'); }
    for (const t of R.listTextures()) { const s = t.getSize(); if (s && Math.max(...s) > 2048) say(null, `${t.getName() || 'a picture'} is ${s.join(' x ')}: 2048 is the most the game shows`); }
  }
  for (const a of R.listAnimations()) {
    let T = 0, other = new Set(), scale = false, drift = 0; for (const c of a.listChannels()) { const n = (c.getTargetNode()?.getName() || '').replace(/ /g, '_'), t = c.getSampler().getInput(), v = c.getSampler().getOutput(); T = Math.max(T, t.getMax([])[0]); if (n && !/^Bip01/.test(n)) other.add(n); if (c.getTargetPath() === 'scale') scale = true; if (n === 'Bip01' && c.getTargetPath() === 'translation') { const p = v.getElement(0, []), q = v.getElement(v.getCount() - 1, []); drift = Math.hypot(q[0] - p[0], q[2] - p[2]); } }
    console.log(`  clip ${a.getName()}: ${T.toFixed(2)} s, ${a.listChannels().length} channels`); if (drift > 0.15) say(null, `  travels ${drift.toFixed(2)} m: walks and runs must stay in place (the game moves the body)`); if (other.size) say(null, `  moves ${other.size} things outside the skeleton (ignored): ${[...other].slice(0, 4).join(', ')}`); if (scale) say(null, '  scales bones: leave that out');
  }
}
if (process.argv.length < 3) { console.error('usage: node scripts/characters/check.mjs <file.glb> [more.glb]'); bad = 1; }
process.exit(bad ? 1 : 0);
