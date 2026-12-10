// Whole human figures for shadows and silhouettes — the MakeHuman (CC0) body from
// tools/blender/make_body.py (public/models/yoki-body.glb), posed entirely in code.
//
// HOW POSING WORKS ("aim posing", no axis guessing)
//  • A pose is a set of DIRECTIONS in the figure's own frame: +Y up, +Z the way the figure
//    faces, −X its right side. Each direction says where one bone should point (from its
//    joint to the next joint), e.g. `upperarm_r: [-0.1, 0.2, 1]` = right upper arm forward.
//  • Every frame we reset all bones to the rest pose, then walk the chain from the hips out.
//    For each bone: measure where it points now (world), find the shortest rotation onto
//    the wanted direction, and apply it in the bone's parent space. Children follow.
//  • Because directions are compared, not Euler angles, the exporter's bone rolls never
//    matter, and two poses blend by simply mixing their direction vectors.
//  • After posing, the figure is "grounded": the lowest of feet, toes and hips is moved to
//    the floor, so a crouch or a slide down a wall stays on the ground by itself.
//  • Garments (a sari skirt, a hair bun) are plain meshes parented to bones; they follow.

import { useLoader } from '@react-three/fiber'
import { Bone, CylinderGeometry, Group, Mesh, Object3D, Quaternion, SkinnedMesh, SphereGeometry, Vector3, type Material } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js'

const URL_BODY = '/models/yoki-body.glb'

/** Start loading the body during the loader (Suspense resolves before the film starts). */
export const preloadFigure = () => useLoader.preload(GLTFLoader, URL_BODY)

/** Load the shared body; build figures from it with `buildFigure`. */
export const useFigureSource = () => useLoader(GLTFLoader, URL_BODY).scene

type Dir = readonly [number, number, number]

/** Every bone a pose can aim, in parent → child order (the order they are solved in). */
const CHAIN = [
  ['spine_01', 'spine_02'],
  ['spine_02', 'spine_03'],
  ['spine_03', 'neck_01'],
  ['neck_01', 'head'],
  ['upperarm_r', 'lowerarm_r'],
  ['lowerarm_r', 'hand_r'],
  ['hand_r', 'middle_01_r'],
  ['upperarm_l', 'lowerarm_l'],
  ['lowerarm_l', 'hand_l'],
  ['hand_l', 'middle_01_l'],
  ['thigh_r', 'calf_r'],
  ['calf_r', 'foot_r'],
  ['foot_r', 'ball_r'],
  ['thigh_l', 'calf_l'],
  ['calf_l', 'foot_l'],
  ['foot_l', 'ball_l'],
] as const
export type AimBone = (typeof CHAIN)[number][0]

/** A pose: wanted bone directions in the figure frame (+Y up, +Z facing, −X its right). Missing = rest. */
export type FigurePose = Partial<Record<AimBone, Dir>>

/** Mix two poses (direction lerp; normalised when applied). Bones missing in one side keep the other. */
export function mixFigure(a: FigurePose, b: FigurePose, k: number): FigurePose {
  const out: FigurePose = {}
  for (const [name] of CHAIN) {
    const da = a[name], db = b[name]
    if (da && db) out[name] = [da[0] + (db[0] - da[0]) * k, da[1] + (db[1] - da[1]) * k, da[2] + (db[2] - da[2]) * k]
    else out[name] = (k < 0.5 ? da : db) ?? da ?? db
  }
  return out
}

/** Blend through a list of [u, pose] keys at time u (smooth in-between, held at the ends). */
export function poseAt(keys: readonly (readonly [number, FigurePose])[], u: number): FigurePose {
  if (u <= keys[0][0]) return keys[0][1]
  for (let i = 1; i < keys.length; i++) {
    const [u1, p1] = keys[i]
    if (u <= u1) {
      const [u0, p0] = keys[i - 1]
      const k = (u - u0) / Math.max(1e-6, u1 - u0)
      return mixFigure(p0, p1, k * k * (3 - 2 * k))
    }
  }
  return keys[keys.length - 1][1]
}

