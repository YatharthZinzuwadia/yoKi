// 02.0 + 02.1 — The paper world and the drawings. Daylight after the cave: the ground is one
// giant sheet of paper, and the landscape FOLDS UP out of it like a pop-up book as we walk
// (hills, a tree, a house, a mesa, all cut paper). The graphite line on the ground draws
// itself ahead of us, as if our own pencil were already there. Then three drawings on easels: the
// family portrait, the hyperreal portrait after Angel Ganev (his own face, engraved), and the
// first commission in its plastic sleeve with ₹350 left on the ledge. A contour from the last
// drawing is pulled up taut — a string — and the frame flashes white.
//
// HOW (learning notes):
//  • Each pop-up piece is a flat ShapeGeometry hinged at its base (the group's origin). Its
//    rotation.x goes from −90° (lying in the paper) to 0° (standing) as the camera comes
//    within ~18 m, with a small overshoot so paper "settles" with a bounce.
//  • The graphite line is one TubeGeometry; `setDrawRange` reveals it a few metres ahead of
//    the camera (indices are in order along the tube, so a prefix = the drawn part).
//  • The sky is a big back-faced sphere with a gradient shader (no fog, no lights).

import { Text } from '@react-three/drei'
import { useMemo } from 'react'
import {
  CatmullRomCurve3,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  Shape,
  ShapeGeometry,
  TubeGeometry,
  Vector3,
} from 'three'
import { audio } from '../../audio/engine'
import type { SceneRange } from '../../content/film'
import { fx } from '../../engine/fx'
import { range, rng, smoothstep } from '../../engine/math'
import { makeTriggers } from '../../engine/triggers'
import { painted } from '../../gl/materials/painted'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { SceneSpec } from '../types'
import { banknote, graphiteBust, graphiteSigil, paper } from '../draw'
import { canvasTex, FONT, hemi, light, O2, skyMaterial, sun, within } from '../kit'

const O = O2
const EYE = 1.62

/** Easels: where each drawing stands (x, z relative to O) and which way it faces. */
const EASELS = [
  { x: -2.6, z: -33, ry: 0.55, kind: 'family' as const },
  { x: 2.7, z: -42, ry: -0.55, kind: 'ganev' as const },
  { x: 0.2, z: -51.5, ry: 0, kind: 'commission' as const },
]

// ── cut-paper silhouettes ────────────────────────────────────────────────────────────────
function hillShape(w: number, h: number, seed: number) {
  const r = rng(seed)
  const s = new Shape()
  s.moveTo(-w / 2, 0)
  const n = 6
  for (let i = 1; i < n; i++) {
    const x = -w / 2 + (w * i) / n
    const y = h * Math.sin((i / n) * Math.PI) * (0.75 + r() * 0.4)
    s.lineTo(x, y)
  }
  s.lineTo(w / 2, 0)
  s.closePath()
  return new ShapeGeometry(s)
}
function treeShape(h: number) {
  const s = new Shape()
  s.moveTo(-0.15, 0)
  s.lineTo(-0.15, h * 0.35)
  for (let i = 0; i < 3; i++) {
    const y = h * (0.3 + i * 0.22), wd = h * (0.38 - i * 0.09)
    s.lineTo(-wd, y)
    s.lineTo(-0.1, y + h * 0.24)
  }
  s.lineTo(0, h)
  for (let i = 2; i >= 0; i--) {
    const y = h * (0.3 + i * 0.22), wd = h * (0.38 - i * 0.09)
    s.lineTo(0.1, y + h * 0.24)
    s.lineTo(wd, y)
  }
  s.lineTo(0.15, h * 0.35)
  s.lineTo(0.15, 0)
  s.closePath()
  return new ShapeGeometry(s)
}
function houseShape(w: number, h: number) {
  const s = new Shape()
  s.moveTo(-w / 2, 0)
  s.lineTo(-w / 2, h * 0.6)
  s.lineTo(0, h)
  s.lineTo(w / 2, h * 0.6)
  s.lineTo(w / 2, 0)
  // a door and a window cut out of the paper
  const door = new Shape()
  door.moveTo(-w * 0.08, 0.02)
  door.lineTo(-w * 0.08, h * 0.32)
  door.lineTo(w * 0.08, h * 0.32)
  door.lineTo(w * 0.08, 0.02)
  s.holes.push(door)
  const win = new Shape()
  win.moveTo(w * 0.2, h * 0.35)
  win.lineTo(w * 0.2, h * 0.48)
  win.lineTo(w * 0.34, h * 0.48)
  win.lineTo(w * 0.34, h * 0.35)
  s.holes.push(win)
  return new ShapeGeometry(s)
}
function mesaShape(w: number, h: number) {
  const s = new Shape()
  s.moveTo(-w / 2, 0)
  s.lineTo(-w * 0.32, h * 0.9)
  s.lineTo(-w * 0.12, h)
  s.lineTo(w * 0.22, h * 0.97)
  s.lineTo(w * 0.36, h * 0.8)
  s.lineTo(w / 2, 0)
  s.closePath()
  return new ShapeGeometry(s)
}

