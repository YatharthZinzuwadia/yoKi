"""Builds the sigil: a front-facing, banknote-engraved portrait of yoKi, as SVG strokes.

Where it comes from (so it can be redone with a better photo):
  1. tools/sigil/engrave.py (cloud-only helper, see README) fitted 68 facial landmarks (OpenCV LBF)
     on the creator's photo, straightened the head, cut him from the background (GrabCut),
     closed the mouth, and turned the photo's light into ENGRAVING: families of parallel lines
     that exist only where the face is lit (bright = every line, mid = every 2nd, dim = every
     3rd). Output: engraving.json → `paths` (hatch lines), `rim` (his silhouette), `lm` (landmarks).
  2. This file draws the defining lines BY HAND around those measured landmarks: hair clumps,
     brows, eyes, nose, closed mouth, Rajwadi moustache, beard, ears, neck, the thread and
     capsule, the crossed arms with the kada, the scar, the bite and the moon. The expression
     is set to stoic (level brows, closed mouth), the build to fit and lean.

Run:  python tools/sigil/build_sigil.py  → rewrites src/ui/sigil/paths.ts and tools/sigil/preview.svg
"""
import json, math, os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
E = json.load(open(os.path.join(HERE, 'engraving.json')))
L = E['lm']


def P(i, dx=0.0, dy=0.0):
    """Landmark i (viewBox units), nudged by (dx, dy)."""
    return (L[i][0] + dx, L[i][1] + dy)


def smooth(pts, closed=False):
    """Catmull-Rom spline through `pts` as one cubic-bezier SVG path."""
    pts = [tuple(map(float, p)) for p in pts]
    n = len(pts)
    if n == 2:
        return f"M {pts[0][0]:.1f} {pts[0][1]:.1f} L {pts[1][0]:.1f} {pts[1][1]:.1f}"
    seq = pts + pts[:2] if closed else pts
    d = f"M {pts[0][0]:.1f} {pts[0][1]:.1f}"
    for i in range(n if closed else n - 1):
        p0 = seq[i - 1] if (i > 0 or closed) else seq[i]
        p1, p2 = seq[i], seq[i + 1]
        p3 = seq[i + 2] if i + 2 < len(seq) else seq[i + 1]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += f" C {c1[0]:.1f} {c1[1]:.1f} {c2[0]:.1f} {c2[1]:.1f} {p2[0]:.1f} {p2[1]:.1f}"
    return d + (" Z" if closed else "")


def poly(pts):
    """Straight polyline (used for the measured silhouette)."""
    return "M " + " L ".join(f"{x:.1f} {y:.1f}" for x, y in pts)


def dot(x, y, r=1.5):
    """A tiny closed circle."""
    return f"M {x - r:.1f} {y:.1f} a {r} {r} 0 1 0 {2 * r} 0 a {r} {r} 0 1 0 {-2 * r} 0"


S = {k: [] for k in ['contour', 'kada', 'thread', 'capsule', 'scar', 'bite', 'moustache', 'beard', 'moon']}
C = S['contour']
ARMS_TOP = 384  # the crossed forearms start here; the engraving stops above them

# ── the measured silhouette (hair, ears, jaw, neck, shoulders) — the first stroke traced ──
rim = [p for p in E['rim'] if p[1] < ARMS_TOP + 4 or p[0] < 40 or p[0] > 360]
C.append(poly(rim))

# ── hair: a few strong clumps over the engraved texture, sweeping from the crown across the
# fringe toward his right (viewer's left), as his hair falls ─────────────────────────────
C.append(smooth([(238, 62), (214, 66), (190, 78), (170, 96), (158, 112)]))
C.append(smooth([(262, 92), (244, 88), (226, 92), (212, 100)]))
C.append(smooth([(196, 44), (176, 54), (158, 72), (148, 92)]))

# ── brows: heavy and level, the inner ends drawn down (stern), as tapered shapes ───────────
for s in (0, 1):
    a, b = (17, 21) if s == 0 else (26, 22)
    o, m1, m2, m3, i_ = (P(a), P(a + 1 if s == 0 else a - 1), P(19 if s == 0 else 24), P(20 if s == 0 else 23), P(b))
    C.append(smooth([(o[0], o[1] + 3), (m1[0], m1[1] + 0.5), (m2[0], m2[1] + 1), (m3[0], m3[1] + 2), (i_[0], i_[1] + 3.5),
                     (i_[0] + (-1 if s == 0 else 1), i_[1] + 7.5), (m3[0], m3[1] + 6.5), (m2[0], m2[1] + 6), (m1[0], m1[1] + 5.5), (o[0], o[1] + 3)]))

