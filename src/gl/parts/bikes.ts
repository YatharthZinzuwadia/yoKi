// Two-wheelers, built properly: the Hunter 350 (his bike), the street commuter (a 100–125 cc
// Splendor-type), and the scooter (the Activa). Each is written in real proportions (metres,
// wheelbase, rake, wheel sizes from the spec sheets) out of setkit parts, so a whole street of
// them still merges into a handful of draws.
//
// Conventions (same as street.ts): the bike stands on y = 0, its front toward +z, its centre
// between the axles at x = 0; the rider's RIGHT is −x (the exhaust and chain side), the side
// stand is on the left (+x). Call inside `set.at(position, turn, () => buildHunter(set, …))`.
//
// How the parts are placed:
//  • The front end (fork, wheel, fender, headlamp, bars, mirrors, speedo) is written in the
//    STEERING frame: origin at the top of the head tube, local −y running down the fork. `front()`
//    tilts that frame by the rake and turns it by the steer angle, so a parked bike can have its
//    bars turned and the wheel follows, as a real one does.
//  • `lean` rolls the whole bike onto its side stand (wheels stay on the ground: the roll is about
//    the line where the tyres touch).
//  • Bodywork (tanks, seats, panels, the scooter's shell) is lathed or extruded from side profiles
//    in [z, y], never boxes; tubes (frame, exhaust, bars, rails) follow curves.
//
// Budget (measured in /?lab=bike): Hunter ~20k triangles, commuter ~20k, scooter ~15k. Spokes and
// fins are plain 3-sided bars and boxes; rounded boxes only where a corner catches light. Every
// bike merges into its set's per-material meshes, so eight parked bikes add no draw calls beyond
// the ~8 bike materials. Geometry for each profile is built once and cached.

import { CatmullRomCurve3, ExtrudeGeometry, LatheGeometry, Shape, TubeGeometry, Vector2, Vector3, type BufferGeometry, type Material } from 'three'
import { glow } from '../../scenes/kit'
import { painted } from '../materials/painted'
import { bx, cy, rb, to, type SetKit } from './setkit'
import { street } from './street'

type N3 = readonly [number, number, number]
const T = Math.PI / 2

// ── materials (shared, made once: every bike in every scene merges into the same few draws) ──
let bm: ReturnType<typeof makeMats> | null = null
function makeMats() {
  return {
    // polished steel: bars, exhaust, fork stanchions, rims, mirrors' backs
    chrome: painted({ color: '#c9ccd0', roughness: 0.14, spec: 2.8, rim: [1, 0.95, 0.9, 0.35] }),
    // powder-coated black: frame, swingarm, stands, brackets
    frame: painted({ color: '#151517', roughness: 0.38, spec: 1.3 }),
    // cast aluminium: crankcases, fork legs, hubs (a little lighter than the frame)
    alloy: painted({ color: '#56585c', roughness: 0.42, spec: 1.6 }),
    // machined, polished engine covers that catch the street lights
    polish: painted({ color: '#9a9ca0', roughness: 0.22, spec: 2.2 }),
    // black cast wheels (Hunter, scooter)
    wheel: painted({ color: '#222326', roughness: 0.32, spec: 1.6 }),
    // matt plastic: scooter floor mat, switch housings, mudflaps
    plastic: painted({ color: '#1e1e21', roughness: 0.7, spec: 0.5 }),
    amber: glow('#ff9a2a'),
    // a lit headlamp (the Activa crossing at dawn) — the parked bikes use street().head (off)
    lamp: glow('#fff6d8'),
    dial: glow('#f4f0e0'),
    needle: glow('#d01010'),
    // his Hunter: the deep green with a gloss that holds the rim light
    hunter: painted({ color: '#3f5236', roughness: 0.18, spec: 2.2, rim: [1, 0.9, 0.7, 0.45] }),
    // the Activa's pearl off-white
    pearl: painted({ color: '#cfc9bc', roughness: 0.28, spec: 1.8 }),
  }
}
export const bikeMats = () => (bm ??= makeMats())

// ── geometry helpers (each result cached by its arguments) ──────────────────────────────────
const cache = new Map<string, BufferGeometry>()
const once = (k: string, f: () => BufferGeometry) => {
  let g = cache.get(k)
  if (!g) cache.set(k, (g = f()))
  return g
}

/**
 * Extrude a side profile [z, y] to width w (centred on x = 0) with soft, bevelled edges. With
 * `soft` the profile's corners are rounded by a closed spline through the points, so panels and
 * shells read as moulded bodywork, not cut card.
 */
function slab(pts: [number, number][], w: number, bevel = 0.03, soft = true) {
  return once(`slab${JSON.stringify(pts)}${w},${bevel},${soft}`, () => {
    const outline = soft
      ? new CatmullRomCurve3(pts.map(([z, y]) => new Vector3(z, y, 0)), true, 'centripetal').getPoints(pts.length * 4).map((p) => new Vector2(p.x, p.y))
      : pts.map(([z, y]) => new Vector2(z, y))
    const d = Math.max(0.002, w - bevel * 2)
    const g = new ExtrudeGeometry(new Shape(outline), { depth: d, bevelEnabled: true, bevelSize: bevel * 0.8, bevelThickness: bevel, bevelSegments: 2, steps: 1, curveSegments: 4 })
    // extrusion runs along +z; centre it, then turn it so the profile's x becomes the bike's z
    return g.translate(0, 0, -d / 2).rotateY(-T)
  })
}

/** A body of revolution along z: profile [radius, z] from back to front (tanks, lamps, mufflers). */
function lathe(profile: [number, number][], n = 20) {
  return once(`lathe${JSON.stringify(profile)}${n}`, () => new LatheGeometry(profile.map(([r, z]) => new Vector2(r, z)), n).rotateX(T))
}

/** A round tube through points (frame rails, exhaust headers, grab rails, handlebars). */
function tube(pts: N3[], r: number, segs = 16, sides = 6) {
  return once(`tube${JSON.stringify(pts)}${r},${segs},${sides}`, () => new TubeGeometry(new CatmullRomCurve3(pts.map((p) => new Vector3(...p))), segs, r, sides, false))
}

/**
 * A curved sheet around a wheel (mudguards): an annulus sector in the bike's side plane, from
 * angle a0 to a1 (radians, measured from +z toward +y, i.e. 0 = straight ahead, π/2 = on top).
 */
