"""BVH motion capture -> yoKi direction clips.

Our figures are posed by bone DIRECTIONS in the figure's own frame (+Y up, +Z facing,
+X the figure's left; see src/gl/parts/figure.ts). So retargeting needs no bone-roll
matching at all: we run forward kinematics on the BVH, take the world positions of its
joints, and keep only where each bone points (plus three "facing" vectors that carry the
twist of the hips, the chest and the head). Proportions never matter, so any humanoid
BVH (CMU, Kimodo/SOMA exports, Mixamo-style) works once its joint names are mapped.

Usage (from the repo root, Python 3 + numpy + scipy + Pillow):
  python tools/mocap/bvh_to_clip.py sheet <file.bvh> [out.png]   # contact sheet, 1 figure/second
  python tools/mocap/bvh_to_clip.py build                         # manifest -> public/motion/library.json

The manifest is tools/mocap/clips.json: one entry per clip with the source file, the
seconds to keep, whether it loops, and a note. Source BVH files are not in the repo
(see tools/mocap/README.md for where they come from).
"""

from __future__ import annotations

import base64
import json
import math
import os
import sys

import numpy as np
from scipy.ndimage import gaussian_filter1d

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
# where the raw BVH files live (outside the repo): override with YOKI_BVH_DIR
BVH_DIR = os.environ.get('YOKI_BVH_DIR', os.path.join(ROOT, '..', 'mocap-src'))
OUT = os.path.join(ROOT, 'public', 'motion', 'library.json')

# Tempo every `bpm` clip is conformed to (the procedural dance beat in src/audio/synth.ts uses it)
BEAT_BPM = 120
# what can touch the floor in a `full` clip: joint, height of the joint above its contact (metres).
# Mirrors the contacts in src/gl/parts/figure.ts.
BODY_CONTACTS = [(s + j, r) for s in ('Left', 'Right') for j, r in
                 (('Foot', 0.075), ('ToeBase', 0.025), ('Leg', 0.055), ('Hand', 0.03), ('FingerBase', 0.015), ('ForeArm', 0.04), ('Arm', 0.07))] + [('Hips', 0.1), ('Head', 0.1)]

# Output sample rate. 30 fps is plenty: the runtime interpolates between samples.
FPS = 30

# ── skeleton maps: our channel -> (from joint, to joint) in the source skeleton ─────────
# Channel order is the wire format (runtime: src/gl/motion/clip.ts CHANNELS). Do not reorder.
AIMS = [
    'pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01',
    'upperarm_r', 'lowerarm_r', 'hand_r', 'upperarm_l', 'lowerarm_l', 'hand_l',
    'thigh_r', 'calf_r', 'foot_r', 'thigh_l', 'calf_l', 'foot_l',
]
# facing vectors (twist): which source joint's rotated +Z gives the facing
FACINGS = ['pelvisFwd', 'chestFwd', 'headFwd']

SKELETONS = {
    # CMU via Bruce Hahne's MotionBuilder-friendly BVH (cgspeed); T-pose faces +Z, left = +X
    'cmu': {
        'aim': {
            'pelvis': ('Hips', 'Spine'),
            'spine_01': ('LowerBack', 'Spine'),
            'spine_02': ('Spine', 'Spine1'),
            'spine_03': ('Spine1', 'Neck'),
            'neck_01': ('Neck', 'Head'),
            'upperarm_r': ('RightArm', 'RightForeArm'),
            'lowerarm_r': ('RightForeArm', 'RightHand'),
            'hand_r': ('RightHand', 'RightFingerBase'),
            'upperarm_l': ('LeftArm', 'LeftForeArm'),
            'lowerarm_l': ('LeftForeArm', 'LeftHand'),
            'hand_l': ('LeftHand', 'LeftFingerBase'),
            'thigh_r': ('RightUpLeg', 'RightLeg'),
            'calf_r': ('RightLeg', 'RightFoot'),
            'foot_r': ('RightFoot', 'RightToeBase'),
            'thigh_l': ('LeftUpLeg', 'LeftLeg'),
            'calf_l': ('LeftLeg', 'LeftFoot'),
            'foot_l': ('LeftFoot', 'LeftToeBase'),
        },
        'facing': {'pelvisFwd': 'Hips', 'chestFwd': 'Spine1', 'headFwd': 'Head'},
        'hips': ('LeftUpLeg', 'RightUpLeg'),
        'feet': ['LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase'],
        # source units -> metres (ASF length unit is 1/0.45 inch)
        'unit': 0.0254 / 0.45,
    },
}


