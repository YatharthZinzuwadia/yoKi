"""
skin_maps.py — bake "where on the hand is this?" into the POV arm models, as vertex colours.

    python tools/models/skin_maps.py public/models/arm-adult.glb public/models/arm-teen.glb ...
    (or with Blender's bundled Python:  blender -b --python tools/models/skin_maps.py -- <files>)

WHY
The arms come from MakeHuman (tools/blender/make_body.py) with no skin texture, so they
rendered as smooth plastic. A real hand is not one colour: nails are pale and glossy, the
fingertips and knuckles are redder, the palm is lighter than the back, creases are darker.
This script works those regions out from the skeleton and the mesh, and writes them into
a COLOR_0 attribute (RGBA, one value per vertex) that src/gl/materials/skin.ts reads:

    R = nail        0 = skin, ~0.7 = nail plate, 1 = the white free edge
    G = blood       0..1 extra redness (fingertips, knuckles, palm heel, elbow)
    B = cavity      0..1 how concave the surface is here (creases, between fingers)
    A = palm side   0 = back of the hand / outer forearm, 1 = palm / inner forearm

HOW
• Bone joint positions come from the skin's inverse bind matrices (inverse → bind pose).
• "Back of the hand" (dorsal) is the normal of the plane through the wrist, index knuckle
  and little-finger knuckle, signed so the thumb is on the palm side.
• A nail is: skin of the last finger bone, past ~25% of its length, on the dorsal side of
  the bone axis. The free edge is the last ~10%.
• Cavity is mean curvature from the triangle mesh: the average neighbour minus the vertex,
  along the normal (positive = concave).
The original file is rewritten in place with only the attribute added (rig untouched).
Pure numpy: no Blender needed, but it runs inside Blender's Python too.
"""

import json
import struct
import sys

import numpy as np

FINGERS = ["thumb", "index", "middle", "ring", "pinky"]
COMP = {5126: np.float32, 5123: np.uint16, 5121: np.uint8, 5125: np.uint32}
NCOMP = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


def read_glb(path):
    """Return (json, binary chunk) of a .glb."""
    b = open(path, "rb").read()
    jlen = struct.unpack("<I", b[12:16])[0]
    j = json.loads(b[20 : 20 + jlen])
    blen = struct.unpack("<I", b[20 + jlen : 24 + jlen])[0]
    return j, bytearray(b[28 + jlen : 28 + jlen + blen])


def write_glb(path, j, bin_):
    """Write json + binary back as a .glb (both chunks padded to 4 bytes, as the spec asks)."""
    js = json.dumps(j, separators=(",", ":")).encode()
    js += b" " * ((4 - len(js) % 4) % 4)
    bin_ = bytes(bin_) + b"\0" * ((4 - len(bin_) % 4) % 4)
    total = 12 + 8 + len(js) + 8 + len(bin_)
    with open(path, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, total))
        f.write(struct.pack("<II", len(js), 0x4E4F534A) + js)
        f.write(struct.pack("<II", len(bin_), 0x004E4942) + bin_)


def accessor(j, bin_, i):
    """An accessor as a numpy array of shape (count, components). Assumes tightly packed views."""
    a = j["accessors"][i]
    bv = j["bufferViews"][a["bufferView"]]
    n = NCOMP[a["type"]]
    start = bv.get("byteOffset", 0) + a.get("byteOffset", 0)
    return np.frombuffer(bin_, dtype=COMP[a["componentType"]], count=a["count"] * n, offset=start).reshape(a["count"], n)


