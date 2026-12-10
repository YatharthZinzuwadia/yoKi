// 03.4 — The turf war (the chapter's climax), one continuous take.
//  1. THE PLAYGROUND AT DUSK (0–4.3): two groups under the floodlight, words first, faces inches
//     apart (subtitled). Their leader shoves us. A stump comes out of the ground, a belt goes round
//     a fist. We hit him and he goes down; a friend takes the stump and goes down; dust.
//  2. THE SABZI MANDI (4.3–8.6): everyone runs. Through the gate into the market lane: crates go
//     over, tomatoes roll and burst, a vendor shouts, a bat swings through a hanging bulb and we
//     duck, a belt catches us and we hit back. Out the other end.
//  3. THE PARKING LOT (8.6–14): under one sodium lamp, the tall man in the white shirt. The close
//     fight: the kada on our fist, blood hanging in the light, his head into the rolling shutter,
//     our fist raised over him that stops and opens. Their phones are up, filming us.
//  4. THE POLICE (14–16): a siren, red and blue over everything, the crowd scatters, a hand grabs
//     our collar from behind, we twist free and run into the dark.
//
// HOW: every person is the real cast on motion capture, scripted by two lists: where they are
// (`at`: [u, x, z], walking or running between points with feet locked to the distance) and what
// they do (`acts`: keyed mocap and poses). Blows are authored [u, who] events: a spring kick on the
// victim, a sound, dust or blood. Everything is a pure function of u, so the take scrubs both ways.

import { useMemo } from 'react'
import { Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, SphereGeometry, Vector3 } from 'three'
import { audio } from '../../audio/engine'
import type { SceneRange } from '../../content/film'
import { view } from '../../engine/anchors'
import { film } from '../../engine/director'
import { fx } from '../../engine/fx'
import { range, rng, smoothstep } from '../../engine/math'
import { makeTriggers } from '../../engine/triggers'
import { painted } from '../../gl/materials/painted'
import { Animator, drive, overlay, seedOf, type ClipAct, type MKey } from '../../gl/motion/animator'
import { clipPose, useMotionLibrary } from '../../gl/motion/clips'
import { mixPose, newPose, POSES, preloadArms, useArm } from '../../gl/parts/arm'
import { preloadCast, useCastBuilder, type CastName } from '../../gl/parts/cast'
import { makeContacts } from '../../gl/parts/contact'
import { makeDust } from '../../gl/parts/Dust'
import { FIG, type FigurePose } from '../../gl/parts/figure'
import { makePuffs } from '../../gl/parts/puffs'
import { bx, cy, makeSet, rb, sp } from '../../gl/parts/setkit'
import { buildBat, buildBelt, buildBike, buildCap, buildCar, buildCart, buildCrate, buildJeep, buildLathi, buildPole, buildSack, buildStump, heap, shutterGeo, street, tarp, vegMats } from '../../gl/parts/street'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { SceneSpec } from '../types'
import { crowdOf, useCastBakes, type Extra } from '../crowd'
import { camDir, camPoint, canvasTex, glow, hemi, instanced, light, O3, setInstance, skyMaterial, sun, within } from '../kit'
import { P } from '../poses'
import { mixArgs, povPlace, type PovArgs } from '../pov'

preloadArms(['adult'])
preloadCast(['lad', 'kshitij', 'dharmesh', 'brute', 'man_jacket', 'vendor', 'man_shirt', 'cop'])

/** The take's origin: the playground's centre spot. Everything else runs along −z from here. */
const O = new Vector3(O3.x, 0, O3.z - 600)
/** The parking lot's fight is laid out around z = LZ (the old single fight, moved into the take). */
const LZ = -65
/** Scene length in units (matches film.ts). */
const LEN = 16

// ── the people and their scripts ──────────────────────────────────────────────────────────
/** A waypoint: at u, stand at (x, z); optional facing (fx, fz) while standing there. */
type At = readonly [u: number, x: number, z: number, fx?: number, fz?: number]
interface Who { who: CastName; dye?: Record<string, string>; at: At[]; acts: MKey[]; show?: [number, number]; scale?: number }
// act builders: runs take their distance from the waypoints (written each frame) so feet lock
const run = (t0 = 0): ClipAct => ({ clip: 'run', loop: true, dist: 0, t0 })
const sprint = (t0 = 0): ClipAct => ({ clip: 'run_fast', loop: true, dist: 0, t0 })
/** A one-off clip stretched over `span` units of scroll (so it scrubs with the page). */
const once = (clip: string, span: number, mirror = false): ClipAct => ({ clip, clock: 'u', span, mirror })
const loopC = (clip: string, t0 = 0, mirror = false): ClipAct => ({ clip, loop: true, t0, mirror })

