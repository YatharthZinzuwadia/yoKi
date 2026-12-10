// 04.0 — The corridor of doors. A long dark plum corridor; every door bleeds its own light
// onto the floor: blue-gold (Sukki), peach-pink (Panditaein), sick green (the group), crimson
// (Shivi), and at the far end one door with SUNLIGHT pouring under it. Near the start a door has
// been bricked up; its light flickers in missing frames and the sound drops out (2019, K.,
// one month missing). The eye-scar sigil ignites over the opening (content/copy.ts).
//
// 04.1 — Sukki · heat (2022). Her room at night, tungsten warm. She sits on the bed in an
// oversized hoodie, laughing, and the lamp throws her shadow big on the wall. 2 a.m.: her phone
// lights up on the nightstand with someone else's messages. The phone is thrown and bursts
// against the wall; the glass sprays. "I knew. I stayed. Then I let her go properly."
//
// 04.2 — Sukki · the send-off (2023). Dawn at an airport glass wall, blue-gold. She hugs us
// for a long time, steps back, and walks into the cold light toward a gate made of light,
// getting smaller; once, she looks back. At our feet a box: white Adidas basketball shoes.
//
// HOW: the lamp is the one shadow-casting sun aimed through the room so her shadow lands on the
// wall; the phone's flight and the shards are functions of u (scrub-safe), like the fight.
// v2 motion: Sukki is an Animator. In her room she laughs for real (CMU laugh over a sitting
// clip, upper body only), her eyes go to the phone when it lights and follow it to the wall,
// the shatter kicks her springs (a flinch that settles), and then she cries (CMU 79_72). At
// the airport the hug breathes; she turns, walks to the gate on a walk clip driven by the
// distance covered (her feet never slide, even scrubbed), and once looks back over her
// shoulder at us (look-at with human limits: the head turns, the chest follows a little).

import { useMemo } from 'react'
import { BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3 } from 'three'
import { audio } from '../../audio/engine'
import type { SceneRange } from '../../content/film'
import { fx } from '../../engine/fx'
import { range, rng, smoothstep } from '../../engine/math'
import { makeTriggers } from '../../engine/triggers'
import { buildFigure, FIG, mixFigure, useFigureSource } from '../../gl/parts/figure'
import { Animator, drive, type MKey } from '../../gl/motion/animator'
import { useMotionLibrary } from '../../gl/motion/clips'
import { view } from '../../engine/anchors'
import { painted } from '../../gl/materials/painted'
import { makeDust } from '../../gl/parts/Dust'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { SceneSpec } from '../types'
import { phoneScreen } from '../draw'
import { canvasTex, glow, hemi, light, O4, silhouette, skyMaterial, sun, within } from '../kit'
import { P } from '../poses'

// ── 04.0 the corridor ───────────────────────────────────────────────────────────────────
const OC = O4
const DOOR_LIGHTS = [
  { z: -6, side: -1, col: '#000000', bricked: true },
  { z: -11, side: 1, col: '#7fa7d9' },
  { z: -17, side: -1, col: '#ffc4a3' },
  { z: -23, side: 1, col: '#b5d99c' },
  { z: -29, side: -1, col: '#ff2e4d' },
] as const

