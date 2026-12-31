"""(The old name and mark, kept for the drawing: logo74.py makes those in use now.)
The game's mark: a peak with a road up it, before a sun of rings; and its name, drawn out as shapes so that no font is needed.
  python scripts/ui/logo.py <Caprasimo-Regular.ttf> public/assets/ui        (needs fonttools; the font is under the SIL Open Font Licence)"""
import sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
F, OUT = TTFont(sys.argv[1]), sys.argv[2]
G, C, U = F.getGlyphSet(), F.getBestCmap(), F['head'].unitsPerEm


def words(t, x, y, size, anchor='start', gap=0):
    k = size / U; wd = sum(G[C[ord(c)]].width * k + gap for c in t) - gap; x -= {'start': 0, 'middle': wd / 2, 'end': wd}[anchor]; o = []
    for c in t:
        g = G[C[ord(c)]]; pen = SVGPathPen(G, ntos=lambda v: f'{v:.1f}'.rstrip('0').rstrip('.')); g.draw(TransformPen(pen, (k, 0, 0, -k, x, y))); o.append(pen.getCommands()); x += g.width * k + gap
    return ''.join(o), wd


# the mark, 200 x 200
MARK = '''<clipPath id="k"><circle cx="100" cy="100" r="92"/></clipPath><circle cx="100" cy="100" r="98" fill="#2a1a14"/><g clip-path="url(#k)"><path fill="#f1e0b9" d="M0 0h200v200H0z"/>
<circle cx="112" cy="104" r="76" fill="#e0a43a"/><circle cx="112" cy="104" r="65" fill="#f1e0b9"/><circle cx="112" cy="104" r="60" fill="#d9692a"/><circle cx="112" cy="104" r="49" fill="#f1e0b9"/><circle cx="112" cy="104" r="44" fill="#a63c22"/>
<path fill="#7c2c1c" d="M120 140l34-42 14 15 40-28v90h-90z"/><path fill="#2a1a14" d="M-6 160L44 88l13 14 27-52 22 38 9-8 52 84v40H-6z"/>
<path fill="#f1e0b9" d="M84 50l22 38-9 2-6-9-7 8-9-8-5-2z"/><path fill="none" stroke="#e0a43a" stroke-linecap="round" stroke-linejoin="round" d="M84 104l-14 9" stroke-width="3.4"/><path fill="none" stroke="#e0a43a" stroke-linecap="round" stroke-linejoin="round" d="M70 113l42 11" stroke-width="4.6"/><path fill="none" stroke="#e0a43a" stroke-linecap="round" stroke-linejoin="round" d="M112 124l-58 17" stroke-width="6.4"/><path fill="none" stroke="#e0a43a" stroke-linecap="round" d="M54 141c30 9 72 12 66 58" stroke-width="10"/></g>'''
svg = lambda w, h, b, t: f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" role="img" aria-label="{t}">{b}</svg>'
NAME = 'Long Way to Alderwick'
open(f'{OUT}/mark.svg', 'w').write(svg(200, 200, MARK, NAME))
# the title: three stripes that run into the big word
big, bw = words('Alderwick', 0, 168, 150); small, sw = words('Long Way to', 6, 44, 47)
def title(face, line):
    s = ''.join(f'<path fill="{c}" d="M{sw + 20:.0f} {12 + i * 12}h{bw - sw - 24:.0f}v8H{sw + 20:.0f}z"/>' for i, c in enumerate(('#e0a43a', '#d9692a', '#a63c22')))
    sh = f'<path fill="{line}" transform="translate(5 6)" d="{big}"/>' if line else ''
    return svg(round(bw + 8), 182, f'<path fill="{face}" d="{small}"/>{s}{sh}<path fill="{face}" d="{big}"/>', NAME)
open(f'{OUT}/title.svg', 'w').write(title('#f1e0b9', '#a63c22')); open(f'{OUT}/title-dark.svg', 'w').write(title('#2a1a14', None))
