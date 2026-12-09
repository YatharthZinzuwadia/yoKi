"""
props_p1.py — the Phase 01 prop kit (an Indian family flat and its bathroom), modelled in code.

    blender -b -P tools/blender/props_p1.py            (Blender 5.x)
    python tools/blender/props_p1.py                   (or with the `bpy` module from PyPI)

Writes public/models/p1-props.glb. Each prop is one EMPTY named after it (door, almirah,
shoe_rack, …) with its parts parented under it, so three.js can clone a prop with
`gltf.scene.getObjectByName('door')`. Units are metres. Every prop stands on its origin
(floor props) or hangs from it (wall props: the origin is where it touches the wall), and
its FRONT faces Blender −Y, which the glTF exporter turns into three.js +Z.

Materials are simple PBR values with stable names (wood_dark, steel_paint, chrome, …).
The film swaps each one for its own "painted" material by name, so the props are lit by
the scene's light pool and graded like everything else (src/gl/parts/propKit.ts).

TECHNIQUES (why it looks less like boxes)
• Bevel modifier on every hard edge: real objects never have razor edges; a 2–6 mm bevel
  catches light along the edges, which is what makes CG read as "made of something".
• Lathe: round things (bucket, mug, diya, cup, basin) are a 2D profile spun around the axis.
• Subdivision surface on soft shapes (towel, shoes, basin) for smooth curvature.
• Panels and seams are separate thin parts (door panels, almirah door seam) so they cast
  small shadows and AO picks them up.
"""

import math
import os

import bpy
import bmesh

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "public", "models", "p1-props.glb")

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ── materials ────────────────────────────────────────────────────────────────
MATS = {}


def mat(name, color, rough=0.6, metal=0.0, emit=None):
    """A Principled BSDF material, created once per name."""
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = 4.0
    MATS[name] = m
    return m


# colours are linear RGB
WOOD_DARK = mat("wood_dark", (0.11, 0.055, 0.03), 0.55)
WOOD_LIGHT = mat("wood_light", (0.32, 0.18, 0.09), 0.6)
STEEL_PAINT = mat("steel_paint", (0.33, 0.35, 0.34), 0.45, 0.3)
CHROME = mat("chrome", (0.8, 0.8, 0.82), 0.12, 1.0)
BRASS = mat("brass", (0.62, 0.42, 0.13), 0.3, 1.0)
PLASTIC_WHITE = mat("plastic_white", (0.78, 0.76, 0.7), 0.4)
CERAMIC = mat("ceramic", (0.85, 0.85, 0.82), 0.15)
PLASTIC_BLUE = mat("plastic_blue", (0.04, 0.16, 0.45), 0.35)
PLASTIC_RED = mat("plastic_red", (0.5, 0.05, 0.04), 0.35)
PAPER = mat("paper", (0.75, 0.7, 0.6), 0.9)
PHOTO = mat("photo", (0.4, 0.35, 0.3), 0.5)
CLAY = mat("clay", (0.35, 0.12, 0.05), 0.85)
FABRIC = mat("towel", (0.25, 0.32, 0.4), 0.95)
RUBBER = mat("rubber", (0.03, 0.03, 0.03), 0.8)
LEATHER = mat("leather", (0.08, 0.04, 0.025), 0.55)
GLASS = mat("glass", (0.6, 0.7, 0.68), 0.05)
BULB = mat("bulb", (1.0, 0.95, 0.85), 0.3, emit=(1.0, 0.9, 0.7))
FLAME = mat("flame", (1.0, 0.6, 0.2), 0.5, emit=(1.0, 0.55, 0.15))
MARIGOLD = mat("marigold", (0.85, 0.35, 0.02), 0.8)
CREAM = mat("paint_cream", (0.55, 0.48, 0.38), 0.85)


# ── building blocks ─────────────────────────────────────────────────────────
def link(ob, parent):
    scene.collection.objects.link(ob)
    if parent:
        ob.parent = parent
    return ob


def prop(name):
    """An empty that groups one prop (the name three.js looks up)."""
    e = bpy.data.objects.new(name, None)
    return link(e, None)