function Corridor({ range: r }: { range: SceneRange }) {
  const wall = useMemo(() => painted({ color: '#2a1a2e', roughness: 0.9, detail: [0.1, 2, 0.15, 0.1] }), [])
  const floor = useMemo(() => painted({ color: '#1a0f1f', roughness: 0.35, metalness: 0.2 }), [])
  const doorM = useMemo(() => painted({ color: '#120a14', roughness: 0.6, rim: [0.8, 0.6, 0.8, 0.3] }), [])
  const brick = useMemo(
    () =>
      painted({
        roughness: 0.95,
        map: canvasTex(256, 256, (c, w, h) => {
          c.fillStyle = '#3a2420'
          c.fillRect(0, 0, w, h)
          for (let y = 0; y < h; y += 22) for (let x = (y / 22) % 2 ? -24 : 0; x < w; x += 48) {
            c.fillStyle = `rgb(${110 + ((x * 7 + y) % 30)},${52 + ((x + y) % 14)},${40})`
            c.fillRect(x + 2, y + 2, 44, 18)
          }
        }),
      }),
    [],
  )
  // light spilling under and around each door: a soft additive pool on the floor
  const spills = useMemo(
    () =>
      DOOR_LIGHTS.filter((d) => !('bricked' in d)).map((d) => {
        const m = new Mesh(new PlaneGeometry(1.6, 1.3), new MeshBasicMaterial({ color: d.col, transparent: true, opacity: 0.35, blending: 2, depthWrite: false, toneMapped: false }))
        m.rotation.x = -Math.PI / 2
        m.position.set(OC.x + d.side * 0.75, 0.01, OC.z + d.z)
        return m
      }),
    [],
  )
  const trig = useMemo(() => makeTriggers(), [])

  useSceneFrame(r, (u) => {
    const p = trig.step(u)
    hemi([0.06, 0.035, 0.07], [0.03, 0.018, 0.035])
    DOOR_LIGHTS.forEach((d) => {
      if ('bricked' in d) return
      light(OC.x + d.side * 1.0, 1.0, OC.z + d.z, 5.5, d.col, 4.5)
    })
    // the sun at the far end, under the last door
    light(OC.x, 0.4, OC.z - 40, 12, '#fff1c8', 6)
    light(OC.x, 3.0, OC.z - 2, 6, '#5a3a6a', 1.5)
    // the bricked door: missing frames as we pass it (the image skips, the sound drops)
    const near = smoothstep(4, 0.5, Math.abs((OC.z + 2 - u * 4.5) - (OC.z - 6)))
    if (near > 0.2 && Math.floor(u * 23) % 5 === 0) fx.black += 0.9 * near
    if (trig.crossed(p, u, 2.5)) audio.cue('whisper1', { gain: 0.1, pan: -0.7 })
    fx.black += smoothstep(5.6, 6, u) * within(u, r.length)
  })

  return (
    <SceneRoot range={r}>
      <mesh position={[OC.x, 0, OC.z - 20]} rotation-x={-Math.PI / 2} material={floor} receiveShadow>
        <planeGeometry args={[3, 50]} />
      </mesh>
      <mesh position={[OC.x, 3.2, OC.z - 20]} rotation-x={Math.PI / 2} material={wall}>
        <planeGeometry args={[3, 50]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[OC.x + s * 1.5, 1.6, OC.z - 20]} rotation-y={-s * Math.PI / 2} material={wall}>
          <planeGeometry args={[50, 3.2]} />
        </mesh>
      ))}
      {DOOR_LIGHTS.map((d, i) => (
        <group key={i} position={[OC.x + d.side * 1.47, 1.05, OC.z + d.z]} rotation-y={-d.side * Math.PI / 2}>
          <mesh material={'bricked' in d ? brick : doorM}>
            <boxGeometry args={[0.95, 2.1, 0.06]} />
          </mesh>
          {!('bricked' in d) && (
            <mesh position={[0, -1.04, 0.05]} material={glow(d.col)}>
              <boxGeometry args={[0.9, 0.025, 0.02]} />
            </mesh>
          )}
        </group>
      ))}
      {spills.map((m, i) => (
        <primitive key={i} object={m} />
      ))}
      {/* the sun door at the end: light around its edges and under it */}
      <mesh position={[OC.x, 1.05, OC.z - 41.9]} material={doorM}>
        <boxGeometry args={[1, 2.1, 0.06]} />
      </mesh>
      <mesh position={[OC.x, 1.05, OC.z - 41.95]} material={glow('#fff1c8')}>
        <planeGeometry args={[1.12, 2.2]} />
      </mesh>
    </SceneRoot>
  )
}