function sector(r: number, t: number, a0: number, a1: number, w: number) {
  const pts: [number, number][] = []
  const n = 14
  for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; pts.push([Math.cos(a) * (r + t), Math.sin(a) * (r + t)]) }
  for (let i = n; i >= 0; i--) { const a = a0 + ((a1 - a0) * i) / n; pts.push([Math.cos(a) * r, Math.sin(a) * r]) }
  return slab(pts, w, Math.min(0.012, w * 0.2), false)
}

/** A coil spring along +y, length l, coil radius r, wire radius w (rear shocks). */
function coil(l: number, r: number, w: number, turns = 7) {
  return once(`coil${l},${r},${w},${turns}`, () => {
    const pts: Vector3[] = []
    for (let i = 0; i <= turns * 10; i++) { const a = (i / 10) * Math.PI * 2; pts.push(new Vector3(Math.cos(a) * r, (i / (turns * 10)) * l - l / 2, Math.sin(a) * r)) }
    return new TubeGeometry(new CatmullRomCurve3(pts), turns * 10, w, 4, false)
  })
}

/** Euler [rx, 0, 0] that turns a part's +y axis to point along the side-plane direction (dy, dz). */
const tiltTo = (dy: number, dz: number): N3 => [Math.atan2(dz, dy), 0, 0]

// ── wheels ────────────────────────────────────────────────────────────────────────────────
// Every wheel is drawn around its axle at `c`, in the bike's side plane. A wheel only ever spins
// about x, so a wheel placed inside the raked steering frame is still upright.

interface WheelSpec {
  /** Outer radius of the tyre (m). */
  R: number
  /** Tyre section width (m). */
  tw: number
  /** Rim radius (m): 17" ≈ 0.216, 18" ≈ 0.229, 10" ≈ 0.127. */
  rim: number
  /** 'spoke' = 36 laced steel spokes, a number = that many cast-alloy spokes. */
  kind: 'spoke' | number
  /** Brake: 'disc' on the given side (+1 left, −1 right), or a 'drum' hub. */
  brake: 'drum' | 1 | -1
}

/** Tyre, rim, hub, spokes (laced or cast) and the brake, around axle `c`. */
function wheel(s: SetKit, c: N3, w: WheelSpec) {
  const m = street(), b = bikeMats()
  const [x, y, z] = c
  const side = (w.R - w.rim) / 2
  // the tyre: a torus whose tube is the sidewall, squashed to the section width
  s.put(to(w.rim + side, side, 36), m.rubber, c, [0, T, 0], [1, 1, (w.tw / 2) / side])
  // tread: one shallow rib on the crown so the tyre doesn't read as a smooth ring
  s.put(to(w.R - 0.005, 0.007, 32), m.black, c, [0, T, 0], [1, 1, (w.tw * 0.35) / 0.007])
  if (w.kind === 'spoke') {
    // steel rim: a flat channel with rolled lips
    s.put(to(w.rim, 0.01, 36), b.chrome, c, [0, T, 0], [1, 1, 2.4])
    for (const k of [-1, 1]) s.put(to(w.rim + 0.006, 0.005, 36), b.chrome, [x + k * 0.022, y, z], [0, T, 0])
    // hub with its two spoke flanges
    s.put(cy(0.05, 0.05, 0.12, 16), b.alloy, c, [0, 0, T])
    for (const k of [-1, 1]) s.put(cy(0.058, 0.058, 0.008, 16), b.alloy, [x + k * 0.045, y, z], [0, 0, T])
    // 36 spokes, tangentially laced (each crosses its neighbours) — what makes a wire wheel read
    for (let i = 0; i < 36; i++) {
      const k = i % 2 ? 1 : -1, ah = (i / 36) * Math.PI * 2, ar = ah + ((i >> 1) % 2 ? 0.55 : -0.55)
      s.bar([x + k * 0.045, y + Math.sin(ah) * 0.052, z + Math.cos(ah) * 0.052], [x + k * 0.01, y + Math.sin(ar) * (w.rim - 0.006), z + Math.cos(ar) * (w.rim - 0.006)], 0.0021, b.chrome, 3)
    }
  } else {
    // cast wheel: rim barrel, lips, hub and the given number of flat, tapered spokes
    s.put(cy(w.rim - 0.004, w.rim - 0.004, w.tw * 0.8, 32, true), b.wheel, c, [0, 0, T])
    for (const k of [-1, 1]) s.put(to(w.rim, 0.009, 36), b.wheel, [x + k * w.tw * 0.38, y, z], [0, T, 0])
    s.put(cy(0.045, 0.045, w.tw * 0.85, 16), b.wheel, c, [0, 0, T])
    s.put(cy(0.02, 0.02, w.tw * 0.95, 10), b.chrome, c, [0, 0, T])
    const n = w.kind, len = w.rim - 0.045
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.2, mid = 0.045 + len / 2
      s.put(bx(0.016, len, 0.026), b.wheel, [x, y + Math.cos(a) * mid, z + Math.sin(a) * mid], [a, 0, 0])
    }
  }
  if (w.brake === 'drum') {
    // drum brake plate on the left, with its arm
    s.put(cy(w.kind === 'spoke' ? 0.075 : 0.06, w.kind === 'spoke' ? 0.075 : 0.06, 0.03, 18), b.alloy, [x + 0.06, y, z], [0, 0, T])
    s.bar([x + 0.075, y + 0.03, z - 0.04], [x + 0.08, y + 0.1, z - 0.07], 0.007, b.frame, 4)
  } else {
    // a drilled-look disc (a ring and a carrier) with its caliper behind the axle
    const k = w.brake, dr = Math.min(0.15, w.rim - 0.02)
    s.put(to(dr - 0.02, 0.02, 28), b.polish, [x + k * 0.065, y, z], [0, T, 0], [1, 1, 0.15])
    s.put(cy(0.06, 0.06, 0.008, 14), b.alloy, [x + k * 0.065, y, z], [0, 0, T])
    s.put(rb(0.05, 0.09, 0.06, 0.015), b.alloy, [x + k * 0.075, y + 0.06, z - dr + 0.03], [-0.5, 0, 0])
  }
}

// ── shared fittings ───────────────────────────────────────────────────────────────────────

/** Rake the steering frame at the head `head` by `rake`, turn it by `steer`, draw `fn` inside. */
function front(s: SetKit, head: N3, rake: number, steer: number, fn: () => void) {
  s.atR(head, [-rake, 0, 0], () => s.atR([0, 0, 0], [0, steer, 0], fn))
}

