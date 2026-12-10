// The animator: turns "what should this person be doing now" into a living pose.
//
// LAYERS, bottom to top (each frame):
//  1. BASE — `motionAt(keys, u, clock)` evaluates a list of ACTS keyed on scene time u: a mocap
//     clip (looped on the wall clock, or scrubbed by the scroll), or a hand-made pose. Neighbouring
//     acts crossfade. An act may carry an UPPER layer: a second clip/pose over the upper body only
//     (a laugh over a sitting pose, a phone held up while walking).
//  2. LIFE — breathing (chest rise, the neck counter-moving so the head stays level) and a slow,
//     never-repeating idle drift of head and spine, so nobody ever freezes like a mannequin.
//  3. ATTENTION — look-at: the face (and a little of the chest) turns toward a world point, within
//     human limits, easing in and out.
//  4. FOLLOW-THROUGH — every channel chases its target through a critically damped spring. Core
//     bones are stiff, the extremities and the head loose, so arms trail the body, hands trail
//     the arms and the head steadies itself: overlap and follow-through for free. A `kick` adds
//     velocity to a channel (a punch landing) and the spring brings it home.
//
// Springs follow Daniel Holden's exact damper ("Spring-It-On", theorangeduck.com): stable at any
// frame rate, parameterised by half-life (seconds for the gap to halve).

import { Vector3 } from 'three'
import { film } from '../../engine/director'
import { toMPose, type Figure, type FigurePose } from '../parts/figure'
import { CH, CHANNELS, MSIZE, NCH, UPPER, mixM, mpose, type Channel, type MPose } from './channels'
import { clip, sampleClip, sampleLift, sampleRoot } from './clips'

// ── acts and keys ─────────────────────────────────────────────────────────────────────────

/** Play a mocap clip. */
export interface ClipAct {
  clip: string
  /** Clip seconds to start from (offsets people so a crowd is never in sync). */
  t0?: number
  /** Playback rate (1 = as captured). */
  rate?: number
  /** Loop (defaults to true for clips built as loops is NOT known here: say it). */
  loop?: boolean
  /** Swap left and right. */
  mirror?: boolean
  /**
   * What drives clip time: 'real' = the wall clock (idles, dances: alive while the scroll rests);
   * 'u' = scene time (story beats: scrubbing back plays them backwards). Default: loop ? real : u.
   */
  clock?: 'real' | 'u'
  /** For clock 'u': play the whole clip over this many scene units (else `perU`). */
  span?: number
  /** For clock 'u': clip seconds per scene unit (default 2). */
  perU?: number
  /** Drive a walk by distance instead of time: clip time = dist / clip.speed (feet never slide). */
  dist?: number
  /** Upper-body layer over this act, and its weight (default 1). */
  upper?: Act
  upperW?: number
}
/** An act: a clip, or a hand-made pose. */
export type Act = ClipAct | FigurePose
/** [u, act] or [u, act, fade-in length in u]. The act runs from its u until the next key's. */
export type MKey = readonly [number, Act] | readonly [number, Act, number]

const isClip = (a: Act): a is ClipAct => typeof (a as ClipAct).clip === 'string'

// scratch poses (evaluation is synchronous and never re-entered, so sharing is safe)
const _prev = mpose(), _up = mpose(), _up2 = mpose()

/** Evaluate one act at local time `du` (u since its key). Returns the lift (metres). */
export function evalAct(act: Act, du: number, clock: number, out: MPose, depth = 0): number {
  if (!isClip(act)) {
    toMPose(act, out)
    return 0
  }
  const c = clip(act.clip)
  const loop = act.loop ?? false
  const mode = act.clock ?? (loop ? 'real' : 'u')
  const rate = act.rate ?? 1
  let t: number
  if (act.dist !== undefined) t = act.dist / Math.max(0.05, c.speed)
  else if (mode === 'real') t = clock * rate
  else t = du * (act.span ? c.dur / act.span : (act.perU ?? 2)) * rate
  t += act.t0 ?? 0
  sampleClip(c, t, out, loop, act.mirror)
  const lift = sampleLift(c, t, loop)
  if (act.upper && depth === 0) {
    const tmp = depth === 0 ? _up : _up2
    evalAct(act.upper, du, clock, tmp, depth + 1)
    mixM(out, tmp, act.upperW ?? 1, out, UPPER)
  }
  return lift
}