// ── 04.1 Sukki's room ───────────────────────────────────────────────────────────────────
const OS = new Vector3(O4.x, 0, O4.z - 200)
const PHONE_AT = new Vector3(OS.x + 1.25, 0.62, OS.z - 1.6)
const WALL_HIT = new Vector3(OS.x - 0.4, 1.5, OS.z - 2.95)
const T_THROW = 3.2, T_HIT = 3.55
/** Sukki in her room, on the scroll: laughing on the bed, the phone, standing, the flinch, tears. */
const SUKKI: MKey[] = [
  [0, { clip: 'sit_hang', loop: true, upper: { clip: 'laugh_b', loop: true }, upperW: 0.85 }],
  [1.7, P.sitChair, 0.45],
  [2.6, mixFigure(FIG.stand, FIG.flinch, 0.3), 0.3],
  [3.45, FIG.flinch, 0.12],
  [4.1, { clip: 'cry', loop: true }, 0.6],
]

function Sukki({ range: r }: { range: SceneRange }) {
  const body = useFigureSource()
  // an oversized grey hoodie over bare legs
  const her = useMemo(() => buildFigure(body, { material: silhouette('#3a2418', [1, 0.7, 0.45, 0.9]), top: painted({ color: '#6a6a70', roughness: 0.95, rim: [1, 0.7, 0.45, 0.6] }), scale: 0.93, hair: 'long' }), [body])
  useMotionLibrary()
  const anim = useMemo(() => new Animator(her, { seed: 21, softness: 1.1 }), [her])
  // ambience: dust turning slowly in the lamp's light
  const motes = useMemo(() => makeDust({ count: 260, center: [OS.x + 0.6, 1.2, OS.z - 1.6], size: [2.6, 1.8, 2.2], seed: 141, brightness: 1.4, pointSize: 0.9 }), [])
  const wall = useMemo(() => painted({ color: '#8a6a52', roughness: 0.92, detail: [0.08, 3, 0.1, 0.08] }), [])
  const floor = useMemo(() => painted({ color: '#3a2a20', roughness: 0.6 }), [])
  const duvet = useMemo(() => painted({ color: '#c9b49a', roughness: 0.95, bands: 0.1 }), [])
  const wood = useMemo(() => painted({ color: '#4a2e1c', roughness: 0.55 }), [])
  const screen = useMemo(() => canvasTex(160, 300, (c, w, h) => phoneScreen(c, w, h, ['❤ new message', 'miss you already', 'is he asleep?'], 90, '#ff7a9a')), [])
  const phone = useMemo(() => {
    const g = new Group()
    const b = new Mesh(new BoxGeometry(0.075, 0.008, 0.15), painted({ color: '#111', roughness: 0.3 }))
    const s = new Mesh(new PlaneGeometry(0.068, 0.14), new MeshBasicMaterial({ map: screen, toneMapped: false }))
    s.rotation.x = -Math.PI / 2
    s.position.y = 0.0045
    g.add(b, s)
    return { g, s }
  }, [screen])
  // the glass that sprays off the wall
  const shards = useMemo(() => {
    const im = new InstancedMesh(new BoxGeometry(0.012, 0.002, 0.008), painted({ color: '#cfe0ff', roughness: 0.05, metalness: 0.6, emissive: '#223', emissiveIntensity: 0.6 }), 60)
    im.frustumCulled = false
    const rr = rng(91)
    const vel = Array.from({ length: 60 }, () => new Vector3((rr() - 0.5) * 3, rr() * 2.2, 0.4 + rr() * 2))
    return { im, vel }
  }, [])
  const trig = useMemo(() => makeTriggers(), [])
  const tmp = useMemo(() => ({ at: new Vector3(), face: new Vector3(), m: new Matrix4(), a: new Vector3() }), [])

  useSceneFrame(r, (u) => {
    const p = trig.step(u)
    hemi([0.06, 0.04, 0.025], [0.03, 0.02, 0.012])
    // the lamp: the shadow-casting light, low from the right, so her shadow climbs the wall
    sun([0.9, 0.35, 0.5], [1, 0.72, 0.42], 2.6, tmp.a.set(OS.x, 0.8, OS.z - 1.6))
    light(OS.x + 1.4, 1.0, OS.z - 1.2, 4.5, '#ffb46b', 2.4)
    // a cold moonlight fill from the window side against the tungsten (warm/cool separation)
    light(OS.x - 2.2, 2.3, OS.z - 0.4, 5.5, '#6f86c8', 0.8)
    // her: laughing on the bed, eyes to the phone when it lights, standing, the flinch, tears.
    // She rises off the bed over a beat (position eased, not jumped)
    const standK = smoothstep(2.55, 2.9, u)
    anim.lookAt = phone.g.visible ? phone.g.position : WALL_HIT
    anim.lookWeight = smoothstep(1.95, 2.2, u) * (1 - smoothstep(3.9, 4.3, u))
    anim.breath = 1 + smoothstep(T_HIT, 4.2, u) * 1.2
    if (trig.crossed(p, u, T_HIT)) {
      anim.kick('spine_03', 0, 0, -5)
      anim.kick('headFwd', -3, 2, -3)
      anim.kick('upperarm_r', -2, 3, 0)
      anim.kick('upperarm_l', 2, 3, 0)
    }
    drive(anim, SUKKI, u, tmp.at.set(OS.x - 0.2 - 0.3 * standK, 0.42 * (1 - standK), OS.z - 1.5), tmp.face.set(0.25, 0, 1))
    // 2 a.m.: the phone glows on the nightstand (its light on her face and the ceiling)
    const glowK = smoothstep(1.9, 2.1, u) * (1 - smoothstep(T_HIT, T_HIT + 0.05, u))
    ;(phone.s.material as MeshBasicMaterial).color.setScalar(0.15 + glowK * 0.85)
    if (glowK > 0.01) light(PHONE_AT.x, PHONE_AT.y + 0.3, PHONE_AT.z, 2.2, '#9fb8ff', 1.6 * glowK)
    if (trig.crossed(p, u, 2.0)) audio.cue('buzz', { gain: 0.5, pan: 0.5 })
    // the throw: from the nightstand (it was in our hand) to the wall, spinning
    const k = range(u, T_THROW, T_HIT)
    if (u < T_THROW) phone.g.position.copy(PHONE_AT), phone.g.rotation.set(0, 0.4, 0)
    else if (u < T_HIT) {
      phone.g.position.lerpVectors(tmp.a.set(OS.x + 0.6, 1.3, OS.z + 0.2), WALL_HIT, k)
      phone.g.position.y += Math.sin(k * Math.PI) * 0.3
      phone.g.rotation.set(k * 9, k * 5, 0)
    }
    phone.g.visible = u < T_HIT
    if (trig.crossed(p, u, T_HIT)) audio.cue('shatter', { gain: 0.9 })
    const t = u - T_HIT
    for (let i = 0; i < 60; i++) {
      const v = shards.vel[i]
      const tt = Math.max(0, t) * 0.6
      const y = Math.max(0.005, WALL_HIT.y + v.y * tt - 4.9 * tt * tt)
      const s = t > 0 ? 1 : 0
      tmp.m.makeRotationY(i).setPosition(WALL_HIT.x + v.x * tt * 0.5, y, WALL_HIT.z + v.z * tt * 0.4)
      tmp.m.scale(tmp.a.setScalar(s))
      shards.im.setMatrixAt(i, tmp.m)
    }
    shards.im.instanceMatrix.needsUpdate = true
    fx.shake += smoothstep(T_HIT, T_HIT + 0.05, u) * (1 - smoothstep(T_HIT + 0.05, T_HIT + 0.3, u)) * 0.02
    fx.black += smoothstep(5.6, 6, u) * within(u, r.length)
  })

  return (
    <SceneRoot range={r}>
      <mesh position={[OS.x, 0, OS.z - 1]} rotation-x={-Math.PI / 2} material={floor} receiveShadow>
        <planeGeometry args={[6, 5]} />
      </mesh>
      <mesh position={[OS.x, 1.5, OS.z - 3]} material={wall} receiveShadow>
        <planeGeometry args={[6, 3]} />
      </mesh>
      <mesh position={[OS.x - 2.5, 1.5, OS.z - 1]} rotation-y={Math.PI / 2} material={wall} receiveShadow>
        <planeGeometry args={[5, 3]} />
      </mesh>
      {/* the bed and the nightstand with its lamp */}
      <mesh position={[OS.x - 0.3, 0.22, OS.z - 1.9]} material={duvet} castShadow receiveShadow>
        <boxGeometry args={[1.6, 0.44, 2]} />
      </mesh>
      <mesh position={[OS.x - 0.3, 0.55, OS.z - 2.8]} material={wood}>
        <boxGeometry args={[1.7, 1.1, 0.08]} />
      </mesh>
      <mesh position={[OS.x + 1.25, 0.3, OS.z - 1.6]} material={wood} castShadow>
        <boxGeometry args={[0.45, 0.6, 0.4]} />
      </mesh>
      <mesh position={[OS.x + 1.32, 0.9, OS.z - 1.7]} material={glow('#ffcf8a')}>
        <cylinderGeometry args={[0.1, 0.14, 0.2, 16, 1, true]} />
      </mesh>
      <primitive object={her.root} />
      <primitive object={motes} />
      <primitive object={phone.g} />
      <primitive object={shards.im} />
    </SceneRoot>
  )
}

