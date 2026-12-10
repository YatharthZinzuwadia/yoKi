// 02.3 — The court. An empty indoor basketball court, huge, the gloss floor holding the
// skylights. A ball bounces in from the left with real squash on each contact; we take it
// (it settles into a dribble just ahead of us, the rhythm set by the scroll), drive toward the
// hoop, rise, release — the ball arcs and drops through the net. Then the centre circle lifts
// off the floor and becomes a ring of light: the spotlight of the stage.
//
// HOW (learning notes):
//  • Every ball position is a function of scene time u (never simulated), so scrubbing back
//    replays it exactly. Bounces are parabolas y = h·4s(1−s) with the height decaying; on
//    contact the ball squashes (scale y down, x/z up) for a few hundredths of a unit.
//  • The court lines are one transparent canvas texture laid 2 mm above the floor.

import { useMemo } from 'react'
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SphereGeometry, TorusGeometry, Vector3 } from 'three'
import { audio } from '../../audio/engine'
import type { SceneRange } from '../../content/film'
import { fx } from '../../engine/fx'
import { lerp, range, smoothstep } from '../../engine/math'
import { makeTriggers } from '../../engine/triggers'
import { painted, triSet } from '../../gl/materials/painted'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { SceneSpec } from '../types'
import { camPoint, canvasTex, glow, hemi, light, O2, sun, within } from '../kit'

// (each Chapter 02 place sits ≥ 200 m from the next, so no geometry overlaps in the margins)
const O = new Vector3(O2.x, 0, O2.z - 560)
/** Court: 28 × 15 m, long axis along −Z; the hoop we attack is at the −Z end. */
const L = 28, Wd = 15
const RIM = new Vector3(O.x, 3.05, O.z - L / 2 + 1.6)
const BALL_R = 0.12

