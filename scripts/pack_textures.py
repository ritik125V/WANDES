# Packs the terrain PBR sets into two vertical strips (one layer per tile):
#   terrain_albedo.jpg : RGB albedo with ambient occlusion baked in, 2048 px tiles
#   terrain_nrh.jpg    : R,G = normal xy (OpenGL), B = roughness, 1024 px tiles
# and a terrain_height.jpg strip (grey, 512 px tiles) used for height-based blending.
import json, sys, os
from PIL import Image, ImageChops

src, out = sys.argv[1], sys.argv[2]
layers = json.load(open(os.path.join(src, 'manifest.json')))['TERRAIN']
T = os.path.join(src, 'tex')

def load(id, kind, size, mode):
    for ext in ('jpg', 'png'):
        p = os.path.join(T, f'{id}_{kind}_2k.{ext}')
        if os.path.exists(p):
            return Image.open(p).convert(mode).resize((size, size), Image.LANCZOS)
    return None

A, N, Hs = 2048, 1024, 512
alb = Image.new('RGB', (A, A * len(layers)))
nrh = Image.new('RGB', (N, N * len(layers)))
hgt = Image.new('L', (Hs, Hs * len(layers)))
for i, id in enumerate(layers):
    d = load(id, 'diff', A, 'RGB')
    arm = load(id, 'arm', A, 'RGB')
    if arm is not None:
        ao = arm.split()[0].point(lambda v: int(150 + v * 105 / 255))  # soften AO
        d = ImageChops.multiply(d, Image.merge('RGB', (ao, ao, ao)))
    alb.paste(d, (0, i * A))
    n = load(id, 'nor_gl', N, 'RGB')
    r = (arm.resize((N, N)).split()[1] if arm is not None else load(id, 'rough', N, 'L'))
    nr, ng, _ = n.split()
    nrh.paste(Image.merge('RGB', (nr, ng, r)), (0, i * N))
    h = load(id, 'disp', Hs, 'L')
    if h is None:
        h = d.convert('L').resize((Hs, Hs))
    hgt.paste(h, (0, i * Hs))
    print('  packed', id)
alb.save(os.path.join(out, 'terrain_albedo.jpg'), quality=90)
nrh.save(os.path.join(out, 'terrain_nrh.jpg'), quality=92)
hgt.save(os.path.join(out, 'terrain_height.jpg'), quality=90)