/** A rear shock: chrome damper rod with a coil spring, between two points. */
function shock(s: SetKit, a: N3, b: N3, spring: Material) {
  const bm_ = bikeMats(), dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dy, dz)
  s.bar(a, b, 0.012, bm_.chrome, 8)
  s.put(coil(l * 0.62, 0.026, 0.0045), spring, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + dy * 0.06, (a[2] + b[2]) / 2 + dz * 0.06], tiltTo(dy, dz))
  // eyes at both ends
  for (const p of [a, b]) s.put(cy(0.018, 0.018, 0.03, 10), bm_.frame, p, [0, 0, T])
}

/** A round mirror on a stalk from `base` (in the steering frame), facing the rider. */
function mirror(s: SetKit, base: N3, top: N3, rake: number, round: boolean) {
  const b = bikeMats()
  s.bar(base, top, 0.0055, b.chrome, 5)
  if (round) {
    s.put(cy(0.058, 0.058, 0.024, 18), b.frame, top, [T + rake, 0, 0])
    s.put(cy(0.05, 0.05, 0.004, 18), street().glass, [top[0], top[1] - 0.005, top[2] - 0.013], [T + rake, 0, 0])
  } else {
    s.put(rb(0.12, 0.075, 0.025, 0.02), b.frame, top, [rake, 0, 0])
    s.put(rb(0.105, 0.062, 0.004, 0.015), street().glass, [top[0], top[1] - 0.004, top[2] - 0.014], [rake, 0, 0])
  }
}

/** Handlebar through the given points, with grips, levers and switch cubes (steering frame). */
function bars(s: SetKit, pts: N3[], gripY: number) {
  const b = bikeMats(), m = street()
  s.put(tube(pts, 0.011, 20, 6), b.chrome, [0, 0, 0])
  const L = pts[0], Rt = pts[pts.length - 1]
  for (const e of [L, Rt]) {
    const k = Math.sign(e[0])
    // rubber grip on the last 12 cm, with a bar-end weight
    s.bar([e[0] - k * 0.12, e[1], e[2]], [e[0] + k * 0.005, e[1], e[2]], 0.017, m.rubber, 10)
    s.put(cy(0.016, 0.016, 0.02, 10), b.chrome, [e[0] + k * 0.012, e[1], e[2]], [0, 0, T])
    // switch housing just inboard of the grip, and the lever reaching out in front of it
    s.put(rb(0.045, 0.04, 0.05, 0.012), b.plastic, [e[0] - k * 0.15, e[1] + 0.005, e[2] - 0.005])
    s.bar([e[0] - k * 0.15, e[1] + gripY, e[2] + 0.03], [e[0] - k * 0.01, e[1] + gripY - 0.01, e[2] + 0.075], 0.006, b.alloy, 5)
  }
  // brake master cylinder on the right (−x) side
  s.put(rb(0.05, 0.03, 0.03, 0.008), b.frame, [Rt[0] * 0.55, Rt[1] + 0.03, Rt[2] - 0.01])
}

// ── the Hunter 350 (Royal Enfield roadster: 17" cast wheels, round lamp, teardrop tank) ─────
export interface BikeOpts {
  /** Bodywork paint. */
  paint?: Material
  /** Roll onto the side stand (radians, ~0.14 parked); 0 = upright (ridden or on a centre stand). */
  lean?: number
  /** Bars turned (radians, + = to the left). Parked bikes rest with the bars to the left. */
  steer?: number
  /** Headlamp lit. */
  lit?: boolean
  /** Leave the headlamp glass out (smashed) and bend the bars — the wreck on the mountain. */
  wreck?: boolean
  /** Fit the mirrors (default true). The POV leaves them off: at eye distance they fill the frame. */
  mirrors?: boolean
}

/** Where the Hunter's handlebar centre sits (bike space, upright, steer 0) — for the POV mount. */
export const HUNTER_BAR = new Vector3()
const H_RAKE = 0.436 // 25°
const H_HEAD: N3 = [0, 1.0, 0.4]
const H_R = 0.31
const H_FORK = (H_HEAD[1] - H_R) / Math.cos(H_RAKE)
const H_BAR_LOCAL = new Vector3(0, 0.11, -0.03)
// the bar centre in bike space: rotate the local point by the rake and add the head
HUNTER_BAR.copy(H_BAR_LOCAL).applyAxisAngle(new Vector3(1, 0, 0), -H_RAKE).add(new Vector3(...H_HEAD))
/** The left grip's centre (bike space, upright, steer 0); the right one is its mirror in x. */
export const HUNTER_GRIP = new Vector3(0.31, 0.126, -0.09).applyAxisAngle(new Vector3(1, 0, 0), -H_RAKE).add(new Vector3(...H_HEAD))

