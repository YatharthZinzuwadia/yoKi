// 02.5 — The first machine. A child's bedroom floor at night: a beige PC tower lies open,
// dusty fan, ribbon cables, floppies scattered; the CRT on the desk hums. On its screen a globe
// turns and zooms down from space toward home (Ahmedabad), then the screen gives way to code.
// A phone bill is taped to the monitor's edge (age 12: he thought the internet was free).
// The cable becomes a circuit trace that climbs the wall, and one line of code walks along it.
// Late, a dim window labelled `nexushub` opens, flickers, and closes: praised, not enough.
//
// HOW: the CRT is a CanvasTexture redrawn every frame (globe → zoom → code). The trace is a
// glowing tube whose draw range follows u; the code is troika Text placed along the wall.

import { Text } from '@react-three/drei'
import { useMemo } from 'react'
import { BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SphereGeometry, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector3, type Material, type Object3D, type Texture } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { audio } from '../../audio/engine'
import type { SceneRange } from '../../content/film'
import { film } from '../../engine/director'
import { fx } from '../../engine/fx'
import { range, rng, smoothstep } from '../../engine/math'
import { makeTriggers } from '../../engine/triggers'
import { painted, triSet, type PaintedMaterial } from '../../gl/materials/painted'
import { mixPose, newPose, POSES, preloadArms, useArm } from '../../gl/parts/arm'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { SceneSpec } from '../types'
import { camDir, camPoint, canvasTex, FONT, glow, hemi, instanced, light, O2, within, type Placement } from '../kit'

preloadArms(['teen', 'adult'])

const O = new Vector3(O2.x, 0, O2.z - 960)
const DESK = new Vector3(O.x, 0, O.z - 2.2)