/** Index names into CAST, for the blows below. F = ours, R = theirs, V = vendors, W = white shirt, C = cops. */
const F0 = 0, F1 = 1, F2 = 2, R0 = 3, R1 = 4, R2 = 5, R3 = 6, V0 = 7, V1 = 8, W = 9, C0 = 10, C1 = 11
const CAST: Who[] = [
  // ours: a friend at our left shoulder, one behind, one at the right
  { who: 'lad', at: [[0, -0.9, -2.9, 0, -1], [1.8, -1.3, -4.6, -0.3, -1], [4.3, -1.6, -5.2], [5.5, -0.4, -22], [8.0, 0.4, -54], [8.7, -3.4, -62.5, 0.5, -1]], acts: [[0, P.guard], [1.9, loopC('hooks', 1.2)], [4.35, run(0.2), 0.15], [8.7, loopC('idle_weight', 2), 0.3]], show: [-1, 14.4] },
  { who: 'kshitij', at: [[0, -1.8, -2.4, 0.2, -1], [1.9, -2.9, -5.2, 0.2, -1], [3.9, -2.9, -5.2], [4.6, -2.4, -8], [5.9, -0.6, -24], [8.3, 0.8, -55], [8.9, 3.6, -62.6, -0.5, -1]], acts: [[0, loopC('wait_man', 3)], [1.9, P.guard, 0.2], [3.3, P.hit, 0.06], [3.4, once('fall_flat', 0.6), 0.05], [3.95, once('getup_b', 0.7), 0.1], [4.6, run(0.4), 0.2], [8.9, loopC('idle', 1), 0.3]], show: [-1, 14.4] },
  { who: 'dharmesh', dye: { top: '#2c4a6a' }, at: [[0, 1.2, -2.7, -0.1, -1], [1.9, 2.4, -5.0, 0, -1], [4.3, 2.4, -5.0], [5.6, 0.6, -23], [8.2, -0.4, -54], [8.8, 4.6, -63.5, -0.7, -0.8]], acts: [[0, FIG.hipsFists], [1.9, P.guard, 0.2], [2.3, loopC('box_b', 1)], [4.3, run(0.6), 0.2], [8.8, loopC('idle_weight'), 0.3]], show: [-1, 14.4] },
  // theirs: the leader face to face with us; the stump; the belt; the big one with the bat
  { who: 'brute', at: [[0, 0, -4.15, 0, 1], [1.45, 0.05, -4.45, 0, 1], [3.0, 0.05, -4.45]], acts: [[0, { clip: 'idle_weight', loop: true, upper: FIG.accuse, upperW: 0.6 }], [1.2, P.shove, 0.12], [1.42, loopC('box_guard', 0.4), 0.25], [2.38, P.hit, 0.05], [2.55, loopC('box_guard', 1), 0.2], [2.83, P.hit, 0.05], [2.95, once('fall_back', 0.55), 0.05]], show: [-1, 8] },
  { who: 'man_jacket', at: [[0, 1.1, -6.8, 0, 1], [1.4, 0.4, -7.15, 0, -1], [1.7, -0.4, -6.8, -0.3, 1], [2.6, -2.3, -6.3, -0.2, 1], [4.3, -2.3, -6.3], [5.6, -1.0, -21], [8.2, 0, -51], [8.7, -5, -60]], acts: [[0, FIG.hipsFists], [1.3, P.reaching, 0.15], [1.65, loopC('sword', 3.5), 0.2], [4.3, run(), 0.2]], show: [-1, 8.8] },
  { who: 'lad', dye: { top: '#8a2a1e', bottom: '#1c1c22' }, at: [[0, -0.8, -6.6, 0.1, 1], [1.9, 2.6, -6.2, 0, 1], [4.2, 2.6, -6.2], [5.4, 1.2, -22], [6.2, 0.9, -33], [7.0, 0.3, -40.8, 0, 1], [7.65, 0.3, -40.8]], acts: [[0, loopC('wait_man', 5)], [1.6, loopC('strike', 2)], [4.2, sprint(), 0.2], [7.0, loopC('strike', 6.2), 0.15], [7.48, P.hit, 0.05], [7.6, once('fall_flat', 0.55), 0.05]], show: [-1, 8.6] },
  { who: 'brute', dye: { top: '#d8c8a0' }, scale: 1.04, at: [[0, -1.9, -7.0, 0.2, 1], [1.9, -1.6, -6.0, 0, 1], [4.2, -1.6, -6.0], [5.3, -0.9, -22], [6.1, -0.7, -35.2, 0.4, 1], [6.9, -0.7, -35.2], [7.6, -1.2, -48]], acts: [[0, FIG.hipsFists], [1.9, loopC('hooks', 3, true)], [4.2, sprint(0.3), 0.2], [6.1, once('bat_swing', 0.55), 0.1], [6.75, run(), 0.2]], show: [-1, 8.0] },
  // the vendors in the mandi: one yells and pushes at the runners, one ducks under his cart
  { who: 'vendor', at: [[0, -2.5, -30.5, 1, 0.2]], acts: [[0, { clip: 'idle_weight', loop: true, upper: { clip: 'argue', loop: true }, upperW: 0.9 }], [5.2, { clip: 'idle_weight', loop: true, upper: P.shove, upperW: 0.8 }, 0.15]], show: [3.5, 9] },
  { who: 'vendor', dye: { top: '#d8a848', bottom: '#e0dac8' }, at: [[0, 2.5, -44.5, -1, 0.2]], acts: [[0, loopC('idle', 3)], [6.9, once('duck', 0.7), 0.1]], show: [3.5, 9] },
  // the man in the white shirt, backed toward the shutter by our blows
  { who: 'man_shirt', dye: { top: '#ecebe6' }, scale: 1.06, at: [[0, 0.05, LZ - 1.15, 0, 1], [10.2, 0.05, LZ - 1.15], [10.45, 0.05, LZ - 1.55], [11.4, 0.05, LZ - 1.6], [11.9, 0.05, LZ - 2.95], [16, 0.05, LZ - 2.95]], acts: [[0, loopC('wait_man', 2)], [9.05, P.shove, 0.15], [9.5, loopC('box_guard'), 0.25], [11.9, P.hit, 0.12], [12.25, once('fall_flat', 0.6), 0.1]], show: [6, 16.1] },
  // the police: one comes up behind us and grabs our collar; one runs in from the jeep with his lathi
  { who: 'cop', at: [[0, 3, LZ + 4, -1, -0.4], [14.3, 3, LZ + 4], [14.72, -0.3, LZ + 0.65, -0.3, -1], [15.3, -0.3, LZ + 0.65]], acts: [[0, run()], [14.75, { clip: 'idle_weight', loop: true, upper: P.shove, upperW: 0.5 }, 0.1], [15.05, P.hit, 0.1]], show: [14.25, 16.1] },
  { who: 'cop', dye: { top: '#a8844c' }, at: [[0, 7.6, LZ + 0.6, -1, 0], [14.5, 7.6, LZ + 0.6], [15.4, 2.6, LZ - 0.6], [16, 1, LZ - 1]], acts: [[0, run(0.3)], [15.2, loopC('sword', 4), 0.2]], show: [14.25, 16.1] },
]

/** Blows that land on others: [u, victim, kind]. punch = a fist; stick, belt = weapons; fall = hits the ground. */
const BLOWS: [number, number, 'punch' | 'stick' | 'belt' | 'fall'][] = [
  [2.4, R0, 'punch'], [2.85, R0, 'punch'], [3.3, F1, 'stick'], [3.25, R0, 'fall'], [3.8, F1, 'fall'], [2.7, R3, 'punch'], [3.1, F0, 'punch'], [2.2, F2, 'belt'], [3.6, R2, 'punch'],
  [7.48, R2, 'punch'], [7.9, R2, 'fall'], [12.6, W, 'fall'],
]
/** When WE get hit: [u, how hard 0..1] (the shove, the belt in the mandi, his fist, the collar). */
const TAKEN = [[1.25, 0.6], [7.2, 1], [10.8, 1], [14.75, 0.5]] as const
/** Our fist lands at these u (the arm punches out on each). */
const OURS = [2.4, 2.85, 7.48, 10.2, 11.4, 11.9]
/** The close fight's beats (the single fight of earlier versions, moved to the lot). */
const T = { shove: 9.3, hit1: 10.2, taken: 10.8, hit2: 11.4, shutter: 11.9, down: 12.3, raise: 12.6, stop: 12.95 }
const HITS = [T.hit1, T.hit2, T.shutter]
/** Blood droplets: a third per hit that lands on the white shirt. */
const DROPS = 90

