// 03.5 — The ward (inward force). A treatment room: fluorescent tubes, a green-tiled dado, a
// steel bed with rails, a drip stand, a tray of blister packs, a chair nobody sits in; a nurse
// behind the door's small window, never entering. The room slowly gets smaller (the walls breathe
// in). The voices become writing that crawls across the walls in many hands; then the walls turn
// to latex and faces push through them: his mother, his father, Shivi, a rival, a friend, the
// panditaein, and his own. Our shadow stands up off the floor, turns to us and reaches for the
// throat; our hand grabs its wrist; the frame closes in. The work years bleed in (a clock
// spinning, a commute's headlights sweeping the ceiling). Then the grip loosens, the shadow sinks
// back into the floor, and a seam of light opens in the wall with one thread hanging in it.
//
// HOW: the back and left walls are latex membranes (gl/parts/membrane.ts): each face is the real
// cast figure's head, rasterised once into a height grid and pushed through the sheet by u. The
// shadow is the real "yoki" cast in flat black, flattened to a sheet, pivoting up off the floor.

import { useMemo } from 'react'
import { BoxGeometry, CircleGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, RepeatWrapping, SphereGeometry, Vector3 } from 'three'
import { audio } from '../../audio/engine'
import type { SceneRange } from '../../content/film'
import { film } from '../../engine/director'
import { fx } from '../../engine/fx'
import { range, smoothstep } from '../../engine/math'
import { makeTriggers } from '../../engine/triggers'
import { painted } from '../../gl/materials/painted'
import { POSES, preloadArms, useArm } from '../../gl/parts/arm'
import { preloadCast, useCastBuilder, type CastName } from '../../gl/parts/cast'
import { FIG } from '../../gl/parts/figure'
import { headField, makeMembrane } from '../../gl/parts/membrane'
import { bx, cy, makeSet, rb, sp } from '../../gl/parts/setkit'
import { street } from '../../gl/parts/street'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { SceneSpec } from '../types'
import { wallWriting } from '../draw'
import { camDir, camPoint, canvasTex, glow, hemi, light, O3 } from '../kit'

preloadArms(['adult'])
/** The faces in the walls, in the order they come through. */
const FACES: CastName[] = ['mother', 'father', 'shivi', 'brute', 'kshitij', 'panditaein', 'yoki']
preloadCast([...FACES])

const O = new Vector3(O3.x, 0, O3.z - 800)
const VOICES = ['they know', 'you’re not real', 'look at the door', 'don’t eat that', 'they’re watching you', 'pagal', 'nobody is coming', 'say it again', 'you did this']
/** Room half-size at rest (x, z) and height. */
const RX = 2.4, RZ = 2.8, RH = 2.9
/** Where each face comes through: wall (0 = back, 1 = left), plane-local x, y, size, start u. */
const SPOTS: [wall: 0 | 1, x: number, y: number, s: number, t: number][] = [
  [0, -1.5, 1.95, 3.4, 1.0], [1, 0.0, 2.0, 3.6, 1.35], [0, 1.25, 2.05, 3.5, 1.7], [1, 1.6, 1.9, 3.2, 2.0], [0, -0.55, 1.8, 3.0, 2.25], [1, -1.5, 2.0, 3.4, 2.5], [0, 0.35, 1.95, 4.4, 2.9],
]

