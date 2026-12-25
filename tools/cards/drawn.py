"""The three misprints that are drawn as a whole card, with the person's own text in them (25 Dec 2026).
CL200 Pencil: cards/img/pen198_<art>.webp, two handwritings. CL262 Crayon Shift: six drawings with the sample writing taken out,
cards/img/crayon_<type>.webp. CL263 Plan print: cards/img/plan_<art>.webp. Their styles are in cards/cards.css (.pc200, .cr262, .pl263).
assemble.py calls build(); alone, this file puts them into cards/pieces.json again. Then run node tools/cards/split.js."""
import json, os, re

TYPES = ['power', 'pump', 'grind', 'engine', 'iron', 'body']
RING = '<i aria-hidden="true" class="fin136r"></i>'
FILTERS = {
    "cr262f": '<filter id="cr262f" x="-6%" y="-15%" width="112%" height="130%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="6" result="w"/><feDisplacementMap in="SourceGraphic" in2="w" scale="2" xChannelSelector="R" yChannelSelector="G" result="d"/><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 3 0 0 0 -.35" result="n"/><feComposite in="d" in2="n" operator="in"/></filter>',
    "pc200f": '<filter id="pc200f" x="-3%" y="-8%" width="106%" height="116%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".055" numOctaves="2" seed="4" result="w"/><feDisplacementMap in="SourceGraphic" in2="w" scale="2.2" xChannelSelector="R" yChannelSelector="G" result="d"/><feTurbulence type="fractalNoise" baseFrequency=".55 .8" numOctaves="2" seed="9"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.9 0 0 0 .02" result="n"/><feComposite in="d" in2="n" operator="in"/></filter>',
}
LINES = '<svg class="pc200l" viewBox="0 0 300 450" preserveAspectRatio="none" aria-hidden="true"><g class="g"><path d="M100 0L101 450M200 0L199 450M0 148L300 151M0 301L300 299"/></g><g class="f"><path d="M12 13L289 11.6M10 11L288 13.4M11.6 9L13 440M13.4 12L11.4 437M288.4 10L287 440M286.8 12L288.6 438M10 437L290 438.6M13 439.4L288 436.6"/><rect x="1.5" y="1.5" width="297" height="447" rx="16"/><rect x="2.6" y="2" width="295" height="446.4" rx="17"/></g></svg>'

def pencil(base):
    new = []
    for lt in 'AB':
        for L,t in zip('ABCDEF',TYPES):
            h=base[t]['html']
            h=h.replace('fin136rp ','fin136rp mp137 pc200c pc200'+lt.lower()+' ',1).replace('cards/art/{{art}}.webp','cards/img/pen198_{{art}}.webp')
            h=h.replace('<div class="fin136bot">','<div class="mp137lb"><span>Misprint · Concept sketch</span></div><div class="fin136bot">',1)
            h=h.replace(RING, RING+LINES, 1)
            new.append({'id':f'CL200~{lt}{L}','code':'CL200','key':lt+L,'kind':'misprint','name':'Pencil (whole card)','type':t,'html':'<div class="mp137one">'+h+'</div>'})
    return new

def crayon():
    new = []
    lt='<span class="fin136lt"><img alt="Level {{level}}" class="fin161ch" src="cards/img/chalk161_{{level}}.webp"/></span>'
    for L,t in zip('ABCDEF',TYPES):
        k=lambda tok,tag='i': f'<{tag} class="kid{" num" if tok[-1]=="v" or tag=="time" else ""}">{{{{{tok}}}}}</{tag}>'
        h=(f'<div class="mp137one"><div class="cr262 mp137" style="background-image:url(cards/img/crayon_{t}.webp)"><i class="kid role">{{{{role}}}}</i>{lt}'
          f'<div class="mp137lb"><span>Misprint · Crayon Shift</span></div><b class="kid nm">{{{{name}}}}</b><div class="ck">{{{{letters}}}}</div>'
          '<div class="mvs">'+''.join(f'<p>{k(f"m{i}n")}{k(f"m{i}v")}</p>' for i in(1,2,3))+'</div>'
          '<div class="sr">'+''.join(f'<span><b class="kid">{{{{n{i}k}}}}</b>{k(f"n{i}v")}</span>' for i in range(1,6))+'</div>'
          f'<div class="dt">{k("date","time")}<i class="kid num">wk {{{{week}}}}</i><i class="kid num">no. {{{{serial}}}}</i></div></div></div>')
        new.append({'id':f'CL262~{L}','code':'CL262','key':L,'kind':'misprint','name':'Crayon Shift','type':t,'html':h})
    return new

