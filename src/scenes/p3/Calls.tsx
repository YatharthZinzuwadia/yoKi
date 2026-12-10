// 03.3 — The one people call (Sankat Mochan). A stairwell landing at 3 a.m.: phone screens
// light up everywhere in the dark, a wall of them buzzing, notifications stacking ("bro pick
// up", "where are you", "come NOW"). Then three doorways down a corridor, each a crisis we walk
// into: a friend crying on a bathroom floor (we sit beside him, a hand on his back); a family
// shouting in a doorway (we step into the middle, both shadows freeze); two groups facing off
// in a parking lot under one sodium lamp (we walk into the gap, the two shadows settle into one).
//
// HOW: the phones are one InstancedMesh per screen texture (6 screens), each instance jittering
// while it "buzzes". The three crises are small sets of posed bodies seen through doorways.

// v2 motion: every person here is posed through livePose (breath, drift, follow-through); the
// friend on the floor sobs (deep, fast breath), the shouting man is out of breath.
import { useMemo } from 'react'
import { BoxGeometry, Group, InstancedMesh, Mesh, PlaneGeometry, Vector3 } from 'three'
import { audio } from '../../audio/engine'
import type { SceneRange } from '../../content/film'
import { fx } from '../../engine/fx'
import { rng, smoothstep } from '../../engine/math'
import { makeTriggers } from '../../engine/triggers'
import { buildFigure, FIG, useFigureSource } from '../../gl/parts/figure'
import { livePose } from '../../gl/motion/animator'
import { painted } from '../../gl/materials/painted'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { SceneSpec } from '../types'
import { phoneScreen } from '../draw'
import { canvasTex, glow, hemi, instanced, light, O3, setInstance, silhouette, within, type Placement } from '../kit'
import { P } from '../poses'

const O = new Vector3(O3.x, 0, O3.z - 400)
const MESSAGES = [
  ['bro pick up', 'where are you', 'call me'],
  ['she left me', 'i can’t do this', 'are you awake'],
  ['they’re outside', 'come NOW', 'bring someone'],
  ['papa hospital mein', 'please call', 'missed call (4)'],
  ['bhai ek kaam hai', 'urgent', 'missed call (2)'],
  ['you up?', 'need you', 'where r u'],
]
/** The three doorways (z relative to O) and which side they open on. */
const DOORS = [
  { z: -8, side: -1 as const },
  { z: -14, side: 1 as const },
  { z: -20, side: -1 as const },
]

