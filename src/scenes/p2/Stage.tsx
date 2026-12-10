// 02.4 — The stage. A black box, one spotlight and a warm magenta gel. Dharmesh, a fluid
// silhouette, dances and we move with him (the camera sways and pivots on his beat). On one
// held beat he freezes as Nataraja — one leg lifted across, one arm sweeping — then dances on.
// Words from the other stages drift up out of the dark like dust: spelling-bee words, the
// opening of a motion. At the back, a dance-class mirror line of kids copies his every move
// (he taught them). His last sweep leaves an arc of light hanging in the air: it becomes a cable.
//
// HOW: one live, posed body (gl/parts/figure.ts) blended between dance keys; the kids are four
// smaller copies given the same pose a beat late. The spotlight is a soft additive cone.

import { Text } from '@react-three/drei'
import { useMemo } from 'react'
import { AdditiveBlending, CatmullRomCurve3, ConeGeometry, Mesh, MeshBasicMaterial, TubeGeometry, Vector3 } from 'three'
import { audio } from '../../audio/engine'
import type { SceneRange } from '../../content/film'
import { fx } from '../../engine/fx'
import { smoothstep } from '../../engine/math'
import { makeTriggers } from '../../engine/triggers'
import { buildFigure, FIG, mixFigure, poseAt, useFigureSource, type FigurePose } from '../../gl/parts/figure'
import { painted } from '../../gl/materials/painted'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { SceneSpec } from '../types'
import { FONT, hemi, light, O2, silhouette, within } from '../kit'

const O = new Vector3(O2.x, 0, O2.z - 760)

type D = readonly [number, number, number]
const LEGS = (r: [D, D, D], l: [D, D, D]): FigurePose => ({ thigh_r: r[0], calf_r: r[1], foot_r: r[2], thigh_l: l[0], calf_l: l[1], foot_l: l[2] })
const BENT: FigurePose = LEGS([[-0.15, -1, 0.25], [-0.05, -1, -0.2], [0, -0.3, 1]], [[0.15, -1, 0.25], [0.05, -1, -0.2], [0, -0.3, 1]])

/** The dance, in the figure's own frame (+Z facing, −X its right). */
const DANCE: Record<string, FigurePose> = {
  open: { ...FIG.stand, ...BENT, upperarm_r: [-1, 0.25, 0.1], lowerarm_r: [-0.9, 0.5, 0.3], hand_r: [-0.6, 0.6, 0.4], upperarm_l: [1, 0.25, 0.1], lowerarm_l: [0.9, 0.5, 0.3], hand_l: [0.6, 0.6, 0.4], spine_03: [0, 1, -0.05] },
  reach: { ...FIG.stand, ...BENT, upperarm_r: [-0.3, 1, 0.2], lowerarm_r: [-0.1, 1, 0.3], hand_r: [0, 1, 0.3], upperarm_l: [0.6, -0.4, 0.6], lowerarm_l: [-0.4, -0.2, 0.9], spine_02: [-0.15, 1, 0.05], spine_03: [-0.2, 1, 0], neck_01: [-0.1, 1, 0.2] },
  low: { ...FIG.stand, ...LEGS([[-0.35, -0.8, 0.5], [-0.05, -1, -0.4], [0, -0.3, 1]], [[0.35, -0.8, 0.5], [0.05, -1, -0.4], [0, -0.3, 1]]), upperarm_r: [-0.8, -0.3, 0.5], lowerarm_r: [-0.2, 0.4, 0.9], upperarm_l: [0.8, -0.3, 0.5], lowerarm_l: [0.2, 0.4, 0.9], spine_02: [0, 1, 0.3], spine_03: [0, 1, 0.3] },
  // Nataraja: standing on the right leg, the left lifted and swung across, the right hand raised
  // (abhaya), the left arm sweeping across the body
  nataraja: {
    ...FIG.stand,
    thigh_r: [-0.05, -1, 0.1], calf_r: [-0.05, -1, -0.1], foot_r: [0, -0.3, 1],
    thigh_l: [-0.45, -0.05, 0.9], calf_l: [-0.7, -0.6, 0.2], foot_l: [-0.6, -0.4, 0.6],
    upperarm_r: [-0.95, 0.05, 0.2], lowerarm_r: [-0.1, 1, 0.15], hand_r: [0, 1, 0.3],
    upperarm_l: [-0.5, -0.15, 0.85], lowerarm_l: [-0.95, -0.3, 0.1], hand_l: [-0.9, -0.5, 0],
    spine_02: [0.1, 1, 0], spine_03: [0.12, 1, 0], neck_01: [0.15, 1, 0.1],
  },
}
/** [u, pose] keys of his dance; the freeze holds 2.4 → 3.0. */
const KEYS: [number, FigurePose][] = [
  [0, DANCE.open], [0.5, DANCE.reach], [1.0, DANCE.low], [1.5, DANCE.open], [2.0, DANCE.reach],
  [2.4, DANCE.nataraja], [3.0, DANCE.nataraja], [3.5, DANCE.low], [4.0, DANCE.open], [4.5, DANCE.reach],
]