/** Redraw the CRT for scene time u: a turning globe that zooms in, then green code. */
function drawCRT(ctx: CanvasRenderingContext2D, w: number, h: number, u: number) {
  ctx.fillStyle = '#04120c'
  ctx.fillRect(0, 0, w, h)
  const zoom = smoothstep(1.0, 2.6, u)
  if (u < 2.9) {
    const R = h * (0.32 + zoom * 2.6)
    const cx = w / 2, cy = h / 2 + zoom * R * 0.25
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cy, R, 0, Math.PI * 2)
    ctx.fillStyle = '#0a3550'
    ctx.fill()
    ctx.clip()
    // continents as drifting blobs; meridians and parallels in thin cyan
    const r = rng(4)
    const spin = u * 0.6
    ctx.fillStyle = '#2f7a4a'
    for (let i = 0; i < 9; i++) {
      const lon = r() * Math.PI * 2 + spin, lat = (r() - 0.5) * 2.2
      const x = cx + Math.sin(lon) * R * Math.cos(lat), y = cy - Math.sin(lat) * R
      if (Math.cos(lon) < 0) continue
      ctx.beginPath()
      ctx.ellipse(x, y, R * (0.12 + r() * 0.2), R * (0.08 + r() * 0.12), r(), 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.strokeStyle = 'rgba(127,255,212,0.35)'
    ctx.lineWidth = 1
    for (let k = -3; k <= 3; k++) {
      ctx.beginPath()
      ctx.ellipse(cx, cy, R * Math.abs(Math.cos(spin + k * 0.45)), R, 0, 0, Math.PI * 2)
      ctx.stroke()
      ctx.beginPath()
      ctx.ellipse(cx, cy - (k / 3.5) * R, R * Math.sqrt(1 - (k / 3.5) ** 2), R * 0.08, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.restore()
    // the target: a pulsing cross-hair on home
    if (zoom > 0.3) {
      ctx.strokeStyle = `rgba(255,140,26,${zoom})`
      ctx.lineWidth = 2
      ctx.strokeRect(w / 2 - 18, h / 2 - 18, 36, 36)
      ctx.fillStyle = `rgba(255,220,180,${zoom})`
      ctx.font = '16px monospace'
      ctx.fillText('ahmedabad', w / 2 + 26, h / 2 + 6)
    }
  } else {
    // the first code: green phosphor, a cursor blinking
    ctx.fillStyle = '#7fffd4'
    ctx.font = '18px monospace'
    const lines = ['C:\\> dir', ' GAMES     <DIR>', ' PAINT     <DIR>', ' HELLO.BAS', 'C:\\> type hello.bas', '10 PRINT "HELLO"', '20 GOTO 10', 'C:\\> _']
    const n = Math.floor(range(u, 2.9, 4.2) * lines.length)
    lines.slice(0, n + 1).forEach((l, i) => ctx.fillText(l, 24, 36 + i * 26))
  }
  // scanlines and the CRT's curve-dark corners
  ctx.fillStyle = 'rgba(0,0,0,0.18)'
  for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1)
  const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.7)
  g.addColorStop(0, 'rgba(0,0,0,0)')
  g.addColorStop(1, 'rgba(0,0,0,0.75)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
}

const UP = new Vector3(0, 1, 0)
/** The screw we are turning (tower space). */
const SCREW = new Vector3(0.055, 0.3, 0.1)

type Put = (geo: BufferGeometry, m: Material, x: number, y: number, z: number, rx?: number, ry?: number, rz?: number) => Mesh
const putIn = (g: Object3D): Put => (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => {
  const o = new Mesh(geo, m)
  o.position.set(x, y, z)
  o.rotation.set(rx, ry, rz)
  o.castShadow = o.receiveShadow = true
  g.add(o)
  return o
}

/** A screwdriver, tip at the origin, handle along +y. */
function buildDriver() {
  const g = new Group(), put = putIn(g)
  put(new CylinderGeometry(0.0028, 0.0028, 0.1, 10), painted({ color: '#c0c4c8', roughness: 0.25, spec: 2 }), 0, 0.05, 0)
  put(new CylinderGeometry(0.011, 0.009, 0.085, 6), painted({ color: '#c8341e', roughness: 0.3, spec: 1.4 }), 0, 0.142, 0)
  return g
}
/** The father's watch: a steel band and a pale dial (axis = +y, along the arm). */
function buildWatch() {
  const g = new Group(), put = putIn(g), steel = painted({ color: '#b8bcc0', roughness: 0.25, spec: 2 })
  const band = put(new CylinderGeometry(0.031, 0.031, 0.018, 28, 1, true), steel, 0, 0, 0)
  ;(band.material as PaintedMaterial).side = DoubleSide
  put(new CylinderGeometry(0.018, 0.018, 0.009, 24), steel, 0, 0, 0.033, Math.PI / 2)
  put(new CylinderGeometry(0.0155, 0.0155, 0.0095, 24), painted({ color: '#e8e2d0', roughness: 0.2 }), 0, 0, 0.0335, Math.PI / 2)
  return g
}

/** The bedroom: desk, computer, the opened tower on the floor, bed, shelf, window, a boy's things. */
function buildRoom(bill: Texture, screen: Texture) {
  const g = new Group()
  g.position.copy(O)
  const put = putIn(g), r = rng(8)
  const beige = painted({ color: '#d6cbb0', roughness: 0.55, spec: 0.6 }), shade = painted({ color: '#a89e86', roughness: 0.6 })
  const dark = painted({ color: '#1e1c1a', roughness: 0.6 }), steel = painted({ color: '#a8acb0', roughness: 0.3, spec: 1.8 })
  const wood = painted({ color: '#b08058', roughness: 0.5, tri: { set: triSet('wood049'), scale: 1.1, normal: 0.4, rough: 0.3, tint: [1.3, 1.1, 0.9] } })
  const rb = (w: number, h: number, d: number, k = 0.01) => new RoundedBoxGeometry(w, h, d, 3, k)
  const DZ = -2.2
  // ── desk with a drawer unit and a keyboard shelf
  put(rb(1.7, 0.04, 0.72), wood, 0, 0.73, DZ)
  put(rb(0.4, 0.68, 0.62), wood, 0.62, 0.36, DZ)
  for (let i = 0; i < 3; i++) { put(rb(0.37, 0.2, 0.02, 0.006), wood, 0.62, 0.15 + i * 0.215, DZ + 0.315); put(rb(0.1, 0.012, 0.02, 0.004), steel, 0.62, 0.17 + i * 0.215, DZ + 0.335) }
  put(rb(0.04, 0.7, 0.62), wood, -0.8, 0.36, DZ)
  // ── the monitor: bezel, stepped back shell with vents, tilt foot, domed glass
  put(rb(0.5, 0.43, 0.09, 0.018), beige, 0, 1.035, DZ + 0.16)
  put(rb(0.46, 0.39, 0.2, 0.03), beige, 0, 1.035, DZ + 0.03)
  put(rb(0.32, 0.28, 0.18, 0.05), shade, 0, 1.02, DZ - 0.13)
  for (let i = 0; i < 9; i++) put(rb(0.3, 0.004, 0.14, 0.001), dark, 0, 1.232, DZ - 0.04 + i * 0.0001, 0, 0, 0).position.z = DZ + 0.09 - i * 0.014
  put(new CylinderGeometry(0.13, 0.16, 0.035, 32), shade, 0, 0.77, DZ + 0.04)
  put(new CylinderGeometry(0.07, 0.1, 0.05, 24), beige, 0, 0.805, DZ + 0.04)
  put(rb(0.43, 0.33, 0.02, 0.012), dark, 0, 1.05, DZ + 0.198)
  const glass = new PlaneGeometry(0.395, 0.3, 24, 18), gp = glass.attributes.position
  for (let i = 0; i < gp.count; i++) gp.setZ(i, 0.014 * (1 - (gp.getX(i) / 0.1975) ** 2) * (1 - (gp.getY(i) / 0.15) ** 2))
  put(glass, new MeshBasicMaterial({ map: screen, toneMapped: false }), 0, 1.05, DZ + 0.21)
  put(new CylinderGeometry(0.008, 0.008, 0.012, 14), shade, 0.19, 0.848, DZ + 0.208, Math.PI / 2)
  put(new SphereGeometry(0.004, 8, 6), glow('#7fff9a'), 0.155, 0.848, DZ + 0.206)
  // the bill, taped to the bezel's edge
  put(new PlaneGeometry(0.13, 0.18), painted({ map: bill, roughness: 0.95, side: DoubleSide }), 0.31, 1.06, DZ + 0.2, 0, -0.25, 0.06)
  put(new PlaneGeometry(0.05, 0.018), painted({ color: '#d8cc98', transparent: true, opacity: 0.7 }), 0.265, 1.14, DZ + 0.215, 0, -0.15, 0.2)
  // ── keyboard: every key
  put(rb(0.47, 0.022, 0.17, 0.008), beige, -0.02, 0.765, DZ + 0.29, 0.05)
  const keys: Placement[] = []
  for (let a = 0; a < 5; a++) for (let b = 0; b < 19; b++) if (b !== 14) keys.push({ p: [-0.235 + b * 0.0238, 0.782 + (4 - a) * 0.0015, DZ + 0.232 + a * 0.028], r: [0.05, 0, 0], s: [a === 4 && b > 3 && b < 9 ? 1.3 : 1, 1, 1] })
  g.add(instanced(rb(0.02, 0.012, 0.022, 0.003), painted({ color: '#e6dec8', roughness: 0.6 }), keys))
  // ball mouse on its pad, speakers, a mug, a cup of pens, exercise books
  put(rb(0.2, 0.005, 0.17, 0.002), painted({ color: '#27406a', roughness: 0.95 }), 0.4, 0.754, DZ + 0.24)
  put(new SphereGeometry(0.03, 20, 14), beige, 0.4, 0.765, DZ + 0.23).scale.set(1, 0.6, 1.6)
  for (const x of [-0.4, 0.42]) { put(rb(0.09, 0.19, 0.1), beige, x, 0.85, DZ + 0.05); put(new CylinderGeometry(0.032, 0.032, 0.01, 24), dark, x, 0.87, DZ + 0.1, Math.PI / 2) }
  put(new CylinderGeometry(0.035, 0.03, 0.09, 20), painted({ color: '#b83a2e', roughness: 0.3 }), -0.6, 0.795, DZ + 0.12)
  for (let i = 0; i < 5; i++) put(new CylinderGeometry(0.0035, 0.0035, 0.15, 6), painted({ color: ['#d9a21e', '#2a6fa8', '#b8321e', '#26262a', '#3a8a4a'][i], roughness: 0.4 }), -0.6 + (r() - 0.5) * 0.03, 0.85, DZ + 0.12 + (r() - 0.5) * 0.03, (r() - 0.5) * 0.4, 0, (r() - 0.5) * 0.4)
  for (let i = 0; i < 4; i++) put(rb(0.17, 0.012, 0.23, 0.003), painted({ color: ['#7a5a3a', '#8a6a44', '#3a5a7a', '#8a6a44'][i], roughness: 0.9 }), -0.66, 0.757 + i * 0.013, DZ - 0.14, 0, r() * 0.4)
  // cables falling behind the desk to the floor
  for (let i = 0; i < 4; i++) {
    const c = new CatmullRomCurve3([[0.1 - i * 0.06, 0.85, DZ - 0.2], [0, 0.6, DZ - 0.42], [-0.2 - i * 0.1, 0.06, DZ - 0.3], [-0.45 - i * 0.06, 0.012, DZ + 0.35], [-0.62, 0.05 + i * 0.05, DZ + 0.75]].map(([x, y, z]) => new Vector3(x, y, z)))
    put(new TubeGeometry(c, 50, 0.005, 6), i % 2 ? shade : dark, 0, 0, 0)
  }

  // ── the tower, its side off, guts toward us
  const tower = new Group(), tp = putIn(tower)
  tower.position.set(-0.5, 0, -1.2)
  tower.rotation.y = -0.55 // the open side toward us
  g.add(tower)
  const pcb = painted({ color: '#1f6b3a', roughness: 0.4, spec: 1.2 }), gold = painted({ color: '#d8b04a', roughness: 0.3, spec: [2, 1.5, 0.7] }), chip = painted({ color: '#17171a', roughness: 0.45 })
  tp(rb(0.015, 0.44, 0.46, 0.004), beige, -0.1, 0.22, 0)
  for (const y of [0.007, 0.433]) tp(rb(0.2, 0.014, 0.46, 0.004), beige, 0, y, 0)
  tp(rb(0.2, 0.43, 0.012, 0.004), steel, 0, 0.22, -0.225)
  tp(rb(0.21, 0.45, 0.03, 0.008), beige, 0, 0.22, 0.24)
  for (let i = 0; i < 3; i++) tp(rb(0.16, 0.045, 0.012, 0.004), shade, 0, 0.39 - i * 0.052, 0.257)
  tp(rb(0.012, 0.34, 0.34, 0.002), pcb, -0.082, 0.2, -0.04)
  // chips, sockets, slots, capacitors on the board; two cards standing in their slots
  for (let i = 0; i < 22; i++) tp(rb(0.008, 0.012 + r() * 0.03, 0.012 + r() * 0.03, 0.002), chip, -0.072, 0.05 + r() * 0.3, -0.19 + r() * 0.3)
  for (let i = 0; i < 12; i++) tp(new CylinderGeometry(0.005, 0.005, 0.02, 10), i % 3 ? gold : chip, -0.066, 0.06 + r() * 0.28, -0.19 + r() * 0.3, 0, 0, Math.PI / 2)
  for (let i = 0; i < 4; i++) tp(rb(0.012, 0.008, 0.2, 0.002), i < 2 ? painted({ color: '#e8e2d0' }) : chip, -0.07, 0.06 + i * 0.03, -0.08)
  for (let i = 0; i < 2; i++) { tp(rb(0.1, 0.004, 0.19, 0.001), pcb, -0.02, 0.06 + i * 0.06, -0.08); for (let k = 0; k < 4; k++) tp(rb(0.022, 0.006, 0.022, 0.002), chip, -0.035 + (k % 2) * 0.04, 0.066 + i * 0.06, -0.14 + k * 0.03) }
  tp(rb(0.15, 0.09, 0.15, 0.004), steel, 0, 0.375, -0.14) // power supply
  tp(rb(0.12, 0.2, 0.16, 0.004), steel, 0.0, 0.3, 0.145) // drive cage; the screw is on it
  tp(new CylinderGeometry(0.006, 0.006, 0.006, 14), gold, 0.062, SCREW.y, SCREW.z, 0, 0, Math.PI / 2)
  // the processor's fan, turning, dust in its blades
  const fan = new Group()
  fan.position.set(-0.045, 0.23, -0.03)
  const fp = putIn(fan)
  tp(rb(0.02, 0.085, 0.085, 0.006), chip, -0.062, 0.23, -0.03)
  fp(new CylinderGeometry(0.012, 0.012, 0.012, 16), shade, 0, 0, 0, 0, 0, Math.PI / 2)
  for (let k = 0; k < 7; k++) { const b = fp(new PlaneGeometry(0.018, 0.03), painted({ color: '#4a4844', roughness: 1, side: DoubleSide }), 0, Math.cos(k * 0.898) * 0.025, Math.sin(k * 0.898) * 0.025); b.rotation.set(k * 0.898, 0.9, 0) }
  tower.add(fan)
  // grey ribbon cables sagging out of the case
  for (let k = 0; k < 3; k++) {
    const c = new CatmullRomCurve3([new Vector3(-0.06, 0.3 - k * 0.05, -0.1), new Vector3(0.1 + k * 0.03, 0.24 - k * 0.06, -0.06), new Vector3(0.13, 0.2 + k * 0.03, 0.04), new Vector3(0.06, 0.26 + k * 0.03, 0.09)])
    const rib = new BufferGeometry(), v: number[] = [], idx: number[] = []
    for (let i = 0; i <= 24; i++) { const q = c.getPoint(i / 24); v.push(q.x, q.y - 0.02, q.z, q.x, q.y + 0.02, q.z); if (i < 24) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) }
    rib.setAttribute('position', new BufferAttribute(new Float32Array(v), 3)); rib.setIndex(idx); rib.computeVertexNormals()
    tp(rib, painted({ color: '#b4b2ac', roughness: 0.7, side: DoubleSide, }), 0, 0, 0)
  }
  // the side panel leaning on the desk, loose screws in a steel lid, floppies fanned on the floor
  put(rb(0.44, 0.42, 0.01, 0.004), beige, 0.2, 0.2, -1.78, -0.18)
  put(new CylinderGeometry(0.05, 0.045, 0.012, 24), steel, 0.02, 0.006, -0.78)
  for (let i = 0; i < 7; i++) put(new CylinderGeometry(0.003, 0.002, 0.008, 8), gold, 0.02 + (r() - 0.5) * 0.06, 0.015, -0.78 + (r() - 0.5) * 0.06, r() * 3, 0, r() * 3)
  for (let i = 0; i < 8; i++) {
    const f = new Group(), q = putIn(f)
    q(rb(0.09, 0.0035, 0.094, 0.001), painted({ color: ['#1b1b1d', '#2a4c8a', '#8a2a24', '#c8a838'][i % 4], roughness: 0.4 }), 0, 0, 0)
    q(rb(0.045, 0.0045, 0.028, 0.001), steel, 0, 0, -0.034)
    q(rb(0.068, 0.0042, 0.045, 0.001), painted({ color: '#e8e2d0', roughness: 0.95 }), 0, 0, 0.022)
    f.position.set(0.2 + i * 0.05 + r() * 0.04, 0.004 + i * 0.002, -0.95 + r() * 0.25)
    f.rotation.y = 0.3 + i * 0.22
    g.add(f)
  }

  put(new PlaneGeometry(7, 6), painted({ color: '#8f9aa0', roughness: 1 }), 0, 3, -1, Math.PI / 2)
  // ── the rest of the room: bed, lamp, shelf of books and toys, window, drawings, a kite
  const sheet = new PlaneGeometry(1.0, 2.0, 30, 50), sp = sheet.attributes.position
  for (let i = 0; i < sp.count; i++) sp.setZ(i, 0.018 * Math.sin(sp.getX(i) * 9 + Math.sin(sp.getY(i) * 6) * 2) - 0.25 * smoothstep(0.43, 0.5, Math.abs(sp.getX(i))))
  sheet.computeVertexNormals()
  put(rb(0.95, 0.35, 2.0, 0.05), wood, -1.85, 0.2, 0.1)
  put(sheet, painted({ color: '#4a6a9a', roughness: 0.95, side: DoubleSide, spec: 0.15, detail: [0.1, 60, 0.15, 0.1] }), -1.85, 0.46, 0.1, -Math.PI / 2)
  put(new SphereGeometry(0.26, 24, 16), painted({ color: '#d8d2c0', roughness: 1, spec: 0.1 }), -1.85, 0.52, -0.65).scale.set(1.35, 0.35, 0.8)
  put(rb(0.36, 0.5, 0.34), wood, -2.1, 0.25, -1.2)
  put(new CylinderGeometry(0.02, 0.05, 0.2, 16), gold, -2.1, 0.6, -1.2)
  put(new CylinderGeometry(0.07, 0.13, 0.15, 24, 1, true), new MeshBasicMaterial({ color: '#f2b46a', side: DoubleSide }), -2.1, 0.76, -1.2)
  for (const y of [1.45, 1.8]) {
    put(rb(1.2, 0.025, 0.2, 0.005), wood, 1.75, y, -3.38)
    for (let x = 1.2, i = 0; x < 2.05; i++) { const w = 0.018 + r() * 0.03, h = 0.16 + r() * 0.08; put(rb(w, h, 0.14, 0.003), painted({ color: ['#8a3a2c', '#2a5a7a', '#c8a03a', '#3a6a4a', '#d8d0bc', '#5a3a5a'][Math.floor(r() * 6)], roughness: 0.85 }), x + w / 2, y + 0.013 + h / 2, -3.38, 0, 0, i % 6 === 5 ? 0.12 : 0); x += w + 0.002 }
  }
  put(new SphereGeometry(0.09, 24, 18), painted({ color: '#2a6aa8', roughness: 0.3 }), 2.2, 1.56, -3.36) // a small globe
  put(new TorusGeometry(0.1, 0.006, 8, 32), gold, 2.2, 1.56, -3.36, 0, 0.5)
  // window: night, bars, a curtain
  const night = glow('#16233c')
  put(new PlaneGeometry(1.2, 1.3), night, 3.18, 1.6, -1.4, 0, -Math.PI / 2)
  for (let i = -3; i <= 3; i++) put(new CylinderGeometry(0.008, 0.008, 1.3, 8), dark, 3.15, 1.6, -1.4 + i * 0.17)
  for (const s2 of [-1, 1]) put(rb(0.06, 1.42, 0.07), wood, 3.15, 1.6, -1.4 + s2 * 0.62)
  for (const y of [0.93, 2.27]) put(rb(0.06, 0.07, 1.3), wood, 3.15, y, -1.4)
  // his drawings taped over the desk, and a paper kite
  const art = (seed: number) => canvasTex(256, 320, (c, w, h) => {
    const q = rng(seed)
    c.fillStyle = '#efe7d2'; c.fillRect(0, 0, w, h)
    c.strokeStyle = '#3a3a40'; c.lineCap = 'round'
    for (let i = 0; i < 26; i++) { c.lineWidth = 1 + q() * 2; c.beginPath(); c.arc(w / 2 + (q() - 0.5) * 30, h / 2 + (q() - 0.5) * 40, 30 + q() * 60, q() * 7, q() * 7); c.stroke() }
  })
  for (let i = 0; i < 4; i++) put(new PlaneGeometry(0.2, 0.26), painted({ map: art(i + 3), roughness: 0.95 }), -0.75 + i * 0.27, 1.62 + (i % 2) * 0.1, -3.485, 0, 0, (r() - 0.5) * 0.14)
  const kite = put(new PlaneGeometry(0.42, 0.42), painted({ color: '#d8483a', roughness: 0.9, side: DoubleSide }), -1.6, 1.95, -3.47, 0, 0, Math.PI / 4 + 0.15)
  kite.add(new Mesh(new BoxGeometry(0.58, 0.004, 0.006).rotateZ(Math.PI / 4), wood))
  return { g, tower, fan }
}

function Machine({ range: r }: { range: SceneRange }) {
  const wall = useMemo(() => painted({ color: '#7f95a3', roughness: 0.92, tri: { set: triSet('plaster001'), scale: 0.5, normal: 0.6, rough: 0.4 }, spec: 0.25 }), [])
  const floorM = useMemo(() => painted({ color: '#a89c8a', roughness: 0.45, tri: { set: triSet('concrete034'), scale: 0.5, normal: 0.25, rough: 0.4 } }), [])
  // the CRT screen: a canvas redrawn each frame (small: 384 × 288 is plenty for a CRT)
  const crt = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 384
    c.height = 288
    const t = new CanvasTexture(c)
    t.colorSpace = SRGBColorSpace
    return { c, ctx: c.getContext('2d')!, t }
  }, [])
  const bill = useMemo(
    () =>
      canvasTex(256, 360, (c, w, h) => {
        c.fillStyle = '#f2eee4'
        c.fillRect(0, 0, w, h)
        c.fillStyle = '#333'
        c.font = 'bold 18px sans-serif'
        c.fillText('TELEPHONE BILL', 18, 36)
        c.font = '13px monospace'
        ;['STD/ISD', 'INTERNET (DIAL-UP)', 'RENTAL', 'TAXES'].forEach((t, i) => c.fillText(t, 18, 80 + i * 26))
        c.font = 'bold 26px monospace'
        c.fillText('₹ ████', 60, 250)
        c.strokeStyle = '#c0101a'
        c.lineWidth = 4
        c.beginPath()
        c.ellipse(118, 240, 92, 34, -0.05, 0, Math.PI * 2)
        c.stroke()
      }),
    [],
  )
  // the trace: from the PC tower up the wall and along it (draws itself)
  const trace = useMemo(() => {
    const pts = [
      new Vector3(O.x - 0.6, 0.15, O.z - 1.6), new Vector3(O.x - 1.6, 0.05, O.z - 2.9), new Vector3(O.x - 2.3, 0.4, O.z - 3.45),
      new Vector3(O.x - 2.3, 1.6, O.z - 3.48), new Vector3(O.x - 1.0, 2.3, O.z - 3.48), new Vector3(O.x + 1.2, 2.3, O.z - 3.48), new Vector3(O.x + 2.6, 3.4, O.z - 3.48),
    ]
    return new Mesh(new TubeGeometry(new CatmullRomCurve3(pts, false, 'catmullrom', 0.1), 300, 0.012, 6, false), new MeshBasicMaterial({ color: '#7fffd4', toneMapped: false }))
  }, [])
  const traceCount = trace.geometry.index!.count
  const room = useMemo(() => buildRoom(bill, crt.t), [bill, crt])
  const mine = useArm('teen', { sleeve: '#3a86c8' }), his = useArm('adult', { kada: false, skin: '#9c7558', sleeve: '#d8cfb8' })
  const driver = useMemo(buildDriver, []), watch = useMemo(buildWatch, [])
  const T = useMemo(() => ({ a: new Vector3(), b: new Vector3(), c: new Vector3(), pose: newPose(), pose2: newPose() }), [])
  const trig = useMemo(() => makeTriggers(), [])

  useSceneFrame(r, (u) => {
    const p = trig.step(u)
    hemi([0.1, 0.11, 0.15], [0.05, 0.045, 0.045])
    // the bedside lamp keeps a warm corner
    light(O.x - 2.0, 0.95, O.z + 0.2, 3.6, '#ffb468', 3.4)
    // the CRT is the room's light: cool blue-green on everything, flickering with the image
    drawCRT(crt.ctx, crt.c.width, crt.c.height, u)
    crt.t.needsUpdate = true
    const flick = 0.85 + 0.15 * Math.sin(u * 47) * Math.sin(u * 13)
    light(DESK.x, 1.1, DESK.z + 0.75, 4.5, u < 2.9 ? '#8fb8e8' : '#8fe8c8', (u < 2.9 ? 2.0 : 1.6) * flick)
    // the old game's pixel light on the far wall (colour hops)
    const hue = ['#ff4fa3', '#4fd1ff', '#ffd24f'][Math.floor(u * 3) % 3]
    light(O.x + 1.8, 1.4, O.z - 2.8, 3, hue, 0.35)
    // a lamp outside the window, sodium, through the curtain
    light(O.x + 2.6, 2.2, O.z + 0.5, 6, '#ff8c1a', 0.6)
    const k = smoothstep(3.2, 5.0, u)
    trace.geometry.setDrawRange(0, Math.floor((traceCount * k) / 3) * 3)
    if (k > 0) light(O.x - 1.2, 2.2, O.z - 3.0, 3, '#7fffd4', 0.6 * k)
    room.fan.rotation.x = film.clock * 7
    // two hands on one screwdriver: mine turns it, his steadies mine, then lets go
    const work = 1 - smoothstep(0.95, 1.25, u), away = 1 - work
    const let_go = smoothstep(0.62, 0.85, u)
    mine.root.visible = driver.visible = work > 0.01
    his.root.visible = watch.visible = work > 0.01 && let_go < 1
    if (work > 0.01) {
      room.tower.updateMatrixWorld(true)
      // the screw on the board; the driver stands out of it toward us
      const screw = room.tower.localToWorld(T.a.copy(SCREW))
      const out = T.b.set(0.9, 0.75, 0.75).normalize()
      driver.position.copy(screw).addScaledVector(out, away * 0.4)
      driver.quaternion.setFromUnitVectors(UP, out)
      driver.rotateY(Math.sin(film.clock * 2.2) * 0.7)
      const grip = T.c.copy(driver.position).addScaledVector(out, 0.15)
      mixPose(POSES.grip, POSES.cradle, 0.3, T.pose)
      mine.setPose(T.pose)
      mine.place({ shoulder: camPoint(0.18, -0.28, -0.14, new Vector3()), wrist: grip.clone().add(camDir(0.35, -0.35, 0.5, new Vector3()).multiplyScalar(0.075)), pole: camDir(0.8, -0.6, 0, new Vector3()), fingers: camDir(-0.55, 0.25, -0.75, new Vector3()), palm: camDir(-0.75, 0.1, 0.5, new Vector3()) })
      mixPose(POSES.cradle, POSES.relaxed, let_go, T.pose2)
      his.setPose(T.pose2)
      const back = let_go * 0.45 + away
      his.place({ shoulder: camPoint(-0.42, -0.06, -0.22, new Vector3()), wrist: grip.clone().add(camDir(-0.8, 0.45, 0.25, new Vector3()).multiplyScalar(0.14 + back)), pole: camDir(-0.7, -0.7, 0, new Vector3()), fingers: camDir(0.85, -0.25, -0.35, new Vector3()), palm: camDir(0.1, -0.85, 0.1, new Vector3()) })
      // his steel watch, just above the wrist
      his.bones.lowerarm_r.getWorldPosition(T.b)
      his.bones.hand_r.getWorldPosition(T.c)
      watch.position.lerpVectors(T.c, T.b, 0.16)
      watch.quaternion.setFromUnitVectors(UP, T.b.sub(T.c).normalize())
      light(screw.x + 0.35, 0.75, screw.z + 0.45, 1.8, '#ffd9a8', 2.6 * work)
    }
    if (trig.crossed(p, u, 0.15) || trig.crossed(p, u, 0.45)) audio.cue('creak0', { gain: 0.12, rate: 2.2 })
    if (trig.crossed(p, u, 0.3)) audio.cue('squeak', { gain: 0.08, rate: 3 })
    if (trig.crossed(p, u, 2.9)) audio.cue('clink', { gain: 0.3 })
    fx.flash += smoothstep(5.6, 6, u) * 0.9 * within(u, r.length)
  })


  return (
    <SceneRoot range={r}>
      {/* the room: floor, back wall, side wall, a window with the curtain drawn */}
      <mesh position={[O.x, 0, O.z - 1]} rotation-x={-Math.PI / 2} material={floorM} receiveShadow>
        <planeGeometry args={[7, 6]} />
      </mesh>
      <mesh position={[O.x, 1.5, O.z - 3.5]} material={wall} receiveShadow>
        <planeGeometry args={[7, 3]} />
      </mesh>
      <mesh position={[O.x - 2.4, 1.5, O.z - 1]} rotation-y={Math.PI / 2} material={wall}>
        <planeGeometry args={[6, 3]} />
      </mesh>
      <mesh position={[O.x + 3.2, 1.5, O.z - 1]} rotation-y={-Math.PI / 2} material={wall}>
        <planeGeometry args={[6, 3]} />
      </mesh>
      <primitive object={room.g} />
      {[mine.root, his.root, driver, watch].map((o, i) => <primitive key={i} object={o} />)}
      <primitive object={trace} />
      {/* the line of code walking along the trace */}
      <Text font={FONT.mono} fontSize={0.075} color="#7fffd4" position={[O.x + 0.1, 2.42, O.z - 3.46]} anchorX="center">
        {'const me = many.reduce((self, life) => self + life, "")'}
      </Text>
    </SceneRoot>
  )
}