// our arm: guard, full extension, raised over him, and the two ends of a running swing
const GUARD: PovArgs = { shoulder: [0.2, -0.32, 0.08], wrist: [0.12, -0.2, -0.32], pole: [0.8, -0.6, 0], fingers: [-0.15, 0.85, -0.5], palm: [-0.9, 0.1, -0.3] }
const PUNCH: PovArgs = { shoulder: [0.16, -0.28, -0.05], wrist: [0.02, -0.06, -0.7], pole: [0.8, -0.6, 0], fingers: [-0.05, 0.1, -1], palm: [-0.2, -0.95, -0.2] }
const RAISED: PovArgs = { shoulder: [0.2, -0.25, 0.08], wrist: [0.12, 0.02, -0.44], pole: [0.8, -0.2, 0.4], fingers: [-0.1, 0.9, -0.3], palm: [-0.4, 0, -1] }
const RUN_A: PovArgs = { shoulder: [0.2, -0.32, 0.08], wrist: [0.16, -0.32, -0.36], pole: [0.8, -0.6, 0], fingers: [-0.3, 0.7, -0.6], palm: [-0.9, 0, -0.2] }
const RUN_B: PovArgs = { shoulder: [0.2, -0.32, 0.08], wrist: [0.24, -0.62, 0.0], pole: [0.8, -0.6, 0], fingers: [0, -0.4, -1], palm: [-0.9, 0, 0] }
/** His right hand thrown at our face (the hit we take): torso turned into it, weight forward. */
const PUNCH_US: FigurePose = {
  upperarm_r: [-0.08, 0.12, 1], lowerarm_r: [0, 0.1, 1], hand_r: [0, 0.05, 1],
  upperarm_l: [0.35, -0.6, 0.7], lowerarm_l: [-0.15, 0.9, 0.4], hand_l: [0, 1, 0.2],
  spine_02: [0, 1, 0.2], spine_03: [0, 1, 0.25], chestFwd: [0.45, 0, 0.9],
}
/** The lot's crowd, baked: filming, and two running frames for when they scatter. */
const EXTRAS: Extra[] = [['lad', { top: '#3a5a3a' }], ['brute', { top: '#2c4a6a' }], ['man_jacket'], ['vendor'], ['kshitij', { top: '#6a3a5a' }], ['dharmesh', { top: '#5a4a3a' }]]

/** Where a script puts someone at u: position, facing, and how far they have travelled so far. */
function place(at: readonly At[], cum: number[], u: number, out: { x: number; z: number; fx: number; fz: number; dist: number }) {
  let i = 0
  while (i < at.length - 1 && u >= at[i + 1][0]) i++
  const a = at[i], b = at[i + 1]
  let k = 0
  if (b) k = Math.max(0, Math.min(1, (u - a[0]) / (b[0] - a[0])))
  const x = b ? a[1] + (b[1] - a[1]) * k : a[1], z = b ? a[2] + (b[2] - a[2]) * k : a[2]
  const dx = b ? b[1] - a[1] : 0, dz = b ? b[2] - a[2] : 0, len = Math.hypot(dx, dz)
  out.x = x; out.z = z
  out.dist = cum[i] + len * k
  // moving: face the way we go; standing: face as told (or keep the last heading)
  if (len > 0.4 && k > 0 && k < 1) { out.fx = dx / len; out.fz = dz / len }
  else if (a[3] !== undefined) { out.fx = a[3]; out.fz = a[4] ?? 0 }
}
/** Distance travelled up to each waypoint (for foot-locked runs). */
const cumulative = (at: readonly At[]) => at.map((_, i) => at.slice(0, i).reduce((s, p, j) => s + Math.hypot(at[j + 1][1] - p[1], at[j + 1][2] - p[2]), 0))
/** 0 → 1 → 0 over [a, b], peaking at fraction `peak`. */
const bump = (u: number, a: number, b: number, peak = 0.5) => (u < a || u > b ? 0 : u < a + (b - a) * peak ? smoothstep(a, a + (b - a) * peak, u) : 1 - smoothstep(a + (b - a) * peak, b, u))

