// 02.6 — One man, every material (the chapter's climax). The camera rises and turns: the whole
// chapter is laid out below like a Monolith vista — the paper hills, the guitar, the court, the
// stage ring, the machine — joined by ONE continuous line that changes material as it runs
// (graphite → string → court paint → stage light → circuit). The low sun throws a single long
// shadow of a standing man across all of it. Then the line thickens and darkens into the black
// thread, and the thread sigil ignites (content/copy.ts THRESHOLDS).
//
// HOW: the line is a tube with per-vertex colours (a gradient along its length) drawn with a
// glow material; its thickness is the tube's scale. The man is a baked body standing on the
// rim of the vista; only his shadow matters, so the sun is low and behind him.

import { useMemo } from 'react'
import {
  BoxGeometry,
  BufferAttribute,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  Mesh,
  MeshBasicMaterial,
  Shape,
  ShapeGeometry,
  DoubleSide,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three'
import type { SceneRange } from '../../content/film'
import { smoothstep } from '../../engine/math'
import { FIG } from '../../gl/parts/figure'
import { painted } from '../../gl/materials/painted'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { SceneSpec } from '../types'
import { canvasTex, hemi, light, O2, sun, useBaked } from '../kit'

const O = new Vector3(O2.x, 0, O2.z - 1200)
/** The five stations of the chapter around the vista (x, z), left to right. */
const ST = { paper: [-16, -6], guitar: [-8, -16], court: [2, -20], stage: [11, -14], machine: [17, -4] } as const
const COLORS = ['#3a3a3f', '#d8c08a', '#e76f51', '#ff6fb8', '#7fffd4', '#111111']

function Converge({ range: r }: { range: SceneRange }) {
  const baked = useBaked({ stand: FIG.stand })
  const ground = useMemo(() => painted({ color: '#d9cdb2', roughness: 0.95, detail: [0.06, 6, 0.05, 0.1] }), [])
  const manMat = useMemo(() => painted({ color: '#1a1714', roughness: 0.9 }), [])

  // ── the miniature stations (each a few honest shapes, painted) ─────────────────────────
  const stations = useMemo(() => {
    const out: Mesh[] = []
    const add = (m: Mesh) => {
      m.castShadow = m.receiveShadow = true
      out.push(m)
    }
    // paper hills
    for (let i = 0; i < 4; i++) {
      const s = new Shape()
      s.moveTo(-1.6, 0)
      s.lineTo(-0.4, 1.2 + i * 0.3)
      s.lineTo(0.5, 0.9 + i * 0.2)
      s.lineTo(1.6, 0)
      const m = new Mesh(new ShapeGeometry(s), painted({ color: ['#2a9d8f', '#e9c46a', '#e76f51', '#f2e8cf'][i], side: DoubleSide, roughness: 0.9 }))
      m.position.set(O.x + ST.paper[0] + i * 1.3 - 2, 0, O.z + ST.paper[1] - i * 0.8)
      m.rotation.y = 0.4
      add(m)
    }
    // the guitar: a figure-eight body of wood, a dark hole, the neck
    const gb = new Mesh(new CylinderGeometry(2.4, 2.4, 0.3, 48), painted({ color: '#c89058', roughness: 0.5 }))
    gb.position.set(O.x + ST.guitar[0], 0.15, O.z + ST.guitar[1])
    add(gb)
    const gb2 = new Mesh(new CylinderGeometry(1.8, 1.8, 0.3, 48), gb.material)
    gb2.position.set(O.x + ST.guitar[0] - 3.2, 0.15, O.z + ST.guitar[1] - 0.6)
    add(gb2)
    const hole = new Mesh(new CylinderGeometry(0.7, 0.7, 0.32, 32), painted({ color: '#120c08' }))
    hole.position.copy(gb.position).add(new Vector3(-1.2, 0.01, -0.3))
    add(hole)
    const neck = new Mesh(new BoxGeometry(6, 0.25, 0.7), painted({ color: '#3a2418', roughness: 0.5 }))
    neck.position.set(O.x + ST.guitar[0] - 7.5, 0.2, O.z + ST.guitar[1] - 1.5)
    neck.rotation.y = 0.2
    add(neck)
    // the court: a plank with the lines texture
    const lines = canvasTex(256, 480, (c, w, h) => {
      c.fillStyle = '#d9a066'
      c.fillRect(0, 0, w, h)
      c.strokeStyle = '#f4efe6'
      c.lineWidth = 4
      c.strokeRect(6, 6, w - 12, h - 12)
      c.beginPath()
      c.moveTo(0, h / 2)
      c.lineTo(w, h / 2)
      c.stroke()
      c.beginPath()
      c.arc(w / 2, h / 2, 34, 0, Math.PI * 2)
      c.stroke()
      c.fillStyle = '#e76f51'
      c.fillRect(w / 2 - 44, 6, 88, 90)
      c.fillRect(w / 2 - 44, h - 96, 88, 90)
    })
    const court = new Mesh(new BoxGeometry(4, 0.12, 7.5), painted({ map: lines, roughness: 0.3 }))
    court.position.set(O.x + ST.court[0], 0.06, O.z + ST.court[1])
    court.rotation.y = -0.15
    add(court)
    // the stage: a black disc and its ring of light
    const disc = new Mesh(new CylinderGeometry(2.4, 2.6, 0.5, 48), painted({ color: '#0c0b0d', roughness: 0.4 }))
    disc.position.set(O.x + ST.stage[0], 0.25, O.z + ST.stage[1])
    add(disc)
    const ring = new Mesh(new TorusGeometry(1.4, 0.05, 8, 64), new MeshBasicMaterial({ color: '#ff6fb8', toneMapped: false }))
    ring.position.set(O.x + ST.stage[0], 1.6, O.z + ST.stage[1])
    ring.rotation.x = Math.PI / 2
    out.push(ring)
    // the machine: the beige tower and the CRT
    const tower = new Mesh(new BoxGeometry(0.9, 1.9, 2), painted({ color: '#d8ccb0', roughness: 0.6 }))
    tower.position.set(O.x + ST.machine[0], 0.95, O.z + ST.machine[1])
    add(tower)
    const crt = new Mesh(new BoxGeometry(2.2, 1.9, 2), tower.material)
    crt.position.set(O.x + ST.machine[0] + 1.8, 0.95, O.z + ST.machine[1] - 1.4)
    add(crt)
    const scr = new Mesh(new BoxGeometry(1.8, 1.4, 0.05), new MeshBasicMaterial({ color: '#7fffd4', toneMapped: false }))
    scr.position.set(O.x + ST.machine[0] + 1.8, 1.0, O.z + ST.machine[1] - 0.38)
    out.push(scr)
    return out
  }, [])

  // ── the one line through every station, coloured by the material it passes ────────────
  const line = useMemo(() => {
    const pts = [
      new Vector3(O.x - 24, 0.1, O.z + 2), new Vector3(O.x + ST.paper[0], 0.1, O.z + ST.paper[1]), new Vector3(O.x + ST.guitar[0], 0.6, O.z + ST.guitar[1]),
      new Vector3(O.x + ST.court[0], 0.2, O.z + ST.court[1]), new Vector3(O.x + ST.stage[0], 1.6, O.z + ST.stage[1]),
      new Vector3(O.x + ST.machine[0], 0.4, O.z + ST.machine[1]), new Vector3(O.x + 24, 0.1, O.z + 6),
    ]
    const geo = new TubeGeometry(new CatmullRomCurve3(pts), 700, 0.06, 8, false)
    // vertex colours: blend the station colours along the tube's length (uv.x = 0..1)
    const uv = geo.getAttribute('uv')
    const col = new Float32Array(uv.count * 3)
    const a = new Color(), b = new Color()
    for (let i = 0; i < uv.count; i++) {
      const t = uv.getX(i) * (COLORS.length - 2)
      const k = Math.floor(t)
      a.set(COLORS[Math.min(k, COLORS.length - 2)])
      b.set(COLORS[Math.min(k + 1, COLORS.length - 2)])
      a.lerp(b, t - k)
      col[i * 3] = a.r
      col[i * 3 + 1] = a.g
      col[i * 3 + 2] = a.b
    }
    geo.setAttribute('color', new BufferAttribute(col, 3))
    return new Mesh(geo, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }))
  }, [])
  const lineCount = line.geometry.index!.count
  const black = useMemo(() => new Color('#0b0908'), [])

  useSceneFrame(r, (u) => {
    // the sun: very low, from behind the man, so his shadow runs the length of the vista
    sun([0.08, 0.16, 1], [1, 0.72, 0.42], 3.2, new Vector3(O.x, 0, O.z - 8))
    hemi([0.34, 0.3, 0.26], [0.2, 0.15, 0.1])
    light(O.x + ST.stage[0], 2.5, O.z + ST.stage[1], 6, '#ff6fb8', 1.5)
    light(O.x + ST.machine[0] + 1.8, 1.4, O.z + ST.machine[1] + 0.6, 5, '#7fffd4', 1.4)
    // the line draws itself through every station, then thickens and goes black (the thread)
    const k = smoothstep(0.2, 2.2, u)
    line.geometry.setDrawRange(0, Math.floor((lineCount * k) / 3) * 3)
    const th = smoothstep(3.0, 3.8, u)
    line.scale.setScalar(1)
    const m = line.material as MeshBasicMaterial
    m.color.setRGB(1, 1, 1).lerp(black, th)
  })

  return (
    <SceneRoot range={r}>
      <mesh position={[O.x, 0, O.z - 6]} rotation-x={-Math.PI / 2} material={ground} receiveShadow>
        <circleGeometry args={[60, 64]} />
      </mesh>
      {stations.map((m, i) => (
        <primitive key={i} object={m} />
      ))}
      <primitive object={line} />
      {/* him, at the near rim of the vista, the sun at his back: only the shadow is the point */}
      <mesh geometry={baked.stand} material={manMat} position={[O.x - 2, 0, O.z + 9]} rotation-y={Math.PI} scale={1.05} castShadow />
    </SceneRoot>
  )
}

