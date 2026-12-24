# CL246 Doodled misprint (Kyle 22 Dec 20:13: pirate, alien and pencil kid all Yes, one of them at random on each card).
# Cuts the wax scribbles from the sheets (scrib246.py, then the Crayon Shift image model) into small images, and works out where
# each one sits on every art: the face and body points below are read by eye from a grid laid over each art on the finished card.
# Writes cards/img/doodle/*.webp and returns {art: {who: [[image, left, top, width, height, turn], ...]}} in percent of the card.
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
SHEETS, SHOTS = '/tmp/dd246/out', '/tmp/st'
CW, CH = 288, 314                      # one cell of a 1152 x 944 sheet
def F(cx, top, hw, eye, mouth, tilt=0, chest=None):      # a face from the front
    return dict(top=(cx, top), hw=hw, tilt=tilt, eyes=[(cx - .24 * hw, eye), (cx + .24 * hw, eye)], mouth=(cx, mouth, .62 * hw), ear=(cx + .54 * hw, eye), chest=chest or (cx, min(.55, mouth + .14)))
def G(top, hw, e1, e2, mouth, chest=None): return dict(top=top, hw=hw, tilt=0, eyes=[e1, e2], mouth=mouth, ear=(e2[0] + .11, e2[1]), chest=chest or (.5, .56))      # a face on a thing with no face
def S(top, hw, tilt, eye, ear, mouth, chest): return dict(top=top, hw=hw, tilt=tilt, eyes=[eye], ear=ear, mouth=mouth, chest=chest)          # a face from the side
M = {
 'PW98': dict(top=(.585, .125), hw=.25, tilt=0, eyes=[(.445, .222), (.575, .222)], mouth=(.49, .315, .2), ear=(.72, .23), chest=(.51, .5)),
 'PU02': dict(top=(.5, .125), hw=.23, tilt=0, eyes=[(.455, .172), (.548, .172)], mouth=(.502, .222, .14), ear=(.6, .17), chest=(.45, .43)),
 'GR197': S((.505, .188), .15, 14, (.535, .232), (.455, .235), (.53, .268, .075), (.3, .36)),
 'EN45': dict(top=(.565, .125), hw=.29, tilt=0, eyes=[(.505, .19), (.635, .19)], mouth=(.57, .285, .17), ear=(.74, .2), chest=(.5, .48)),
 'IR218': dict(top=(.553, .195), hw=.135, tilt=0, eyes=[(.53, .232), (.583, .232)], mouth=(.558, .272, .085), ear=(.61, .23), chest=(.555, .345)),
 'BO142': S((.59, .172), .235, 5, (.672, .228), (.55, .25), (.683, .283, .085), (.52, .48)),
 'BO180': S((.5, .125), .25, 3, (.565, .185), (.46, .2), (.595, .262, .1), (.47, .43)), 'BO184': dict(top=(.65, .235), hw=.32, tilt=0, eyes=[(.6, .36), (.76, .36)], mouth=(.68, .46, .18), ear=(.87, .36), chest=(.25, .45)),
 'BO04': F(.53, .125, .17, .165, .215, 0, (.53, .42)), 'BO10': F(.55, .12, .16, .155, .2, 0, (.5, .3)),
 'BO102': S((.47, .105), .38, -5, (.3, .27), (.55, .28), (.28, .385, .15), (.55, .54)), 'BO205': S((.49, .2), .25, 3, (.585, .285), (.44, .285), (.59, .37, .1), (.44, .47)),
 'BO64': F(.535, .125, .13, .155, .19, 0, (.53, .3)), 'BO68': F(.48, .15, .17, .185, .225, 0, (.5, .33)),
 'BO77': dict(top=(.53, .14), hw=.25, tilt=0, eyes=[(.45, .2), (.545, .2)], mouth=(.5, .29, .14), ear=(.64, .21), chest=(.6, .45)),
 'BO83': dict(top=(.5, .125), hw=.36, tilt=0, eyes=[(.345, .235), (.66, .235)], mouth=(.5, .43, .26), ear=(.8, .24), chest=(.5, .57)),
 'EN107': F(.53, .145, .26, .22, .31, 0, (.62, .46)), 'EN124': G((.52, .19), .3, (.32, .4), (.68, .4), (.5, .54, .24)), 'EN17': F(.5, .12, .28, .19, .29, 0, (.5, .5)),
 'EN41': F(.55, .12, .3, .175, .26, 0, (.5, .42)), 'EN58': F(.47, .115, .2, .15, .21, 0, (.5, .4)), 'EN85': dict(top=(.56, .15), hw=.36, tilt=8, eyes=[(.58, .35), (.82, .35)], mouth=(.7, .46, .2), ear=(.93, .35), chest=(.25, .47)),
 'EN86': G((.53, .14), .3, (.4, .27), (.67, .27), (.55, .42, .26)), 'EN93': G((.5, .14), .36, (.38, .31), (.62, .31), (.5, .45, .26)),
 'GR112': F(.68, .4, .13, .425, .46, 0, (.4, .44)), 'GR130': G((.35, .33), .24, (.29, .4), (.42, .4), (.35, .475, .16), (.35, .56)), 'GR141': G((.48, .28), .2, (.43, .345), (.53, .345), (.475, .43, .13), (.35, .54)),
 'GR164': F(.77, .165, .17, .2, .245, 0, (.72, .42)), 'GR184': G((.5, .25), .22, (.45, .34), (.56, .34), (.5, .42, .16), (.45, .52)), 'GR81': G((.57, .18), .28, (.5, .27), (.64, .27), (.57, .37, .16), (.57, .54)),
 'GR88': G((.48, .19), .32, (.38, .31), (.6, .31), (.49, .46, .26)), 'IR110': F(.5, .125, .15, .16, .2, 0, (.49, .3)), 'IR163': G((.51, .15), .32, (.4, .27), (.62, .27), (.51, .42, .28)),
 'IR231': F(.48, .265, .17, .3, .35, 0, (.5, .47)), 'IR235': F(.54, .255, .16, .29, .335, 0, (.54, .44)), 'IR237': F(.52, .2, .24, .27, .35, 0, (.48, .5)), 'IR241': F(.58, .215, .16, .25, .295, 0, (.62, .42)),
 'IR250': F(.54, .22, .2, .275, .34, 0, (.53, .47)), 'IR251': F(.51, .275, .16, .31, .355, 0, (.48, .46)), 'IR64': F(.52, .145, .16, .18, .235, 0, (.52, .36)),
 'PU101': F(.37, .33, .18, .375, .435, 0, (.4, .54)), 'PU113': F(.61, .17, .2, .22, .29, 0, (.6, .44)), 'PU130': F(.49, .37, .17, .41, .465, 0, (.49, .56)), 'PU147': G((.46, .16), .32, (.35, .28), (.57, .28), (.45, .42, .26)),
 'PU211': G((.52, .19), .3, (.37, .35), (.65, .35), (.5, .48, .26)), 'PU61': G((.5, .25), .32, (.36, .38), (.64, .38), (.5, .5, .24)), 'PU97': F(.36, .26, .24, .32, .41, 0, (.65, .5)),
 'PW101': dict(top=(.745, .17), hw=.24, tilt=0, eyes=[(.67, .26), (.82, .26)], mouth=(.755, .36, .17), ear=(.88, .26), chest=(.68, .5)), 'PW121': F(.48, .165, .38, .26, .38, 0, (.6, .52)),
 'PW123': S((.56, .115), .34, 8, (.65, .26), (.46, .2), (.745, .42, .17), (.25, .48)), 'PW12a': G((.5, .14), .4, (.32, .35), (.67, .35), (.48, .49, .28)), 'PW45': F(.59, .29, .24, .36, .455, 0, (.6, .56)),
 'PW64': F(.35, .19, .28, .28, .4, 0, (.62, .45)), 'PW67': F(.55, .125, .25, .19, .285, 0, (.45, .45)), 'PW77': F(.48, .165, .34, .25, .36, 0, (.48, .52)), 'PW81': F(.53, .22, .32, .3, .41, 0, (.52, .54)), 'PW82': F(.55, .125, .32, .21, .32, 0, (.52, .46)),
}
RIM, PALE = {('pirate', 0), ('pirate', 1), ('pirate', 6)}, {('pirate', 3), ('pencil', 0), ('pencil', 1), ('pencil', 2), ('pencil', 3)}

