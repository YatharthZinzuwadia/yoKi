// 03.2 — Ballers Club. Through the curtain (a black hidden cut) and we are on the stage: the gig.
// Packed floor, hands and phones up, haze cut by moving beams. The strobe slices time: each flash
// is one frozen frame of the crowd in a different pose, black between. Our hand is on the mic.
// On the back wall, over all their heads, our shadow moves a beat BEFORE we do.
//
// HOW: the crowd is the real cast baked in three dance poses (crowd.ts), one pose shown per flash.
// The front row are live people whose clock is held at the flash's moment, so they freeze too.
// The shadow is the "yoki" figure in flat black on the back wall, running a quarter-beat early.

import { useMemo } from 'react'
import { Group, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3 } from 'three'
import { audio } from '../../audio/engine'
import type { SceneRange } from '../../content/film'
import { film } from '../../engine/director'
import { fx } from '../../engine/fx'
import { prefs } from '../../engine/settings'
import { range, rng, smoothstep } from '../../engine/math'
import { makeTriggers } from '../../engine/triggers'
import { painted } from '../../gl/materials/painted'
import { Animator, drive, seedOf, type MKey } from '../../gl/motion/animator'
import { clipPose, useMotionLibrary } from '../../gl/motion/clips'
import { newPose, POSES, mixPose, preloadArms, useArm } from '../../gl/parts/arm'
import { beamCone } from '../../gl/parts/beam'
import { preloadCast, useCast, useCastBuilder, type CastName } from '../../gl/parts/cast'
import { makePuffs } from '../../gl/parts/puffs'
import { bx, cy, makeSet, rb, sp } from '../../gl/parts/setkit'
import { street } from '../../gl/parts/street'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { SceneSpec } from '../types'
import { crowdOf, useCastBakes, type Extra } from '../crowd'
import { camDir, camPoint, canvasTex, hemi, light, O3, within } from '../kit'
import { P } from '../poses'

preloadArms(['adult'])
preloadCast(['lad', 'brute', 'man_jacket', 'man_shirt', 'kshitij', 'dharmesh', 'yoki'])

const C = new Vector3(O3.x, 0, O3.z - 200)
/** Stage height; the crowd stands on the floor below it. */
const SH = 1.2
/** One strobe frame lasts this many units. */
const STEP = 0.28
/** Photosensitivity cap: never more than this many flashes per second, however fast the scroll. */
const MAX_FLASH_HZ = 2.8
/** The last flash: which step fired it, when (film.clock seconds) and how many have fired. */
const strobeState = { step: -1, at: -10, shown: 0 }
const EXTRAS: Extra[] = [['lad'], ['brute'], ['man_jacket'], ['man_shirt', { top: '#e8e0d0' }], ['lad', { top: '#2a6a8a', bottom: '#1c1c20' }], ['kshitij'], ['dharmesh', { top: '#a8243c' }], ['brute', { top: '#d8c8a0' }]]
const FRONT: [CastName, number, number, MKey[]][] = [
  ['lad', -1.6, -1.4, [[0, { clip: 'dance_club', loop: true, t0: 1 }]]],
  ['man_jacket', 0.3, -1.2, [[0, { clip: 'dance_twist', loop: true }]]],
  ['kshitij', 1.9, -1.5, [[0, { clip: 'dance_club', loop: true, t0: 3.3, mirror: true }]]],
  ['man_shirt', -0.6, -2.3, [[0, P.handsUp]]],
  ['brute', 1.1, -2.5, [[0, { clip: 'idle_weight', loop: true, upper: P.phoneUp }]]],
]

