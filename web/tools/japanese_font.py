# Cuts web/fonts/noto-sans-jp-500.ttf, the Japanese the story and the main page are set in, out of Noto Sans JP:
# the characters of assets/letters.ttf, the game's own typeface, those of the main page's Japanese (lang="ja" in index.html), and those of
# the words of Extra's Cut Content (js/cut-words.js).
# Run it from the project's folder after changing that text, with the variable font from fonts.google.com/noto/specimen/Noto+Sans+JP, kept in data_bin/fonts:
#   python3 web/tools/japanese_font.py data_bin/fonts/NotoSansJP-VariableFont_wght.ttf
# It needs fontTools. The same source gives the same file, byte for byte.
import sys
from html.parser import HTMLParser
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

class Japanese(HTMLParser):
    """Collects the letters written in Japanese, beyond ASCII, which Inter draws."""
    VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}
    def __init__(self): super().__init__(); self.open, self.chars = [('', None)], set()  # the elements open, each with its language
    def handle_starttag(self, tag, attrs):
        if tag not in self.VOID: self.open.append((tag, dict(attrs).get('lang', self.open[-1][1])))
    def handle_endtag(self, tag):
        while len(self.open) > 1 and self.open.pop()[0] != tag: pass
    def handle_data(self, data):
        tag, lang = self.open[-1]
        if lang == 'ja' and tag not in ('script', 'style'): self.chars |= {ord(c) for c in data if ord(c) > 0x7f}

page = Japanese(); page.feed(Path('web/index.html').read_text(encoding='utf-8'))
cut = {ord(c) for c in Path('web/js/cut-words.js').read_text(encoding='utf-8') if ord(c) >= 0x3000}  # Inter draws the Latin letters
chars = set(TTFont('web/assets/letters.ttf').getBestCmap()) | page.chars | cut
font = TTFont(sys.argv[1], recalcTimestamp=False)
subsetter = subset.Subsetter(); subsetter.populate(unicodes=chars); subsetter.subset(font)
instantiateVariableFont(font, {'wght': 500}, inplace=True, updateFontNames=True)
dest = Path('web/fonts/noto-sans-jp-500.ttf'); font.save(dest)
made = TTFont(dest); assert not chars.difference(made.getBestCmap()), 'the source lacks some of the characters'
print(made['name'].getDebugName(4), len(made.getBestCmap()), 'characters,', dest.stat().st_size, 'bytes')