def finish(ob, m, bevel=0.0, segs=2, sub=0, smooth=False):
    """Material + bevel/subdivision modifiers (applied at export)."""
    ob.data.materials.append(m)
    if bevel > 0:
        b = ob.modifiers.new("bevel", "BEVEL")
        b.width = bevel
        b.segments = segs
        b.limit_method = "ANGLE"
    if sub:
        s = ob.modifiers.new("sub", "SUBSURF")
        s.levels = s.render_levels = sub
    if smooth or sub:
        for p in ob.data.polygons:
            p.use_smooth = True
    return ob


def box(name, size, loc, m, parent, bevel=0.004, segs=2, rot=(0, 0, 0)):
    """Box of `size` (x, y, z) centred at `loc`."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= size[0]
        v.co.y *= size[1]
        v.co.z *= size[2]
    bm.to_mesh(me)
    bm.free()
    ob = link(bpy.data.objects.new(name, me), parent)
    ob.location = loc
    ob.rotation_euler = rot
    return finish(ob, m, bevel, segs)


def cyl(name, r, depth, loc, m, parent, rot=(0, 0, 0), verts=32, bevel=0.0, r2=None):
    """Cylinder (or cone if r2) along local Z, centred at `loc`."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=verts, radius1=r, radius2=r if r2 is None else r2, depth=depth)
    bm.to_mesh(me)
    bm.free()
    ob = link(bpy.data.objects.new(name, me), parent)
    ob.location = loc
    ob.rotation_euler = rot
    return finish(ob, m, bevel, 2, smooth=True)


def lathe(name, profile, m, parent, loc=(0, 0, 0), segs=40, sub=0, cap=True):
    """Spin a (radius, height) profile around Z. `cap` closes the bottom at the axis."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    rings = []
    for k in range(segs):
        a = 2 * math.pi * k / segs
        rings.append([bm.verts.new((r * math.cos(a), r * math.sin(a), z)) for r, z in profile])
    for k in range(segs):
        r0, r1 = rings[k], rings[(k + 1) % segs]
        for i in range(len(profile) - 1):
            bm.faces.new((r0[i], r1[i], r1[i + 1], r0[i + 1]))
    if cap:
        c = bm.verts.new((0, 0, profile[0][1]))
        for k in range(segs):
            bm.faces.new((rings[(k + 1) % segs][0], rings[k][0], c))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = link(bpy.data.objects.new(name, me), parent)
    ob.location = loc
    s = ob.modifiers.new("solid", "SOLIDIFY")
    s.thickness = 0.004
    return finish(ob, m, 0, sub=sub, smooth=True)


def torus(name, R, r, loc, m, parent, rot=(0, 0, 0), arc=1.0):
    """A ring (handles, rims). `arc` < 1 makes an open arc (bucket handle)."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    seg, ring = 40, 10
    n = int(seg * arc) + 1
    grid = []
    for i in range(n):
        u = 2 * math.pi * arc * i / (n - 1 if arc < 1 else n)
        row = []
        for j in range(ring):
            v = 2 * math.pi * j / ring
            x = (R + r * math.cos(v)) * math.cos(u)
            y = (R + r * math.cos(v)) * math.sin(u)
            row.append(bm.verts.new((x, y, r * math.sin(v))))
        grid.append(row)
    last = n if arc >= 1 else n - 1
    for i in range(last):
        a, b = grid[i], grid[(i + 1) % n]
        for j in range(ring):
            bm.faces.new((a[j], b[j], b[(j + 1) % ring], a[(j + 1) % ring]))
    bm.to_mesh(me)
    bm.free()
    ob = link(bpy.data.objects.new(name, me), parent)
    ob.location = loc
    ob.rotation_euler = rot
    return finish(ob, m, smooth=True)