/**
 * Evaluate a list of keyed acts at scene time u (crossfading into each act over its fade).
 * `clock` is wall-clock seconds (film.clock + a per-person offset). Returns the lift.
 */
export function motionAt(keys: readonly MKey[], u: number, clock: number, out: MPose): number {
  let i = 0
  while (i < keys.length - 1 && u >= keys[i + 1][0]) i++
  const [u0, act] = keys[i]
  const fade = keys[i][2] ?? 0.3
  const du = u - u0
  let lift = evalAct(act, Math.max(0, du), clock, out)
  if (i > 0 && du < fade) {
    // still fading in: blend from the previous act (evaluated where it would be now)
    const [up, pact] = keys[i - 1]
    const pl = evalAct(pact, u - up, clock, _prev)
    let k = Math.max(0, du) / fade
    k = k * k * (3 - 2 * k)
    mixM(_prev, out, k, out)
    lift = pl + (lift - pl) * k
  }
  return lift
}

// ── the animator ──────────────────────────────────────────────────────────────────────────

/** Spring half-lives per channel (seconds): stiff core, loose extremities, steady head. */
const HALF: Record<Channel, number> = {
  pelvis: 0.03, spine_01: 0.04, spine_02: 0.05, spine_03: 0.06, neck_01: 0.08,
  upperarm_r: 0.06, lowerarm_r: 0.085, hand_r: 0.11, upperarm_l: 0.06, lowerarm_l: 0.085, hand_l: 0.11,
  thigh_r: 0.025, calf_r: 0.03, foot_r: 0.03, thigh_l: 0.025, calf_l: 0.03, foot_l: 0.03,
  pelvisFwd: 0.04, chestFwd: 0.07, headFwd: 0.12,
}

export interface AnimatorOpts {
  /** Multiplies every half-life (0 = no follow-through; 1.5 = heavier, dreamier). */
  softness?: number
  /** Breathing depth (0 = none, 1 = calm, 2.5 = out of breath). */
  breath?: number
  /** Idle drift amount (0 = none). */
  alive?: number
  /** Seed: offsets the breathing and drift phases so people differ. */
  seed?: number
}

const LN2x4 = 4 * Math.LN2
const _hp = new Vector3(), _dir = new Vector3()

/** Rotate channel c of `m` about the figure's X axis (a nod) by `a` radians, in place. */
function pitchCh(m: MPose, c: number, a: number) {
  const i = c * 3
  if (Number.isNaN(m[i])) return
  const y = m[i + 1], z = m[i + 2], ca = Math.cos(a), sa = Math.sin(a)
  m[i + 1] = y * ca - z * sa
  m[i + 2] = y * sa + z * ca
}
/** Rotate channel c of `m` about the figure's Y axis (a turn) by `a` radians, in place. */
function yawCh(m: MPose, c: number, a: number) {
  const i = c * 3
  if (Number.isNaN(m[i])) return
  const x = m[i], z = m[i + 2], ca = Math.cos(a), sa = Math.sin(a)
  m[i] = x * ca + z * sa
  m[i + 2] = -x * sa + z * ca
}
/** Lean channel c sideways about the figure's Z axis by `a` radians, in place. */
function rollCh(m: MPose, c: number, a: number) {
  const i = c * 3
  if (Number.isNaN(m[i])) return
  const x = m[i], y = m[i + 1], ca = Math.cos(a), sa = Math.sin(a)
  m[i] = x * ca - y * sa
  m[i + 1] = x * sa + y * ca
}

/** Smooth, non-repeating drift in [-1, 1] (three incommensurate sines). */
const drift = (t: number, s: number) => 0.5 * Math.sin(t * 0.37 + s) + 0.3 * Math.sin(t * 0.71 + s * 2.3) + 0.2 * Math.sin(t * 1.31 + s * 3.7)

export class Animator {
  /** What the scene wants this frame (fill it with `motionAt`, `sampleClip` or `setPose`). */
  readonly target = mpose()
  /** Metres to raise the grounded figure (from the clip). */
  lift = 0
  /** Look-at: a world point (null = look where the motion looks) and how much (0..1). */
  lookAt: Vector3 | null = null
  lookWeight = 1
  /** Breathing depth and idle drift (can change per frame: out of breath after the fight). */
  breath: number
  alive: number
  softness: number