function Fight({ range: r }: { range: SceneRange }) {
  useMotionLibrary()
  const make = useCastBuilder(['lad', 'kshitij', 'dharmesh', 'brute', 'man_jacket', 'vendor', 'man_shirt', 'cop'])
  const arm = useArm('adult', { sleeve: '#121214' })
  const trig = useMemo(() => makeTriggers(), [])

  // ── the cast, and their run acts (distance is written into them every frame) ─────────────
  const people = useMemo(() => CAST.map((c, i) => {
    const fig = make(c.who, { dye: c.dye, seed: i + 50, scale: c.scale })
    fig.allFours = true
    const a = Object.assign(new Animator(fig, { seed: seedOf(i + 110), breath: 1.5, softness: 1.05 }), { fig })
    const runs = c.acts.map((k) => k[1]).filter((x): x is ClipAct => (x as ClipAct).dist !== undefined)
    return { a, fig, runs, cum: cumulative(c.at), st: { x: 0, z: 0, fx: 0, fz: 1, dist: 0 } }
  }), [make])
  // weapons in hands; caps on the constables' heads (scaled back out of the head bone's scale)
  const gear = useMemo(() => {
    const stump = buildStump(), bat = buildBat(), belt = buildBelt(), lathi = buildLathi(), caps = [buildCap(), buildCap()]
    people[R1].fig.hold(stump, 'r'); people[R3].fig.hold(bat, 'r'); people[R2].fig.hold(belt.g, 'r'); people[C1].fig.hold(lathi, 'r')
    caps.forEach((c, i) => { const h = people[C0 + i].fig.root.getObjectByName('head')!; c.position.set(0, 0.12, 0.0); c.scale.setScalar(1 / Math.max(0.01, h.getWorldScale(new Vector3()).x)); h.add(c) })
    return { stump, bat, belt, lathi }
  }, [people])

  // ── the sets: the playground, the wall and gate, the mandi lane, the parking lot ──────────
  const set = useMemo(() => buildSets(), [])
  const sky = useMemo(() => skyMaterial([0.05, 0.06, 0.14], [0.45, 0.22, 0.2], [0.95, 0.48, 0.22]), [])
  /** The sky's three bands at dusk and at night; the take blends between them. */
  const SKY = useMemo(() => ({ dusk: [[0.05, 0.06, 0.14], [0.45, 0.22, 0.2], [0.95, 0.48, 0.22]], night: [[0.004, 0.006, 0.02], [0.02, 0.025, 0.05], [0.12, 0.07, 0.05]] }), [])

  // the stump that gets pulled stands in the ground until then
  const groundStump = useMemo(() => { const g = buildStump(); g.position.set(O.x + 0.13, 0.25, O.z - 7.3); return g }, [])
  // crates knocked over in the mandi, and the tomatoes that roll out
  const crates = useMemo(() => [0, 1, 2].map((i) => { const s = makeSet(); buildCrate(s, i + 1, i === 0 ? 0 : i === 1 ? 1 : 3); const g = new Group(); g.add(s.build()); return g }), [])
  const tomatoes = useMemo(() => { const im = new InstancedMesh(new SphereGeometry(0.036, 10, 8), vegMats()[0], 36); im.frustumCulled = false; return im }, [])
  // burst tomatoes on the lane where runners step
  const splats = useMemo(() => {
    const t = canvasTex(128, 128, (c, w, h) => { const q = rng(4); c.fillStyle = 'rgba(150,15,8,0.95)'; c.beginPath(); c.arc(w / 2, h / 2, 26, 0, 7); c.fill(); for (let i = 0; i < 14; i++) { c.beginPath(); c.arc(w / 2 + (q() - 0.5) * 90, h / 2 + (q() - 0.5) * 90, 3 + q() * 9, 0, 7); c.fill() } })
    const im = new InstancedMesh(new PlaneGeometry(0.34, 0.34).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, color: '#9a8a88' }), 8)
    im.frustumCulled = false
    return im
  }, [])
  // the bulb the bat goes through: a cord and a bulb that swing, then go dark
  const bulb = useMemo(() => { const g = new Group(), m = street(); const cord = new Mesh(cy(0.004, 0.004, 0.7, 4), m.black); cord.position.y = -0.35; const b = new Mesh(sp(0.05, 12), glow('#ffc070')); b.position.y = -0.72; g.add(cord, b); g.position.set(O.x - 0.3, 3.0, O.z - 35.9); return { g, b } }, [])
  // the police jeep and its two beacons (red / blue, alternated)
  const jeep = useMemo(() => { const s = makeSet(); buildJeep(s); const g = new Group(); g.add(s.build()); const beacon = [new Mesh(rb(0.5, 0.12, 0.2), glow('#ff2020')), new Mesh(rb(0.5, 0.12, 0.2), glow('#2040ff'))]; beacon.forEach((b, i) => { b.position.set(i ? 0.3 : -0.3, 2.04, -0.4); g.add(b) }); return { g, beacon } }, [])

  // ── the lot's crowd: a ring filming us, then running away (two baked run frames) ─────────
  const poses = useMemo(() => [P.phoneUp, clipPose('run_fast', 0.1), clipPose('run_fast', 0.45)], [])
  const bakes = useCastBakes(EXTRAS, poses, 0.028)
  const ring = useMemo(() => {
    const q = rng(61)
    return Array.from({ length: 18 }, (_, i) => {
      const a = -1.9 + (i / 17) * 3.8, rad = 5.0 + q() * 1.2
      return { x: Math.sin(a) * rad, z: LZ - 1.5 + Math.cos(a) * rad * 0.8, ry: Math.PI + a, s: 0.95 + q() * 0.1, flee: a + (q() - 0.5) * 0.6 }
    })
  }, [])
  const crowd = useMemo(() => {
    const items = ring.map((q) => ({ p: [O.x + q.x, 0, O.z + q.z] as const, r: [0, q.ry, 0] as const, s: q.s }))
    const filming = crowdOf(bakes[0], items), runA = crowdOf(bakes[1], items), runB = crowdOf(bakes[2], items)
    // their phone screens, held up in front of each face and turned to the holder (single-sided:
    // from our side we see only the phone's dark back and the glow on their faces)
    const screens = instanced(new PlaneGeometry(0.075, 0.14), glow('#eef3ff'), items.map((it) => ({ p: [it.p[0] + Math.sin(it.r[1]) * 0.32, 1.5, it.p[2] + Math.cos(it.r[1]) * 0.32] as const, r: [0, it.r[1] + Math.PI, 0] as const })))
    const g = new Group(); g.add(...filming, ...runA, ...runB, screens)
    return { g, filming, runA, runB, screens }
  }, [bakes, ring])

  // ── blood, dust, moths, the shirt, the smear on the shutter ───────────────────────────────
  const drops = useMemo(() => {
    const im = new InstancedMesh(new SphereGeometry(0.012, 6, 4), painted({ color: '#5a0008', roughness: 0.2, emissive: '#2a0004', emissiveIntensity: 0.5 }), DROPS)
    im.frustumCulled = false
    const q = rng(62)
    return { im, vel: Array.from({ length: DROPS }, () => new Vector3((q() - 0.5) * 2.2, 0.6 + q() * 2.2, (q() - 0.3) * 1.6)), size: Array.from({ length: DROPS }, () => 0.3 + q() * 0.8) }
  }, [])
  const dust = useMemo(() => makePuffs(70, { color: '#a89070' }), [])
  const moths = useMemo(() => makeDust({ count: 320, center: [O.x + 1.5, 4.8, O.z + LZ - 1.5], size: [3, 2, 3], seed: 144, brightness: 2, pointSize: 1.3 }), [])
  const smear = useMemo(() => {
    const t = canvasTex(128, 256, (c, _w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(110,0,10,0.95)'); g.addColorStop(1, 'rgba(110,0,10,0)'); c.fillStyle = g; for (let i = 0; i < 7; i++) c.fillRect(20 + i * 12 + Math.sin(i) * 4, 10, 6 + (i % 3) * 3, h * (0.5 + 0.5 * Math.abs(Math.sin(i * 2.3)))) })
    const m = new Mesh(new PlaneGeometry(0.6, 1.3), new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0 }))
    m.position.set(O.x + 0.1, 1.45, O.z + LZ - 3.03)
    return m
  }, [])
  // his shirt's own material (cast dyes are per-figure), reddened as the fight goes on
  const shirt = useMemo(() => people[W].fig.parts.top.material as unknown as { color: Color }, [people])
  const white = useMemo(() => new Color('#ecebe6'), []), blood = useMemo(() => new Color('#7a0010'), [])
  const contacts = useMemo(() => makeContacts(80), [])
  const tmp = useMemo(() => ({ at: new Vector3(), face: new Vector3(), head: new Vector3(), m: new Matrix4(), v: new Vector3(), a: new Vector3(), pose: newPose() }), [])

  useSceneFrame(r, (u) => {
    const p = trig.step(u)
    const inPlay = 1 - smoothstep(4.6, 5.6, u), inLot = smoothstep(8.2, 9.0, u)
    // dusk becomes night as the take goes on
    const nk = smoothstep(3, 9, u)
    for (const [k, i] of [['uTop', 0], ['uMid', 1], ['uLow', 2]] as const) { const val = sky.uniforms[k].value as number[]; for (let c = 0; c < 3; c++) val[c] = SKY.dusk[i][c] + (SKY.night[i][c] - SKY.dusk[i][c]) * nk }
    hemi([0.16 - nk * 0.09, 0.14 - nk * 0.07, 0.2 - nk * 0.08], [0.1 - nk * 0.06, 0.07 - nk * 0.04, 0.05 - nk * 0.03])
    // one shadow-caster at a time: the floodlight over the playground, then the lot's sodium lamp
    if (u < 6) sun([-0.55, 0.78, 0.3], [1, 0.9, 0.74], 2.6 * inPlay, tmp.a.set(O.x, 0, O.z - 6))
    else sun([-0.25, 1, 0.35], [1, 0.62, 0.3], 2.4 * inLot, tmp.a.set(O.x, 0, O.z + LZ - 1))
    light(O.x - 9, 11, O.z - 2, 30, '#fff0d8', 16 * inPlay)
    // the mandi's bulbs (the third is the one the bat breaks; it lights itself below)
    for (let i = 0; i < 6; i++) light(O.x + (i % 2 ? 0.8 : -0.8), 2.4, O.z - 28 - i * 5, 5, '#ffc070', i === 2 ? 0 : 5)
    light(O.x + 1.6, 5.4, O.z + LZ - 1.5, 15, '#ffa040', 14 * inLot)
    light(O.x, 1.7, O.z + LZ - 5, 6, '#cfe2ff', 0.8 * inLot)

    // ── the people ──────────────────────────────────────────────────────────────────────
    contacts.begin(); dust.begin()
    people.forEach((q, i) => {
      const c = CAST[i], [s0, s1] = c.show ?? [-9, 99]
      q.fig.root.visible = u > s0 && u < s1
      if (!q.fig.root.visible) return
      place(c.at, q.cum, u, q.st)
      for (const rr of q.runs) rr.dist = q.st.dist
      q.a.lookAt = view.camera?.position ?? null
      q.a.lookWeight = i === R0 && u < 1.4 ? 1 : i === W && u < T.down ? 1 : i >= V0 && i <= V1 ? 0.6 : 0
      q.a.breath = 1.3 + smoothstep(1.5, 4, u) * 1.2
      drive(q.a, c.acts, u, tmp.at.set(O.x + q.st.x, 0, O.z + q.st.z), tmp.face.set(q.st.fx, 0, q.st.fz), i * 0.37, i === W ? (m) => { overlay(m, PUNCH_US, bump(u, T.taken - 0.22, T.taken + 0.18, 0.45)) } : undefined)
      contacts.body(q.fig, 0)
      // dust kicked up by running feet on the playground's dry ground
      if (u > 4.2 && u < 6 && q.st.z > -24) {
        for (const f of ['foot_l', 'foot_r'] as const) { q.fig.bonePos(f, tmp.v); if (tmp.v.y < 0.12 && Math.abs(q.st.dist % 1.3) < 0.5) dust.puff(tmp.v.x, 0.15, tmp.v.z, 0.35, 0.18, i * 3 + (f === 'foot_l' ? 1 : 2)) }
      }
    })
    // faces: the leader shouts in our face; the man in white hates us; the vendor yells
    people[R0].fig.face('shout', u < 1.3 ? 0.55 + 0.35 * Math.sin(film.clock * 7) ** 2 : 0)
    people[R0].fig.face('anger', u < 2.9 ? 0.8 : 0)
    people[W].fig.face('anger', u < T.down ? 0.9 : 0)
    people[W].fig.face('shout', bump(u, 8.9, 9.4, 0.3))
    people[V0].fig.face('shout', range(u, 5.3, 5.6) * (1 - smoothstep(6.5, 7, u)))
    people[F1].fig.face('shout', bump(u, 3.25, 3.6, 0.3))
    // weapons appear when they are drawn
    groundStump.visible = u < 1.55
    gear.stump.visible = u >= 1.55
    gear.bat.visible = u > 5.6
    gear.belt.g.visible = u > 1.5
    gear.belt.bend(Math.sin(film.clock * 6.3) * (u > 1.6 && u < 4.2 ? 0.9 : u > 7 && u < 7.6 ? 1 : 0.2), film.clock)
    // the blows that land: a spring kick through neck and chest, a sound; falls throw dust
    for (const [t, vi, kind] of BLOWS) {
      if (!trig.crossed(p, u, t)) continue
      const a = people[vi].a
      if (kind === 'fall') { audio.cue('bodyFall', { gain: 0.7, pan: 0 }); people[vi].fig.bonePos('pelvis', tmp.v); for (let k = 0; k < 6; k++) dust.puff(tmp.v.x + Math.sin(k) * 0.4, 0.2, tmp.v.z + Math.cos(k) * 0.4, 0.6, 0.3, k); continue }
      a.kick('neck_01', 2.5, 0, -7); a.kick('headFwd', 6, 3, -2); a.kick('spine_03', 1.5, 0, -4)
      audio.cue(kind === 'stick' ? 'snap' : kind === 'belt' ? 'slap' : t % 0.2 > 0.1 ? 'punch1' : 'punch0', { gain: 0.8 })
    }
    contacts.end()

    // ── the mandi: crates go over as the runners hit them; tomatoes roll and burst ──────────
    crates.forEach((g, i) => {
      const t0 = 5.95 + i * 0.12, k = smoothstep(t0, t0 + 0.3, u)
      // the first sits on a cart edge and falls; the others are on the ground and tip
      g.position.set(O.x + 1.55 - k * 0.3, i === 0 ? 0.62 * (1 - k) : 0, O.z - 33.6 - i * 0.6 - k * 0.4)
      g.rotation.set(-k * 1.4, 0, -k * (0.6 + i * 0.4))
      if (trig.crossed(p, u, t0 + 0.25)) audio.cue('crash', { gain: 0.35, pan: 0.5, rate: 1.6 })
    })
    // tomatoes: each rolls from the fallen crate at its own speed and angle (a pure function of u)
    const tr = rng(77)
    for (let i = 0; i < 36; i++) {
      const t = Math.max(0, u - 6.0 - tr() * 0.2), spd = 0.8 + tr() * 2.5, dirx = (tr() - 0.7) * 0.8
      const x = O.x + 1.3 + dirx * t * spd, z = O.z - 33.8 - t * spd * (0.5 + tr()), y = 0.04 + Math.max(0, 0.5 - t * 3)
      tmp.m.makeRotationX(-t * spd / 0.036).setPosition(x, u > 6 ? y : -5, z)
      tomatoes.setMatrixAt(i, tmp.m)
    }
    tomatoes.instanceMatrix.needsUpdate = true
    const stepsOn = [6.3, 6.45, 6.6, 6.8, 7.05, 7.3, 7.75, 7.95]
    stepsOn.forEach((t, i) => {
      const on = u > t ? 1 : 0
      tmp.m.makeScale(on, 1, on).setPosition(O.x + (i % 2 ? 0.25 : -0.25), 0.012, O.z - 34.5 - i * 1.9)
      splats.setMatrixAt(i, tmp.m)
      if (trig.crossed(p, u, t)) audio.cue(i % 2 ? 'splat1' : 'splat0', { gain: 0.5 })
    })
    splats.instanceMatrix.needsUpdate = true
    // the bulb: the bat goes through it, it swings out and dies
    const hitB = u - 6.45
    bulb.g.rotation.x = hitB > 0 ? Math.sin(hitB * 14) * Math.exp(-hitB * 2) * 1.1 : 0
    bulb.b.visible = hitB < 0.05
    if (trig.crossed(p, u, 6.45)) { audio.cue('shatter', { gain: 0.6 }); fx.flash += 0.2 }
    if (hitB < 0.05) light(O.x - 0.3, 2.3, O.z - 35.9, 5, '#ffc070', 6)

    // ── the lot: the shirt reddens, blood flies, the smear, the filmers, the scatter ─────────
    shirt.color.copy(white).lerp(blood, smoothstep(T.hit1, T.stop, u) * 0.55)
    ;(smear.material as MeshBasicMaterial).opacity = smoothstep(T.shutter, T.shutter + 0.25, u)
    people[W].fig.bonePos('head', tmp.head)
    // each hit throws a third of the drops from his head on a ballistic arc (slowed: it hangs)
    let n = 0
    for (let h = 0; h < HITS.length; h++) {
      const t = u - HITS[h]
      for (let i = 0; i < DROPS / 3; i++, n++) {
        const tt = Math.max(0, t) * 0.55, vv = drops.vel[n]
        const y = Math.max(0.01, tmp.head.y + vv.y * tt - 4.9 * tt * tt), s = t > 0 ? drops.size[n] : 0
        tmp.m.makeScale(s, s * (y <= 0.011 ? 0.15 : 1), s).setPosition(tmp.head.x + vv.x * tt, y, tmp.head.z + vv.z * tt)
        drops.im.setMatrixAt(n, tmp.m)
      }
      if (trig.crossed(p, u, HITS[h])) { audio.cue(h % 2 ? 'punch1' : 'punch0', { gain: 0.9 }); if (h === 2) audio.cue('metal', { gain: 0.8 }); people[W].a.kick('neck_01', 2.5, 0, -7); people[W].a.kick('headFwd', 6, 3, -2) }
    }
    drops.im.instanceMatrix.needsUpdate = true
    // the ring: filming until the police come, then running (two frames flipped at 7 Hz)
    const flee = smoothstep(14.3, 14.5, u), frame = Math.floor(film.clock * 7) % 2
    crowd.filming.forEach((m) => (m.visible = flee < 0.5))
    crowd.screens.visible = flee < 0.5
    crowd.runA.forEach((m) => (m.visible = flee >= 0.5 && frame === 0))
    crowd.runB.forEach((m) => (m.visible = flee >= 0.5 && frame === 1))
    const go = Math.max(0, u - 14.35) * 9
    ring.forEach((q, i) => {
      const sw = Math.sin(film.clock * (0.6 + (i % 4) * 0.13) + i * 1.7)
      const x = O.x + q.x + Math.sin(q.flee) * go + sw * 0.03 * (1 - flee), z = O.z + q.z + Math.cos(q.flee) * go
      const ry = flee > 0.5 ? q.flee : q.ry + sw * 0.06
      const list = flee >= 0.5 ? (frame ? crowd.runB : crowd.runA) : crowd.filming
      setInstance(list[i % list.length], Math.floor(i / list.length), { p: [x, 0, z], r: [0, ry, 0], s: q.s })
    })

    // ── the police: siren, the jeep sliding in, red and blue on everything ──────────────────
    const cops = smoothstep(13.95, 14.2, u)
    const jk = smoothstep(14.0, 14.7, u)
    jeep.g.position.set(O.x + 15 - jk * 8.5, 0, O.z + LZ + 1.8)
    jeep.g.rotation.y = -Math.PI / 2 - (1 - jk) * 0.2
    jeep.g.visible = cops > 0
    const red = Math.sin(film.clock * 9) > 0
    jeep.beacon[0].visible = red; jeep.beacon[1].visible = !red
    if (cops > 0) light(jeep.g.position.x, 2.3, jeep.g.position.z, 16, red ? '#ff2a2a' : '#2a4aff', 18 * cops)
    if (trig.crossed(p, u, 13.95)) audio.cue('siren', { gain: 0.55, pan: 0.6 })
    if (trig.crossed(p, u, 14.4)) audio.cue('whistle', { gain: 0.5, pan: -0.3 })
    if (trig.crossed(p, u, 14.45)) audio.cue('shout1', { gain: 0.5, pan: -0.5 })
    // the hand on our collar: the constable behind us reaches over our left shoulder
    const grab = bump(u, 14.6, 15.1, 0.6)
    if (u > 14.5 && u < 15.3) people[C0].fig.reach('r', camPoint(-0.13, -0.2, -0.2, tmp.v), grab, camDir(-1, -0.5, 0.3, tmp.a))
    if (trig.crossed(p, u, 14.72)) audio.cue('rustle0', { gain: 0.8 })

    // ── us: hits taken, our arm ─────────────────────────────────────────────────────────────
    for (const [t, k] of TAKEN) {
      const b = bump(u, t, t + 0.3, 0.4) * k
      fx.shake += b * 0.05; fx.blood += b * 0.8; fx.ca += b * 0.6
      if (trig.crossed(p, u, t)) audio.cue('punch1', { gain: k, rate: 0.8 })
    }
    for (const t of OURS) fx.shake += bump(u, t, t + 0.12, 0.5) * 0.02
    fx.shake += bump(u, 6.3, 6.75, 0.4) * 0.02 // the duck under the bat
    // punch extension: the strongest of all our blows near u
    let k = 0
    for (const t of OURS) k = Math.max(k, bump(u, t - 0.15, t + 0.12, 0.5))
    const running = Math.max(range(u, 4.3, 4.6) * (1 - smoothstep(5.8, 6.1, u)), range(u, 7.65, 7.9) * (1 - smoothstep(8.6, 8.9, u)), range(u, 15.15, 15.4))
    const raise = smoothstep(T.raise - 0.2, T.raise, u) * (1 - smoothstep(13.6, 13.9, u))
    const open = smoothstep(T.stop, T.stop + 0.25, u) * (1 - smoothstep(14.5, 14.8, u))
    const swing = Math.sin(film.clock * 9) * 0.5 + 0.5
    const args = mixArgs(mixArgs(mixArgs(GUARD, PUNCH, k), RAISED, raise), mixArgs(RUN_A, RUN_B, swing), running)
    mixPose(POSES.fist, POSES.open, open, tmp.pose)
    // after it opens, the hand shakes
    const tremble = open * (1 - smoothstep(14.2, 14.5, u)) * 0.006
    arm.root.visible = u > 1.5 && u < LEN + 0.02
    if (arm.root.visible) povPlace(arm, { ...args, wrist: [args.wrist[0] + Math.sin(film.clock * 41) * tremble, args.wrist[1] + Math.sin(film.clock * 37) * tremble, args.wrist[2]] }, tmp.pose)

    // the sounds of the take
    if (trig.crossed(p, u, 1.25)) audio.cue('thud', { gain: 0.6, rate: 1.4 })
    if (trig.crossed(p, u, 1.6)) audio.cue('shout0', { gain: 0.55, pan: -0.3 })
    if (trig.crossed(p, u, 1.95)) audio.cue('shout2', { gain: 0.5, pan: 0.4 })
    if (trig.crossed(p, u, 4.25)) audio.cue('shout1', { gain: 0.5, pan: 0 })
    if (trig.crossed(p, u, 5.3)) audio.cue('shout2', { gain: 0.45, pan: -0.7 })
    if (trig.crossed(p, u, T.shove)) audio.cue('thud', { gain: 0.6, rate: 1.4 })
    if (trig.crossed(p, u, T.stop + 0.2)) audio.cue('tinnitus', { gain: 0.5 })
    fx.black += smoothstep(15.55, 16, u) * within(u, r.length)
    dust.end()
  })

  return (
    <SceneRoot range={r}>
      <mesh position={[O.x, 0, O.z - 30]} material={sky} renderOrder={-10}>
        <sphereGeometry args={[300, 32, 16]} />
      </mesh>
      <primitive object={set} />
      <primitive object={groundStump} />
      {crates.map((g, i) => <primitive key={i} object={g} />)}
      <primitive object={tomatoes} />
      <primitive object={splats} />
      <primitive object={bulb.g} />
      <primitive object={jeep.g} />
      <primitive object={crowd.g} />
      <primitive object={smear} />
      {people.map((q, i) => <primitive key={i} object={q.fig.root} />)}
      <primitive object={contacts.mesh} />
      <primitive object={dust.mesh} />
      <primitive object={drops.im} />
      <primitive object={moths} />
      <primitive object={arm.root} />
    </SceneRoot>
  )
}

