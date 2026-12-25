# The effect pages take the picture of the card from the address ("?a=card_DS.webp"). Without a limit, a link to the live app could
# show any picture from any site there. limit() writes the list of card pictures (fx/pics.js) and makes each page ask it.
import os, re, sys
def limit(app):
    fx = app + '/fx'; pics = sorted(f for f in os.listdir(fx) if re.fullmatch(r'card_\w+\.webp', f))
    first = {'dsx': 'card_DS.webp', 'flood9': 'card_fin_LP.webp', 'ghost3d': 'card_fin_SS2.webp', 'rpx': 'card_pu.webp', 'veins': 'card_r1.webp'}
    open(fx + '/pics.js', 'w').write('// Made by tools/cards/fxpics.py: the only card pictures an effect page opens; any other name gives the page its own picture\n'
        "const cardPic = (a, own) => [" + ', '.join(f"'{f}'" for f in pics) + "].includes(a) ? a : a === 'own' && mine() || own;\n"
        "// ?a=own is the person's own card: the page of the app that opened this frame made it (GymCards.effectOn). A page from another site cannot be read here\n"
        "const mine = () => { try { const u = parent.GymCards.shot; return /^blob:/.test(u) ? u : ''; } catch (_) { return ''; } };\n")
    for n, own in first.items():
        assert own in pics, own
        f = f'{fx}/{n}.html'; s = open(f).read()
        s, k = re.subn(r"img\.src=(?:Q\.get\('a'\)\|\|'[\w.]+'|cardPic\(Q\.get\('a'\),'[\w.]+'\))", f"img.src=cardPic(Q.get('a'),'{own}')", s); assert k == 1, n
        s = re.sub(r"Q\.get\('b'\)\|\|('[^']+')", r'\1', s)   # nothing uses another badge picture
        if 'src="pics.js"' not in s: s = s.replace('<script', '<script src="pics.js"></script>\n<script', 1)
        left = re.findall(r"Q\.get\('\w+'\)\|\|'", s); assert not left, (n, left)
        open(f, 'w').write(s)
if __name__ == '__main__': limit(sys.argv[1])