  private readonly x = new Float32Array(MSIZE)
  private readonly v = new Float32Array(MSIZE)
  private readonly out = mpose()
  private readonly work = mpose()
  private readonly half = new Float32Array(NCH)
  private readonly seed: number
  private fresh = true
  private lookW = 0
  private t = 0

  constructor(readonly fig: Figure, o: AnimatorOpts = {}) {
    this.softness = o.softness ?? 1
    this.breath = o.breath ?? 1
    this.alive = o.alive ?? 1
    this.seed = o.seed ?? Math.random() * 100
    for (let c = 0; c < NCH; c++) this.half[c] = HALF[CHANNELS[c]]
  }

  /** Set the target from a hand-made pose. */
  setPose(p: FigurePose) {
    toMPose(p, this.target)
  }

  /** Forget the springs (a cut, a scrub, a teleport): the next frame lands exactly on target. */
  snap() {
    this.fresh = true
  }

  /** Add velocity to a channel, in the figure frame (a blow landing: kick('spine_03', 0, 0, -6)). */
  kick(ch: Channel, x: number, y: number, z: number) {
    const i = CH[ch] * 3
    this.v[i] += x
    this.v[i + 1] += y
    this.v[i + 2] += z
  }

  /**
   * Advance the layers by dt and pose the figure at `at`, facing `facing`.
   * Call once per frame after filling `target`.
   */
  update(dt: number, at: Vector3, facing: Vector3, ground = true) {
    // a long frame (tab switch, a scrub across scenes) would fling the springs: start over
    if (dt > 0.25) this.fresh = true
    dt = Math.min(dt, 1 / 20)
    this.t += dt
    const w = this.work
    w.set(this.target)

    // LIFE: breathing (~14 breaths a minute) and idle drift
    const s = this.seed, t = this.t
    if (this.breath > 0) {
      const b = Math.sin(t * 1.5 + s) * this.breath
      pitchCh(w, CH.spine_03, -0.018 * b)
      pitchCh(w, CH.spine_02, -0.008 * b)
      // the neck gives the breath back so the face stays level
      pitchCh(w, CH.neck_01, 0.02 * b)
    }
    if (this.alive > 0) {
      const a = this.alive
      yawCh(w, CH.headFwd, 0.07 * a * drift(t * 0.6, s))
      pitchCh(w, CH.headFwd, 0.035 * a * drift(t * 0.5, s + 11))
      rollCh(w, CH.spine_02, 0.015 * a * drift(t * 0.4, s + 23))
      yawCh(w, CH.chestFwd, 0.03 * a * drift(t * 0.33, s + 31))
    }

    // ATTENTION: turn the face toward a world point within human limits
    const wantLook = this.lookAt && this.lookWeight > 0 ? this.lookWeight : 0
    this.lookW += (wantLook - this.lookW) * (1 - Math.exp(-dt * 4))
    if (this.lookAt && this.lookW > 0.001 && !Number.isNaN(w[CH.headFwd * 3])) {
      this.fig.bonePos('head', _hp)
      _dir.copy(this.lookAt).sub(_hp)
      // world → figure frame (undo the facing yaw)
      const fy = Math.atan2(facing.x, facing.z)
      const cy = Math.cos(-fy), sy = Math.sin(-fy)
      const lx = _dir.x * cy + _dir.z * sy, lz = -_dir.x * sy + _dir.z * cy
      const yawT = Math.max(-1.3, Math.min(1.3, Math.atan2(lx, lz)))
      const pitT = Math.max(-0.6, Math.min(0.7, Math.atan2(_dir.y, Math.hypot(lx, lz))))
      const i = CH.headFwd * 3
      const cyaw = Math.atan2(w[i], w[i + 2]), cpit = Math.asin(Math.max(-1, Math.min(1, w[i + 1])))
      const k = this.lookW
      // the chest takes a third of a big turn
      yawCh(w, CH.chestFwd, (yawT - cyaw) * k * 0.3)
      yawCh(w, CH.headFwd, (yawT - cyaw) * k)
      pitchCh(w, CH.headFwd, -(pitT - cpit) * k)
    }

    // FOLLOW-THROUGH: every channel chases its target through a critically damped spring
    const x = this.x, v = this.v, out = this.out
    for (let c = 0; c < NCH; c++) {
      const i = c * 3
      if (Number.isNaN(w[i])) {
        out[i] = out[i + 1] = out[i + 2] = NaN
        x[i] = x[i + 1] = x[i + 2] = NaN
        continue
      }
      const h = this.half[c] * this.softness
      if (this.fresh || h <= 0.001 || Number.isNaN(x[i])) {
        x[i] = w[i]; x[i + 1] = w[i + 1]; x[i + 2] = w[i + 2]
        v[i] = v[i + 1] = v[i + 2] = 0
      } else {
        const y = LN2x4 / h / 2
        const e = Math.exp(-y * dt)
        for (let a = 0; a < 3; a++) {
          const j0 = x[i + a] - w[i + a]
          const j1 = v[i + a] + j0 * y
          x[i + a] = e * (j0 + j1 * dt) + w[i + a]
          v[i + a] = e * (v[i + a] - j1 * y * dt)
        }
      }
      const l = Math.hypot(x[i], x[i + 1], x[i + 2]) || 1
      out[i] = x[i] / l; out[i + 1] = x[i + 1] / l; out[i + 2] = x[i + 2] / l
    }
    this.fresh = false
    this.fig.poseM(out, at, facing, this.lift, ground)
  }
}

