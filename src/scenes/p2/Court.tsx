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
import { BoxGeometry, ConeGeometry, CylinderGeometry, DoubleSide, Group, InstancedMesh, Mesh, MeshBasicMaterial, Object3D, PlaneGeometry, SphereGeometry, TorusGeometry, Vector3, type BufferGeometry, type Material } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { audio } from '../../audio/engine'
import type { SceneRange } from '../../content/film'
import { view } from '../../engine/anchors'
import { film } from '../../engine/director'
import { fx } from '../../engine/fx'
import { lerp, range, smoothstep } from '../../engine/math'
import { makeTriggers } from '../../engine/triggers'
import { painted, triSet } from '../../gl/materials/painted'
import { mixPose, newPose, POSES, useArm } from '../../gl/parts/arm'
import { mixArgs, povPlace, type PovArgs } from '../pov'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { SceneSpec } from '../types'
import { camPoint, canvasTex, glow, hemi, instanced, light, O2, sun, within, type Placement } from '../kit'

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
    camPoint(0.17, 0, -0.6, out)
    const hand = cam.y - 0.5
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

/** The net: 12 cords knotted into diamonds over 7 rows; `set(k, t)` bulges it as the ball drops through. */
function buildNet() {
  const N = 12, ROWS = 7
  const seg: [number, number, number, number][] = []
  for (let r = 0; r < ROWS - 1; r++) for (let i = 0; i < N; i++) seg.push([r, i, r + 1, r % 2 ? (i + 1) % N : i], [r, i, r + 1, r % 2 ? i : (i + N - 1) % N])
  const im = new InstancedMesh(new CylinderGeometry(0.0035, 0.0035, 1, 5), painted({ color: '#f4f1e8', roughness: 1 }), seg.length)
  im.frustumCulled = false
  const o = new Object3D(), a = new Vector3(), b = new Vector3(), up = new Vector3(0, 1, 0)
  /** Knot (row, column) with the ball at depth `d` (m below the rim) and a swing `w`. */
  const knot = (r: number, i: number, d: number, w: number, out: Vector3) => {
    const t = r / (ROWS - 1), y = 0.42 * t, ang = ((i + (r % 2 ? 0.5 : 0)) / N) * Math.PI * 2
    // narrows to a waist; opens round the ball where it is
    const rad = Math.max(0.225 - 0.12 * Math.sin(t * 1.9), 0.135 * Math.exp(-(((y - d) / 0.09) ** 2)))
    return out.set(RIM.x + Math.cos(ang) * rad + w * t * t * 0.1, RIM.y - y * (1 + w * 0.25) , RIM.z + Math.sin(ang) * rad - Math.abs(w) * t * t * 0.08)
  }
  const set = (d: number, w: number) => {
    seg.forEach(([r0, i0, r1, i1], k) => {
      knot(r0, i0, d, w, a); knot(r1, i1, d, w, b)
      o.position.copy(a).add(b).multiplyScalar(0.5)
      o.scale.set(1, a.distanceTo(b), 1)
      o.quaternion.setFromUnitVectors(up, b.sub(a).normalize())
      o.updateMatrix()
      im.setMatrixAt(k, o.matrix)
    })
    im.instanceMatrix.needsUpdate = true
  }
  set(-9, 0)
  return { im, set }
}