function Calls({ range: r }: { range: SceneRange }) {
  const body = useFigureSource()
  const wall = useMemo(() => painted({ color: '#2e3134', roughness: 0.95, detail: [0.15, 2, 0.2, 0.12] }), [])
  const floor = useMemo(() => painted({ color: '#24221f', roughness: 0.8 }), [])
  const tile = useMemo(() => painted({ color: '#b9c4c0', roughness: 0.25, bands: 0.08 }), [])
  const sil = useMemo(() => silhouette('#121012', [0.9, 0.7, 0.5, 0.4]), [])
  const trig = useMemo(() => makeTriggers(), [])

  // ── the wall of phones (6 screen textures × ~10 phones each) ───────────────────────────
  const phones = useMemo(() => {
    const rr = rng(51)
    return MESSAGES.map((lines, k) => {
      const tex = canvasTex(160, 300, (c, w, h) => phoneScreen(c, w, h, lines, 60 + k))
      const items: Placement[] = Array.from({ length: 10 }, () => ({ p: [O.x - 1.4 + rr() * 2.8, 0.6 + rr() * 2.0, O.z - 3.48] as const, r: [0, 0, (rr() - 0.5) * 0.4] as const }))
      const im = instanced(new PlaneGeometry(0.16, 0.3), glow('#ffffff'), items)
      ;(im.material as { map?: unknown }).map = tex
      return { im: im as InstancedMesh, items, phase: rr() * 6 }
    })
  }, [])

  // ── the three crises ───────────────────────────────────────────────────────────────────
  const people = useMemo(() => {
    const cloth = silhouette('#1a1c22', [0.9, 0.7, 0.5, 0.4])
    const f = () => buildFigure(body, { material: sil, top: cloth, bottom: cloth })
    return { crying: f(), shoutA: f(), shoutB: f(), groupA: [f(), f(), f()], groupB: [f(), f(), f()] }
  }, [body, sil])
  const tmp = useMemo(() => ({ at: new Vector3(), face: new Vector3() }), [])

  useSceneFrame(r, (u) => {
    const p = trig.step(u)
    hemi([0.01, 0.012, 0.02], [0.006, 0.005, 0.004])
    // phones buzz in turns; each burst jitters its instances and lights the wall
    phones.forEach((ph, k) => {
      const on = Math.max(0, Math.sin(u * 5 + ph.phase)) > 0.6 ? 1 : 0
      ph.items.forEach((it, i) => {
        const j = on * 0.006 * Math.sin(u * 300 + i)
        setInstance(ph.im, i, { p: [it.p[0] + j, it.p[1], it.p[2]], r: it.r })
      })
      if (on) light(O.x - 1 + k * 0.4, 1.6, O.z - 2.8, 3.5, '#9fb8ff', 0.7)
    })
    if (trig.crossed(p, u, 0.3) || trig.crossed(p, u, 0.9) || trig.crossed(p, u, 1.6)) audio.cue('buzz', { gain: 0.4, pan: (u % 1) - 0.5 })

    // 1) the bathroom: him on the floor; a cold tube light
    const d1 = O.z + DORS(0)
    livePose(people.crying, P.sitKnees, tmp.at.set(O.x - 3.1, 0, d1 - 0.4), tmp.face.set(1, 0, 0.3), { breath: 2.6, seed: 81 })
    light(O.x - 3, 2.4, d1, 5, '#cfe6ff', 3)
    // 2) the doorway fight: two people at each other, frozen when we step between them
    const freeze = smoothstep(2.6, 2.9, u)
    const jab = Math.sin(u * 14) * (1 - freeze)
    const d2 = O.z + DORS(1)
    livePose(people.shoutA, jab > 0 ? FIG.jab : FIG.accuse, tmp.at.set(O.x + 2.6, 0, d2 + 0.9), tmp.face.set(0, 0, -1), { breath: 2, seed: 82, softness: 1.3 })
    livePose(people.shoutB, FIG.plead, tmp.at.set(O.x + 2.6, 0, d2 - 0.9), tmp.face.set(0, 0, 1), { breath: 1.6, seed: 83 })
    light(O.x + 2.6, 2.3, d2, 5.5, '#ffcf8a', 3.2)
    // 3) the parking lot: two groups facing off under one sodium lamp
    const d3 = O.z + DORS(2)
    people.groupA.forEach((g, i) => livePose(g, i ? P.guard : FIG.hipsFists, tmp.at.set(O.x - 4.8 - i * 0.7, 0, d3 + 1.4 - i * 0.4), tmp.face.set(0.2, 0, -1), { seed: 84 + i, breath: 1.4 }))
    people.groupB.forEach((g, i) => livePose(g, i ? FIG.hipsFists : P.guard, tmp.at.set(O.x - 4.8 - i * 0.7, 0, d3 - 1.4 + i * 0.4), tmp.face.set(0.2, 0, 1), { seed: 87 + i, breath: 1.4 }))
    light(O.x - 5.5, 4.5, d3, 10, '#ff8c1a', 6)
    if (trig.crossed(p, u, 2.2)) audio.cue('shout0', { gain: 0.4, pan: 0.5 })
    if (trig.crossed(p, u, 2.5)) audio.cue('shout2', { gain: 0.4, pan: 0.5 })
    fx.black += smoothstep(5.6, 6, u) * within(u, r.length)
  })

  return (
    <SceneRoot range={r}>
      {/* the landing and corridor: floor, both walls, the end wall with the phones */}
      <mesh position={[O.x, 0, O.z - 12]} rotation-x={-Math.PI / 2} material={floor} receiveShadow>
        <planeGeometry args={[12, 30]} />
      </mesh>
      <mesh position={[O.x, 1.75, O.z - 3.5]} material={wall}>
        <planeGeometry args={[3.2, 3.5]} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          {/* walls with gaps where the doorways are */}
          {[[0, -6.6], [-9.6, -12.6], [-15.6, -18.6], [-21.6, -27]].map(([a, b], i) => (
            <mesh key={i} position={[O.x + s * 1.6, 1.75, O.z + (a + b) / 2]} rotation-y={-s * Math.PI / 2} material={wall}>
              <planeGeometry args={[a - b, 3.5]} />
            </mesh>
          ))}
        </group>
      ))}
      {phones.map((ph, i) => (
        <primitive key={i} object={ph.im} />
      ))}
      {/* the bathroom beyond door 1: tiles */}
      <mesh position={[O.x - 4.5, 1.5, O.z + DORS(0)]} rotation-y={Math.PI / 2} material={tile}>
        <planeGeometry args={[3, 3]} />
      </mesh>
      <primitive object={people.crying.root} />
      <primitive object={people.shoutA.root} />
      <primitive object={people.shoutB.root} />
      {people.groupA.map((g, i) => (
        <primitive key={`a${i}`} object={g.root} />
      ))}
      {people.groupB.map((g, i) => (
        <primitive key={`b${i}`} object={g.root} />
      ))}
      <primitive object={lampPost()} />
    </SceneRoot>
  )
}

