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
  Color,
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  SRGBColorSpace,
  TextureLoader,
  Group,
  Mesh,
  MeshBasicMaterial,
  Shape,
  ShapeGeometry,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
} from 'three'
import { audio } from '../../audio/engine'
import type { SceneRange } from '../../content/film'
import { fx } from '../../engine/fx'
import { range, rng, smoothstep } from '../../engine/math'
import { makeTriggers } from '../../engine/triggers'
import { painted, triSet } from '../../gl/materials/painted'
import { POSES, preloadArms, useArm } from '../../gl/parts/arm'
import { touchFar } from '../pov'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { SceneSpec } from '../types'
import { banknote } from '../draw'
import { camDir, canvasTex, FONT, hemi, light, O2, skyMaterial, sun, within } from '../kit'

preloadArms(['teen'])

const O = O2
const EYE = 1.5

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
  return s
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
  return s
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
  return s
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
  return s
}

/** How far ahead of our feet the pencil meets the paper (m). */
const AHEAD = 2.4
const UP = new Vector3(0, 1, 0)
/** A yellow hex pencil, its graphite point at the origin, body along +y. */
function buildPencil() {
  const g = new Group()
  const part = (geo: BufferGeometry, color: string, y: number, rough = 0.5) => {
    const m = new Mesh(geo, painted({ color, roughness: rough }))
    m.position.y = y
    m.castShadow = true
    g.add(m)
  }
  part(new ConeGeometry(0.0011, 0.005, 8).rotateX(Math.PI), '#26262a', 0.0025)
  part(new CylinderGeometry(0.0037, 0.0011, 0.013, 6), '#dcb988', 0.0115, 0.9)
  part(new CylinderGeometry(0.0037, 0.0037, 0.125, 6), '#d9a21e', 0.0805, 0.3)
  part(new CylinderGeometry(0.0039, 0.0039, 0.01, 14), '#b8b4aa', 0.148, 0.2)
  part(new CylinderGeometry(0.0036, 0.0036, 0.011, 14), '#c8706a', 0.158, 0.9)
  return g
}

interface PopUp {
  mesh: Mesh
  hinge: Group
  z: number
  /** Metres of walking by which this layer lags the one behind it. */
  late: number
}