/** The hall around the court: block walls, high windows, steel trusses, seats, cloth banners. */
function buildHall() {
  const g = new Group()
  g.position.copy(O)
  const X = Wd / 2 + 4.5, Z = L / 2 + 3.5
  const put = (geo: BufferGeometry, m: Material, x: number, y: number, z: number, ry = 0) => {
    const o = new Mesh(geo, m)
    o.position.set(x, y, z)
    o.rotation.y = ry
    o.receiveShadow = true
    g.add(o)
    return o
  }
  const block = painted({ color: '#cfc7b4', roughness: 0.9, tri: { set: triSet('plaster001'), scale: 0.3, normal: 0.7, rough: 0.4 }, spec: 0.25 })
  const dado = painted({ color: '#2a6f78', roughness: 0.5 })
  const steel = painted({ color: '#8a9498', roughness: 0.45 })
  const pane = glow('#dcecf2')
  for (const s of [-1, 1]) {
    // long walls in three bands: painted dado, plaster, a strip of windows, plaster
    put(new BoxGeometry(0.3, 2.2, 2 * Z), dado, s * X, 1.1, 0)
    put(new BoxGeometry(0.3, 3.6, 2 * Z), block, s * X, 4.0, 0)
    put(new BoxGeometry(0.3, 1.4, 2 * Z), block, s * X, 8.9, 0)
    put(new PlaneGeometry(2 * Z, 2.4), pane, s * (X + 0.1), 7, 0, -s * Math.PI / 2)
    for (let z = -Z; z <= Z; z += 1.15) put(new BoxGeometry(0.2, 2.4, z % 4 ? 0.06 : 0.1), steel, s * X, 7, z)
    put(new BoxGeometry(0.22, 0.06, 2 * Z), steel, s * X, 7, 0)
    put(new BoxGeometry(2 * X, 2.2, 0.3), dado, 0, 1.1, s * Z)
    put(new BoxGeometry(2 * X, 7.5, 0.3), block, 0, 5.9, s * Z)
    // padded mats behind the hoops
    for (let i = -2; i <= 2; i++) put(new RoundedBoxGeometry(1.15, 1.9, 0.14, 3, 0.05), painted({ color: '#c8512e', roughness: 0.6 }), i * 1.2, 1.1, s * (Z - 0.24))
  }
  put(new PlaneGeometry(2 * X, 2 * Z).rotateX(Math.PI / 2), painted({ color: '#b9b3a4', roughness: 0.9 }), 0, 9.6, 0)
  // trusses: two chords and a zigzag, merged per span
  const bars: BufferGeometry[] = []
  const bar = (x0: number, y0: number, x1: number, y1: number, z: number, r: number) => {
    const c = new CylinderGeometry(r, r, Math.hypot(x1 - x0, y1 - y0), 6)
    c.rotateZ(Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2)
    c.translate((x0 + x1) / 2, (y0 + y1) / 2, z)
    bars.push(c)
  }
  for (let z = -15; z <= 15; z += 5) {
    bar(-X, 8.2, X, 8.2, z, 0.07); bar(-X, 9.3, X, 9.3, z, 0.07)
    for (let i = 0; i < 16; i++) { const a = -X + (i * 2 * X) / 16, b = a + (2 * X) / 16; bar(a, i % 2 ? 9.3 : 8.2, b, i % 2 ? 8.2 : 9.3, z, 0.035) }
  }
  put(mergeGeometries(bars), steel, 0, 0, 0)
  // hanging lamps
  for (let z = -12.5; z <= 12.5; z += 5) for (const x of [-4, 4]) { put(new ConeGeometry(0.45, 0.4, 24, 1, true), steel, x, 7.9, z); put(new CylinderGeometry(0.36, 0.36, 0.03, 24), glow('#fff6e2'), x, 7.72, z) }
  // bleachers on both sides: four concrete steps of plastic bucket seats
  const step = painted({ color: '#8d8a82', roughness: 0.9, tri: { set: triSet('concrete034'), scale: 0.4, normal: 0.5, rough: 0.4 } })
  const seat = new RoundedBoxGeometry(0.42, 0.06, 0.4, 2, 0.025), back = new RoundedBoxGeometry(0.05, 0.34, 0.4, 2, 0.02)
  back.translate(0.2, 0.2, 0)
  const chair = mergeGeometries([seat, back])
  const spots: Placement[][] = [[], []]
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
    put(new BoxGeometry(0.85, 0.4 * (k + 1), L - 3), step, s * (Wd / 2 + 1.2 + k * 0.85), 0.2 * (k + 1), 0)
    for (let z = -12; z <= 12; z += 0.52) if (Math.abs(Math.abs(z) - 4) > 0.5) spots[Math.abs(z) < 4 ? 0 : 1].push({ p: [s * (Wd / 2 + 1.2 + k * 0.85), 0.4 * (k + 1) + 0.16, z], r: [0, s > 0 ? 0 : Math.PI, 0] })
  }
  g.add(instanced(chair, painted({ color: '#e0a63a', roughness: 0.45 }), spots[0]), instanced(chair, painted({ color: '#2a7f8a', roughness: 0.45 }), spots[1]))
  // cloth banners from the last truss, moving in the fans' air
  const banners = ['#c8412e', '#e0a63a', '#2a6f78', '#e8e0cc', '#c8412e'].map((c, i) => {
    const geo = new PlaneGeometry(1.5, 2.6, 10, 16)
    geo.translate(0, -1.3, 0)
    const m = put(geo, painted({ color: c, roughness: 0.95, side: DoubleSide, spec: 0.15, detail: [0.05, 90, 0.1, 0.05] }), (i - 2) * 2.6, 8.1, -15)
    return { m, base: (geo.attributes.position.array as Float32Array).slice(), i }
  })
  const tick = (t: number) => {
    for (const { m, base, i } of banners) {
      const p = m.geometry.attributes.position
      for (let k = 0; k < p.count; k++) { const y = -base[k * 3 + 1] / 2.6; p.setZ(k, y * 0.12 * Math.sin(t * 1.3 + i * 1.9 + y * 4 + base[k * 3])) }
      p.needsUpdate = true
      m.geometry.computeVertexNormals()
    }
  }
  return { g, tick }
}

