// 02.6 — One man, every material (the chapter's climax). The camera rises and turns: the whole
// chapter is laid out below like a Monolith vista — the paper hills, the guitar, the court, the
// stage ring, the machine — joined by ONE continuous line that changes material as it runs
// (graphite → string → court paint → stage light → circuit). The low sun throws a single long
// shadow of a standing man across all of it. Then the line thickens and darkens into the black
// thread, and the thread sigil ignites (content/copy.ts THRESHOLDS).
//
// HOW: the line is a tube with per-vertex colours (a gradient along its length) drawn with a
// glow material. He is the real cast figure on the rim of the vista with the sun low behind him,
// so one long shadow lies over everything.

import { useMemo } from 'react'
import {
  BoxGeometry, BufferAttribute, CatmullRomCurve3, Color, CylinderGeometry, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Shape, TorusGeometry, TubeGeometry, Vector3, type BufferGeometry, type Material,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { SceneRange } from '../../content/film'
import { smoothstep } from '../../engine/math'
import { FIG } from '../../gl/parts/figure'
import { useCast } from '../../gl/parts/cast'
import { livePose } from '../../gl/motion/animator'
import { NATARAJA } from '../poses'
import { painted, triSet } from '../../gl/materials/painted'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { SceneSpec } from '../types'
import { canvasTex, glow, hemi, light, O2, skyMaterial, sun, useBaked } from '../kit'

const O = new Vector3(O2.x, 0, O2.z - 1200)
/** The five stations of the chapter around the vista (x, z), left to right. */
const ST = { paper: [-16, -6], guitar: [-8, -16], court: [2, -20], stage: [11, -14], machine: [17, -4] } as const
const COLORS = ['#3a3a3f', '#d8c08a', '#e76f51', '#ff6fb8', '#7fffd4', '#111111']

function Converge({ range: r }: { range: SceneRange }) {
  const him = useCast('yoki')
  const dancers = useBaked({ dance: NATARAJA })
  const ground = useMemo(() => painted({ color: '#d6bf98', roughness: 0.95, detail: [0.12, 3, 0.12, 0.12], spec: 0.2 }), [])
  const sky = useMemo(() => skyMaterial([0.07, 0.12, 0.2], [0.42, 0.24, 0.14], [0.85, 0.42, 0.16]), [])

  // ── the miniature stations: the chapter's own places, as models on a table of earth ────
  const stations = useMemo(() => {
    const root = new Group()
    const station = (k: keyof typeof ST, ry = 0) => {
      const g = new Group()
      g.position.set(O.x + ST[k][0], 0, O.z + ST[k][1])
      g.rotation.y = ry
      g.scale.setScalar(1.4)
      root.add(g)
      return (geo: BufferGeometry, m: Material | Material[], x = 0, y = 0, z = 0, rx = 0, rb = 0, rz = 0) => {
        const o = new Mesh(geo, m)
        o.position.set(x, y, z)
        o.rotation.set(rx, rb, rz)
        o.castShadow = o.receiveShadow = true
        g.add(o)
        return o
      }
    }
    const steel = painted({ color: '#b4b8bc', roughness: 0.3, spec: 2 }), edge = painted({ color: '#fffaf0', roughness: 1 })
    const spruce = painted({ color: '#e0b070', roughness: 0.3, spec: 1.2, tri: { set: triSet('wood049'), scale: 0.4, normal: 0.3, rough: 0.2, tint: [2, 1.6, 1.1] } })
    const dark = painted({ color: '#2a1a14', roughness: 0.4 })

    // paper: ridges of card with white edges, and a sheet curling under them
    const pp = station('paper', 0.45)
    const cols = ['#264653', '#2a9d8f', '#e9c46a', '#e76f51', '#f2e8cf']
    for (let i = 0; i < 5; i++) {
      const s = new Shape(), w = 3.6 - i * 0.25, h = 3.0 - i * 0.48
      s.moveTo(-w, 0)
      for (let k = 1; k < 9; k++) s.lineTo(-w + (2 * w * k) / 9, h * Math.sin((k / 9) * Math.PI) * (0.75 + 0.3 * Math.sin(k * 2.3 + i * 1.7)))
      s.lineTo(w, 0)
      pp(new ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: false }), [painted({ color: cols[i], roughness: 0.95, spec: 0.1, detail: [0.1, 30, 0.1, 0.06] }), edge], (i % 2) * 0.5, 0, i * 0.75 - 1.5)
    }

    // the guitar, lying on its back: a real outline, rosette, bridge, neck, frets, strings
    const gt = station('guitar', 2.75)
    const body = new Shape()
    body.moveTo(2.9, 0)
    for (const m of [1, -1]) {
      // one half of the outline, then its mirror on the way back
      if (m === 1) { body.bezierCurveTo(2.9, 1.6, 1.5, 1.75, 0.6, 1.2); body.bezierCurveTo(0, 0.9, -0.5, 1.1, -0.9, 1.3); body.bezierCurveTo(-1.8, 1.5, -2.3, 0.9, -2.3, 0) }
      else { body.bezierCurveTo(-2.3, -0.9, -1.8, -1.5, -0.9, -1.3); body.bezierCurveTo(-0.5, -1.1, 0, -0.9, 0.6, -1.2); body.bezierCurveTo(1.5, -1.75, 2.9, -1.6, 2.9, 0) }
    }
    gt(new ExtrudeGeometry(body, { depth: 0.75, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, curveSegments: 24 }), [spruce, dark], 0, 0.05, 0, -Math.PI / 2)
    gt(new CylinderGeometry(0.52, 0.52, 0.02, 48), painted({ color: '#0a0605' }), -0.6, 0.865, 0)
    for (const q of [0.56, 0.66]) gt(new TorusGeometry(q, 0.025, 8, 64), dark, -0.6, 0.87, 0, Math.PI / 2)
    gt(new BoxGeometry(0.25, 0.1, 1.2), dark, 1.5, 0.9, 0)
    gt(new BoxGeometry(5.2, 0.22, 0.5), dark, -3.9, 0.86, 0)
    gt(new BoxGeometry(1.1, 0.16, 0.75), dark, -7.0, 0.82, 0)
    for (let i = 0; i < 16; i++) gt(new BoxGeometry(0.02, 0.03, 0.5), steel, -1.5 - i * 0.3, 0.985, 0)
    for (let i = 0; i < 6; i++) { gt(new CylinderGeometry(0.008, 0.008, 8.2, 5), steel, -2.6, 1.03, -0.2 + i * 0.08, 0, 0, Math.PI / 2); gt(new CylinderGeometry(0.05, 0.05, 0.22, 10), steel, -6.75 - (i % 3) * 0.24, 0.82, i < 3 ? 0.46 : -0.46, Math.PI / 2) }

    // the court: boards with paint, and two hoops
    const ct = station('court', -0.15)
    const lines = canvasTex(512, 960, (c, w, h) => {
      c.fillStyle = '#c88a50'; c.fillRect(0, 0, w, h)
      for (let y = 0; y < h; y += 1) for (let x = 0; x < 16; x++) if ((y + x * 37) % 96 === 0) { c.fillStyle = `rgba(90,45,15,${0.12 + ((x * 7 + y) % 5) * 0.05})`; c.fillRect(x * 32, y, 31, 95) }
      c.fillStyle = '#e76f51'; c.fillRect(w / 2 - 84, 10, 168, 190); c.fillRect(w / 2 - 84, h - 200, 168, 190)
      c.strokeStyle = '#f4efe6'; c.lineWidth = 7
      c.strokeRect(12, 12, w - 24, h - 24)
      c.beginPath(); c.moveTo(12, h / 2); c.lineTo(w - 12, h / 2); c.stroke()
      for (const [y, r] of [[h / 2, 62], [200, 62], [h - 200, 62]]) { c.beginPath(); c.arc(w / 2, y, r, 0, 7); c.stroke() }
    })
    ct(new BoxGeometry(5.2, 0.16, 9.6), painted({ map: lines, roughness: 0.25, spec: 1.2 }), 0, 0.08, 0)
    for (const e of [-1, 1]) {
      ct(new CylinderGeometry(0.06, 0.06, 2.1, 10), dark, 0, 1.1, e * 4.7)
      ct(new BoxGeometry(1.1, 0.7, 0.05), painted({ color: '#f2f0ea', roughness: 0.3 }), 0, 2.2, e * 4.55)
      ct(new TorusGeometry(0.2, 0.02, 8, 28), painted({ color: '#e7512e' }), 0, 1.98, e * 4.28, Math.PI / 2)
    }

    // the stage: two dancers held in the Nataraja, a truss of light above them
    const sg = station('stage', -0.5)
    sg(new CylinderGeometry(2.9, 3.0, 0.5, 64), painted({ color: '#2a2024', roughness: 0.3, spec: 1.3 }), 0, 0.25, 0)
    const body2 = painted({ color: '#3a2a28', roughness: 0.6, rim: [1, 0.5, 0.75, 0.8] })
    for (const x of [-0.95, 0.95]) sg(dancers.dance, body2, x, 0.5, 0).scale.setScalar(1.15)
    sg(new TorusGeometry(1.9, 0.05, 10, 72), glow('#ff8fc8'), 0, 3.5, 0, Math.PI / 2).castShadow = false

    // the machine: the beige tower and its monitor, still on
    const mc = station('machine', -0.8)
    const beige = painted({ color: '#d8ccb0', roughness: 0.5 }), shade = painted({ color: '#a89e86', roughness: 0.6 })
    mc(new RoundedBoxGeometry(1.0, 2.2, 2.2, 3, 0.06), beige, -1.8, 1.1, 0)
    for (let i = 0; i < 3; i++) mc(new RoundedBoxGeometry(0.8, 0.24, 0.06, 2, 0.02), shade, -1.8, 1.9 - i * 0.3, 1.1)
    mc(new CylinderGeometry(0.7, 0.85, 0.2, 32), shade, 0.5, 0.1, 0)
    mc(new RoundedBoxGeometry(2.5, 2.1, 0.5, 4, 0.1), beige, 0.5, 1.35, 0.5)
    mc(new RoundedBoxGeometry(2.1, 1.8, 1.5, 4, 0.2), shade, 0.5, 1.35, -0.3)
    mc(new PlaneGeometry(1.95, 1.5), glow('#5fd8b0'), 0.5, 1.42, 0.76).castShadow = false
    mc(new RoundedBoxGeometry(2.3, 0.12, 0.8, 2, 0.04), beige, 0.5, 0.08, 1.7)
    return root
  }, [dancers])

  // ── the one line through every station, coloured by the material it passes ────────────
  const line = useMemo(() => {
    const pts = [
      new Vector3(O.x - 24, 0.1, O.z + 2), new Vector3(O.x + ST.paper[0], 0.1, O.z + ST.paper[1]), new Vector3(O.x + ST.guitar[0], 0.6, O.z + ST.guitar[1]),
      new Vector3(O.x + ST.court[0], 0.2, O.z + ST.court[1]), new Vector3(O.x + ST.stage[0], 1.6, O.z + ST.stage[1]),
      new Vector3(O.x + ST.machine[0], 0.4, O.z + ST.machine[1]), new Vector3(O.x + 24, 0.1, O.z + 6),
    ]
    const geo = new TubeGeometry(new CatmullRomCurve3(pts), 700, 0.075, 8, false)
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
  const at = useMemo(() => new Vector3(), []), back = useMemo(() => new Vector3(0, 0, -1), [])
  const black = useMemo(() => new Color('#0b0908'), [])

  useSceneFrame(r, (u) => {
    // the sun: very low, from behind the man, so his shadow runs the length of the vista
    sun([0.08, 0.16, 1], [1, 0.72, 0.42], 3.2, new Vector3(O.x, 0, O.z - 8))
    hemi([0.34, 0.3, 0.26], [0.2, 0.15, 0.1])
    light(O.x + ST.stage[0], 2.5, O.z + ST.stage[1], 6, '#ff6fb8', 1.5)
    light(O.x + ST.machine[0] + 1.8, 1.4, O.z + ST.machine[1] + 0.6, 5, '#7fffd4', 1.4)
    // he stands at the rim, breathing, looking at all of it
    livePose(him, FIG.stand, at.set(O.x - 2, 0, O.z + 9), back)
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
        <circleGeometry args={[290, 96]} />
      </mesh>
      <mesh position={[O.x, -10, O.z]} material={sky} renderOrder={-10}>
        <sphereGeometry args={[300, 32, 16]} />
      </mesh>
      <primitive object={stations} />
      <primitive object={line} />
      <primitive object={him.root} />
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
    { u: 3.2, pos: v(0, 11, 19), at: v(0, 0, -9), fov: 54 },
    { u: 6, pos: v(0, 22, 26), at: v(0, 0, -12), fov: 50 },
  ],
  look: [
    { u: 0, veilWhite: 0.9, veilBlack: 0, exposure: 0.15, saturation: 1.15, contrast: 1.08, paint: 0.5, ink: 0.65, inkFar: 120, bloom: 0.6, vignette: 0.4, paper: 0.45, grain: 0.25, tint: [1.05, 0.98, 0.92] },
    { u: 0.45, veilWhite: 0 },
    { u: 3.6, exposure: 0.1, tint: [1.0, 0.96, 0.92] },
    { u: 5, exposure: -0.6, saturation: 0.7, tint: [0.75, 0.82, 1.0] },
  ],
  fog: { color: '#b87a48', near: 45, far: 220 },
}
