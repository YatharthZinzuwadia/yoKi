// 03.3 — The one people call (Sankat Mochan). A stairwell landing at 3 a.m.: phones light up all
// over the stairs, buzzing, and the one in our hand keeps filling: "bro pick up", "come NOW".
// Then three doors, each a crisis we walk into: a friend on a bathroom floor (we crouch, our hand
// on his back); two men at each other in a doorway (we step between, palm out, and the raised hand
// comes down); two groups squared up in a parking lot under one sodium lamp (we walk into the gap).
//
// HOW: the building is one SetKit. People are the real cast on mocap and hand-made poses through
// the animator; our hand is the POV arm placed on the people it touches (their bones, live).

import { useMemo } from 'react'
import { Group, Mesh, PlaneGeometry, Vector3, type InstancedMesh } from 'three'
import { audio } from '../../audio/engine'
import type { SceneRange } from '../../content/film'
import { view } from '../../engine/anchors'
import { film } from '../../engine/director'
import { fx } from '../../engine/fx'
import { range, rng, smoothstep } from '../../engine/math'
import { makeTriggers } from '../../engine/triggers'
import { painted } from '../../gl/materials/painted'
import { Animator, drive, overlay, seedOf, type MKey } from '../../gl/motion/animator'
import { useMotionLibrary } from '../../gl/motion/clips'
import { mixPose, newPose, POSES, preloadArms, useArm } from '../../gl/parts/arm'
import { preloadCast, useCastBuilder, type CastName } from '../../gl/parts/cast'
import { makeContacts } from '../../gl/parts/contact'
import { FIG } from '../../gl/parts/figure'
import { bx, cy, makeSet, rb } from '../../gl/parts/setkit'
import { buildCar, buildPole, street } from '../../gl/parts/street'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { SceneSpec } from '../types'
import { phoneScreen } from '../draw'
import { camDir, camPoint, canvasTex, glow, hemi, instanced, light, O3, setInstance, sun, within, type Placement } from '../kit'
import { P } from '../poses'

preloadArms(['adult'])
preloadCast(['lad', 'brute', 'kshitij', 'man_jacket', 'man_shirt', 'vendor', 'dharmesh'])

const O = new Vector3(O3.x, 0, O3.z - 400)
const MESSAGES = [
  ['bro pick up', 'where are you', 'call me'],
  ['she left me', 'i can’t do this', 'are you awake'],
  ['they’re outside', 'come NOW', 'bring someone'],
  ['papa hospital mein', 'please call', 'missed call (4)'],
  ['bhai ek kaam hai', 'urgent', 'missed call (2)'],
  ['you up?', 'need you', 'where r u'],
]
/** Who is where: the friend on the floor, the doorway, the two groups. */
const PEOPLE: { who: CastName; dye?: Record<string, string>; at: [number, number]; face: [number, number]; keys: MKey[] }[] = [
  { who: 'lad', dye: { top: '#4a5a6a' }, at: [-3.0, -7.5], face: [-1, -0.25], keys: [[0, { clip: 'sit_ground', loop: true, t0: 2, upper: FIG.sitHeadDown, upperW: 0.7 }]] },
  { who: 'man_shirt', at: [3.6, -12.4], face: [-0.2, -1], keys: [[0, { clip: 'idle_weight', loop: true, upper: { clip: 'argue', loop: true, t0: 2 } }]] },
  { who: 'vendor', at: [3.5, -14.0], face: [0.2, 1], keys: [[0, FIG.plead]] },
  { who: 'lad', at: [-2.0, -27.2], face: [1, 0.05], keys: [[0, P.guard]] },
  { who: 'brute', at: [-2.6, -26.2], face: [1, -0.2], keys: [[0, FIG.hipsFists]] },
  { who: 'kshitij', at: [-2.9, -28.1], face: [1, 0.3], keys: [[0, { clip: 'wait_man', loop: true }]] },
  { who: 'man_jacket', at: [2.0, -27.0], face: [-1, 0.0], keys: [[0, P.guard]] },
  { who: 'dharmesh', dye: { top: '#3a3a42' }, at: [2.6, -28.0], face: [-1, 0.3], keys: [[0, FIG.hipsFists]] },
  { who: 'brute', dye: { top: '#8a2a1e' }, at: [2.8, -26.1], face: [-1, -0.2], keys: [[0, { clip: 'box_guard', loop: true }]] },
]