/** The three places of the take, merged into one set (a few draw calls per material). */
function buildSets(): Group {
  const s = makeSet(), m = street(), r = rng(91)
  const dirt = painted({ color: '#a89070', roughness: 1, spec: 0.15, detail: [0.25, 1.6, 0.3, 0.25] })
  const pitch = painted({ color: '#c8b088', roughness: 0.95, spec: 0.2, detail: [0.2, 3, 0.2, 0.2] })
  // ── the playground: dust, a worn pitch, its stumps, the boundary wall with painted ads ──
  s.put(bx(40, 0.1, 36), dirt, [O.x, -0.05, O.z - 6])
  s.put(bx(2.6, 0.02, 20), pitch, [O.x, 0.005, O.z + 2.5])
  // stumps at both ends (the near set misses the one that gets pulled, placed on its own)
  for (const z of [-7.3, 12.2]) for (const x of [-0.13, 0, 0.13]) if (!(z < 0 && x > 0.1)) s.put(cy(0.016, 0.017, 0.7, 10), m.wood, [O.x + x, 0.35, O.z + z])
  for (const z of [-7.3, 12.2]) for (const x of [-0.065, 0.065]) s.put(cy(0.01, 0.01, 0.11, 8), m.wood, [O.x + x, 0.71, O.z + z], [0, 0, Math.PI / 2])
  const ads = canvasTex(1024, 128, (c, _w, h) => { const cols = ['#1a5a9a', '#c83a1a', '#2a8a4a', '#d8a020', '#7a2a7a']; for (let i = 0; i < 8; i++) { c.fillStyle = cols[i % 5]; c.fillRect(i * 128, 0, 128, h); c.fillStyle = '#fff'; c.font = 'bold 30px sans-serif'; c.textAlign = 'center'; c.fillText(['COLA', 'TUITION', 'CEMENT', 'TEA', 'PAN', 'GYM', 'DJ', 'SOAP'][i], i * 128 + 64, 76) } })
  ads.wrapS = 1000 // RepeatWrapping
  ads.repeat.set(3, 1)
  const adMat = painted({ map: ads, roughness: 0.8 })
  for (const [x, z, w, ry] of [[-16, -6, 36, Math.PI / 2], [16, -6, 36, -Math.PI / 2], [0, 12, 32, Math.PI]] as const) s.at([O.x + x, 0, O.z + z], ry, () => { s.put(bx(w, 2.2, 0.25), m.walls[3], [0, 1.1, 0]); s.put(new PlaneGeometry(w, 0.9), adMat, [0, 1.25, 0.13]) })
  // the wall toward the market with its gate, a floodlight pole and its lamps
  for (const x of [-9.3, 9.3]) s.put(bx(14.4, 2.4, 0.3), m.walls[0], [O.x + x, 1.2, O.z - 24])
  for (const x of [-2.1, 2.1]) s.put(bx(0.5, 3, 0.5), m.concrete, [O.x + x, 1.5, O.z - 24])
  s.put(cy(0.14, 0.2, 12, 10), m.iron, [O.x - 9, 6, O.z - 2])
  for (let i = 0; i < 6; i++) s.put(rb(0.5, 0.4, 0.2, 0.04), m.iron, [O.x - 9.3 + (i % 3) * 0.55, 11.6 + Math.floor(i / 3) * 0.45, O.z - 1.8], [0.4, 0.5, 0])
  for (let i = 0; i < 6; i++) s.put(bx(0.44, 0.34, 0.02), m.tube, [O.x - 9.25 + (i % 3) * 0.55, 11.55 + Math.floor(i / 3) * 0.45, O.z - 1.68], [0.4, 0.5, 0])
  ;[[-11, 7, 0.3], [11.5, -14, 2.2], [-12, -18, 1.4]].forEach(([x, z, ry], i) => s.at([O.x + x, 0, O.z + z], ry, () => buildBike(s, i)))
  s.put(cy(0.9, 0.9, 1.6, 20), m.black, [O.x + 12, 0.8, O.z + 8]) // a water tank by the wall
  for (let i = 0; i < 40; i++) s.put(sp(0.04 + r() * 0.08, 6), m.concrete, [O.x + (r() - 0.5) * 30, 0.02, O.z - 6 + (r() - 0.5) * 30]) // stones
  // ── the mandi lane: carts and heaps on both sides, sacks, crates, tarps and bulbs overhead ─
  s.put(bx(8, 0.1, 32), painted({ color: '#4a4440', roughness: 0.6, spec: 0.8, detail: [0.25, 6, 0.3, 0.3] }), [O.x, -0.04, O.z - 40])
  for (const side of [-1, 1]) {
    s.put(bx(0.3, 4, 32), m.walls[side > 0 ? 2 : 4], [O.x + side * 4, 2, O.z - 40])
    for (let i = 0; i < 7; i++) {
      const z = O.z - 27.5 - i * 4.2
      s.at([O.x + side * 2.55, 0, z], 0, () => { buildCart(s, i + (side > 0 ? 1 : 0), false); for (let h = 0; h < 4; h++) heap(s, (i * 2 + h + (side > 0 ? 3 : 0)) % 6, 0.24, 0.4, 0.86, 26, i * 7 + h + side) })
      s.at([O.x + side * 3.6, 0, z + 1.6], 0, () => buildSack(s, (i + 1) % 6))
      s.at([O.x + side * 3.5, 0, z - 1.3], 0.2, () => { buildCrate(s, i, i % 6); s.at([0, 0.3, 0], 0.4, () => buildCrate(s, i + 1, -1)) })
      s.put(tarp(3.6, 4.4, i + side * 10), m.tarps[(i + (side > 0 ? 1 : 0)) % 3], [O.x + side * 2.3, 3.0, z], [0, 0, side * 0.18])
      for (const zz of [-2, 2]) s.bar([O.x + side * 1.0, 0, z + zz], [O.x + side * 1.0, 3.0, z + zz], 0.025, m.wood)
      if (i % 2 === 0) { s.bar([O.x + side * 0.8, 3.0, z], [O.x + side * 0.8, 2.45, z], 0.004, m.black); s.put(sp(0.045, 10), m.bulb, [O.x + side * 0.8, 2.4, z]) }
    }
  }
  // ── the parking lot: asphalt, painted bays, cars, the shutter wall, the sodium lamp ──────
  s.put(bx(30, 0.1, 22), m.road, [O.x, -0.05, O.z + LZ - 2])
  for (let i = -5; i <= 5; i++) if (Math.abs(i) > 1) s.put(bx(0.08, 0.01, 4.6), m.white, [O.x + i * 2.6, 0.005, O.z + LZ + 5])
  ;[[-7.8, LZ + 5, 0, 1], [-5.2, LZ + 5, 0, 3], [6.5, LZ + 5, Math.PI, 2], [-9, LZ - 4, Math.PI / 2, 0], [9.5, LZ - 8, -Math.PI / 2, 3]].forEach(([x, z, ry, c]) => s.at([O.x + x, 0, O.z + z], ry, () => buildCar(s, c)))
  s.put(bx(16, 5.2, 0.4), m.walls[1], [O.x, 2.6, O.z + LZ - 3.3])
  s.put(shutterGeo(4, 2.9), m.shutter[0], [O.x, 1.45, O.z + LZ - 3.08])
  s.put(rb(4.2, 0.35, 0.3), m.iron, [O.x, 3.05, O.z + LZ - 3.0])
  for (const x of [-4.5, 4.5]) s.put(shutterGeo(3.4, 2.9), m.shutter[x > 0 ? 2 : 3], [O.x + x, 1.45, O.z + LZ - 3.08])
  s.at([O.x + 2.6, 0, O.z + LZ - 1.5], 0, () => buildPole(s, -1))
  return s.build()
}