function Ward({ range: r }: { range: SceneRange }) {
  const make = useCastBuilder([...FACES])
  const arm = useArm('adult', { sleeve: '#2a3a34' })
  const writing = useMemo(() => {
    const t = canvasTex(1024, 512, (c, w, h) => wallWriting(c, w, h, VOICES, 71, 'rgba(40,30,28,0.9)', '#c9d4c8'))
    t.wrapS = t.wrapT = RepeatWrapping
    return t
  }, [])
  // plaster that turns to latex: a slight sheen so the pushed-out faces catch the tubes
  const wallMat = useMemo(() => painted({ map: writing, roughness: 0.55, spec: 1.3, color: '#e8ede6', rim: [0.8, 0.9, 0.85, 0.25] }), [writing])
  // the room is a group so it can breathe in (scale x/z) around the camera
  const room = useMemo(() => new Group(), [])

  // ── the latex walls and the faces in them ─────────────────────────────────────────────────
  const walls = useMemo(() => {
    const back = makeMembrane(RX * 2, RH, 0.018, wallMat), left = makeMembrane(RZ * 2, RH, 0.018, wallMat)
    back.mesh.position.set(0, RH / 2, -RZ)
    left.mesh.position.set(-RX, RH / 2, 0)
    left.mesh.rotation.y = Math.PI / 2
    const at = new Vector3(), face = new Vector3(0, 0, 1)
    // each face: the cast figure standing at the origin, head rasterised once
    const ids = FACES.map((who, i) => {
      const fig = make(who, { seed: i })
      fig.pose(FIG.stand, at, face)
      const f = headField(fig, 48, 60, 0.11)
      const [wall, x, y, s] = SPOTS[i]
      return (wall ? left : back).add(f, x, y - RH / 2, s)
    })
    return { back, left, ids }
  }, [make, wallMat])
  const kBack = useMemo(() => new Float32Array(FACES.length), []), kLeft = useMemo(() => new Float32Array(FACES.length), [])

  // ── the room's furniture (inside the breathing group) ─────────────────────────────────────
  const set = useMemo(() => {
    const s = makeSet(), m = street()
    const tiles = painted({ color: '#a8c8b8', roughness: 0.2, spec: 1.6, map: canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#b8d4c4'; c.fillRect(0, 0, w, h); c.strokeStyle = '#6a8a7a'; c.lineWidth = 3; for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32, h); c.moveTo(0, i * 32); c.lineTo(w, i * 32); c.stroke() } }) })
    tiles.map!.wrapS = tiles.map!.wrapT = RepeatWrapping
    tiles.map!.repeat.set(6, 1)
    const floor = painted({ color: '#8a9a8c', roughness: 0.35, spec: 1.2, detail: [0.15, 4, 0.3, 0.2] })
    const steel = painted({ color: '#b8bcbc', roughness: 0.3, metalness: 0.3, spec: 2 })
    const sheet = painted({ color: '#e8ede6', roughness: 0.95, detail: [0.3, 9, 0.2, 0.1] })
    const blanket = painted({ color: '#6a7a8a', roughness: 1, detail: [0.3, 12, 0.2, 0.15] })
    const door = painted({ color: '#5a7a6a', roughness: 0.6, spec: 0.8 })
    // floor, ceiling, the two plain walls (right with the door, front behind us)
    s.put(bx(RX * 2, 0.05, RZ * 2), floor, [0, -0.025, 0])
    s.put(bx(RX * 2, 0.05, RZ * 2), m.white, [0, RH + 0.025, 0])
    s.put(new PlaneGeometry(RX * 2, RH), wallMat, [0, RH / 2, RZ], [0, Math.PI, 0])
    s.put(new PlaneGeometry(RZ + 1.1, RH), wallMat, [RX, RH / 2, (-RZ + 1.1) / 2], [0, -Math.PI / 2, 0])
    s.put(new PlaneGeometry(RZ - 2.1, RH), wallMat, [RX, RH / 2, (RZ + 2.1) / 2], [0, -Math.PI / 2, 0])
    // the door: lower panel, the small window's frame, the panel above; a steel kick plate
    s.put(bx(0.06, 1.25, 1.0), door, [RX, 0.625, 1.6]); s.put(bx(0.06, RH - 1.75, 1.0), door, [RX, (RH + 1.75) / 2, 1.6])
    for (const z of [1.15, 2.05]) s.put(bx(0.06, 0.5, 0.1), door, [RX, 1.5, z])
    s.put(bx(0.07, 0.25, 0.9), steel, [RX - 0.01, 0.15, 1.6])
    // tiled dado round three walls (the latex walls start above it)
    s.put(bx(RX * 2, 1.0, 0.04), tiles, [0, 0.5, -RZ + 0.02]); s.put(bx(0.04, 1.0, RZ * 2), tiles, [-RX + 0.02, 0.5, 0]); s.put(bx(0.04, 1.0, RZ + 1.1), tiles, [RX - 0.02, 0.5, (-RZ + 1.1) / 2])
    // two fluorescent tubes in steel troughs
    for (const x of [-0.6, 0.6]) { s.put(rb(0.16, 0.06, 1.7), steel, [x, RH - 0.05, -0.6]); s.put(bx(0.06, 0.04, 1.6), m.tube, [x, RH - 0.09, -0.6]) }
    // the bed: frame, rails, wheels, mattress, sheet, pillow, a folded blanket
    s.put(rb(1.0, 0.06, 2.1, 0.02), steel, [-1.3, 0.55, -1.2])
    for (const [x, z] of [[-1.75, -0.2], [-0.85, -0.2], [-1.75, -2.2], [-0.85, -2.2]]) { s.put(cy(0.022, 0.022, 0.5), steel, [x, 0.3, z]); s.put(cy(0.05, 0.05, 0.03, 12), m.rubber, [x, 0.05, z], [0, 0, Math.PI / 2]) }
    for (const x of [-1.82, -0.78]) { s.bar([x, 0.6, -0.5], [x, 0.95, -0.5], 0.012, steel); s.bar([x, 0.6, -1.7], [x, 0.95, -1.7], 0.012, steel); s.bar([x, 0.95, -0.5], [x, 0.95, -1.7], 0.012, steel) }
    s.put(bx(1.0, 0.9, 0.04), steel, [-1.3, 0.95, -2.25])
    s.put(rb(0.95, 0.16, 2.0, 0.05), sheet, [-1.3, 0.66, -1.2])
    s.put(rb(0.6, 0.1, 0.36, 0.05), sheet, [-1.3, 0.79, -2.0])
    s.put(rb(0.9, 0.06, 0.6, 0.03), blanket, [-1.3, 0.76, -0.45])
    // the drip stand with its bag and line
    s.bar([-0.45, 0, -2.3], [-0.45, 1.9, -2.3], 0.012, steel)
    s.put(sp(0.02, 8), steel, [-0.45, 1.9, -2.3])
    s.put(rb(0.12, 0.2, 0.04, 0.02), painted({ color: '#e8f0f4', roughness: 0.1, spec: 2, transparent: true, opacity: 0.7 }), [-0.45, 1.75, -2.3])
    s.bar([-0.45, 1.64, -2.3], [-1.0, 0.8, -1.9], 0.003, m.white)
    for (let i = 0; i < 5; i++) s.bar([-0.45, 0.05, -2.3], [-0.45 + Math.cos(i * 1.26) * 0.25, 0.02, -2.3 + Math.sin(i * 1.26) * 0.25], 0.01, steel)
    // the tray on its stand, blister packs and a paper cup of water
    s.put(cy(0.015, 0.015, 0.8), steel, [-0.55, 0.4, -0.6]); s.put(rb(0.45, 0.02, 0.32), steel, [-0.55, 0.81, -0.6])
    for (let i = 0; i < 3; i++) { s.put(rb(0.07, 0.008, 0.12, 0.003), m.steel, [-0.68 + i * 0.09, 0.825, -0.62], [0, i * 0.3, 0]); for (let k = 0; k < 6; k++) s.put(sp(0.007, 6), m.white, [-0.7 + i * 0.09 + (k % 2) * 0.03, 0.83, -0.66 + Math.floor(k / 2) * 0.035]) }
    s.put(cy(0.035, 0.028, 0.09, 12), m.white, [-0.4, 0.865, -0.55])
    // a plastic chair nobody sits in; a steel sink with a mirror on the right wall
    s.at([1.3, 0, -1.4], -0.6, () => { s.put(rb(0.45, 0.04, 0.45, 0.02), m.plastic[1], [0, 0.45, 0]); s.put(rb(0.45, 0.45, 0.04, 0.02), m.plastic[1], [0, 0.72, -0.22]); for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) s.put(cy(0.015, 0.015, 0.45), m.plastic[1], [x, 0.22, z]) })
    s.put(rb(0.4, 0.15, 0.32, 0.03), steel, [RX - 0.18, 0.85, -0.2]); s.put(cy(0.012, 0.012, 0.2), steel, [RX - 0.06, 1.0, -0.2])
    s.put(bx(0.02, 0.5, 0.38), painted({ color: '#7a868a', roughness: 0.03, spec: 3 }), [RX - 0.02, 1.5, -0.2])
    return s.build()
  }, [wallMat])

  // ── the nurse behind the door window; our shadow; the clock; the seam ───────────────────────
  const nurse = useMemo(() => { const f = make('panditaein', { dye: { top: '#e8eef0', bottom: '#d8e4e8' }, seed: 40 }); return f }, [make])
  const shadowMat = useMemo(() => new MeshBasicMaterial({ color: '#000000' }), [])
  const shadow = useMemo(() => { const f = make('yoki', { material: shadowMat, seed: 41 }); const pivot = new Group(); pivot.add(f.root); return { f, pivot } }, [make, shadowMat])
  const clock = useMemo(() => {
    const g = new Group()
    const face = new Mesh(new CircleGeometry(0.28, 32), painted({ color: '#f2f2ee', roughness: 0.4 }))
    const rim = new Mesh(new BoxGeometry(0.6, 0.6, 0.02), painted({ color: '#222', roughness: 0.5 }))
    rim.position.z = -0.012
    const hand = new Mesh(new CircleGeometry(0.02, 4), new MeshBasicMaterial({ color: '#111' }))
    hand.scale.set(1, 10, 1)
    hand.position.y = 0.09
    const pivot = new Group()
    pivot.add(hand)
    g.add(rim, face, pivot)
    g.position.set(O.x + RX - 0.02, 2.25, O.z - 1.3)
    g.rotation.y = -Math.PI / 2
    return { g, pivot }
  }, [])
  const seam = useMemo(() => new Mesh(new CircleGeometry(1, 4), glow('#fff6e8')), [])
  const thread = useMemo(() => new Mesh(new SphereGeometry(1, 6, 4), glow('#ffd9a0')), [])
  const trig = useMemo(() => makeTriggers(), [])
  const T = useMemo(() => ({ a: new Vector3(), b: new Vector3(), c: new Vector3(), at: new Vector3(), face: new Vector3() }), [])

  useSceneFrame(r, (u) => {
    const p = trig.step(u)
    hemi([0.07, 0.09, 0.08], [0.04, 0.05, 0.04])
    // a tube close to the back wall rakes across it, so the faces in the latex throw shadows
    light(O.x, RH - 0.15, O.z - RZ + 0.5, 3.5, '#eaffef', 3)
    light(O.x - RX + 0.5, RH - 0.15, O.z, 3.5, '#eaffef', 2.2)
    // the tubes flicker (one of them dying)
    const fl = film.clock % 0.9 < 0.05 ? 0.3 : 1
    light(O.x - 0.6, RH - 0.2, O.z - 0.6, 6, '#eaffef', 3.5 * fl)
    light(O.x + 0.6, RH - 0.2, O.z - 0.6, 6, '#eaffef', 3)
    // the corridor outside the door window
    light(O.x + RX + 0.9, 2.2, O.z + 1.6, 1.4, '#ffe8c8', 2)
    // the walls breathe in (the room shrinks ~22% across the scene, and lets go at the end)
    const shrink = 1 - smoothstep(0, 4.6, u) * 0.22 + Math.sin(u * 3.1) * 0.01 + smoothstep(5.2, 6.5, u) * 0.22
    room.scale.set(shrink, 1, shrink)
    room.position.set(O.x, 0, O.z)
    // the writing crawls
    writing.offset.set(u * 0.05, u * 0.012)
    // faces press through the latex one after another, breathing against it, then sink back
    kBack.fill(0); kLeft.fill(0)
    FACES.forEach((_, i) => {
      const [wall, , , , t] = SPOTS[i]
      const k = smoothstep(t, t + 1.1, u) * (1 - smoothstep(4.9, 5.6, u)) * (0.9 + 0.1 * Math.sin(u * 7 + i * 2)) // pressing, easing, pressing (by scroll: the walls only rebuild when u moves)
      ;(wall ? kLeft : kBack)[walls.ids[i]] = k
      if (trig.crossed(p, u, t + 0.2)) audio.cue((['whisper0', 'whisper1', 'whisper2'] as const)[i % 3], { gain: 0.4, pan: wall ? -0.8 : (SPOTS[i][1] / RX) })
    })
    walls.back.press(kBack); walls.left.press(kLeft)

    // the shadow: lying flat on the floor ahead of us, pivoting up at the feet, reaching for the throat
    const rise = smoothstep(2.6, 3.4, u) * (1 - smoothstep(4.6, 5.3, u))
    const grip = smoothstep(3.3, 3.9, u) * (1 - smoothstep(4.5, 5.1, u))
    shadow.pivot.visible = u > -0.02 && u < r.length + 0.02 && (u < 2.6 || rise > 0.01)
    shadow.pivot.position.set(O.x + 0.15, 0.004, O.z - 0.05)
    // lying: the figure's up axis runs away from us along −z; standing: upright, facing us
    shadow.pivot.rotation.set(-Math.PI / 2 * (1 - rise), 0, 0)
    shadow.f.root.scale.z = 0.02 + rise * 0.28
    shadow.f.pose(FIG.stand, T.at.set(0, 0, 0), T.face.set(0, 0, 1))
    if (grip > 0) {
      // both hands to our throat (just under the camera), elbows out
      shadow.f.reach('l', camPoint(0.06, -0.2, -0.12, T.a), grip, camDir(1, -0.3, 0.3, T.c))
      shadow.f.reach('r', camPoint(-0.06, -0.2, -0.12, T.a), grip, camDir(-1, -0.3, 0.3, T.c))
    }
    fx.black += grip * 0.45
    fx.shake += grip * 0.006
    fx.ca += grip * 0.4
    if (trig.crossed(p, u, 3.4)) audio.cue('heart', { gain: 0.7 })
    if (trig.crossed(p, u, 3.9)) audio.cue('heart', { gain: 0.8, rate: 1.15 })
    if (trig.crossed(p, u, 4.3)) audio.cue('breath', { gain: 0.5, rate: 1.4 })
    // our hand comes up and closes on its wrist, then lets go as it sinks
    const hold = range(u, 3.45, 3.8) * (1 - smoothstep(4.7, 5.0, u))
    arm.root.visible = hold > 0.01 && u > -0.02
    if (arm.root.visible) {
      arm.setPose(POSES.grip)
      shadow.f.bonePos('hand_l', T.b)
      T.b.lerp(camPoint(0.2, -0.6, -0.3, T.a), 1 - hold)
      arm.place({ shoulder: camPoint(0.2, -0.32, 0.06, new Vector3()), wrist: T.b.add(camDir(0.3, -0.5, 0.4, T.a).multiplyScalar(0.06)), pole: camDir(0.9, -0.4, 0, new Vector3()), fingers: camDir(-0.6, 0.6, -0.4, new Vector3()), palm: camDir(-0.3, 0.2, -0.9, new Vector3()) })
    }
    // the work years: a clock spinning, headlights sweeping the ceiling
    clock.pivot.rotation.z = -u * 9
    const sweep = (u * 0.7) % 1
    light(O.x - RX + sweep * RX * 2, RH - 0.1, O.z - 1, 3, '#ffffff', 1.2 * Math.sin(sweep * Math.PI) * smoothstep(1.5, 2.5, u))
    // the seam opens (a tall thin diamond of light) and the thread hangs in it
    const open = smoothstep(5.3, 6.3, u)
    seam.visible = thread.visible = open > 0.001
    seam.scale.set(0.02 + open * 0.25, 1.4 * open + 0.01, 1)
    seam.position.set(O.x + 0.2, 1.5, O.z - RZ * shrink + 0.03)
    thread.scale.set(0.006, 0.9 * open + 0.01, 0.006)
    thread.position.set(O.x + 0.2, 1.5, O.z - RZ * shrink + 0.3)
    if (open > 0) light(O.x + 0.2, 1.5, O.z - RZ * shrink + 0.5, 4, '#fff1d8', 3 * open)
    if (trig.crossed(p, u, 5.3)) audio.cue('breath', { gain: 0.6, rate: 0.85 })
    // the nurse at the door window, never entering
    nurse.pose(FIG.stand, T.at.set(O.x + RX * shrink + 0.55, 0, O.z + 1.6), T.face.set(-1, 0, 0))
  })

  return (
    <SceneRoot range={r}>
      {/* everything inside the room group scales with the breathing walls */}
      <primitive object={room}>
        <primitive object={set} />
        <primitive object={walls.back.mesh} />
        <primitive object={walls.left.mesh} />
      </primitive>
      <primitive object={shadow.pivot} />
      <primitive object={nurse.root} />
      <primitive object={clock.g} />
      <primitive object={seam} />
      <primitive object={thread} />
      <primitive object={arm.root} />
    </SceneRoot>
  )
}

/** World point from room coordinates (the room's centre at floor level). */
const v = (x: number, y: number, z: number) => [O.x + x, y, O.z + z] as const

export const wardSpec: SceneSpec = {
  id: 'p3.ward',
  Component: Ward,
  camera: [
    { u: 0, pos: v(0.6, 1.6, 2.2), at: v(-0.6, 1.2, -2), fov: 60, cut: true, hand: 1.8 },
    { u: 1.5, pos: v(0.5, 1.6, 1.8), at: v(-0.6, 1.55, -2.6), fov: 60 },
    { u: 2.2, pos: v(-0.9, 1.75, 0.6), at: v(-2.4, 1.85, 0.1), fov: 50 },
    { u: 2.9, pos: v(0.2, 1.55, 1.3), at: v(0.1, 0.5, -0.8), fov: 58 },
    { u: 3.6, pos: v(0.15, 1.5, 1.15), at: v(0.15, 1.45, 0), fov: 56, roll: 0.04 },
    { u: 4.4, pos: v(0.15, 1.48, 1.15), at: v(0.15, 1.5, 0), fov: 54, roll: -0.05, tension: 0.8 },
    { u: 5.2, pos: v(0.2, 1.55, 1.1), at: v(0.4, 2.0, -2.5), fov: 60 },
    { u: 5.9, pos: v(0.2, 1.55, 0.6), at: v(0.2, 1.5, -2.8), fov: 52 },
    { u: 7, pos: v(0.2, 1.5, -1.6), at: v(0.2, 1.5, -3.5), fov: 48 },
  ],
  look: [
    { u: 0, veilBlack: 0.9, veilWhite: 0, exposure: 0.35, saturation: 0.8, contrast: 1.05, tint: [0.95, 1.05, 0.97], paint: 0.55, ink: 0.4, bloom: 0.8, vignette: 0.55, grain: 0.45, paper: 0.15, ca: 0.15 },
    { u: 0.4, veilBlack: 0 },
    { u: 3.6, ca: 0.6, saturation: 0.6 },
    { u: 5.2, ca: 0.1, saturation: 0.85 },
    { u: 6.6, veilWhite: 0.0 },
    { u: 7, veilWhite: 0.85 },
  ],
  fog: { color: '#1c241e', near: 4, far: 14 },
}