// ── a small library of whole-body poses (figure frame) ──────────────────────
const arms = (r: [Dir, Dir, Dir], l: [Dir, Dir, Dir]): FigurePose => ({
  upperarm_r: r[0], lowerarm_r: r[1], hand_r: r[2], upperarm_l: l[0], lowerarm_l: l[1], hand_l: l[2],
})
const spine = (s1: Dir, s2: Dir, s3: Dir, neck: Dir): FigurePose => ({ spine_01: s1, spine_02: s2, spine_03: s3, neck_01: neck })
const legs = (r: [Dir, Dir, Dir], l: [Dir, Dir, Dir]): FigurePose => ({
  thigh_r: r[0], calf_r: r[1], foot_r: r[2], thigh_l: l[0], calf_l: l[1], foot_l: l[2],
})
// legs standing straight, slightly apart, feet forward
const STAND_LEGS = legs([[-0.06, -1, 0], [-0.02, -1, -0.03], [0, -0.35, 1]], [[0.06, -1, 0], [0.02, -1, -0.03], [0, -0.35, 1]])

export const FIG: Record<string, FigurePose> = {
  /** Standing upright, arms hanging. */
  stand: { ...spine([0, 1, 0.02], [0, 1, 0], [0, 1, -0.02], [0, 1, 0.12]), ...arms([[-0.12, -1, 0], [-0.04, -1, 0.12], [0, -1, 0.08]], [[0.12, -1, 0], [0.04, -1, 0.12], [0, -1, 0.08]]), ...STAND_LEGS },
  /** Squared up, fists on hips — the posture of a man about to start a fight. */
  hipsFists: { ...spine([0, 1, 0.02], [0, 1, 0], [0, 1, -0.04], [0, 1, 0.1]), ...arms([[-0.75, -0.6, -0.2], [0.55, -0.55, 0.35], [0.5, -0.6, 0.3]], [[0.75, -0.6, -0.2], [-0.55, -0.55, 0.35], [-0.5, -0.6, 0.3]]), ...STAND_LEGS },
  /** Leaning in, right arm thrust out, index finger at the other person (the accusation). */
  accuse: { ...spine([0, 1, 0.12], [0, 1, 0.2], [0, 1, 0.22], [0, 1, 0.45]), ...arms([[-0.08, 0.12, 1], [0, 0.12, 1], [0, 0.05, 1]], [[0.15, -1, -0.1], [0.05, -0.9, 0.35], [0, -1, 0.2]]), ...STAND_LEGS },
  /** The same, forearm dropped — the downbeat of a jabbing finger. */
  jab: { ...spine([0, 1, 0.14], [0, 1, 0.22], [0, 1, 0.24], [0, 1, 0.5]), ...arms([[-0.1, -0.15, 1], [0, -0.5, 1], [0, -0.5, 1]], [[0.15, -1, -0.1], [0.05, -0.9, 0.35], [0, -1, 0.2]]), ...STAND_LEGS },
  /** A fist of papers (the bills) raised high in the left hand. */
  billsUp: { ...spine([0, 1, 0.08], [0, 1, 0.1], [0, 1, 0.08], [0, 1, 0.3]), ...arms([[-0.1, 0.1, 1], [0, 0.15, 1], [0, 0.1, 1]], [[0.35, 0.5, 0.6], [0.1, 1, 0.25], [0, 1, 0.1]]), ...STAND_LEGS },
  /** Both palms out, forearms up: "you don't do anything!" */
  plead: { ...spine([0, 1, 0.06], [0, 1, 0.08], [0, 1, 0.06], [0, 1, 0.22]), ...arms([[-0.25, -0.45, 0.85], [-0.1, 0.55, 0.8], [0, 0.9, 0.4]], [[0.25, -0.45, 0.85], [0.1, 0.55, 0.8], [0, 0.9, 0.4]]), ...STAND_LEGS },
  /** Both hands pressed to the temples, head down. */
  headInHands: { ...spine([0, 1, 0.1], [0, 1, 0.18], [0, 1, 0.25], [0, 0.7, 0.7]), ...arms([[-0.5, 0.05, 0.85], [0.45, 0.6, -0.65], [0.15, 0.7, -0.6]], [[0.5, 0.05, 0.85], [-0.45, 0.6, -0.65], [-0.15, 0.7, -0.6]]), ...STAND_LEGS },
  /** Arm cocked back above the shoulder, about to throw. */
  windup: { ...spine([0, 1, -0.05], [0, 1, -0.12], [0, 1, -0.14], [0, 1, 0.1]), ...arms([[-0.35, 0.55, -0.75], [0, 1, 0.25], [0, 1, 0.3]], [[0.25, -0.1, 0.95], [0, 0.2, 1], [0, 0, 1]]), ...legs([[-0.05, -1, 0.25], [0, -1, -0.05], [0, -0.35, 1]], [[0.06, -1, -0.25], [0.02, -1, -0.15], [0, -0.35, 1]]) },
  /** The release: arm whipped forward and down, body over the front foot. */
  throwOut: { ...spine([0, 1, 0.22], [0, 1, 0.3], [0, 1, 0.3], [0, 1, 0.4]), ...arms([[-0.1, -0.05, 1], [0, -0.35, 1], [0, -0.5, 1]], [[0.3, -0.8, -0.5], [0.1, -0.6, -0.6], [0, -1, -0.2]]), ...legs([[-0.05, -1, 0.35], [0, -1, -0.05], [0, -0.35, 1]], [[0.06, -1, -0.3], [0.02, -1, -0.25], [0, -0.35, 1]]) },
  /** Recoil: forearms up in front of the face, leaning away. */
  flinch: { ...spine([0, 1, -0.12], [0, 1, -0.18], [0, 1, -0.15], [0, 1, -0.05]), ...arms([[-0.3, -0.2, 0.9], [0.35, 0.9, 0.2], [0.2, 1, 0]], [[0.3, -0.2, 0.9], [-0.35, 0.9, 0.2], [-0.2, 1, 0]]), ...legs([[-0.06, -1, -0.1], [0, -1, -0.05], [0, -0.35, 1]], [[0.06, -1, -0.25], [0, -1, -0.1], [0, -0.35, 1]]) },
  /** Slid down the wall: sitting, knees up, face in her hands on her knees. */
  sitHeadDown: {
    ...spine([0, 1, 0.12], [0, 1, 0.3], [0, 0.8, 0.6], [0, 0.4, 0.9]),
    ...arms([[-0.28, -0.25, 0.9], [0.25, 0.65, 0.5], [0.1, 0.6, 0.7]], [[0.28, -0.25, 0.9], [-0.25, 0.65, 0.5], [-0.1, 0.6, 0.7]]),
    ...legs([[-0.12, 0.42, 1], [-0.02, -1, 0.15], [0, -0.3, 1]], [[0.12, 0.42, 1], [0.02, -1, 0.15], [0, -0.3, 1]]),
  },
  /** Halfway down the wall: knees bending, hands still at the face. */
  sliding: {
    ...spine([0, 1, 0.05], [0, 1, 0.15], [0, 1, 0.3], [0, 0.6, 0.8]),
    ...arms([[-0.5, 0.0, 0.85], [0.45, 0.6, -0.6], [0.15, 0.7, -0.6]], [[0.5, 0.0, 0.85], [-0.45, 0.6, -0.6], [-0.15, 0.7, -0.6]]),
    ...legs([[-0.1, -0.5, 1], [-0.02, -1, -0.4], [0, -0.3, 1]], [[0.1, -0.5, 1], [0.02, -1, -0.4], [0, -0.3, 1]]),
  },
  /** A child's arm reaching down to rest on a shoulder in front of him. */
  comfort: { ...spine([0, 1, 0.1], [0, 1, 0.16], [0, 1, 0.18], [0, 0.85, 0.5]), ...arms([[-0.1, -0.55, 0.85], [0, -0.55, 0.85], [0, -0.9, 0.4]], [[0.12, -1, 0], [0.04, -1, 0.12], [0, -1, 0.08]]), ...STAND_LEGS },
  /** A small one, palm flat on the glass in front of him, looking up. */
  palmOnGlass: { ...spine([0, 1, 0.04], [0, 1, 0.04], [0, 1, 0.02], [0, 1, -0.15]), ...arms([[-0.1, 0.55, 0.85], [0, 0.6, 0.8], [0, 1, 0.1]], [[0.15, -1, 0.05], [0.05, -1, 0.1], [0, -1, 0.05]]), ...STAND_LEGS },
}