# ── HOUSE ───────────────────────────────────────────────────────────────────
def door():
    """A panelled teak door in a frame, closed. Origin: floor, centre, wall plane."""
    p = prop("door")
    W, H, T = 0.9, 2.1, 0.04
    # architrave (frame) around the opening
    box("frame_l", (0.07, 0.04, H + 0.07), (-W / 2 - 0.035, -0.02, (H + 0.07) / 2), WOOD_DARK, p)
    box("frame_r", (0.07, 0.04, H + 0.07), (W / 2 + 0.035, -0.02, (H + 0.07) / 2), WOOD_DARK, p)
    box("frame_t", (W + 0.14, 0.04, 0.07), (0, -0.02, H + 0.035), WOOD_DARK, p)
    # the leaf, set a little into the wall
    box("leaf", (W, T, H), (0, 0.01, H / 2), WOOD_LIGHT, p, bevel=0.003)
    # raised panels: two tall, two short
    for x in (-0.2, 0.2):
        box(f"panel_hi{x}", (0.3, 0.012, 0.95), (x, -0.012, 1.42), WOOD_LIGHT, p, bevel=0.008, segs=3)
        box(f"panel_lo{x}", (0.3, 0.012, 0.55), (x, -0.012, 0.42), WOOD_LIGHT, p, bevel=0.008, segs=3)
    # brass handle and a tower bolt
    cyl("knob_rose", 0.03, 0.01, (W / 2 - 0.09, -0.014, 1.0), BRASS, p, rot=(math.pi / 2, 0, 0))
    box("handle", (0.12, 0.022, 0.02), (W / 2 - 0.13, -0.04, 1.0), BRASS, p, bevel=0.006)
    box("bolt", (0.14, 0.015, 0.025), (W / 2 - 0.12, -0.014, 1.75), BRASS, p, bevel=0.003)
    return p


def almirah():
    """A Godrej-style steel almirah: grey enamel, two doors, a chrome handle and lock."""
    p = prop("almirah")
    W, H, D = 0.9, 1.95, 0.5
    box("body", (W, D, H), (0, 0, H / 2 + 0.05), STEEL_PAINT, p, bevel=0.02, segs=4)
    for x in (-W / 4, W / 4):
        box(f"door{x}", (W / 2 - 0.02, 0.01, H - 0.12), (x, -D / 2 - 0.004, H / 2 + 0.05), STEEL_PAINT, p, bevel=0.01, segs=3)
    box("handle", (0.02, 0.03, 0.22), (0.04, -D / 2 - 0.025, 1.05), CHROME, p, bevel=0.008)
    cyl("lock", 0.014, 0.01, (0.04, -D / 2 - 0.012, 1.25), CHROME, p, rot=(math.pi / 2, 0, 0))
    # four little feet
    for x in (-W / 2 + 0.06, W / 2 - 0.06):
        for y in (-D / 2 + 0.06, D / 2 - 0.06):
            cyl(f"foot{x}{y}", 0.02, 0.05, (x, y, 0.025), RUBBER, p, verts=12)
    return p


def shoe(name, loc, rot, m, parent, L=0.27):
    """One shoe: a subdivided, tapered block (reads as a leather shoe in passing light)."""
    ob = box(name, (0.1, L, 0.08), loc, m, parent, bevel=0, rot=(0, 0, rot))
    s = ob.modifiers.new("sub", "SUBSURF")
    s.levels = s.render_levels = 2
    for pl in ob.data.polygons:
        pl.use_smooth = True
    return ob


def shoe_rack():
    """A low wooden shoe rack by the door, two shelves, shoes on top and inside."""
    p = prop("shoe_rack")
    W, H, D = 0.8, 0.45, 0.32
    box("top", (W, D, 0.02), (0, 0, H), WOOD_DARK, p)
    box("mid", (W - 0.04, D - 0.02, 0.015), (0, 0, H / 2), WOOD_DARK, p)
    box("bot", (W - 0.04, D - 0.02, 0.015), (0, 0, 0.04), WOOD_DARK, p)
    box("side_l", (0.02, D, H), (-W / 2 + 0.01, 0, H / 2), WOOD_DARK, p)
    box("side_r", (0.02, D, H), (W / 2 - 0.01, 0, H / 2), WOOD_DARK, p)
    box("back", (W, 0.01, H), (0, D / 2 - 0.005, H / 2), WOOD_DARK, p)
    shoe("shoe_a", (-0.22, 0, H / 2 + 0.05), 0.05, LEATHER, p)
    shoe("shoe_b", (-0.1, 0, H / 2 + 0.05), -0.03, LEATHER, p)
    shoe("shoe_c", (0.16, -0.02, 0.09), 0.1, RUBBER, p, L=0.2)
    shoe("shoe_d", (0.26, 0.0, 0.09), 0.0, RUBBER, p, L=0.2)
    # school shoes on top, one fallen over
    shoe("shoe_e", (0.05, -0.02, H + 0.05), 0.4, LEATHER, p, L=0.22)
    ob = shoe("shoe_f", (0.22, 0.0, H + 0.05), 1.2, LEATHER, p, L=0.22)
    ob.rotation_euler[0] = 1.4
    return p


