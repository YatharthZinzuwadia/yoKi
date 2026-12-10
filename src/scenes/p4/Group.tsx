// 04.5 — The group · Kshitij (since 2020). A terrace at night: plastic chairs in a circle,
// string lights, a speaker, chai glasses, seven friends laughing. Kshitij is the centre —
// short, a huge afro, grinning. Then the same terrace decays in time-lapse: the light goes sick
// green, one by one the chairs empty, a chair is kicked over, and the camera circles behind the
// water tank and comes out onto an empty circle of chairs, one still rocking, a dead speaker.
// "Some of them left me. Some of them, I left. I'd do it again."
//
// (04.6, Shivi, lives in Shivi.tsx since 2026-12-11.)
//
// HOW: friends are live posed bodies (few); each has a "leave" time after which it is hidden,
// so the circle empties as u grows (and refills if you scroll back).
// v2 motion: every friend is an Animator sitting on a seated mocap clip with a real laugh layered
// over the upper body (four different CMU laughs, offset in time and mirrored, so nobody moves in
// unison), all of them glancing at Kshitij; as the light turns they fall quiet (chin in hand,
// eyes down).

import { useMemo } from 'react'
import { BoxGeometry, CatmullRomCurve3, Color, Group, Mesh, SphereGeometry, Vector3 } from 'three'
import { audio } from '../../audio/engine'
import type { SceneRange } from '../../content/film'
import { film } from '../../engine/director'
import { fx } from '../../engine/fx'
import { range, smoothstep } from '../../engine/math'
import { makeTriggers } from '../../engine/triggers'
import { buildFigure, useFigureSource } from '../../gl/parts/figure'
import { Animator, drive, seedOf, type MKey } from '../../gl/motion/animator'
import { useMotionLibrary } from '../../gl/motion/clips'
import { view } from '../../engine/anchors'
import { painted } from '../../gl/materials/painted'
import { makeDust } from '../../gl/parts/Dust'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { SceneSpec } from '../types'
import { glow, hemi, light, O4, skyMaterial, within } from '../kit'

// ── 04.5 the terrace ────────────────────────────────────────────────────────────────────
const OG = new Vector3(O4.x, 0, O4.z - 1000)
const SEATS = 8
/** When each friend leaves (scene-local u); index 0 is Kshitij (leaves last), 7 is ours. */
const LEAVE = [4.4, 3.2, 3.5, 3.8, 2.9, 4.0, 3.6, 99]

function chair(mat: Mesh['material']) {
  const g = new Group()
  const seat = new Mesh(new BoxGeometry(0.46, 0.04, 0.44), mat)
  seat.position.y = 0.44
  const back = new Mesh(new BoxGeometry(0.46, 0.46, 0.04), mat)
  back.position.set(0, 0.68, -0.2)
  back.rotation.x = -0.12
  g.add(seat, back)
  for (const [x, z] of [[-0.2, -0.19], [0.2, -0.19], [-0.2, 0.19], [0.2, 0.19]]) {
    const leg = new Mesh(new BoxGeometry(0.03, 0.44, 0.03), mat)
    leg.position.set(x, 0.22, z)
    g.add(leg)
  }
  return g
}