# ── eyes: a weighted upper lid (two close strokes), iris under the lid, a light lower lid ──
for s in (0, 1):
    o, a, b, i_, lb, la = (P(36), P(37), P(38), P(39), P(40), P(41)) if s == 0 else (P(45), P(44), P(43), P(42), P(47), P(46))
    C.append(smooth([(o[0], o[1] + 0.5), (a[0], a[1] - 0.2), (b[0], b[1] - 0.2), (i_[0], i_[1] + 0.3)]))
    C.append(smooth([(o[0] + (1 if s == 0 else -1), o[1] - 0.8), (a[0], a[1] - 1.6), (b[0], b[1] - 1.5), (i_[0] - (1 if s == 0 else -1), i_[1] - 0.8)]))
    C.append(smooth([(o[0] + (3 if s == 0 else -3), o[1] + 2.2), (la[0], la[1] + 2.2), (lb[0], lb[1] + 2.2), (i_[0] - (2 if s == 0 else -2), i_[1] + 1.4)]))
    cx, cy = (a[0] + b[0]) / 2, (a[1] + la[1]) / 2 + 1.4
    C.append(f"M {cx - 3.0:.1f} {cy - 1.4:.1f} A 3.4 3.4 0 0 0 {cx + 3.0:.1f} {cy - 1.4:.1f}")
    # hooded crease under the brow
    C.append(smooth([(o[0], o[1] - 5), (a[0], a[1] - 6), (b[0], b[1] - 6), (i_[0], i_[1] - 4.5)]))

# ── nose: one shadow line down the bridge, the tip and nostril wings ───────────────────────
C.append(smooth([P(21, 2, 10), P(28, -6, 0), P(29, -7, 0), P(30, -9, 2)]))
C.append(smooth([P(31, 0, -3), P(31, -2, 2), P(32, 0, 3), P(33, 0, 3), P(34, 0, 3), P(35, 2, 2), P(35, 0, -3)]))
C.append(smooth([P(32, -1, 0), P(32, 2, -2), P(33, 0, 0)]))
C.append(smooth([P(34, 1, 0), P(34, -2, -2), P(33, 0, 0)]))

# ── mouth: closed and level; a short lower-lip shadow ──────────────────────────────────────
my = (L[51][1] + L[57][1]) / 2 + 2
C.append(smooth([(181, my + 1), (191, my), (200, my + 0.6), (209, my), (219, my + 1)]))
C.append(smooth([(191, my + 8), (200, my + 9.5), (209, my + 8)]))

# ── ears: the inner fold (the outer edge is part of the silhouette) ───────────────────────
C.append(smooth([P(0, -5, 4), P(1, -7, 4), P(2, -5, 6)]))
C.append(smooth([P(16, 5, 4), P(15, 7, 4), P(14, 5, 6)]))

# ── neck: the sterno line and the adam's apple ─────────────────────────────────────────────
C.append(smooth([(196, 256), (200, 262), (204, 256)]))
C.append(smooth([(170, 262), (184, 276), (196, 290)]))
C.append(smooth([(230, 262), (216, 276), (204, 290)]))

# ── tee neckline and the open jacket's collar and placket ─────────────────────────────────
C.append(smooth([(160, 276), (178, 292), (200, 298), (222, 292), (240, 276)]))
C.append(smooth([(150, 272), (158, 296), (168, 330), (174, 366), (176, ARMS_TOP)]))
C.append(smooth([(250, 272), (242, 296), (232, 330), (226, 366), (224, ARMS_TOP)]))
C.append(smooth([(128, 284), (146, 304), (156, 326)]))
C.append(smooth([(272, 284), (254, 304), (244, 326)]))

# ── crossed arms. His RIGHT forearm lies on top (elbow at the viewer's left, wrist at the right)
# and its hand grips the left upper arm; the kada sits on that wrist. The arm is ENGRAVED like the
# face: lines run along the forearm, dense on the lit top, thinning into shadow underneath; only
# the lit top edge and the elbow get a contour line. ────────────────────────────────────────
def forearm_edge(t, top):
    """Point along the right forearm at t (0 elbow .. 1 wrist); top/bottom edge."""
    x = 48 + t * 238
    # thick and muscled near the elbow, slim at the wrist
    half = 24 - 9 * t + 4 * math.sin(min(1, t * 2.2) * math.pi) * (1 - t)
    yc = 412 - 6 * t + 3 * math.sin(t * math.pi)
    return (x, yc - half) if top else (x, yc + half)

