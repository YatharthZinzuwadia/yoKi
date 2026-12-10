"""
make_cast.py - build the film's clothed, textured, acting people (headless Blender + MPFB2).

    blender -b -P tools/cast/make_cast.py -- father mother      (some)
    blender -b -P tools/cast/make_cast.py -- all                (everyone in cast.json)

Each entry of cast.json becomes tools/cast/out/<name>.glb (then `node tools/cast/pack.mjs` compresses it
into public/models/cast): one skeleton (the same
"game_engine" bones every clip and pose in the film already drives) and one mesh per MATERIAL
NAME: skin, eye, brow, lash, teeth, hair, top, bottom, shoes, sari, blouse, gold...
Textures are NOT in the GLB. src/gl/parts/cast.ts gives every material name its texture and colour,
so five people can share one skin and one shirt can be dyed any colour.

HOW IT WORKS
 1. MakeHuman base mesh + macro sliders + detail targets = the body.
 2. MakeHuman clothes/hair/eyes (.mhclo, CC0) are fitted to that body and take its bone weights.
 3. GARMENTS MADE HERE (sari, kurta, dress, fur mantle): MakeHuman's base mesh carries invisible
    helper surfaces (a skirt, full-body tights) that follow every body shape and are already
    weighted. We cut pieces out of them, push them off the skin, pleat them, and give them UVs.
 4. FACES ACT: each expression (shout, smile, sad, anger, shut) is a mix of MakeHuman's expression
    units. We store it as a glTF morph target on the skin, and re-fit brows, lashes, eyes and teeth
    under the same expression so they move with it.
 5. Skin hidden by clothes is deleted (nothing pokes through, fewer vertices).
 6. Vertex colours on the skin carry beard, moustache, kajal, lipstick and sindoor.
"""
import json
import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector, kdtree
from mathutils.bvhtree import BVHTree

try:
    from bl_ext.blender_org.mpfb.services.humanservice import HumanService
    from bl_ext.blender_org.mpfb.services.locationservice import LocationService
    from bl_ext.blender_org.mpfb.services.targetservice import TargetService
    from bl_ext.blender_org.mpfb.services.clothesservice import ClothesService
except ImportError:
    from bl_ext.user_default.mpfb.services.humanservice import HumanService
    from bl_ext.user_default.mpfb.services.locationservice import LocationService
    from bl_ext.user_default.mpfb.services.targetservice import TargetService
    from bl_ext.user_default.mpfb.services.clothesservice import ClothesService

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(HERE, "out")  # raw GLBs, not in git; pack.mjs compresses them into public/models/cast
CAST = json.load(open(os.path.join(HERE, "cast.json"), encoding="utf-8"))
USER = LocationService.get_user_data()  # the MakeHuman system assets live here
TARGETS = LocationService.get_mpfb_data("targets")

# expressions as mixes of MakeHuman expression units ("*" = left and right)
EXPR = {
    "shout": {"mouth-open": 0.85, "mouth-upward-retraction": 0.35, "eyebrows-*-down": 0.9, "nose-*-elevation": 0.5, "eye-*-opened-up": 0.3},
    "smile": {"mouth-corner-puller": 0.9, "mouth-part-later": 0.35, "eye-*-slit": 0.35, "eyebrows-*-up": 0.15},
    "sad": {"mouth-depression": 0.8, "eyebrows-*-inner-up": 1.0, "eye-*-slit": 0.35, "mouth-compression": 0.2},
    "anger": {"eyebrows-*-down": 1.0, "mouth-compression": 0.6, "nose-*-dilatation": 0.5, "eye-*-slit": 0.3},
    "shut": {"eye-*-closure": 1.0},
}


def active(ob):
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob


def mat(name):
    """One shared, empty material per name (the film replaces it by name)."""
    m = bpy.data.materials.get(name)
    return m or bpy.data.materials.new(name)


def set_mat(ob, name):
    ob.data.materials.clear()
    ob.data.materials.append(mat(name))


def mixed_coords(ob):
    """Vertex positions with the current shape-key mix applied (object space)."""
    kb = ob.data.shape_keys
    if not kb:
        return [v.co.copy() for v in ob.data.vertices]
    base = kb.reference_key
    ref = [d.co.copy() for d in base.data]
    out = [c.copy() for c in ref]
    for k in kb.key_blocks:
        if k == base or abs(k.value) < 1e-5 or k.mute:
            continue
        for i, d in enumerate(k.data):
            out[i] += (d.co - ref[i]) * k.value
    return out


def weights_of(ob):
    """Per vertex: {group name: weight}."""
    names = {g.index: g.name for g in ob.vertex_groups}
    return [{names[g.group]: g.weight for g in v.groups} for v in ob.data.vertices]