interface PopUp {
  mesh: Mesh
  hinge: Group
  z: number
}

function PaperWorld({ range: r, drawings }: { range: SceneRange; drawings: SceneRange }) {
  const ground = useMemo(() => painted({ color: '#efe4cc', roughness: 0.96, detail: [0.08, 22, 0.04, 0.06] }), [])
  const sky = useMemo(() => skyMaterial([0.09, 0.27, 0.33], [0.16, 0.6, 0.56], [0.95, 0.9, 0.78]), [])
  const graphite = useMemo(() => painted({ color: '#2f2f35', roughness: 0.35, metalness: 0.4, rim: [0.8, 0.8, 0.85, 0.3] }), [])
  const trig = useMemo(() => makeTriggers(), [])

  // ── the pop-ups: rows on both sides of the walk, colours from the Moebius palette ───────
  const pops = useMemo(() => {
    const r = rng(23)
    const cols = ['#f2e8cf', '#e9c46a', '#2a9d8f', '#e76f51', '#f4dfb4', '#264653']
    const out: PopUp[] = []
    const add = (geo: ShapeGeometry, x: number, z: number, ry: number, colour: string) => {
      const hinge = new Group()
      hinge.position.set(O.x + x, 0, O.z + z)
      hinge.rotation.y = ry
      const mesh = new Mesh(geo, painted({ color: colour, roughness: 0.9, side: DoubleSide, bands: 0.08 }))
      mesh.castShadow = true
      hinge.add(mesh)
      out.push({ mesh, hinge, z })
    }
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1
      const z = 6 - i * 2.7 - r() * 1.5
      const x = side * (4 + r() * 14)
      const k = r()
      if (k < 0.5) add(hillShape(6 + r() * 10, 2 + r() * 4, i), x, z, (r() - 0.5) * 0.6, cols[Math.floor(r() * cols.length)])
      else if (k < 0.8) add(treeShape(2.4 + r() * 2.5), x * 0.7, z, 0, r() > 0.5 ? '#2a9d8f' : '#264653')
      else add(houseShape(2.6, 2.6 + r()), x, z, (r() - 0.5) * 0.8, '#f4dfb4')
    }
    // the far mesa and two big hills on the horizon (rise first, they are far)
    add(mesaShape(60, 22), -30, -130, 0.2, '#e76f51')
    add(hillShape(70, 14, 99), 40, -110, -0.3, '#e9c46a')
    add(hillShape(90, 18, 98), -10, -160, 0, '#2a9d8f')
    return out
  }, [])

  // ── flat paper clouds, far away ───────────────────────────────────────────────────────
  const clouds = useMemo(() => {
    const r = rng(5)
    const m = new MeshBasicMaterial({ color: '#fbf6ea', toneMapped: false })
    return Array.from({ length: 7 }, (_, i) => {
      const s = new Shape()
      const w = 14 + r() * 20
      s.moveTo(-w / 2, 0)
      for (let k = 0; k < 5; k++) s.absarc(-w / 2 + (w * (k + 0.5)) / 5, 0, w / 9 + r() * w / 12, Math.PI, 0, true)
      s.lineTo(w / 2, 0)
      s.closePath()
      const mesh = new Mesh(new ShapeGeometry(s), m)
      mesh.position.set(O.x - 120 + i * 40 + r() * 20, 26 + r() * 22, O.z - 170 - r() * 40)
      return mesh
    })
  }, [])

  // ── the pencil line along the ground (drawn ahead of us) ──────────────────────────────
  const line = useMemo(() => {
    const pts: Vector3[] = []
    for (let i = 0; i <= 60; i++) {
      const z = 3 - i * 1.05
      pts.push(new Vector3(O.x + 0.45 + Math.sin(i * 0.37) * 0.18 + (i > 44 ? (i - 44) * 0.02 : 0), 0.012, O.z + z))
    }
    const geo = new TubeGeometry(new CatmullRomCurve3(pts), 600, 0.022, 5, false)
    return new Mesh(geo, graphite)
  }, [graphite])
  const lineCount = line.geometry.index!.count

  const tmp = useMemo(() => ({ v: new Vector3(), w: new Vector3() }), [])

  useSceneFrame(
    r,
    (u) => {
      const p = trig.step(u)
      // the sun: warm daylight; the sky dome follows the camera so it never ends
      const cz = O.z + 3 - (Math.max(0, u) / r.length) * 27
      sun([-0.45, 0.85, 0.35], [1, 0.92, 0.78], 2.6, tmp.v.set(O.x, 0, cz - 8))
      hemi([0.42, 0.52, 0.52], [0.3, 0.26, 0.2])
      light(O.x + 0.4, 1.4, cz - 1.5, 4, '#fff1d6', 0.6)

      // pop-ups rise as we come within ~18 m (with a paper bounce)
      for (const pp of pops) {
        const dist = cz - (O.z + pp.z)
        const k = smoothstep(26, 8, dist + (pp.z < -100 ? 120 : 0))
        const bounce = Math.sin(k * Math.PI) * 0.12 * (1 - k)
        pp.hinge.rotation.x = -Math.PI / 2 * (1 - k) - bounce
      }

      // the line is drawn ~2.5 m ahead of the camera (and finished by the drawings)
      const reach = Math.min(1, (3 - (cz - O.z - 2.5)) / 66)
      const dp = u > r.length ? 1 : Math.max(0, reach)
      line.geometry.setDrawRange(0, Math.floor((lineCount * dp) / 3) * 3)

      if (trig.crossed(p, u, 0.4)) audio.cue('breath', { gain: 0.25 })
    },
    { before: 1.5, after: drawings.length + 1.25 },
  )

  return (
    <SceneRoot range={r} after={drawings.length + 1.3}>
      <mesh position={[O.x, 0, O.z - 40]} rotation-x={-Math.PI / 2} material={ground} receiveShadow>
        <planeGeometry args={[300, 200]} />
      </mesh>
      <mesh position={[O.x, 0, O.z - 40]} material={sky} renderOrder={-10}>
        <sphereGeometry args={[380, 32, 16]} />
      </mesh>
      {pops.map((p, i) => (
        <primitive key={i} object={p.hinge} />
      ))}
      {clouds.map((c, i) => (
        <primitive key={`c${i}`} object={c} />
      ))}
      <primitive object={line} />
    </SceneRoot>
  )
}