def switchboard():
    """The white modular switchboard every Indian wall has: five switches, one socket."""
    p = prop("switchboard")
    box("plate", (0.34, 0.012, 0.12), (0, -0.006, 0), PLASTIC_WHITE, p, bevel=0.004, segs=3)
    for i in range(5):
        box(f"sw{i}", (0.026, 0.01, 0.05), (-0.13 + i * 0.045, -0.016, 0.0), PLASTIC_WHITE, p, bevel=0.003)
    for dx in (-0.008, 0.008):
        cyl(f"pin{dx}", 0.003, 0.004, (0.12 + dx, -0.013, -0.008), RUBBER, p, rot=(math.pi / 2, 0, 0), verts=8)
    cyl("pin_e", 0.004, 0.004, (0.12, -0.013, 0.014), RUBBER, p, rot=(math.pi / 2, 0, 0), verts=8)
    return p


def clock():
    """A round wall clock (paper face, dark rim, two hands at ten past eight)."""
    p = prop("clock")
    cyl("rim", 0.16, 0.035, (0, -0.0175, 0), WOOD_DARK, p, rot=(math.pi / 2, 0, 0), verts=48, bevel=0.008)
    cyl("face", 0.145, 0.004, (0, -0.036, 0), PAPER, p, rot=(math.pi / 2, 0, 0), verts=48)
    for i in range(12):
        a = i * math.pi / 6
        box(f"tick{i}", (0.006, 0.002, 0.018), (0.125 * math.sin(a), -0.039, 0.125 * math.cos(a)), RUBBER, p, bevel=0, rot=(0, -a, 0))
    for name, L, a in (("hour", 0.07, -2.0), ("minute", 0.11, 1.05)):
        box(name, (0.008, 0.002, L), (0.5 * L * math.sin(a), -0.041, 0.5 * L * math.cos(a)), RUBBER, p, bevel=0, rot=(0, -a, 0))
    return p


def calendar():
    """A wall calendar hanging from a nail (the page is the `paper` material; code adds print)."""
    p = prop("calendar")
    box("page", (0.3, 0.003, 0.44), (0, -0.003, -0.24), PAPER, p, bevel=0)
    box("strip", (0.3, 0.006, 0.02), (0, -0.005, -0.02), RUBBER, p, bevel=0.002)
    cyl("nail", 0.003, 0.02, (0, -0.01, 0), CHROME, p, rot=(math.pi / 2, 0, 0), verts=8)
    return p


def photo_frame():
    """A framed family photograph (the `photo` material is swapped for an image in code)."""
    p = prop("photo_frame")
    W, H = 0.36, 0.46
    box("photo", (W - 0.06, 0.004, H - 0.06), (0, -0.01, 0), PHOTO, p, bevel=0)
    for n, s, l in (("t", (W, 0.025, 0.03), (0, -0.012, H / 2 - 0.015)), ("b", (W, 0.025, 0.03), (0, -0.012, -H / 2 + 0.015)),
                    ("l", (0.03, 0.025, H), (-W / 2 + 0.015, -0.012, 0)), ("r", (0.03, 0.025, H), (W / 2 - 0.015, -0.012, 0))):
        box(f"frame_{n}", s, l, WOOD_DARK, p, bevel=0.005)
    # a dried marigold garland over the top corners (the photo of someone gone, or the gods)
    for i in range(9):
        t = i / 8
        x = -W / 2 + t * W
        z = H / 2 - 0.02 - math.sin(t * math.pi) * 0.09
        me = bpy.data.meshes.new(f"marigold{i}")
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.017)
        bm.to_mesh(me)
        bm.free()
        ob = link(bpy.data.objects.new(f"marigold{i}", me), p)
        ob.location = (x, -0.03, z)
        finish(ob, MARIGOLD, smooth=True)
    return p


