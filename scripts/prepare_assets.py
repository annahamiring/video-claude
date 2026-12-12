"""
Prepare raster/vector helper assets from the ORIGINAL logo file.

The logo artwork itself is never redrawn: `public/logo.png` is a straight crop +
high-quality resample of the supplied file (it already ships with a transparent
background). Everything else generated here is *effect data* derived from the
logo's own pixels (masks, outlines for the energy-line tracing, bevel lighting,
extrusion side colour, particle sample points).
"""
import json
import os

import cv2
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "assets", "logo_original.webp")
PUB = os.path.join(ROOT, "public")
os.makedirs(PUB, exist_ok=True)

SIZE = 1200  # working/output resolution of the logo square (displayed ~620px)

im = Image.open(SRC).convert("RGBA")
arr = np.array(im)
alpha = arr[..., 3]
ys, xs = np.nonzero(alpha > 0)
cx = (xs.min() + xs.max()) / 2
cy = (ys.min() + ys.max()) / 2
side = max(xs.max() - xs.min(), ys.max() - ys.min()) + 24  # small safety pad
half = side / 2
box = (int(round(cx - half)), int(round(cy - half)), int(round(cx + half)), int(round(cy + half)))
print("crop box", box)

# Resample with premultiplied alpha to avoid dark fringes, then un-premultiply.
crop = im.crop(box)
c = np.array(crop).astype(np.float64) / 255.0
pm = c.copy()
pm[..., :3] *= pm[..., 3:4]
pm_img = [Image.fromarray((pm[..., i] * 255).astype(np.float32), mode="F").resize((SIZE, SIZE), Image.LANCZOS) for i in range(4)]
out = np.stack([np.array(p) / 255.0 for p in pm_img], axis=-1)
out = np.clip(out, 0, 1)
a = out[..., 3:4]
rgb = np.where(a > 1e-4, out[..., :3] / np.maximum(a, 1e-4), 0)
logo = np.concatenate([np.clip(rgb, 0, 1), a], axis=-1)
logo8 = (logo * 255 + 0.5).astype(np.uint8)
Image.fromarray(logo8, "RGBA").save(os.path.join(PUB, "logo.png"), optimize=True)

R, G, B, A = [logo[..., i] for i in range(4)]
CYAN = np.array([8, 172, 216]) / 255
MAGENTA = np.array([188, 28, 124]) / 255

# Classify colour regions (on opaque-ish pixels)
d_c = np.linalg.norm(logo[..., :3] - CYAN, axis=-1)
d_m = np.linalg.norm(logo[..., :3] - MAGENTA, axis=-1)
lum = logo[..., :3].mean(-1)
solid = A > 0.5
cyan_m = solid & (d_c < d_m) & (lum > 0.15) & (d_c < 0.35)
mag_m = solid & (d_m <= d_c) & (lum > 0.15) & (d_m < 0.35)
text_m = solid & ~cyan_m & ~mag_m
# clean
cyan_m = ndimage.binary_opening(cyan_m, iterations=1)
mag_m = ndimage.binary_opening(mag_m, iterations=1)


def save_mask(m, name, soft=True):
    al = m.astype(np.float64)
    if soft:
        al = np.minimum(al, 1.0) * A  # keep logo's own antialiasing
    o = np.zeros((SIZE, SIZE, 4), np.uint8)
    o[..., :3] = 255
    o[..., 3] = (np.clip(al, 0, 1) * 255).astype(np.uint8)
    Image.fromarray(o, "RGBA").save(os.path.join(PUB, name), optimize=True)


colour_m = ndimage.binary_dilation(cyan_m | mag_m, iterations=2) & (A > 0)
save_mask(colour_m, "mask_colour.png")
save_mask(np.ones_like(colour_m), "mask_full.png")

# ---- Extrusion side image: darker, desaturated metallic version of each region
side_rgb = logo[..., :3].copy()
side_rgb = side_rgb * 0.42 + 0.02
side_rgb[text_m] = [0.10, 0.10, 0.12]
side_img = np.concatenate([side_rgb, A[..., None]], axis=-1)
Image.fromarray((np.clip(side_img, 0, 1) * 255).astype(np.uint8), "RGBA").save(os.path.join(PUB, "logo_side.png"), optimize=True)