/** One step of a walk cycle at phase `ph` (radians); mixes over any upper-body pose. */
export function walk(ph: number, upper: FigurePose = FIG.stand, stride = 0.42): FigurePose {
  const s = Math.sin(ph), c = Math.cos(ph)
  // the swinging leg bends at the knee while it travels forward; the planted leg stays straight
  const leg = (k: number, x: number): [Dir, Dir, Dir] => [
    [x, -1, k * stride],
    [x * 0.3, -1, Math.min(0, k) * 0.15 - Math.max(0, -c * Math.sign(k)) * 0.35],
    [0, -0.35, 1],
  ]
  return {
    ...upper,
    ...legs(leg(s, -0.05), leg(-s, 0.05)),
    upperarm_r: [-0.12, -1, -s * 0.35],
    upperarm_l: [0.12, -1, s * 0.35],
  }
}

export interface FigureOpts {
  /** Overall height scale (1 = the 176 cm body). */
  scale?: number
  /** Extra scale on the head bone (children have bigger heads for their height). */
  head?: number
  /** Add a sari skirt and a hair bun (the mother). */
  sari?: boolean
  /** Hair shape on the head bone: long (to the shoulders), bob, afro (big curls), ponytail. */
  hair?: 'long' | 'bob' | 'afro' | 'ponytail'
  /** A dress: 'short' (skirt to mid-thigh) or 'long' (to the ankle, wider, moves in the wind). */
  dress?: 'short' | 'long'
  /** A shirt/tee in this material: a torso shell and short sleeves (the body stays `material`). */
  top?: Material
  /** Trousers in this material: a shell over both legs to the ankle. */
  bottom?: Material
  /** Material for the body and its garments (shadow/silhouette material). */
  material: Material
}