def cut(name, i, mode):
    im = np.asarray(Image.open(f'{SHEETS}/{name}.png').convert('RGB'), np.float32); paper = np.median(im[int(im.shape[0] * .7):].reshape(-1, 3), 0); rng = np.random.default_rng(i + len(name) * 9)
    x, y = i % 4 * CW, i // 4 * CH; c = im[y:y + CH, x:x + CW]; a = np.clip((np.abs(paper - c).max(-1) - 22) / 95, 0, 1); a[:2] = a[-2:] = 0; a[:, :2] = a[:, -2:] = 0
    col = np.clip((c - paper * (1 - a[..., None])) / np.maximum(a[..., None], .25), 0, 255)
    t = nd.gaussian_filter(rng.random((CH, CW)), 2.1) + .8 * nd.gaussian_filter(rng.random((CH, CW)), (1.5, 3.8)); t = (t - t.mean()) / t.std()      # paper tooth: wax skips the low spots
    b = a * np.clip(1.02 + t * .3 - (1 - np.clip(nd.gaussian_filter(a, 5), 0, 1)) * .35, .12, 1) * .95
    if mode == 'pale': n = np.clip(1 - (col.max(-1) - col.min(-1) - 25) / 40, 0, 1)[..., None]; col = col * (1 - n) + (228 + (col - 90) * .2) * n
    if mode == 'rim':                                                                                    # a pale wax edge, so black wax shows on dark art
        q = np.clip(nd.grey_dilation(a, size=(15, 15)) - a, 0, 1) * np.clip(.85 + t * .35, 0, 1) * .85; tot = b + q * (1 - b); col = (col * b[..., None] + np.array([232, 226, 214]) * (q * (1 - b))[..., None]) / np.maximum(tot, .01)[..., None]; b = tot
    return Image.fromarray(np.dstack([np.clip(col, 0, 255), b * 255]).astype(np.uint8), 'RGBA')

