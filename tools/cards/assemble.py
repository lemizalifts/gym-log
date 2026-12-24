# Build gym-log/cards/ from the exported pieces: pieces.json (templates), cards.css, images, effect pages, SVG filter defs.
import json, os, re, shutil
from bs4 import BeautifulSoup
LAB = '/home/user/cardlab5'; APP = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'cards'))
for _d in ('img', 'fx', 'art'):
    if os.path.exists(APP + '/' + _d): shutil.rmtree(APP + '/' + _d)
for _d in ('img', 'fx', 'art'): os.makedirs(APP + '/' + _d, exist_ok=True)
frags = json.load(open('/tmp/exp/frags.json')); assets = json.load(open('/tmp/exp/assets.json'))
arts = json.load(open('/tmp/exp/arts.json'))
# The base art Kyle decided per type (Base Art Lab, 22 Dec 10:47-10:49, and Card Lab 2 CL234, 10:16, and CL236, CL237, 15:51, CL247, 20:30, and CL249, 21:06): 8 to 11 per type.
# Any art not listed here is left out of cards/. IR250 and IR251 come from the CL234 round (image model, then 200 shapes).
# BO14 came out on 22 Dec when BO205 went in (11 per type): its face is cut off and dark on the card. Its file is kept in the card thread's notes.
DECIDED = {
    'power': ['PW12a', 'PW45', 'PW64', 'PW67', 'PW77', 'PW81', 'PW82', 'PW98', 'PW101', 'PW121', 'PW123'],
    'pump': ['PU02', 'PU61', 'PU97', 'PU101', 'PU113', 'PU130', 'PU147', 'PU211'],
    'grind': ['GR81', 'GR88', 'GR112', 'GR130', 'GR141', 'GR164', 'GR184', 'GR197'],
    'engine': ['EN17', 'EN41', 'EN45', 'EN58', 'EN85', 'EN86', 'EN93', 'EN107', 'EN124'],
    'iron': ['IR64', 'IR110', 'IR163', 'IR218', 'IR231', 'IR235', 'IR237', 'IR241', 'IR250', 'IR251'],
    'body': ['BO04', 'BO10', 'BO64', 'BO68', 'BO77', 'BO83', 'BO102', 'BO142', 'BO180', 'BO184', 'BO205'],
}
NEW_ART = '/tmp/rw234/art'   # finished 512 x 704 webp files of arts made after the lab export
keep = {c for cs in DECIDED.values() for c in cs}
arts = {c: f for c, f in arts.items() if c in keep} | {c: None for c in keep if c not in arts}

def tmpl(h):
    h = h.replace('img/§ART§.webp', 'cards/art/{{art}}.webp')
    for k in ('NAME', 'SESSION', 'SERIAL'): h = h.replace(f'§{k}§', '{{' + k.lower() + '}}')
    h = re.sub(r'§M(\d)([NV])§', lambda m: '{{m' + m.group(1) + m.group(2).lower() + '}}', h)
    h = re.sub(r'§N(\d)([KV])§', lambda m: '{{n' + m.group(1) + m.group(2).lower() + '}}', h)
    h = h.replace('17 Dec 2026', '{{date}}')
    h = re.sub(r'alt="Level \d" class="fin161ch" src="img/chalk161_\d\.webp"', 'alt="Level {{level}}" class="fin161ch" src="img/chalk161_{{level}}.webp"', h)
    h = re.sub(r'img/chalk161_\d\.webp" alt="Level \d"', 'img/chalk161_{{level}}.webp" alt="Level {{level}}"', h)
    h = re.sub(r'<span aria-label="Block \d+, week \d+ of \d+" class="fin136bw">.*?</em></span>', '{{bw}}', h)
    h = re.sub(r'<span class="fin136bw" aria-label="Block \d+, week \d+ of \d+">.*?</em></span>', '{{bw}}', h)
    h = re.sub(r'<div class="mods mc n\d">.*?</div>', '{{mods}}', h)
    h = re.sub(r'(src|data-poster)="(img|fx)/', r'\1="cards/\2/', h)
    h = re.sub(r'url\((["\']?)img/', r'url(\1cards/img/', h)
    return h

pieces = []
for f in frags:
    if f['code'] == 'CL200' and f['key'][1:] not in keep: continue   # no pencil drawing of an art Kyle dropped
    if f['code'] == 'CL138': continue   # the card back: backs.py below
    h = tmpl(f['html']); x = {k: f[k] for k in ('id', 'code', 'key', 'kind', 'name', 'type')} | {'html': h}
    if f['code'] == 'CL200': x['fixedText'] = True   # the pencil card is a drawing of the lab sample card, text and all
    elif f['kind'] in ('base', 'misprint', 'wear') and not all('{{' + k + '}}' in h for k in ('name', 'm1n', 'n1v')): x['fixedText'] = True
    pieces.append(x)