function Terrace({ range: r }: { range: SceneRange }) {
  const body = useFigureSource()
  const sky = useMemo(() => skyMaterial([0.01, 0.015, 0.04], [0.04, 0.05, 0.09], [0.16, 0.1, 0.08]), [])
  const plaster = useMemo(() => painted({ color: '#6a6660', roughness: 0.95, detail: [0.12, 2, 0.15, 0.12] }), [])
  const plastic = useMemo(() => painted({ color: '#e8e4da', roughness: 0.5 }), [])
  const tankM = useMemo(() => painted({ color: '#1a1a1c', roughness: 0.5 }), [])
  const tops = useMemo(() => ['#7a1f2a', '#2a4a7a', '#d8d4c8', '#3a5a3a', '#8a6a2a', '#111', '#5a2a6a'].map((c) => painted({ color: c, roughness: 0.85 })), [])
  const jeans = useMemo(() => painted({ color: '#1f2738', roughness: 0.85 }), [])
  const skin = useMemo(() => painted({ color: '#7a5240', roughness: 0.6, rim: [1, 0.8, 0.6, 0.35] }), [])
  // the circle: chairs and the friends on them (Kshitij short, round, with the afro)
  const circle = useMemo(() => {
    return Array.from({ length: SEATS }, (_, i) => {
      const a = (i / SEATS) * Math.PI * 2 + Math.PI / 2
      const pos = new Vector3(OG.x + Math.cos(a) * 2.2, 0, OG.z - 3 + Math.sin(a) * 2.2)
      const c = chair(plastic)
      c.position.copy(pos)
      c.lookAt(OG.x, 0, OG.z - 3)
      const kshitij = i === 0
      const f = i === 7 ? null : buildFigure(body, { material: skin, top: tops[i % tops.length], bottom: jeans, scale: kshitij ? 0.9 : 0.95 + (i % 3) * 0.03, hair: kshitij ? 'afro' : undefined })
      if (kshitij && f) f.root.scale.set(1.12, 1, 1.12)
      // each friend: laughing on a seated clip (a different laugh, mirrored on odd seats), then quiet
      const laughs = ['laugh_a', 'laugh_b', 'laugh_c', 'laugh_d']
      const mirror = i % 2 === 1
      const keys: MKey[] = [
        [0, { clip: 'sit_hang', loop: true, t0: i * 0.9, mirror, upper: { clip: laughs[i % 4], loop: true, t0: i * 1.7, mirror }, upperW: 0.8 }],
        [i === 0 ? 3.4 : 2.4 + (i % 3) * 0.15, { clip: i % 2 ? 'sit_chin' : 'sit_hang', loop: true, t0: i * 2.3, mirror }, 0.6],
      ]
      const anim = f ? new Animator(f, { seed: seedOf(i + 30), softness: 1.1 }) : null
      return { c, f, pos, a, keys, anim }
    })
  }, [body, plastic, skin, tops, jeans])
  useMotionLibrary()
  // Kshitij's head: where the others look while they laugh
  const kHead = useMemo(() => new Vector3(), [])
  // string lights: bulbs along a sagging curve over the circle
  const bulbs = useMemo(() => {
    const curve = new CatmullRomCurve3([new Vector3(OG.x - 5, 3.2, OG.z - 6), new Vector3(OG.x, 2.6, OG.z - 3), new Vector3(OG.x + 5, 3.2, OG.z)])
    const m = glow('#ffd27a')
    return Array.from({ length: 16 }, (_, i) => {
      const b = new Mesh(new SphereGeometry(0.04, 8, 6), m)
      b.position.copy(curve.getPoint(i / 15))
      return b
    })
  }, [])
  // ambience: night insects round the string lights
  const bugs = useMemo(() => makeDust({ count: 280, center: [OG.x, 2.8, OG.z - 3], size: [9, 1.4, 6], seed: 145, brightness: 1.8, pointSize: 1.1 }), [])
  const warm = useMemo(() => new Color('#ffd27a'), [])
  const sick = useMemo(() => new Color('#b5d99c'), [])
  const trig = useMemo(() => makeTriggers(), [])
  const tmp = useMemo(() => ({ at: new Vector3(), face: new Vector3(), c: new Color() }), [])

  useSceneFrame(r, (u) => {
    const p = trig.step(u)
    hemi([0.03, 0.035, 0.06], [0.02, 0.016, 0.012])
    // time-lapse: warm → sick green as the circle empties
    const decay = smoothstep(2.4, 4.6, u)
    tmp.c.copy(warm).lerp(sick, decay)
    const hex = '#' + tmp.c.getHexString()
    light(OG.x, 2.8, OG.z - 3, 7, hex, 3.2 * (1 - decay * 0.5))
    light(OG.x - 2, 1.0, OG.z - 3, 4, '#ff9f5a', 1.2 * (1 - decay))
    bulbs.forEach((b, i) => {
      b.visible = !(decay > 0.4 && i % 3 === 0) && !(decay > 0.8 && i % 2 === 0)
      // the string sways in the night wind (each bulb a little behind its neighbour)
      if (b.userData.y0 === undefined) b.userData.y0 = b.position.y
      b.position.y = b.userData.y0 + Math.sin(film.clock * 1.3 - i * 0.4) * 0.025 * Math.sin((i / 15) * Math.PI)
    })
    circle[0].f?.bonePos('head', kHead)
    circle.forEach((s, i) => {
      if (!s.f || !s.anim) return
      const here = u < LEAVE[i]
      s.f.root.visible = here
      if (!here) return
      // while they laugh they glance at Kshitij (he looks at us); then eyes drop
      s.anim.lookAt = i === 0 ? (view.camera ? view.camera.position : null) : kHead
      s.anim.lookWeight = (i === 0 ? 0.6 : 0.45 + 0.25 * Math.sin(film.clock * 0.7 + i)) * (1 - smoothstep(2.2, 2.8, u))
      drive(s.anim, s.keys, u, tmp.at.set(s.pos.x, 0.0, s.pos.z), tmp.face.set(OG.x - s.pos.x, 0, OG.z - 3 - s.pos.z).normalize(), i * 0.37)
      s.f.root.position.y += 0.02
    })
    // the chair kicked over, and the one still rocking at the end
    const kick = smoothstep(3.5, 3.7, u)
    circle[3].c.rotation.z = kick * 1.4
    circle[5].c.rotation.x = u > 4.8 ? Math.sin(u * 9) * 0.06 * (1 - range(u, 4.8, 7)) : 0
    if (trig.crossed(p, u, 3.55)) audio.cue('thud', { gain: 0.5, rate: 1.5 })
    if (trig.crossed(p, u, 3.0)) audio.cue('shout1', { gain: 0.3 })
    if (trig.crossed(p, u, 3.3)) audio.cue('shout2', { gain: 0.3 })
    fx.black += smoothstep(6.6, 7, u) * within(u, r.length)
  })

  return (
    <SceneRoot range={r}>
      <mesh position={[OG.x, 0, OG.z - 3]} material={sky} renderOrder={-10}>
        <sphereGeometry args={[200, 32, 16]} />
      </mesh>
      <mesh position={[OG.x, 0, OG.z - 3]} rotation-x={-Math.PI / 2} material={plaster} receiveShadow>
        <planeGeometry args={[14, 14]} />
      </mesh>
      {/* the parapet round the terrace, the water tank, the speaker */}
      {[[0, -10, 14, 0], [0, 4, 14, 0], [-7, -3, 14, Math.PI / 2], [7, -3, 14, Math.PI / 2]].map(([x, z, w, ry], i) => (
        <mesh key={i} position={[OG.x + x, 0.5, OG.z + z]} rotation-y={ry} material={plaster}>
          <boxGeometry args={[w, 1, 0.25]} />
        </mesh>
      ))}
      <mesh position={[OG.x - 4.5, 1.2, OG.z - 7]} material={tankM} castShadow>
        <cylinderGeometry args={[0.9, 0.9, 1.6, 24]} />
      </mesh>
      <mesh position={[OG.x + 0.2, 0.25, OG.z - 3]} material={tankM}>
        <boxGeometry args={[0.3, 0.5, 0.3]} />
      </mesh>
      {circle.map((s, i) => (
        <group key={i}>
          <primitive object={s.c} />
          {s.f && <primitive object={s.f.root} />}
        </group>
      ))}
      <primitive object={bugs} />
      {bulbs.map((b, i) => (
        <primitive key={`b${i}`} object={b} />
      ))}
    </SceneRoot>
  )
}

