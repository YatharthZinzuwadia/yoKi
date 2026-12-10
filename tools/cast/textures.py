"""
textures.py - turn MakeHuman's CC0 asset textures into the film's small, dyeable web textures.

    python tools/cast/textures.py            (needs: pip install numpy scipy pillow)

Reads every asset named in cast.json (skins are listed in SKINS below) and writes
public/textures/cast/<asset>.webp (+ <asset>_n.webp normal maps).
 - CLOTH becomes neutral grey with its logo removed, so the film can dye it any colour.
 - SKIN is graded from MakeHuman's pale photo toward Gujarati skin tones.
 - HAIR, brows and lashes become neutral (their colour comes from the film) and keep their alpha.
"""
import glob
import json
import os

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "public", "textures", "cast")
os.makedirs(OUT, exist_ok=True)
RAW = os.path.join(HERE, "out")  # make_cast.py's uncompressed GLBs (run it first)
# the newest Blender's MPFB user folder (the MakeHuman system assets)
DATA = sorted(glob.glob(os.path.join(os.environ.get("APPDATA", ""), "Blender Foundation", "Blender", "*", "extensions", ".user", "*", "mpfb", "data")))[-1]
CAST = {k: v for k, v in json.load(open(os.path.join(HERE, "cast.json"), encoding="utf-8")).items() if not k.startswith("_")}

# film name -> (MakeHuman diffuse, colour multiplier, size)
SKINS = {
    "skin_woman": ("young_lightskinned_female_diffuse3", (0.9, 0.8, 0.7), 1024),
    "skin_man": ("young_lightskinned_male_diffuse3", (0.84, 0.71, 0.6), 1024),
    "skin_man2": ("middleage_lightskinned_male_diffuse2", (0.74, 0.6, 0.49), 1024),
    "skin_oldwoman": ("old_lightskinned_female_diffuse2", (0.88, 0.76, 0.66), 1024),
    "skin_oldman": ("old_lightskinned_male_diffuse2", (0.82, 0.69, 0.58), 1024),
    "skin_king": ("young_lightskinned_male_diffuse2", (0.9, 0.79, 0.69), 2048),
}


def find(stem):
    return glob.glob(os.path.join(DATA, "*", "*", stem + ".png"))[0]


def load(path, size, mode="RGB"):
    return np.asarray(Image.open(path).convert(mode).resize((size, size), Image.LANCZOS)).astype(np.float32) / 255


def save(a, name, q=86):
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(os.path.join(OUT, name + ".webp"), quality=q, method=6)


def lum(a):
    return a[..., 0] * 0.3 + a[..., 1] * 0.59 + a[..., 2] * 0.11


def glb_uvs(path):
    """{material name: (uv[n,2], triangles[m,3])} of a (not yet packed) cast GLB."""
    b = open(path, "rb").read()
    n = int.from_bytes(b[12:16], "little")
    j, blob = json.loads(b[20:20 + n]), b[28 + n:]

    def acc(i):
        a = j["accessors"][i]
        v = j["bufferViews"][a["bufferView"]]
        dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32}[a["componentType"]]
        w = {"SCALAR": 1, "VEC2": 2}[a["type"]]
        return np.frombuffer(blob, dt, a["count"] * w, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, w)

    return {j["materials"][p["material"]]["name"]: (acc(p["attributes"]["TEXCOORD_0"]), acc(p["indices"]).reshape(-1, 3))
            for m in j["meshes"] for p in m["primitives"] if "TEXCOORD_0" in p["attributes"]}


def garment_mean(suit, y, size):
    """Per pixel: the average brightness of the garment (top or bottom) that uses that part of the texture."""
    who = next(k for k, c in CAST.items() if c.get("suit") == suit)
    uvs = glb_uvs(os.path.join(RAW, who + ".glb"))
    means, dist = [], []
    for m in ("top", "bottom"):
        if m not in uvs:
            continue
        img = Image.new("L", (size, size))
        dr = ImageDraw.Draw(img)
        uv, tri = uvs[m]
        for t in tri:
            dr.polygon([tuple(uv[i] * size) for i in t], fill=255)
        mask = np.asarray(img) > 0
        means.append(float(np.median(y[mask])))
        dist.append(distance_transform_edt(~mask))
    return np.array(means)[np.argmin(np.stack(dist), 0)] + 0.02


def cloth(name, size=1024):
    d = os.path.join(DATA, "clothes", name)
    a = load(glob.glob(os.path.join(d, "*_diffuse.png"))[0], size)
    y = lum(a)
    # logo: orange print, and anything much brighter than its surroundings on a saturated blue tee
    blue = gaussian_filter(a[..., 2] - a[..., 0], 45) > 0.08
    logo = (a[..., 0] - a[..., 2] > 0.12) & blue | (y > gaussian_filter(y, 24) * 1.18) & blue
    soft = gaussian_filter(logo.astype(np.float32), 3) > 0.03
    w = gaussian_filter((~soft).astype(np.float32), 12) + 1e-4
    fill = gaussian_filter(np.where(soft, 0, y), 12) / w
    y = np.where(soft, fill, y)
    # neutral: each garment's own average becomes mid grey; folds, fades and stripes stay
    g = np.clip(0.62 * (y / garment_mean(name, y, size)) ** 0.8, 0.04, 1)
    save(np.repeat(g[..., None], 3, 2), name)
    for n in glob.glob(os.path.join(d, "*_normal.png")):
        save(load(n, size), name + "_n", 90)


def alpha_asset(path, name, size, neutral=0.5):
    a = load(path, size, "RGBA")
    y = lum(a)
    m = a[..., 3] > 0.5
    k = neutral / max(0.02, float(y[m].mean()) if m.any() else 0.5)
    g = np.clip(y * k, 0, 1)
    # bleed colour past the alpha edge so mipmaps don't grow dark halos
    w = gaussian_filter(a[..., 3], 6) + 1e-3
    g = np.where(a[..., 3] > 0.3, g, gaussian_filter(g * a[..., 3], 6) / w)
    save(np.dstack([g, g, g, a[..., 3]]), name, 88)


for n, (src, tint, size) in SKINS.items():
    a = load(find(src), size)
    # a little less pink, then the tone
    g = lum(a)[..., None]
    save((g + (a - g) * (0.72 if "old" in n else 0.95)) * np.array(tint, np.float32), n, 88)
for suit in sorted({c["suit"] for c in CAST.values() if c.get("suit")}):
    cloth(suit)
for s in sorted({c["shoes"] for c in CAST.values() if c.get("shoes")}):
    save(load(glob.glob(os.path.join(DATA, "clothes", s, "*_diffuse.png"))[0], 512), s)
for h in sorted({c["hair"] for c in CAST.values() if c.get("hair")}):
    alpha_asset(glob.glob(os.path.join(DATA, "hair", h, "*_diffuse.png"))[0], h, 1024, 0.45)
for b in sorted({c.get("brow", "eyebrow001") for c in CAST.values()}):
    alpha_asset(os.path.join(DATA, "eyebrows", b, b + ".png"), b, 256)
for e in sorted({c.get("lash", "eyelashes01") for c in CAST.values()}):
    alpha_asset(os.path.join(DATA, "eyelashes", e, e + ".png"), e, 256)
save(load(os.path.join(DATA, "eyes", "materials", "brown_eye.png"), 512), "eye")
save(load(os.path.join(DATA, "teeth", "teeth_base", "teeth.png"), 256), "teeth")
print("wrote", len(os.listdir(OUT)), "textures,", sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)) // 1024, "KB")