export function buildHunter(s: SetKit, o: BikeOpts = {}) {
  const m = street(), b = bikeMats(), paint = o.paint ?? b.hunter, lean = o.lean ?? 0
  const zr = H_HEAD[2] + H_FORK * Math.sin(H_RAKE) - 1.37 // wheelbase 1.37 m
  s.atR([0, 0, 0], [0, 0, -lean], () => {
    // ── front end, in the steering frame ──
    front(s, H_HEAD, H_RAKE, o.steer ?? 0, () => {
      const F = -H_FORK
      wheel(s, [0, F, 0], { R: H_R, tw: 0.11, rim: 0.216, kind: 10, brake: 1 })
      // telescopic fork: chrome stanchions into alloy sliders, two yokes
      for (const x of [-0.085, 0.085]) {
        s.bar([x, 0.04, 0], [x, -0.36, 0], 0.019, b.chrome, 10)
        s.bar([x, -0.34, 0], [x, F + 0.03, 0], 0.026, b.alloy, 10)
        s.put(cy(0.022, 0.022, 0.03, 10), b.alloy, [x, F, 0], [0, 0, T])
      }
      s.put(rb(0.25, 0.035, 0.085, 0.015), b.alloy, [0, 0.03, -0.005])
      s.put(rb(0.25, 0.04, 0.085, 0.015), b.frame, [0, -0.16, -0.005])
      // short front fender (world 20°..140° above the axle; the frame is raked by 25°)
      s.put(sector(H_R + 0.025, 0.006, 0.6 - H_RAKE, 2.3 - H_RAKE, 0.13), paint, [0, F, 0])
      for (const x of [-0.07, 0.07]) s.bar([x, F + 0.06, 0.02], [x, F + 0.2, 0.2], 0.005, b.chrome, 4)
      // round headlamp in a chrome ring on two ears, facing straight ahead
      const lamp: N3 = [0, -0.1, 0.17]
      for (const x of [-0.085, 0.085]) s.bar([x, -0.06, 0.0], [x * 0.9, lamp[1], lamp[2] - 0.04], 0.009, b.frame, 5)
      s.put(lathe([[0.02, -0.06], [0.07, -0.05], [0.092, -0.01], [0.095, 0.03], [0, 0.03]], 22), b.frame, lamp, [H_RAKE, 0, 0])
      s.put(to(0.09, 0.009, 26), b.chrome, [0, lamp[1] - 0.031 * Math.sin(H_RAKE), lamp[2] + 0.031 * Math.cos(H_RAKE)], [H_RAKE, 0, 0])
      if (!o.wreck) s.put(cy(0.084, 0.084, 0.008, 24), o.lit ? b.lamp : m.head, [0, lamp[1] - 0.034 * Math.sin(H_RAKE), lamp[2] + 0.034 * Math.cos(H_RAKE)], [T + H_RAKE, 0, 0])
      // indicators on short stalks below the lamp
      for (const x of [-1, 1]) { s.bar([x * 0.09, -0.16, 0.08], [x * 0.16, -0.16, 0.09], 0.006, b.frame, 4); s.put(cy(0.02, 0.026, 0.05, 10), b.amber, [x * 0.17, -0.16, 0.09], [T + H_RAKE, 0, 0]) }
      // the single round speedo pod on the top yoke, tilted up toward the rider
      const sc: N3 = [0.06, 0.09, -0.02], ax = new Vector3(0, 0.882, -0.471)
      s.put(cy(0.056, 0.062, 0.045, 22), b.frame, sc, [-0.49, 0, 0])
      s.put(to(0.054, 0.005, 22), b.chrome, [sc[0], sc[1] + ax.y * 0.023, sc[2] + ax.z * 0.023], [-0.49 - T, 0, 0])
      s.put(cy(0.049, 0.049, 0.003, 22), b.dial, [sc[0], sc[1] + ax.y * 0.024, sc[2] + ax.z * 0.024], [-0.49, 0, 0])
      // the needle at a lawful speed (lying on the dial face)
      const c0 = new Vector3(sc[0], sc[1], sc[2]).addScaledVector(ax, 0.027), v = new Vector3(0, -0.471, -0.882)
      const tip = c0.clone().addScaledVector(new Vector3(1, 0, 0), -0.03).addScaledVector(v, -0.022)
      s.bar([c0.x, c0.y, c0.z], [tip.x, tip.y, tip.z], 0.0018, b.needle, 4)
      // handlebar on two risers: a flat roadster bar with a little sweep back to the grips
      for (const x of [-0.05, 0.05]) s.bar([x, 0.04, -0.01], [x, H_BAR_LOCAL.y - 0.01, H_BAR_LOCAL.z], 0.014, b.frame, 8)
      const bend = o.wreck ? 0.12 : 0
      bars(s, [[-0.37, 0.13 - bend, -0.1 - bend], [-0.2, 0.115, -0.05], [0, H_BAR_LOCAL.y, H_BAR_LOCAL.z], [0.2, 0.115, -0.05], [0.37, 0.13, -0.1]], 0.0)
      // round mirrors
      if (o.mirrors !== false) for (const x of [-1, 1]) mirror(s, [x * 0.2, 0.12, -0.06], [x * 0.26, 0.33, -0.08], H_RAKE, true)
    })
    // head tube along the steering axis
    s.put(cy(0.034, 0.034, 0.2, 12), b.frame, [0, H_HEAD[1] - 0.1 * Math.cos(H_RAKE), H_HEAD[2] + 0.1 * Math.sin(H_RAKE)], [-H_RAKE, 0, 0])

    // ── frame: backbone under the tank, a twin-downtube cradle, seat rails and stays ──
    s.put(tube([[0, 0.97, 0.38], [0, 0.88, 0.1], [0, 0.8, -0.15], [0, 0.7, -0.24], [0, 0.44, -0.23]], 0.028, 14, 8), b.frame, [0, 0, 0])
    for (const x of [-0.07, 0.07]) {
      s.put(tube([[0, 0.9, 0.43], [x, 0.62, 0.37], [x, 0.28, 0.27], [x, 0.19, 0.05], [x, 0.21, -0.19], [x, 0.44, -0.24], [x * 1.3, 0.74, -0.23]], 0.019, 26, 6), b.frame, [0, 0, 0])
      s.put(tube([[x * 1.3, 0.74, -0.23], [x * 1.4, 0.77, -0.55], [x * 1.3, 0.75, -0.84]], 0.015, 10, 6), b.frame, [0, 0, 0])
      s.bar([x * 1.4, 0.44, -0.24], [x * 1.4, 0.76, -0.6], 0.013, b.frame, 6)
    }
    // swingarm (box-section arms to the rear axle) and the twin shocks, springs in black
    for (const x of [-0.105, 0.105]) {
      s.put(rb(0.03, 0.05, 0.46, 0.012), b.frame, [x, (0.42 + H_R) / 2, (-0.22 + zr) / 2], [Math.atan2(0.42 - H_R, -0.22 - zr), 0, 0])
      shock(s, [x * 1.1, H_R + 0.06, zr + 0.08], [x * 1.1, 0.77, zr + 0.15], b.frame)
    }
    s.put(cy(0.02, 0.02, 0.24, 10), b.alloy, [0, 0.42, -0.22], [0, 0, T])

    // ── rear wheel, chain (right side) ──
    wheel(s, [0, H_R, zr], { R: H_R, tw: 0.14, rim: 0.216, kind: 10, brake: -1 })
    s.put(cy(0.1, 0.1, 0.008, 24), b.alloy, [-0.075, H_R, zr], [0, 0, T])
    s.put(cy(0.035, 0.035, 0.012, 12), b.alloy, [-0.11, 0.32, -0.16], [0, 0, T])
    for (const [y0, y1] of [[0.355, H_R + 0.1], [0.285, H_R - 0.1]]) s.bar([-0.11, y0, -0.16], [-0.08, y1, zr], 0.008, m.black, 4)

    // ── engine: the 350 single — crankcase, finned barrel and head, polished covers ──
    s.put(slab([[-0.21, 0.22], [0.15, 0.2], [0.24, 0.28], [0.23, 0.42], [0.08, 0.49], [-0.12, 0.5], [-0.22, 0.42]], 0.22, 0.04), b.alloy, [0, 0, 0])
    s.put(cy(0.1, 0.1, 0.035, 26), b.polish, [-0.12, 0.34, 0.07], [0, 0, T])   // right: clutch cover
    s.put(cy(0.06, 0.06, 0.012, 20), b.alloy, [-0.14, 0.34, 0.07], [0, 0, T])
    s.put(cy(0.095, 0.095, 0.035, 26), b.polish, [0.12, 0.33, -0.07], [0, 0, T])  // left: alternator
    s.put(cy(0.055, 0.055, 0.06, 14), b.alloy, [0, 0.21, 0.02])                       // sump
    const bar0 = new Vector3(0, 0.48, 0.1), bar1 = new Vector3(0, 0.72, 0.165), axE = bar1.clone().sub(bar0).normalize(), tE = tiltTo(axE.y, axE.z)
    s.put(cy(0.062, 0.062, 0.26, 16), b.alloy, [0, 0.6, 0.132], tE)
    for (let i = 0; i < 9; i++) { const p = bar0.clone().addScaledVector(axE, 0.02 + i * 0.022); s.put(bx(0.2 - i * 0.004, 0.009, 0.17 - i * 0.003), b.frame, [p.x, p.y, p.z], tE) }
    s.put(rb(0.2, 0.075, 0.18, 0.025), b.alloy, [0, 0.76, 0.175], tE)
    for (let i = 0; i < 3; i++) s.put(bx(0.22, 0.008, 0.2), b.frame, [0, 0.735 + i * 0.022, 0.172 + i * 0.006], tE)
    s.put(rb(0.12, 0.03, 0.1, 0.012), b.polish, [0, 0.81, 0.18], tE)
    s.bar([0.03, 0.74, 0.23], [0.06, 0.76, 0.3], 0.008, m.black, 6) // spark plug lead
    // throttle body and air box behind the barrel
    s.bar([0, 0.66, 0.02], [0, 0.62, -0.12], 0.03, b.alloy, 10)
    s.put(slab([[-0.12, 0.5], [-0.2, 0.72], [-0.48, 0.74], [-0.42, 0.5]], 0.24, 0.03), b.frame, [0, 0, 0])
    // side panels over the air box, in the paint, with a polished badge
    for (const x of [-1, 1]) { s.put(slab([[-0.2, 0.55], [-0.22, 0.72], [-0.45, 0.73], [-0.4, 0.56]], 0.02, 0.008), paint, [x * 0.13, 0, 0]); s.put(bx(0.004, 0.03, 0.08), b.polish, [x * 0.142, 0.64, -0.31]) }

    // ── exhaust (right): header curling down from the head, a short upswept muffler ──
    s.put(tube([[-0.03, 0.7, 0.24], [-0.06, 0.6, 0.35], [-0.1, 0.4, 0.36], [-0.13, 0.24, 0.24], [-0.15, 0.2, 0.0], [-0.16, 0.24, -0.2]], 0.021, 26, 8), b.chrome, [0, 0, 0])
    const mz = new Vector3(0, 0.12, -0.46).normalize()
    s.put(lathe([[0.022, -0.04], [0.05, 0.0], [0.055, 0.36], [0.05, 0.44], [0.032, 0.45]], 18), b.chrome, [-0.17, 0.235, -0.18], tiltZ(mz))
    s.put(cy(0.034, 0.034, 0.03, 14), m.black, [-0.17, 0.235 + mz.y * 0.455, -0.18 + mz.z * 0.455], tiltTo(mz.y, mz.z))

    // ── tank: a lathed teardrop, filler cap, badges ──
    s.put(lathe([[0, -0.27], [0.08, -0.26], [0.135, -0.21], [0.162, -0.1], [0.168, 0.0], [0.158, 0.1], [0.125, 0.19], [0.065, 0.235], [0, 0.245]], 22), paint, [0, 0.86, 0.12], [-0.12, 0, 0], [0.82, 0.74, 1])
    s.put(cy(0.038, 0.04, 0.02, 16), b.chrome, [0, 0.98, 0.17])
    for (const x of [-1, 1]) s.put(bx(0.006, 0.035, 0.1), b.polish, [x * 0.136, 0.86, 0.15], [0, x * 0.18, 0])
    // knee pads
    for (const x of [-1, 1]) s.put(rb(0.012, 0.07, 0.1, 0.01), m.rubber, [x * 0.128, 0.8, -0.02])

    // ── seat (single piece, stepped), tail, lamp and plate ──
    s.put(slab([[-0.86, 0.79], [-0.84, 0.84], [-0.6, 0.86], [-0.3, 0.855], [-0.17, 0.895], [-0.08, 0.87], [-0.12, 0.79], [-0.6, 0.77]], 0.27, 0.045), m.seat, [0, 0, 0])
    s.put(slab([[-0.8, 0.74], [-0.96, 0.77], [-1.0, 0.73], [-0.84, 0.7]], 0.16, 0.03), paint, [0, 0, 0])
    s.put(sector(H_R + 0.03, 0.006, 1.0, 2.6, 0.15), b.frame, [0, H_R, zr])
    s.put(cy(0.05, 0.052, 0.04, 18), b.frame, [0, 0.72, -0.995], [T, 0, 0])
    s.put(cy(0.045, 0.045, 0.006, 18), m.tail, [0, 0.72, -1.016], [T, 0, 0])
    s.put(bx(0.2, 0.11, 0.006), m.white, [0, 0.58, -1.0], [-0.15, 0, 0])
    s.bar([0, 0.7, -0.96], [0, 0.6, -0.99], 0.01, b.frame, 5)
    for (const x of [-1, 1]) { s.bar([x * 0.08, 0.73, -0.93], [x * 0.15, 0.73, -0.94], 0.006, b.frame, 4); s.put(cy(0.018, 0.024, 0.045, 10), b.amber, [x * 0.16, 0.73, -0.95], [T, 0, 0]) }

    // ── pegs, levers, stands ──
    for (const x of [-1, 1]) {
      s.bar([x * 0.08, 0.29, -0.06], [x * 0.22, 0.29, -0.07], 0.016, m.rubber, 8)      // rider pegs
      s.bar([x * 0.12, 0.39, -0.42], [x * 0.2, 0.38, -0.43], 0.012, m.rubber, 6)        // pillion pegs
    }
    s.bar([-0.16, 0.3, -0.03], [-0.17, 0.27, 0.18], 0.008, b.frame, 4)                // brake pedal
    s.bar([0.16, 0.32, -0.04], [0.17, 0.33, 0.17], 0.008, b.frame, 4)                 // gear lever
    sideStand(s, lean)
  })
}

