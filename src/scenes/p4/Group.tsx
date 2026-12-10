// 04.5 — The group · Kshitij (since 2020). A terrace at night: plastic chairs in a circle,
// string lights, a speaker, chai glasses, seven friends laughing. Kshitij is the centre —
// short, a huge afro, grinning. Then the same terrace decays in time-lapse: the light goes sick
// green, one by one the chairs empty, a chair is kicked over, and the camera circles behind the
// water tank and comes out onto an empty circle of chairs, one still rocking, a dead speaker.
// "Some of them left me. Some of them, I left. I'd do it again."
//
// 04.6 — Shivi · the bite (now). Crimson and black: a small room lit by a red neon sign through
// the window. Her silhouette against the neon, hair to the shoulders, nails; she leans in and
// bites our left shoulder — the camera turns to look and the bite mark ignites in the corner
// sigil. Later, the same bed, she turned to the wall: "You're not a bad person. You're just
// misunderstood." Under the door, a line of sunlight. We walk toward it.
//
// HOW: friends are live posed bodies (few); each has a "leave" time after which it is hidden,
// so the circle empties as u grows (and refills if you scroll back).

import { Text } from '@react-three/drei'
import { useMemo } from 'react'
import { BoxGeometry, CatmullRomCurve3, Color, Group, Mesh, SphereGeometry, Vector3 } from 'three'
import { audio } from '../../audio/engine'
import type { SceneRange } from '../../content/film'
import { fx } from '../../engine/fx'
import { range, smoothstep } from '../../engine/math'
import { makeTriggers } from '../../engine/triggers'
import { buildFigure, useFigureSource } from '../../gl/parts/figure'
import { painted } from '../../gl/materials/painted'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { SceneSpec } from '../types'
import { FONT, glow, hemi, light, O4, silhouette, skyMaterial, within } from '../kit'
import { P } from '../poses'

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
      return { c, f, pos, a }
    })
  }, [body, plastic, skin, tops, jeans])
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
    bulbs.forEach((b, i) => (b.visible = !(decay > 0.4 && i % 3 === 0) && !(decay > 0.8 && i % 2 === 0)))
    circle.forEach((s, i) => {
      if (!s.f) return
      const here = u < LEAVE[i]
      s.f.root.visible = here
      if (!here) return
      const laughing = u < 2.4 || i === 0
      const pose = i === 0 ? (u < 2.4 ? P.sitLaugh : { ...P.sitChair, neck_01: [0, 0.55, 0.85] as const }) : laughing ? P.sitLaugh : P.sitChair
      s.f.pose(pose, tmp.at.set(s.pos.x, 0.0, s.pos.z), tmp.face.set(OG.x - s.pos.x, 0, OG.z - 3 - s.pos.z).normalize())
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
      {bulbs.map((b, i) => (
        <primitive key={`b${i}`} object={b} />
      ))}
    </SceneRoot>
  )
}

// ── 04.6 Shivi ──────────────────────────────────────────────────────────────────────────
const OH = new Vector3(O4.x, 0, O4.z - 1200)

