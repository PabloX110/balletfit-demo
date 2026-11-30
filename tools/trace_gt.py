"""Convierte assets/img/logo_gt.png (muñeco + «GT») en assets/img/logo_gt.svg, para pantallas angostas.

Uso:  python tools/trace_gt.py   (desde la carpeta balletfit_web)
"""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage
from skimage import measure

IMG = Path(__file__).resolve().parent.parent / "assets" / "img"
im = np.asarray(Image.open(IMG / "logo_gt.png").convert("RGB")).astype(float)
r, g = im[..., 0], im[..., 1]
am = np.clip((r - g - 2) / 27, 0, 1)
ad = np.clip((255 - g - am * 111) / 211, 0, 1)
ad = np.clip((ad - 0.15) / 0.85, 0, 1)
ad[am > 0.35] = 0

# el cuerpo sigue por debajo del brazo (el brazo va encima), así no queda una línea blanca entre los dos
under = ndimage.binary_dilation(ad > 0.5, iterations=8) & (am > 0.45)
ink = np.maximum(ad, ndimage.gaussian_filter(under.astype(float), 0.6))

both = np.maximum(ink, am) > 0.5
ys, xs = np.where(both)
pad = 6
x0, y0, x1, y1 = xs.min() - pad, ys.min() - pad, xs.max() + pad, ys.max() + pad
W, H = x1 - x0, y1 - y0


def path_for(alpha, tol=0.7):
    a2 = np.pad(ndimage.gaussian_filter(alpha[y0:y1, x0:x1], 0.7), 2)
    parts = []
    for c in measure.find_contours(a2, 0.5):
        if len(c) < 12:
            continue
        c = measure.approximate_polygon(c, tol)
        parts.append("M" + " ".join(f"{p[1] - 2:.1f},{p[0] - 2:.1f}" for p in c) + "Z")
    return "".join(parts)


svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" role="img" aria-label="balletfit GT">\n'
       f'<path fill-rule="evenodd" fill="#2d2d2e" d="{path_for(ink)}"/>\n'
       f'<path fill-rule="evenodd" fill="#af909f" d="{path_for(am)}"/>\n</svg>')
(IMG / "logo_gt.svg").write_text(svg, encoding="utf-8")
print("logo_gt.svg", W, "x", H)
