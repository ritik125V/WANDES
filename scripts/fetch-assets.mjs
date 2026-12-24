// Downloads CC0 assets from Poly Haven (https://polyhaven.com, CC0) into assets_src/,
// then builds the runtime assets in public/assets/.
//   node scripts/fetch-assets.mjs
import { mkdirSync, existsSync, writeFileSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const SRC = join(ROOT, 'assets_src'), OUT = join(ROOT, 'public/assets');
mkdirSync(SRC, { recursive: true }); mkdirSync(OUT, { recursive: true });

// terrain layers, in texture-array order (keep in sync with src/world/terrain.js)
export const TERRAIN = ['leafy_grass', 'forest_leaves_04', 'rock_face_03', 'rocks_ground_02', 'snow_02', 'river_small_rocks'];
const ROCKS = ['rock_07', 'rock_09', 'boulder_01', 'rock_moss_set_02'];
const PLANTS = ['grass_medium_01', 'grass_medium_02', 'dandelion_01', 'celandine_01', 'flower_ursinia', 'flower_gazania', 'periwinkle_plant', 'shrub_sorrel_01', 'fern_02'];

async function get(url, file) {
  if (existsSync(file)) return;
  mkdirSync(dirname(file), { recursive: true });
  for (let a = 0; a < 3; a++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'wanderlust-asset-fetch' } });
      if (!r.ok) throw new Error(r.status + ' ' + url);
      writeFileSync(file, Buffer.from(await r.arrayBuffer()));
      console.log('  got', file.replace(ROOT, ''));
      return;
    } catch (e) { if (a === 2) throw e; }
  }
}
const files = async id => (await fetch('https://api.polyhaven.com/files/' + id, { headers: { 'User-Agent': 'wanderlust-asset-fetch' } })).json();

async function texture(id, res) {
  const f = await files(id);
  const want = { diff: f.Diffuse, nor_gl: f.nor_gl, rough: f.Rough, arm: f.arm, disp: f.Displacement };
  for (const [k, v] of Object.entries(want)) {
    const e = v?.[res]?.jpg || v?.[res]?.png;
    if (e) await get(e.url, join(SRC, 'tex', `${id}_${k}_${res}.${e.url.endsWith('.png') ? 'png' : 'jpg'}`));
  }
}
async function model(id, res) {
  const f = await files(id), g = f.gltf[res].gltf, dir = join(SRC, 'models', id);
  await get(g.url, join(dir, `${id}.gltf`));
  await Promise.all(Object.entries(g.include).map(([p, v]) => get(v.url, join(dir, p))));
  return join(dir, `${id}.gltf`);
}

console.log('Terrain textures');
for (const id of TERRAIN) await texture(id, '2k');
console.log('Rocks');
const cli = join(ROOT, 'node_modules/.bin/gltf-transform');
for (const id of ROCKS) {
  const src = await model(id, '1k'), out = join(OUT, 'rocks', id + '.glb');
  mkdirSync(dirname(out), { recursive: true });
  if (!existsSync(out)) {
    const tmp = join(SRC, 'models', id, 'simp.glb');
    execFileSync(cli, ['weld', src, tmp], { stdio: 'inherit' });
    execFileSync(cli, ['simplify', tmp, tmp, '--ratio', '0.08', '--error', '0.002'], { stdio: 'inherit' });
    execFileSync(cli, ['resize', tmp, tmp, '--width', '1024', '--height', '1024'], { stdio: 'inherit' });
    execFileSync(cli, ['meshopt', tmp, out], { stdio: 'inherit' });
  }
}
// (the crags, boulders, stumps and trunks: scripts/bake-rocks.mjs)
console.log('Plants (for the sprite atlas bake)');
for (const id of PLANTS) await model(id, '1k');
writeFileSync(join(SRC, 'manifest.json'), JSON.stringify({ TERRAIN, ROCKS, PLANTS }, null, 1));
console.log('Packing terrain texture arrays');
execFileSync('python3', ['-I', join(ROOT, 'scripts/pack_textures.py'), SRC, OUT], { stdio: 'inherit' });
console.log('done');