/** A deterministic per-person seed from an index (so reloads look the same). */
export const seedOf = (i: number) => (i * 7.31 + 1.7) % 97

// last wall-clock time each animator was driven: a scene coming back into range after a while
// starts its people exactly on their pose instead of swinging in from a stale one
const lastDriven = new WeakMap<Animator, number>()

/**
 * The one-liner scenes use: evaluate `keys` at scene time u and pose the person.
 * `offset` shifts the wall clock for this person (so a crowd never moves in unison).
 */
export function drive(
  a: Animator,
  keys: readonly MKey[],
  u: number,
  at: Vector3,
  facing: Vector3,
  offset = 0,
  /** Optional last word on the target before the springs (overlays: a hit, a punch, a wave). */
  shape?: (target: MPose) => void,
) {
  const prev = lastDriven.get(a)
  if (prev === undefined || film.clock - prev > 0.5) a.snap()
  lastDriven.set(a, film.clock)
  a.lift = motionAt(keys, u, film.clock + offset, a.target)
  shape?.(a.target)
  a.update(film.dt, at, facing)
}

/** Mix a hand-made pose over the target by weight k (cached conversion per pose object). */
const poseCache = new WeakMap<FigurePose, MPose>()
export function overlay(target: MPose, p: FigurePose, k: number, mask?: Set<number>) {
  if (k <= 0) return
  let m = poseCache.get(p)
  if (!m) poseCache.set(p, (m = toMPose(p)))
  mixM(target, m, Math.min(1, k), target, mask)
}

// one animator per figure for the drop-in path below
const liveMap = new WeakMap<Figure, Animator>()

/**
 * Drop-in for `figure.pose(p, at, facing)` that adds the living layers (breath, drift,
 * follow-through) without changing a scene's timing. The animator is created on first use.
 * Returns it, so a scene can set `lookAt`, `breath` or `kick` on it.
 */
export function livePose(f: Figure, p: FigurePose, at: Vector3, facing: Vector3, opts?: AnimatorOpts): Animator {
  let a = liveMap.get(f)
  if (!a) liveMap.set(f, (a = new Animator(f, opts)))
  const prev = lastDriven.get(a)
  if (prev === undefined || film.clock - prev > 0.5) a.snap()
  lastDriven.set(a, film.clock)
  a.setPose(p)
  a.lift = 0
  a.update(film.dt, at, facing)
  return a
}

// ── performances: dance and fights with their real travel ────────────────────────────────
/** One `full` clip at a moment: where its first frame stands, and how far in we are (seconds). */
export interface Take {
  clip: string
  t: number
  x: number
  z: number
  mirror?: boolean
}
const _r0: [number, number, number] = [0, 0, 0], _r1: [number, number, number] = [0, 0, 0]
const _pos = new Vector3(), _mixT = mpose()