def build(app, arts):
    os.makedirs(app + '/img/doodle', exist_ok=True); boxes, out = {}, {}
    def img(name, i, mode):
        k = f'{name}{i}{"" if mode == "keep" else mode[0]}'
        if k not in boxes:
            e = cut(name, i, mode); box = e.getchannel('A').point(lambda v: 255 * (v > 20)).getbbox(); boxes[k] = box; e.crop(box).save(f'{app}/img/doodle/{k}.webp', quality=60, alpha_quality=70)
        return k, boxes[k]
    for art in sorted(arts):
        m = dict(M[art]); m['chest'] = (m['chest'][0], min(m['chest'][1], .47)); m['mouth'] = (m['mouth'][0], min(m['mouth'][1], .46), m['mouth'][2])   # the misprint band lies on the foot of the picture, from .53
        shot = Image.open(f'{SHOTS}/art_{art}.png').convert('L'); W, H = shot.size; L = np.asarray(shot, np.float32) / 255; out[art] = {}
        P = lambda q: (q[0] * W, q[1] * H); tx, ty = P(m['top']); hw = m['hw'] * W; eyes = [P(e) for e in m['eyes']]; mx, my, mw = m['mouth'][0] * W, m['mouth'][1] * H, m['mouth'][2] * W; ear, chest = P(m['ear']), P(m['chest'])
        side = len(eyes) == 1; gap = hw * .42 if side else min(eyes[1][0] - eyes[0][0], .27 * W); tl = -m['tilt']; small = hw < 130; rng = np.random.default_rng(sum(map(ord, art)))
        # three free spots for the loose doodles: away from the face, the chest and each other, on the calmest paint
        busy = [((tx + mx) / 2, (ty + my) / 2), (mx, my), chest, (tx, ty - hw * .3)] + eyes; spots = []
        for _ in range(3):
            best = max(((min(min(np.hypot((x - bx), (y - by)) - (hw * (.62 if j == 0 else .45) if j < 4 else 0) for j, (bx, by) in enumerate(busy)), 210) - 120 * L[int(y - 50):int(y + 50), int(x - 60):int(x + 60)].std(), x, y)
                        for x in np.linspace(.17, .83, 9) * W for y in np.linspace(.13, .47, 8) * H if not (x < .42 * W and y < .13 * H) and not (x > .74 * W and y < .15 * H)), key=lambda v: v[0])
            spots.append(best[1:]); busy.append(best[1:])
        for who in ('pirate', 'alien', 'pencil'):
            lay = []
            def put(i, x, y, w, rot=0, ref=250, squash=1.0):
                k = w / ref; cw, ch = CW * k, CH * k * squash; dark = L[max(0, int(y - ch * .3)):int(y + ch * .3) + 1, max(0, int(x - cw * .35)):int(x + cw * .35) + 1].mean() < (.45 if (who, i) in RIM else .52)
                name, (x0, y0, x1, y1) = img(who, i, 'rim' if dark and (who, i) in RIM else 'pale' if dark and (who, i) in PALE else 'keep')
                a = np.radians(-rot); dx, dy = ((x0 + x1) / 2 - CW / 2) * k, ((y0 + y1) / 2 - CH / 2) * k * squash; ox, oy = x + dx * np.cos(a) - dy * np.sin(a), y + dx * np.sin(a) + dy * np.cos(a); w2, h2 = (x1 - x0) * k, (y1 - y0) * k * squash
                lay.append([name, round((ox - w2 / 2) / W * 100, 1), round(max(.5, (oy - h2 / 2) / H * 100), 1), round(w2 / W * 100, 1), round(h2 / H * 100, 1), round(-rot, 1)])
            word = rng.uniform(6, 15); mark = chest[1] - my > .1 * H or abs(chest[0] - mx) > .2 * W      # no chest mark where it would land on the mouth
            if who == 'pirate':
                put(3, *spots[0], 118, rng.uniform(-10, 10)); mark and put(4, *chest, 92 if small else 120); put(5, *spots[1], 150, word); e = eyes[-1]
                far = (ear[0], ear[1] - 6) if side else (eyes[0][0] - gap * .5, eyes[0][1] - hw * .14); b = far if side else (ear[0], ear[1] + 4); q, x1 = (b, e) if b[0] < e[0] else (far, b) if not side else (e, b)
                put(6, (q[0] + x1[0]) / 2, (q[1] + x1[1]) / 2, np.hypot(x1[0] - q[0], x1[1] - q[1]), np.degrees(np.arctan2(-(x1[1] - q[1]), x1[0] - q[0])) + 11)
                put(1, *e, gap * .62, 0, 112); put(2, mx, my + mw * .42, mw * 1.45, tl, 225); put(0, tx, ty + hw * .02, hw * 1.42, tl)
            elif who == 'alien':
                put(3, *spots[0], 125, rng.uniform(-14, 14)); mark and put(4, *chest, 84 if small else 105); put(5, *spots[1], 150, word)
                for x, y in eyes: put(1, x, y, gap * .86, rng.uniform(-14, 14), 160)
                if side: put(6, (eyes[0][0] + ear[0]) / 2, (eyes[0][1] + ear[1]) / 2, abs(eyes[0][0] - ear[0]) * .62, np.degrees(np.arctan2(-(eyes[0][1] - ear[1]), eyes[0][0] - ear[0])))
                aw = hw * (.95 if hw < 150 or side else 1.1); base = ty + hw * .1; full = aw / 230 * 262; sq = min(1, (base - .06 * H) / full); put(2, mx, my + mw * .1, mw * 1.35, tl); put(0, tx, base - full * sq / 2, aw, tl, 230, sq)
            else:
                put(4, *spots[0], 118); put(5, *spots[1], 150, word); put(3, *spots[2], 112); mark and put(2, *chest, 96 if small else 122); put(1, mx, my, mw * 1.35, tl); put(0, tx, ty - hw * .02, hw * 1.12, tl)
            out[art][who] = lay
    return out