/** Court lines: boundary, half court, centre circle, keys, three-point arcs. */
function courtLines(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.clearRect(0, 0, w, h)
  const sx = w / Wd, sz = h / L
  ctx.lineWidth = 0.05 * sx
  ctx.strokeStyle = '#f4efe6'
  ctx.strokeRect(2, 2, w - 4, h - 4)
  ctx.beginPath()
  ctx.moveTo(0, h / 2)
  ctx.lineTo(w, h / 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(w / 2, h / 2, 1.8 * sx, 0, Math.PI * 2)
  ctx.stroke()
  for (const end of [0, 1]) {
    const y0 = end ? h : 0, dir = end ? -1 : 1
    // the key, painted court orange
    ctx.fillStyle = 'rgba(231,111,81,0.85)'
    ctx.fillRect(w / 2 - 2.45 * sx, y0 + (end ? -5.8 * sz : 0), 4.9 * sx, 5.8 * sz)
    ctx.strokeRect(w / 2 - 2.45 * sx, y0 + (end ? -5.8 * sz : 0), 4.9 * sx, 5.8 * sz)
    ctx.beginPath()
    ctx.arc(w / 2, y0 + dir * 5.8 * sz, 1.8 * sx, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(w / 2, y0 + dir * 1.6 * sz, 6.75 * sx, end ? Math.PI * 1.08 : 0.06 * Math.PI, end ? Math.PI * 1.92 : 0.94 * Math.PI)
    ctx.stroke()
  }
  // the centre circle filled orange too (it will lift off as the spotlight ring)
  ctx.fillStyle = 'rgba(231,111,81,0.85)'
  ctx.beginPath()
  ctx.arc(w / 2, h / 2, 1.8 * sx, 0, Math.PI * 2)
  ctx.fill()
}

/** Ball position at scene time u (world), plus whether it is touching the floor. */
function ballAt(u: number, out: Vector3, cam: Vector3): { contact: boolean; squash: number } {
  // 0.0–1.3: bounces in from the left side of the court, three bounces, decaying
  if (u < 1.3) {
    const k = range(u, 0, 1.3)
    const x = lerp(O.x - 7, cam.x + 0.25, k)
    const z = lerp(O.z + 3, cam.z - 1.3, k)
    const n = 3, seg = (k * n) % 1, i = Math.floor(k * n)
    const hgt = 2.6 * Math.pow(0.55, i)
    out.set(x, BALL_R + hgt * 4 * seg * (1 - seg), z)
    const c = Math.min(seg, 1 - seg)
    return { contact: c < 0.04, squash: Math.max(0, 1 - c / 0.04) }
  }
  // 1.3–3.4: the dribble, just ahead of us and right; one bounce per 0.22 units
  if (u < 3.4) {
    const s = ((u - 1.3) / 0.22) % 1
    camPoint(0.22, 0, -0.65, out)
    const hand = cam.y - 0.75
    const y = BALL_R + (hand - BALL_R) * Math.abs(Math.cos(s * Math.PI))
    out.y = y
    const c = Math.abs(s - 0.5)
    return { contact: c < 0.05, squash: Math.max(0, 1 - c / 0.05) }
  }
  // 3.4–3.75: gathered up to the chest, then the shot from above the head
  if (u < 3.75) {
    camPoint(0.08, -0.35 + range(u, 3.4, 3.75) * 0.6, -0.55, out)
    return { contact: false, squash: 0 }
  }
  // 3.75–4.6: the arc to the rim (released from above the head), then through the net
  const k = range(u, 3.75, 4.55)
  const from = new Vector3()
  camPoint(0.05, 0.3, -0.5, from)
  const x = lerp(from.x, RIM.x, k), z = lerp(from.z, RIM.z, k)
  // a straight line from the hand to the rim, lifted by a parabola 2.1 m high at mid-flight
  const y = lerp(from.y, RIM.y + 0.05, k) + 2.1 * 4 * k * (1 - k)
  out.set(x, y, z)
  if (u > 4.55) out.set(RIM.x, RIM.y - range(u, 4.55, 4.9) * 2.9, RIM.z)
  return { contact: false, squash: 0 }
}

function Court({ range: r }: { range: SceneRange }) {
  const floorTex = useMemo(() => triSet('woodfloor041'), [])
  const floor = useMemo(() => painted({ color: '#d9a066', roughness: 0.22, metalness: 0.05, tri: { set: floorTex, scale: 0.35, normal: 0.5, rough: 0.25, tint: [1.4, 1.1, 0.8] } }), [floorTex])
  const lines = useMemo(() => canvasTex(750, 1400, courtLines), [])
  const wall = useMemo(() => painted({ color: '#1d2b3a', roughness: 0.85, bands: 0.12 }), [])
  const seat = useMemo(() => painted({ color: '#264653', roughness: 0.6 }), [])
  const orange = useMemo(() => painted({ color: '#e76f51', roughness: 0.35, metalness: 0.4, rim: [1, 0.6, 0.4, 0.5] }), [])
  const ballMat = useMemo(
    () =>
      painted({
        roughness: 0.75,
        map: canvasTex(256, 128, (c, w, h) => {
          c.fillStyle = '#d2601a'
          c.fillRect(0, 0, w, h)
          c.strokeStyle = '#1c0f08'
          c.lineWidth = 4
          for (const x of [w * 0.25, w * 0.5, w * 0.75]) {
            c.beginPath()
            c.moveTo(x, 0)
            c.lineTo(x, h)
            c.stroke()
          }
          c.beginPath()
          c.moveTo(0, h / 2)
          c.lineTo(w, h / 2)
          c.stroke()
        }),
      }),
    [],
  )
  const ball = useMemo(() => new Mesh(new SphereGeometry(BALL_R, 32, 20), ballMat), [ballMat])
  // the hoop: pole, backboard with its square, rim, and a net of thin cords
  const hoop = useMemo(() => {
    const g = new Group()
    const white = painted({ color: '#f2f2ee', roughness: 0.2, transparent: true, opacity: 0.85 })
    const board = new Mesh(new BoxGeometry(1.8, 1.05, 0.04), white)
    board.position.set(RIM.x, RIM.y + 0.45, RIM.z - 0.4)
    const sq = new Mesh(new PlaneGeometry(0.6, 0.45), new MeshBasicMaterial({ color: '#e76f51', wireframe: true }))
    sq.position.set(RIM.x, RIM.y + 0.25, RIM.z - 0.37)
    const rim = new Mesh(new TorusGeometry(0.23, 0.012, 8, 32), orange)
    rim.rotation.x = Math.PI / 2
    rim.position.copy(RIM)
    const net = new Mesh(new TorusGeometry(0.2, 0.006, 4, 12), glow('#f2f2ee', 0.5))
    net.rotation.x = Math.PI / 2
    net.position.set(RIM.x, RIM.y - 0.35, RIM.z)
    const pole = new Mesh(new BoxGeometry(0.18, 4.2, 0.18), painted({ color: '#1a1a1d', roughness: 0.4 }))
    pole.position.set(RIM.x, 2.1, RIM.z - 1.6)
    const arm = new Mesh(new BoxGeometry(0.12, 0.12, 1.2), pole.material)
    arm.position.set(RIM.x, RIM.y + 0.4, RIM.z - 1)
    g.add(board, sq, rim, net, pole, arm)
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2
      const cord = new Mesh(new BoxGeometry(0.006, 0.38, 0.006), glow('#f2f2ee', 0.55))
      cord.position.set(RIM.x + Math.cos(a) * 0.21, RIM.y - 0.18, RIM.z + Math.sin(a) * 0.21)
      cord.rotation.set(Math.sin(a) * 0.15, 0, -Math.cos(a) * 0.15)
      g.add(cord)
    }
    return g
  }, [orange])
  // the centre circle that lifts into a ring of light
  const ring = useMemo(() => new Mesh(new TorusGeometry(1.8, 0.05, 8, 96), glow('#ffd2a8')), [])
  const trig = useMemo(() => makeTriggers(), [])
  const tmp = useMemo(() => ({ cam: new Vector3(), b: new Vector3() }), [])

  useSceneFrame(r, (u) => {
    const p = trig.step(u)
    camPoint(0, 0, 0, tmp.cam)
    // skylight daylight from above + the hall's high windows
    sun([0.15, 1, 0.25], [0.95, 0.97, 1], 2.4, tmp.b.set(O.x, 0, O.z))
    hemi([0.5, 0.52, 0.55], [0.34, 0.24, 0.15])
    for (const z of [-9, 0, 9]) light(O.x, 8, O.z + z, 18, '#f4f1ea', 4.5)
    light(O.x, 4, RIM.z + 3, 9, '#fff3e0', 2.5)

    const st = ballAt(u, tmp.b, tmp.cam)
    ball.position.copy(tmp.b)
    const sq = st.squash * 0.28
    ball.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5)
    ball.position.y -= sq * BALL_R * 0.5
    ball.rotation.x -= 0.18
    ball.visible = u < 4.95
    // the thunk of every floor contact (forward only), the squeak of the drive, the swish
    if (st.contact && !Number.isNaN(p) && u > p) {
      if (!(ball.userData.c as boolean)) audio.cue('thud', { gain: 0.5, rate: 1.6, wet: 0.7 })
      ball.userData.c = true
    } else ball.userData.c = false
    if (trig.crossed(p, u, 2.4)) audio.cue('squeak', { gain: 0.3, rate: 1.3 })
    if (trig.crossed(p, u, 3.5)) audio.cue('squeak', { gain: 0.35, rate: 1.1 })
    if (trig.crossed(p, u, 4.55)) audio.cue('clap', { gain: 0.25 })

    // the centre circle rises off the floor and burns into a ring of light
    const lift = smoothstep(4.9, 5.8, u)
    ring.visible = lift > 0.001
    ring.position.set(O.x, 0.02 + lift * 6, O.z)
    ring.rotation.x = Math.PI / 2
    if (lift > 0) light(O.x, 0.5 + lift * 6, O.z, 10, '#ffd2a8', 4 * lift)
    fx.black += smoothstep(5.6, 6, u) * within(u, r.length)
  })

  return (
    <SceneRoot range={r}>
      <mesh position={[O.x, 0, O.z]} rotation-x={-Math.PI / 2} material={floor} receiveShadow>
        <planeGeometry args={[Wd + 6, L + 6]} />
      </mesh>
      <mesh position={[O.x, 0.003, O.z]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[Wd, L]} />
        <meshBasicMaterial map={lines} transparent toneMapped={false} opacity={0.92} depthWrite={false} />
      </mesh>
      {/* the hall: dark walls, a band of bleachers, skylights in the ceiling */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[O.x + s * (Wd / 2 + 3), 6, O.z]} material={wall}>
          <boxGeometry args={[0.4, 12, L + 6]} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={`e${s}`} position={[O.x, 6, O.z + s * (L / 2 + 3)]} material={wall}>
          <boxGeometry args={[Wd + 6, 12, 0.4]} />
        </mesh>
      ))}
      {[0, 1, 2, 3, 4].map((k) => (
        <mesh key={`b${k}`} position={[O.x - Wd / 2 - 0.6 - k * 0.5, 0.25 + k * 0.45, O.z]} material={seat}>
          <boxGeometry args={[0.6, 0.5 + k * 0.9, L - 4]} />
        </mesh>
      ))}
      {[-9, 0, 9].map((z) => (
        <mesh key={`s${z}`} position={[O.x, 11.9, O.z + z]} rotation-x={Math.PI / 2}>
          <planeGeometry args={[6, 3]} />
          <meshBasicMaterial color="#f7f7f2" toneMapped={false} />
        </mesh>
      ))}
      <mesh position={[O.x, 12.1, O.z]} rotation-x={Math.PI / 2} material={wall}>
        <planeGeometry args={[Wd + 6, L + 6]} />
      </mesh>
      <primitive object={hoop} />
      <primitive object={ball} />
      <primitive object={ring} />
    </SceneRoot>
  )
}

