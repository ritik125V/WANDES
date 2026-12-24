# Packs the terrain PBR sets into two vertical strips (one layer per tile):
#   terrain_albedo.jpg : RGB albedo with ambient occlusion baked in, 2048 px tiles
#   terrain_nrh.jpg    : R,G = normal xy (OpenGL), B = roughness, 1024 px tiles
# and a terrain_height.jpg strip (grey, 512 px tiles) used for height-based blending.
import json, sys, os
from PIL import Image, ImageChops, ImageFilter

src, out = sys.argv[1], sys.argv[2]
layers = json.load(open(os.path.join(src, 'manifest.json')))['TERRAIN']
T = os.path.join(src, 'tex')

# (the scans chosen on the preview page keep their own names there)
PRE = os.path.join(src, 'preview', 'materials'); SHORT = {'diff': 'diff', 'nor_gl': 'nor', 'rough': 'rough', 'disp': 'disp'}
def load(id, kind, size, mode):
    q = os.path.join(PRE, id, SHORT.get(kind, '-') + '.jpg')
    if not os.path.exists(os.path.join(T, f'{id}_diff_2k.jpg')) and os.path.exists(q):
        return Image.open(q).convert(mode).resize((size, size), Image.LANCZOS)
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
    if id == 'rock_face_03':   # brown sandstone -> the grey-brown of Himalayan gneiss, its cracks kept dark
        g = d.convert('L'); d = Image.blend(d, Image.merge('RGB', (g, g.point(lambda v: v * 0.99), g.point(lambda v: v * 0.96))), 0.62).point(lambda v: min(255, int(v * 0.88)))
    if id == 'snow_02':        # the scan's black cracks read as scribbles on the snow: lifted to a soft blue-grey shade
        m = d.resize((1, 1), Image.BOX).getpixel((0, 0)); d = ImageChops.lighter(d, Image.new('RGB', d.size, tuple(int(v * k) for v, k in zip(m, (0.9, 0.92, 0.95)))))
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
if len(sys.argv) > 3:   # (a folder for one lossless tile per layer: what scripts/bake-ktx2.sh compresses)
    for i in range(len(layers)):
        alb.crop((0, i * A, A, (i + 1) * A)).save(os.path.join(sys.argv[3], f'albedo{i}.png'), compress_level=1)
        nrh.crop((0, i * N, N, (i + 1) * N)).save(os.path.join(sys.argv[3], f'nrh{i}.png'), compress_level=1)
        hgt.crop((0, i * Hs, Hs, (i + 1) * Hs)).save(os.path.join(sys.argv[3], f'height{i}.png'), compress_level=1)
    sys.exit()
alb.save(os.path.join(out, 'terrain_albedo.jpg'), quality=90)
nrh.save(os.path.join(out, 'terrain_nrh.jpg'), quality=92)
hgt.save(os.path.join(out, 'terrain_height.jpg'), quality=90)
