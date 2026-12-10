// 03.4 — Force becomes friction (the chapter's climax). The same parking lot, another night.
// A tall man in a white shirt shoves us and something snaps. The fight in POV: our fist with
// the kada on it like a knuckle weight; his head snaps and blood hangs in the sodium light
// before it drops; we take a hit (the frame lurches, red at the edges); he goes into the rolling
// shutter with a metal crash; he is down, our fist rises and comes down — and then stops in
// the air and opens. We stand. The crowd's phones are up, filming: the gaze from Chapter 01.
// "The same hands that held people together." The ringing takes over everything.
//
// HOW: every beat is keyed on scene time u. Blood is an InstancedMesh of small droplets with
// ballistic flight computed from (u − hitTime) — no simulation state, so it scrubs backward.
// The white shirt reddens by lerping the figure material's colour toward blood over the beats.
// v2 motion: he is driven by an Animator — a real boxer's guard from motion capture (CMU 13_17,
// looped on the wall clock, so he keeps bobbing while the scroll rests), the shove and the
// punch at us as hand-made poses mixed over it, each blow we land as a spring KICK on his neck,
// head and chest (he snaps and recovers instead of jumping between keys), heavy breathing, and
// his eyes on ours until he goes down. The crowd sways where it stands.

import { useMemo } from 'react'
import { Color, InstancedMesh, Matrix4, PlaneGeometry, SphereGeometry, Vector3 } from 'three'
import { audio } from '../../audio/engine'
import type { SceneRange } from '../../content/film'
import { film } from '../../engine/director'
import { fx } from '../../engine/fx'
import { bump, rng, smoothstep } from '../../engine/math'
import { makeTriggers } from '../../engine/triggers'
import { mixPose, newPose, POSES, preloadArms, useArm } from '../../gl/parts/arm'
import { buildFigure, useFigureSource, type FigurePose } from '../../gl/parts/figure'
import { Animator, drive, overlay, type MKey } from '../../gl/motion/animator'
import { useMotionLibrary } from '../../gl/motion/clips'
import { view } from '../../engine/anchors'
import { painted } from '../../gl/materials/painted'
import { makeDust } from '../../gl/parts/Dust'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { SceneSpec } from '../types'
import { canvasTex, glow, hemi, instanced, light, O3, setInstance, silhouette, useBaked, within } from '../kit'
import { P } from '../poses'
import { mixArgs, povPlace, type PovArgs } from '../pov'

preloadArms(['adult'])

const O = new Vector3(O3.x, 0, O3.z - 600)
/** The beats (scene-local u). */
const T = { shove: 0.7, hit1: 1.6, taken: 2.2, hit2: 2.8, shutter: 3.3, down: 3.7, raise: 4.0, stop: 4.35 }
const HITS = [T.hit1, T.hit2, T.shutter]
const DROPS = 90

/** Our right arm: guard (low, fist up) and full extension (the punch). */
const GUARD: PovArgs = { shoulder: [0.2, -0.32, 0.08], wrist: [0.12, -0.2, -0.32], pole: [0.8, -0.6, 0], fingers: [-0.15, 0.85, -0.5], palm: [-0.9, 0.1, -0.3] }
const PUNCH: PovArgs = { shoulder: [0.16, -0.28, -0.05], wrist: [0.02, -0.06, -0.7], pole: [0.8, -0.6, 0], fingers: [-0.05, 0.1, -1], palm: [-0.2, -0.95, -0.2] }
const RAISED: PovArgs = { shoulder: [0.2, -0.25, 0.08], wrist: [0.1, 0.12, -0.3], pole: [0.8, -0.2, 0.4], fingers: [-0.1, 0.9, -0.3], palm: [-0.4, 0, -1] }

/** His right hand thrown at our face (the hit we take): torso turned into it, weight forward. */
const PUNCH_US: FigurePose = {
  upperarm_r: [-0.08, 0.12, 1], lowerarm_r: [0, 0.1, 1], hand_r: [0, 0.05, 1],
  upperarm_l: [0.35, -0.6, 0.7], lowerarm_l: [-0.15, 0.9, 0.4], hand_l: [0, 1, 0.2],
  spine_02: [0, 1, 0.2], spine_03: [0, 1, 0.25], chestFwd: [0.45, 0, 0.9],
}
/** What he does, keyed on u: squared up, the shove, then the guard until the shutter. */
const HIM: MKey[] = [
  [0, { clip: 'wait_man', loop: true, t0: 2 }],
  [0.45, P.shove, 0.15],
  [0.9, { clip: 'box_guard', loop: true }, 0.25],
  [3.3, P.hit, 0.12],
  [3.7, P.down, 0.15],
]