/** Where door i is along the corridor (z relative to O). */
function DORS(i: number) {
  return DOORS[i].z
}

/** The parking lot's lamp post beyond door 3. */
function lampPost() {
  const g = new Group()
  const pole = new Mesh(new BoxGeometry(0.15, 5, 0.15), painted({ color: '#222', roughness: 0.6 }))
  pole.position.set(O.x - 6.5, 2.5, O.z + DORS(2))
  const bulb = new Mesh(new BoxGeometry(0.5, 0.12, 0.25), glow('#ffb05a'))
  bulb.position.set(O.x - 5.8, 4.9, O.z + DORS(2))
  g.add(pole, bulb)
  return g
}

const v = (x: number, y: number, z: number) => [O.x + x, y, O.z + z] as const

export const callsSpec: SceneSpec = {
  id: 'p3.calls',
  Component: Calls,
  camera: [
    { u: 0, pos: v(0, 1.65, 1.5), at: v(0, 1.5, -3.5), fov: 55, cut: true },
    { u: 1.5, pos: v(0, 1.6, -0.8), at: v(0, 1.6, -3.5), fov: 48 },
    { u: 2.2, pos: v(0, 1.62, -6.5), at: v(-3, 1.0, -8.4), fov: 55 },
    { u: 3.0, pos: v(0.4, 1.62, -12.8), at: v(2.6, 1.5, -14), fov: 55 },
    { u: 4.4, pos: v(-0.6, 1.62, -19.2), at: v(-5, 1.4, -20), fov: 52 },
    { u: 6, pos: v(-1.2, 1.62, -20), at: v(-5.5, 1.6, -20.2), fov: 50 },
  ],
  look: [
    { u: 0, veilBlack: 0.95, exposure: 0.35, saturation: 1.0, contrast: 1.15, tint: [0.95, 0.98, 1.08], paint: 0.5, ink: 0.45, bloom: 1.2, vignette: 0.6, grain: 0.45, paper: 0.12 },
    { u: 0.4, veilBlack: 0 },
  ],
  fog: { color: '#05070c', near: 5, far: 26 },
}
