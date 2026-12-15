# Cuts the web fonts out of Google Sans Flex (OFL), weight 100 to 1000 (needs fonttools, brotli):
#   python tools/font.py <folder with GoogleSansFlex-latin.woff2 and GoogleSansFlex-latin-ext.woff2>
# voila-flex: German and English, with optical sizes. voila-flex-more-1/-2: the other Latin letters, for the language wall
# and the pages in other languages. Vietnamese is missing in the source and uses the system font.
import json
import re
import sys
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

OUT = "src/assets/"
MAIN = set(range(0x20, 0x7F)) | {ord(c) for c in " ©«»ÀÄÉÖÜßàáäçèéêñöü–—‘’‚“”„…€­"}


def cut(source, name, chars, opsz):
    f = TTFont(source)
    o = subset.Options()
    o.layout_features = ["kern", "liga", "calt", "ccmp", "mark", "locl", "tnum"]
    o.hinting = False
    s = subset.Subsetter(o)
    s.populate(unicodes=sorted(chars & set(f.getBestCmap())))
    s.subset(f)
    f.flavor = None
    f = instancer.instantiateVariableFont(f, {"opsz": opsz, "ROND": 60, "wght": (100, 1000)})
    f.flavor = "woff2"
    f.save(OUT + name)
    print(name, "unicode-range:", ",".join("U+%04X" % c for c in sorted(f.getBestCmap())))


src = sys.argv[1] + "/GoogleSansFlex-latin"
texts = [json.load(open(f"src/i18n/{n}.json")) for n in ("app", "page")]
wall = {ord(c) for t in texts for code, x in t.items() if code != "vi" for c in json.dumps(x, ensure_ascii=False)} - MAIN
cut(src + ".woff2", "voila-flex.woff2", MAIN, (16, 144))
cut(src + ".woff2", "voila-flex-more-1.woff2", {c for c in wall if 0xA0 <= c <= 0xFF or c == 0x131}, 60)
cut(src + "-ext.woff2", "voila-flex-more-2.woff2", {c for c in wall if 0x100 <= c <= 0x2FF and c != 0x131 or 0x1E00 <= c <= 0x1EFF}, 60)

# the ranges go straight into the style sheet
css = open("src/styles.css").read()
for name in ("voila-flex-more-1", "voila-flex-more-2"):
    have = ",".join("U+%04X" % c for c in sorted(TTFont(f"{OUT}{name}.woff2").getBestCmap()) if c > 0xA0)
    css = re.sub(rf'({name}\.woff2"\).*?unicode-range: )[^;]*', rf"\g<1>{have}", css, flags=re.S)
open("src/styles.css", "w").write(css)
