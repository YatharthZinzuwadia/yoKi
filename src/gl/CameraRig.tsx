// The one camera: his eyes.
//
// v2 (2026-12-10). The authored track says WHERE the eyes should be; this rig makes them move
// like a person's instead of a dolly on rails:
//  1. FOLLOW — position, aim point, field of view and roll chase the track through critically
//     damped springs (Holden's exact damper: frame-rate independent, never overshoots). Key
//     corners and scroll jerks are rounded off; a hidden cut or a jump snaps them.
//  2. LEAD — the aim leans a little into the direction of travel (an operator looks where the
//     body is going), and the head banks into turns (roll from the yaw rate).
//  3. BODY — footsteps when the eyes travel at walking speed and height (a vertical bob at the
//     step rate, a sway at half of it), a slow breath, and layered handheld noise on the
//     rotation (rotation, not position, is what reads as "a person holding still").
//  4. SHAKE — fx.shake drives band-limited noise instead of sines (smooth, never periodic;
//     after Eiserloh, "Juicing Your Cameras With Math", GDC 2016).
//  5. GLANCE — the cursor turns the head. v2 (2026-12-14, "the mouse feels weird"): a critically
//     damped spring (eases in AND out, like a neck) instead of a first-order damp (which jerked
//     into motion on every pointer event); a soft centre so small hand moves don't rock the room;
//     the head holds still while the pointer is on the chrome (reaching for the menu or the nav
//     must not swing the shot) and drifts home when the pointer leaves the window; touch is
//     ignored (a scrolling finger is not a glance); off for reduced motion.
// Every layer is scaled by the key's `hand` (0 = locked off) and off for reduced motion.
//  6. MEMORY GLIDE (2026-12-14, after Persepolis) — flow.calm (engine/flow.ts) fades the body
//     layers, the lead and the bank out and halves the glance, so chapter arrivals, reflective
//     passages and the ending glide and stand perfectly still at rest. The Settings page's
//     "steady camera" pins calm to 1 everywhere.

import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { MathUtils, Quaternion, Vector3, type PerspectiveCamera } from 'three'
import { view } from '../engine/anchors'
import { film } from '../engine/director'
import { flow } from '../engine/flow'
import { prefs } from '../engine/settings'
import { fx } from '../engine/fx'
import { clamp, damp, easeInOutCubic, smoothstep } from '../engine/math'
import { cameraTrack } from '../scenes'

/** Where the glance points, -1..1 per axis (screen space, y down); written by pointer events. */
export const pointer = { x: 0, y: 0 }
const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

const AUTHORED_ASPECT = 16 / 9
// how far the mouse can turn the head away from the authored shot: enough to look around a
// room (creator, 2026-12-09: the old ±4.5° felt like a locked, confined screen)
const MAX_YAW = MathUtils.degToRad(20)
// vertical reach is kept lower: the eye travels to the bottom nav far more than to the sky
const MAX_PITCH = MathUtils.degToRad(9)
/** Glance spring half-life (s): a neck turn, not a gimbal; settles in about half a second. */
const HL_GLANCE = 0.2
/** Pointer over these = using the interface, not looking around: the glance holds its aim. */
const CHROME = 'button, a, input, textarea, select, label, nav, [role="dialog"], [data-cursor], .menu, .sheet'

// spring half-lives (seconds): the body lags the track a touch more than the eyes' aim
const HL_POS = 0.16
const HL_AT = 0.11
const HL_FOV = 0.22
const HL_ROLL = 0.2
/** Seconds of travel the aim leads by, and the most it may lead (metres). */
const LEAD = 0.22
const LEAD_MAX = 0.7
/** Metres per step and bob sizes (metres / radians) at a full walking gait. */
const STEP = 0.72
const BOB_Y = 0.016
const BOB_X = 0.009
const BOB_PITCH = 0.006

/** Holden's critically damped spring on one value; state in s[0] (x), s[1] (v). */
function spring(s: Float32Array, i: number, goal: number, halflife: number, dt: number) {
  const y = (4 * Math.LN2) / Math.max(1e-4, halflife) / 2
  const j0 = s[i] - goal
  const j1 = s[i + 1] + j0 * y
  const e = Math.exp(-y * dt)
  s[i] = e * (j0 + j1 * dt) + goal
  s[i + 1] = e * (s[i + 1] - j1 * y * dt)
  return s[i]
}

/** Smooth band-limited noise in about [-1, 1]: three incommensurate sines per channel. */
const noise = (t: number, seed: number) =>
  0.52 * Math.sin(t * 1.13 + seed) + 0.31 * Math.sin(t * 2.37 + seed * 1.7) + 0.17 * Math.sin(t * 4.91 + seed * 2.9)

