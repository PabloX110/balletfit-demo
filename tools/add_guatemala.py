"""Agrega «Guatemala» debajo de «balletfit» en los logos del sitio, tomado del logo oficial.

Uso:  python tools/add_guatemala.py   (desde la carpeta balletfit_web)
Lee:  assets/img/logo_guatemala.webp (logo oficial con «Guatemala»)
Cambia: assets/img/logo.svg, logo_light.svg, logo_mauve.svg, logo_paths.svg (agrega la capa bf-gt)
"""
import re
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage
from skimage import measure

IMG = Path(__file__).resolve().parent.parent / "assets" / "img"
im = np.asarray(Image.open(IMG / "logo_guatemala.webp").convert("RGB")).astype(float)
r, g = im[..., 0], im[..., 1]
am = np.clip((r - g - 2) / 27, 0, 1)
ad = np.clip((255 - g - am * 111) / 211, 0, 1)
ad = np.clip((ad - 0.15) / 0.85, 0, 1)
ad[am > 0.35] = 0
H, W = am.shape
Y, X = np.mgrid[0:H, 0:W]

# «ballet» (tinta oscura a la derecha del muñeco) para alinear con el logo actual
ink = (ad > 0.5) & (X > 560) & (Y < 500)
ys, xs = np.where(ink)
src = (xs.min(), ys.min(), xs.max(), ys.max())

svg_txt = (IMG / "logo.svg").read_text(encoding="utf-8")
d = re.search(r'<path id="bf-ballet"[^>]*\sd="([^"]+)"', svg_txt).group(1)
pts = np.array([[float(a), float(b)] for a, b in re.findall(r"(-?[\d.]+),(-?[\d.]+)", d)])
dst = (pts[:, 0].min(), pts[:, 1].min(), pts[:, 0].max(), pts[:, 1].max())
sx = (dst[2] - dst[0]) / (src[2] - src[0])
sy = (dst[3] - dst[1]) / (src[3] - src[1])
s = (sx + sy) / 2
print("escala x/y:", round(sx, 4), round(sy, 4))


def to_logo(x, y):
    return dst[0] + (x - src[0]) * s, dst[1] + (y - src[1]) * s


# «Guatemala»: tinta malva debajo del wordmark
gt = am * ((Y > 495) & (X > 900) & (X < 1480))
y0, y1 = 480, 600
a = gt[y0:y1]


def path_for(alpha, tol=0.5):
    a2 = np.pad(ndimage.gaussian_filter(alpha, 0.7), 2)
    parts = []
    for c in measure.find_contours(a2, 0.5):
        if len(c) < 10:
            continue
        c = measure.approximate_polygon(c, tol)
        pp = [to_logo(p[1] - 2, p[0] - 2 + y0) for p in c]
        parts.append("M" + " ".join(f"{px:.1f},{py:.1f}" for px, py in pp) + "Z")
    return "".join(parts)


gd = path_for(a)
gys = np.where(a.max(axis=1) > 0.5)[0]
bottom = to_logo(0, gys.max() + y0)[1]
VH = max(440, int(np.ceil(bottom + 12)))
print("Guatemala termina en y =", round(bottom, 1), "-> alto", VH)

for name, fill in [("logo.svg", "#af909f"), ("logo_light.svg", "#af909f"), ("logo_mauve.svg", None), ("logo_paths.svg", "var(--mauve)")]:
    p = IMG / name
    t = p.read_text(encoding="utf-8")
    t = re.sub(r'<path id="bf-gt"[^>]*/>\n?', "", t)
    if fill is None:  # la variante malva usa el mismo color que «fit» en ese archivo
        fill = re.search(r'<path id="bf-fit"[^>]*fill="([^"]+)"', t).group(1)
    t = re.sub(r'viewBox="0 0 1500 \d+"', f'viewBox="0 0 1500 {VH}"', t)
    t = t.replace('aria-label="balletfit"', 'aria-label="balletfit Guatemala"')
    t = t.replace("</svg>", f'<path id="bf-gt" fill-rule="evenodd" fill="{fill}" d="{gd}"/>\n</svg>')
    p.write_text(t, encoding="utf-8")
print("listo")