const v = (x: number, y: number, z: number) => [O.x + x, y, O.z + z] as const

export const convergeSpec: SceneSpec = {
  id: 'p2.converge',
  Component: Converge,
  camera: [
    { u: 0, pos: v(-1, 1.8, 10.5), at: v(-6, 1.2, -2), fov: 55, cut: true },
    { u: 1.4, pos: v(-1.5, 6, 14), at: v(-2, 0, -8), fov: 55 },
    { u: 3.2, pos: v(0, 16, 22), at: v(0, 0, -10), fov: 52 },
    { u: 6, pos: v(0, 22, 26), at: v(0, 0, -12), fov: 50 },
  ],
  look: [
    { u: 0, veilWhite: 0.9, veilBlack: 0, exposure: 0.15, saturation: 1.15, contrast: 1.08, paint: 0.5, ink: 0.65, inkFar: 120, bloom: 0.6, vignette: 0.4, paper: 0.45, grain: 0.25, tint: [1.05, 0.98, 0.92] },
    { u: 0.45, veilWhite: 0 },
    { u: 3.6, exposure: 0.1, tint: [1.0, 0.96, 0.92] },
    { u: 5, exposure: -0.6, saturation: 0.7, tint: [0.75, 0.82, 1.0] },
  ],
  fog: { color: '#e0c79e', near: 40, far: 160 },
}
