// 02.2 — Strings, keys and bellows. The ground is the top of a guitar so large it is a
// landscape: warm spruce, the sound hole a dark crater ringed by a rosette, six strings running
// to the horizon at knee height. As we scroll they are plucked one after another and shiver.
// To the right a harmonium the size of a building breathes (its bellows open and close). Ahead
// the Casio's keys are stepping stones; each one sinks and sounds as we cross it. At the end a
// string snaps loose and the frame floods white (the hidden cut into the court).
//
// HOW (learning notes):
//  • A vibrating string is drawn as the string plus two faint "ghost" copies offset either side;
//    their offset and opacity follow a decaying sine (amplitude·e^(−t·k)·sin(ωt)). It reads as
//    motion blur on a real string, for three meshes instead of a deforming one.
//  • Keys press when the camera passes over them (scene time → camera z), and each one fires its
//    note exactly once per pass (`makeTriggers`).

import { useMemo } from 'react'
import { CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, RingGeometry, SphereGeometry, TorusGeometry, Vector3, type BufferGeometry, type Material } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { audio, type Cue } from '../../audio/engine'
import type { SceneRange } from '../../content/film'
import { fx } from '../../engine/fx'
import { film } from '../../engine/director'
import { damp, smoothstep } from '../../engine/math'
import { makeTriggers } from '../../engine/triggers'
import { painted, triSet } from '../../gl/materials/painted'
import { mixPose, newPose, POSES, useArm } from '../../gl/parts/arm'
import { touchFar } from '../pov'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { SceneSpec } from '../types'
import { camPoint, hemi, light, O2, skyMaterial, sun, within } from '../kit'

const O = new Vector3(O2.x, 0, O2.z - 220)
const STRING_X = [-2.75, -1.65, -0.55, 0.55, 1.65, 2.75]
const STRING_Y = 0.62
/** Pluck times (scene-local u) per string, in the order they ring. */
const PLUCK = [0.5, 0.95, 1.4, 1.85, 2.3, 2.75]
const NOTES: Cue[] = ['pluckD', 'pluckA', 'pluckF', 'pluckD', 'pluckA', 'pluckF']
/** The Casio keys: z positions of the stepping stones (relative to O). */
const KEYS = Array.from({ length: 11 }, (_, i) => -74 - i * 1.45)

