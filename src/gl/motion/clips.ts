// Mocap clips at runtime: load public/motion/library.json (built by tools/mocap/bvh_to_clip.py),
// decode it once, and sample any clip at any time into a flat pose.
//
// HOW SAMPLING WORKS
//  • A clip is N frames at 30 fps; each frame holds 20 unit vectors (int8 ×127 on the wire).
//  • Between frames we use a Catmull-Rom spline through four neighbouring samples, then
//    renormalise: motion stays C1-smooth even when the film plays a clip slowly (scroll-scrubbed
//    or `rate` < 1), which a straight lerp of 30 fps samples would not.
//  • Looping clips wrap their neighbours around (they were made seamless by the converter);
//    one-shots hold their first/last frame outside their duration.

import { use } from 'react'
import type { FigurePose } from '../parts/figure'
import { CHANNELS, MSIZE, NCH, mirrorM, mpose, type MPose } from './channels'

/** A decoded clip. */
export interface Clip {
  name: string
  /** Frames. */
  n: number
  fps: number
  /** Seconds. */
  dur: number
  /** Average root speed over the clip (m/s): move a walker at this speed so its feet don't slide. */
  speed: number
  /** The body's whole turning is in the directions and any limb may carry it (see `perform`). */
  full: boolean
  /** n × NCH × 3 unit vectors. */
  v: Float32Array
  /** Metres above the clip's floor per frame (jumps, steps). */
  lift: Float32Array
  /** Root motion per frame: x, z (metres, in the start-heading frame) and yaw (radians). */
  root: Float32Array
}

export type Library = Record<string, Clip>

const URL_LIB = '/motion/library.json'

/** base64 → typed array view (the converter writes little-endian int8 / int16). */
function b64<T extends Int8Array | Int16Array>(s: string, Kind: new (b: ArrayBuffer) => T): T {
  const bin = atob(s)
  const u8 = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i)
  return new Kind(u8.buffer)
}

/** Fetch and decode the whole library once. */
async function load(): Promise<Library> {
  const res = await fetch(URL_LIB)
  if (!res.ok) throw new Error(`motion library: ${res.status}`)
  const json = (await res.json()) as {
    channels: string[]
    clips: Record<string, { n: number; fps: number; speed: number; v: string; lift: string; root: string; full?: boolean }>
  }
  if (json.channels.length !== NCH) throw new Error('motion library: channel layout differs from channels.ts')
  const lib: Library = {}
  for (const [name, c] of Object.entries(json.clips)) {
    const q = b64(c.v, Int8Array)
    const v = new Float32Array(q.length)
    for (let i = 0; i < q.length; i++) v[i] = q[i] / 127
    const l16 = b64(c.lift, Int16Array)
    const r16 = b64(c.root, Int16Array)
    const lift = new Float32Array(l16.length)
    for (let i = 0; i < l16.length; i++) lift[i] = l16[i] / 100
    const root = new Float32Array(r16.length)
    for (let i = 0; i < r16.length; i++) root[i] = r16[i] / 100
    if (!HANGING.has(name) && !c.full) levelHead(v, c.n)
    lib[name] = { name, n: c.n, fps: c.fps, dur: (c.n - 1) / c.fps, speed: c.speed, full: !!c.full, v, lift, root }
  }
  return lib
}

/** Clips where the bowed head IS the acting: left as captured. */
const HANGING = new Set(['walk_sad', 'sit_hang', 'sit_chin', 'sit_ground', 'cry', 'sad', 'mope', 'push', 'fall_face', 'getup', 'sit_rise_b'])
/**
 * CMU's head markers read 15–40° too low (the capture's head joint is not level when the actor
 * looks straight ahead). On a faceless shadow nobody saw it; on a face everyone stares at the
 * floor. Pitch the whole clip's face up so its average gaze is just below the horizon.
 */
function levelHead(v: Float32Array, n: number) {
  const o = (NCH - 1) * 3 // headFwd is the last channel
  let up = 0
  for (let f = 0; f < n; f++) up += Math.asin(Math.max(-1, Math.min(1, v[f * NCH * 3 + o + 1])))
  const lift = -0.06 - up / n
  if (lift <= 0) return
  for (let f = 0; f < n; f++) {
    const i = f * NCH * 3 + o
    const h = Math.hypot(v[i], v[i + 2])
    const p = Math.atan2(v[i + 1], h) + lift
    const k = Math.cos(p) / Math.max(1e-4, h)
    v[i] *= k; v[i + 2] *= k; v[i + 1] = Math.sin(p)
  }
}