const v = (x: number, y: number, z: number) => [O.x + x, y, O.z + z] as const

export const machineSpec: SceneSpec = {
  id: 'p2.machine',
  Component: Machine,
  camera: [
    { u: 0, pos: v(0.02, 0.66, -0.72), at: v(-0.44, 0.24, -1.16), fov: 56, cut: true },
    { u: 0.6, pos: v(0.04, 0.68, -0.74), at: v(-0.42, 0.26, -1.16), fov: 54, tension: 0.5 },
    { u: 1.35, pos: v(0.2, 1.1, -0.95), at: v(0, 1.0, -2.2), fov: 50 },
    { u: 2.6, pos: v(0.05, 1.1, -1.15), at: v(0, 1.0, -2.2), fov: 44, tension: 0.8 },
    { u: 3.6, pos: v(0.0, 1.15, -1.3), at: v(-1.8, 1.0, -3.2), fov: 52 },
    { u: 5.0, pos: v(0.4, 1.6, -0.6), at: v(1.2, 2.4, -3.5), fov: 54 },
    { u: 6, pos: v(0.6, 1.8, -1.2), at: v(2.6, 3.4, -3.5), fov: 54 },
  ],
  look: [
    { u: 0, veilBlack: 0.85, veilWhite: 0, exposure: 0.2, saturation: 1.05, contrast: 1.1, paint: 0.45, ink: 0.45, inkFar: 20, bloom: 0.7, vignette: 0.5, paper: 0.2, grain: 0.4, tint: [0.95, 1.02, 1.05] },
    { u: 0.5, veilBlack: 0 },
  ],
  fog: { color: '#05080b', near: 4, far: 18 },
}