C.append(smooth([forearm_edge(t, True) for t in [0.02, 0.15, 0.3, 0.5, 0.7, 0.88, 1.0]]))
C.append(smooth([forearm_edge(0.02, True), (40, 402), (38, 418), (44, 430), forearm_edge(0.02, False)]))
C.append(smooth([forearm_edge(t, False) for t in [0.3, 0.5, 0.7, 0.9, 1.0]]))
for k in range(9):
    f = (k + 0.6) / 10.0  # 0 top .. 1 bottom
    if f > 0.55 and k % 2:
        continue  # the shadowed underside thins out
    a = 0.08 + f * 0.1
    b = 0.95 - f * 0.12
    C.append(smooth([(forearm_edge(t, True)[0], forearm_edge(t, True)[1] * (1 - f) + forearm_edge(t, False)[1] * f)
                     for t in [a, (a + b) / 2, b]]))
# the hand round the left bicep: the back of the hand, four knuckles, fingers wrapping down
C.append(smooth([(300, 396), (314, 386), (330, 382), (346, 386), (354, 398)]))
for x, y in [(314, 389), (325, 385), (336, 385), (346, 389)]:
    C.append(smooth([(x - 3.5, y + 1.5), (x, y - 1.5), (x + 3.5, y + 1.5)]))
    C.append(smooth([(x + 0.5, y + 4), (x + 1.8, y + 15), (x + 0.5, y + 26)]))
C.append(smooth([(354, 398), (355, 412), (348, 422), (330, 424), (304, 420)]))
# the left arm continuing below the grip; the right upper arm under the elbow
C.append(smooth([(358, 400), (360, 438), (358, 478)]))
C.append(smooth([(44, 434), (42, 456), (40, 478)]))
# his left hand's fingertips showing over the right upper arm, its forearm passing beneath
C.append(smooth([(58, 438), (65, 446), (68, 458)]))
C.append(smooth([(70, 437), (78, 444), (81, 456)]))
C.append(smooth([(98, 440), (160, 452), (220, 454), (276, 446), (302, 432)]))

# ── kada: a heavy steel ring on the right wrist, seen at a slant, with its catch-light ─────
S['kada'].append(smooth([(284, 388), (278, 396), (277, 410), (281, 422), (289, 425), (296, 417), (297, 400), (292, 390)], closed=True))
S['kada'].append(smooth([(288, 392), (291, 406), (288, 420)]))

# ── Hanumanji's black thread round the neck, and the capsule on the chest ─────────────────
S['thread'].append(smooth([(168, 262), (176, 284), (188, 304), (200, 312), (212, 304), (224, 284), (232, 262)]))
S['capsule'].append("M 195.5 314 C 195.5 310 204.5 310 204.5 314 L 204.5 331 C 204.5 335 195.5 335 195.5 331 Z")
S['capsule'].append("M 195.5 320 L 204.5 320")

# ── scar under his LEFT eye (viewer's right), with stitch marks ───────────────────────────
ex, ey = (L[46][0] + L[47][0]) / 2, (L[46][1] + L[47][1]) / 2
S['scar'].append(smooth([(ex - 9, ey + 9), (ex, ey + 8), (ex + 10, ey + 5)]))
S['scar'] += [f"M {ex - 5:.1f} {ey + 5.5:.1f} L {ex - 4.5:.1f} {ey + 11.5:.1f}", f"M {ex + 0.5:.1f} {ey + 5:.1f} L {ex + 1:.1f} {ey + 11:.1f}", f"M {ex + 6:.1f} {ey + 3.5:.1f} L {ex + 6.5:.1f} {ey + 9.5:.1f}"]

# ── the bite on his LEFT shoulder (viewer's right): two arcs of tooth marks ───────────────
for t in [0.0, 0.25, 0.5, 0.75, 1.0]:
    x = 300 + t * 24
    S['bite'].append(dot(x, 300 - math.sin(t * math.pi) * 4, 1.4))
    S['bite'].append(dot(x + 1, 314 + math.sin(t * math.pi) * 4, 1.4))

# ── Rajwadi moustache: full over the lip, tapering out and turned up into fine points ──────
for s in (1, -1):
    f = lambda x: 200 + s * (x - 200)
    S['moustache'].append(smooth([(f(200), my - 8), (f(190), my - 8.5), (f(180), my - 6), (f(172), my - 3.5), (f(166), my - 3.5), (f(162), my - 7), (f(161.5), my - 11.5), (f(163.5), my - 14)]))
    S['moustache'].append(smooth([(f(200), my - 2.5), (f(189), my - 2), (f(178), my - 1), (f(170), my - 0.5), (f(164), my - 3), (f(162), my - 7)]))