function Court({ range: r }: { range: SceneRange }) {
  const floorTex = useMemo(() => triSet('woodfloor041'), [])
  const floor = useMemo(() => painted({ color: '#d9a066', roughness: 0.22, metalness: 0.05, tri: { set: floorTex, scale: 0.35, normal: 0.5, rough: 0.25, tint: [3.0, 2.5, 1.9] } }), [floorTex])
  const lines = useMemo(() => canvasTex(750, 1400, courtLines), [])
  const orange = useMemo(() => painted({ color: '#e76f51', roughness: 0.35, metalness: 0.4, rim: [1, 0.6, 0.4, 0.5] }), [])
  const ballMat = useMemo(
    () =>
      painted({
        roughness: 0.75,
        map: canvasTex(1024, 512, (c, w, h) => {
          c.fillStyle = '#d2601a'
          c.fillRect(0, 0, w, h)
          c.strokeStyle = '#1c0f08'
          c.lineWidth = 9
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
    const pole = new Mesh(new BoxGeometry(0.18, 4.2, 0.18), painted({ color: '#1a1a1d', roughness: 0.4 }))
    pole.position.set(RIM.x, 2.1, RIM.z - 1.6)
    const arm = new Mesh(new BoxGeometry(0.12, 0.12, 1.2), pole.material)
    arm.position.set(RIM.x, RIM.y + 0.4, RIM.z - 1)
    g.add(board, sq, rim, pole, arm)
    return g
  }, [orange])
  const net = useMemo(buildNet, [])
  const hall = useMemo(buildHall, [])
  const hand = useArm('teen')
  const pose = useMemo(newPose, [])
  // the centre circle that lifts into a ring of light
  const ring = useMemo(() => new Mesh(new TorusGeometry(1.8, 0.05, 8, 96), glow('#ffd2a8')), [])
  const trig = useMemo(() => makeTriggers(), [])
  const tmp = useMemo(() => ({ cam: new Vector3(), b: new Vector3(), h: new Vector3() }), [])

  useSceneFrame(r, (u) => {
    const p = trig.step(u)
    camPoint(0, 0, 0, tmp.cam)
    // skylight daylight from above + the hall's high windows
    sun([0.15, 1, 0.25], [0.95, 0.97, 1], 2.4, tmp.b.set(O.x, 0, O.z))
    hemi([0.5, 0.52, 0.55], [0.34, 0.24, 0.15])
    for (const z of [-10, 0, 10]) for (const x of [-4, 4]) light(O.x + x, 7, O.z + z, 17, '#fff2da', 13)
    light(O.x, 4, RIM.z + 3, 9, '#fff3e0', 4)
    hall.tick(film.clock)

    const st = ballAt(u, tmp.b, tmp.cam)
    ball.position.copy(tmp.b)
    const sq = st.squash * 0.28
    ball.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5)
    ball.position.y -= sq * BALL_R * 0.5
    ball.rotation.x -= 0.18
    ball.visible = u < 4.95
    // the net swallows the ball and swings itself still
    const through = range(u, 4.55, 4.9)
    const after = Math.max(0, u - 4.68)
    net.set(u > 4.5 && u < 4.75 ? through * 2.9 : -9, u > 4.6 ? Math.sin(after * 22) * Math.exp(-after * 4.5) : 0)
    // our hand: rides the ball down and waits for it; then cocked under it for the shot
    const got = smoothstep(1.05, 1.35, u) * (1 - smoothstep(4.15, 4.4, u))
    hand.root.visible = got > 0.01
    if (hand.root.visible) {
      const shot = smoothstep(3.36, 3.5, u), gone = smoothstep(3.75, 3.95, u)
      const dr = u < 3.4 ? Math.abs(Math.cos((((u - 1.3) / 0.22) % 1) * Math.PI)) : 1
      mixPose(POSES.open, POSES.cradle, 0.25 + 0.25 * dr, pose)
      // dribble: palm on top of the ball; it pushes the first 12 cm of the drop, then waits there
      tmp.h.copy(ball.position)
      tmp.h.y = Math.max(ball.position.y, tmp.cam.y - 0.5 - 0.12) + BALL_R + 0.035 - (1 - got) * 0.5
      tmp.h.z += 0.1
      view.camera!.worldToLocal(tmp.h)
      const top: PovArgs = { shoulder: [0.24, -0.22, -0.2], wrist: [tmp.h.x + 0.03, tmp.h.y, tmp.h.z], pole: [0.8, -0.4, 0.3], fingers: [-0.15, 0.1 - 0.35 * (1 - dr), -1], palm: [0, -1, -0.15] }
      // shot: the wrist behind and under the ball, then it snaps over and stays there
      const y = -0.35 + range(u, 3.4, 3.75) * 0.6
      const push: PovArgs = { shoulder: [0.22, -0.28, 0.04], wrist: [0.13, Math.min(0.1, y - 0.12) + gone * 0.02, -0.42 - gone * 0.06], pole: [0.6, -0.8, 0], fingers: [-0.05, 1 - gone * 1.3, -0.35 - gone * 0.7], palm: [0, 0.3 - gone * 0.9, -1 + gone * 0.6] }
      povPlace(hand, mixArgs(top, push, shot), pose)
    }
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
        <planeGeometry args={[Wd + 9, L + 7]} />
      </mesh>
      <mesh position={[O.x, 0.003, O.z]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[Wd, L]} />
        <meshBasicMaterial map={lines} transparent toneMapped={false} opacity={0.92} depthWrite={false} />
      </mesh>
      <primitive object={hall.g} />
      <primitive object={net.im} />
      <primitive object={hand.root} />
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
    { u: 1.3, pos: v(0.2, 1.7, 4), at: v(0.3, 0.75, 1.6), fov: 66 },
    { u: 2.4, pos: v(0.3, 1.62, -1.5), at: v(0.1, 0.65, -4.2), fov: 68 },
    { u: 2.9, pos: v(0.2, 1.6, -4.4), at: v(0.05, 0.8, -7.4), fov: 68 },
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
  fog: { color: '#a8a698', near: 30, far: 120 },
}

