"""Makes the Android icons from the site's share picture (Ciao on brown, 你好 on teal)."""
from pathlib import Path
from PIL import Image, ImageDraw
import numpy as np
root = Path(__file__).resolve().parent
res = root / 'android/app/src/main/res'
im = Image.open(root.parent / 'HSK_Sprint/site/share.png').convert('RGB')
a = np.asarray(im).astype(int)
mid = im.width // 2
brown, teal = im.getpixel((20, 20)), im.getpixel((im.width - 20, 20))
white = np.asarray(im.convert('L').point(lambda v: 255 if v > 200 else 0))
bottom = next(y for y in range(im.height) if white[y].mean() > 230)      # the white strip under the colours
def word(x0, x1, base):
    part = a[:bottom - 4, x0:x1]
    b = np.array(base)
    m = np.clip((part - b).sum(axis=2) / (765 - b.sum()), 0, 1)              # how white each pixel is
    i = Image.fromarray((m * 255).astype('uint8'))
    return i.crop(i.point(lambda v: 255 if v > 40 else 0).getbbox())
ciao, nihao = word(0, mid - 20, brown), word(mid + 20, im.width, teal)
def tile(n, inner):
    """n pixels square, both words inside a centred area of `inner` (0 to 1)"""
    t = Image.new('RGB', (n, n), teal); d = ImageDraw.Draw(t); d.rectangle([0, 0, n, n // 2 - 1], fill=brown)
    for w, cy in ((ciao, .5 - inner * .235), (nihao, .5 + inner * .235)):
        s = min(n * inner * .82 / w.width, n * inner * .34 / w.height)
        m = w.resize((round(w.width * s), round(w.height * s)), Image.LANCZOS)
        t.paste((255, 255, 255), (round((n - m.width) / 2), round(n * cy - m.height / 2)), m)
    return t
for d, k in dict(mdpi=1, hdpi=1.5, xhdpi=2, xxhdpi=3, xxxhdpi=4).items():
    tile(432 * 2, .56).resize((round(108 * k),) * 2, Image.LANCZOS).save(res / f'mipmap-{d}/ic_fore.png')
    n = round(48 * k); i = tile(512, .95).resize((n, n), Image.LANCZOS).convert('RGBA')
    m = Image.new('L', (n * 4, n * 4)); ImageDraw.Draw(m).rounded_rectangle([0, 0, n * 4 - 1, n * 4 - 1], n * .85, fill=255)
    i.putalpha(m.resize((n, n), Image.LANCZOS)); i.save(res / f'mipmap-{d}/ic_launcher.png')