const vg = (x: number, y: number, z: number) => [OG.x + x, y, OG.z + z] as const

export const groupSpecs: SceneSpec[] = [
  {
    id: 'p4.group',
    Component: Terrace,
    camera: [
      { u: 0, pos: vg(0, 1.2, 1.6), at: vg(0, 0.9, -3), fov: 56, cut: true },
      { u: 2.0, pos: vg(-1.2, 1.25, 0.2), at: vg(0.5, 0.8, -3.5), fov: 54 },
      { u: 3.6, pos: vg(-3.6, 1.6, -3.5), at: vg(0, 0.9, -3), fov: 56 },
      // around behind the water tank (a hidden cut) and out onto the empty circle
      { u: 4.6, pos: vg(-5.6, 1.6, -7.8), at: vg(-4.5, 1.2, -7), fov: 56 },
      { u: 5.4, pos: vg(-3.2, 1.6, -7.4), at: vg(0, 0.6, -3), fov: 54 },
      { u: 7, pos: vg(-1.4, 1.6, -5.6), at: vg(0, 0.5, -3), fov: 50 },
    ],
    look: [
      { u: 0, veilBlack: 0.9, veilWhite: 0, exposure: 0.4, saturation: 1.1, contrast: 1.08, tint: [1.06, 0.98, 0.88], paint: 0.55, ink: 0.4, bloom: 1.0, vignette: 0.5, grain: 0.4, paper: 0.15, bloodLeft: 0.35 },
      { u: 0.5, veilBlack: 0 },
      { u: 3, saturation: 1.0 },
      { u: 4.6, saturation: 0.7, tint: [0.92, 1.05, 0.9] },
    ],
    fog: { color: '#0a0c10', near: 8, far: 40 },
  },

]