function Fight({ range: r }: { range: SceneRange }) {
  const body = useFigureSource()
  const arm = useArm('adult', { sleeve: '#121214' })
  const shirt = useMemo(() => painted({ color: '#e9e6df', roughness: 0.85, rim: [1, 0.8, 0.5, 0.4] }), [])
  const him = useMemo(() => buildFigure(body, { material: painted({ color: '#5a3a2a', roughness: 0.6, rim: [1, 0.7, 0.4, 0.4] }), top: shirt, bottom: painted({ color: '#1c2230', roughness: 0.8 }), scale: 1.06 }), [body, shirt])
  useMotionLibrary()
  // his living layer: heavy breath, a little heavier follow-through than calm people
  const anim = useMemo(() => new Animator(him, { seed: 3, breath: 1.6, softness: 1.15 }), [him])
  const baked = useBaked({ phone: P.phoneUp }, { cell: 0.025 })
  const crowd = useMemo(() => {
    const rr = rng(61)
    const items = Array.from({ length: 11 }, (_, i) => {
      const a = -1.2 + (i / 10) * 2.4
      return { p: [O.x + Math.sin(a) * 6.5, 0, O.z - 2 - Math.cos(a) * 5.5 + rr()] as const, r: [0, Math.PI + a * 0.8, 0] as const, s: 0.95 + rr() * 0.1 }
    })
    const people = instanced(baked.phone, silhouette('#0e0d0f', [1, 0.55, 0.25, 0.5]), items)
    // (items are kept so each filmer can sway on the spot every frame)
    const screens = instanced(new PlaneGeometry(0.08, 0.14), glow('#eef3ff'), items.map((it) => ({ p: [it.p[0] - Math.sin(it.r[1]) * 0.42, 1.62, it.p[2] - Math.cos(it.r[1]) * 0.42] as const, r: it.r })))
    return { people, screens, items }
  }, [baked])
  // ambience: moths and dust under the sodium lamp
  const moths = useMemo(() => makeDust({ count: 320, center: [O.x + 1.5, 3.8, O.z - 1.5], size: [3, 3, 3], seed: 144, brightness: 2, pointSize: 1.3 }), [])
  const asphalt = useMemo(() => painted({ color: '#151516', roughness: 0.4, metalness: 0.25, detail: [0.15, 2.5, 0.15, 0.2] }), [])
  const shutterMat = useMemo(
    () =>
      painted({
        roughness: 0.55,
        metalness: 0.5,
        map: canvasTex(256, 256, (c, w, h) => {
          c.fillStyle = '#5c6066'
          c.fillRect(0, 0, w, h)
          for (let y = 0; y < h; y += 8) {
            c.fillStyle = 'rgba(255,255,255,0.1)'
            c.fillRect(0, y, w, 3)
            c.fillStyle = 'rgba(0,0,0,0.3)'
            c.fillRect(0, y + 4, w, 3)
          }
        }),
      }),
    [],
  )
  // the blood smear left on the shutter (fades in after the slam)
  const smear = useMemo(
    () =>
      canvasTex(128, 256, (c, _w, h) => {
        const g = c.createLinearGradient(0, 0, 0, h)
        g.addColorStop(0, 'rgba(110,0,10,0.95)')
        g.addColorStop(1, 'rgba(110,0,10,0)')
        c.fillStyle = g
        for (let i = 0; i < 7; i++) c.fillRect(20 + i * 12 + Math.sin(i) * 4, 10, 6 + (i % 3) * 3, h * (0.5 + 0.5 * Math.abs(Math.sin(i * 2.3))))
      }),
    [],
  )
  // blood droplets: seeded velocities per hit; flight is pure arithmetic on (u − hit)
  const drops = useMemo(() => {
    const im = new InstancedMesh(new SphereGeometry(0.012, 6, 4), painted({ color: '#5a0008', roughness: 0.2, metalness: 0.1, emissive: '#2a0004', emissiveIntensity: 0.5 }), DROPS)
    im.frustumCulled = false
    const rr = rng(62)
    const vel = Array.from({ length: DROPS }, () => new Vector3((rr() - 0.5) * 2.2, 0.6 + rr() * 2.2, (rr() - 0.3) * 1.6))
    const size = Array.from({ length: DROPS }, () => 0.5 + rr() * 1.6)
    return { im, vel, size }
  }, [])
  const blood = useMemo(() => new Color('#7a0010'), [])
  const white = useMemo(() => new Color('#e9e6df'), [])
  const trig = useMemo(() => makeTriggers(), [])
  const tmp = useMemo(() => ({ at: new Vector3(), face: new Vector3(), head: new Vector3(), m: new Matrix4(), v: new Vector3(), pose: newPose() }), [])

  useSceneFrame(r, (u) => {
    const p = trig.step(u)
    hemi([0.025, 0.03, 0.05], [0.04, 0.022, 0.01])
    // one sodium lamp overhead, the crowd's screens as a cold fill
    light(O.x + 1.5, 5.5, O.z - 1.5, 14, '#ff8c1a', 5)
    light(O.x, 1.7, O.z - 5, 6, '#cfe2ff', 0.6)

    // ── him: squared up, shoves, guards, takes hits, goes into the shutter, goes down ──
    // position: close in front, knocked back on each hit, into the shutter, then on the ground
    const back = smoothstep(T.hit1, T.hit1 + 0.2, u) * 0.4 + smoothstep(T.hit2, T.shutter, u) * 1.4
    const dz = -1.15 - back
    // each blow we land: his head snaps (a pose mixed in for a beat) and the springs get a kick
    let hitW = 0
    for (const h of [T.hit1, T.hit2]) hitW = Math.max(hitW, bump(u, h - 0.02, h + 0.45, 0.35))
    const punchW = bump(u, T.taken - 0.22, T.taken + 0.18, 0.45)
    if (trig.crossed(p, u, T.hit1) || trig.crossed(p, u, T.hit2)) {
      anim.kick('neck_01', 2.5, 0, -7)
      anim.kick('headFwd', 6, 3, -2)
      anim.kick('spine_03', 1.5, 0, -4)
      anim.kick('chestFwd', 3, 0, 0)
    }
    if (trig.crossed(p, u, T.shutter)) anim.kick('spine_02', 0, 0, -6)
    // eyes on ours until he goes down; out of breath as it goes on
    anim.lookAt = u < T.down && view.camera ? view.camera.position : null
    anim.breath = 1.4 + smoothstep(T.hit1, T.down, u) * 1.4
    drive(anim, HIM, u, tmp.at.set(O.x + 0.05, 0, O.z + dz), tmp.face.set(0, 0, 1), 0, (m) => {
      overlay(m, PUNCH_US, punchW)
      overlay(m, P.hit, hitW * 0.7)
    })
    if (u >= T.down) {
      // lay him on his back: rotate the whole figure about its feet
      const k = smoothstep(T.down - 0.05, T.down + 0.25, u)
      him.root.rotation.x = -k * Math.PI / 2
      him.root.position.y = 0.12 * k
    } else him.root.rotation.x = 0
    // the filmers shift their weight and track the action with their phones
    crowd.items.forEach((it, i) => {
      const sw = Math.sin(film.clock * (0.6 + (i % 4) * 0.13) + i * 1.7)
      setInstance(crowd.people, i, { p: [it.p[0] + sw * 0.03, 0, it.p[2]], r: [0, it.r[1] + sw * 0.06, sw * 0.012], s: it.s })
    })
    // the shirt reddens with each hit
    shirt.color.copy(white).lerp(blood, smoothstep(T.hit1, T.stop, u) * 0.55)

    // ── our arm: guard → punch → guard → punch → … → raised fist that stops and opens ──
    let k = 0
    for (const h of HITS) k = Math.max(k, bump(u, h - 0.15, h + 0.12, 0.5))
    const raise = smoothstep(T.raise - 0.2, T.raise, u)
    const open = smoothstep(T.stop, T.stop + 0.25, u)
    const args = mixArgs(mixArgs(GUARD, PUNCH, k), RAISED, raise)
    mixPose(POSES.fist, POSES.open, open, tmp.pose)
    const show = smoothstep(0.4, 0.8, u) * (1 - smoothstep(5.2, 5.6, u))
    arm.root.visible = show > 0.01
    if (arm.root.visible) povPlace(arm, args, tmp.pose)

    // ── blood: a burst from his face at each hit, then gravity ─────────────────────────
    him.bonePos('head', tmp.head)
    let n = 0
    for (let h = 0; h < HITS.length; h++) {
      const t = u - HITS[h]
      for (let i = 0; i < DROPS / 3; i++, n++) {
        const vv = tmp.v.copy(drops.vel[n])
        const tt = Math.max(0, t) * 0.55
        const x = tmp.head.x + vv.x * tt
        const y = Math.max(0.01, tmp.head.y + vv.y * tt - 4.9 * tt * tt)
        const z = tmp.head.z + vv.z * tt
        const s = t > 0 ? drops.size[n] : 0
        tmp.m.makeScale(s, s * (y <= 0.011 ? 0.15 : 1), s).setPosition(x, y, z)
        drops.im.setMatrixAt(n, tmp.m)
      }
      if (trig.crossed(p, u, HITS[h])) {
        audio.cue(h % 2 ? 'punch1' : 'punch0', { gain: 0.9 })
        if (h === 2) audio.cue('metal', { gain: 0.8 })
      }
    }
    drops.im.instanceMatrix.needsUpdate = true
    // impacts: a jolt; the hit we take: a lurch and red at the edges
    for (const h of HITS) fx.shake += bump(u, h, h + 0.12, 0.5) * 0.02
    const taken = bump(u, T.taken, T.taken + 0.3, 0.4)
    fx.shake += taken * 0.05
    fx.blood += taken * 0.8
    fx.ca += taken * 0.6
    if (trig.crossed(p, u, T.taken)) audio.cue('punch1', { gain: 1, rate: 0.8 })
    if (trig.crossed(p, u, T.shove)) audio.cue('thud', { gain: 0.6, rate: 1.4 })
    if (trig.crossed(p, u, T.stop + 0.2)) audio.cue('tinnitus', { gain: 0.5 })
    fx.flash += smoothstep(5.6, 6, u) * 0.6 * within(u, r.length)
  })

  return (
    <SceneRoot range={r}>
      <mesh position={[O.x, 0, O.z - 2]} rotation-x={-Math.PI / 2} material={asphalt} receiveShadow>
        <planeGeometry args={[30, 30]} />
      </mesh>
      {/* the rolling shutter behind him, and his blood on it after the slam */}
      <mesh position={[O.x, 1.6, O.z - 3.05]} material={shutterMat} receiveShadow>
        <boxGeometry args={[4, 3.2, 0.1]} />
      </mesh>
      <mesh position={[O.x + 0.1, 1.45, O.z - 2.99]}>
        <planeGeometry args={[0.6, 1.3]} />
        <meshBasicMaterial map={smear} transparent opacity={1} toneMapped={false} depthWrite={false} />
      </mesh>
      <mesh position={[O.x + 1.5, 2.8, O.z - 1.5]} material={glow('#ffb05a')}>
        <boxGeometry args={[0.6, 0.1, 0.25]} />
      </mesh>
      <mesh position={[O.x + 2.2, 2.8, O.z - 1.5]} material={painted({ color: '#222' })}>
        <boxGeometry args={[0.12, 5.6, 0.12]} />
      </mesh>
      <primitive object={him.root} />
      <primitive object={crowd.people} />
      <primitive object={crowd.screens} />
      <primitive object={drops.im} />
      <primitive object={moths} />
      <primitive object={arm.root} />
    </SceneRoot>
  )
}

