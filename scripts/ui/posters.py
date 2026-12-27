"""The posters of the loading screen: pictures of the game itself, printed as a screen print of the seventies would be: a few flat
inks, dots where one passes into the next, a sun of rings, the grain of the paper. Two layers each (the land, the people), so that
they drift apart as the mouse moves.
  python scripts/ui/posters.py <folder of pictures from poster-shots.mjs> public/assets/ui        (needs pillow, numpy, scipy)"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
SRC, OUT = sys.argv[1], sys.argv[2]
W, H, K = 1920, 1080, 1.25
w, h = int(W * K), int(H * K)
rng = np.random.default_rng(7)
ink = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)], float)
CREAM, MUSTARD, ORANGE, RUST, BROWN, NIGHT = map(ink, ('#f1e0b9', '#e0a43a', '#d9692a', '#a63c22', '#47261b', '#20191a'))
yy, xx = np.mgrid[0:h, 0:w].astype(float)


def screen(p=8.5, a=.785):   # the dot screen: 0..1, round dots at an angle
    u, v = (xx * np.cos(a) + yy * np.sin(a)) * np.pi / p, (yy * np.cos(a) - xx * np.sin(a)) * np.pi / p
    return .5 + .25 * (np.cos(2 * u) + np.cos(2 * v))


DOT = screen()
lum = lambda a: a @ [.3, .59, .11] / 255


def steps(v, inks, soft=.3):   # v 0..1 to so many inks; dots only near the border of two
    n = len(inks) - 1; q = np.clip(v, 0, .9999) * n; i = q.astype(int); f = np.clip((q - i - .5) / (2 * soft) + .5, 0, 1)
    return np.array(inks)[i + (f > DOT * .98 + .01)]


def cover(im, zoom=1, cx=.5, cy=.5, order=Image.LANCZOS):   # a picture laid over the whole sheet
    s = max(w / im.width, h / im.height) * zoom; q = im.resize((int(im.width * s), int(im.height * s)), order)
    x, y = int((q.width - w) * cx), int((q.height - h) * cy); return np.asarray(q.crop((x, y, x + w, y + h))).astype(float)


def sun(x, y, R, rings, field):   # rings of ink round a low sun
    d = np.hypot(xx - x * w, yy - y * h) / h; o = np.empty((h, w, 3)); o[:] = field; r = R
    for c, t in rings: o[d < r] = c; r -= t
    return o


def grain(a, k=7):   # paper and ink, never quite even
    n = nd.gaussian_filter(rng.normal(size=(h, w)), .8) * k * 1.6 + nd.gaussian_filter(rng.normal(size=(h, w)), 9) * k * 5
    a = a + n[..., None]; holes = nd.gaussian_filter(rng.random((h, w)), 1.1) > .74; a[holes] = a[holes] * .35 + CREAM * .65; return a


def save(a, name, alpha=None, q=80):
    im = Image.fromarray(np.clip(a, 0, 255).astype('uint8'))
    if alpha is not None: im.putalpha(Image.fromarray((np.clip(alpha, 0, 1) * 255).astype('uint8')))
    im.resize((W, H), Image.LANCZOS).save(f'{OUT}/{name}.webp', quality=q, method=6)


def sky_of(name):   # where two pictures before two colours differ
    a, b = [np.asarray(Image.open(f'{SRC}/bg_{name}-{k}.png').convert('RGB')).astype(float) for k in ('ka', 'kb')]; d = np.abs(a - b).max(2)
    return Image.fromarray((d / d.max() * 255).astype('uint8'))


def land(name, inks, sky, zoom=1.04, cx=.5, cy=.5, lo=3, hi=97, gamma=1.0, flip=False, sm=3.2, dark=0):
    f, s = Image.open(f'{SRC}/bg_{name}-full.png').convert('RGB'), sky_of(name)
    if flip: f, s = [i.transpose(Image.FLIP_LEFT_RIGHT) for i in (f, s)]
    a, m = cover(f, zoom, cx, cy), cover(s, zoom, cx, cy) / 255 > .28
    m = nd.binary_opening(nd.binary_closing(m, iterations=3), iterations=2)
    lab, n = nd.label(~m); m = ~np.isin(lab, np.unique(lab[-1])[1:] if (lab[-1] == 0).any() else np.unique(lab[-1]))   # (what hangs in the sky, held up by nothing, is sky)
    v = nd.gaussian_filter(nd.median_filter(lum(a), 7), sm * .5); L, U = np.percentile(v[~m], [lo, hi]); v = np.clip((v - L) / (U - L), 0, 1) ** gamma
    v = v - dark * np.clip((yy / h - .55) / .45, 0, 1)
    o = steps(np.clip(v, 0, 1), inks); return np.where(m[..., None], sky, o)


LAB = np.array([[.3, .59, .11], [.7, -.6, -.1], [.25, .25, -.5]])
def figure(name, inks, height, x, y, flip=False, gain=.96, rim=5, rimink=NIGHT, flat=None):   # height, x (middle), y (foot): parts of the sheet
    a, m = Image.open(f'{SRC}/{name}-fig.png').convert('RGB'), Image.open(f'{SRC}/{name}-mask.png').convert('L').point(lambda p: 255 if p > 110 else 0)
    b = m.getbbox(); a, m = a.crop(b), m.crop(b); s = height * h / a.height; sz = (int(a.width * s), int(a.height * s))
    a, m = a.resize(sz, Image.BICUBIC), m.resize(sz, Image.BICUBIC)
    if flip: a, m = [i.transpose(Image.FLIP_LEFT_RIGHT) for i in (a, m)]
    sheet, ms = Image.new('RGB', (w, h)), Image.new('L', (w, h)); at = (int(x * w - sz[0] / 2), int(y * h - sz[1])); sheet.paste(a, at); ms.paste(m, at)
    a, m = np.asarray(sheet).astype(float), nd.gaussian_filter(np.asarray(ms).astype(float) / 255, 1.6) > .5
    if flat is not None: o = np.empty((h, w, 3)); o[:] = flat
    else:
        a = np.stack([nd.gaussian_filter(nd.median_filter(a[..., i], 5), 1.0) for i in range(3)], -1); a = np.clip(255 * (np.clip(a, 0, 255) / 255 * gain) ** 1.28, 0, 255)
        P = np.array(inks); d = np.stack([(((a - p) @ LAB.T) ** 2 @ [1, 1.5, 1.2]) for p in P]); i1 = d.argmin(0); d1 = d.min(0); np.put_along_axis(d, i1[None], 1e18, 0); i2 = d.argmin(0); d2 = d.min(0)
        near = np.sqrt(d1) / (np.sqrt(d1) + np.sqrt(d2) + 1e-6); o = P[np.where((near > .44) & (DOT > .55), i2, i1)]
    edge = nd.binary_dilation(m, iterations=rim) if rim else m; o = np.where(m[..., None], o, rimink); return o, nd.gaussian_filter(edge.astype(float), .8), m


def over(a, al, b, bl):   # b laid on a
    al2 = bl + al * (1 - bl); return np.where(al2[..., None] > 0, (b * bl[..., None] + a * (al * (1 - bl))[..., None]) / np.maximum(al2, 1e-4)[..., None], b), al2


SKIN = [ink(c) for c in ('#f0c08e', '#cf8d58', '#8f5232')]
CLOTHES = [CREAM, ink('#cfc18c'), ink('#9c9455'), ink('#6a6637'), ink('#3e3f28'), MUSTARD, ORANGE, RUST, BROWN, NIGHT]
def road():
    s = sun(.60, .50, .60, [(MUSTARD, .075), (CREAM, .02), (ORANGE, .075), (CREAM, .02), (RUST, .075), (CREAM, .02), (ORANGE, .9)], ink('#efd9a6'))
    save(grain(land('switch', [NIGHT, BROWN, RUST, ORANGE, ink('#ecb765')], s, zoom=1.06, cy=.6, gamma=1.1, dark=.35)), 'road-land'); o, al, _ = figure('jeep', SKIN + CLOTHES, .60, .665, .965, gain=1.12); save(grain(o, 5), 'road-people', al)
def lana():
    s = sun(.70, .40, .68, [(ink('#e8b04a'), .09), (ORANGE, .09), (RUST, .09), (ink('#7c2c1c'), .9)], ink('#f0d9a4'))
    save(grain(land('lake', [ink('#18302f'), ink('#235250'), ink('#3f7f74'), ink('#8fae8a'), CREAM], s, zoom=1.02, gamma=1.0)), 'lana-land'); o, al, _ = figure('lana', SKIN + CLOTHES, .93, .70, 1.0, rim=6); save(grain(o, 5), 'lana-people', al)
def feud():
    s = np.empty((h, w, 3)); a = np.arctan2(yy - .52 * h, xx - .64 * w); s[:] = ink('#b8321d'); s[(np.floor(a / np.pi * 15) % 2) == 0] = ink('#d5502a')
    save(grain(land('crag', [NIGHT, ink('#3a1413'), ink('#7c1f17'), ink('#c4452a')], s, zoom=1.05, gamma=1.25, dark=.3)), 'feud-land')
    b, bl, _ = figure('gun', None, 1.22, .86, 1.28, flat=NIGHT, rim=0); o, al, _ = figure('gun', SKIN + CLOTHES, .92, .60, 1.0, flip=True, rim=6); b, bl = figure('gun', None, 1.16, .60 + .245, 1.24, flat=NIGHT, rim=0)[:2]; c, cl = over(b, bl, o, al); save(grain(c, 5), 'feud-people', cl)
def couple():
    s = sun(.66, .56, .74, [(ink('#efc05a'), .06), (ink('#f1e0b9'), .02), (ink('#e9a040'), .06), (ink('#f1e0b9'), .02), (ORANGE, .06), (ink('#f1e0b9'), .02), (RUST, .9)], ink('#c9d0a6'))
    save(grain(land('peak', [ink('#26301d'), ink('#4b5629'), ink('#7e7f38'), ink('#c3a24a'), ink('#ecd592')], s, zoom=1.03, gamma=.95)), 'walk-land'); o, al, _ = figure('couple', SKIN + CLOTHES, .86, .67, .985, rim=5); save(grain(o, 5), 'walk-people', al)
if __name__ == '__main__':
    from multiprocessing import Pool
    with Pool(4) as p: [q.get() for q in [p.apply_async(f) for f in (road, lana, feud, couple)]]
