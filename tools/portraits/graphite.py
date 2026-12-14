"""The three drawings of 02.1, made from renders of the film's own cast.

  sh tools/portraits/shoot.sh        # renders each sitter on green (needs `yarn dev`)
  python tools/portraits/graphite.py # -> public/textures/p2/draw_*.webp

Each render becomes graphite: tone is laid down as strokes (noise smeared along the form), the
darks are burnished, contours are redrawn, and everything fades to loose construction lines at
the edge of the sheet, like a drawing that was stopped when it was good enough.
"""
import os
import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = os.path.normpath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC, OUT = os.path.join(ROOT, 'tools/qa/out'), os.path.join(ROOT, 'public/textures/p2')
rnd = np.random.default_rng(7)


def sitter(name):
    """Grey tone (0 dark, 1 light) and coverage of one render shot on green."""
    a = np.asarray(Image.open(f'{SRC}/g_{name}.png').convert('RGB'), float) / 255
    # green excess is only ever the backdrop
    mask = 1 - np.clip((a[..., 1] - np.maximum(a[..., 0], a[..., 2])) * 4, 0, 1)
    mask = nd.gaussian_filter(nd.binary_opening(mask > 0.5, iterations=2).astype(float), 0.8)
    # red carries skin form best (blue would make brown skin muddy)
    g = a[..., 0] * 0.6 + np.minimum(a[..., 1], a[..., 0]) * 0.4
    return g, mask


def smear(noise, angle, length):
    """Blur noise along one direction: a field of parallel strokes."""
    n = int(length)
    k = np.zeros((2 * n + 1, 2 * n + 1))
    for t in np.linspace(-n, n, 4 * n + 1):
        k[int(round(n + t * np.sin(angle))), int(round(n + t * np.cos(angle)))] = 1
    from scipy.signal import fftconvolve
    s = fftconvolve(noise, k / k.sum(), mode='same')
    return (s - s.mean()) / s.std()


def graphite(tone, mask, focus):
    """Turn tone into pencil. `focus` (0..1) is how finished each region is."""
    h, w = tone.shape
    # local contrast: what a draughtsman exaggerates
    wide = nd.gaussian_filter(tone * mask, 45) / np.maximum(nd.gaussian_filter(mask, 45), 1e-3)
    t = np.clip(0.60 + (tone - wide) * 1.5 + (wide - 0.35) * 0.75, 0, 1)
    dark = (1 - t) * mask
    # three passes of strokes; each joins in only where the tone calls for it
    ink = np.zeros_like(t)
    for ang, ln, lo, amt in ((-0.9, 16, 0.12, 0.34), (-0.35, 12, 0.38, 0.4), (-1.4, 9, 0.6, 0.5)):
        s = smear(rnd.standard_normal((h, w)), ang, ln)
        ink += amt * np.clip((dark - lo) / 0.35, 0, 1) * np.clip(0.75 + 0.35 * s, 0, 1.4)
    # burnished tone under the strokes keeps faces smooth
    ink = ink * 0.75 + dark ** 1.25 * 0.62
    # contours: difference of gaussians on tone, and the silhouette
    d = nd.gaussian_filter(tone, 1.0) - nd.gaussian_filter(tone, 2.6)
    line = np.clip(-d * 14, 0, 1) * mask
    rim = np.clip(np.hypot(nd.sobel(nd.gaussian_filter(mask, 1.2), 0), nd.sobel(nd.gaussian_filter(mask, 1.2), 1)) * 0.7, 0, 1)
    wob = np.clip(0.7 + 0.3 * smear(rnd.standard_normal((h, w)), 0.8, 8), 0, 1)
    ink = ink * (0.12 + 0.88 * focus) * mask
    return np.clip(ink + line * 0.6 * (0.3 + 0.7 * focus) + rim * 0.55 * wob, 0, 1)


def sheet(ink, name, warm=(0.955, 0.93, 0.87)):
    """Graphite on toothy paper, with the smudge of a palm."""
    h, w = ink.shape
    tooth = nd.gaussian_filter(rnd.standard_normal((h, w)), 0.8)
    tooth /= tooth.std()
    # graphite catches on the paper's high points
    ink = np.clip(ink * (1 + 0.16 * tooth), 0, 1) * 0.9
    smudge = nd.gaussian_filter(ink, 22) * 0.10
    paper = 1 + 0.012 * tooth + 0.02 * nd.gaussian_filter(rnd.standard_normal((h, w)), 60) * 60
    k = np.clip(paper - smudge, 0, 1)[..., None] * np.array(warm)
    out = k * (1 - ink[..., None]) + np.array([0.15, 0.15, 0.17]) * ink[..., None]
    Image.fromarray((np.clip(out, 0, 1) * 255).astype('uint8')).save(f'{OUT}/draw_{name}.webp', quality=86)


def place(canvas, cover, name, cx, top, height):
    """Put a sitter on the sheet in front of whoever is there already."""
    H, W = canvas.shape
    g, m = sitter(name)
    s = height / g.shape[0]
    g, m = (np.asarray(Image.fromarray((x * 255).astype('uint8')).resize((int(x.shape[1] * s), int(height)), 3), float) / 255 for x in (g, m))
    x0, y0 = int(cx * W - g.shape[1] / 2), int(top * H)
    for y in range(g.shape[0]):
        if not 0 <= y + y0 < H: continue
        a, b = max(0, x0), min(W, x0 + g.shape[1])
        k = m[y, a - x0:b - x0]
        canvas[y + y0, a:b] = canvas[y + y0, a:b] * (1 - k) + g[y, a - x0:b - x0] * k
        cover[y + y0, a:b] = np.maximum(cover[y + y0, a:b], k)


def fade(h, w, cx, cy, rx, ry):
    """Finished in the middle, loose toward the edge."""
    y, x = np.mgrid[0:h, 0:w]
    d = np.hypot((x / w - cx) / rx, (y / h - cy) / ry)
    return np.clip(1.6 - d, 0, 1) ** 1.2


def draw(name, w, h, people, f):
    c, m = np.ones((h, w)), np.zeros((h, w))
    for p in people: place(c, m, *p)
    # nothing is drawn right up to the paper's edge
    y = np.arange(h)[:, None] / h
    m = m * np.clip((0.93 - y) / 0.10, 0, 1)
    sheet(graphite(c, m, fade(h, w, *f)), name)


os.makedirs(OUT, exist_ok=True)
draw('family', 1400, 1046, [('father', .36, -.27, 1330), ('mother', .66, -.22, 1290), ('kid_boy', .25, .07, 1010), ('brother', .78, .22, 840)], (.5, .5, .75, .85))
draw('portrait', 1000, 1250, [('yoki', .47, -.2, 1560)], (.5, .4, .7, .6))
draw('commission', 1000, 1250, [('her', .5, -.18, 1500)], (.5, .4, .7, .6))