/** World point from take-local (playground) coordinates, and from lot-local ones. */
const v = (x: number, y: number, z: number) => [O.x + x, y, O.z + z] as const
const l = (x: number, y: number, z: number) => [O.x + x, y, O.z + LZ + z] as const

export const fightSpec: SceneSpec = {
  id: 'p3.fight',
  Component: Fight,
  camera: [
    // the playground: face to face, the shove, the melee, turning to see it
    { u: 0, pos: v(0.2, 1.7, -1.6), at: v(0, 1.6, -6.5), fov: 56, cut: true, hand: 1.4 },
    { u: 0.7, pos: v(0.02, 1.7, -3.55), at: v(0, 1.66, -4.2), fov: 50, tension: 0.6, hand: 1.6 },
    { u: 1.32, pos: v(0.15, 1.66, -2.8), at: v(0, 1.6, -5), fov: 56, roll: 0.08, hand: 2.4 },
    { u: 1.9, pos: v(0.1, 1.7, -3.3), at: v(0, 1.4, -6), fov: 58, hand: 2.4 },
    { u: 2.85, pos: v(0.05, 1.7, -3.7), at: v(0, 1.2, -4.8), fov: 58, hand: 2.4 },
    { u: 3.4, pos: v(-0.3, 1.7, -3.9), at: v(-3, 0.8, -5.6), fov: 60, hand: 2.4 },
    { u: 3.95, pos: v(0.2, 1.7, -4.1), at: v(3, 1.3, -6.4), fov: 60, hand: 2.4 },
    // the run: through the gate and down the market lane, the duck under the bat
    { u: 4.4, pos: v(0, 1.66, -5.2), at: v(0, 1.5, -24), fov: 62, hand: 3 },
    { u: 5.6, pos: v(0, 1.62, -24.5), at: v(0, 1.4, -40), fov: 64, hand: 3 },
    { u: 6.3, pos: v(0.1, 1.6, -33.4), at: v(-0.4, 1.6, -40), fov: 62, hand: 3 },
    { u: 6.55, pos: v(0.25, 1.15, -34.4), at: v(-0.6, 2.2, -38), fov: 64, roll: -0.1, hand: 3 },
    { u: 7.0, pos: v(0.1, 1.62, -39.4), at: v(0.3, 1.5, -42), fov: 60, hand: 2.6 },
    { u: 7.5, pos: v(0.0, 1.6, -39.8), at: v(0.3, 0.9, -41.6), fov: 60, roll: 0.06, hand: 2.6 },
    { u: 8.6, pos: v(0.0, 1.66, -58), at: v(0, 1.5, LZ - 2), fov: 62, hand: 3 },
    // the lot: the close fight (the beats of the single fight)
    { u: 9.0, pos: l(0, 1.7, 0.4), at: l(0, 1.75, -2), fov: 56, hand: 1.6 },
    { u: 10.2, pos: l(0.04, 1.7, 0.1), at: l(0, 1.75, -2), fov: 54, hand: 2.4 },
    { u: 10.85, pos: l(-0.15, 1.62, 0.3), at: l(0.6, 1.5, -2), fov: 56, roll: 0.15 },
    { u: 11.6, pos: l(0, 1.7, -0.6), at: l(0, 1.6, -3), fov: 54 },
    { u: 12.4, pos: l(0, 1.75, -1.2), at: l(0, 0.3, -2.6), fov: 56 },
    { u: 13.2, pos: l(0, 1.7, -1.1), at: l(0, 0.5, -2.6), fov: 56, tension: 0.6, hand: 1.2 },
    { u: 13.9, pos: l(0, 1.7, -0.6), at: l(-3, 1.6, -4), fov: 60 },
    // the police: the jeep, the grab, twisting free, running into the dark
    { u: 14.35, pos: l(0, 1.7, -0.4), at: l(5, 1.3, 1.2), fov: 60, hand: 2 },
    { u: 14.8, pos: l(-0.1, 1.6, 0.15), at: l(-1.2, 1.0, -1.2), fov: 64, roll: -0.22, hand: 3.5 },
    { u: 15.2, pos: l(0.4, 1.6, -0.1), at: l(-6, 1.4, 2), fov: 62, roll: 0.15, hand: 3 },
    { u: 16, pos: l(-6.5, 1.68, 1.2), at: l(-16, 1.4, 4), fov: 64, hand: 3 },
  ],
  look: [
    { u: 0, veilBlack: 0.9, veilWhite: 0, exposure: 0.5, saturation: 1.12, contrast: 1.15, tint: [1.08, 0.97, 0.9], paint: 0.45, ink: 0.5, bloom: 1.1, vignette: 0.55, grain: 0.4, paper: 0.1 },
    { u: 0.4, veilBlack: 0 },
    { u: 9, exposure: 0.35, saturation: 1.15 },
    { u: 13.2, saturation: 1.15 },
    // the moment the fist opens, colour drains; it comes back with the sirens
    { u: 13.9, saturation: 0.65, exposure: 0.2 },
    { u: 14.2, saturation: 1.1, exposure: 0.35 },
  ],
  fog: { color: '#1e1a24', near: 22, far: 80 },
}