// ── 04.2 the send-off ───────────────────────────────────────────────────────────────────
const OA = new Vector3(O4.x, 0, O4.z - 400)

function Sendoff({ range: r }: { range: SceneRange }) {
  const body = useFigureSource()
  // a long coat for the flight, jeans
  const her = useMemo(() => buildFigure(body, { material: silhouette('#14161c', [1, 0.85, 0.6, 1.0]), top: silhouette('#2a2420', [1, 0.85, 0.6, 1.0]), bottom: silhouette('#1a1c24', [1, 0.85, 0.6, 0.8]), scale: 0.93, hair: 'long' }), [body])
  useMotionLibrary()
  const anim = useMemo(() => new Animator(her, { seed: 22, softness: 1.15, breath: 1.5 }), [her])
  // ambience: dawn dust drifting in the sun through the glass
  const motes = useMemo(() => makeDust({ count: 500, center: [OA.x, 1.8, OA.z - 4], size: [8, 3.5, 8], seed: 142, brightness: 1.8, pointSize: 1.0 }), [])
  // her walk is driven by distance (filled each frame), so it lives in the keys as a mutable act
  const walkAct = useMemo(() => ({ clip: 'walk_her', loop: true, dist: 0 }), [])
  const keys = useMemo<MKey[]>(() => [[0, P.embrace], [1.65, walkAct, 0.45]], [walkAct])
  const sky = useMemo(() => skyMaterial([0.12, 0.2, 0.42], [0.5, 0.6, 0.85], [1.0, 0.78, 0.45]), [])
  const floor = useMemo(() => painted({ color: '#8a96a8', roughness: 0.12, metalness: 0.3 }), [])
  const mullion = useMemo(() => painted({ color: '#2a3038', roughness: 0.4, metalness: 0.7 }), [])
  const glass = useMemo(() => painted({ color: '#bcd0e8', roughness: 0.05, transparent: true, opacity: 0.12 }), [])
  const white = useMemo(() => painted({ color: '#f4f4f0', roughness: 0.5, rim: [1, 1, 1, 0.4] }), [])
  const cardboard = useMemo(() => painted({ color: '#1b1b1d', roughness: 0.8 }), [])
  const trig = useMemo(() => makeTriggers(), [])
  const tmp = useMemo(() => ({ at: new Vector3(), face: new Vector3() }), [])

  useSceneFrame(r, (u) => {
    const p = trig.step(u)
    hemi([0.4, 0.42, 0.5], [0.25, 0.2, 0.15])
    sun([0.2, 0.25, -1], [1, 0.82, 0.55], 3.2, tmp.at.set(OA.x, 0, OA.z - 6))
    light(OA.x, 2, OA.z - 14, 10, '#fff4dc', 3)
    // the hug (close, facing us); she steps back and turns away over half a beat, walks to the
    // gate (13 m, the walk clip paced by the distance), and once, at 3.3–3.8, looks back at us
    const k = range(u, 1.6, 4.8)
    const dist = k * 13
    walkAct.dist = dist
    const turn = smoothstep(1.55, 2.05, u)
    const z = OA.z - 0.45 - dist - turn * 0.25
    anim.lookAt = view.camera ? view.camera.position : null
    anim.lookWeight = smoothstep(3.25, 3.45, u) * (1 - smoothstep(3.75, 3.95, u)) + (1 - smoothstep(0.9, 1.4, u)) * 0.6
    drive(anim, keys, u, tmp.at.set(OA.x + turn * 0.3, 0, z), tmp.face.set(Math.sin(turn * Math.PI), 0, Math.cos(turn * Math.PI)))
    if (trig.crossed(p, u, 0.2)) audio.cue('breath', { gain: 0.45 })
    fx.flash += smoothstep(4.5, 5, u) * 0.9 * within(u, r.length)
  })

  return (
    <SceneRoot range={r}>
      <mesh position={[OA.x, 0, OA.z - 20]} material={sky} renderOrder={-10}>
        <sphereGeometry args={[200, 32, 16]} />
      </mesh>
      <mesh position={[OA.x, 0, OA.z - 8]} rotation-x={-Math.PI / 2} material={floor} receiveShadow>
        <planeGeometry args={[30, 30]} />
      </mesh>
      {/* the glass wall: mullions every 2.4 m, transoms every 3 m, glass between */}
      {Array.from({ length: 11 }, (_, i) => (
        <mesh key={`m${i}`} position={[OA.x - 12 + i * 2.4, 6, OA.z - 4]} material={mullion} castShadow>
          <boxGeometry args={[0.12, 12, 0.2]} />
        </mesh>
      ))}
      {[3, 6, 9].map((y) => (
        <mesh key={`t${y}`} position={[OA.x, y, OA.z - 4]} material={mullion} castShadow>
          <boxGeometry args={[26, 0.1, 0.2]} />
        </mesh>
      ))}
      <mesh position={[OA.x, 6, OA.z - 4.05]} material={glass}>
        <planeGeometry args={[26, 12]} />
      </mesh>
      {/* the gate, made of light, far out beyond the glass */}
      <mesh position={[OA.x + 0.3, 1.4, OA.z - 15]} material={glow('#fff6e0')}>
        <planeGeometry args={[1.4, 2.8]} />
      </mesh>
      <primitive object={motes} />
      <primitive object={her.root} />
      {/* at our feet: the open box and the white shoes */}
      <group position={[OA.x + 0.2, 0, OA.z + 0.6]}>
        <mesh material={cardboard} position={[0, 0.07, 0]}>
          <boxGeometry args={[0.36, 0.14, 0.22]} />
        </mesh>
        {[-0.07, 0.07].map((x) => (
          <mesh key={x} material={white} position={[x, 0.16, 0]} rotation-y={0.1}>
            <capsuleGeometry args={[0.045, 0.2, 6, 12]} />
          </mesh>
        ))}
      </group>
    </SceneRoot>
  )
}