function PaperWorld({ range: r, drawings }: { range: SceneRange; drawings: SceneRange }) {
  const ground = useMemo(() => painted({ color: '#efe4cc', roughness: 0.96, detail: [0.08, 22, 0.04, 0.06] }), [])
  const sky = useMemo(() => skyMaterial([0.05, 0.2, 0.27], [0.12, 0.45, 0.45], [0.78, 0.72, 0.55]), [])
  const graphite = useMemo(() => painted({ color: '#2f2f35', roughness: 0.35, metalness: 0.4, rim: [0.8, 0.8, 0.85, 0.3] }), [])
  const trig = useMemo(() => makeTriggers(), [])

  // ── the pop-ups: rows on both sides of the walk, colours from the Moebius palette ───────
  const pops = useMemo(() => {
    const r = rng(23)
    const cols = ['#f2e8cf', '#e9c46a', '#2a9d8f', '#e76f51', '#f4dfb4', '#264653']
    const out: PopUp[] = []
    // one white for every cut edge: what makes it card and not a flat colour
    const edge = painted({ color: '#fffaf0', roughness: 1, spec: 0.1 })
    const face = (c: string) => painted({ color: c, roughness: 0.96, spec: 0.12, detail: [0.1, 34, 0.1, 0.07] })
    /** A piece of card: `layers` sheets stacked in front of each other, each a little lower and paler. */
    const add = (shape: Shape, x: number, z: number, ry: number, colour: string, layers = 1) => {
      const size = new Vector3()
      for (let l = 0; l < layers; l++) {
        const hinge = new Group()
        hinge.position.set(O.x + x + Math.sin(ry) * l * 0.5 + (l % 2 ? 0.5 : -0.2) * l, 0, O.z + z + Math.cos(ry) * l * 0.5)
        // YXZ: turn the piece first, then fold it about its own base
        hinge.rotation.order = 'YXZ'
        hinge.rotation.y = ry
        const probe = new ShapeGeometry(shape)
        probe.computeBoundingBox()
        probe.boundingBox!.getSize(size)
        const thick = Math.min(0.5, 0.012 * size.x + 0.02)
        const geo = new ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 10 })
        const c = new Color(colour).lerp(new Color('#fff3d8'), l * 0.22)
        const mesh = new Mesh(geo, [face(`#${c.getHexString()}`), edge])
        mesh.scale.set(1 - l * 0.12, 1 - l * 0.27, 1)
        mesh.castShadow = mesh.receiveShadow = true
        hinge.add(mesh)
        out.push({ mesh, hinge, z, late: l * 1.6 })
      }
    }
    for (let i = 0; i < 30; i++) {
      const side = i % 2 ? 1 : -1
      const z = 2 - i * 2.4 - r() * 1.5
      const x = side * (5.5 + r() * 13)
      const k = r()
      if (k < 0.5) add(hillShape(6 + r() * 10, 2 + r() * 4, i), x, z, (r() - 0.5) * 0.6, cols[Math.floor(r() * cols.length)], 3)
      else if (k < 0.8) add(treeShape(2.4 + r() * 2.5), x * 0.7, z, 0, r() > 0.5 ? '#2a9d8f' : '#264653', 2)
      else add(houseShape(2.6, 2.6 + r()), x, z, (r() - 0.5) * 0.8, '#f4dfb4')
    }
    // the far mesa and two big hills on the horizon (rise first, they are far)
    add(mesaShape(60, 22), -30, -130, 0.2, '#e76f51', 3)
    add(hillShape(70, 14, 99), 40, -110, -0.3, '#e9c46a', 2)
    add(hillShape(90, 18, 98), -10, -160, 0, '#2a9d8f', 2)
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
    const curve = new CatmullRomCurve3(pts)
    const geo = new TubeGeometry(curve, 600, 0.022, 5, false)
    return { mesh: new Mesh(geo, graphite), curve }
  }, [graphite])
  const lineCount = line.mesh.geometry.index!.count
  const arm = useArm('teen', { sleeve: '#3a86c8' })
  const pencil = useMemo(buildPencil, [])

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
        // far pieces are already up when the veil lifts; near ones spring up as we walk
        const s = range(dist + pp.late + (pp.z < -100 ? -60 : 0), 24, 9)
        // an underdamped spring: past upright, back, still
        const k = pp.z < -100 ? 1 : s <= 0 ? 0 : 1 - Math.exp(-5.5 * s) * Math.cos(s * 9) * (1 - s)
        pp.hinge.rotation.x = (-Math.PI / 2) * (1 - k) * 0.995
        if (!pp.hinge.userData.up && s > 0.25 && pp.z > -100 && u > (p || 0)) audio.cue(pp.late ? 'rustle0' : 'rustle1', { gain: 0.16, pan: Math.sign(pp.hinge.position.x - O.x) * 0.5, rate: 0.7 + pp.late * 0.2 })
        pp.hinge.userData.up = s > 0.25
      }

      // the line is drawn ~2.5 m ahead of the camera (and finished by the drawings)
      const reach = Math.min(1, (3 - (cz - O.z - AHEAD)) / 63)
      const hand = u < r.length - 0.1 && u > -0.2
      const dp = u > r.length ? 1 : Math.max(0.002, reach)
      line.mesh.geometry.setDrawRange(0, Math.floor((lineCount * dp) / 30) * 30)
      // our hand holds the pencil whose point, in perspective, is exactly where the line ends
      arm.root.visible = pencil.visible = hand
      if (hand) {
        line.curve.getPointAt(dp, tmp.w)
        const lower = smoothstep(r.length - 0.6, r.length - 0.15, u) + 1 - smoothstep(0.15, 0.7, u)
        const tip = touchFar(arm, tmp.w, 0.44, { shoulder: [0.24, -0.34, -0.02], pole: [0.8, -0.6, 0.2], fingers: [-0.5, -0.15, -0.8], palm: [-0.55, -0.75, 0.3] }, POSES.write, 'index', [0.012, 0.03 - lower * 0.35, 0.022])
        pencil.position.copy(tip)
        camDir(0, -1, 0, tmp.v)
        pencil.position.addScaledVector(tmp.v, lower * 0.35)
        pencil.quaternion.setFromUnitVectors(UP, camDir(0.42, 0.72, 0.5, tmp.v))
        if (Math.abs(u - (p || u)) > 0.002 && Math.floor(u * 9) !== Math.floor((p || u) * 9)) audio.cue('rustle0', { gain: 0.07, rate: 2.4 })
      }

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
      <primitive object={line.mesh} />
      <primitive object={arm.root} />
      <primitive object={pencil} />
    </SceneRoot>
  )
}

/** One graphite drawing from /textures/p2. */
const drawing = (name: string) => {
  const t = new TextureLoader().load(`${import.meta.env.BASE_URL}textures/p2/draw_${name}.webp`)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}

// ── the three drawings ──────────────────────────────────────────────────────────────────
function Drawings({ range: r }: { range: SceneRange }) {
  const wood = useMemo(() => painted({ color: '#b98a5c', roughness: 0.7, tri: { set: triSet('wood049'), scale: 1.5, normal: 0.6, rough: 0.4 } }), [])
  // the drawings themselves (canvas: paper + graphite)
  const tex = useMemo(
    () => ({
      // made from the film's own cast (tools/portraits): the family on paper is the family in the house
      family: drawing('family'),
      ganev: drawing('portrait'),
      commission: drawing('commission'),
    }),
    [],
  )
  const sheets = useMemo(() => EASELS.map((e) => painted({ map: tex[e.kind], roughness: 0.95, spec: 0.15 })), [tex])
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
              <primitive object={sheets[i]} attach="material" />
            </mesh>
            <mesh position={[0, 0.8 + H / 2 + 0.02, 0.083]} rotation-x={-0.06} material={wood} castShadow>
              <boxGeometry args={[W + 0.07, H + 0.07, 0.025]} />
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
        { u: 1.2, pos: v(-1.45, EYE, -30.9), at: v(-2.6, 1.5, -33), fov: 50, tension: 0.7 },
        { u: 2.7, pos: v(1.5, EYE, -39.9), at: v(2.7, 1.58, -42), fov: 48, tension: 0.7 },
        { u: 4.3, pos: v(0.2, 1.7, -49.2), at: v(0.2, 1.62, -51.5), fov: 44, tension: 0.7 },
        { u: 6, pos: v(0.2, 1.5, -49.6), at: v(0.2, 6, -51.4), fov: 52 },
      ],
      look: [{ u: 0, veilWhite: 0 }],
      fog: { color: '#e9dfc8', near: 40, far: 260 },
    },
  ]
}