// ── the three drawings ──────────────────────────────────────────────────────────────────
function Drawings({ range: r }: { range: SceneRange }) {
  const wood = useMemo(() => painted({ color: '#7a4a24', roughness: 0.7, bands: 0.1 }), [])
  // the drawings themselves (canvas: paper + graphite)
  const tex = useMemo(
    () => ({
      family: canvasTex(1024, 768, (c, w, h) => {
        paper(c, w, h, 3)
        // father, mother, the eldest (him) and the small brother, shoulder to shoulder
        graphiteBust(c, w * 0.2, h * 0.16, 1.12, 11, { hair: 'short', light: 1 })
        graphiteBust(c, w * 0.42, h * 0.22, 1.0, 12, { hair: 'bun', light: 1 })
        graphiteBust(c, w * 0.64, h * 0.26, 0.92, 13, { hair: 'short', light: -1 })
        graphiteBust(c, w * 0.83, h * 0.42, 0.62, 14, { hair: 'short', light: -1 })
      }),
      ganev: canvasTex(800, 1000, (c, w, h) => {
        paper(c, w, h, 4, '#f3ecdc')
        graphiteSigil(c, w, h)
      }),
      commission: canvasTex(800, 1000, (c, w, h) => {
        paper(c, w, h, 5)
        graphiteBust(c, w * 0.5, h * 0.2, 1.9, 21, { hair: 'long', light: 1 })
      }),
    }),
    [],
  )
  const notes = useMemo(
    () => [
      canvasTex(256, 120, (c, w, h) => banknote(c, w, h, '#d9824a', '200')),
      canvasTex(256, 120, (c, w, h) => banknote(c, w, h, '#a6a0c8', '100')),
      canvasTex(256, 120, (c, w, h) => banknote(c, w, h, '#8fd1cf', '50')),
    ],
    [],
  )
  const sleeve = useMemo(() => painted({ color: '#ffffff', roughness: 0.05, metalness: 0.0, transparent: true, opacity: 0.16 }), [])
  const coin = useMemo(() => painted({ color: '#c9c3b5', roughness: 0.35, metalness: 1 }), [])
  // the contour pulled off the last drawing into a string (grows upward at the end)
  const string = useMemo(() => new Mesh(new CylinderGeometry(0.006, 0.006, 1, 6), new MeshBasicMaterial({ color: '#3a3a3f' })), [])
  const trig = useMemo(() => makeTriggers(), [])

  useSceneFrame(r, (u) => {
    const p = trig.step(u)
    const cz = O.z - 24 - (Math.max(0, u) / r.length) * 28
    sun([-0.45, 0.85, 0.35], [1, 0.9, 0.74], 2.4, new Vector3(O.x, 0, cz - 6))
    hemi([0.42, 0.52, 0.52], [0.3, 0.26, 0.2])
    // a soft key on each drawing as we reach it
    EASELS.forEach((e, i) => {
      const near = 1 - range(Math.abs(cz - (O.z + e.z)), 2, 10)
      light(O.x + e.x * 0.6, 2.6, O.z + e.z + 2.2, 7, '#fff4e0', 1.2 * near + 0.2)
      if (trig.crossed(p, u, 0.9 + i * 1.6)) audio.cue('squeak', { gain: 0.12 })
    })
    // the string: from the commission's mouth line, straight up into the sky
    const k = smoothstep(4.6, 5.8, u)
    string.visible = k > 0.001
    string.scale.set(1, 0.01 + k * 30, 1)
    string.position.set(O.x + 0.2, 1.55 + (0.01 + k * 30) / 2, O.z - 51.42)
    if (trig.crossed(p, u, 5.85)) audio.cue('pluckD', { gain: 0.9 })
    fx.flash += smoothstep(5.55, 6, u) * 1.1 * within(u, r.length)
  })

  return (
    <SceneRoot range={r}>
      {EASELS.map((e, i) => {
        const t = tex[e.kind]
        const landscape = e.kind === 'family'
        const W = landscape ? 1.9 : 1.25, H = landscape ? 1.42 : 1.56
        return (
          <group key={i} position={[O.x + e.x, 0, O.z + e.z]} rotation-y={e.ry}>
            {/* tripod: two front legs and one back leg, and the ledge */}
            <mesh material={wood} position={[-0.42, 1.0, 0.05]} rotation-z={0.12} castShadow>
              <boxGeometry args={[0.05, 2.1, 0.05]} />
            </mesh>
            <mesh material={wood} position={[0.42, 1.0, 0.05]} rotation-z={-0.12} castShadow>
              <boxGeometry args={[0.05, 2.1, 0.05]} />
            </mesh>
            <mesh material={wood} position={[0, 1.0, -0.38]} rotation-x={-0.35} castShadow>
              <boxGeometry args={[0.05, 2.15, 0.05]} />
            </mesh>
            <mesh material={wood} position={[0, 0.78, 0.12]} castShadow>
              <boxGeometry args={[W + 0.1, 0.05, 0.12]} />
            </mesh>
            {/* the drawing on its board */}
            <mesh position={[0, 0.8 + H / 2 + 0.02, 0.1]} rotation-x={-0.06} castShadow>
              <planeGeometry args={[W, H]} />
              <meshStandardMaterial map={t} roughness={0.9} />
            </mesh>
            {e.kind === 'commission' && (
              <>
                {/* the cheap plastic sleeve: a faint glossy sheet just in front */}
                <mesh position={[0, 0.8 + H / 2 + 0.02, 0.112]} rotation-x={-0.06} material={sleeve}>
                  <planeGeometry args={[W + 0.04, H + 0.04]} />
                </mesh>
                {/* ₹350 on the ledge: 200 + 100 + 50, and three coins */}
                {notes.map((n, k) => (
                  <mesh key={k} position={[-0.38 + k * 0.17, 0.81 + k * 0.002, 0.13]} rotation={[-Math.PI / 2, 0, 0.15 - k * 0.2]}>
                    <planeGeometry args={[0.15, 0.07]} />
                    <meshStandardMaterial map={n} roughness={0.85} />
                  </mesh>
                ))}
                {[0, 1, 2].map((k) => (
                  <mesh key={`k${k}`} material={coin} position={[0.25 + k * 0.035, 0.81, 0.13 + (k % 2) * 0.02]}>
                    <cylinderGeometry args={[0.012, 0.012, 0.003, 18]} />
                  </mesh>
                ))}
              </>
            )}
          </group>
        )
      })}
      <primitive object={string} />
      {/* the work, signed small in the corner of the hyperreal one */}
      <Text font={FONT.monoItalic} fontSize={0.035} color="#3a3a3f" position={[O.x + 2.7 + 0.25, 2.1, O.z - 42 + 0.35]} rotation-y={-0.55} anchorX="right">
        yoKi
      </Text>
    </SceneRoot>
  )
}