export interface Figure {
  root: Group
  /** Apply a pose; `facing` is the world direction the figure faces (y ignored). */
  pose(p: FigurePose, at: Vector3, facing: Vector3): void
  /** World position of a bone (after `pose`). */
  bonePos(name: string, out: Vector3): Vector3
}

// scratch objects (posing is synchronous, so sharing is safe)
const _a = new Vector3(), _b = new Vector3(), _d = new Vector3(), _q = new Quaternion(), _qw = new Quaternion(), _qp = new Quaternion()

/** Clone the body into a poseable figure (see the header for how posing works). */
export function buildFigure(src: Object3D, o: FigureOpts): Figure {
  const scene = skeletonClone(src)
  const root = new Group()
  // `inner` holds the model; the root is placed/rotated by pose()
  const inner = new Group()
  inner.add(scene)
  root.add(inner)
  inner.scale.setScalar(o.scale ?? 1)

  const bones: Record<string, Bone> = {}
  scene.traverse((ob) => {
    if ((ob as SkinnedMesh).isSkinnedMesh) {
      const m = ob as SkinnedMesh
      m.material = o.material
      // skinned bounds don't follow the pose; never cull (figures are few)
      m.frustumCulled = false
    }
    if ((ob as Bone).isBone) bones[ob.name] = ob as Bone
  })
  if (o.head) bones.head.scale.setScalar(o.head)
  root.updateMatrixWorld(true)
  // turn the model so it faces +Z in `inner`: the toes (ankle → toe joint) point forward.
  // Measured, not assumed — exporters disagree about which way a body faces.
  const toe = bones.ball_l.getWorldPosition(new Vector3()).sub(bones.foot_l.getWorldPosition(new Vector3()))
  inner.rotation.y = -Math.atan2(toe.x, toe.z)
  root.updateMatrixWorld(true)

  // rest local rotations: every frame starts from rest, so poses never drift
  const rest = new Map<Bone, Quaternion>()
  for (const b of Object.values(bones)) rest.set(b, b.quaternion.clone())

  // the body's own frame at rest (MakeHuman faces +Z, up +Y): directions in poses are in it
  const wp = (b: Object3D, out: Vector3) => b.getWorldPosition(out)

  // garments: a bone-aligned tapered tube (in the bone's local space, from joint to next joint)
  const tube = (bone: Bone, next: Bone, r0: number, r1: number, extra = 1, mat: Material = o.material) => {
    const len = next.position.length() * extra
    const g = new CylinderGeometry(r1, r0, len, 14, 1, true)
    // cylinder axis is +Y; move it so it starts at the joint, then turn it onto the bone
    g.translate(0, len / 2, 0)
    const m = new Mesh(g, mat)
    m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), next.position.clone().normalize())
    // sizes are metres of the unscaled body; the figure's scale applies through the bones
    bone.add(m)
    m.frustumCulled = false
  }
  if (o.sari) {
    // a sari reads in silhouette as a long A-line skirt to the ankle plus a bun at the nape
    // (tubes per leg so the cloth follows a sit or a slide)
    for (const s of ['l', 'r'] as const) {
      tube(bones[`thigh_${s}`], bones[`calf_${s}`], 0.1, 0.16)
      tube(bones[`calf_${s}`], bones[`foot_${s}`], 0.16, 0.22, 1.05)
    }
    // the bun: behind and above the head's joint, measured in head-local space at rest
    const head = bones.head
    head.updateMatrixWorld(true)
    const inv = head.getWorldQuaternion(new Quaternion()).invert()
    // (sizes are in the head's local metres; the figure and head scales apply on top)
    const back = new Vector3(0, 0, -1).applyQuaternion(inv).multiplyScalar(0.1)
    const up = new Vector3(0, 1, 0).applyQuaternion(inv).multiplyScalar(0.09)
    const bun = new Mesh(new SphereGeometry(0.062, 16, 12), o.material)
    bun.position.copy(back).add(up)
    head.add(bun)
  }
  // ── hair and dresses (night build, Chapter 04): plain meshes on bones, like the sari ──────
  if (o.dress) {
    const long = o.dress === 'long'
    for (const s of ['l', 'r'] as const) {
      tube(bones[`thigh_${s}`], bones[`calf_${s}`], 0.12, long ? 0.2 : 0.15, long ? 1 : 0.55)
      if (long) tube(bones[`calf_${s}`], bones[`foot_${s}`], 0.2, 0.28, 1.05)
    }
  }
  if (o.top) {
    // a shell around the torso (slightly larger than the body) and short sleeves
    tube(bones.pelvis, bones.spine_01, 0.165, 0.165, 1, o.top)
    tube(bones.spine_01, bones.spine_02, 0.165, 0.17, 1.05, o.top)
    tube(bones.spine_02, bones.spine_03, 0.17, 0.175, 1.05, o.top)
    tube(bones.spine_03, bones.neck_01, 0.175, 0.09, 1.0, o.top)
    for (const s of ['l', 'r'] as const) tube(bones[`upperarm_${s}`], bones[`lowerarm_${s}`], 0.065, 0.055, 0.6, o.top)
  }
  if (o.bottom) {
    for (const s of ['l', 'r'] as const) {
      tube(bones[`thigh_${s}`], bones[`calf_${s}`], 0.095, 0.07, 1.04, o.bottom)
      tube(bones[`calf_${s}`], bones[`foot_${s}`], 0.07, 0.058, 1.0, o.bottom)
    }
  }
  if (o.hair) {
    const head = bones.head
    head.updateMatrixWorld(true)
    const inv = head.getWorldQuaternion(new Quaternion()).invert()
    const dir = (x: number, y: number, z: number, k: number) => new Vector3(x, y, z).applyQuaternion(inv).multiplyScalar(k)
    const blob = (r: number, at: Vector3, sx = 1, sy = 1, sz = 1) => {
      const m = new Mesh(new SphereGeometry(r, 18, 12), o.material)
      m.position.copy(at)
      m.scale.set(sx, sy, sz)
      m.frustumCulled = false
      head.add(m)
      return m
    }
    if (o.hair === 'afro') blob(0.15, dir(0, 1, -0.2, 0.1), 1.15, 0.95, 1.1)
    else {
      // a cap over the crown, then the length behind
      blob(0.1, dir(0, 1, -0.25, 0.085), 1.05, 0.9, 1.1)
      if (o.hair === 'long') blob(0.11, dir(0, -0.2, -1, 0.07), 1.1, 1.9, 0.6)
      if (o.hair === 'bob') blob(0.105, dir(0, 0.2, -1, 0.05), 1.15, 1.2, 0.9)
      if (o.hair === 'ponytail') blob(0.045, dir(0, 0.1, -1, 0.14), 0.8, 2.2, 0.8)
    }
  }
  root.updateMatrixWorld(true)

  const pairs = CHAIN.map(([a, b]) => [bones[a], bones[b]] as const)
  // ground contacts: whichever is lowest touches the floor (feet standing, hips sitting).
  // Each joint sits above the surface that really touches: ankle ~7.5 cm, toe joint
  // ~2.5 cm, the pelvis joint ~9 cm above the seat (metres, scaled with the figure).
  const k = o.scale ?? 1
  const contacts: [Bone, number][] = [
    [bones.foot_l, 0.075 * k], [bones.foot_r, 0.075 * k], [bones.ball_l, 0.025 * k], [bones.ball_r, 0.025 * k], [bones.pelvis, 0.09 * k],
  ]

  return {
    root,
    bonePos: (name, out) => wp(bones[name], out),
    pose(p, at, facing) {
      // 1. place the figure upright at `at`, turned to face `facing`
      root.position.copy(at)
      root.rotation.set(0, Math.atan2(facing.x, facing.z), 0)
      for (const [b, q] of rest) b.quaternion.copy(q)
      root.updateMatrixWorld(true)
      root.getWorldQuaternion(_qw)
      // 2. aim each bone, parents first
      for (let i = 0; i < CHAIN.length; i++) {
        const want = p[CHAIN[i][0]]
        if (!want) continue
        const [bone, next] = pairs[i]
        wp(bone, _a)
        wp(next, _b)
        const cur = _b.sub(_a)
        // a zero-length bone (or a zero direction) would give NaN rotations: skip it
        if (cur.lengthSq() < 1e-10) continue
        cur.normalize()
        _d.set(want[0], want[1], want[2])
        if (_d.lengthSq() < 1e-8) continue
        _d.normalize().applyQuaternion(_qw)
        // shortest rotation from the current to the wanted direction, applied in world space…
        _q.setFromUnitVectors(cur, _d)
        bone.getWorldQuaternion(_qp)
        _q.multiply(_qp)
        // …then expressed in the parent's space (q_local = q_parent⁻¹ · q_world)
        bone.parent!.getWorldQuaternion(_qp)
        bone.quaternion.copy(_qp.invert().multiply(_q))
        bone.updateMatrixWorld(true)
      }
      // 3. ground: lift or drop the whole figure so its lowest contact touches y = at.y
      let low = Infinity
      for (const [c, off] of contacts) {
        wp(c, _a)
        low = Math.min(low, _a.y - off)
      }
      root.position.y += at.y - low
      root.updateMatrixWorld(true)
    },
  }
}
