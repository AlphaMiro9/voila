# The buttons to this site for README files, with the letters as shapes, because pictures on GitHub cannot load fonts:
#   python tools/button.py <folder with the GoogleSansFlex-latin.woff2> <output.svg> "<large line>" "<small line>"
import re
import sys

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

folder, out, large, small = sys.argv[1:5]
src = f"{folder}/GoogleSansFlex-latin.woff2"


def line(text, weight, size, x, y):
    font = TTFont(src)
    axes = {a.axisTag: a.defaultValue for a in font["fvar"].axes}
    font = instancer.instantiateVariableFont(font, {**axes, "wght": weight})
    glyphs, cmap, scale = font.getGlyphSet(), font.getBestCmap(), size / font["head"].unitsPerEm
    pen = SVGPathPen(glyphs, ntos=lambda v: f"{v:.1f}".rstrip("0").rstrip("."))
    for c in text:
        g = glyphs[cmap[ord(c)]]
        g.draw(TransformPen(pen, (scale, 0, 0, -scale, x, y)))
        x += g.width * scale
    return pen.getCommands(), x


a, end_a = line(large, 750, 42, 112, 62)
b, end_b = line(small, 500, 23, 113, 92)
w = round(max(end_a, end_b) + 32)
icon = re.sub(r"<\?xml.*?\?>", "", open("public/icon.svg").read())
icon = re.sub(r"<svg[^>]*?viewBox=\"([^\"]+)\"[^>]*>", r'<svg x="20" y="19" width="76" height="76" viewBox="\1">', icon, count=1)
open(out, "w").write(f"""<svg width="{w}" height="114" viewBox="0 0 {w} 114" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="{large}. {small}.">
<rect x="1.5" y="1.5" width="{w - 3}" height="111" rx="20.5" fill="#1a0f0a" stroke="#ffb780" stroke-width="3"/>
{icon.strip()}
<path fill="#f6f8ff" d="{a}"/>
<path fill="#ffb780" d="{b}"/>
</svg>
""")