def keep_verts(ob, keep):
    """Delete every vertex whose index is not in `keep` (shape keys survive: bmesh)."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.index not in keep], context="VERTS")
    bm.to_mesh(ob.data)
    bm.free()


def new_mesh(name, verts, faces, uvs=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if uvs:
        layer = me.uv_layers.new(name="UVMap")
        for loop in me.loops:
            layer.data[loop.index].uv = uvs[loop.vertex_index]
    for p in me.polygons:
        p.use_smooth = True
    return ob


def bind(ob, rig, vgroups):
    """Give `ob` bone weights: vgroups = per-vertex {bone: w}; normalised, at most 4 bones."""
    weigh(ob, vgroups)
    m = ob.modifiers.new("Armature", "ARMATURE")
    m.object = rig
    ob.parent = rig


def weigh(ob, vgroups):
    for i, w in enumerate(vgroups):
        top = sorted(w.items(), key=lambda x: -x[1])[:4]
        s = sum(x for _, x in top) or 1
        for n, x in top:
            g = ob.vertex_groups.get(n) or ob.vertex_groups.new(name=n)
            g.add([i], x / s, "REPLACE")


def normals(co, faces):
    n = [Vector() for _ in co]
    for f in faces:
        a, b, c = co[f[0]], co[f[1]], co[f[2]]
        fn = (b - a).cross(c - a)
        for i in f:
            n[i] += fn
    return [x.normalized() if x.length > 1e-12 else Vector((0, 0, 1)) for x in n]


class Body:
    """The baked body as plain data, for cutting garments and finding landmarks."""

    def __init__(self, ob, rig):
        self.ob, self.rig = ob, rig
        self.bones = {b.name for b in rig.data.bones}
        self.co = mixed_coords(ob)
        self.w = weights_of(ob)
        self.bw = [{k: v for k, v in w.items() if k in self.bones} for w in self.w]
        self.faces = [tuple(p.vertices) for p in ob.data.polygons]
        self.isbody = [w.get("body", 0) > 0.5 for w in self.w]
        self.bodyf = [f for f in self.faces if all(self.isbody[i] for i in f)]
        self.bvh = BVHTree.FromPolygons(self.co, self.bodyf)
        self.bvh_t = self.bvh
        self.idx = [i for i, b in enumerate(self.isbody) if b]
        self.kd = kdtree.KDTree(len(self.idx))
        for i in self.idx:
            self.kd.insert(self.co[i], i)
        self.kd.balance()
        self.j = {b.name: b.head_local.copy() for b in rig.data.bones}

    def near(self, p, n=6):
        """Blend the bone weights of the n nearest skin vertices."""
        acc = {}
        for _, i, d in self.kd.find_n(p, n):
            k = 1 / (d + 0.01)
            for b, x in self.bw[i].items():
                acc[b] = acc.get(b, 0) + x * k
        return acc

    def group(self, *names):
        return [i for i, w in enumerate(self.w) if any(w.get(n, 0) > 0.5 for n in names)]

    def arm_t(self, w, c):
        """0 at the shoulder, 1 at the elbow, 2 at the wrist (sleeve lengths); -1 = not an arm."""
        for s in ("l", "r"):
            hand = w.get(f"hand_{s}", 0) + sum(x for k, x in w.items() if k.endswith("_" + s) and k.split("_")[0] in ("thumb", "index", "middle", "ring", "pinky"))
            if hand > 0.5:
                return 2.5
            if w.get(f"lowerarm_{s}", 0) + w.get(f"upperarm_{s}", 0) > 0.4:
                a, e, h = self.j[f"upperarm_{s}"], self.j[f"lowerarm_{s}"], self.j[f"hand_{s}"]
                t = (c - a).dot(e - a) / (e - a).length_squared
                return max(0, t) if t < 1 else 1 + (c - e).dot(h - e) / (h - e).length_squared
        return -1


def cut(B, name, source, pick, push, smooth=0, thick=0.0, hides=True):
    """Cut a garment out of a helper surface ('helper-tights', 'helper-skirt' or 'body').
    pick(co, weights) -> a signed distance: >= 0 keeps the point, and faces are cut exactly where it
    crosses 0, so hems and necklines are clean lines, not the mesh's own zigzag. push = metres off the surface (number or function)."""
    src = set(B.group(source))
    d = {i: float(pick(B.co[i], B.bw[i])) for i in src}
    co, wt, m, fs = [], [], {}, []

    def vert(i, j=None):
        """A kept vertex, or the point where edge i-j crosses the cutting line."""
        key = i if j is None else (min(i, j), max(i, j))
        if key not in m:
            m[key] = len(co)
            if j is None:
                co.append(B.co[i].copy())
                wt.append(B.bw[i])
            else:
                t = d[i] / (d[i] - d[j])
                co.append(B.co[i].lerp(B.co[j], t))
                wt.append({b: B.bw[i].get(b, 0) * (1 - t) + B.bw[j].get(b, 0) * t for b in {*B.bw[i], *B.bw[j]}})
        return m[key]

    for f in B.faces:
        if not all(i in src for i in f) or all(d[i] < 0 for i in f):
            continue
        poly = []
        for a, b in zip(f, f[1:] + f[:1]):
            if d[a] >= 0:
                poly.append(vert(a))
            if (d[a] >= 0) != (d[b] >= 0):
                poly.append(vert(a, b))
        poly = list(dict.fromkeys(poly))
        if len(poly) > 2:
            fs.append(tuple(poly))
    if not fs:
        raise SystemExit(f"garment {name}: nothing selected from {source}")
    # hem vertices only slide along the hem when the cloth relaxes
    count = {}
    for f in fs:
        for a, b in zip(f, f[1:] + f[:1]):
            e = (min(a, b), max(a, b))
            count[e] = count.get(e, 0) + 1
    hem = {}
    for (a, b), n in count.items():
        if n == 1:
            hem.setdefault(a, []).append(b)
            hem.setdefault(b, []).append(a)
    nb = [set() for _ in co]
    for f in fs:
        for a, b in zip(f, f[1:] + f[:1]):
            nb[a].add(b)
            nb[b].add(a)
    for i, n in hem.items():
        nb[i] = set(n)
    # relax: cloth does not follow every muscle, it bridges the hollows
    for _ in range(smooth):
        co = [co[i].lerp(sum((co[j] for j in nb[i]), Vector()) / len(nb[i]), 0.5) if nb[i] else co[i] for i in range(len(co))]
    nn = normals(co, fs)
    for i in range(len(co)):
        co[i] = co[i] + nn[i] * (push(co[i]) if callable(push) else push)
        # relaxing may sink cloth into the skin: lift it back out. Away from the hem, cloth that hides
        # its skin may sink 7 mm (that skin is deleted), so it bridges the body instead of copying it
        hit = B.bvh.find_nearest(co[i])
        least = 0.004 if i in hem or not hides else -0.007
        if hit[0] is not None and (co[i] - hit[0]).length < 0.05 and (co[i] - hit[0]).dot(hit[1]) < least:
            co[i] = hit[0] + hit[1] * 0.006
    # UVs: around the body (u) and up it (v), in metres, so weave and prints keep their scale
    uvs = [(math.atan2(c.x, -c.y) / math.tau * 1.1, c.z) for c in co]
    ob = new_mesh(name, co, fs, uvs)
    bind(ob, B.rig, [w if w else B.near(co[k]) for k, w in enumerate(wt)])
    if thick:
        apply_first(ob, "SOLIDIFY", thickness=thick, offset=-1)
    return ob