# CL208 B Raindrops (decided 21 Dec 12:16): the water bends the whole card, so the lab made it as finished pictures of the
# sample cards (/tmp/wat184/wet3.py). Stored as pictures until the bend runs live on a real card.
from PIL import Image as _I
for i, t in enumerate(['power', 'pump', 'grind', 'engine', 'iron', 'body']):
    L = 'ABCDEF'[i]; _I.open(f'/tmp/wat184/w3B_{L}.png').save(f'{APP}/img/wr208B_{t}.webp', quality=86)
    pieces.append({'id': f'CL208~B{L}', 'code': 'CL208', 'key': 'B' + L, 'kind': 'wear', 'name': 'Raindrops (water)', 'type': t, 'fixedText': True,
                   'html': f'<div class="wv fin136 gbaked" style="aspect-ratio:2/3;background:none"><img src="cards/img/wr208B_{t}.webp" alt="" style="width:100%;height:100%;object-fit:contain;display:block"></div>'})

# CL244 B Early bird and CL246 Doodled, decided 22 Dec 20:12-20:13: the live card with frost over it, and the live card with
# wax scribbles on the art ({{doodle}}: card.js puts pirate, alien or pencil there, placed for that art).
import sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import backs, doodles, early
pieces += backs.build(APP)
early.build(APP); DOODLES = doodles.build(APP, keep)
for L, k, t in zip('ABCDEF', ['PW', 'PU', 'GR', 'EN', 'IR', 'BO'], ['power', 'pump', 'grind', 'engine', 'iron', 'body']):
    card = next(p['html'] for p in pieces if p['id'] == 'CL165~' + k)
    pieces.append({'id': f'CL244~{L}', 'code': 'CL244', 'key': L, 'kind': 'wear', 'name': 'Early bird', 'type': t,
                   'html': f'<div class="mp137one"><div class="wr167w"><div class="wr167c">{card}</div><img alt="" class="wr167o" src="cards/img/wr244_{t}.webp" style="mix-blend-mode:normal"/></div></div>'})
    mis = card.replace('fin136rp', 'fin136rp mp137 mp246', 1).replace('<div class="tb">', '{{doodle}}<div class="tb">', 1).replace('<div class="fin136bot">', '<div class="mp137lb"><span>Misprint · Doodled</span></div><div class="fin136bot">', 1)
    pieces.append({'id': f'CL246~{L}', 'code': 'CL246', 'key': L, 'kind': 'misprint', 'name': 'Doodled', 'type': t, 'html': f'<div class="mp137one">{mis}</div>'})

# Pieces decided after the lab export, built in Card Lab 2 (/tmp/lab2/site/fx): their pages are copied as they are.
FX2 = '/tmp/lab2/site/fx'
# CL222 C Deep end (Lengthened partials), decided 21 Dec 19:50: the card sinks into deep water and the LP badge forms.
pieces.append({'id': 'CL222~C', 'code': 'CL222', 'key': 'C', 'kind': 'effect', 'name': 'Deep end', 'type': None,
               'html': '<iframe class="vfx" src="cards/fx/flood9.html?a=card_fin_LP.webp&amp;v=3&amp;bx=342&amp;by=367&amp;bw=30" title="Deep end"></iframe>'})
# CL233 C binder idle, decided 21 Dec 23:22: one band of light crosses the page, each card lifts as it passes.
pieces.append({'id': 'CL233~C', 'code': 'CL233', 'key': 'C', 'kind': 'binder', 'name': 'Binder idle', 'type': None,
               'html': '<iframe class="vfx" src="cards/fx/binder.html?v=6" title="Binder idle"></iframe>'})

# SVG filters the pieces use (defined once on the lab page, outside the items)
S = open(LAB + '/export.html').read(); soup = BeautifulSoup(S, 'html.parser')
ids = sorted({u[1:] for u in assets if u.startswith('#')} | set(re.findall(r'url\(#([\w-]+)\)', open('/tmp/exp/cards.css').read()))
                 | {i for p in pieces for i in re.findall(r'url\(#([\w-]+)\)', p['html'])})
defs, seen = [], set()
for i in ids:
    el = soup.find(id=i)
    if not el: continue
    svg = el.find_parent('svg')
    inside_piece = any(f'id="{i}"' in p['html'] for p in pieces)
    if inside_piece or svg is None or id(svg) in seen: continue
    seen.add(id(svg)); defs.append(str(svg))
