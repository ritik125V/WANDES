# The wanderer's sharp textures: the avatars' own 2048 px colour maps (assets_src/rocketbox/<id>), as WebP, for every adult
# offered in the wardrobe. Only the two chosen (outfit, face) are loaded, on High and up.   python3 scripts/bake-hero.py
import glob, os, re, sys
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); OUT = os.path.join(R, 'public/assets/people/hd')
def one(id):
    n = 0
    for part, kind in (('head', 'head'), ('body', 'body'), ('opacity', 'hair')):
        f = glob.glob(os.path.join(R, 'assets_src/rocketbox', id, f'*_{part}_color.tga'))
        if not f: continue
        im = Image.open(f[0]).convert('RGBA' if kind == 'hair' else 'RGB'); o = os.path.join(OUT, f'{id}_{kind}.webp')
        im.save(o, quality=84, method=4, exact=True); n += os.path.getsize(o)
    return f'{id} {n // 1024} KB'
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); s = open(os.path.join(R, 'src/player/look.js')).read(); s = s[s.index('OUTFITS'):s.index('HATS')]
    with ProcessPoolExecutor(6) as ex:
        for l in ex.map(one, sorted(set(re.findall(r"'((?:Fem|M)ale_Adult_\d+|Wood_Male_01)'", s)))): print(l)
