// Town and village materials from Poly Haven (CC0): downloads 1k PBR sets into assets_src/tex and
// writes public/assets/town/<name>_a.jpg (albedo with the ambient occlusion baked in, 1024 px) and
// <name>_n.jpg (OpenGL normal map, 512 px).   node scripts/fetch-town.mjs
import { mkdirSync, existsSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
const ROOT = new URL('..', import.meta.url).pathname, SRC = join(ROOT, 'assets_src/tex'), OUT = join(ROOT, 'public/assets/town');
mkdirSync(SRC, { recursive: true }); mkdirSync(OUT, { recursive: true });
// game material -> Poly Haven id
export const TOWN = {
  plaster: 'painted_plaster_wall', concrete: 'concrete_wall_008', stone: 'stone_wall_04', tin: 'worn_corrugated_iron',
  slate: 'slate_floor_02', wood: 'weathered_planks', shutter: 'painted_metal_shutter', vstone: 'castle_wall_slates', brick: 'red_brick_03',
  lime: 'white_rough_plaster',
};
const UA = { headers: { 'User-Agent': 'wanderlust-asset-fetch' } };
async function get(url, file) { if (existsSync(file)) return; const r = await fetch(url, UA); if (!r.ok) throw new Error(r.status + ' ' + url); writeFileSync(file, Buffer.from(await r.arrayBuffer())); console.log('  got', file.replace(ROOT, '')); }
for (const [name, id] of Object.entries(TOWN)) {
  const f = await (await fetch('https://api.polyhaven.com/files/' + id, UA)).json();
  for (const [k, v] of Object.entries({ diff: f.Diffuse, nor_gl: f.nor_gl, arm: f.arm })) { const e = v?.['1k']?.jpg || v?.['1k']?.png; if (e) await get(e.url, join(SRC, `${id}_${k}_1k.${e.url.endsWith('.png') ? 'png' : 'jpg'}`)); }
}
const py = `
import sys, os
from PIL import Image, ImageChops
src, out = sys.argv[1], sys.argv[2]
pairs = [a.split('=') for a in sys.argv[3:]]
def find(id, k):
    for e in ('jpg', 'png'):
        p = os.path.join(src, f'{id}_{k}_1k.{e}')
        if os.path.exists(p): return p
for name, id in pairs:
    d = Image.open(find(id, 'diff')).convert('RGB').resize((1024, 1024), Image.LANCZOS)
    a = find(id, 'arm')
    if a:
        ao = Image.open(a).convert('RGB').split()[0].resize((1024, 1024), Image.LANCZOS)
        ao = ao.point(lambda v: int(255 - (255 - v) * 0.7))   # keep 70% of the occlusion
        d = ImageChops.multiply(d, Image.merge('RGB', (ao, ao, ao)))
    if name in ('slate', 'stone', 'vstone'):   # grey them, so the tint decides the colour (Himalayan stone is grey)
        g = d.convert('L').convert('RGB'); d = Image.blend(d, g, 0.85 if name == 'slate' else 0.6)
    d.save(os.path.join(out, f'{name}_a.jpg'), quality=84, optimize=True)
    n = Image.open(find(id, 'nor_gl')).convert('RGB').resize((512, 512), Image.LANCZOS)
    n.save(os.path.join(out, f'{name}_n.jpg'), quality=88, optimize=True)
    print('packed', name)
`;
execFileSync('python3', ['-c', py, SRC, OUT, ...Object.entries(TOWN).map(([n, id]) => `${n}=${id}`)], { stdio: 'inherit' });
writeFileSync(join(OUT, 'CREDITS.txt'), 'Textures from Poly Haven (https://polyhaven.com), CC0:\n' + Object.entries(TOWN).map(([n, id]) => `  ${n}: ${id}`).join('\n') + '\n');