missing_ids = [i for i in ids if not soup.find(id=i)]

# files
need = set()
for u in assets:
    if (m := re.match(r'img/(?:pen198|pc200a|pc200b)_(\w+)\.webp', u)) and m.group(1) not in keep: continue
    if u.startswith('#'): continue
    need.add(u.split('?')[0].split('#')[0])
for p in pieces:
    for m in re.findall(r'(?:src|data-poster)="cards/((?:img|fx)/[^"?#]+)', p['html']): need.add(m)
fxq = [u for u in assets if u.startswith('fx/')]
for u in fxq:
    a = re.search(r'[?&]a=([^&]+)', u)
    if a: need.add('fx/' + a.group(1))
need |= {f'img/mod_{m}.png' for m in ('RP', 'DS', 'SS', 'BFR', 'LP', 'SH', 'PS', 'TS', 'WG')}
need |= {f'img/chalk161_{n}.webp' for n in range(1, 6)}
copied, gone = 0, []
for n in sorted(need):
    s = os.path.join(LAB, n)
    if not os.path.exists(s): gone.append(n); continue
    d = os.path.join(APP, n); os.makedirs(os.path.dirname(d), exist_ok=True); shutil.copy(s, d); copied += 1
for n in ['flood9.html', 'card_fin_LP.webp', 'binder.html'] + ['bnd/' + f for f in sorted(os.listdir(FX2 + '/bnd'))]:
    d = os.path.join(APP, 'fx', n); os.makedirs(os.path.dirname(d), exist_ok=True); shutil.copy(os.path.join(FX2, n), d); copied += 1
import fxpics; fxpics.limit(APP)   # the effect pages open only the card pictures in cards/fx
# liked arts, by art code
for c, f in arts.items():
    src = f and os.path.join(LAB, 'img', f + '.webp')
    if src and os.path.exists(src): shutil.copy(src, f'{APP}/art/{c}.webp'); continue
    if os.path.exists(f'{NEW_ART}/{c}.webp'): shutil.copy(f'{NEW_ART}/{c}.webp', f'{APP}/art/{c}.webp'); continue
    z = [x for x in (f'/tmp/zipwork/cards/{d}/{c}_{v}.png' for d in os.listdir('/tmp/zipwork/cards') for v in (200, 100)) if os.path.exists(x)]
    if z:
        from PIL import Image
        Image.open(z[0]).convert('RGB').save(f'{APP}/art/{c}.webp', quality=88); continue
    gone.append('art ' + c)
css = open('/tmp/exp/cards.css').read()
open(APP + '/cards.css', 'w').write('/* Card pieces Kyle accepted in the Card Lab, scoped under .gcard. Made by the card thread from the lab build; not loaded by the app yet. */\n' + css + '\n/* the lab wrapped each card in a review tile; in the app the card stands alone */\n.gcard .it,.gcard .wvc{background:none!important;border:0!important;box-shadow:none!important;padding:0!important;margin:0!important;border-radius:0!important;min-height:0!important}\n'
    '/* CL246 doodles: wax scribbles over the picture, under the type tab and the misprint label */\n.gcard .dd246{position:absolute;inset:0;overflow:hidden;border-radius:inherit;pointer-events:none}\n.gcard .dd246 img{position:absolute;max-width:none;object-fit:fill}\n'
    '/* the band lies on the foot of the picture here: at the top, as on the other misprints, it would hide the hat, hair and antennae */\n.gcard .mp246 .mp137lb{margin-top:auto!important}\n.gcard .wv.fin136.mp246 .fin136bot{margin-top:0!important}\n')
json.dump({'note': 'Every card piece Kyle accepted in the Card Lab (cards, misprints, wears, effects, back, binder, and older picks as reference). '
                   'Hidden: nothing in the app loads this yet. {{x}} marks are filled from the locked session data at card time.',
           'defs': ''.join(defs), 'arts': sorted(c for c in arts if os.path.exists(f'{APP}/art/{c}.webp')), 'doodles': DOODLES, 'pieces': pieces},
          open(APP + '/pieces.json', 'w'), separators=(',', ':'))
left = sorted({m for p in pieces for m in re.findall(r'§\w+§', p['html'])})
print('pieces', len(pieces), 'files', copied, 'missing', gone[:20], 'defs', len(defs), 'missing ids', missing_ids[:10], 'markers left', left[:10])
tot = sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(APP) for f in fs)
print('size MB', round(tot / 1e6, 2))
