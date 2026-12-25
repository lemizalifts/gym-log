# The card back (CL138 K, Kyle's pick; one per type): the type's art, a knurled steel band and the ink paw seal.
# The lab drew it live from SVG parts on the lab page, and the export left those parts behind, so the back was empty here.
# The back never changes with the session, so each type is stored as one finished picture: cards/img/back_<type>.webp.
# Needs the lab files from the card backup (backup-20-dec-2150): run "python3 tools/cards/backs.py <folder of the unpacked backup>".
import os, subprocess, sys, tempfile
from PIL import Image
TYPES = ['power', 'pump', 'grind', 'engine', 'iron', 'body']
def build(app, root='/'):
    cl, img = os.path.join(root, 'tmp/cl'), os.path.join(root, 'home/user/cardlab5/img')
    src = open(cl + '/wave38_back.py').read().split('def bk138')[0].replace('/tmp/cl/back132_logos.json', cl + '/back132_logos.json')
    g = {}; exec(src, g)
    with tempfile.TemporaryDirectory() as d:
        svg = ''.join(f'<svg id="{t}" viewBox="0 0 200 300" style="display:block;width:400px;height:600px"><use href="#back138-K-{t}"/></svg>' for t in TYPES)
        open(d + '/p.html', 'w').write('<!doctype html><meta charset="utf-8"><body style="margin:0;background:transparent">' + (g['DEFS138'] + svg).replace('href="img/', f'href="file://{img}/'))
        open(d + '/s.js', 'w').write('const { chromium } = require("playwright"); (async () => { const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 400, height: 3600 }, deviceScaleFactor: 2 });'
            ' await p.goto("file://" + process.argv[2] + "/p.html"); await p.waitForTimeout(500);'
            ' for (const t of process.argv.slice(3)) await p.locator("#" + t).screenshot({ path: process.argv[2] + "/" + t + ".png", omitBackground: true }); await b.close(); })();')
        subprocess.run(['node', d + '/s.js', d, *TYPES], check=True)
        for t in TYPES: Image.open(f'{d}/{t}.png').save(f'{app}/img/back_{t}.webp', quality=84, method=6)
    return [{'id': f'CL138~{L}', 'code': 'CL138', 'key': L, 'kind': 'back', 'name': 'Card back', 'type': t,
             'html': f'<img class="gback" src="cards/img/back_{t}.webp" alt="Card back" style="display:block;width:100%;aspect-ratio:2/3">'} for L, t in zip('ABCDEF', TYPES)]
if __name__ == '__main__':
    import json
    app = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'cards')); f = app + '/pieces.json'; d = json.load(open(f))
    i = next(i for i, p in enumerate(d['pieces']) if p['code'] == 'CL138'); d['pieces'] = [p for p in d['pieces'] if p['code'] != 'CL138']; d['pieces'][i:i] = build(app, sys.argv[1])
    json.dump(d, open(f, 'w'), separators=(',', ':'))