let promise: Promise<Library> | null = null
/** The library, once loaded (null before). Scenes read clips from here every frame. */
export let library: Library | null = null

/** Start loading during the loader (idempotent). */
export function preloadMotion() {
  if (!promise) promise = load().then((l) => (library = l))
  return promise
}

/** Suspend until the library is ready (call inside a scene component). */
export function useMotionLibrary(): Library {
  return use(preloadMotion())
}

/** A clip by name (throws on a typo, so a missing clip shows up at once in QA). */
export function clip(name: string): Clip {
  const c = library?.[name]
  if (!c) throw new Error(`motion clip not found: ${name}`)
  return c
}

// Catmull-Rom weights for the four samples around t ∈ [0,1)
function crWeights(t: number, w: number[]) {
  const t2 = t * t, t3 = t2 * t
  w[0] = -0.5 * t3 + t2 - 0.5 * t
  w[1] = 1.5 * t3 - 2.5 * t2 + 1
  w[2] = -1.5 * t3 + 2 * t2 + 0.5 * t
  w[3] = 0.5 * t3 - 0.5 * t2
}
const _w = [0, 0, 0, 0]
const _i = [0, 0, 0, 0]
const _mir = mpose()

/** Frame index with wrap (loops) or clamp (one-shots). */
const idx = (i: number, n: number, loop: boolean) => (loop ? ((i % n) + n) % n : Math.min(n - 1, Math.max(0, i)))

/** The four sample indices + weights at clip time `t` (seconds). */
function at4(c: Clip, t: number, loop: boolean) {
  let f = t * c.fps
  // loops play the n frames as a closed cycle (frame n wraps to 0)
  if (!loop) f = Math.min(c.n - 1, Math.max(0, f))
  const i = Math.floor(f)
  crWeights(f - i, _w)
  for (let k = 0; k < 4; k++) _i[k] = idx(i - 1 + k, c.n, loop)
}

/**
 * Sample a clip at time `t` seconds into `out`. Loops wrap; one-shots hold their ends.
 * `mirror` swaps left and right (variety for crowds). Returns `out`.
 */
export function sampleClip(c: Clip, t: number, out: MPose, loop = false, mirror = false): MPose {
  at4(c, t, loop)
  const dst = mirror ? _mir : out
  for (let ch = 0; ch < NCH; ch++) {
    let x = 0, y = 0, z = 0
    for (let k = 0; k < 4; k++) {
      const o = (_i[k] * NCH + ch) * 3
      x += c.v[o] * _w[k]
      y += c.v[o + 1] * _w[k]
      z += c.v[o + 2] * _w[k]
    }
    const l = Math.hypot(x, y, z) || 1
    const d = ch * 3
    dst[d] = x / l; dst[d + 1] = y / l; dst[d + 2] = z / l
  }
  if (mirror) mirrorM(_mir, out)
  return out
}

/** Lift (metres above the floor) at time t. */
export function sampleLift(c: Clip, t: number, loop = false): number {
  at4(c, t, loop)
  let s = 0
  for (let k = 0; k < 4; k++) s += c.lift[_i[k]] * _w[k]
  return Math.max(0, s)
}

/**
 * Root motion at time t: [x, z, yaw] since the clip's start, in its start-heading frame.
 * (One-shots only; loops are played in place and moved by the scene at `clip.speed`.)
 */
export function sampleRoot(c: Clip, t: number, out: [number, number, number]) {
  const f = Math.min(c.n - 1, Math.max(0, t * c.fps))
  const i = Math.floor(f), j = Math.min(c.n - 1, i + 1), k = f - i
  for (let a = 0; a < 3; a++) out[a] = c.root[i * 3 + a] * (1 - k) + c.root[j * 3 + a] * k
  return out
}

/** Sanity: pose float count (exported for tests/benches). */
export const POSE_FLOATS = MSIZE

/**
 * One frame of a clip as a hand-made-style pose object (for baking crowds into static meshes:
 * kit.ts `useBaked`). Needs the library loaded (call `useMotionLibrary()` first).
 */
export function clipPose(name: string, t: number, mirror = false): FigurePose {
  const m = sampleClip(clip(name), t, mpose(), true, mirror)
  const out: Record<string, readonly [number, number, number]> = {}
  CHANNELS.forEach((c, i) => {
    if (!Number.isNaN(m[i * 3])) out[c] = [m[i * 3], m[i * 3 + 1], m[i * 3 + 2]]
  })
  return out as FigurePose
}