// ── specs ───────────────────────────────────────────────────────────────────────────────
// Camera: at eye height down the paper, then alongside each easel, then up the string.
const v = (x: number, y: number, z: number) => [O.x + x, y, O.z + z] as const

export function paperSpecs(drawRange: SceneRange): SceneSpec[] {
  return [
    {
      id: 'p2.paper',
      Component: (p) => <PaperWorld {...p} drawings={drawRange} />,
      camera: [
        { u: 0, pos: v(0, EYE, 3), at: v(0.2, 1.0, -6), fov: 58, cut: true },
        { u: 1.6, pos: v(0.1, EYE, -4), at: v(-2, 1.4, -14), fov: 58 },
        { u: 3.4, pos: v(0.2, EYE, -13), at: v(2, 1.3, -24), fov: 58 },
        { u: 5, pos: v(0, EYE, -22), at: v(-1.5, 1.4, -32), fov: 56 },
      ],
      look: [
        { u: 0, exposure: 0.25, contrast: 1.04, saturation: 1.12, tint: [1, 1, 1], lift: 0.02, liftTint: [0.14, 0.2, 0.2], paint: 0.42, paintRadius: 3, ink: 0.72, inkColor: [0.12, 0.12, 0.15], inkFar: 90, bloom: 0.35, vignette: 0.28, grain: 0.22, paper: 0.55, ca: 0, veilWhite: 0.9, veilBlack: 0, bloodLeft: 0, invert: 0, ao: 1.4, aoRadius: 1.2 },
        { u: 0.7, veilWhite: 0 },
      ],
      fog: { color: '#e9dfc8', near: 40, far: 260 },
    },
    {
      id: 'p2.drawings',
      Component: Drawings,
      camera: [
        { u: 0, pos: v(0, EYE, -22), at: v(-1.5, 1.4, -32), fov: 56 },
        { u: 1.2, pos: v(-0.6, EYE, -29.5), at: v(-2.5, 1.55, -33), fov: 50, tension: 0.6 },
        { u: 2.7, pos: v(0.7, EYE, -38.5), at: v(2.6, 1.6, -42), fov: 48, tension: 0.6 },
        { u: 4.3, pos: v(0.2, 1.7, -49.2), at: v(0.2, 1.62, -51.5), fov: 44, tension: 0.7 },
        { u: 6, pos: v(0.2, 1.5, -49.6), at: v(0.2, 6, -51.4), fov: 52 },
      ],
      look: [{ u: 0, veilWhite: 0 }],
      fog: { color: '#e9dfc8', near: 40, far: 260 },
    },
  ]
}