def apply_first(ob, kind, **props):
    """Add a modifier ahead of the armature and apply it."""
    active(ob)
    m = ob.modifiers.new("Mod", kind)
    for k, v in props.items():
        setattr(m, k, v)
    bpy.ops.object.modifier_move_to_index(modifier="Mod", index=0)
    bpy.ops.object.modifier_apply(modifier="Mod")


def pallu(B, name, width=0.24, end=0.62):
    """The sari's loose end: from the right hip across the chest, over the left shoulder, down the back."""
    hip, sh = B.j["pelvis"].z, B.j["upperarm_l"]
    rows, cols, co, uvs, faces = 46, 11, [], [], []
    axis = B.j["spine_02"].copy()
    down = Vector((0, 0, -1))

    def ring(theta, z, off):
        """The cloth point at angle theta (0 front, + toward the left arm), height z, pushed out."""
        d = Vector((math.sin(theta), -math.cos(theta), 0))
        hit = B.bvh_t.ray_cast(Vector((axis.x, axis.y, z)) + d * 0.22, -d)
        return (hit[0] if hit[0] else Vector((axis.x, axis.y, z)) + d * 0.12) + d * off

    sx = sh.x * 0.68  # where it crosses the shoulder
    # (rays start just above the shoulder: from higher up they would hit the head)
    top = B.bvh_t.ray_cast(Vector((sx, sh.y, sh.z + 0.1)), down)[0]
    topz = top.z if top else sh.z + 0.03
    for r in range(rows):
        t = r / (rows - 1)
        for c in range(cols):
            k = c / (cols - 1) - 0.5
            pleat = 0.005 * math.cos(c * math.pi)
            if t < 0.5:  # front: right hip to the top of the shoulder
                s = t / 0.5
                th = math.radians(-115 + 150 * s ** 0.85)
                z = hip + 0.04 + (topz - 0.09 - hip) * s ** 1.25
                w = width * (1 - 0.35 * s)
                p = ring(th + k * 0.35 * s, z + k * w * (1 - 0.5 * s), 0.014 + pleat)
            elif t < 0.6:  # over the shoulder
                s = (t - 0.5) / 0.1
                x, y = sx - k * width * 0.36, sh.y - 0.08 + 0.17 * s
                hit = B.bvh_t.ray_cast(Vector((x, y, sh.z + 0.1)), down)[0]
                p = (hit or Vector((x, y, topz))) + Vector((0, 0, 0.014 + pleat))
            else:  # hanging down the back
                s = (t - 0.6) / 0.4
                z = topz - 0.05 - s * end
                x = sx * (1 - 0.15 * s) - k * width * (0.36 + 0.64 * s)
                hit = B.bvh_t.ray_cast(Vector((x, sh.y + 0.5, z)), Vector((0, -1, 0)))[0]
                p = Vector((x, (hit.y if hit else sh.y + 0.1) + 0.02 + pleat * 2, z))
            co.append(p)
            uvs.append((k + 0.5, t * 5))
    for r in range(rows - 1):
        for c in range(cols - 1):
            a = r * cols + c
            faces.append((a, a + 1, a + cols + 1, a + cols))
    # relax along the length so the three parts join without a kink (edges stay)
    for _ in range(6):
        co = [co[i] if i < cols or i >= len(co) - cols else co[i] * 0.4 + (co[i - cols] + co[i + cols]) * 0.3 for i in range(len(co))]
    for i, p in enumerate(co):
        hit = B.bvh_t.find_nearest(p)
        if hit[0] is not None and (p - hit[0]).length < 0.06 and (p - hit[0]).dot(hit[1]) < 0.008:
            co[i] = hit[0] + hit[1] * 0.012
    ob = new_mesh(name, co, faces, uvs)
    # weights from the torso only: a swinging arm must not drag the cloth with it
    ws = [{b: x for b, x in B.near(p, 10).items() if b.startswith(("spine", "pelvis"))} or {"spine_02": 1} for p in co]
    bind(ob, B.rig, ws)
    return ob


