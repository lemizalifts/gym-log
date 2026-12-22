# Export every accepted card piece from the Card Lab build (CARD_EXPORT markers) into fragments for the app.
# Writes /tmp/exp/page.html (all fragments + all CSS, for the CSS pruning step) and /tmp/exp/frags.json.
import json, re
from bs4 import BeautifulSoup

S = open('/home/user/cardlab5/export.html').read()
soup = BeautifulSoup(S, 'html.parser')
TYPES = ['power', 'pump', 'grind', 'engine', 'iron', 'body']          # MP_TYPES order: A..F
YES = json.load(open('/mnt/project-files/App motion/_working/card-lab/vault-plan/yes.json'))

# kind, name for each accepted code (decided picks; the rest go in as "reference" so nothing is lost)
K = {
 'CL165': ('base', 'Final card front, colours final'),
 'CL140': ('misprint', 'Ink starved'), 'CL141': ('misprint', 'Inverted plate'), 'CL142': ('misprint', 'Dropped plate'),
 'CL144': ('misprint', 'Hostile overprint'), 'CL145': ('misprint', 'Pied type'), 'CL148': ('misprint', 'Black ink'),
 'CL149': ('misprint', 'Splice'), 'CL176': ('misprint', 'Struck proof'), 'CL177': ('misprint', 'Press notes'),
 'CL186': ('misprint', 'Off register'), 'CL196': ('misprint', 'Colour bleed'), 'CL200': ('misprint', 'Pencil (whole card)'),
 'CL167': ('wear', 'Coffee'), 'CL169': ('wear', 'Burn'),
 'CL213': ('wear', 'Knurl mark'), 'CL214': ('wear', 'Gym bag'), 'CL215': ('wear', 'Dusty'),
 'CL218': ('wear', 'Night owl'), 'CL219': ('wear', 'Chalk hands'),
 'CL157': ('effect', 'Rest-pause'), 'CL172': ('effect', 'Superset'), 'CL95': ('effect', 'Drop set'),
 'CL138': ('back', 'Card back'), 'CL139': ('binder', 'Binder text'), 'CL1': ('binder', 'Binder'),
}
ACC = {c: list(v) for c, v in YES.items()}
ACC.update({'CL196': list('ABCDEF'), 'CL200': ['*'], 'CL213': ['3'], 'CL214': ['2'], 'CL215': ['3'], 'CL218': ['3'], 'CL219': ['3']})
SKIP = {'CL189', 'CL190', 'CL191', 'CL185', 'CL163', 'CL162'}   # words only, superseded, or folded into the final card (CL165 / label CSS)

def key(c):
    k = c.get('data-o')
    if not k:
        v = c.select_one('.vd'); k = (v.get('data-code') or '').split('~')[-1] if v else ''
    return k

frags, css = [], []
for code, picks in sorted(ACC.items(), key=lambda kv: int(kv[0][2:])):
    if code in SKIP: continue
    sec = soup.find('section', attrs={'data-code': code})
    if not sec: print('no section', code); continue
    for st in sec.find_all('style'): css.append(st.text)
    title = sec.find('h3').get_text(' ', strip=True) if sec.find('h3') else ''
    kind, name = K.get(code, ('reference', title or code))
    for c in sec.select('.wvc'):
        k = key(c)
        ok = '*' in picks or k in picks or (any(p.isdigit() and k.startswith(p + '-') for p in picks)) or (picks == [''] and True)
        if not ok: continue
        parts = [str(ch) for ch in c.children if getattr(ch, 'name', None) and not set(ch.get('class') or []) & {'sty', 'vd', 'cap'}]
        html = ''.join(parts)
        t = None
        m = re.match(r'^(?:\d-)?([A-F])$', k)
        if kind in ('misprint', 'wear') and m: t = TYPES['ABCDEF'.index(m.group(1))]
        if code == 'CL165': t = {'PW': 'power', 'PU': 'pump', 'GR': 'grind', 'EN': 'engine', 'IR': 'iron', 'BO': 'body'}[k]
        if code == 'CL200':
            t = {'PW': 'power', 'PU': 'pump', 'GR': 'grind', 'EN': 'engine', 'IR': 'iron', 'BO': 'body'}[k[1:3]]
        frags.append(dict(id=f'{code}~{k}', code=code, key=k, kind=kind, name=name, type=t, html=html,
                          iframes=[i.get('src') for i in c.find_all('iframe')]))
# rarity borders: add the five other materials of the base card so their CSS is kept
base = [f for f in frags if f['code'] == 'CL165']
extra = []
for f in base:
    for rc, rn in (('rt', 'Tone line'), ('rs', 'Silver'), ('rh', 'Holo'), ('rg', 'Gold'), ('rb', 'Black prism')):
        extra.append(dict(f, id=f['id'] + '~' + rc, html=f['html'].replace('fin136rp', 'fin136' + rc, 1).replace('data-rarity="Paper"', f'data-rarity="{rn}"')))
head_css = ''.join(s.text for s in soup.head.find_all('style'))
page = ('<!doctype html><html><head><meta charset="utf-8"><style>' + head_css + '</style><style>' + '\n'.join(dict.fromkeys(css)) + '</style></head><body>'
        + ''.join(f'<div class="gcard" data-id="{f["id"]}"><section class="it"><div class="wvc">{f["html"]}</div></section></div>' for f in frags + extra) + '</body></html>')
open('/home/user/cardlab5/exp_page.html', 'w').write(page)
json.dump(frags, open('/tmp/exp/frags.json', 'w'))
from collections import Counter
print(len(frags), Counter(f['kind'] for f in frags), len(page))