const WORDS = ['onomatopoeia', 'this house believes…', 'mnemonic', 'point of order', 'sesquipedalian', 'the motion carries']

function Stage({ range: r }: { range: SceneRange }) {
  const body = useFigureSource()
  const dancer = useMemo(() => buildFigure(body, { material: silhouette('#120a10', [1, 0.35, 0.7, 0.9]), top: silhouette('#0a0a0c', [1, 0.35, 0.7, 0.9]), bottom: silhouette('#0a0a0c', [1, 0.35, 0.7, 0.7]) }), [body])
  const kids = useMemo(() => [0, 1, 2, 3].map(() => buildFigure(body, { material: silhouette('#0e0a0e', [0.9, 0.5, 0.7, 0.5]), scale: 0.62, head: 1.18 })), [body])
  const floor = useMemo(() => painted({ color: '#0c0b0d', roughness: 0.35, metalness: 0.1 }), [])
  // the spotlight: a soft additive cone from the rig down to the dancer
  const cone = useMemo(() => {
    const g = new ConeGeometry(2.2, 9, 48, 1, true)
    g.translate(0, -4.5, 0)
    const m = new MeshBasicMaterial({ color: '#ff5fb0', transparent: true, opacity: 0.08, blending: AdditiveBlending, depthWrite: false, toneMapped: false })
    const mesh = new Mesh(g, m)
    mesh.position.set(O.x, 9, O.z)
    return mesh
  }, [])
  // the arc his last sweep leaves in the air (becomes the cable)
  const arc = useMemo(() => {
    const c = new CatmullRomCurve3([new Vector3(O.x - 1.4, 1.2, O.z + 0.4), new Vector3(O.x - 0.6, 2.4, O.z + 0.8), new Vector3(O.x + 0.8, 2.3, O.z + 0.6), new Vector3(O.x + 1.6, 1.0, O.z + 0.2)])
    return new Mesh(new TubeGeometry(c, 80, 0.018, 6, false), new MeshBasicMaterial({ color: '#7fffd4', toneMapped: false }))
  }, [])
  const arcCount = arc.geometry.index!.count
  const trig = useMemo(() => makeTriggers(), [])
  const tmp = useMemo(() => ({ at: new Vector3(), face: new Vector3(0, 0, 1) }), [])

  useSceneFrame(r, (u) => {
    const p = trig.step(u)
    hemi([0.03, 0.015, 0.03], [0.01, 0.005, 0.01])
    // the dancer turns slowly with the music; kids copy him a beat late, facing the mirror line
    const pose = poseAt(KEYS, u)
    dancer.pose(pose, tmp.at.set(O.x, 0, O.z), tmp.face.set(Math.sin(u * 0.6) * 0.5, 0, 1))
    kids.forEach((k, i) => {
      const late = poseAt(KEYS, u - 0.12 - i * 0.03)
      k.pose(mixFigure(late, FIG.stand, 0.15), tmp.at.set(O.x - 3 + i * 2, 0, O.z - 6), tmp.face.set(0, 0, 1))
    })
    // the spot from above, the magenta gel from the side, a cold back rim
    light(O.x, 6.5, O.z + 0.5, 9, '#ffe2c8', 5)
    light(O.x - 3, 2.5, O.z + 2, 7, '#ff3fa0', 3.5)
    light(O.x + 2, 3, O.z - 3, 7, '#6f8cff', 2)
    light(O.x, 3, O.z - 7, 8, '#ff9fd0', 1.2)
    // the freeze: everything holds its breath (the beat drops out)
    const freeze = smoothstep(2.35, 2.45, u) * (1 - smoothstep(2.95, 3.05, u))
    fx.flash += freeze * 0.06
    for (const b of [0.5, 1.0, 1.5, 2.0, 3.5, 4.0, 4.5]) if (trig.crossed(p, u, b)) audio.cue('thud', { gain: 0.35, rate: 1.1 })
    if (trig.crossed(p, u, 2.4)) audio.cue('clap', { gain: 0.5 })
    // the arc of light, drawn by the last sweep, then the blackout into the machine
    const k = smoothstep(4.3, 4.85, u)
    arc.visible = k > 0.001
    arc.geometry.setDrawRange(0, Math.floor((arcCount * k) / 3) * 3)
    if (k > 0) light(O.x, 2, O.z + 0.6, 4, '#7fffd4', 2 * k)
    fx.black += smoothstep(4.7, 5, u) * within(u, r.length)
  })

  return (
    <SceneRoot range={r}>
      <mesh position={[O.x, 0, O.z]} rotation-x={-Math.PI / 2} material={floor} receiveShadow>
        <circleGeometry args={[14, 64]} />
      </mesh>
      <primitive object={dancer.root} />
      {kids.map((k, i) => (
        <primitive key={i} object={k.root} />
      ))}
      <primitive object={cone} />
      <primitive object={arc} />
      {WORDS.map((w, i) => (
        <Text
          key={i}
          font={i % 2 ? FONT.serifItalic : FONT.mono}
          fontSize={0.16 + (i % 3) * 0.05}
          color="#e9c46a"
          fillOpacity={0.55}
          position={[O.x + (i % 2 ? 2.6 : -2.8) + i * 0.1, 1.4 + i * 0.55, O.z - 1.5 - (i % 3)]}
          anchorX="center"
        >
          {w}
        </Text>
      ))}
    </SceneRoot>
  )
}