/** The Hunter's front wheel alone, axle along x through the origin (the wheel still turning after the crash). */
export function buildHunterWheel(s: SetKit) {
  wheel(s, [0, 0, 0], { R: H_R, tw: 0.11, rim: 0.216, kind: 10, brake: 1 })
}

/** Euler that turns a lathe's +z axis (its length) along the side-plane direction d. */
function tiltZ(d: Vector3): N3 { return [-Math.atan2(d.y, d.z), 0, 0] }

/** The side stand: down to the ground on the left when leaning, tucked up along the frame otherwise. */
function sideStand(s: SetKit, lean: number) {
  const b = bikeMats()
  if (lean > 0.02) {
    // the foot sits where the leaning bike's left side meets the ground
    const fx = 0.3, fy = fx * Math.tan(lean)
    s.bar([0.1, 0.26, -0.06], [fx, fy + 0.01, 0.0], 0.011, b.frame, 6)
    s.put(bx(0.06, 0.01, 0.04), b.frame, [fx, fy + 0.005, 0.0], [0, 0, lean])
  } else s.bar([0.1, 0.26, -0.06], [0.13, 0.31, -0.38], 0.011, b.frame, 6)
}

// ── the commuter (100–125 cc, Splendor-type): 18" wire wheels, long flat seat, side panels ──
const C_RAKE = 0.454 // 26°
const C_HEAD: N3 = [0, 0.94, 0.3]
const C_R = 0.3
const C_FORK = (C_HEAD[1] - C_R) / Math.cos(C_RAKE)