function Shivi({ range: r }: { range: SceneRange }) {
  const body = useFigureSource()
  const her = useMemo(() => buildFigure(body, { material: silhouette('#0b0b0b', [1, 0.18, 0.3, 1.2]), top: silhouette('#050505', [1, 0.18, 0.3, 1.2]), scale: 0.96, hair: 'bob', dress: 'short' }), [body])
  const wall = useMemo(() => painted({ color: '#2a0a12', roughness: 0.9 }), [])
  const sheet = useMemo(() => painted({ color: '#3a1018', roughness: 0.95 }), [])
  const trig = useMemo(() => makeTriggers(), [])
  const tmp = useMemo(() => ({ at: new Vector3(), face: new Vector3() }), [])

  useSceneFrame(r, (u) => {
    const p = trig.step(u)
    hemi([0.04, 0.005, 0.01], [0.01, 0.0, 0.004])
    // the neon through the window (buzzing), and a low red bounce
    const buzz = 0.85 + 0.15 * Math.sin(u * 60) * Math.sin(u * 7)
    light(OH.x + 1.6, 1.8, OH.z - 2.4, 6, '#ff2e4d', 4.5 * buzz)
    light(OH.x - 1, 0.6, OH.z - 1, 3, '#b0002a', 1.2)
    // she sits on the bed, leans in (the bite), then lies turned toward the wall
    const leaning = smoothstep(1.4, 2.2, u) * (1 - smoothstep(2.9, 3.3, u))
    const lying = smoothstep(3.3, 3.8, u)
    const sit = { ...P.sitChair, neck_01: [0.3, 0.8, 0.5] as const, spine_03: [0.15, 1, 0.3 * leaning] as const }
    her.pose(lying > 0.5 ? P.curled : sit, tmp.at.set(OH.x + 0.2 - leaning * 0.35, lying > 0.5 ? 0.5 : 0.5, OH.z - 1.4 + leaning * 0.5), tmp.face.set(lying > 0.5 ? 1 : -0.6, 0, lying > 0.5 ? 0 : 1))
    if (lying > 0.5) {
      her.root.rotation.z = Math.PI / 2
      her.root.position.y = 0.72
    } else her.root.rotation.z = 0
    // the bite: a jolt and a red flash on the left
    const bite = smoothstep(2.25, 2.35, u) * (1 - smoothstep(2.4, 2.9, u))
    fx.blood += bite * 0.4
    fx.shake += bite * 0.01
    if (trig.crossed(p, u, 2.3)) audio.cue('breath', { gain: 0.5, rate: 1.3 })
    // the sun under the door at the end
    const sunK = smoothstep(4.8, 6, u)
    if (sunK > 0) light(OH.x - 1.7, 0.2, OH.z + 0.2, 3, '#fff1c8', 4 * sunK)
    fx.flash += smoothstep(5.6, 6, u) * 0.9 * within(u, r.length)
  })

  return (
    <SceneRoot range={r}>
      <mesh position={[OH.x, 0, OH.z - 1]} rotation-x={-Math.PI / 2} material={wall}>
        <planeGeometry args={[5, 5]} />
      </mesh>
      <mesh position={[OH.x, 1.5, OH.z - 3]} material={wall}>
        <planeGeometry args={[5, 3]} />
      </mesh>
      <mesh position={[OH.x + 2.2, 1.5, OH.z - 1]} rotation-y={-Math.PI / 2} material={wall}>
        <planeGeometry args={[5, 3]} />
      </mesh>
      <mesh position={[OH.x - 2.2, 1.5, OH.z - 1]} rotation-y={Math.PI / 2} material={wall}>
        <planeGeometry args={[5, 3]} />
      </mesh>
      {/* the window with the neon sign beyond it */}
      <mesh position={[OH.x + 1.6, 1.7, OH.z - 2.97]} material={glow('#ff2e4d', 0.35)}>
        <planeGeometry args={[1.2, 1.1]} />
      </mesh>
      <Text font={FONT.serifItalic} fontSize={0.22} color="#ff4d6a" position={[OH.x + 1.6, 1.75, OH.z - 2.95]} anchorX="center" anchorY="middle">
        {'open late'}
      </Text>
      <mesh position={[OH.x + 0.1, 0.25, OH.z - 1.5]} material={sheet}>
        <boxGeometry args={[1.5, 0.5, 2]} />
      </mesh>
      {/* the door, and the line of sun under it */}
      <mesh position={[OH.x - 2.18, 1.05, OH.z + 0.2]} rotation-y={Math.PI / 2} material={painted({ color: '#140508', roughness: 0.6 })}>
        <boxGeometry args={[0.9, 2.1, 0.05]} />
      </mesh>
      <mesh position={[OH.x - 2.15, 0.015, OH.z + 0.2]} rotation-y={Math.PI / 2} material={glow('#fff1c8')}>
        <boxGeometry args={[0.9, 0.02, 0.03]} />
      </mesh>
      <primitive object={her.root} />
    </SceneRoot>
  )
}

const vg = (x: number, y: number, z: number) => [OG.x + x, y, OG.z + z] as const
const vh = (x: number, y: number, z: number) => [OH.x + x, y, OH.z + z] as const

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
  {
    id: 'p4.shivi',
    Component: Shivi,
    camera: [
      { u: 0, pos: vh(-1.2, 1.5, 0.8), at: vh(0.3, 1.0, -1.6), fov: 54, cut: true },
      { u: 1.8, pos: vh(-0.6, 1.35, -0.4), at: vh(0.2, 1.0, -1.4), fov: 50 },
      // the bite: the camera turns down and left to look at its own shoulder
      { u: 2.35, pos: vh(-0.6, 1.35, -0.4), at: vh(-1.6, 0.9, -0.2), fov: 50, tension: 0.6 },
      { u: 3.4, pos: vh(-0.8, 1.2, -0.2), at: vh(0.3, 0.7, -1.5), fov: 50 },
      { u: 5.0, pos: vh(-1.0, 1.3, -0.2), at: vh(-2.0, 0.2, 0.2), fov: 54 },
      { u: 6, pos: vh(-1.6, 1.4, 0.1), at: vh(-2.2, 0.3, 0.2), fov: 50 },
    ],
    look: [
      { u: 0, veilBlack: 0.9, exposure: 0.35, saturation: 1.25, contrast: 1.18, tint: [1.12, 0.86, 0.9], paint: 0.5, ink: 0.4, bloom: 1.3, vignette: 0.6, grain: 0.45, paper: 0.1, bloodLeft: 0.35 },
      { u: 0.5, veilBlack: 0 },
    ],
    fog: { color: '#12040a', near: 3, far: 14 },
  },
]