const v = (x: number, y: number, z: number) => [O.x + x, y, O.z + z] as const

export const courtSpec: SceneSpec = {
  id: 'p2.court',
  Component: Court,
  camera: [
    { u: 0, pos: v(0, 1.75, 6), at: v(-3, 0.6, -2), fov: 60, cut: true },
    { u: 1.3, pos: v(0.2, 1.75, 4), at: v(0.4, 0.8, -4), fov: 60 },
    { u: 3.3, pos: v(0.1, 1.78, -6.5), at: v(0, 2.2, -12.4), fov: 60 },
    { u: 3.75, pos: v(0, 2.35, -8.4), at: v(0, 3.1, -12.4), fov: 58 },
    { u: 4.6, pos: v(0, 1.9, -9.2), at: v(0, 2.9, -12.4), fov: 58, tension: 0.6 },
    { u: 5.2, pos: v(0, 1.75, -6), at: v(0, 0.6, 0), fov: 60 },
    { u: 6, pos: v(0, 2.2, -3.6), at: v(0, 5, 0), fov: 62 },
  ],
  look: [
    { u: 0, veilWhite: 0.9, exposure: 0.1, saturation: 1.12, contrast: 1.08, paint: 0.45, ink: 0.55, inkFar: 60, bloom: 0.5, vignette: 0.32, paper: 0.3, grain: 0.25, tint: [1, 0.99, 0.97] },
    { u: 0.45, veilWhite: 0 },
  ],
  fog: { color: '#16202a', near: 25, far: 90 },
}