def mandir():
    """A small wall shrine: a shelf, an arched back, a brass diya with a flame."""
    p = prop("mandir")
    box("shelf", (0.42, 0.2, 0.02), (0, -0.1, 0), WOOD_DARK, p, bevel=0.004)
    box("back", (0.42, 0.015, 0.34), (0, -0.008, 0.17), WOOD_DARK, p, bevel=0.004)
    # the arch: a half-ring standing on the shelf
    torus("arch", 0.15, 0.012, (0, -0.02, 0.2), BRASS, p, rot=(math.pi / 2, 0, 0), arc=0.5)
    # the diya: a shallow clay bowl with a pinched spout, and its flame
    lathe("diya", [(0.0, 0.0), (0.03, 0.002), (0.045, 0.012), (0.05, 0.022), (0.048, 0.024)], CLAY, p, loc=(0.0, -0.11, 0.012), segs=28)
    ob = lathe("flame", [(0.0, 0.0), (0.008, 0.008), (0.006, 0.022), (0.0, 0.038)], FLAME, p, loc=(0.035, -0.11, 0.034), segs=12)
    ob.modifiers["solid"].thickness = 0.0
    # a small framed deity picture (swapped for an image in code)
    box("deity", (0.16, 0.006, 0.2), (0, -0.02, 0.15), PHOTO, p, bevel=0.002)
    return p


def tube_light():
    """A fluorescent batten: the cold light of every Indian corridor."""
    p = prop("tube_light")
    box("batten", (1.25, 0.05, 0.035), (0, -0.025, 0), PLASTIC_WHITE, p, bevel=0.006)
    cyl("tube", 0.014, 1.18, (0, -0.06, -0.01), BULB, p, rot=(0, math.pi / 2, 0), verts=16)
    return p


# ── BATHROOM ────────────────────────────────────────────────────────────────
def basin():
    """A wall-hung ceramic washbasin with a chrome pillar tap and a drain."""
    p = prop("basin")
    # the bowl: a lathe profile scaled into an oval, open at the top
    ob = lathe("bowl", [(0.0, -0.16), (0.12, -0.155), (0.2, -0.11), (0.25, -0.03), (0.27, 0.0)], CERAMIC, p, loc=(0, -0.24, 0), segs=48, sub=1)
    ob.scale = (1.0, 0.82, 1.0)
    ob.modifiers["solid"].thickness = 0.02
    # flat back that meets the wall
    box("back", (0.56, 0.06, 0.12), (0, -0.03, -0.05), CERAMIC, p, bevel=0.02, segs=3)
    cyl("drain", 0.022, 0.004, (0, -0.24, -0.158), CHROME, p, verts=24)
    # pillar tap on the back ledge
    cyl("tap_body", 0.018, 0.1, (0, -0.06, 0.05), CHROME, p, verts=24, bevel=0.003)
    ob = torus("tap_spout", 0.06, 0.011, (0, -0.12, 0.1), CHROME, p, rot=(0, math.pi / 2, 0), arc=0.25)
    ob.rotation_euler = (0, math.pi / 2, math.pi / 2)
    cyl("tap_head", 0.024, 0.03, (0, -0.06, 0.115), CHROME, p, verts=6, bevel=0.003)
    return p


def bucket_and_mug():
    """The Indian bathroom's bucket (with its steel handle) and the plastic mug beside it."""
    p = prop("bucket")
    lathe("bucket", [(0.0, 0.0), (0.13, 0.0), (0.135, 0.01), (0.16, 0.3), (0.17, 0.31)], PLASTIC_BLUE, p, segs=48)
    torus("rim", 0.168, 0.007, (0, 0, 0.31), PLASTIC_BLUE, p)
    torus("handle", 0.16, 0.003, (0, 0, 0.31), CHROME, p, rot=(math.pi / 2, 0, 0), arc=0.5)
    m = lathe("mug", [(0.0, 0.0), (0.055, 0.0), (0.06, 0.005), (0.065, 0.12)], PLASTIC_RED, p, loc=(0.27, -0.08, 0.0), segs=32)
    torus("mug_handle", 0.035, 0.008, (0.34, -0.08, 0.065), PLASTIC_RED, p, rot=(math.pi / 2, 0, 0), arc=0.5).rotation_euler = (math.pi / 2, 0, -math.pi / 2)
    return p


