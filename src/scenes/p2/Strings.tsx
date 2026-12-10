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
import { BoxGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, RingGeometry, TorusGeometry, Vector3 } from 'three'
import { audio, type Cue } from '../../audio/engine'
import type { SceneRange } from '../../content/film'
import { fx } from '../../engine/fx'
import { smoothstep } from '../../engine/math'
import { makeTriggers } from '../../engine/triggers'
import { painted, triSet } from '../../gl/materials/painted'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { SceneSpec } from '../types'
import { hemi, light, O2, skyMaterial, sun, within } from '../kit'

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
  const top = useMemo(() => painted({ color: '#e7c08a', roughness: 0.55, tri: { set: wood, scale: 0.06, normal: 0.6, rough: 0.3, tint: [1.45, 1.2, 0.85] } }), [wood])
  const steel = useMemo(() => painted({ color: '#d8d4cc', roughness: 0.25, metalness: 1, rim: [1, 0.9, 0.75, 0.6] }), [])
  const bronze = useMemo(() => painted({ color: '#b98a4a', roughness: 0.3, metalness: 1, rim: [1, 0.85, 0.6, 0.5] }), [])
  const ebony = useMemo(() => painted({ color: '#1a1412', roughness: 0.5 }), [])
  const ghost = useMemo(() => new MeshBasicMaterial({ color: '#fff1d0', transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), [])
  const trig = useMemo(() => makeTriggers(), [])
  // a late-afternoon sky: amber at the horizon, dusty blue above
  const sky = useMemo(() => skyMaterial([0.18, 0.28, 0.42], [0.85, 0.55, 0.3], [1.0, 0.78, 0.5]), [])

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

  // the harmonium: a carved box, a row of keys, and bellows behind that breathe
  const harmonium = useMemo(() => {
    const g = new Group()
    g.position.set(O.x + 17, 0, O.z - 46)
    g.rotation.y = -0.5
    const case_ = painted({ color: '#5a1e14', roughness: 0.5, bands: 0.1, rim: [1, 0.6, 0.4, 0.3] })
    const body = new Mesh(new BoxGeometry(9, 4.2, 5), case_)
    body.position.y = 2.1
    body.castShadow = true
    g.add(body)
    const ivory = painted({ color: '#f1e7d0', roughness: 0.4 })
    for (let k = 0; k < 18; k++) {
      const key = new Mesh(new BoxGeometry(0.44, 0.18, 1.2), ivory)
      key.position.set(-3.9 + k * 0.46, 4.25, 2.1)
      g.add(key)
      if ([1, 2, 4, 5, 6].includes(k % 7)) {
        const b = new Mesh(new BoxGeometry(0.24, 0.22, 0.7), ebony)
        b.position.set(-3.9 + k * 0.46 - 0.23, 4.4, 1.85)
        g.add(b)
      }
    }
    const bellows = new Group()
    bellows.position.set(0, 2.2, -2.5)
    const cloth = painted({ color: '#2b1a14', roughness: 0.9, side: DoubleSide })
    for (let k = 0; k < 7; k++) {
      const fold = new Mesh(new BoxGeometry(8.6 - (k % 2) * 0.4, 3.8 - (k % 2) * 0.3, 0.3), cloth)
      fold.position.z = -k * 0.3
      bellows.add(fold)
    }
    g.add(bellows)
    return { g, bellows }
  }, [ebony])

  // the Casio: white stepping-stone keys under our path, black keys between them
  const keys = useMemo(() => {
    const white = painted({ color: '#e9e6df', roughness: 0.35 })
    const black = painted({ color: '#121214', roughness: 0.3 })
    return KEYS.map((z, i) => {
      const k = new Mesh(new BoxGeometry(2.8, 0.5, 1.32), white)
      k.position.set(O.x + 0.55, 0.25, O.z + z)
      k.castShadow = k.receiveShadow = true
      const b = i % 7 === 2 || i % 7 === 6 ? null : new Mesh(new BoxGeometry(1.5, 0.62, 0.7), black)
      if (b) b.position.set(O.x + 0.55 - 0.65, 0.31, O.z + z - 0.72)
      return { k, b }
    })
  }, [])

  useSceneFrame(r, (u) => {
    const p = trig.step(u)
    const cz = O.z + 6 - (Math.max(0, u) / r.length) * 96
    // late-afternoon sun, low and gold
    sun([0.6, 0.45, 0.3], [1, 0.78, 0.5], 2.8, new Vector3(O.x, 0, cz - 10))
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
    harmonium.bellows.scale.z = 0.6 + br * 0.9
    light(harmonium.g.position.x - 3, 5, harmonium.g.position.z + 5, 12, '#ffcc88', 0.8)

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
      <mesh position={[O.x - 15, 0.02, O.z - 58]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[7.5, 64]} />
        <meshBasicMaterial color="#090605" />
      </mesh>
      {[8.1, 8.6, 9.4].map((rr, i) => (
        <mesh key={i} position={[O.x - 15, 0.03, O.z - 58]} rotation-x={-Math.PI / 2} material={i === 1 ? bronze : ebony}>
          <primitive object={new RingGeometry(rr, rr + 0.18, 96)} attach="geometry" />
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
    { u: 2.8, pos: v(1.1, 1.7, -42), at: v(9, 2.4, -50), fov: 56 },
    { u: 4.0, pos: v(0.55, 2.0, -74), at: v(0.4, 0.4, -88), fov: 56 },
    { u: 5, pos: v(0.6, 2.1, -90), at: v(0.4, 4, -110), fov: 58 },
  ],
  look: [
    { u: 0, veilWhite: 0.9, exposure: 0.15, saturation: 1.15, contrast: 1.06, paint: 0.5, ink: 0.6, inkFar: 80, bloom: 0.55, vignette: 0.35, paper: 0.4, grain: 0.25, tint: [1.04, 1, 0.94] },
    { u: 0.5, veilWhite: 0 },
  ],
  fog: { color: '#e6b07a', near: 60, far: 300 },
}