export function CameraRig() {
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const scene = useThree((s) => s.scene)
  const sample = useRef<number[]>(new Array(9).fill(0))
  // glance springs: [yaw, yawVel, pitch, pitchVel]
  const glance = useRef(new Float32Array(4))
  const state = useRef({ lastFov: 0, lastAspect: 0, lastT: NaN, step: 0, walk: 0, bank: 0, yawPrev: NaN })
  // spring state: [x, v] pairs for px py pz ax ay az fov roll
  const sp = useRef(new Float32Array(16))
  const prevGoal = useRef(new Vector3())
  // previous raw track sample and its smoothed velocity per channel (for the feed-forward)
  const prevS = useRef(new Float32Array(8))
  const goalVel = useRef(new Float32Array(8))
  const lead = useRef(new Vector3())
  const pos = useRef(new Vector3())
  const at = useRef(new Vector3())
  const q = useRef(new Quaternion())
  const axis = useRef(new Vector3())
  const tmp = useRef(new Vector3())

  useEffect(() => {
    view.camera = camera
    view.scene = scene
    const onMove = (e: PointerEvent) => {
      // a finger dragging to scroll is not a glance
      if (e.pointerType === 'touch') return
      // on the interface the head holds where it was (no swing when reaching for a button)
      if ((e.target as Element | null)?.closest?.(CHROME)) return
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1
    }
    // pointer out of the window or the tab loses focus: the head drifts back to the authored shot
    const home = () => {
      pointer.x = 0
      pointer.y = 0
    }
    const onOut = (e: PointerEvent) => {
      if (!e.relatedTarget) home()
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('pointerout', onOut)
    window.addEventListener('blur', home)
    return () => {
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerout', onOut)
      window.removeEventListener('blur', home)
    }
  }, [])

  useFrame(() => {
    const s = cameraTrack.sampleArray(film.t, sample.current)
    const st = state.current
    const dt = film.dt
    const k = film.clock
    const S = sp.current
    // calm 0..1: the memory glide takes the person out of the camera (see 6. above)
    const calm = reduced ? 1 : flow.calm
    const hand = clamp(s[8], 0, 4) * (1 - calm)

    // ── 1. FOLLOW (snap on a hidden cut, a nav jump, or the first frame) ─────────────────
    const jump = Number.isNaN(st.lastT) || Math.abs(film.t - st.lastT) > 0.5 || cameraTrack.crossesCut(st.lastT, film.t)
    st.lastT = film.t
    if (jump) {
      for (let i = 0; i < 8; i++) {
        S[i * 2] = s[i]
        S[i * 2 + 1] = 0
      }
      prevGoal.current.set(s[0], s[1], s[2])
      lead.current.set(0, 0, 0)
      st.yawPrev = NaN
      for (let i = 0; i < 8; i++) {
        prevS.current[i] = s[i]
        goalVel.current[i] = 0
      }
    }
    // a critically damped spring trails a moving goal by about half-life / ln2 seconds; aim it
    // that far ahead along the goal's own velocity, so it only rounds off the corners (key
    // changes, scroll jerks) instead of dragging the eyes behind the path (into walls)
    for (let i = 0; i < 8; i++) {
      goalVel.current[i] = damp(goalVel.current[i], (s[i] - prevS.current[i]) / Math.max(dt, 1e-3), 12, dt)
      prevS.current[i] = s[i]
    }
    const ff = (i: number, hl: number) => s[i] + goalVel.current[i] * (hl / Math.LN2) * 0.85
    for (let i = 0; i < 3; i++) spring(S, i * 2, ff(i, HL_POS), HL_POS, dt)
    for (let i = 3; i < 6; i++) spring(S, i * 2, ff(i, HL_AT), HL_AT, dt)
    spring(S, 12, ff(6, HL_FOV), HL_FOV, dt)
    spring(S, 14, ff(7, HL_ROLL), HL_ROLL, dt)
    pos.current.set(S[0], S[2], S[4])
    at.current.set(S[6], S[8], S[10])

    // ── 2. LEAD: the aim leans into the travel (velocity of the authored path) ────────────
    const vel = tmp.current.set(s[0], s[1], s[2]).sub(prevGoal.current).divideScalar(Math.max(dt, 1e-3))
    prevGoal.current.set(s[0], s[1], s[2])
    vel.multiplyScalar(LEAD)
    if (vel.length() > LEAD_MAX) vel.setLength(LEAD_MAX)
    lead.current.x = damp(lead.current.x, vel.x, 3, dt)
    lead.current.y = damp(lead.current.y, vel.y * 0.4, 3, dt)
    lead.current.z = damp(lead.current.z, vel.z, 3, dt)
    if (calm < 1) at.current.addScaledVector(lead.current, 1 - calm * 0.7)

    // ── 3. BODY: footsteps at walking speed and eye height, breath, handheld noise ────────
    const speed = Math.hypot(S[1], S[5]) // horizontal speed of the eyes (m/s)
    const eyeHeight = smoothstep(0.5, 1.0, pos.current.y - 0) * (1 - smoothstep(2.4, 3.4, pos.current.y))
    const walking = smoothstep(0.15, 0.55, speed) * (1 - smoothstep(2.8, 5, speed)) * eyeHeight
    st.walk = damp(st.walk, walking, 4, dt)
    st.step += (speed * dt) / STEP * Math.PI
    const w = st.walk * hand
    // the head drops on each footfall (twice per stride) and sways over the planted foot
    pos.current.y += -Math.abs(Math.sin(st.step)) * BOB_Y * w + BOB_Y * 0.5 * w
    const sway = Math.sin(st.step * 0.5) * BOB_X * w
    // breath: ~14 a minute, a few millimetres
    pos.current.y += Math.sin(k * 1.47) * 0.004 * hand

    camera.position.copy(pos.current)
    camera.up.set(0, 1, 0)
    camera.lookAt(at.current)
    // sideways sway in camera space (so it is always "left-right of my eyes")
    camera.translateX(sway)

    // entry transition (P1-02): start 4.5 m back and 0.9 m up in darkness, glide into the first key
    if (film.intro < 1) {
      const e = 1 - easeInOutCubic(film.intro)
      camera.position.z += 4.5 * e
      camera.position.y += 0.9 * e
      fx.black += 1 - smoothstep(0.2, 0.85, film.intro)
    }

    // bank into turns: roll against the yaw rate of the view direction
    const fwd = tmp.current.subVectors(at.current, pos.current)
    const yaw = Math.atan2(fwd.x, fwd.z)
    let yawRate = 0
    if (!Number.isNaN(st.yawPrev)) {
      let d = yaw - st.yawPrev
      if (d > Math.PI) d -= Math.PI * 2
      if (d < -Math.PI) d += Math.PI * 2
      yawRate = d / Math.max(dt, 1e-3)
    }
    st.yawPrev = yaw
    st.bank = damp(st.bank, clamp(-yawRate * 0.035, -0.045, 0.045) * (1 - calm), 3, dt)

    // ── 5. GLANCE toward the cursor ───────────────────────────────────────────────────────
    // soft centre: smoothstep-like curve (x²(3-2|x|)·sign) keeps the middle third calm and still
    // turns fully at the edges, without the kink of a dead zone
    const curve = (v: number) => {
      const a = Math.min(1, Math.abs(v))
      return Math.sign(v) * a * a * (3 - 2 * a)
    }
    // in a glide the glance is half as wide and slower: you look around a memory, not a room
    const reach = reduced ? 0 : 1 - calm * 0.5
    const G = glance.current
    spring(G, 0, -curve(pointer.x) * MAX_YAW * reach, HL_GLANCE * (1 + calm * 0.6), dt)
    spring(G, 2, -curve(pointer.y) * MAX_PITCH * reach, HL_GLANCE * (1 + calm * 0.6), dt)
    const gYaw = G[0]
    const gPitch = G[2]

    // handheld rotation noise + the step nod + shake. Shake keeps the scenes' authored
    // amplitudes (fx.shake ≈ metres; ~0.6 of it in radians) but is band-limited noise now
    // the steady-camera setting keeps a trace of each blow (so impacts still land) but no more
    const a = reduced ? 0 : fx.shaken * (prefs.steady ? 0.3 : 1)
    const hy = noise(k * 0.55, 1.3) * 0.0032 * hand + noise(k * 7.0, 4.1) * 0.5 * a
    const hp = noise(k * 0.47, 7.7) * 0.0026 * hand + noise(k * 7.7, 9.2) * 0.5 * a - Math.abs(Math.cos(st.step)) * BOB_PITCH * w * 0.5
    const hr = noise(k * 0.39, 2.2) * 0.0018 * hand + noise(k * 6.1, 5.5) * 0.6 * a
    if (a > 0) {
      // a blow also knocks the eyes a few centimetres
      camera.position.x += noise(k * 9.1, 3.3) * a
      camera.position.y += noise(k * 8.3, 6.6) * a
    }
    camera.quaternion.multiply(q.current.setFromAxisAngle(axis.current.set(0, 1, 0), gYaw + hy))
    camera.quaternion.multiply(q.current.setFromAxisAngle(axis.current.set(1, 0, 0), gPitch + hp))
    const roll = S[14] + st.bank + hr
    if (roll !== 0) camera.quaternion.multiply(q.current.setFromAxisAngle(axis.current.set(0, 0, 1), roll))

    // keep the authored horizontal framing on narrower-than-16:9 screens
    const aspect = camera.aspect
    let fov = S[12]
    if (aspect < AUTHORED_ASPECT) {
      const h = 2 * Math.atan(Math.tan(MathUtils.degToRad(fov) / 2) * AUTHORED_ASPECT)
      fov = Math.min(MathUtils.radToDeg(2 * Math.atan(Math.tan(h / 2) / aspect)), 100)
    }
    if (Math.abs(fov - st.lastFov) > 1e-3 || aspect !== st.lastAspect) {
      camera.fov = fov
      camera.updateProjectionMatrix()
      st.lastFov = fov
      st.lastAspect = aspect
    }
    camera.updateMatrixWorld()
  }, -50)

  return null
}