def geyser():
    """A white cylindrical water heater high on the wall, with its pipes and a red lamp."""
    p = prop("geyser")
    cyl("tank", 0.17, 0.5, (0, -0.19, 0), PLASTIC_WHITE, p, verts=40, bevel=0.03)
    cyl("pipe_in", 0.011, 0.35, (-0.06, -0.19, -0.42), CHROME, p, verts=12)
    cyl("pipe_out", 0.011, 0.35, (0.06, -0.19, -0.42), CHROME, p, verts=12)
    cyl("lamp", 0.01, 0.01, (0, -0.362, -0.1), PLASTIC_RED, p, rot=(math.pi / 2, 0, 0), verts=12)
    return p


def shelf():
    """A glass shelf on chrome brackets: toothbrush cup with two brushes, a soap dish."""
    p = prop("shelf")
    box("glass", (0.5, 0.12, 0.008), (0, -0.07, 0), GLASS, p, bevel=0.002)
    for x in (-0.2, 0.2):
        box(f"bracket{x}", (0.015, 0.1, 0.03), (x, -0.05, -0.02), CHROME, p, bevel=0.004)
    lathe("cup", [(0.0, 0.0), (0.03, 0.0), (0.034, 0.1)], PLASTIC_WHITE, p, loc=(-0.12, -0.07, 0.004), segs=24)
    for i, (dx, tilt, m) in enumerate(((-0.008, 0.25, PLASTIC_BLUE), (0.01, -0.3, PLASTIC_RED))):
        box(f"brush{i}", (0.008, 0.008, 0.18), (-0.12 + dx, -0.07, 0.1), m, p, bevel=0.003, rot=(0, tilt, 0))
    box("soap_dish", (0.12, 0.08, 0.015), (0.12, -0.07, 0.012), PLASTIC_WHITE, p, bevel=0.006)
    box("soap", (0.08, 0.05, 0.025), (0.12, -0.07, 0.03), mat("soap", (0.7, 0.45, 0.3), 0.4), p, bevel=0.01, segs=3)
    return p


def towel_rail():
    """A chrome rail with a towel folded over it (a subdivided, drooping slab)."""
    p = prop("towel_rail")
    cyl("rail", 0.01, 0.6, (0, -0.07, 0), CHROME, p, rot=(0, math.pi / 2, 0), verts=16)
    for x in (-0.3, 0.3):
        cyl(f"post{x}", 0.012, 0.07, (x, -0.035, 0), CHROME, p, rot=(math.pi / 2, 0, 0), verts=16)
    # front and back drops of the towel, joined over the rail
    for n, y, h in (("front", -0.085, 0.5), ("back", -0.055, 0.42)):
        ob = box(f"towel_{n}", (0.45, 0.012, h), (0.03, y, -h / 2), FABRIC, p, bevel=0)
        s = ob.modifiers.new("sub", "SUBSURF")
        s.levels = s.render_levels = 2
        for pl in ob.data.polygons:
            pl.use_smooth = True
    cyl("towel_top", 0.017, 0.45, (0.03, -0.07, 0.0), FABRIC, p, rot=(0, math.pi / 2, 0), verts=16)
    return p


def bulb_holder():
    """A bare bulb in a batten holder (the bathroom's only light)."""
    p = prop("bulb_holder")
    cyl("base", 0.04, 0.03, (0, -0.015, 0), PLASTIC_WHITE, p, rot=(math.pi / 2, 0, 0), verts=24, bevel=0.004)
    cyl("socket", 0.018, 0.04, (0, -0.05, 0), PLASTIC_WHITE, p, rot=(math.pi / 2, 0, 0), verts=16)
    ob = lathe("bulb", [(0.0, 0.0), (0.014, 0.0), (0.02, 0.02), (0.032, 0.05), (0.03, 0.075), (0.0, 0.09)], BULB, p, loc=(0, -0.07, 0), segs=24, sub=1)
    ob.rotation_euler = (-math.pi / 2, 0, 0)
    ob.modifiers["solid"].thickness = 0.0
    return p


BUILDERS = [door, almirah, shoe_rack, switchboard, clock, calendar, photo_frame, mandir, tube_light,
            basin, bucket_and_mug, geyser, shelf, towel_rail, bulb_holder]

# build every prop at the origin (the film places each one)
for build in BUILDERS:
    build()

os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format="GLB",
    export_apply=True,  # bake bevels / subdivision / solidify into the meshes
    export_yup=True,
    export_materials="EXPORT",
)
print("wrote", OUT, "props:", [b.__name__ for b in BUILDERS])