# ---- Bevel lighting maps (white highlights / dark shading), colour regions only
def bevel(mask, width=9.0):
    d = ndimage.distance_transform_edt(mask)
    h = np.clip(d / width, 0, 1)
    h = h * h * (3 - 2 * h)
    h = ndimage.gaussian_filter(h, 1.2)
    gy, gx = np.gradient(h)
    nz = np.full_like(h, 1.0 / width * 1.0)
    n = np.stack([-gx, -gy, nz], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return n, mask


Lx, Ly, Lz = -0.55, -0.65, 0.52
L = np.array([Lx, Ly, Lz]) / np.linalg.norm([Lx, Ly, Lz])
light = np.zeros((SIZE, SIZE))
dark = np.zeros((SIZE, SIZE))
for m in (cyan_m, mag_m):
    n, mm = bevel(m)
    flat_ref = L[2]
    dot = (n * L).sum(-1) - flat_ref
    hl = np.clip(dot, 0, None)
    sh = np.clip(-dot, 0, None)
    # specular rim
    H = (L + np.array([0, 0, 1])); H /= np.linalg.norm(H)
    spec = np.clip((n * H).sum(-1), 0, 1) ** 40
    spec_flat = H[2] ** 40
    spec = np.clip(spec - spec_flat, 0, None)
    light = np.where(mm, np.clip(hl * 1.6 + spec * 1.2, 0, 1), light)
    dark = np.where(mm, np.clip(sh * 1.4, 0, 1), dark)
light *= A
dark *= A
for arr_, name, col in ((light, "bevel_light.png", 255), (dark, "bevel_dark.png", 0)):
    o = np.zeros((SIZE, SIZE, 4), np.uint8)
    o[..., :3] = col
    o[..., 3] = (np.clip(arr_, 0, 1) * 255).astype(np.uint8)
    Image.fromarray(o, "RGBA").save(os.path.join(PUB, name), optimize=True)

# ---- Outlines for the energy-line tracing (normalised to a 1000 viewBox)
SCALE = 1000.0 / SIZE


def contours(mask, min_area, eps):
    m8 = (mask.astype(np.uint8)) * 255
    cs, _ = cv2.findContours(m8, cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
    res = []
    for cnt in cs:
        if cv2.contourArea(cnt) < min_area:
            continue
        ap = cv2.approxPolyDP(cnt, eps, True)[:, 0, :].astype(float)
        # start at topmost point for a consistent sweep
        k = int(np.argmin(ap[:, 1] + ap[:, 0] * 0.001))
        ap = np.roll(ap, -k, axis=0)
        pts = ap * SCALE
        length = float(np.sum(np.linalg.norm(np.diff(np.vstack([pts, pts[:1]]), axis=0), axis=1)))
        d = "M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in pts) + " Z"
        res.append({"d": d, "len": round(length, 1), "cy": float(pts[:, 1].mean()), "cx": float(pts[:, 0].mean())})
    return res


paths = {
    "cyan": contours(cyan_m, 2000, 1.0),
    "magenta": contours(mag_m, 2000, 1.0),
    "text": contours(text_m, 40, 0.6),
}
for k, v in paths.items():
    print(k, len(v), "paths", round(sum(p["len"] for p in v)), "len")

# ---- Particle samples (for the energy-trail disassembly / assembly)
rng = np.random.default_rng(7)
parts = []
for m, col, n in ((cyan_m, 0, 900), (mag_m, 1, 1400), (text_m, 2, 260)):
    yy, xx = np.nonzero(m)
    idx = rng.choice(len(yy), size=min(n, len(yy)), replace=False)
    for i in idx:
        parts.append([round(xx[i] * SCALE, 1), round(yy[i] * SCALE, 1), col, round(float(rng.random()), 3), round(float(rng.random()), 3)])
rng.shuffle(parts)

# ---- Construction tiles (20x20 grid over the 1000-unit box)
GRID = 20
ts = SIZE // GRID
tiles = []
for iy in range(GRID):
    for ix in range(GRID):
        sl = (slice(iy * ts, (iy + 1) * ts), slice(ix * ts, (ix + 1) * ts))
        cov = float(A[sl].mean())
        if cov < 0.002:
            continue
        cc, mc, tc = cyan_m[sl].sum(), mag_m[sl].sum(), text_m[sl].sum()
        dom = int(np.argmax([cc, mc, tc]))
        tiles.append([ix, iy, round(cov, 3), dom, round(float(rng.random()), 3)])

with open(os.path.join(ROOT, "src", "data.json"), "w") as f:
    json.dump({"paths": paths, "particles": parts, "tiles": tiles, "grid": GRID}, f, separators=(",", ":"))
print("tiles", len(tiles))
print("particles", len(parts))