/**
 * Play a `full` clip: spins, travel, floor work and handstands as captured. `into` crossfades to a
 * second take by k. Both takes share one facing (the directions hold all the turning).
 * `scale` shrinks the travel for small bodies.
 */
export function perform(a: Animator, take: Take, facing: Vector3, into?: Take | null, k = 0, scale = 1, y = 0, shape?: (target: MPose) => void) {
  const prev = lastDriven.get(a)
  if (prev === undefined || film.clock - prev > 0.5) a.snap()
  lastDriven.set(a, film.clock)
  a.fig.allFours = true
  const yaw = Math.atan2(facing.x, facing.z), c = Math.cos(yaw), s = Math.sin(yaw)
  const c0 = clip(take.clip)
  sampleClip(c0, take.t, a.target, false, take.mirror)
  a.lift = sampleLift(c0, take.t)
  sampleRoot(c0, take.t, _r0)
  let rx = _r0[0] * (take.mirror ? -1 : 1) * scale, rz = _r0[1] * scale
  let x = take.x + c * rx + s * rz, z = take.z - s * rx + c * rz
  if (into && k > 0) {
    const c1 = clip(into.clip)
    sampleClip(c1, into.t, _mixT, false, into.mirror)
    mixM(a.target, _mixT, k, a.target)
    a.lift += (sampleLift(c1, into.t) - a.lift) * k
    sampleRoot(c1, into.t, _r1)
    rx = _r1[0] * (into.mirror ? -1 : 1) * scale
    rz = _r1[1] * scale
    x += (into.x + c * rx + s * rz - x) * k
    z += (into.z - s * rx + c * rz - z) * k
  }
  a.lift *= scale
  // a hand carrying weight lies flat: the closer the wrist is to the floor, the more it bends back
  for (const side of ['l', 'r'] as const) {
    const h = a.fig.bonePos(`hand_${side}`, _pos).y - y, i = CH[`hand_${side}`] * 3
    const flat = Math.max(0, Math.min(1, (0.26 - h) / 0.12))
    if (flat <= 0) continue
    const t = a.target, l = Math.hypot(t[i], t[i + 2])
    // keep its own heading; a hand pointing straight down turns the way the forearm leans
    const hx = l > 0.2 ? t[i] / l : side === 'l' ? 0.6 : -0.6, hz = l > 0.2 ? t[i + 2] / l : 0.8
    t[i] += (hx - t[i]) * flat; t[i + 1] += (-0.06 - t[i + 1]) * flat; t[i + 2] += (hz - t[i + 2]) * flat
  }
  shape?.(a.target)
  a.update(film.dt, _pos.set(x, y, z), facing)
}

/** A routine: takes back to back, each crossfading into the next over `fade` s; loops for ever. */
export type Routine = readonly { clip: string; x: number; z: number; from?: number; to?: number; mirror?: boolean }[]
const _ta: Take = { clip: '', t: 0, x: 0, z: 0 }, _tb: Take = { clip: '', t: 0, x: 0, z: 0 }
/** Play a routine at `clock` seconds (use `audio.beatClock()` so it sits on the music). */
export function performRoutine(a: Animator, list: Routine, clock: number, facing: Vector3, ox = 0, oz = 0, fade = 0.35, scale = 1, y = 0, shape?: (target: MPose) => void) {
  const len = (i: number) => (list[i].to ?? clip(list[i].clip).dur) - (list[i].from ?? 0)
  let total = 0
  for (let i = 0; i < list.length; i++) total += len(i)
  let t = ((clock % total) + total) % total, i = 0
  while (t >= len(i) && i < list.length - 1) t -= len(i++)
  const set = (o: Take, j: number, tt: number) => {
    const e = list[j]
    o.clip = e.clip; o.t = (e.from ?? 0) + tt; o.x = ox + e.x; o.z = oz + e.z; o.mirror = e.mirror
    return o
  }
  // the fade belongs to the end of each take, so every take's first beat lands in full
  const left = len(i) - t, n = (i + 1) % list.length
  let k = left < fade ? 1 - left / fade : 0
  k = k * k * (3 - 2 * k)
  perform(a, set(_ta, i, t), facing, k > 0 ? set(_tb, n, -left) : null, k, scale, y, shape)
}