function Club({ range: r }: { range: SceneRange }) {
  useMotionLibrary()
  const poses = useMemo(() => [clipPose('dance_club', 2.0), P.handsUp, clipPose('dance_twist', 1.1, true), P.phoneUp], [])
  const bakes = useCastBakes(EXTRAS, poses, 0.03)
  const make = useCastBuilder(['lad', 'man_jacket', 'kshitij', 'man_shirt', 'brute'])
  const front = useMemo(() => FRONT.map(([who], i) => { const fig = make(who, { seed: i + 20 }); return Object.assign(new Animator(fig, { seed: seedOf(i + 40) }), { fig }) }), [make])
  const shadowMat = useMemo(() => new MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.7, depthWrite: false }), [])
  const me = useCast('yoki', { material: shadowMat, scale: 3.4 })
  const meAnim = useMemo(() => new Animator(me, { breath: 0, alive: 0 }), [me])
  const arm = useArm('adult', { sleeve: '#141416' })
  const trig = useMemo(() => makeTriggers(), [])

  // ── the crowd: ~140 people, four frames of them on the same spots ──────────────────────
  const crowds = useMemo(() => {
    const rr = rng(41)
    const spots = Array.from({ length: 150 }, () => {
      const x = (rr() - 0.5) * 15, z = -3.2 - rr() * 13
      return { p: [C.x + x, 0, C.z + z] as const, r: [0, Math.PI + Math.atan2(x, 10) * 0.8 + (rr() - 0.5) * 0.5, 0] as const, s: 0.93 + rr() * 0.12 }
    })
    return bakes.map((perPose) => { const g = new Group(); for (const im of crowdOf(perPose, spots)) g.add(im); return g })
  }, [bakes])

  // ── the room: stage, monitors, mic stand, truss, beams, back wall with the neon, bar ─────
  const room = useMemo(() => {
    const s = makeSet(), m = street(), boards = painted({ color: '#2a2224', roughness: 0.35, spec: 1.6, detail: [0.1, 3, 0.2, 0.2] }), black = painted({ color: '#121014', roughness: 0.9 })
    s.put(bx(14, SH, 4.4), boards, [C.x, SH / 2, C.z + 2.2]); s.put(bx(14, 0.06, 0.06), painted({ color: '#ff3a9a' }), [C.x, SH - 0.05, C.z + 0.02])
    s.put(bx(26, 0.1, 30), painted({ color: '#141216', roughness: 0.2, spec: 1.8 }), [C.x, -0.05, C.z - 10])
    for (const x of [-1, 1]) s.put(bx(0.2, 12, 30), black, [C.x + x * 11, 6, C.z - 10])
    s.put(bx(26, 12, 0.2), black, [C.x, 6, C.z - 22])
    // wedge monitors and the mic stand's base at the lip
    for (const x of [-3.5, -1.2, 1.2, 3.5]) { s.put(rb(0.7, 0.42, 0.5, 0.03), black, [C.x + x, SH + 0.21, C.z + 0.4], [0.5, 0, 0]); s.put(cy(0.14, 0.14, 0.02, 18), m.iron, [C.x + x, SH + 0.3, C.z + 0.63], [0.5 + Math.PI / 2, 0, 0]) }
    s.put(cy(0.16, 0.16, 0.02, 18), m.iron, [C.x - 0.6, SH + 0.01, C.z + 1.0])
    // the truss over the stage and two more over the floor; a lamp hangs every metre
    for (const z of [0.4, -6, -12]) {
      for (const [y, dz] of [[6.4, 0], [6.8, 0], [6.4, 0.4], [6.8, 0.4]]) s.put(cy(0.03, 0.03, 18, 8), m.steel, [C.x, y, C.z + z + dz], [0, 0, Math.PI / 2])
      for (let x = -8.6; x < 9; x += 0.5) s.bar([C.x + x, 6.4, C.z + z], [C.x + x + 0.25, 6.8, C.z + z + 0.4], 0.008, m.steel, 5)
      for (let x = -7; x <= 7; x += 1.4) { s.put(cy(0.13, 0.1, 0.3, 14), black, [C.x + x, 6.15, C.z + z + 0.2]); s.put(cy(0.1, 0.1, 0.01, 14), painted({ color: '#fff' }), [C.x + x, 5.995, C.z + z + 0.2]) }
    }
    // the bar along the left wall: a lit shelf of bottles
    s.put(bx(0.8, 1.1, 8), boards, [C.x - 10.2, 0.55, C.z - 12])
    for (let i = 0; i < 40; i++) s.put(cy(0.035, 0.04, 0.26, 8), painted({ color: ['#3a7a3a', '#8a4a1a', '#c8c8d0', '#1a3a6a'][i % 4], roughness: 0.08, spec: 2.5, transparent: true, opacity: 0.8 }), [C.x - 10.75, 1.85 + Math.floor(i / 20) * 0.45, C.z - 15.8 + (i % 20) * 0.38])
    return s.build()
  }, [])
  const neon = useMemo(() => {
    const t = canvasTex(1024, 256, (c, w, h) => {
      c.clearRect(0, 0, w, h); c.font = 'italic bold 150px sans-serif'; c.textAlign = 'center'
      c.shadowColor = '#ff2a8a'; c.shadowBlur = 40; c.strokeStyle = '#ffb8dc'; c.lineWidth = 9; c.strokeText('Ballers Club', w / 2, 180); c.shadowBlur = 12; c.strokeText('Ballers Club', w / 2, 180)
    })
    const n = new Mesh(new PlaneGeometry(9, 2.25), new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, color: '#ffffff' }))
    n.position.set(C.x, 8.6, C.z - 21.85)
    return n
  }, [])
  const beams = useMemo(() => [-6, -3.5, -1, 1, 3.5, 6].map((x, i) => { const b = beamCone(i % 2 ? '#ff2a8a' : '#4a6aff', 7, 1.4); b.position.set(C.x + x, 6.1, C.z - 6 + (i % 2) * 6); return b }), [])
  const haze = useMemo(() => makePuffs(60, { color: '#8a6a9a' }), [])
  const mic = useMemo(() => {
    const s = makeSet(false), m = street()
    s.put(cy(0.016, 0.012, 0.2, 14), m.black, [0, 0, 0]); s.put(sp(0.032, 16), painted({ color: '#7a7c80', roughness: 0.5, spec: 1.6, detail: [0.6, 400, 0.6, 0.1] }), [0, 0.12, 0]); s.put(cy(0.018, 0.018, 0.02, 14), m.steel, [0, 0.085, 0])
    const g = new Group(); g.add(s.build()); return g
  }, [])
  const T = useMemo(() => ({ at: new Vector3(), face: new Vector3(), w: new Vector3(), f: new Vector3(), pose: newPose() }), [])

  useSceneFrame(r, (u) => {
    const p = trig.step(u)
    hemi([0.03, 0.02, 0.05], [0.02, 0.01, 0.03])
    // the strobe: a flash when the scroll reaches a new step, near-black between. SAFETY (WCAG
    // 2.3.1, docs/06 §7): flashes are capped in REAL time, not per scroll unit, so a fast scroll
    // can never fire more than MAX_FLASH_HZ flashes a second; steps passed in between are skipped
    // (the crowd simply holds its pose). Each flash decays on the wall clock (~0.14 s to 1/e).
    const uu = Math.max(0, u), step = Math.floor(uu / STEP)
    const sb = strobeState
    if (step !== sb.step && film.clock - sb.at >= 1 / MAX_FLASH_HZ) {
      sb.step = step
      sb.at = film.clock
      sb.shown++
    }
    // calm flashes (Settings) halves the flash and leaves a dim floor, so the room never blinks to black
    const calmF = prefs.calmFlashes
    const strobe = Math.exp(-(film.clock - sb.at) * 7) * (calmF ? 0.45 : 1) + (calmF ? 0.2 : 0)
    crowds.forEach((g, i) => (g.visible = sb.shown % crowds.length === i))
    light(C.x, 6, C.z - 5, 24, '#f4f0ff', 14 * strobe)
    light(C.x - 6, 4, C.z - 8, 12, '#c2187a', 4)
    light(C.x + 6, 4, C.z - 10, 12, '#3a5aff', 3.5)
    light(C.x, 3.2, C.z + 1.4, 5, '#ff6ab0', 3)
    light(C.x - 10.4, 2.4, C.z - 12, 6, '#ffb060', 2.5)
    // beams sweep slowly; the haze drifts through them
    beams.forEach((b, i) => {
      b.rotation.set(0.35 * Math.sin(film.clock * 0.5 + i * 1.3), 0, 0.4 * Math.sin(film.clock * 0.37 + i))
      ;(b.material as unknown as { uniforms: { uK: { value: number } } }).uniforms.uK.value = 0.35 + 0.25 * strobe
    })
    haze.begin()
    for (let i = 0; i < 50; i++) haze.puff(C.x + ((i * 3.7) % 16) - 8 + Math.sin(film.clock * 0.1 + i) * 1.5, 2.2 + (i % 5) * 0.8, C.z - 2 - ((i * 2.3) % 15), 1.6 + (i % 3), 0.07 + 0.08 * strobe, i)
    haze.end()
    // the front row: alive, but held at the moment of the last flash
    const held = sb.shown * STEP * 2.4 - film.clock
    front.forEach((a, i) => drive(a, FRONT[i][3], u, T.at.set(C.x + FRONT[i][1], 0, C.z + FRONT[i][2]), T.face.set(-FRONT[i][1] * 0.1, 0, 1), held + i * 0.7))
    // our shadow on the back wall, a quarter beat ahead of us
    drive(meAnim, [[0, { clip: 'dance_club', loop: true }]], u, T.at.set(C.x + 1, SH, C.z - 21.7), T.face.set(0, 0, 1), held + 0.6)
    me.root.scale.set(1, 1, 0.004)
    // our hand with the mic: close at the mouth; on the big beats it goes out to them
    const out = smoothstep(0.55, 0.95, Math.sin(uu * 1.4) * 0.5 + 0.5) * range(u, 0.8, 1.4)
    arm.root.visible = mic.visible = u > -0.02 && u < r.length + 0.02
    mixPose(POSES.grip, POSES.fist, 0.3, T.pose)
    arm.setPose(T.pose)
    const wrist = camPoint(0.05 + out * 0.2, -0.17 + out * 0.15, -0.24 - out * 0.28, T.w)
    arm.place({ shoulder: camPoint(0.2, -0.3, 0.06, new Vector3()), wrist, pole: camDir(0.8, -0.6, 0, new Vector3()), fingers: camDir(-0.85, 0.1, -0.4, new Vector3()), palm: camDir(0.2, -0.2, -1, new Vector3()) })
    mic.quaternion.copy(arm.bones.hand_r.getWorldQuaternion(mic.quaternion)).multiply(tilt)
    mic.position.copy(arm.bones.middle_01_r.getWorldPosition(T.f).lerp(arm.bones.hand_r.getWorldPosition(T.w), 0.35))
    fx.flash += strobe * 0.1 * range(u, 0.2, 0.6)
    fx.shake += 0.0015 * strobe
    if (trig.crossed(p, u, 0.05)) audio.cue('kick', { gain: 0.8 })
    fx.black += smoothstep(4.6, 5, u) * within(u, r.length)
  })

  return (
    <SceneRoot range={r}>
      <primitive object={room} />
      {crowds.map((g, i) => <primitive key={i} object={g} />)}
      {front.map((a, i) => <primitive key={i} object={a.fig.root} />)}
      <primitive object={me.root} />
      <primitive object={neon} />
      {beams.map((b, i) => <primitive key={i} object={b} />)}
      <primitive object={haze.mesh} />
      <primitive object={arm.root} />
      <primitive object={mic} />
    </SceneRoot>
  )
}
// the mic's axis runs across the fist, from the little finger out past the thumb
const tilt = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2)

const c = (x: number, y: number, z: number) => [C.x + x, y, C.z + z] as const
export const clubSpec: SceneSpec = {
  id: 'p3.club',
  Component: Club,
  camera: [
    { u: 0, pos: c(0, SH + 1.7, 2.6), at: c(0, 1.6, -6), fov: 62, cut: true, hand: 1.6 },
    { u: 2.5, pos: c(-1.0, SH + 1.72, 1.9), at: c(1, 1.3, -8), fov: 64, roll: 0.04, hand: 1.8 },
    { u: 5, pos: c(0.8, SH + 1.75, 1.6), at: c(0, 3.8, -20), fov: 66, roll: -0.04 },
  ],
  look: [
    { u: 0, veilBlack: 0.95, exposure: 0.4, saturation: 1.3, contrast: 1.18, tint: [1.06, 0.92, 1.06], paint: 0.4, ink: 0.35, bloom: 1.5, vignette: 0.55, grain: 0.45, paper: 0.08 },
    { u: 0.35, veilBlack: 0 },
  ],
  fog: { color: '#1c0a20', near: 8, far: 40 },
}