# ── BVH parsing and forward kinematics ─────────────────────────────────────────────────
class Joint:
    def __init__(self, name: str, parent: int):
        self.name, self.parent = name, parent
        self.offset = np.zeros(3)
        self.channels: list[str] = []
        self.col = 0  # first column of this joint's channels in a motion row


def parse_bvh(path: str):
    """Return (joints, frames[n, channels], frame_time)."""
    with open(path) as f:
        tokens = f.read().split()
    joints: list[Joint] = []
    stack: list[int] = []
    i, col = 0, 0
    while tokens[i] != 'MOTION':
        t = tokens[i]
        if t in ('ROOT', 'JOINT'):
            joints.append(Joint(tokens[i + 1], stack[-1] if stack else -1))
            i += 2
        elif t == 'End':
            # end sites carry no channels: skip the block
            depth = 0
            i += 2
            while True:
                if tokens[i] == '{': depth += 1
                elif tokens[i] == '}':
                    depth -= 1
                    if depth == 0: break
                i += 1
            i += 1
        elif t == '{':
            stack.append(len(joints) - 1)
            i += 1
        elif t == '}':
            stack.pop()
            i += 1
        elif t == 'OFFSET':
            joints[-1].offset = np.array([float(x) for x in tokens[i + 1:i + 4]])
            i += 4
        elif t == 'CHANNELS':
            n = int(tokens[i + 1])
            joints[-1].channels = tokens[i + 2:i + 2 + n]
            joints[-1].col = col
            col += n
            i += 2 + n
        else:
            i += 1
    n = int(tokens[i + 2])
    ft = float(tokens[i + 5])
    data = np.array(tokens[i + 6:i + 6 + n * col], dtype=np.float64).reshape(n, col)
    return joints, data, ft


def axis_rot(axis: str, deg: np.ndarray) -> np.ndarray:
    """Batch of 3x3 rotation matrices about X/Y/Z by `deg` degrees."""
    r = np.radians(deg)
    c, s = np.cos(r), np.sin(r)
    m = np.zeros((len(r), 3, 3))
    if axis == 'X':
        m[:, 0, 0] = 1; m[:, 1, 1] = c; m[:, 1, 2] = -s; m[:, 2, 1] = s; m[:, 2, 2] = c
    elif axis == 'Y':
        m[:, 1, 1] = 1; m[:, 0, 0] = c; m[:, 0, 2] = s; m[:, 2, 0] = -s; m[:, 2, 2] = c
    else:
        m[:, 2, 2] = 1; m[:, 0, 0] = c; m[:, 0, 1] = -s; m[:, 1, 0] = s; m[:, 1, 1] = c
    return m


def fk(joints: list[Joint], data: np.ndarray):
    """World positions [n, J, 3] and world rotations [n, J, 3, 3] for every frame."""
    n = len(data)
    J = len(joints)
    pos = np.zeros((n, J, 3))
    rot = np.zeros((n, J, 3, 3))
    for j, jt in enumerate(joints):
        local = np.tile(np.eye(3), (n, 1, 1))
        trans = np.tile(jt.offset, (n, 1))
        for k, ch in enumerate(jt.channels):
            v = data[:, jt.col + k]
            if ch.endswith('position'):
                trans[:, 'XYZ'.index(ch[0])] = v
            else:
                # BVH: rotations compose in the listed channel order (intrinsic)
                local = local @ axis_rot(ch[0], v)
        if jt.parent < 0:
            pos[:, j] = trans
            rot[:, j] = local
        else:
            p = jt.parent
            pos[:, j] = pos[:, p] + np.einsum('nij,nj->ni', rot[:, p], trans)
            rot[:, j] = rot[:, p] @ local
    return pos, rot