const vc = (x: number, y: number, z: number) => [OC.x + x, y, OC.z + z] as const
const vs = (x: number, y: number, z: number) => [OS.x + x, y, OS.z + z] as const
const va = (x: number, y: number, z: number) => [OA.x + x, y, OA.z + z] as const

export const sukkiSpecs: SceneSpec[] = [
  {
    id: 'p4.corridor',
    Component: Corridor,
    camera: [
      { u: 0, pos: vc(0, 1.65, 2), at: vc(0, 1.4, -10), fov: 56, cut: true },
      { u: 2.6, pos: vc(-0.3, 1.65, -4), at: vc(-1.4, 1.2, -6), fov: 56 },
      { u: 4.6, pos: vc(0.2, 1.65, -9.5), at: vc(0, 1.0, -40), fov: 56 },
      { u: 6, pos: vc(0.6, 1.65, -10.6), at: vc(1.5, 1.1, -11), fov: 50 },
    ],
    look: [
      { u: 0, veilBlack: 0.9, veilWhite: 0, exposure: 0.3, saturation: 1.1, contrast: 1.12, tint: [1.02, 0.94, 1.06], paint: 0.5, ink: 0.45, bloom: 1.1, vignette: 0.55, paper: 0.15, grain: 0.35, ca: 0, bloodLeft: 0, invert: 0 },
      { u: 2.0, veilBlack: 0 },
    ],
    fog: { color: '#1a0f1f', near: 6, far: 40 },
  },
  {
    id: 'p4.sukki',
    Component: Sukki,
    camera: [
      { u: 0, pos: vs(0.6, 1.6, 1.4), at: vs(-0.3, 0.9, -1.6), fov: 54, cut: true },
      { u: 1.8, pos: vs(0.4, 1.4, 0.6), at: vs(-0.2, 0.9, -1.6), fov: 50 },
      { u: 2.6, pos: vs(0.5, 1.4, 0.4), at: vs(1.25, 0.65, -1.6), fov: 46, tension: 0.6 },
      { u: 3.3, pos: vs(0.5, 1.5, 0.4), at: vs(-0.4, 1.4, -2.9), fov: 54 },
      { u: 6, pos: vs(0.2, 1.55, 0.8), at: vs(-0.4, 1.0, -1.8), fov: 54 },
    ],
    look: [
      { u: 0, veilBlack: 0.9, exposure: 0.4, saturation: 1.15, contrast: 1.08, tint: [1.12, 0.96, 0.82], paint: 0.55, ink: 0.4, bloom: 1.0, vignette: 0.5, grain: 0.4, paper: 0.15 },
      { u: 0.5, veilBlack: 0 },
    ],
    fog: { color: '#2a1a12', near: 4, far: 14 },
  },
  {
    id: 'p4.sendoff',
    Component: Sendoff,
    camera: [
      { u: 0, pos: va(0, 1.62, 0.9), at: va(0, 1.5, -1), fov: 52, cut: true },
      { u: 1.6, pos: va(0, 1.65, 1.0), at: va(0, 1.4, -4), fov: 52 },
      // the eyes find her far away as she turns her head: a long-lens pull onto the look back
      { u: 3.15, pos: va(0.05, 1.65, 1.1), at: va(0.3, 1.35, -6.9), fov: 40 },
      { u: 3.5, pos: va(0.08, 1.65, 1.15), at: va(0.3, 1.4, -8.4), fov: 24, tension: 0.6 },
      { u: 3.8, pos: va(0.1, 1.65, 1.2), at: va(0.3, 1.2, -12), fov: 40 },
      { u: 4.5, pos: va(0.15, 1.6, 1.25), at: va(0.2, 0.0, 0.5), fov: 50 },
      { u: 5, pos: va(0.15, 1.55, 1.3), at: va(0.2, 0.0, 0.55), fov: 46 },
    ],
    look: [
      { u: 0, veilBlack: 0.85, exposure: 0.35, saturation: 1.05, contrast: 1.05, tint: [0.96, 1.0, 1.08], paint: 0.5, ink: 0.4, bloom: 0.9, vignette: 0.4, grain: 0.3, paper: 0.2 },
      { u: 0.5, veilBlack: 0 },
    ],
    fog: { color: '#a8b8d0', near: 20, far: 120 },
  },
]
