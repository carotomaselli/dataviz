# Ergänzt Moderniz (nur Grossbuchstaben) um Umlaute und Akzente – gezeichnet aus den eigenen Formen der Schrift
import sys
from fontTools.ttLib import TTFont
from fontTools.pens.t2CharStringPen import T2CharStringPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
src, out = sys.argv[1], sys.argv[2]
f = TTFont(src); gs = f.getGlyphSet(); cmap = f.getBestCmap(); cff = f['CFF '].cff; top = cff[cff.fontNames[0]]
cs = top.CharStrings; hmtx = f['hmtx']
def bounds(n):
    bp = BoundsPen(gs); gs[n].draw(bp); return bp.bounds
gname = lambda ch: cmap[ord(ch)]
capH = bounds(gname('H'))[3]
pb = bounds(gname('.')); dotW = pb[2] - pb[0]; dotH = pb[3] - pb[1]
stem = dotW * 0.9
def draw_base(pen, base): gs[base].draw(pen)
def dieresis(pen, cx):
    gap = dotW * 0.55; y = capH + dotH * 1.05
    for dx in (-gap - dotW / 2, gap + dotW / 2):
        tp = TransformPen(pen, (0.9, 0, 0, 0.9, cx + dx - (pb[0] + dotW / 2) * 0.9, y - pb[1] * 0.9)); gs[gname('.')].draw(tp)
def bar(pen, cx, slope):   # Akut (+1) / Gravis (-1): schräger Balken
    y0 = capH + dotH * 0.7; h = dotH * 1.2; w = stem
    xs = cx - slope * h * 0.35
    pts = [(xs - w / 2, y0), (xs + w / 2, y0), (xs + w / 2 + slope * h * 0.7, y0 + h), (xs - w / 2 + slope * h * 0.7, y0 + h)]
    if slope < 0: pts = pts[::-1]
    pen.moveTo(pts[0]); [pen.lineTo(p) for p in pts[1:]]; pen.closePath()
def circ(pen, cx):
    y0 = capH + dotH * 0.7; h = dotH * 1.0; w = stem; a = dotW * 1.1
    pts = [(cx - a - w / 2, y0), (cx - a + w / 2, y0), (cx, y0 + h * 0.55), (cx + a - w / 2, y0), (cx + a + w / 2, y0), (cx + w / 2, y0 + h), (cx - w / 2, y0 + h)]
    pen.moveTo(pts[0]); [pen.lineTo(p) for p in pts[1:]]; pen.closePath()
def cedilla(pen, cx):
    cb = bounds(gname(','))
    tp = TransformPen(pen, (0.85, 0, 0, 0.85, cx - (cb[0] + cb[2]) / 2 * 0.85, -cb[1] * 0.85 - (cb[3] - cb[1]) * 0.85 + dotH * 0.35)); gs[gname(',')].draw(tp)
MARK = {'¨': dieresis, '´': lambda p, c: bar(p, c, 1), '`': lambda p, c: bar(p, c, -1), '^': circ, '¸': cedilla}
TABLE = {'Ä': 'A¨', 'Ö': 'O¨', 'Ü': 'U¨', 'Ë': 'E¨', 'Ï': 'I¨', 'É': 'E´', 'È': 'E`', 'Ê': 'E^', 'À': 'A`', 'Â': 'A^', 'Á': 'A´',
         'Ò': 'O`', 'Ó': 'O´', 'Ô': 'O^', 'Ù': 'U`', 'Ú': 'U´', 'Û': 'U^', 'Ì': 'I`', 'Í': 'I´', 'Î': 'I^', 'Ç': 'C¸'}
order = f.getGlyphOrder(); new = {}
for up, (base, mk) in TABLE.items():
    bn = gname(base); b = bounds(bn); cx = (b[0] + b[2]) / 2
    pen = T2CharStringPen(hmtx[bn][0], gs); draw_base(pen, bn); MARK[mk](pen, cx)
    c = pen.getCharString(private=top.Private, globalSubrs=cff.GlobalSubrs)
    name = 'uni%04X' % ord(up); CS = top.CharStrings
    if CS.charStringsAreIndexed: CS.charStrings[name] = len(CS.charStringsIndex); CS.charStringsIndex.append(c)
    else: CS.charStrings[name] = c
    hmtx[name] = hmtx[bn]; order.append(name); new[up] = name
    if name not in top.charset: top.charset.append(name)
f.setGlyphOrder(order)
for t in f['cmap'].tables:
    if t.isUnicode():
        for up, n in new.items(): t.cmap[ord(up)] = n; t.cmap[ord(up.lower())] = n
f.flavor = 'woff2'; f.save(out)
print('ok', len(new), 'capH', capH)
