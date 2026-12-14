# Cuts the web font out of Google Sans Flex (OFL): German and English letters, weight 100 to 1000, optical size.
# python tools/font.py src/assets/voila-flex.woff2 "(16,144)"   (needs fonttools, brotli)
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset
src='/home/ai/voila-speech/store-listing/assets/GoogleSansFlex-latin.woff2'
f=TTFont(src)
for a in f['fvar'].axes: print(a.axisTag,a.minValue,a.defaultValue,a.maxValue)
import sys
out=sys.argv[1]
o=subset.Options(); o.flavor='woff2'; o.layout_features=['kern','liga','calt','ccmp','mark','locl','tnum']; o.hinting=False
s=subset.Subsetter(o); s.populate(unicodes=list(range(0x20,0x7f))+[0xa0,0xa9,0xab,0xbb,0xc0,0xc4,0xc9,0xd6,0xdc,0xdf,0xe0,0xe1,0xe4,0xe7,0xe8,0xe9,0xea,0xf1,0xf6,0xfc,0x2013,0x2014,0x2018,0x2019,0x201a,0x201c,0x201d,0x201e,0x2026,0x20ac,0xad])
s.subset(f); f.flavor=None; f=instancer.instantiateVariableFont(f,{'opsz':eval(sys.argv[2]),'ROND':60,'wght':(100,1000)}); f.flavor='woff2'; f.save(out)