export function buildCommuter(s: SetKit, o: BikeOpts = {}) {
  const m = street(), b = bikeMats(), paint = o.paint ?? m.paint[0], lean = o.lean ?? 0
  const zf = C_HEAD[2] + C_FORK * Math.sin(C_RAKE), zr = zf - 1.24 // wheelbase 1.24 m
  s.atR([0, 0, 0], [0, 0, -lean], () => {
    front(s, C_HEAD, C_RAKE, o.steer ?? 0, () => {
      const F = -C_FORK
      wheel(s, [0, F, 0], { R: C_R, tw: 0.08, rim: 0.229, kind: 'spoke', brake: 'drum' })
      // fork with rubber gaiters over the stanchions, a black shroud at the top
      for (const x of [-0.075, 0.075]) {
        s.bar([x, 0.02, 0], [x, -0.24, 0], 0.024, paint, 10)
        s.bar([x, -0.24, 0], [x, -0.4, 0], 0.017, b.chrome, 8)
        s.bar([x, -0.4, 0], [x, F + 0.03, 0], 0.022, b.alloy, 8)
      }
      s.put(sector(C_R + 0.028, 0.005, 0.25 - C_RAKE, 2.3 - C_RAKE, 0.12), paint, [0, F, 0])
      for (const x of [-0.065, 0.065]) s.bar([x, F + 0.05, 0.02], [x, F + 0.2, 0.17], 0.005, b.chrome, 4)
      // headlamp cowl (painted, a short visor) with the lens and two indicators on its flanks
      s.put(slab([[0.0, -0.05], [0.1, -0.06], [0.15, -0.12], [0.13, -0.22], [0.02, -0.21]], 0.17, 0.035), paint, [0, 0, 0])
      s.put(rb(0.13, 0.09, 0.012, 0.03), o.lit ? b.lamp : m.head, [0, -0.15, 0.158], [0.45, 0, 0])
      s.put(bx(0.14, 0.008, 0.06), street().glass, [0, -0.045, 0.09], [-0.3, 0, 0])
      for (const x of [-1, 1]) { s.bar([x * 0.08, -0.12, 0.08], [x * 0.14, -0.13, 0.08], 0.006, b.frame, 4); s.put(rb(0.045, 0.028, 0.045, 0.012), b.amber, [x * 0.16, -0.13, 0.08]) }
      // speedo in a black pod just behind the cowl
      s.put(rb(0.17, 0.035, 0.1, 0.02), b.plastic, [0, 0.0, -0.03], [-0.3, 0, 0])
      s.put(rb(0.13, 0.004, 0.06, 0.02), b.dial, [0, 0.02, -0.03], [-0.3, 0, 0])
      // a commuter bar: rises and sweeps back further than the Hunter's
      bars(s, [[-0.35, 0.17, -0.17], [-0.24, 0.15, -0.1], [-0.08, 0.08, -0.02], [0, 0.075, -0.01], [0.08, 0.08, -0.02], [0.24, 0.15, -0.1], [0.35, 0.17, -0.17]], 0.0)
      for (const x of [-1, 1]) mirror(s, [x * 0.21, 0.15, -0.1], [x * 0.26, 0.34, -0.13], C_RAKE, false)
    })
    s.put(cy(0.032, 0.032, 0.18, 12), b.frame, [0, C_HEAD[1] - 0.09 * Math.cos(C_RAKE), C_HEAD[2] + 0.09 * Math.sin(C_RAKE)], [-C_RAKE, 0, 0])
    // ── frame: a single down tube to the engine, a backbone to the rear, seat rails ──
    s.put(tube([[0, 0.92, 0.31], [0, 0.8, 0.0], [0, 0.7, -0.2], [0, 0.42, -0.24]], 0.026, 12, 8), b.frame, [0, 0, 0])
    s.put(tube([[0, 0.86, 0.34], [0, 0.6, 0.36], [0, 0.42, 0.28]], 0.022, 10, 8), b.frame, [0, 0, 0])
    for (const x of [-0.09, 0.09]) {
      s.put(tube([[x * 0.6, 0.72, -0.2], [x, 0.72, -0.5], [x, 0.74, -0.82]], 0.014, 10, 6), b.frame, [0, 0, 0])
      s.bar([x, 0.42, -0.24], [x, 0.73, -0.55], 0.012, b.frame, 6)
      // tubular swingarm and twin shocks with chrome springs
      s.bar([x, 0.4, -0.22], [x, C_R, zr], 0.018, b.frame, 8)
      shock(s, [x * 1.15, C_R + 0.06, zr + 0.07], [x * 1.15, 0.74, zr + 0.14], b.chrome)
    }
    wheel(s, [0, C_R, zr], { R: C_R, tw: 0.09, rim: 0.229, kind: 'spoke', brake: 'drum' })

    // ── engine: the 100 cc single, barrel inclined forward, silver cases ──
    s.put(slab([[-0.19, 0.22], [0.12, 0.2], [0.2, 0.27], [0.16, 0.42], [-0.08, 0.46], [-0.2, 0.4]], 0.2, 0.035), b.polish, [0, 0, 0])
    s.put(cy(0.085, 0.085, 0.03, 24), b.alloy, [-0.11, 0.32, 0.04], [0, 0, T])
    const ax = new Vector3(0, 0.55, 0.835), t0 = new Vector3(0, 0.36, 0.12), tE = tiltTo(ax.y, ax.z)
    s.put(cy(0.05, 0.05, 0.2, 14), b.alloy, [t0.x, t0.y + ax.y * 0.1, t0.z + ax.z * 0.1], tE)
    for (let i = 0; i < 8; i++) { const p = t0.clone().addScaledVector(ax, 0.03 + i * 0.02); s.put(bx(0.16, 0.008, 0.13), b.frame, [p.x, p.y, p.z], tE) }
    s.put(rb(0.16, 0.06, 0.13, 0.02), b.polish, [0, t0.y + ax.y * 0.22, t0.z + ax.z * 0.22], tE)
    s.bar([-0.05, 0.4, -0.05], [-0.18, 0.37, -0.12], 0.01, b.frame, 4) // kick start
    s.bar([-0.18, 0.37, -0.12], [-0.19, 0.3, -0.02], 0.012, m.rubber, 5)
    // chain guard on the left, the full length of the chain
    s.put(slab([[-0.12, 0.33], [zr, C_R + 0.1], [zr - 0.02, C_R + 0.06], [-0.12, 0.28]], 0.012, 0.004), b.frame, [0.1, 0, 0])
    // ── exhaust (right): header under the engine, a long muffler with a black heat shield ──
    s.put(tube([[-0.02, 0.4, 0.28], [-0.07, 0.26, 0.3], [-0.12, 0.2, 0.12], [-0.15, 0.24, -0.15]], 0.019, 16, 8), b.chrome, [0, 0, 0])
    const mz = new Vector3(0, 0.1, -0.6).normalize()
    s.put(lathe([[0.02, -0.03], [0.045, 0.0], [0.05, 0.55], [0.04, 0.62], [0.02, 0.63]], 16), b.chrome, [-0.16, 0.24, -0.13], tiltZ(mz))
    s.put(rb(0.018, 0.06, 0.26, 0.01), b.frame, [-0.21, 0.29, -0.3], tiltZ(mz))

    // ── tank (lathed, squarer than the Hunter's), side panels with a stripe, long seat ──
    s.put(lathe([[0, -0.24], [0.1, -0.23], [0.145, -0.17], [0.16, -0.05], [0.158, 0.08], [0.13, 0.19], [0.07, 0.24], [0, 0.25]], 18), paint, [0, 0.85, 0.07], [-0.08, 0, 0], [0.9, 0.7, 1])
    s.put(cy(0.035, 0.035, 0.02, 14), b.frame, [0, 0.955, 0.1])
    for (const x of [-1, 1]) {
      s.put(rb(0.014, 0.07, 0.12, 0.012), m.rubber, [x * 0.135, 0.82, -0.04])
      s.put(slab([[-0.15, 0.48], [-0.2, 0.72], [-0.52, 0.73], [-0.44, 0.5]], 0.02, 0.008), paint, [x * 0.12, 0, 0])
      s.put(slab([[-0.2, 0.62], [-0.48, 0.66], [-0.48, 0.64], [-0.2, 0.6]], 0.004, 0.001), m.white, [x * 0.132, 0, 0])
    }
    s.put(slab([[-0.86, 0.79], [-0.84, 0.86], [-0.3, 0.87], [-0.12, 0.88], [-0.08, 0.84], [-0.14, 0.77], [-0.8, 0.76]], 0.27, 0.045), m.seat, [0, 0, 0])
    // chrome grab rail around the pillion end
    s.put(tube([[0.11, 0.8, -0.5], [0.13, 0.84, -0.75], [0.08, 0.85, -0.9], [0, 0.85, -0.92], [-0.08, 0.85, -0.9], [-0.13, 0.84, -0.75], [-0.11, 0.8, -0.5]], 0.011, 20, 6), b.chrome, [0, 0, 0])
    // tail: painted cowl, a wide tail lamp, indicators, the plate on a long fender
    s.put(slab([[-0.62, 0.72], [-0.95, 0.8], [-0.98, 0.74], [-0.7, 0.68]], 0.18, 0.04), paint, [0, 0, 0])
    s.put(rb(0.14, 0.05, 0.02, 0.015), m.tail, [0, 0.76, -0.985], [-0.3, 0, 0])
    s.put(sector(C_R + 0.03, 0.005, 0.9, 2.95, 0.14), b.frame, [0, C_R, zr])
    s.put(bx(0.2, 0.11, 0.006), m.white, [0, 0.56, -1.0], [-0.1, 0, 0])
    for (const x of [-1, 1]) { s.bar([x * 0.08, 0.7, -0.9], [x * 0.16, 0.7, -0.92], 0.006, b.frame, 4); s.put(rb(0.05, 0.03, 0.05, 0.012), b.amber, [x * 0.18, 0.7, -0.92]) }
    // pegs, pedals, the centre stand tucked up, the side stand
    for (const x of [-1, 1]) { s.bar([x * 0.08, 0.28, -0.05], [x * 0.2, 0.28, -0.06], 0.015, m.rubber, 8); s.bar([x * 0.11, 0.36, -0.42], [x * 0.19, 0.35, -0.43], 0.011, m.rubber, 6) }
    s.bar([-0.15, 0.29, -0.02], [-0.16, 0.26, 0.17], 0.008, b.frame, 4)
    s.bar([0.15, 0.31, -0.03], [0.16, 0.32, 0.16], 0.008, b.frame, 4)
    sideStand(s, lean)
  })
}