def plan(base):
    new = []
    names=['ART','NAME BAR','MODIFIERS','LIFT ROWS','MERIT']
    def svg(t):
        leg=''.join(f'<text x="26" y="{200+i*10.5}">{i+1}  {s}</text>' for i,s in enumerate(names))+f'<text x="26" y="252.5">DRG No. GN-{t[:2].upper()}-{{{{serial}}}}</text>'
        c=lambda n,x,y,ox,oy: f'<path d="M{x} {y}L{ox} {oy}"/><circle class="o" cx="{ox}" cy="{oy}" r="6"/><text x="{ox-2.1}" y="{oy+2.5}">{n}</text>'
        # the size of a real card, 63 x 88 mm; the numbered circles stand on the frame, never on a word
        return ('<svg class="pl263l" viewBox="0 0 300 450" preserveAspectRatio="none" aria-hidden="true"><path d="M150 6.5H222M150 3V10M222 3V10M150 6.5l6 -2v4zM222 6.5l-6 -2v4zM293.5 70V300M290 70H297M290 300H297M293.5 70l-2 6h4zM293.5 300l-2 -6h4z"/><rect x="171" y="2" width="32" height="9" fill="#10346a" stroke="none"/><text x="172" y="9">63 mm</text>'
          '<g transform="translate(296 201) rotate(-90)"><rect x="-1" y="-6.5" width="32" height="9" fill="#10346a" stroke="none"/><text x="0" y="0">88 mm</text></g>'
          f'<rect class="t" x="21" y="190" width="104" height="67"/>{leg}'+c(1,150,120,176,106)+c(2,14,293,7,276)+c(3,286,293,293,316)+c(4,14,352,7,334)+c(5,250,434,264,443.5)+'</svg>')
    for L,t in zip('ABCDEF',TYPES):
        h=base[t]['html'].replace('fin136rp ','fin136rp mp137 pl263 ',1).replace('cards/art/{{art}}.webp','cards/img/plan_{{art}}.webp')
        h=h.replace('<div class="fin136bot">','<div class="mp137lb"><span>Misprint · Plan print</span></div><div class="fin136bot">',1)
        h=h.replace(RING, RING+svg(t), 1)
        new.append({'id':f'CL263~{L}','code':'CL263','key':L,'kind':'misprint','name':'Plan print','type':t,'html':'<div class="mp137one">'+h+'</div>'})
    return new

def build(pieces, defs):
    """returns (pieces, defs) with these three looks in them, and no older form of them"""
    base = {p['type']: p for p in pieces if p['code'] == 'CL165'}; rest = [p for p in pieces if p['code'] not in ('CL200', 'CL262', 'CL263')]
    for name in FILTERS: defs = re.sub('<filter id="' + name + '".*?</filter>', '', defs, flags=re.S)
    k = defs.rindex('</defs>') if '</defs>' in defs else defs.rindex('</svg>')
    i = next(n for n, p in enumerate(rest) if p['kind'] == 'wear')
    return rest[:i] + pencil(base) + crayon() + plan(base) + rest[i:], defs[:k] + ''.join(FILTERS.values()) + defs[k:]


if __name__ == '__main__':
    F = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'cards', 'pieces.json')
    D = json.load(open(F)); D['pieces'], D['defs'] = build(D['pieces'], D['defs'])
    json.dump(D, open(F, 'w'), separators=(',', ':'))