def torus(B, name, centre, normal, r, tube, bone, seg=28, sides=8):
    """A ring bound rigidly to one bone (bangles, hoops, the kada)."""
    n = normal.normalized()
    a = n.orthogonal().normalized()
    b = n.cross(a)
    co, faces = [], []
    for i in range(seg):
        u = i / seg * math.tau
        d = a * math.cos(u) + b * math.sin(u)
        for j in range(sides):
            v = j / sides * math.tau
            co.append(centre + d * (r + tube * math.cos(v)) + n * (tube * math.sin(v)))
    for i in range(seg):
        for j in range(sides):
            faces.append((i * sides + j, ((i + 1) % seg) * sides + j, ((i + 1) % seg) * sides + (j + 1) % sides, i * sides + (j + 1) % sides))
    ob = new_mesh(name, co, faces, [(0, 0)] * len(co))
    bind(ob, B.rig, [{bone: 1.0}] * len(co))
    return ob


def smoothstep(a, b, x):
    t = max(0, min(1, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def paint_face(ob, B, paint):
    """Vertex colours (multiplied into the skin): beard, moustache, kajal, lips, sindoor."""
    ss = smoothstep
    col = ob.data.color_attributes.new(name="Color", type="FLOAT_COLOR", domain="POINT")
    head, L = B.j["head"], B.landmarks
    mouth, eyes = L["mouth"], (L["eye_l"], L["eye_r"])
    s = (eyes[0] - eyes[1]).length / 0.064  # face size relative to an adult's
    for i, v in enumerate(ob.data.vertices):
        p = v.co
        c = [1.0, 1.0, 1.0]
        if B.isbody[i] and p.z > head.z - 0.1 * s:
            dx, dz, dy = abs(p.x) / s, (p.z - mouth.z) / s, (p.y - mouth.y) / s
            lips = math.exp(-((dx / 0.024) ** 4) - ((dz / 0.009) ** 2)) if dy < 0.03 else 0
            dark = 1.0
            if "moustache" in paint and dy < 0.045:
                line = 0.0135 - dx * 0.17  # it droops toward the corners
                k = math.exp(-(((dz - line) / 0.0065) ** 2)) * (1 - ss(0.027, 0.037, dx))
                dark *= 1 - paint["moustache"] * min(1, k * 1.3) * (1 - lips * 0.8)
            if "beard" in paint:
                # chin and jaw, climbing toward the ears as it goes back; clear of lips and cheeks
                edge = -0.006 + max(0, dx - 0.022) * 0.95
                jaw = ss(edge + 0.008, edge - 0.006, dz) * ss(-0.075, -0.05, dz)
                burn = ss(0.052, 0.062, dx) * ss(0.075, 0.06, dz) * ss(-0.03, 0.0, dz) * ss(0.1, 0.08, dy)
                k = max(jaw, burn) * (1 - lips) * ss(0.115, 0.09, dy)
                dark *= 1 - paint["beard"] * k
            c = [x * dark for x in c]
            # the mouth's inside (skin with lips in front of it) is dark and wet, not face-coloured
            if dx < 0.04 and -0.05 < dz < 0.04 and 0.004 < dy < 0.09:
                hit = B.bvh.ray_cast(p + Vector((0, -0.002, 0)), Vector((0, -1, 0)), 0.1)
                if hit[0] is not None:
                    c = [0.3, 0.08, 0.07]
            if "lips" in paint:
                c = [a * (1 - lips) + a * b * lips for a, b in zip(c, paint["lips"])]
            if "kajal" in paint:
                for e in eyes:
                    d = ((p.x - e.x) / (0.018 * s)) ** 2 + ((p.z - e.z) / (0.0085 * s)) ** 2
                    if p.y < e.y + 0.01:
                        c = [a * (1 - paint["kajal"] * math.exp(-((d - 1) ** 2) * 3)) for a in c]
            if "sindoor" in paint and abs(p.x) < 0.004 and p.z > eyes[0].z + 0.06 * s and p.y < head.y + 0.02:
                c = [0.7, 0.06, 0.04]
        col.data[i].color = (*c, 1)


def record_expressions(body, face):
    """Offsets of skin and face assets under each expression (see the header, point 4)."""
    base = {o.name: mixed_coords(o) for o in [body] + face}
    deltas = {}
    for ex, mix in EXPR.items():
        before = {k.name for k in body.data.shape_keys.key_blocks}
        for unit, w in mix.items():
            for u in ([unit.replace("*", s) for s in ("left", "right")] if "*" in unit else [unit]):
                TargetService.load_target(body, os.path.join(TARGETS, "expression", "units", "caucasian", u + ".target.gz"), weight=w)
        bpy.context.view_layer.update()
        deltas[ex] = {body.name: [a - b for a, b in zip(mixed_coords(body), base[body.name])]}
        for o in face:
            ClothesService.fit_clothes_to_human(o, body, set_parent=False)
            deltas[ex][o.name] = [v.co - b for v, b in zip(o.data.vertices, base[o.name])]
        for k in [k for k in body.data.shape_keys.key_blocks if k.name not in before]:
            body.shape_key_remove(k)
    for o in face:
        ClothesService.fit_clothes_to_human(o, body, set_parent=False)
    return deltas


def make_garment(B, g):
    """Build one entry of a person's "garments" list (see cast.json)."""
    kind, label, push = g["kind"], g["mat"], g.get("push", 0.008)
    z = {n: v.z for n, v in B.j.items()}
    neck, chest = B.j["neck_01"], B.j["spine_03"]
    if kind == "upper":  # blouse, tee, kurta: from `low` up; sleeves to `sleeve` (0 shoulder .. 2 wrist)
        low, scoop = z["pelvis"] + (z["spine_03"] - z["pelvis"]) * g["low"], g.get("scoop", 0.0)

        def pick(c, w):
            a = B.arm_t(w, c)
            if a >= 0:
                return (g["sleeve"] - a) * 0.27
            mid = max(0, 1 - abs(c.x) / 0.1)
            if g.get("strap") and c.z > chest.z + g.get("bust", 0.05):  # straps instead of shoulders
                return 0.02 - abs(abs(c.x) - g["strap"])
            return min(c.z - low, neck.z + 0.015 - scoop * mid * (1 if c.y < neck.y else 0.4) - c.z)

        return cut(B, label, "helper-tights", pick, push, smooth=g.get("smooth", 10), thick=g.get("thick", 0), hides=g.get("hides", True))
    if kind == "legs":  # trousers, shorts, stockings: from `high` above the hips down to `low` metres
        hi, fl = z["pelvis"] + g.get("high", 0.1), g.get("flare", 0)
        return cut(B, label, "helper-tights", lambda c, w: min(c.z - g["low"], hi - c.z) if B.arm_t(w, c) < 0 else -0.05,
                   lambda c: push + fl * max(0, 1 - c.z / z["pelvis"]), smooth=g.get("smooth", 2), thick=g.get("thick", 0))
    if kind == "skirt":  # sari, dress, kurta tail, tunic
        hi, pl, fl, dep, cx = z["pelvis"] + g.get("high", 0.1), g.get("pleats", 0), g.get("flare", 1.0), g.get("depth", 0.012), B.j["pelvis"]
        ob = cut(B, label, "helper-skirt", lambda c, w: min(c.z - g["low"], hi - c.z), push)
        apply_first(ob, "SUBSURF", levels=g.get("sub", 1))  # pleats need more columns than the helper has
        for v in ob.data.vertices:
            c = v.co
            dx, dy = c.x - cx.x, c.y - cx.y
            r = math.hypot(dx, dy) or 1e-6
            t, th = max(0, min(1, (hi - c.z) / hi)), math.atan2(dx, -dy)
            # a sari's pleats are tucked at the front centre; a dress is pleated all the way round
            amount = math.exp(-((th / 0.5) ** 2)) if g.get("front") else 1
            r2 = r * (1 + (fl - 1) * t) + dep * t ** 0.6 * math.cos(th * pl) * amount
            v.co = Vector((cx.x + dx / r * r2, cx.y + dy / r * r2, c.z))
        # one tube of cloth, not two trouser legs: each side follows its own leg and the middle
        # follows both, so a stride stretches the skirt instead of splitting it
        ob.vertex_groups.clear()
        ws, knee = [], z["calf_l"]
        for v in ob.data.vertices:
            side = smoothstep(-0.17, 0.17, v.co.x - cx.x)
            leg = smoothstep(cx.z + 0.04, cx.z - 0.2, v.co.z) * 0.92
            calf = smoothstep(knee + 0.1, knee - 0.25, v.co.z) * 0.6
            ws.append({"pelvis": 1 - leg, "thigh_l": leg * side * (1 - calf), "thigh_r": leg * (1 - side) * (1 - calf),
                       "calf_l": leg * side * calf, "calf_r": leg * (1 - side) * calf})
        weigh(ob, ws)
        return ob
    if kind == "pallu":
        return pallu(B, label, g.get("width", 0.24), g.get("end", 0.62))
    if kind == "mantle":  # the king's fur: shoulders, upper back and chest, thick and heavy
        def pickm(c, w):
            a = B.arm_t(w, c)
            if a >= 0:
                return (g.get("sleeve", 0.55) - a) * 0.27
            back = c.y > chest.y
            low = chest.z - (g.get("back", 0.12) if back else -0.02) + (0 if back else 0.07 * max(0, 1 - abs(c.x) / 0.12))
            return min(c.z - low, neck.z + 0.05 - c.z)

        return cut(B, label, "helper-tights", pickm, lambda c: push + 0.03 * min(1, abs(c.x) / 0.18), smooth=8)
    if kind == "cuff":  # bracers, bandages, armlets: a sleeve round one limb between two fractions
        p0, ax = B.j[g["bone"]], B.j[g["next"]] - B.j[g["bone"]]

        def pickc(c, w):
            t = (c - p0).dot(ax) / ax.length_squared
            return min((t - g["from"]) * ax.length, (g["to"] - t) * ax.length, g.get("reach", 0.1) - (c - p0 - ax * t).length)

        return cut(B, label, "body", pickc, push, smooth=g.get("smooth", 1), thick=g.get("thick", 0.004))
    if kind == "boots":
        return cut(B, label, "body", lambda c, w: g["high"] - c.z, lambda c: push + (0.008 if c.z > 0.1 else 0), smooth=3)
    raise SystemExit(f"unknown garment kind {kind}")


def make_jewel(B, jn):
    eyel, eyer = B.landmarks["eye_l"], B.landmarks["eye_r"]
    out = []
    if jn == "bangles":
        for s in "lr":
            h, e = B.j[f"hand_{s}"], B.j[f"lowerarm_{s}"]
            ax = (e - h).normalized()
            for i in range(6):
                tilt = Vector((0.06 * math.sin(i * 9), 0.06 * math.cos(i * 5), 0))
                o = torus(B, "bangle", h + ax * (0.02 + i * 0.0075), ax + tilt, 0.031, 0.0019, f"lowerarm_{s}", sides=6)
                set_mat(o, "bangle" if i % 3 else "gold")
                out.append(o)
    elif jn == "hoops":
        for s, e, sx in (("l", eyel, 1), ("r", eyer, -1)):
            ear = max((B.co[i] for i in B.idx if B.landmarks["mouth"].z + 0.01 < B.co[i].z < e.z - 0.012), key=lambda c: c.x * sx)
            o = torus(B, "gold", ear + Vector((0.001 * sx, 0, -0.022)), Vector((1, 0.3, 0)), 0.02, 0.0016, "head", sides=6)
            set_mat(o, "gold")
            out.append(o)
    elif jn == "kada":
        h, e = B.j["hand_r"], B.j["lowerarm_r"]
        o = torus(B, "steel", h + (e - h).normalized() * 0.022, e - h, 0.036, 0.0042, "lowerarm_r", seg=40, sides=10)
        set_mat(o, "steel")
        out.append(o)
    elif jn == "nails":
        out += make_nails(B)
    elif jn == "bindi":
        f = B.bvh.ray_cast(Vector((0, -2, eyel.z + 0.02)), Vector((0, 1, 0)))
        rim = [f[0] + f[1] * 0.0008 + Vector((math.cos(a / 12 * math.tau), 0, math.sin(a / 12 * math.tau))) * 0.0042 for a in range(12)]
        o = new_mesh("bindi", [f[0] + f[1] * 0.0016] + rim, [(0, 1 + i, 1 + (i + 1) % 12) for i in range(12)], [(0, 0)] * 13)
        bind(o, B.rig, [{"head": 1}] * 13)
        set_mat(o, "bindi")
        out.append(o)
    return out


def make_bun(hair, B):
    """Long hair gathered at the nape: cut the length off, comb the rest back, add a coiled bun."""
    cutz = B.landmarks["mouth"].z - 0.01
    uv = hair.data.uv_layers[0].data
    # a patch of the texture that is solid hair: where the crown's faces sit
    crown = max(hair.data.polygons, key=lambda p: p.center.z)
    cu = sum((uv[i].uv for i in crown.loop_indices), Vector((0, 0))) / len(crown.loop_indices)
    keep_verts(hair, {v.index for v in hair.data.vertices if v.co.z > cutz - 0.02})
    back = max((B.co[i] for i in B.idx if abs(B.co[i].x) < 0.02 and abs(B.co[i].z - cutz - 0.035) < 0.02), key=lambda c: c.y)
    centre, seg, rings = Vector((0, back.y + 0.022, cutz + 0.035)), 22, 12
    # comb the sides back: below the brow every strand bends toward the bun, lying on the head
    ez = B.landmarks["eye_l"].z
    for v in hair.data.vertices:
        k = smoothstep(ez + 0.05, cutz + 0.005, v.co.z)
        p = v.co.lerp(centre + Vector((v.co.x * 0.25, -0.01, 0)), k)
        hit = B.bvh.find_nearest(p)
        if hit[0] is not None and k > 0.02 and (p - hit[0]).dot(hit[1]) < 0.007:
            p = hit[0] + hit[1] * 0.007
        v.co = p
    co, uvs, faces = [], [], []
    for r in range(rings + 1):
        for s in range(seg + 1):
            a, b = r / rings * math.pi, s / seg * math.tau
            k = 1 + 0.06 * math.sin(b * 2 + a * 5)  # the coil's ridges
            co.append(centre + Vector((math.sin(a) * math.cos(b) * 0.046, math.cos(a) * 0.034, math.sin(a) * math.sin(b) * 0.042)) * k)
            uvs.append((cu.x + (r / rings - 0.5) * 0.06, cu.y + (s / seg - 0.5) * 0.06))
    for r in range(rings):
        for s in range(seg):
            i = r * (seg + 1) + s
            faces.append((i, i + seg + 1, i + seg + 2, i + 1))
    ob = new_mesh("bun", co, faces, uvs)
    ob.data.uv_layers[0].name = hair.data.uv_layers[0].name
    bind(ob, B.rig, [{"head": 1}] * len(co))
    set_mat(ob, "hair")
    return ob


def make_nails(B, length=0.016):
    """Long stiletto nails: one tapered, slightly curved blade per finger."""
    out = []
    for s in "lr":
        for f in ("thumb", "index", "middle", "ring", "pinky"):
            b = B.rig.data.bones[f"{f}_03_{s}"]
            d = (b.tail_local - b.head_local).normalized()
            tip = max((B.co[i] for i in B.idx if B.bw[i].get(b.name, 0) > 0.5), key=lambda c: (c - b.head_local).dot(d))
            up = Vector((0, -0.3, 1)) if f != "thumb" else Vector((0, -1, 0.3))
            up = (up - d * up.dot(d)).normalized()
            side = d.cross(up)
            base = tip - d * 0.009 + up * 0.0035
            co = []
            for k in range(6):
                t = k / 5
                w = 0.0046 * (1 - t ** 2.2)
                c0 = base + d * (0.009 + length) * t + up * 0.002 * math.sin(t * 2.4)
                co += [c0 - side * w, c0 + up * 0.0012 * (1 - t), c0 + side * w]
            fs = [(k * 3 + j, k * 3 + j + 1, k * 3 + j + 4, k * 3 + j + 3) for k in range(5) for j in range(2)]
            ob = new_mesh("nail", co, fs, [(0, 0)] * len(co))
            bind(ob, B.rig, [{b.name: 1}] * len(co))
            set_mat(ob, "nail")
            out.append(ob)
    return out


def split_suit(ob, z):
    """A MakeHuman suit is several garments in one mesh: islands become top or bottom by where they sit."""
    ob.data.materials.clear()
    ob.data.materials.append(mat("top"))
    ob.data.materials.append(mat("bottom"))
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    seen = set()
    for f0 in bm.faces:
        if f0 in seen:
            continue
        stack, isl = [f0], []
        seen.add(f0)
        while stack:
            f = stack.pop()
            isl.append(f)
            for e in f.edges:
                for n in e.link_faces:
                    if n not in seen:
                        seen.add(n)
                        stack.append(n)
        zs = [v.co.z for f in isl for v in f.verts]
        bottom = max(zs) < z["spine_02"] + 0.02
        whole = min(zs) < z["calf_l"] and not bottom  # shirt and trousers modelled as one piece
        for f in isl:
            f.material_index = 1 if bottom or (whole and f.calc_center_median().z < z["pelvis"] + 0.06) else 0
    bm.to_mesh(ob.data)
    bm.free()


def build(name):
    C = CAST[name]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    # 1. body
    macro = TargetService.get_default_macro_info_dict()
    for k, v in C["macro"].items():
        if k == "race":
            macro["race"].update(v)
        else:
            macro[k] = v
    body = HumanService.create_human(mask_helpers=False, feet_on_ground=True, scale=0.1, macro_detail_dict=macro)
    body.name = name
    for rel, w in C.get("targets", {}).items():
        for r in ([rel.replace("*", s) for s in "lr"] if "*" in rel else [rel]):
            TargetService.load_target(body, os.path.join(TARGETS, r + ".target.gz"), weight=w)
    rig = HumanService.add_builtin_rig(body, "game_engine", import_weights=True)
    rig.name = name + "_rig"

    # 2. MakeHuman assets
    parts = {}

    def asset(kind, sub, label):
        f = os.path.join(USER, kind, sub, sub + ".mhclo")
        parts[label] = HumanService.add_mhclo_asset(f, body, asset_type=kind.capitalize(), subdiv_levels=0, material_type="NONE")

    asset("eyes", C.get("eyes", "low-poly"), "eye")
    asset("eyebrows", C.get("brow", "eyebrow001"), "brow")
    asset("eyelashes", C.get("lash", "eyelashes01"), "lash")
    asset("teeth", "teeth_base", "teeth")
    for kind, key in (("hair", "hair"), ("clothes", "suit"), ("clothes", "shoes")):
        if C.get(key):
            asset(kind, C[key], key)

    # 4. expressions, then freeze the body
    face = [parts[k] for k in ("eye", "brow", "lash", "teeth")]
    deltas = record_expressions(body, face)
    eyec = [v.co.copy() for v in parts["eye"].data.vertices]
    centre = lambda cs: sum(cs, Vector()) / len(cs)
    TargetService.bake_targets(body)
    B = Body(body, rig)
    eyel, eyer = centre([c for c in eyec if c.x > 0]), centre([c for c in eyec if c.x < 0])
    # the mouth line: on the face's centre line, the lowest skin that "shout" does not pull down
    drop = deltas["shout"][body.name]
    mid = [i for i in B.idx if abs(B.co[i].x) < 0.004 and B.co[i].y < B.j["head"].y - 0.05 and eyel.z - 0.1 < B.co[i].z < eyel.z - 0.03]
    still = [B.co[i] for i in mid if drop[i].z > -0.004]
    mouth = min(still, key=lambda c: c.z) if still else Vector((0, eyel.y - 0.02, eyel.z - 0.068))
    front = min((B.co[i].y for i in mid if abs(B.co[i].z - mouth.z) < 0.012), default=mouth.y)
    B.landmarks = {"eye_l": eyel, "eye_r": eyer, "mouth": Vector((0, front, mouth.z))}
    print("[cast]", name, "eyes z", round(eyel.z, 3), "mouth z", round(mouth.z, 3), "height", round(max(B.co[i].z for i in B.idx), 3))

    # 3. garments of our own, each draping over the ones before it
    made, covers = [], []
    allv, allf = list(B.co), list(B.bodyf)
    for g in C.get("garments", []):
        ob = make_garment(B, g)
        set_mat(ob, g["mat"])
        made.append(ob)
        vs, fs = [v.co.copy() for v in ob.data.vertices], [tuple(p.vertices) for p in ob.data.polygons]
        if g["kind"] != "pallu" and g.get("hides", True):
            covers.append((g, BVHTree.FromPolygons(vs, fs)))
        k0 = len(allv)
        allv += vs
        allf += [tuple(i + k0 for i in f) for f in fs]
        B.bvh_t = BVHTree.FromPolygons(allv, allf)
    for jn in C.get("jewellery", []):
        made += make_jewel(B, jn)
    if C.get("hairCut"):  # trim long hair to this many metres below the mouth
        keep_verts(parts["hair"], {v.index for v in parts["hair"].data.vertices if v.co.z > mouth.z - C["hairCut"]})
    if C.get("bun"):
        made.append(make_bun(parts["hair"], B))
    if C.get("hairEnds"):  # dyed ends: [r, g, b] multiplied in below the jaw (vertex colour)
        h = parts["hair"]
        col = h.data.color_attributes.new(name="Color", type="FLOAT_COLOR", domain="POINT")
        for i, v in enumerate(h.data.vertices):
            k = smoothstep(mouth.z + 0.01, mouth.z - 0.09, v.co.z)
            col.data[i].color = (*[1 + (e - 1) * k for e in C["hairEnds"]], 1)

    # 5. hide skin under clothes: MakeHuman's own delete groups + skin just beneath our garments
    hidden = {i for i, w in enumerate(B.w) if any(n.startswith("Delete") and x > 0.5 for n, x in w.items())}
    nn = normals(B.co, B.bodyf)
    for g, bvh in covers:
        reach = 0.1 if g["kind"] in ("skirt", "mantle") else 0.05
        hidden |= {i for i in B.idx if bvh.ray_cast(B.co[i] - nn[i] * 0.016, nn[i], reach)[0] is not None}
    # keep one ring of skin under every hem so no gap shows when a limb bends
    edge = {i for f in B.bodyf if any(v not in hidden for v in f) for i in f}
    keep = {i for i in B.idx if i not in hidden or i in edge}

    # 4b. write the expressions as shape keys, paint, then drop helpers and hidden skin
    for ob in [body] + face:
        if not ob.data.shape_keys:
            ob.shape_key_add(name="Basis")
        rest = [v.co.copy() for v in ob.data.vertices]
        for ex in EXPR:
            d = deltas[ex][ob.name]
            if max(x.length for x in d) < 1e-4:
                continue
            sk = ob.shape_key_add(name=ex, from_mix=False)
            for i, r in enumerate(rest):
                sk.data[i].co = r + d[i]
            sk.value = 0
    for ob in [body] + list(parts.values()):
        for m in list(ob.modifiers):
            if m.type in ("MASK", "SUBSURF"):
                ob.modifiers.remove(m)
    paint_face(body, B, C.get("paint", {}))
    keep_verts(body, keep)
    set_mat(body, "skin")
    for label, ob in parts.items():
        if label == "suit":
            split_suit(ob, {n: v.z for n, v in B.j.items()})
        else:
            set_mat(ob, label)
    # only the front teeth can ever be seen
    t = parts["teeth"]
    fr = min(v.co.y for v in t.data.vertices)
    keep_verts(t, {v.index for v in t.data.vertices if v.co.y < fr + 0.03})

    # join same-material pieces (bangles), clean the weights, export
    by = {}
    for ob in made:
        by.setdefault(ob.data.materials[0].name, []).append(ob)
    if C.get("bun"):
        by["hair"].insert(0, parts["hair"])
    for obs in by.values():
        if len(obs) > 1:
            bpy.ops.object.select_all(action="DESELECT")
            for o in obs:
                o.select_set(True)
            bpy.context.view_layer.objects.active = obs[0]
            bpy.ops.object.join()
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    for ob in meshes:
        for g in list(ob.vertex_groups):
            if g.name not in B.bones:
                ob.vertex_groups.remove(g)
        for p in ob.data.polygons:
            p.use_smooth = True
        active(ob)
        bpy.ops.object.vertex_group_limit_total(limit=4)
        bpy.ops.object.vertex_group_normalize_all(lock_active=False)
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, name + ".glb")
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=True, export_skins=True, export_animations=False,
        export_morph=True, export_morph_normal=False, export_yup=True, export_apply=False, export_texcoords=True,
        export_normals=True, export_materials="EXPORT", export_vertex_color="ACTIVE", export_image_format="NONE",
    )
    nv = {o.data.materials[0].name: len(o.data.vertices) for o in meshes}
    print(f"[cast] {name}: {os.path.getsize(path) // 1024} KB, {sum(nv.values())} verts {nv}")


argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
for n in [k for k in CAST if not k.startswith("_")] if argv in ([], ["all"]) else argv:
    build(n)