// ── the scooter (Activa-type): step-through, 12"/10" wheels, apron, rear shell over the engine ─
const S_RAKE = 0.47
const S_HEAD: N3 = [0, 0.92, 0.42]
const S_RF = 0.235
const S_FORK = (S_HEAD[1] - S_RF) / Math.cos(S_RAKE)

export function buildScooter(s: SetKit, o: BikeOpts = {}) {
  const m = street(), b = bikeMats(), paint = o.paint ?? b.pearl
  const zf = S_HEAD[2] + S_FORK * Math.sin(S_RAKE), zr = zf - 1.26, RR = 0.225
  s.atR([0, 0, 0], [0, 0, -(o.lean ?? 0)], () => {
    front(s, S_HEAD, S_RAKE, o.steer ?? 0, () => {
      const F = -S_FORK
      wheel(s, [0, F, 0], { R: S_RF, tw: 0.09, rim: 0.152, kind: 5, brake: 'drum' })
      // short telescopic fork and a deep front mudguard that turns with it
      for (const x of [-0.065, 0.065]) s.bar([x, -0.2, 0], [x, F + 0.03, 0], 0.022, b.alloy, 8)
      s.put(sector(S_RF + 0.03, 0.008, 0.2 - S_RAKE, 2.4 - S_RAKE, 0.13), paint, [0, F, 0])
      // handlebar cover: a rounded hull around the bars, the headlamp in its nose, speedo behind
      s.put(slab([[-0.1, 0.0], [-0.08, 0.08], [0.05, 0.1], [0.15, 0.05], [0.15, -0.01], [0.02, -0.04]], 0.3, 0.04), paint, [0, 0, 0])
      s.put(rb(0.17, 0.055, 0.02, 0.025), o.lit ? b.lamp : m.head, [0, 0.03, 0.165], [0.62, 0, 0])
      s.put(rb(0.14, 0.006, 0.07, 0.025), b.dial, [0, 0.1, -0.05], [-0.35, 0, 0])
      s.put(rb(0.15, 0.008, 0.08, 0.025), m.glass, [0, 0.105, -0.05], [-0.35, 0, 0])
      for (const x of [-1, 1]) s.put(rb(0.045, 0.025, 0.03, 0.01), b.amber, [x * 0.135, 0.04, 0.09])
      // the bar ends stick out of the cover: grips, levers, mirrors
      bars(s, [[-0.34, 0.035, -0.05], [-0.18, 0.035, -0.03], [0, 0.035, -0.02], [0.18, 0.035, -0.03], [0.34, 0.035, -0.05]], 0.0)
      for (const x of [-1, 1]) mirror(s, [x * 0.18, 0.1, -0.06], [x * 0.24, 0.36, -0.1], S_RAKE, false)
    })
    // ── apron (leg shield) and front panel: curved, wide, the body colour on the front ──
    s.put(slab([[0.36, 0.3], [0.5, 0.33], [0.58, 0.5], [0.57, 0.75], [0.5, 0.92], [0.44, 0.9], [0.46, 0.72], [0.44, 0.5], [0.36, 0.36]], 0.42, 0.05), paint, [0, 0, 0])
    s.put(slab([[0.34, 0.34], [0.43, 0.5], [0.45, 0.85], [0.41, 0.86], [0.4, 0.52], [0.32, 0.36]], 0.36, 0.02), b.plastic, [0, 0, 0])
    s.put(slab([[0.5, 0.56], [0.58, 0.58], [0.56, 0.7], [0.5, 0.68]], 0.1, 0.02), m.white, [0, 0.01, 0]) // the nose badge
    // ── floorboard: a low flat deck with a ribbed rubber mat ──
    s.put(slab([[-0.12, 0.22], [0.38, 0.22], [0.4, 0.3], [-0.1, 0.3]], 0.36, 0.03), b.plastic, [0, 0, 0])
    for (let i = 0; i < 6; i++) s.put(bx(0.3, 0.008, 0.02), m.rubber, [0, 0.305, -0.06 + i * 0.08])
    // ── rear shell over the engine and the rear wheel, seat on top, grab rail, tail lamp ──
    s.put(slab([[-0.96, 0.62], [-0.9, 0.73], [-0.62, 0.79], [-0.2, 0.77], [-0.08, 0.68], [-0.08, 0.3], [-0.22, 0.28], [-0.4, 0.46], [-0.72, 0.5], [-0.92, 0.53]], 0.38, 0.08), paint, [0, 0, 0])
    s.put(slab([[-0.9, 0.78], [-0.86, 0.85], [-0.4, 0.87], [-0.12, 0.85], [-0.08, 0.79], [-0.2, 0.76], [-0.8, 0.76]], 0.32, 0.05), m.seat, [0, 0, 0])
    s.put(tube([[0.15, 0.78, -0.6], [0.16, 0.8, -0.85], [0.08, 0.8, -0.97], [-0.08, 0.8, -0.97], [-0.16, 0.8, -0.85], [-0.15, 0.78, -0.6]], 0.013, 18, 6), b.alloy, [0, 0, 0])
    s.put(rb(0.22, 0.07, 0.04, 0.025), m.tail, [0, 0.66, -0.965], [0.4, 0, 0])
    for (const x of [-1, 1]) s.put(rb(0.04, 0.03, 0.04, 0.01), b.amber, [x * 0.15, 0.64, -0.94])
    s.put(bx(0.18, 0.1, 0.006), m.white, [0, 0.48, -0.9], [-0.25, 0, 0])
    // ── rear: wheel, swing engine (a cast unit on the left), muffler on the right, one shock ──
    wheel(s, [0, RR, zr], { R: RR, tw: 0.1, rim: 0.127, kind: 5, brake: 'drum' })
    s.put(slab([[-0.08, 0.2], [zr, RR - 0.06], [zr - 0.02, RR + 0.08], [-0.1, 0.34]], 0.08, 0.025), b.alloy, [0.11, 0, 0])
    shock(s, [0.12, RR + 0.08, zr + 0.06], [0.12, 0.5, zr + 0.2], m.paint[0])
    const mz = new Vector3(0, 0.12, -0.4).normalize()
    s.put(lathe([[0.02, -0.02], [0.05, 0.0], [0.055, 0.3], [0.035, 0.33]], 16), b.frame, [-0.15, 0.26, -0.3], tiltZ(mz))
    s.put(rb(0.012, 0.07, 0.24, 0.01), b.chrome, [-0.21, 0.3, -0.45], [-0.25, 0, 0])
    s.put(sector(RR + 0.03, 0.006, 1.7, 3.0, 0.12), b.plastic, [0, RR, zr])
    // centre stand under the deck (scooters park on it, upright)
    for (const x of [-0.1, 0.1]) s.bar([x, 0.2, -0.16], [x * 1.3, 0.0, -0.26], 0.012, b.frame, 5)
    s.bar([-0.13, 0.01, -0.26], [0.13, 0.01, -0.26], 0.012, b.frame, 5)
  })
}

/** A parked bike for the street: the commuter mostly, a Hunter-type and a scooter in the mix. */
export function buildParked(s: SetKit, i: number) {
  const m = street()
  const steer = 0.25 + ((i * 37) % 10) * 0.025
  // scooters stand upright on their centre stands; motorbikes lean on the side stand
  if (i % 4 === 2) return buildScooter(s, { paint: [bikeMats().pearl, m.paint[3], m.paint[1]][i % 3], steer: steer * 0.5 })
  if (i % 4 === 3) return buildHunter(s, { paint: m.paint[(i >> 2) % 4], lean: 0.13, steer })
  return buildCommuter(s, { paint: m.paint[i % 4], lean: 0.12, steer })
}
