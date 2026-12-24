# CL244 B Early bird wear (Kyle 22 Dec 20:12: Yes): frost on a card that lay under an alarm clock, thawing at the bottom right.
# early244.py draws the ice onto a picture of a card. Here it draws on a black card and on a white card; the difference gives
# one see-through picture per type, so the app can lay the same ice over any live card. Lost: the art does not bend in the drops.
import sys
import numpy as np
from PIL import Image
sys.path.insert(0, '/tmp/cl')
def build(app):
    import early244 as E
    real = E.Image.open
    for t in E.ARTS:
        got = []
        for v in (0, 255):
            E.Image.open = lambda f, v=v: Image.new('RGBA', real(f).size, (v, v, v, 255))
            got.append(np.asarray(E.wear(t, 2), np.float32))
        E.Image.open = real
        b, w = got[0][..., :3], got[1][..., :3]; a = np.clip(1 - (w - b).mean(-1) / 255, 0, 1)
        H, W = a.shape; y, x = np.mgrid[0:H, 0:W]; a *= 1 - .75 * np.clip(1.3 - np.hypot((x / W - .5) / .16, (y / H - .977) / .018) ** 2, 0, 1)      # thin ice over the serial, so it reads
        col = np.clip(b / np.maximum(a, .02)[..., None], 0, 255)
        Image.fromarray(np.dstack([col, a * got[0][..., 3]]).astype(np.uint8), 'RGBA').save(f'{app}/img/wr244_{t}.webp', quality=86)
