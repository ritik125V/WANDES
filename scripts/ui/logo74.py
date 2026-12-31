# The name of the game, Lowkey '74, and its mark: python3 scripts/ui/logo74.py  (wants fonttools)
# A travel sticker of 1974: a striped sun behind the mountains, a jet with the stripes of it for a trail. The letters (Shrikhand and Righteous,
# both Open Font License) are written as outlines, so the pictures need no font.
import sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
SRC, OUT = 'assets_src/ui/', 'public/assets/ui/'; NAME = 'Lowkey ’74'
INK, CREAM, SUN = '#17494d', '#fff3d6', ['#f7b32b', '#f28a2e', '#e4572e', '#b5362c']
F = {k: TTFont(SRC + k + '.ttf') for k in ('Shrik', 'Right')}
def kern(f):
    out = {}
    for lk in (f['GPOS'].table.LookupList.Lookup if 'GPOS' in f else []):
        for st in lk.SubTable:
            st = getattr(st, 'ExtSubTable', st)
            if getattr(st, 'LookupType', 2) != 2 or not hasattr(st, 'Coverage'): continue
            for i, a in enumerate(st.Coverage.glyphs):
                if st.Format == 1:
                    for p in st.PairSet[i].PairValueRecord: out.setdefault((a, p.SecondGlyph), (p.Value1.XAdvance if p.Value1 and hasattr(p.Value1, 'XAdvance') else 0))
                else:
                    c = st.Class1Record[st.ClassDef1.classDefs.get(a, 0)]
                    for g in f.getGlyphOrder():
                        v = c.Class2Record[st.ClassDef2.classDefs.get(g, 0)].Value1
                        if v and getattr(v, 'XAdvance', 0): out.setdefault((a, g), v.XAdvance)
    return out
K = {k: kern(f) for k, f in F.items()}
def text(s, font, size, x, y, gap=0):   # (x: its middle)
    f = F[font]; gs, cm, k = f.getGlyphSet(), f.getBestCmap(), size / f['head'].unitsPerEm; L = [cm[ord(c)] for c in s]; at, pos = 0, []
    for i, g in enumerate(L): at += K[font].get((L[i - 1], g), 0) * k if i else 0; pos.append(at); at += gs[g].width * k + gap
    at -= gap; pen = SVGPathPen(gs, ntos=lambda v: f'{v:.1f}'.rstrip('0').rstrip('.'))
    for g, p in zip(L, pos): gs[g].draw(TransformPen(pen, (k, 0, 0, -k, x - at / 2 + p, y)))
    return pen.getCommands()
JET = 'M34 0L-6 7L-20 26L-28 26L-22 5L-34 12L-38 12L-34 0L-38-12L-34-12L-22-5L-28-26L-20-26L-6-7Z'
def logo(sticker, tag):
    a, b = text('Lowkey', 'Shrik', 285, 520, 446), text('’74', 'Shrik', 210, 0, 0); T = 'rotate(-6 520 440)'; S = 'translate(770 604) rotate(-6)'
    stripes = ''.join(f'<path fill="none" stroke="{c}" stroke-width="18" d="M-30 {236-d}C{160-d*.6:.0f} {236-d} {180-d*.5:.0f} {60-d} {360-d*.25:.0f} {48-d}S{700-d*.25:.0f} {82-d} {850-d*.25:.0f} {33-d}"/>' for c, d in ((SUN[2], 0), (SUN[1], 17), (SUN[0], 34)))
    jet = f'translate(918 -1) rotate(-17) scale(2.1)'
    def edge(w, c): return f'<g fill="{c}" stroke="{c}" stroke-linejoin="round" stroke-width="{w}"><circle cx="520" cy="300" r="262"/><path d="{a}" transform="{T}" stroke-width="{w+44}"/><path d="{a}" transform="{T} translate(11 15)" stroke-width="{w+46}"/><path d="{b}" transform="{S}" stroke-width="{w+34}"/><path d="{b}" transform="{S} translate(6 8)" stroke-width="{w+38}"/><path d="{JET}" transform="{jet}" stroke-width="{w/2.1:.1f}"/><path fill="none" stroke-width="{w+52}" d="M-30 219C150 219 172 43 356 31S696 65 846 16"/></g>'
    o = edge(26, CREAM) if sticker else ''
    o += '<clipPath id="s"><circle cx="520" cy="300" r="262"/></clipPath><g clip-path="url(#s)">' + ''.join(f'<path fill="{c}" d="M0 {y}h1040v{h}H0z"/>' for c, y, h in ((SUN[0], 0, 171), (SUN[1], 170, 76), (SUN[2], 245, 76), (SUN[3], 320, 300)))
    o += f'<path d="M200 330L330 215L400 275L520 150L640 275L700 225L860 330V600H200Z" fill="{INK}"/><path d="M520 150L475 197L505 215L522 196L548 212L566 198Z" fill="{CREAM}"/></g>{stripes}<path d="{JET}" transform="{jet}" fill="{INK}"/>'
    o += f'<g transform="{T}" stroke-linejoin="round"><path d="{a}" transform="translate(11 15)" fill="{INK}" stroke="{INK}" stroke-width="46"/><path d="{a}" fill="{INK}" stroke="{INK}" stroke-width="42"/><path d="{a}" fill="{CREAM}"/></g><g transform="{S}" stroke-linejoin="round"><path d="{b}" transform="translate(6 8)" fill="{INK}" stroke="{INK}" stroke-width="38"/><path d="{b}" fill="{INK}" stroke="{INK}" stroke-width="30"/><path d="{b}" fill="{SUN[0]}"/></g>'
    if tag: t = text('cozy era. chaos mode.', 'Right', 42, 268, 640, 3); o += f'<path d="{t}" transform="rotate(-6 268 640)" fill="{CREAM}" stroke="{INK}" stroke-width="12" stroke-linejoin="round" paint-order="stroke"/>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-128 -96 1292 850" role="img" aria-label="{NAME}">{o}</svg>'
def mark():
    n = text('’74', 'Shrik', 104, 100, 162)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" role="img" aria-label="{NAME}"><clipPath id="q"><rect width="200" height="200" rx="46"/></clipPath><clipPath id="c"><circle cx="100" cy="104" r="76"/></clipPath><g clip-path="url(#q)"><path fill="{INK}" d="M0 0h200v200H0z"/><g clip-path="url(#c)">' + ''.join(f'<path fill="{c}" d="M0 {y}h200v100H0z"/>' for c, y in zip(SUN, (20, 96, 122, 148))) + f'</g><g fill="none" stroke-width="7.4"><path d="M-8 74C60 70 90 50 134 36" stroke="{SUN[2]}"/><path d="M-10 67C58 63 88 43 132 29" stroke="{CREAM}"/></g><path d="{JET}" transform="translate(158 24) rotate(-18) scale(.78)" fill="{CREAM}" stroke="{INK}" stroke-width="6" paint-order="stroke"/><path d="{n}" fill="{CREAM}" stroke="{INK}" stroke-width="17" stroke-linejoin="round" paint-order="stroke"/></g></svg>'
for n, s in (('title', logo(True, False)), ('title-tag', logo(True, True)), ('mark', mark())): open(f'{OUT}{n}.svg', 'w').write(s); print(n, len(s))