const v = (x: number, y: number, z: number) => [O.x + x, y, O.z + z] as const

export const fightSpec: SceneSpec = {
  id: 'p3.fight',
  Component: Fight,
  camera: [
    { u: 0, pos: v(0, 1.72, 1.6), at: v(0, 1.6, -2), fov: 58, cut: true, hand: 1.6 },
    { u: 0.8, pos: v(0, 1.7, 0.6), at: v(0, 1.75, -2), fov: 56 },
    { u: 1.6, pos: v(0.04, 1.7, 0.1), at: v(0, 1.75, -2), fov: 54, hand: 2.4 },
    { u: 2.25, pos: v(-0.15, 1.62, 0.3), at: v(0.6, 1.5, -2), fov: 56, roll: 0.15 },
    { u: 3.0, pos: v(0, 1.7, -0.6), at: v(0, 1.6, -3), fov: 54 },
    { u: 3.8, pos: v(0, 1.75, -1.2), at: v(0, 0.3, -2.6), fov: 56 },
    { u: 4.6, pos: v(0, 1.7, -1.1), at: v(0, 0.5, -2.6), fov: 56, tension: 0.6, hand: 1.2 },
    { u: 5.4, pos: v(0, 1.7, -0.6), at: v(-3, 1.6, -4), fov: 60 },
    { u: 6, pos: v(0, 1.7, -0.4), at: v(3, 1.6, -4), fov: 60 },
  ],
  look: [
    { u: 0, veilBlack: 0.9, veilWhite: 0, exposure: 0.3, saturation: 1.15, contrast: 1.2, tint: [1.1, 0.95, 0.86], paint: 0.45, ink: 0.55, bloom: 1.1, vignette: 0.6, grain: 0.45, paper: 0.1 },
    { u: 0.4, veilBlack: 0 },
    { u: 4.4, saturation: 1.15 },
    { u: 5.5, saturation: 0.6, exposure: 0.1 },
  ],
  fog: { color: '#0e1a2b', near: 8, far: 40 },
}