const v = (x: number, y: number, z: number) => [O.x + x, y, O.z + z] as const

export const stageSpec: SceneSpec = {
  id: 'p2.stage',
  Component: Stage,
  camera: [
    { u: 0, pos: v(0, 6, 6), at: v(0, 2, 0), fov: 56, cut: true },
    { u: 1.0, pos: v(-2.2, 1.6, 3.4), at: v(0, 1.3, 0), fov: 52, roll: 0.06 },
    { u: 2.0, pos: v(1.8, 1.5, 3.2), at: v(0, 1.2, 0), fov: 50, roll: -0.06 },
    { u: 2.4, pos: v(0.6, 1.45, 2.8), at: v(0, 1.25, 0), fov: 46, tension: 1 },
    { u: 3.0, pos: v(0.6, 1.45, 2.75), at: v(0, 1.25, 0), fov: 46, tension: 1 },
    { u: 4.0, pos: v(-1.4, 1.7, 3.6), at: v(0.2, 1.4, -2), fov: 54, roll: 0.05 },
    { u: 5, pos: v(0, 1.8, 2.2), at: v(0, 1.9, 0.6), fov: 50 },
  ],
  look: [
    { u: 0, veilBlack: 0.9, veilWhite: 0, exposure: 0.1, saturation: 1.2, contrast: 1.12, paint: 0.4, ink: 0.4, inkFar: 30, bloom: 1.1, vignette: 0.55, paper: 0.15, grain: 0.35, tint: [1.05, 0.95, 1.02] },
    { u: 0.5, veilBlack: 0 },
  ],
  fog: { color: '#070407', near: 8, far: 30 },
}