# ── beard: close on the cheeks, full on the chin; the cheek line, the chin's lower edge and
# short flow strokes (his own beard shape from the photo) ──────────────────────────────────
S['beard'].append(smooth([P(3, 6, -2), (150, my - 6), (163, my - 4)]))
S['beard'].append(smooth([P(13, -6, -2), (250, my - 6), (237, my - 4)]))
S['beard'].append(smooth([P(5, -1, 6), P(6, 0, 12), P(7, 2, 18), P(8, 0, 21), P(9, -2, 18), P(10, 0, 12), P(11, 1, 6)]))
for x0, sl, y1 in [(184, -0.2, 26), (194, -0.06, 30), (206, 0.06, 30), (216, 0.2, 26)]:
    S['beard'].append(smooth([(x0 + sl * 12, my + y1 + 4), (x0 + sl * 20, my + y1 + 12)]))

# ── crescent moon (finale only), top right ────────────────────────────────────────────────
S['moon'].append("M 360 26 C 340 26 328 42 330 60 C 332 76 346 84 360 82 C 349 76 343 64 345 52 C 347 40 353 32 360 26 Z")

# ── the engraving (tone from the photo), stopped above the crossed arms ───────────────────
def clip_y(d):
    nums = [float(v) for v in d.replace('M', ' ').replace('L', ' ').split()]
    pts = list(zip(nums[0::2], nums[1::2]))
    keep = [p for p in pts if p[1] < ARMS_TOP - 3]
    return poly(keep) if len(keep) >= 2 else None

SHADE = []
for kind, d in E['paths']:
    c = clip_y(d)
    if c:
        SHADE.append(c)
# draw order for the plate: top to bottom, like a burin working down
SHADE.sort(key=lambda d: float(d.split()[2]))

order = ['contour', 'kada', 'thread', 'capsule', 'scar', 'bite', 'moustache', 'beard', 'moon']
ts = [
    "// GENERATED by tools/sigil/build_sigil.py — edit that script, not this file.",
    "// The sigil: a FRONT-FACING engraved portrait of yoKi. The face is measured from his photo",
    "// (68 landmarks, straightened); the engraving (SIGIL_SHADE) is the photo's light as parallel",
    "// lines; the defining lines and every marker are drawn around the landmarks. Stoic, fit, lean.",
    "// His LEFT side is the viewer's right: the scar sits under the viewer-right eye, the bite on the",
    "// viewer-right shoulder; the kada is on his right wrist (the forearm on top). viewBox 0 0 400 480.",
    "",
    "export const SIGIL_VIEWBOX = '0 0 400 480'",
    "",
    "export type SigilPart =",
    "  | 'contour'\n  | 'kada'\n  | 'thread'\n  | 'capsule'\n  | 'scar'\n  | 'bite'\n  | 'moustache'\n  | 'beard'\n  | 'moon'",
    "",
    "/** Paths per part. Each string is one stroke (traced in order). */",
    "export const SIGIL: Record<SigilPart, string[]> = {",
]
for k in order:
    ts.append(f"  {k}: [")
    ts += [f"    '{d}'," for d in S[k]]
    ts.append("  ],")
ts.append("}")
ts.append("")
ts.append("/** The engraving: thin hatch lines carrying the light on his face, hair and jacket. Drawn with the contour. */")
ts.append("export const SIGIL_SHADE: string[] = [")
ts += [f"  '{d}'," for d in SHADE]
ts.append("]")
ts.append("")
ts.append("/** Where his left eye is in the viewBox (the loader falls through it). */")
ts.append(f"export const SIGIL_EYE = {{ x: {ex:.1f}, y: {ey - 3:.1f} }}")
ts.append("")
# the wordmark is kept verbatim from the existing file
src = open(os.path.join(ROOT, 'src', 'ui', 'sigil', 'paths.ts')).read()
wm = src[src.index("export const WORDMARK_VIEWBOX"):]
ts.append(wm.rstrip() + "\n")
open(os.path.join(ROOT, 'src', 'ui', 'sigil', 'paths.ts'), 'w').write("\n".join(ts))

colors = dict(contour='#ede6d6', beard='#ede6d6', moustache='#ffe2a8', kada='#e6eef5', thread='#ff8c1a', capsule='#ffb35c', scar='#ff4040', bite='#ff2e4d', moon='#bfe3e8')
svg = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 480" width="800" height="960"><rect width="400" height="480" fill="#0b0b0d"/>']
svg.append('<g fill="none" stroke="#ede6d6" stroke-opacity="0.62" stroke-width="0.75" stroke-linecap="round">' + ''.join(f'<path d="{d}"/>' for d in SHADE) + '</g>')
for k in order:
    for d in S[k]:
        svg.append(f'<path d="{d}" fill="none" stroke="{colors[k]}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>')
svg.append('</svg>')
open(os.path.join(HERE, 'preview.svg'), 'w').write('\n'.join(svg))
print('contour strokes', len(C), 'shade', len(SHADE))