function Strings({ range: r }: { range: SceneRange }) {
  const wood = useMemo(() => triSet('wood049'), [])
  const top = useMemo(() => painted({ color: '#e7c08a', roughness: 0.25, spec: 1.3, tri: { set: wood, scale: 0.06, normal: 0.35, rough: 0.2, tint: [2.1, 1.75, 1.25] } }), [wood])
  const steel = useMemo(() => painted({ color: '#d8d4cc', roughness: 0.25, spec: 2, rim: [1, 0.9, 0.75, 0.6] }), [])
  const bronze = useMemo(() => painted({ color: '#b98a4a', roughness: 0.3, spec: [2, 1.5, 0.8], rim: [1, 0.85, 0.6, 0.5] }), [])
  const ebony = useMemo(() => painted({ color: '#1a1412', roughness: 0.5 }), [])
  const ghost = useMemo(() => new MeshBasicMaterial({ color: '#fff1d0', transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), [])
  const trig = useMemo(() => makeTriggers(), [])
  const arm = useArm('teen', { sleeve: '#3a86c8' })
  const pose = useMemo(newPose, []), aim = useMemo(() => new Vector3(), []), side = useMemo(() => new Vector3(O.x, 0, 0), [])
  // a late-afternoon sky: amber at the horizon, dusty blue above
  const sky = useMemo(() => skyMaterial([0.1, 0.2, 0.32], [0.55, 0.34, 0.18], [0.8, 0.5, 0.24]), [])

  // six strings (wound bass strings in bronze, the top two plain steel) + two ghosts each
  const strings = useMemo(
    () =>
      STRING_X.map((x, i) => {
        const radius = 0.05 - i * 0.006
        const g = new CylinderGeometry(radius, radius, 240, 8)
        g.rotateX(Math.PI / 2)
        const m = new Mesh(g, i < 4 ? bronze : steel)
        m.position.set(O.x + x, STRING_Y, O.z - 80)
        m.castShadow = true
        const ghosts = [-1, 1].map(() => {
          const gm = new Mesh(g, ghost.clone())
          gm.position.copy(m.position)
          return gm
        })
        return { m, ghosts }
      }),
    [bronze, steel, ghost],
  )

  // the harmonium: teak case with carved panels and brass, ivory keys toward us, pleated bellows
  const harmonium = useMemo(() => {
    const g = new Group()
    g.position.set(O.x + 13, 0, O.z - 52)
    g.rotation.y = -0.95
    const teak = painted({ color: '#a8603a', roughness: 0.4, spec: 1.2, tri: { set: wood, scale: 0.25, normal: 0.5, rough: 0.3, tint: [1.5, 1.0, 0.75] } })
    const brass = painted({ color: '#d8a445', roughness: 0.25, spec: [2.2, 1.6, 0.8] })
    const ivory = painted({ color: '#f1e7d0', roughness: 0.3 })
    const put = (geo: BufferGeometry, m: Material, x: number, y: number, z: number, to: Group = g) => {
      const o = new Mesh(geo, m)
      o.position.set(x, y, z)
      o.castShadow = o.receiveShadow = true
      to.add(o)
      return o
    }
    put(new RoundedBoxGeometry(10, 3.4, 4.6, 4, 0.16), teak, 0, 1.75, 0)
    put(new RoundedBoxGeometry(10.5, 0.35, 5, 3, 0.1), teak, 0, 0.2, 0)
    put(new RoundedBoxGeometry(10, 1.3, 2.2, 4, 0.14), teak, 0, 3.95, -1.2)
    // carved front: five sunk panels, each with a brass rosette of petals
    for (let k = 0; k < 5; k++) {
      const x = -3.9 + k * 1.95
      put(new TorusGeometry(0.72, 0.07, 8, 40), brass, x, 1.8, 2.32)
      for (let a = 0; a < 8; a++) {
        const p = put(new SphereGeometry(0.2, 12, 8), teak, x + Math.cos((a * Math.PI) / 4) * 0.38, 1.8 + Math.sin((a * Math.PI) / 4) * 0.38, 2.32)
        p.scale.set(1.3, 0.6, 0.5)
        p.rotation.z = (a * Math.PI) / 4
      }
      put(new SphereGeometry(0.14, 14, 10), brass, x, 1.8, 2.36)
    }
    // stops along the front rail
    for (let k = 0; k < 7; k++) {
      put(new CylinderGeometry(0.05, 0.05, 0.4, 10).rotateX(Math.PI / 2), brass, -3.6 + k * 1.2, 3.05, 2.45)
      put(new SphereGeometry(0.14, 16, 12), ivory, -3.6 + k * 1.2, 3.05, 2.7)
    }
    const played: Mesh[] = []
    for (let k = 0; k < 20; k++) {
      played.push(put(new RoundedBoxGeometry(0.45, 0.2, 1.9, 2, 0.04), ivory, -4.5 + k * 0.474, 3.56, 1.15))
      if ([1, 2, 4, 5, 6].includes(k % 7)) put(new RoundedBoxGeometry(0.26, 0.26, 1.15, 2, 0.05), ebony, -4.5 + k * 0.474 - 0.237, 3.72, 0.75)
    }
    // the bellows stand up behind and fan open: each fold is hinged at the bottom
    const cloth = painted({ color: '#7c1f2a', roughness: 0.85, side: DoubleSide })
    const folds = Array.from({ length: 9 }, (_, k) => {
      const h = new Group()
      h.position.set(0, 0.5, -2.3)
      put(new RoundedBoxGeometry(9.2 - (k % 2) * 0.5, 4.6 - (k % 2) * 0.4, 0.1, 2, 0.04), k === 8 ? teak : cloth, 0, 2.3, 0, h)
      g.add(h)
      return h
    })
    return { g, folds, played }
  }, [ebony, wood])

  // the Casio: white stepping-stone keys under our path, black keys between them
  const keys = useMemo(() => {
    const white = painted({ color: '#e9e6df', roughness: 0.35 })
    const black = painted({ color: '#121214', roughness: 0.3 })
    return KEYS.map((z, i) => {
      const k = new Mesh(new RoundedBoxGeometry(2.8, 0.5, 1.36, 3, 0.07), white)
      k.position.set(O.x + 0.55, 0.25, O.z + z)
      k.castShadow = k.receiveShadow = true
      const b = i % 7 === 2 || i % 7 === 6 ? null : new Mesh(new RoundedBoxGeometry(1.5, 0.7, 0.7, 3, 0.08), black)
      if (b) b.position.set(O.x + 0.55 - 0.65, 0.31, O.z + z - 0.72)
      return { k, b }
    })
  }, [])

  useSceneFrame(r, (u) => {
    const p = trig.step(u)
    const cz = O.z + 6 - (Math.max(0, u) / r.length) * 96
    // late-afternoon sun, low and gold
    sun([-0.55, 0.5, 0.6], [1, 0.82, 0.58], 3.2, new Vector3(O.x, 0, cz - 10))
    hemi([0.3, 0.26, 0.2], [0.24, 0.16, 0.08])
    light(O.x + 0.5, 2.2, cz - 2, 6, '#ffd9a0', 0.7)
    light(O.x - 14, 1, O.z - 60, 14, '#ff9f4a', 0.6)

    // plucks: each string rings with a decaying shimmer; its note plays once
    strings.forEach((s, i) => {
      const t = u - PLUCK[i]
      const a = t > 0 ? Math.exp(-t * 2.2) : 0
      const wob = Math.sin(t * 42) * 0.06 * a
      s.ghosts.forEach((gm, k) => {
        gm.position.y = STRING_Y + (k ? 1 : -1) * (0.03 * a + Math.abs(wob))
        ;(gm.material as MeshBasicMaterial).opacity = 0.35 * a
        gm.visible = a > 0.01
      })
      if (trig.crossed(p, u, PLUCK[i])) audio.cue(NOTES[i], { gain: 0.55, pan: STRING_X[i] / 4 })
    })
    // the snap: string 4 whips upward and away at the end, then white
    const snap = smoothstep(4.45, 4.9, u)
    strings[3].m.position.y = STRING_Y + snap * snap * 6
    strings[3].m.rotation.x = snap * 0.3
    if (trig.crossed(p, u, 4.45)) audio.cue('pluckA', { gain: 0.9, rate: 1.5 })
    fx.flash += smoothstep(4.55, 5, u) * 1.2 * within(u, r.length)

    // the harmonium breathes (bellows open and close, slowly)
    const br = 0.5 + 0.5 * Math.sin(u * 2.4)
    harmonium.folds.forEach((f, k) => (f.rotation.x = -(k / 8) * (0.15 + br * 0.65)))
    // a slow three-note chord walks along its keys
    harmonium.played.forEach((m, k) => (m.rotation.x = [2, 6, 9].includes((k + Math.floor(film.clock * 0.6) * 2) % 20) ? 0.07 : 0))
    light(harmonium.g.position.x - 6, 6, harmonium.g.position.z + 7, 20, '#ffd9a0', 9)
    // our hand plucks: it waits low, dips to the string, and springs off as the note rings
    const near = PLUCK.reduce((b, t, i) => (Math.abs(u - t) < Math.abs(u - PLUCK[b]) ? i : b), 0)
    const lag = u - PLUCK[near]
    const show = smoothstep(0.15, 0.4, u) * (1 - smoothstep(2.95, 3.2, u))
    arm.root.visible = show > 0.01
    if (arm.root.visible) {
      const dip = lag < 0 ? smoothstep(-0.2, -0.02, lag) : 1 - smoothstep(0, 0.1, lag)
      // the string a little ahead of us, in reach of the eye if not of the arm
      // (strings far to the side are touched further off, so the hand stays in frame)
      camPoint(0, 0, 0, aim)
      const off = Math.abs(O.x + STRING_X[near] - aim.x)
      aim.set(O.x + STRING_X[near], STRING_Y, aim.z - Math.max(2.4, off * 2.6))
      const up: [number, number, number] = [0.02, 0.07 * (1 - dip) - (1 - show) * 0.4, 0.03]
      mixPose(POSES.relaxed, POSES.point, 0.35 + 0.35 * dip, pose)
      // the finger follows its string from side to side, smoothly between plucks
      side.x = damp(side.x, aim.x, 14, film.dt)
      aim.x = side.x
      touchFar(arm, aim, 0.46, { shoulder: [0.24, -0.36, 0], pole: [0.8, -0.6, 0.2], fingers: [-0.35, -0.45, -0.8], palm: [-0.3, -0.85, 0.4] }, pose, 'index', up)
    }

    // keys sink as we cross them and sound once
    keys.forEach(({ k }, i) => {
      const d = cz - (O.z + KEYS[i])
      const down = smoothstep(1.6, 0.2, Math.abs(d + 0.2))
      k.position.y = 0.25 - down * 0.12
      const at = ((O.z + 6 - (O.z + KEYS[i])) / 96) * r.length
      if (trig.crossed(p, u, at)) audio.cue(NOTES[i % 6], { gain: 0.35, rate: 2 })
    })
  })

  return (
    <SceneRoot range={r}>
      <mesh position={[O.x, 0, O.z - 60]} material={sky} renderOrder={-10}>
        <sphereGeometry args={[400, 32, 16]} />
      </mesh>
      {/* the guitar top: a plane of spruce, and the bridge we start from */}
      <mesh position={[O.x, 0, O.z - 80]} rotation-x={-Math.PI / 2} material={top} receiveShadow>
        <planeGeometry args={[90, 260]} />
      </mesh>
      <mesh position={[O.x, 0.35, O.z + 8]} material={ebony} castShadow>
        <boxGeometry args={[9, 0.7, 1.6]} />
      </mesh>
      {/* the sound hole: a dark crater with a rosette of rings */}
      <mesh position={[O.x - 11, 0.02, O.z - 50]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[7.5, 64]} />
        <meshBasicMaterial color="#090605" />
      </mesh>
      {/* its lip: the thickness of the top, catching the sun on the far side */}
      <mesh position={[O.x - 11, 0.03, O.z - 50]} rotation-x={Math.PI / 2} material={top} castShadow receiveShadow>
        <torusGeometry args={[7.6, 0.16, 12, 96]} />
      </mesh>
      {[8.1, 8.45, 8.8, 9.3, 9.7].map((rr, i) => (
        <mesh key={i} position={[O.x - 11, 0.03, O.z - 50]} rotation-x={-Math.PI / 2} material={i % 2 ? bronze : ebony}>
          <primitive object={new RingGeometry(rr, rr + 0.24, 96)} attach="geometry" />
        </mesh>
      ))}
      {strings.map((s, i) => (
        <group key={i}>
          <primitive object={s.m} />
          {s.ghosts.map((g, k) => (
            <primitive key={k} object={g} />
          ))}
        </group>
      ))}
      <primitive object={harmonium.g} />
      <primitive object={arm.root} />
      {keys.map(({ k, b }, i) => (
        <group key={i}>
          <primitive object={k} />
          {b && <primitive object={b} />}
        </group>
      ))}
      {/* tuning pegs on the horizon, like standing stones */}
      {[-1, 1].map((sd) =>
        [0, 1, 2].map((k) => (
          <mesh key={`${sd}${k}`} position={[O.x + sd * (9 + k * 3), 3, O.z - 200 - k * 8]} material={steel}>
            <primitive object={new TorusGeometry(2.2, 0.5, 12, 32)} attach="geometry" />
          </mesh>
        )),
      )}
    </SceneRoot>
  )
}

const v = (x: number, y: number, z: number) => [O.x + x, y, O.z + z] as const

export const stringsSpec: SceneSpec = {
  id: 'p2.strings',
  Component: Strings,
  camera: [
    { u: 0, pos: v(0, 2.4, 9), at: v(0, 1.2, -6), fov: 56, cut: true },
    { u: 1.4, pos: v(1.1, 1.9, -12), at: v(-3, 0.8, -32), fov: 56 },
    { u: 2.8, pos: v(1.1, 1.9, -38), at: v(8, 1.6, -50), fov: 56 },
    { u: 4.0, pos: v(0.55, 2.0, -74), at: v(0.4, 0.4, -88), fov: 56 },
    { u: 5, pos: v(0.6, 2.1, -90), at: v(0.4, 4, -110), fov: 58 },
  ],
  look: [
    { u: 0, veilWhite: 0.9, exposure: 0.15, saturation: 1.15, contrast: 1.06, paint: 0.5, ink: 0.6, inkFar: 80, bloom: 0.55, vignette: 0.35, paper: 0.4, grain: 0.25, tint: [1.04, 1, 0.94] },
    { u: 0.5, veilWhite: 0 },
  ],
  fog: { color: '#c98d50', near: 60, far: 300 },
}