function Calls({ range: r }: { range: SceneRange }) {
  useMotionLibrary()
  const make = useCastBuilder(['lad', 'brute', 'kshitij', 'man_jacket', 'man_shirt', 'vendor', 'dharmesh'])
  const people = useMemo(() => PEOPLE.map((q, i) => { const fig = make(q.who, { dye: q.dye, seed: i + 30 }); fig.allFours = i === 0; return Object.assign(new Animator(fig, { seed: seedOf(i + 90), breath: i === 0 ? 2.6 : 1.4 }), { fig }) }), [make])
  const arm = useArm('adult', { sleeve: '#141416' })
  const trig = useMemo(() => makeTriggers(), [])
  const screens = useMemo(() => MESSAGES.map((m, k) => canvasTex(160, 300, (c, w, h) => phoneScreen(c, w, h, m, 60 + k))), [])

  // ── the building: landing and stairs, the corridor, the bathroom, the room, the lot ─────
  const set = useMemo(() => {
    const s = makeSet(), m = street()
    const W = m.walls[3]
    const tiles = painted({ color: '#d0d8d4', roughness: 0.15, spec: 1.6, map: canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#e4ece8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#7a8a84'; c.lineWidth = 3; for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32, h); c.moveTo(0, i * 32); c.lineTo(w, i * 32); c.stroke() } }) })
    ;(tiles.map!).wrapS = (tiles.map!).wrapT = 1000
    ;(tiles.map!).repeat.set(3, 3)
    // the landing floor, the corridor floor, its walls (with door gaps) and the ceiling
    s.put(bx(5, 0.1, 30), m.concrete, [O.x, -0.05, O.z - 10])
    s.put(bx(5, 0.1, 30), m.concrete, [O.x, 3.05, O.z - 10])
    const gaps = (side: number, doors: number[]) => {
      let z = 3
      for (const d of [...doors, -23]) { const len = z - (d + 0.55); if (len > 0) s.put(bx(0.15, 3, len), W, [O.x + side * 1.25, 1.5, O.z + z - len / 2]); s.put(bx(0.15, 0.9, 1.1), W, [O.x + side * 1.25, 2.55, O.z + d]); z = d - 0.55 }
    }
    gaps(-1, [-7.2]); gaps(1, [-13.2])
    s.put(bx(2.5, 3, 0.15), W, [O.x, 1.5, O.z + 3])
    // the stairs going up on the left of the landing, a steel railing, a tube light
    for (let i = 0; i < 9; i++) { s.put(rb(1.0, 0.17, 0.3, 0.01), m.concrete, [O.x - 0.65, 0.085 + i * 0.17, O.z + 1.3 - i * 0.28]); s.put(bx(1.0, 0.17 * (i + 1), 0.3), m.concrete, [O.x - 0.65, 0.085 * (i + 1), O.z + 1.3 - i * 0.28]) }
    for (let i = 0; i < 9; i += 2) s.bar([O.x - 0.13, 0.17 * i + 0.2, O.z + 1.3 - i * 0.28], [O.x - 0.13, 0.17 * i + 1.1, O.z + 1.3 - i * 0.28], 0.012, m.iron)
    s.bar([O.x - 0.13, 1.1, O.z + 1.3], [O.x - 0.13, 2.46, O.z - 1.0], 0.02, m.iron)
    s.put(cy(0.02, 0.02, 1.2, 8), m.tube, [O.x + 1.1, 2.6, O.z - 1], [Math.PI / 2, 0, 0])
    // electricity board, a calendar, a rack of chappals by a door
    s.put(rb(0.4, 0.55, 0.08), m.iron, [O.x + 1.15, 1.7, O.z - 4.5]); for (let i = 0; i < 5; i++) s.put(rb(0.26, 0.04, 0.02), m.black, [O.x + 1.12, 1.55 + i * 0.07, O.z - 4.5])
    for (let i = 0; i < 6; i++) s.put(rb(0.1, 0.02, 0.26, 0.008), m.plastic[i % 4], [O.x + 1.0 - (i % 2) * 0.12, 0.01 + Math.floor(i / 2) * 0.004, O.z - 9.5 + Math.floor(i / 2) * 0.3])
    // the bathroom: tiles, a basin, a mirror, a bucket and mug, a tap dripping
    s.put(bx(3.2, 0.06, 2.6), tiles, [O.x - 2.9, 0.0, O.z - 7.2]); s.put(bx(0.1, 3, 2.6), tiles, [O.x - 4.5, 1.5, O.z - 7.2])
    for (const z of [-8.5, -5.9]) s.put(bx(3.2, 3, 0.1), tiles, [O.x - 2.9, 1.5, O.z + z])
    s.put(rb(0.5, 0.16, 0.4, 0.06), m.white, [O.x - 4.2, 0.85, O.z - 6.4]); s.put(rb(0.03, 0.8, 0.05), m.steel, [O.x - 4.2, 0.45, O.z - 6.4])
    s.put(bx(0.02, 0.6, 0.45), painted({ color: '#8a96a0', roughness: 0.02, spec: 3 }), [O.x - 4.43, 1.55, O.z - 6.4])
    s.put(cy(0.2, 0.16, 0.36, 20, true), m.plastic[1], [O.x - 3.9, 0.18, O.z - 8.0]); s.put(cy(0.07, 0.06, 0.12, 14), m.plastic[3], [O.x - 3.5, 0.06, O.z - 8.1])
    s.put(cy(0.015, 0.015, 0.12), m.steel, [O.x - 4.35, 1.0, O.z - 6.4], [0, 0, Math.PI / 2]); s.put(cy(0.02, 0.02, 1.1, 8), m.tube, [O.x - 2.9, 2.85, O.z - 7.2], [Math.PI / 2, 0, 0])
    // the room behind door 2: a door frame, a sofa, a TV, a calendar, a ceiling fan
    s.put(bx(3.6, 0.06, 3.4), painted({ color: '#a8988a', roughness: 0.4, spec: 0.8 }), [O.x + 3.0, 0, O.z - 13.2])
    s.put(bx(0.1, 3, 3.4), m.walls[2], [O.x + 4.8, 1.5, O.z - 13.2]); for (const z of [-14.9, -11.5]) s.put(bx(3.6, 3, 0.1), m.walls[2], [O.x + 3.0, 1.5, O.z + z])
    s.put(rb(0.9, 0.45, 2, 0.08), painted({ color: '#6a3a2a', roughness: 0.8 }), [O.x + 4.3, 0.3, O.z - 13.2]); s.put(rb(0.2, 0.5, 2, 0.06), painted({ color: '#6a3a2a', roughness: 0.8 }), [O.x + 4.7, 0.7, O.z - 13.2])
    s.put(rb(0.06, 0.5, 0.86), m.black, [O.x + 4.72, 1.7, O.z - 12.0]); s.put(bx(0.02, 0.6, 0.4), m.white, [O.x + 4.74, 1.8, O.z - 14.2])
    s.put(cy(0.02, 0.02, 0.4), m.iron, [O.x + 3.0, 2.8, O.z - 13.2]); for (let i = 0; i < 3; i++) s.put(rb(0.6, 0.01, 0.12), m.white, [O.x + 3.0 + Math.cos(i * 2.09) * 0.35, 2.6, O.z - 13.2 + Math.sin(i * 2.09) * 0.35], [0, -i * 2.09, 0])
    // the lot outside the end of the corridor: asphalt, painted bays, parked cars, one lamp
    s.put(bx(40, 0.1, 30), m.road, [O.x, -0.05, O.z - 35])
    for (let i = -5; i <= 5; i++) s.put(bx(0.08, 0.01, 4.6), m.white, [O.x + i * 2.6, 0.005, O.z - 36])
    ;[[-6.5, 0, 0], [-3.9, 3, 0], [3.9, 1, 0], [6.5, 2, Math.PI]].forEach(([x, c, ry]) => s.at([O.x + x, 0, O.z - 36], ry, () => buildCar(s, c)))
    s.at([O.x - 4.6, 0, O.z - 26.5], 0, () => buildPole(s, 1))
    // the corridor's end: an open door frame into the night
    s.put(bx(0.3, 3, 0.15), W, [O.x - 1.1, 1.5, O.z - 23]); s.put(bx(0.3, 3, 0.15), W, [O.x + 1.1, 1.5, O.z - 23]); s.put(bx(2.5, 0.5, 0.15), W, [O.x, 2.75, O.z - 23])
    return s.build()
  }, [])

  // ── phones: on the steps, the floor, the window ledge; each buzzes in turn ──────────────
  const phones = useMemo(() => {
    const rr = rng(51), body = painted({ color: '#141416', roughness: 0.25, spec: 1.6 })
    const spots: Placement[] = Array.from({ length: 30 }, (_, i) => {
      const step = Math.floor(rr() * 9)
      return i < 18 ? { p: [O.x - 0.65 + (rr() - 0.5) * 0.8, 0.175 + step * 0.17, O.z + 1.32 - step * 0.28 + (rr() - 0.5) * 0.1], r: [-Math.PI / 2, 0, rr() * 6] } : { p: [O.x + (rr() - 0.2) * 1.8, 0.012, O.z + 1.8 - rr() * 5], r: [-Math.PI / 2, 0, rr() * 6] }
    })
    const g = new Group()
    const bodies = instanced(new PlaneGeometry(0.085, 0.165), body, spots.map((s) => ({ ...s, p: [s.p[0], s.p[1] - 0.004, s.p[2]] })))
    const lit = screens.map((t, k) => { const m = glow('#ffffff'); m.map = t; return instanced(new PlaneGeometry(0.075, 0.15), m, spots.filter((_, i) => i % 6 === k)) })
    g.add(bodies, ...lit)
    return { g, lit, spots }
  }, [screens])
  const myPhone = useMemo(() => {
    const g = new Group(), b = new Mesh(new PlaneGeometry(0.075, 0.155), painted({ color: '#101012', roughness: 0.3, spec: 1.5, side: 2 }))
    const scr = new Mesh(new PlaneGeometry(0.068, 0.142), glow('#ffffff')); (scr.material as { map: unknown }).map = screens[2]; scr.position.z = 0.002
    g.add(b, scr)
    return g
  }, [screens])
  const contacts = useMemo(() => makeContacts(40), [])
  const T = useMemo(() => ({ at: new Vector3(), face: new Vector3(), a: new Vector3(), b: new Vector3(), pose: newPose() }), [])

  useSceneFrame(r, (u) => {
    const p = trig.step(u)
    hemi([0.07, 0.08, 0.11], [0.05, 0.04, 0.035])
    const flick = film.clock % 2.3 < 0.06 ? 0.3 : 1
    light(O.x + 1, 2.5, O.z - 1, 6, '#dfefff', 4 * flick)
    light(O.x, 2.6, O.z - 9, 6, '#dfefff', 2.2)
    light(O.x - 2.9, 2.6, O.z - 7.2, 5, '#e8f4ff', 5)
    light(O.x + 3.0, 2.4, O.z - 13.2, 5, '#ffd8a0', 5)
    light(O.x - 3.1, 5.8, O.z - 26.5, 18, '#ffa858', 22)
    light(O.x, 1.7, O.z - 24, 4, '#ffa858', 2)
    sun([0.15, 1, 0.3], [1, 0.62, 0.32], 1.6, T.a.set(O.x, 0, O.z - 27))

    // the phones light up in turns; each burst jitters them and throws blue on the stairs
    phones.lit.forEach((im, k) => {
      const on = Math.sin(film.clock * 3 + k * 1.7) > 0.2 || u < 0.3
      ;(im as InstancedMesh).visible = on
      if (on) light(O.x - 0.6 + k * 0.3, 0.8, O.z, 2.2, '#8fb0ff', 0.8)
    })
    phones.spots.forEach((s, i) => { if (i % 3 === 0) setInstance(phones.lit[i % 6] as InstancedMesh, Math.floor(i / 6), { p: [s.p[0] + Math.sin(film.clock * 90 + i) * 0.003, s.p[1], s.p[2]], r: s.r }) })
    if (trig.crossed(p, u, 0.3) || trig.crossed(p, u, 0.9) || trig.crossed(p, u, 1.5)) audio.cue('buzz', { gain: 0.4, pan: (u % 1) - 0.5 })

    // the people
    const freeze = smoothstep(4.0, 4.3, u)
    contacts.begin()
    people.forEach((a, i) => {
      const q = PEOPLE[i]
      a.lookAt = view.camera?.position ?? null
      a.lookWeight = i === 0 ? smoothstep(2.6, 3.0, u) * 0.6 : i < 3 ? freeze : smoothstep(4.9, 5.4, u)
      drive(a, q.keys, u, T.at.set(O.x + q.at[0], 0, O.z + q.at[1]), T.face.set(q.face[0], 0, q.face[1]), i * 0.9, (m) => {
        // the man in the doorway has his hand up over the old man until we are between them
        if (i === 1) overlay(m, FIG.accuse, 0.8 * (1 - freeze))
      })
      contacts.body(a.fig, 0)
    })
    contacts.end()

    // our hand: the phone at the landing; his back on the bathroom floor; palm out in the doorway;
    // then, in the gap between the two groups, open at our side
    const phone = 1 - smoothstep(1.3, 1.7, u), back = range(u, 2.3, 2.6) * (1 - smoothstep(3.1, 3.35, u)), stop = range(u, 3.85, 4.15) * (1 - smoothstep(4.55, 4.8, u)), gap = smoothstep(5.1, 5.5, u)
    myPhone.visible = phone > 0.01 && u > -0.02
    arm.root.visible = (phone > 0.01 || back > 0.01 || stop > 0.01 || gap > 0.01) && u > -0.02
    if (arm.root.visible) {
      if (phone > 0.01) {
        arm.setPose(POSES.grip)
        const w = camPoint(0.05, -0.17 - (1 - phone) * 0.4, -0.36, T.a)
        arm.place({ shoulder: camPoint(0.2, -0.32, 0.08, new Vector3()), wrist: w, pole: camDir(0.8, -0.6, 0, new Vector3()), fingers: camDir(-0.7, 0.6, -0.2, new Vector3()), palm: camDir(-0.2, 0.5, 0.85, new Vector3()) })
        myPhone.position.copy(arm.bones.middle_01_r.getWorldPosition(T.b)).add(camDir(-0.02, 0.4, 0.9, T.a).multiplyScalar(0.025))
        myPhone.quaternion.copy(view.camera!.quaternion)
        myPhone.rotateX(0.35)
      } else if (back > 0.01) {
        // his back, between the shoulder blades; the hand settles and rides his breathing
        mixPose(POSES.relaxed, POSES.open, back, T.pose)
        arm.setPose(T.pose)
        people[0].fig.bonePos('spine_03', T.b)
        T.b.y += 0.06
        T.b.lerp(camPoint(0.15, -0.5, -0.2, T.a), 1 - back)
        arm.place({ shoulder: camPoint(0.2, -0.3, 0.06, new Vector3()), wrist: T.b.add(camDir(0, 0.1, 0.25, T.a).multiplyScalar(0.12)), pole: camDir(0.8, -0.5, 0, new Vector3()), fingers: camDir(-0.2, -0.3, -1, new Vector3()), palm: camDir(0, -0.9, -0.3, new Vector3()) })
      } else if (stop > 0.01) {
        arm.setPose(POSES.open)
        arm.place({ shoulder: camPoint(0.2, -0.3, 0.06, new Vector3()), wrist: camPoint(0.22, -0.12 - (1 - stop) * 0.4, -0.46, T.a), pole: camDir(0.8, -0.6, 0, new Vector3()), fingers: camDir(0.1, 1, -0.2, new Vector3()), palm: camDir(0.2, 0, -1, new Vector3()) })
      } else {
        arm.setPose(POSES.open)
        arm.place({ shoulder: camPoint(0.2, -0.3, 0.06, new Vector3()), wrist: camPoint(0.42, -0.42 + gap * 0.1, -0.3, T.a), pole: camDir(0.8, -0.6, 0, new Vector3()), fingers: camDir(0.7, -0.4, -0.6, new Vector3()), palm: camDir(0.6, 0, -0.8, new Vector3()) })
      }
    }
    if (trig.crossed(p, u, 3.6)) audio.cue('shout0', { gain: 0.4, pan: 0.5 })
    if (trig.crossed(p, u, 3.85)) audio.cue('shout2', { gain: 0.35, pan: 0.5 })
    if (trig.crossed(p, u, 2.2)) audio.cue('breath', { gain: 0.25, rate: 1.3, pan: -0.4 })
    fx.black += smoothstep(5.6, 6, u) * within(u, r.length)
  })

  return (
    <SceneRoot range={r}>
      <primitive object={set} />
      <primitive object={phones.g} />
      {people.map((a, i) => <primitive key={i} object={a.fig.root} />)}
      <primitive object={contacts.mesh} />
      <primitive object={arm.root} />
      <primitive object={myPhone} />
    </SceneRoot>
  )
}

const v = (x: number, y: number, z: number) => [O.x + x, y, O.z + z] as const

export const callsSpec: SceneSpec = {
  id: 'p3.calls',
  Component: Calls,
  camera: [
    { u: 0, pos: v(0.3, 1.62, 2.2), at: v(-0.5, 0.7, -0.5), fov: 55, cut: true },
    { u: 1.2, pos: v(0.2, 1.6, 0.2), at: v(0, 1.5, -5), fov: 52 },
    { u: 2.0, pos: v(-0.5, 1.55, -6.6), at: v(-2.7, 0.6, -7.3), fov: 54 },
    { u: 2.6, pos: v(-2.4, 0.95, -7.2), at: v(-3.1, 0.42, -7.55), fov: 60, tension: 0.6 },
    { u: 3.1, pos: v(-2.38, 0.97, -7.18), at: v(-3.1, 0.45, -7.55), fov: 60, tension: 1 },
    { u: 3.7, pos: v(0.55, 1.62, -12.7), at: v(3.2, 1.5, -13.3), fov: 54 },
    { u: 4.3, pos: v(2.2, 1.62, -12.9), at: v(3.9, 1.55, -13.3), fov: 56, tension: 0.6 },
    { u: 5.0, pos: v(0.1, 1.65, -20.5), at: v(0, 1.3, -27), fov: 54 },
    { u: 6, pos: v(0, 1.66, -25.8), at: v(0.2, 1.3, -30), fov: 56 },
  ],
  look: [
    { u: 0, veilBlack: 0.95, exposure: 0.45, saturation: 1.0, contrast: 1.12, tint: [0.97, 0.99, 1.05], paint: 0.45, ink: 0.4, bloom: 1.1, vignette: 0.55, grain: 0.4, paper: 0.1 },
    { u: 0.4, veilBlack: 0 },
  ],
  fog: { color: '#0a0c12', near: 24, far: 70 },
}