def smooth(e0, e1, x):
    """GLSL smoothstep, vectorised."""
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def bake(path):
    j, bin_ = read_glb(path)
    prim = j["meshes"][0]["primitives"][0]
    if "COLOR_0" in prim["attributes"]:
        print(f"{path}: already baked, skipping")
        return
    P = accessor(j, bin_, prim["attributes"]["POSITION"]).astype(np.float64)
    N = accessor(j, bin_, prim["attributes"]["NORMAL"]).astype(np.float64)
    J = accessor(j, bin_, prim["attributes"]["JOINTS_0"]).astype(np.int32)
    W = accessor(j, bin_, prim["attributes"]["WEIGHTS_0"]).astype(np.float64)
    if W.max() > 1.5:  # weights stored as normalized integers (0..255 or 0..65535)
        W = W / W.max()
    idx = accessor(j, bin_, prim["indices"]).reshape(-1, 3).astype(np.int64)
    skin = j["skins"][0]
    names = [j["nodes"][n]["name"] for n in skin["joints"]]
    ibm = accessor(j, bin_, skin["inverseBindMatrices"]).reshape(-1, 4, 4)
    # joint position in mesh space = translation of the inverse of the inverse bind matrix
    # (glTF stores matrices column-major, hence the transpose)
    head = {n: np.linalg.inv(m.T)[:3, 3] for n, m in zip(names, ibm)}
    bi = {n: k for k, n in enumerate(names)}

    def weight(bone):
        """Per-vertex skin weight of one bone (sum over the 4 influence slots)."""
        return (W * (J == bi[bone])).sum(1)

    # hand size: wrist → middle knuckle; every distance below scales with it (baby … adult)
    H, I, M, Pk = head["hand_r"], head["index_01_r"], head["middle_01_r"], head["pinky_01_r"]
    L = np.linalg.norm(M - H)
    # back of the hand: normal of the knuckle plane, signed so the thumb tip is on the other side
    n = np.cross(I - H, Pk - H)
    n /= np.linalg.norm(n)
    thumb_tip = head["thumb_03_r"] + (head["thumb_03_r"] - head["thumb_02_r"])
    dorsal = -n if np.dot(thumb_tip - H, n) > 0 else n

    nail = np.zeros(len(P))
    blood = np.zeros(len(P))
    for f in FINGERS:
        h2, h3 = head[f"{f}_02_r"], head[f"{f}_03_r"]
        axis = (h3 - h2) * 1.15  # the last bone ends ~15% past the previous segment's length
        tail = h3 + axis
        a = tail - h3
        t = ((P - h3) @ a) / (a @ a)
        radial = P - h3 - np.outer(t, a)
        rlen = np.linalg.norm(radial, axis=1) + 1e-9
        # the nail faces the back of the hand; the thumb's nail is turned ~60° toward the index
        face = dorsal if f != "thumb" else (dorsal * 0.55 + np.cross(a, dorsal) * (1 if np.dot(np.cross(a, dorsal), I - H) > 0 else -1) / np.linalg.norm(a) * 0.85)
        face = face - a * (face @ a) / (a @ a)
        face /= np.linalg.norm(face)
        side = (radial @ face) / rlen
        w3 = weight(f"{f}_03_r")
        on = (w3 > 0.3) & (t > 0.22) & (t < 1.25)
        mask = smooth(0.5, 0.72, side) * smooth(0.22, 0.34, t) * on
        free = smooth(0.95, 1.08, t)
        nail = np.maximum(nail, mask * (0.7 + 0.3 * free))
        # fingertip pads and the whole last segment are redder (thin skin, lots of blood)
        blood = np.maximum(blood, on * smooth(0.45, 0.95, t) * 0.85 * (1 - mask))
        # knuckles: dorsal skin around each finger joint
        for k in ("01", "02", "03"):
            c = head[f"{f}_{k}_r"]
            d = np.linalg.norm(P - c, axis=1)
            dors = np.clip(((P - c) @ dorsal) / (d + 1e-9), 0, 1)
            blood = np.maximum(blood, smooth(L * 0.16, L * 0.06, d) * dors * (0.75 if k == "01" else 0.55))

    # palm side (also the inner forearm): the normal looks away from the back of the hand
    hand_w = sum(weight(b) for b in names if b.endswith("_r") and (b.startswith(tuple(FINGERS)) or b == "hand_r"))
    fore_w = weight("lowerarm_r")
    palm = smooth(-0.15, 0.55, N @ -dorsal) * np.clip(hand_w + fore_w * 0.6, 0, 1)
    # the heel of the palm and the elbow point are pinker
    blood = np.maximum(blood, palm * smooth(L * 0.9, L * 0.3, np.linalg.norm(P - H, axis=1)) * 0.35)
    elbow = head["lowerarm_r"]
    blood = np.maximum(blood, smooth(L * 0.6, L * 0.15, np.linalg.norm(P - elbow, axis=1)) * 0.3)

    # cavity: (mean of the neighbours − vertex) · normal, in units of the local edge length
    nb_sum = np.zeros_like(P)
    nb_cnt = np.zeros(len(P))
    for a_, b_ in ((0, 1), (1, 2), (2, 0)):
        np.add.at(nb_sum, idx[:, a_], P[idx[:, b_]])
        np.add.at(nb_cnt, idx[:, a_], 1)
        np.add.at(nb_sum, idx[:, b_], P[idx[:, a_]])
        np.add.at(nb_cnt, idx[:, b_], 1)
    lap = nb_sum / np.maximum(nb_cnt, 1)[:, None] - P
    edge = np.linalg.norm(lap, axis=1) + 1e-9
    concave = (lap * N).sum(1) / edge
    cavity = smooth(0.05, 0.45, concave)
    # one smoothing pass (average with neighbours) so cavity reads as soft occlusion, not noise
    cs = np.zeros(len(P))
    np.add.at(cs, idx.ravel(), np.repeat(cavity[idx].mean(1), 3))
    cnt = np.bincount(idx.ravel(), minlength=len(P))
    cavity = 0.5 * cavity + 0.5 * cs / np.maximum(cnt, 1)

    col = np.stack([nail, np.clip(blood, 0, 1), cavity, palm], 1).astype(np.float32)

    # append the attribute: new buffer view + accessor at the end of the binary chunk
    # (a fresh copy: the numpy views above still hold the original buffer)
    bin_ = bytearray(bytes(bin_))
    pad = (4 - len(bin_) % 4) % 4
    bin_ += b"\0" * pad
    off = len(bin_)
    bin_ += col.tobytes()
    j["bufferViews"].append({"buffer": 0, "byteOffset": off, "byteLength": col.nbytes, "target": 34962})
    j["accessors"].append({"bufferView": len(j["bufferViews"]) - 1, "componentType": 5126, "count": len(col), "type": "VEC4"})
    prim["attributes"]["COLOR_0"] = len(j["accessors"]) - 1
    j["buffers"][0]["byteLength"] = len(bin_)
    write_glb(path, j, bin_)
    print(f"{path}: nails {int((nail > 0.5).sum())} verts, palm {int((palm > 0.5).sum())}, blood mean {blood.mean():.3f}")


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
    for p in args:
        bake(p)