# ── conversion ─────────────────────────────────────────────────────────────────────────
def unit(v: np.ndarray) -> np.ndarray:
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def load(path: str, skel: str = 'cmu'):
    """FK the whole file at its own rate; drop the T-pose frame Hahne adds at frame 0."""
    joints, data, ft = parse_bvh(path)
    names = {j.name: i for i, j in enumerate(joints)}
    pos, rot = fk(joints, data[1:])
    return names, pos * SKELETONS[skel]['unit'], rot, 1.0 / ft


def convert(path: str, start: float, end: float | None, loop: bool, skel: str = 'cmu', blend: float = 0.35,
            mirror: bool = False, speed: float = 1.0, full: bool = False, bpm: float | None = None):
    """One clip: directions/facings per output frame, lift, root motion, mean speed.

    full: a dance or a fight. The whole turn of the body stays in the directions (one fixed
    heading), the root carries only travel, and `lift` counts every limb that can touch the floor,
    so spins, floor work and handstands survive.
    bpm: the take's own tempo. It is resampled to BEAT_BPM, starts on a foot plant, and lasts a
    whole number of 8-counts, so clips can be cut together on the music.
    """
    S = SKELETONS[skel]
    names, pos, rot, src_fps = load(path, skel)
    J = lambda n: names[n]
    # light smoothing at the source rate: mocap toes/hands are noisy (CMU says so)
    pos = gaussian_filter1d(pos, sigma=src_fps * 0.012, axis=0, mode='nearest')

    # heading frame: from the hip line (left hip - right hip), smoothed over ~0.4 s so the
    # hips' own sway stays in the directions while the slow turn becomes the frame
    lh, rh = S['hips']
    left = pos[:, J(lh)] - pos[:, J(rh)]
    fwd = np.stack([-left[:, 2], np.zeros(len(left)), left[:, 0]], -1)
    head = np.unwrap(np.arctan2(fwd[:, 0], fwd[:, 2]))
    head = gaussian_filter1d(head, sigma=src_fps * 0.4, mode='nearest')

    if full:
        head = np.full_like(head, head[int(start * src_fps)])
    if bpm:
        # the beat = the moment both feet and the hips move least; fold the take onto one beat
        speed = BEAT_BPM / bpm
        mv = np.linalg.norm(np.diff(pos[:, [J(f) for f in S['feet'][:2]] + [J('Hips')]], axis=0), axis=2).sum(1)
        per = 60 / bpm * src_fps
        idx = np.arange(int(start * src_fps), int(min(end or 1e9, len(mv) / src_fps) * src_fps))
        idx = idx[idx < len(mv)]
        bins = np.zeros(24); np.add.at(bins, ((idx % per) / per * 24).astype(int) % 24, mv[idx])
        phase = int(np.argmin(gaussian_filter1d(bins, 1.5, mode='wrap'))) / 24 * per / src_fps
        beat = 60 / bpm
        start = phase + math.ceil((start - phase) / beat) * beat
        count = math.floor(((end or len(pos) / src_fps) - start) / beat / 8) * 8
        end = start + count * beat

    # resample to FPS (linear) inside [start, end] (plus a pre-roll for the loop blend)
    n_src = len(pos)
    dur_src = (n_src - 1) / src_fps
    t1 = dur_src if end is None else min(end, dur_src)
    b = blend if loop else 0.0
    t0 = max(0.0, start - b)
    # `speed` < 1 slows the action down (sampled more densely)
    ts = np.arange(t0, t1 + 1e-9, speed / FPS)
    fi = np.clip(ts * src_fps, 0, n_src - 1)
    i0 = np.floor(fi).astype(int)
    i1 = np.minimum(i0 + 1, n_src - 1)
    w = (fi - i0)[:, None]

    def samp(a):
        sh = (-1,) + (1,) * (a.ndim - 1)
        return a[i0] * (1 - w.reshape(sh)) + a[i1] * w.reshape(sh)

    P = samp(pos)
    R = samp(rot)
    H = samp(head[:, None])[:, 0]

    # turn every world vector into the heading frame: rotate by -heading about +Y
    c, s = np.cos(-H), np.sin(-H)

    def to_frame(v):
        x, y, z = v[..., 0], v[..., 1], v[..., 2]
        return np.stack([c * x + s * z, y, -s * x + c * z], -1)

    vecs = []
    for ch in AIMS:
        a, bj = S['aim'][ch]
        vecs.append(to_frame(unit(P[:, J(bj)] - P[:, J(a)])))
    for ch in FACINGS:
        r = R[:, J(S['facing'][ch])]
        vecs.append(to_frame(unit(r[:, :, 2])))  # the joint's rotated +Z
    V = np.stack(vecs, 1)  # [n, C, 3]

    # lift: how far the lowest foot joint is above the clip's floor (jumps, steps up)
    feet = np.stack([P[:, J(f), 1] for f in S['feet']], 1).min(1)
    floor = np.percentile(feet, 3)
    if full:
        # the lowest of everything that can carry weight (joint height minus its flesh)
        low = np.stack([P[:, J(n), 1] - r for n, r in BODY_CONTACTS if n in names], 1).min(1)
        feet, floor = low, np.percentile(low, 3)
    lift = np.maximum(0.0, feet - floor)
    lift[lift < 0.025] = 0.0
    # root motion in the clip's START heading frame (metres) + yaw since the start
    hips = P[:, J('Hips')]
    c0, s0 = math.cos(-H[0]), math.sin(-H[0])
    dx, dz = hips[:, 0] - hips[0, 0], hips[:, 2] - hips[0, 2]
    root = np.stack([c0 * dx + s0 * dz, -s0 * dx + c0 * dz, H - H[0]], -1)

    if mirror:
        # swap sides: x -> -x for every vector, and left/right channels trade places
        V = V * np.array([-1, 1, 1])
        idx = list(range(len(AIMS) + len(FACINGS)))
        for k, ch in enumerate(AIMS):
            other = ch[:-1] + ('l' if ch.endswith('_r') else 'r') if ch[-2:] in ('_r', '_l') else ch
            idx[k] = AIMS.index(other)
        V = V[:, idx]
        root[:, 0] *= -1
        root[:, 2] *= -1

    if loop:
        # seamless loop: the last `blend` seconds fade into the frames just before the start
        pre = int(round((start - t0) * FPS / speed))
        L = len(V) - pre
        nb = min(pre, int(round(b * FPS / speed)), L // 3)
        out = V[pre:].copy()
        lout = lift[pre:].copy()
        for k in range(nb):
            i = L - nb + k
            ww = (k + 1) / (nb + 1)
            ww = ww * ww * (3 - 2 * ww)
            out[i] = out[i] * (1 - ww) + V[pre + i - L] * ww
            lout[i] = lout[i] * (1 - ww) + lift[pre + i - L] * ww
        V, lift = out, lout
        root = root[pre:] - root[pre]
    V = unit(V)

    dist = np.linalg.norm(root[-1, :2]) if len(root) > 1 else 0.0
    dur = (len(V) - 1) / FPS
    return {
        'n': len(V), 'V': V, 'lift': lift, 'root': root,
        'speed': float(dist / max(dur, 1e-6)), 'dur': dur,
    }


def pack(c: dict) -> dict:
    """Wire format: int8 unit vectors (x127) and int16 centimetres / centiradians, base64."""
    q = np.clip(np.round(c['V'] * 127), -127, 127).astype(np.int8)
    lift = np.clip(np.round(c['lift'] * 100), 0, 32767).astype(np.int16)
    root = np.clip(np.round(c['root'] * 100), -32767, 32767).astype(np.int16)
    b64 = lambda a: base64.b64encode(a.tobytes()).decode()
    return {'n': int(c['n']), 'fps': FPS, 'speed': round(c['speed'], 3), 'v': b64(q), 'lift': b64(lift), 'root': b64(root)}


def build():
    with open(os.path.join(HERE, 'clips.json')) as f:
        manifest = json.load(f)
    lib = {'channels': AIMS + FACINGS, 'clips': {}}
    for name, e in manifest['clips'].items():
        src = os.path.join(BVH_DIR, e['src'])
        c = convert(src, e.get('start', 0.0), e.get('end'), e.get('loop', False), mirror=e.get('mirror', False),
                    speed=e.get('speed', 1.0), full=e.get('full', False), bpm=e.get('bpm'))
        lib['clips'][name] = pack(c)
        if e.get('full'):
            lib['clips'][name]['full'] = True
        print(f"{name:18s} {e['src']:12s} {c['dur']:5.2f}s  {c['n']:4d} frames  speed {c['speed']:.2f} m/s  loop={e.get('loop', False)}")
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w') as f:
        json.dump(lib, f, separators=(',', ':'))
    print(f'wrote {OUT} ({os.path.getsize(OUT) // 1024} KB, {len(lib["clips"])} clips)')


def sheet(path: str, out: str | None = None, step: float = 1.0):
    """A contact sheet: the skeleton seen from its right side and its front, one per `step` s."""
    from PIL import Image, ImageDraw
    names, pos, rot, fps = load(path)
    bones = [(a, b) for a, b in SKELETONS['cmu']['aim'].values()] + [('Hips', 'LeftUpLeg'), ('Hips', 'RightUpLeg'),
             ('Spine1', 'LeftArm'), ('Spine1', 'RightArm')]
    n = len(pos)
    times = np.arange(0, (n - 1) / fps, step)
    cols = min(10, len(times))
    rows = math.ceil(len(times) / cols)
    W, Hh = 120, 150
    img = Image.new('RGB', (cols * W, rows * Hh * 2), 'white')
    d = ImageDraw.Draw(img)
    for k, t in enumerate(times):
        f = int(t * fps)
        p = pos[f] - np.array([pos[f, names['Hips'], 0], 0, pos[f, names['Hips'], 2]])
        for view in (0, 1):
            ox = (k % cols) * W + W / 2
            oy = (k // cols) * Hh * 2 + view * Hh + Hh - 10
            for a, b in bones:
                pa, pb = p[names[a]], p[names[b]]
                # view 0: front (x, y); view 1: side (z, y)
                ax, bx = (pa[0], pb[0]) if view == 0 else (pa[2], pb[2])
                col = (200, 40, 40) if ('Right' in a or 'Right' in b) else (30, 30, 30)
                d.line([ox + ax * 60, oy - pa[1] * 60, ox + bx * 60, oy - pb[1] * 60], fill=col, width=2)
            d.text((ox - W / 2 + 3, oy - Hh + 12), f'{t:.1f}s' + (' F' if view == 0 else ' S'), fill=(0, 0, 180))
    out = out or os.path.splitext(os.path.basename(path))[0] + '.png'
    img.save(out)
    print(out, f'{(n - 1) / fps:.1f}s')


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'build'
    if cmd == 'build':
        build()
    elif cmd == 'sheet':
        sheet(sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else None, float(sys.argv[4]) if len(sys.argv) > 4 else 1.0)
