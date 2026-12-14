// The Ahmedabad kit: everything the streets of Chapter 03 are made of, drawn with setkit parts.
// Shopfronts with real corrugated shutters, painted signboards, balconies and wires; motorbikes,
// cars and the police jeep; handcarts, crates, sacks and vegetables; stumps, bats and sticks.
// Every builder writes around its own origin (standing on y = 0) into a SetKit, so call it
// inside `set.at(position, turn, () => build…(set))`.

import { BufferAttribute, BufferGeometry, CatmullRomCurve3, DoubleSide, ExtrudeGeometry, Group, LatheGeometry, Mesh, PlaneGeometry, RepeatWrapping, Shape, TubeGeometry, Vector2, Vector3, type Material, type Texture } from 'three'
import { rng } from '../../engine/math'
import { canvasTex, glow } from '../../scenes/kit'
import { painted, triSet } from '../materials/painted'
import { bx, cy, makeSet, rb, sp, to, type SetKit } from './setkit'

// ── shared materials (made once, so every set merges into the same few draws) ──────────────
let mats: ReturnType<typeof make> | null = null
function make() {
  const plaster = (color: string) => painted({ color, roughness: 0.92, spec: 0.25, tri: { set: triSet('plaster001'), scale: 0.45, normal: 0.8, rough: 0.5 } })
  return {
    walls: ['#c8a878', '#9ab0a8', '#c48a70', '#b8b0a0', '#8a98b0'].map(plaster),
    concrete: painted({ color: '#a8a098', roughness: 0.9, spec: 0.3, tri: { set: triSet('concrete034'), scale: 0.5, normal: 0.7, rough: 0.5 } }),
    // asphalt: dark, a little wet, so lamps smear across it
    road: painted({ color: '#4a4a4e', roughness: 0.34, spec: 1.5, tri: { set: triSet('concrete034'), scale: 0.35, normal: 0.9, rough: 0.6 }, detail: [0.25, 34, 0.35, 0.2] }),
    iron: painted({ color: '#3a3c40', roughness: 0.45, spec: 1.2 }),
    steel: painted({ color: '#a8acb2', roughness: 0.28, spec: 2 }),
    rubber: painted({ color: '#1c1c1e', roughness: 0.75, spec: 0.4 }),
    black: painted({ color: '#101012', roughness: 0.5 }),
    wood: painted({ color: '#a8805a', roughness: 0.75, tri: { set: triSet('wood049'), scale: 0.8, normal: 0.8, rough: 0.5, tint: [1.3, 1.1, 0.9] } }),
    shutter: ['#7c8894', '#6a8a78', '#9a7858', '#5a7494'].map((c) => painted({ color: c, roughness: 0.5, spec: 1, detail: [0.1, 9, 0.2, 0.35] })),
    jute: painted({ color: '#b09468', roughness: 1, spec: 0.1, detail: [0.3, 130, 0.3, 0.15] }),
    tarps: ['#2a5aa0', '#b08a2c', '#2c7a58'].map((c) => painted({ color: c, roughness: 0.55, spec: 0.7, side: DoubleSide, detail: [0.15, 20, 0.15, 0.12] })),
    plastic: ['#c83a2c', '#2c68b0', '#d8a82c', '#3a8a4c'].map((c) => painted({ color: c, roughness: 0.45, spec: 0.8 })),
    paint: ['#8a1a1e', '#16264a', '#1c1c20', '#b8b4ac'].map((c) => painted({ color: c, roughness: 0.2, spec: 2 })),
    white: painted({ color: '#e4e2dc', roughness: 0.3, spec: 1.2 }),
    glass: painted({ color: '#10161c', roughness: 0.08, spec: 2.6 }),
    seat: painted({ color: '#18171a', roughness: 0.6, spec: 0.5, detail: [0.08, 80, 0.1, 0.05] }),
    lit: glow('#ffd9a0'), tube: glow('#e8f4ff'), bulb: glow('#ffc070'), tail: glow('#7a0f0c'), head: glow('#c8c4b4'),
    warm: ['#ffcf8a', '#ffb870', '#cfe0e8'].map((c) => windowMat(c)),
    dead: painted({ color: '#1a2028', roughness: 0.15, spec: 1.6 }),
  }
}
export const street = () => (mats ??= make())

/** A lit window: curtain folds, a gradient, the dark of a grille; someone lives there. */
function windowMat(col: string) {
  const m = glow('#ffffff')
  m.map = canvasTex(128, 160, (c, w, h) => {
    c.fillStyle = col; c.fillRect(0, 0, w, h)
    const g = c.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, 'rgba(60,25,5,0.25)'); g.addColorStop(0.4, 'rgba(60,25,5,0.1)'); g.addColorStop(1, 'rgba(40,15,5,0.75)')
    c.fillStyle = g; c.fillRect(0, 0, w, h)
    for (let x = 0; x < w; x += 9) { c.fillStyle = `rgba(90,40,15,${0.1 + 0.18 * Math.abs(Math.sin(x * 0.7))})`; c.fillRect(x, 0, 5, h) }
  })
  return m
}

/** Painted tin signboards, in the browser's own Gujarati and Latin faces. */
const SIGNS: [string, string, string, string][] = [
  ['શ્રી ગણેશ કિરાણા', 'GENERAL STORE', '#9c1c1c', '#ffe9b0'], ['મોબાઇલ રિપેર', 'RECHARGE · COVER', '#123c78', '#ffffff'], ['જય અંબે ટેલર્સ', 'SUIT · SHERWANI', '#0e5a3c', '#ffe070'],
  ['ચામુંડા ટી સ્ટોલ', 'CHAI · MASKA BUN', '#c88a14', '#4a0c08'], ['પટેલ હાર્ડવેર', 'PAINTS · PIPES', '#3a3a40', '#ffb040'], ['ન્યૂ ફેશન', 'READYMADE', '#7a1450', '#ffd8f0'],
]
const signs: Texture[] = []
function signTex(i: number) {
  i %= SIGNS.length
  return (signs[i] ??= canvasTex(768, 160, (c, w, h) => {
    const [a, b, bg, fg] = SIGNS[i], r = rng(i + 4)
    c.fillStyle = bg; c.fillRect(0, 0, w, h)
    c.strokeStyle = fg; c.lineWidth = 5; c.strokeRect(9, 9, w - 18, h - 18)
    c.fillStyle = fg; c.textAlign = 'center'
    c.font = 'bold 66px "Noto Sans Gujarati", "Nirmala UI", sans-serif'; c.fillText(a, w / 2, 84)
    c.font = 'bold 30px sans-serif'; c.fillText(b, w / 2, 132)
    // years of rain and rust
    for (let k = 0; k < 70; k++) { c.fillStyle = `rgba(70,35,12,${r() * 0.22})`; const x = r() * w, y = r() * h; c.fillRect(x, y, 2 + r() * 5, r() * (h - y)) }
  }))
}
const signMats: Material[] = []
const signMat = (i: number) => (signMats[i % SIGNS.length] ??= painted({ map: signTex(i), roughness: 0.45, spec: 0.8, emissive: '#ffffff', emissiveMap: signTex(i), emissiveIntensity: 0.12 }))

/** A rolling shutter's slats, as real geometry (the light rakes across them). */
const slats = new Map<string, BufferGeometry>()
export function shutterGeo(w: number, h: number) {
  const k = `${w.toFixed(2)},${h}`
  let g = slats.get(k)
  if (!g) {
    g = new PlaneGeometry(w, h, 1, Math.round(h / 0.0182))
    const p = g.attributes.position as BufferAttribute
    for (let i = 0; i < p.count; i++) p.setZ(i, 0.018 * Math.abs(Math.sin((p.getY(i) / 0.0909) * Math.PI)))
    g.computeVertexNormals()
    slats.set(k, g)
  }
  return g
}

/** One shop with the flats above it. Faces +z; width w; the street starts at z = 0. */
export function buildHouse(s: SetKit, w: number, floors: number, seed: number, open = false) {
  const m = street(), r = rng(seed * 13 + 5), wall = m.walls[seed % m.walls.length], H = 3.3 + floors * 2.9
  // the body, its plinth, and the shop's opening
  s.put(bx(w, H - 3, 5), wall, [0, 3 + (H - 3) / 2, -2.5])
  for (const x of [-1, 1]) s.put(bx(0.35, 3, 0.5), wall, [x * (w / 2 - 0.175), 1.5, -0.25])
  s.put(bx(w, 0.22, 0.9), m.concrete, [0, 0.11, 0.1])
  s.put(bx(w, 3, 0.2), m.black, [0, 1.5, -2.2])
  const sw = w - 0.8
  if (!open) {
    s.put(shutterGeo(sw, 2.35), m.shutter[Math.floor(r() * 4)], [0, 1.38, -0.22])
    s.put(rb(sw, 0.1, 0.07), m.iron, [0, 0.26, -0.18])
    for (const x of [-0.3, 0.3]) s.put(rb(0.05, 0.08, 0.04), m.steel, [x * sw, 0.3, -0.13])
  } else {
    // an open shop: shelves packed with boxes and jars, a counter, a tube light
    const cols = m.plastic
    for (let y = 0; y < 4; y++) {
      s.put(bx(sw, 0.03, 0.35), m.wood, [0, 0.7 + y * 0.48, -1.9])
      for (let x = -sw / 2 + 0.1; x < sw / 2 - 0.1; ) { const k = 0.07 + r() * 0.12, h = 0.12 + r() * 0.24; s.put(rb(k, h, 0.16), r() < 0.3 ? m.white : cols[Math.floor(r() * 4)], [x + k / 2, 0.72 + y * 0.48 + h / 2, -1.85 + r() * 0.1]); x += k + 0.02 }
    }
    s.put(rb(sw * 0.8, 0.95, 0.5), m.wood, [0, 0.7, -0.6])
    for (let i = 0; i < 6; i++) { s.put(cy(0.07, 0.07, 0.2), m.glass, [-sw * 0.32 + i * 0.22, 1.28, -0.6]); s.put(cy(0.06, 0.06, 0.04), cols[i % 4], [-sw * 0.32 + i * 0.22, 1.4, -0.6]) }
    for (let i = 0; i < 9; i++) s.put(rb(0.07, 0.3, 0.02), cols[i % 4], [-sw * 0.42 + i * sw * 0.105, 2.2, -0.15], [0, r(), 0])
    s.put(cy(0.02, 0.02, 1.2), m.tube, [0, 2.5, -1], [0, 0, Math.PI / 2])
  }
  s.put(rb(sw + 0.2, 0.32, 0.3), m.iron, [0, 2.72, -0.12])
  // the signboard, tipped toward the street, with its own little lamp arms
  s.put(bx(w - 0.3, (w - 0.3) * 0.2, 0.05), signMat(seed), [0, 3.25, 0.2], [0.16, 0, 0])
  for (const x of [-0.28, 0.28]) { s.bar([x * w, 3.6, 0], [x * w, 3.85, 0.65], 0.012, m.iron); s.put(cy(0.04, 0.1, 0.1), m.iron, [x * w, 3.82, 0.66], [0.5, 0, 0]) }
  // an awning over some shops
  if (r() < 0.55) {
    s.put(bx(w - 0.4, 0.015, 1.5), m.tarps[Math.floor(r() * 3)], [0, 2.72, 0.75], [0.2, 0, 0])
    for (const x of [-1, 1]) s.bar([x * (w / 2 - 0.25), 2.55, 1.45], [x * (w / 2 - 0.25), 0.2, 0.5], 0.018, m.iron)
  }
  // the flats: chajja slabs, windows with frames and bars, balconies, AC boxes, washing
  for (let f = 0; f < floors; f++) {
    const y = 4.0 + f * 2.9, n = Math.max(1, Math.round(w / 2.4))
    s.put(bx(w + 0.1, 0.14, 0.22), m.concrete, [0, y - 0.35, 0.05])
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * (w / n) - w / 2, lit = r() < 0.42
      s.put(bx(1.0, 1.25, 0.04), lit ? m.warm[Math.floor(r() * 3)] : m.dead, [x, y + 1.15, 0.0])
      for (const k of [-1, 1]) s.put(rb(0.08, 1.4, 0.1), m.wood, [x + k * 0.54, y + 1.15, 0.03])
      for (const k of [-1, 0, 1]) s.put(rb(1.1, k ? 0.08 : 0.04, 0.1), m.wood, [x, y + 1.15 + k * 0.67, 0.03])
      for (let b = -3; b <= 3; b++) s.put(cy(0.008, 0.008, 1.3, 5), m.iron, [x + b * 0.14, y + 1.15, 0.08])
      s.put(bx(1.35, 0.07, 0.5), m.concrete, [x, y + 1.95, 0.25])
      const kind = r()
      if (kind < 0.35) {
        // a balcony with a washing line
        s.put(bx(1.8, 0.1, 0.85), m.concrete, [x, y + 0.02, 0.42])
        for (let b = 0; b <= 12; b++) s.put(cy(0.009, 0.009, 0.8, 5), m.iron, [x - 0.86 + b * 0.143, y + 0.45, 0.82])
        s.put(rb(1.8, 0.04, 0.05), m.iron, [x, y + 0.86, 0.82])
        for (let b = 0; b < 4; b++) { const cw = 0.24 + r() * 0.16, ch = 0.4 + r() * 0.3; s.put(bx(cw, ch, 0.012), r() < 0.4 ? m.white : m.plastic[Math.floor(r() * 4)], [x - 0.62 + b * 0.4, y + 1.55 - ch / 2, 0.72], [0, (r() - 0.5) * 0.4, 0]) }
        s.bar([x - 0.9, y + 1.56, 0.72], [x + 0.9, y + 1.56, 0.72], 0.004, m.white, 4)
      } else if (kind < 0.65) {
        s.put(rb(0.8, 0.5, 0.34), m.white, [x, y + 0.2, 0.2]); s.put(cy(0.19, 0.19, 0.02, 20), m.black, [x - 0.12, y + 0.2, 0.38], [Math.PI / 2, 0, 0]); s.bar([x + 0.3, y, 0.1], [x + 0.3, y - 3, 0.04], 0.012, m.black, 5)
      }
    }
  }
  // drainpipe, electricity meters, a tank on the roof
  s.bar([w / 2 - 0.1, 0.2, 0.07], [w / 2 - 0.1, H, 0.07], 0.045, m.concrete)
  s.put(rb(0.3, 0.4, 0.12), m.iron, [-w / 2 + 0.2, 1.7, 0.06]); s.bar([-w / 2 + 0.2, 1.9, 0.05], [-w / 2 + 0.2, 4, 0.05], 0.015, m.black, 5)
  s.put(bx(w, 0.7, 0.14), wall, [0, H + 0.35, -0.07])
  if (r() < 0.6) { s.put(cy(0.6, 0.62, 1.2, 20), m.black, [w * 0.2, H + 1, -1.5]); s.put(cy(0.2, 0.5, 0.2, 20), m.black, [w * 0.2, H + 1.7, -1.5]) }
}

/** A lamp post with an arm toward +x·dir; the lamp hangs at (dir·1.5, 5.9). */
export function buildPole(s: SetKit, dir: number) {
  const m = street()
  s.put(cy(0.07, 0.11, 6.6, 12), m.concrete, [0, 3.3, 0])
  s.bar([0, 6.0, 0], [dir * 1.5, 6.15, 0], 0.03, m.iron)
  s.put(rb(0.6, 0.1, 0.24, 0.04), m.iron, [dir * 1.5, 6.1, 0])
  s.put(rb(0.46, 0.04, 0.17), m.bulb, [dir * 1.5, 6.03, 0])
  s.put(bx(1.5, 0.08, 0.08), m.wood, [0, 6.45, 0]); for (const x of [-0.6, -0.2, 0.2, 0.6]) s.put(cy(0.03, 0.04, 0.1, 8), m.white, [x, 6.54, 0])
  s.put(rb(0.36, 0.5, 0.2), m.iron, [0, 1.5, 0.14])
}

/** Wires sagging between two points, a bundle of n. */
export function buildWires(s: SetKit, a: readonly [number, number, number], b: readonly [number, number, number], n: number, seed: number) {
  const r = rng(seed)
  for (let i = 0; i < n; i++) {
    const j = () => (r() - 0.5) * 0.9, A = new Vector3(a[0] + j(), a[1] + j() * 0.4, a[2]), B = new Vector3(b[0] + j(), b[1] + j() * 0.4, b[2])
    const mid = A.clone().lerp(B, 0.5); mid.y -= 0.5 + r() * 1.3
    s.put(new TubeGeometry(new CatmullRomCurve3([A, A.clone().lerp(mid, 0.55).setY(A.y * 0.3 + mid.y * 0.7), mid, B.clone().lerp(mid, 0.55).setY(B.y * 0.3 + mid.y * 0.7), B]), 22, 0.011 + r() * 0.008, 4), street().black, [0, 0, 0])
  }
}

/** A commuter motorbike, front toward +z, on its side stand. */
export function buildBike(s: SetKit, color: number) {
  const m = street(), body = m.paint[color % 4], T = Math.PI / 2
  for (const z of [0.64, -0.62]) {
    s.put(to(0.265, 0.045, 32), m.rubber, [0, 0.31, z], [0, T, 0])
    s.put(to(0.222, 0.012, 32), m.steel, [0, 0.31, z], [0, T, 0])
    s.put(cy(0.05, 0.05, 0.12), m.steel, [0, 0.31, z], [0, 0, T])
    for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; s.bar([k % 2 ? 0.03 : -0.03, 0.31 + Math.cos(a) * 0.04, z + Math.sin(a) * 0.04], [0, 0.31 + Math.cos(a + 0.3) * 0.22, z + Math.sin(a + 0.3) * 0.22], 0.0025, m.steel, 4) }
  }
  // fork, mudguards, headlamp, handlebar with mirrors
  for (const x of [-0.075, 0.075]) { s.bar([x, 0.31, 0.64], [x, 0.93, 0.4], 0.018, m.steel); s.bar([x, 0.31, -0.62], [x, 0.66, -0.5], 0.026, m.steel); s.bar([x, 0.31, -0.62], [x, 0.36, -0.05], 0.018, m.iron) }
  s.put(to(0.31, 0.04, 20), body, [0, 0.33, 0.64], [0, T, 0], [1, 1, 1.1])
  s.put(sp(0.1), m.black, [0, 0.89, 0.5], [0, 0, 0], [1, 1, 0.8]); s.put(cy(0.08, 0.08, 0.02, 20), m.head, [0, 0.89, 0.58], [T, 0, 0])
  s.bar([-0.34, 1.02, 0.26], [0.34, 1.02, 0.26], 0.012, m.steel)
  for (const x of [-1, 1]) { s.put(cy(0.018, 0.018, 0.12), m.rubber, [x * 0.31, 1.02, 0.26], [0, 0, T]); s.bar([x * 0.22, 1.02, 0.27], [x * 0.27, 1.2, 0.24], 0.005, m.steel, 5); s.put(rb(0.11, 0.07, 0.02, 0.02), m.glass, [x * 0.28, 1.22, 0.23]) }
  // tank, seat, side panels, tail
  s.put(sp(0.2, 22), body, [0, 0.81, 0.16], [-0.1, 0, 0], [0.75, 0.68, 1.45])
  s.put(rb(0.25, 0.1, 0.72, 0.05), m.seat, [0, 0.79, -0.36], [0.05, 0, 0])
  s.put(rb(0.2, 0.2, 0.42, 0.06), body, [0, 0.65, -0.3]); s.put(rb(0.16, 0.12, 0.26, 0.05), body, [0, 0.75, -0.78], [0.2, 0, 0]); s.put(rb(0.12, 0.05, 0.03), m.tail, [0, 0.76, -0.92])
  s.put(rb(0.2, 0.1, 0.01, 0.004), m.white, [0, 0.56, -0.9], [-0.2, 0, 0])
  // engine: block, finned barrel, exhaust
  s.put(rb(0.24, 0.22, 0.34, 0.06), m.steel, [0, 0.38, 0.05]); for (let i = 0; i < 7; i++) s.put(rb(0.19, 0.012, 0.19, 0.005), m.iron, [0, 0.5 + i * 0.024, 0.13], [0.25, 0, 0])
  s.put(cy(0.075, 0.075, 0.27), m.iron, [0, 0.38, 0.0], [0, 0, T])
  s.bar([0.1, 0.5, 0.25], [0.12, 0.26, 0.2], 0.018, m.steel); s.bar([0.12, 0.26, 0.2], [0.15, 0.3, -0.2], 0.02, m.steel); s.bar([0.15, 0.3, -0.2], [0.17, 0.38, -0.78], 0.042, m.steel, 14)
  s.bar([0, 0.9, 0.38], [0, 0.4, 0.28], 0.022, m.iron); s.bar([-0.1, 0.28, 0], [-0.3, 0.0, 0.05], 0.012, m.iron); for (const x of [-0.2, 0.2]) s.bar([0, 0.28, 0.02], [x, 0.28, 0.02], 0.012, m.rubber)
}

/** Extrude a side profile [z, y] to a width with soft edges; used for vehicle bodies. */
function hull(pts: [number, number][], w: number, bevel = 0.06) {
  const sh = new Shape(pts.map(([z, y]) => new Vector2(z, y)))
  const g = new ExtrudeGeometry(sh, { depth: w - bevel * 2, bevelEnabled: true, bevelSize: bevel * 0.8, bevelThickness: bevel, bevelSegments: 3, steps: 1 })
  return g.translate(0, 0, -(w - bevel * 2) / 2).rotateY(-Math.PI / 2) // profile z becomes the car's length (front +z)
}
let carG: Record<string, BufferGeometry> | null = null
const cars = () => (carG ??= {
  body: hull([[-1.95, 0.35], [-1.98, 0.85], [-1.8, 0.98], [0.85, 0.98], [1.75, 0.82], [1.95, 0.6], [1.95, 0.35], [1.6, 0.28], [-1.6, 0.28]], 1.64, 0.1),
  cabin: hull([[-1.75, 0.95], [-1.35, 1.45], [0.15, 1.5], [0.95, 0.95]], 1.46, 0.1),
  roof: hull([[-1.4, 1.42], [-1.28, 1.5], [0.1, 1.54], [0.26, 1.44]], 1.44, 0.07),
  jeep: hull([[-2.05, 0.5], [-2.08, 1.12], [0.7, 1.12], [1.95, 1.06], [2.05, 0.95], [2.05, 0.5]], 1.7, 0.05),
  jeepTop: hull([[-2.05, 1.1], [-2.0, 1.88], [0.35, 1.9], [0.75, 1.1]], 1.62, 0.05),
})
const wheel = (s: SetKit, x: number, z: number, r: number) => {
  const m = street(), T = Math.PI / 2
  s.put(to(r * 0.74, r * 0.27, 28), m.rubber, [x, r, z], [0, T, 0], [1, 1, 1]); s.put(cy(r * 0.62, r * 0.62, 0.13, 22), m.steel, [x, r, z], [0, 0, T]); s.put(cy(r * 0.2, r * 0.2, 0.17, 12), m.iron, [x, r, z], [0, 0, T])
  for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; s.put(cy(r * 0.12, r * 0.12, 0.14, 8), m.black, [x, r + Math.cos(a) * r * 0.42, z + Math.sin(a) * r * 0.42], [0, 0, T]) }
}
/** A parked hatchback, front +z. */
export function buildCar(s: SetKit, color: number) {
  const m = street(), g = cars(), paint = m.paint[color % 4]
  s.put(g.body, paint, [0, 0, 0]); s.put(g.cabin, m.glass, [0, 0, 0]); s.put(g.roof, paint, [0, 0, 0])
  for (const x of [-1, 1]) {
    for (const [z0, y0, z1, y1] of [[-1.7, 0.98, -1.32, 1.46], [-0.4, 0.98, -0.42, 1.48], [0.92, 0.98, 0.18, 1.48]]) s.bar([x * 0.73, y0, z0], [x * 0.71, y1, z1], 0.03, paint)
    s.put(rb(0.36, 0.14, 0.06, 0.04), m.head, [x * 0.58, 0.72, 1.9], [0, x * 0.2, 0]); s.put(rb(0.26, 0.2, 0.05, 0.03), m.tail, [x * 0.66, 0.78, -1.98])
    s.put(rb(0.16, 0.12, 0.07, 0.03), paint, [x * 0.92, 1.0, 0.62]); for (const z of [-1.18, 1.2]) wheel(s, x * 0.78, z, 0.3)
    for (const z of [-0.85, 0.25]) s.put(rb(0.02, 0.025, 0.14), m.steel, [x * 0.835, 0.82, z])
  }
  s.put(rb(1.3, 0.16, 0.05), m.black, [0, 0.48, 1.97]); s.put(rb(0.5, 0.11, 0.02), m.white, [0, 0.5, 2.01]); s.put(rb(0.5, 0.11, 0.02), m.white, [0, 0.58, -2.0])
}
let policeMats: Material[] | null = null
/** The police jeep: white, a blue and a red stripe, its name on the bonnet and doors. Front +z. */
export function buildJeep(s: SetKit) {
  const m = street(), g = cars()
  policeMats ??= [
    painted({ roughness: 0.4, transparent: true, map: canvasTex(512, 128, (c, w, h) => { c.fillStyle = '#12306c'; c.fillRect(0, 12, w, 60); c.fillStyle = '#b81c1c'; c.fillRect(0, 78, w, 18); c.fillStyle = '#fff'; c.font = 'bold 54px sans-serif'; c.textAlign = 'center'; c.fillText('POLICE  પોલીસ', w / 2, 61); void h }) }),
  ]
  s.put(g.jeep, m.white, [0, 0, 0]); s.put(g.jeepTop, m.glass, [0, 0, 0]); s.put(rb(1.66, 0.1, 2.5, 0.04), m.white, [0, 1.92, -0.85])
  for (const x of [-1, 1]) {
    for (const [z0, z1] of [[-2.0, -1.98], [-1.15, -1.15], [-0.2, -0.2], [0.72, 0.36]]) s.bar([x * 0.8, 1.1, z0], [x * 0.8, 1.9, z1], 0.045, m.white)
    s.put(new PlaneGeometry(2.6, 0.5), policeMats[0], [x * 0.86, 0.86, -0.6], [0, x * Math.PI / 2, 0])
    s.put(cy(0.13, 0.13, 0.05, 22), m.lit, [x * 0.6, 0.84, 2.07], [Math.PI / 2, 0, 0]); s.put(rb(0.12, 0.2, 0.04), m.tail, [x * 0.74, 0.8, -2.1])
    for (const z of [-1.3, 1.25]) { wheel(s, x * 0.78, z, 0.36); s.put(to(0.42, 0.05, 20), m.black, [x * 0.82, 0.38, z], [0, Math.PI / 2, 0]) }
  }
  s.put(new PlaneGeometry(1.1, 0.28), policeMats[0], [0, 1.1, 1.3], [-Math.PI / 2 + 0.05, 0, 0])
  for (let i = -4; i <= 4; i++) s.put(rb(0.04, 0.3, 0.04), m.black, [i * 0.1, 0.82, 2.06]); s.put(rb(1.7, 0.14, 0.14), m.iron, [0, 0.48, 2.12]); s.put(rb(0.5, 0.11, 0.02), m.white, [0, 0.5, 2.2])
  s.put(rb(1.1, 0.06, 0.2), m.black, [0, 2.0, -0.2])
}

/** A handcart (laari): plank bed, four cycle wheels, posts, a tarpaulin roof, a hanging bulb. */
export function buildCart(s: SetKit, seed: number, roof = true) {
  const m = street(), T = Math.PI / 2
  for (let i = 0; i < 8; i++) s.put(rb(0.135, 0.03, 2.0, 0.006), m.wood, [-0.49 + i * 0.14, 0.84, 0])
  for (const z of [-0.9, 0.9]) s.put(rb(1.15, 0.09, 0.06), m.wood, [0, 0.78, z]); for (const x of [-0.56, 0.56]) s.put(rb(0.04, 0.16, 2.0), m.plastic[seed % 4], [x, 0.9, 0])
  for (const x of [-0.5, 0.5]) for (const z of [-0.62, 0.62]) { s.put(to(0.32, 0.02, 30), m.rubber, [x, 0.34, z], [0, T, 0]); for (let k = 0; k < 10; k++) { const a = (k / 10) * 6.283; s.bar([x, 0.34, z], [x, 0.34 + Math.cos(a) * 0.31, z + Math.sin(a) * 0.31], 0.0025, m.steel, 4) }; s.bar([x, 0.34, z], [x, 0.78, z], 0.016, m.iron) }
  if (!roof) return
  for (const x of [-0.54, 0.54]) for (const z of [-0.95, 0.95]) s.bar([x, 0.85, z], [x, 2.15 + (x > 0 ? 0.15 : 0), z], 0.018, m.wood)
  s.put(tarp(1.7, 2.6, seed), m.tarps[seed % 3], [0, 2.26, 0], [0, 0, 0.14])
  s.bar([0, 2.25, 0], [0, 1.78, 0], 0.004, m.black, 4); s.put(sp(0.045, 12), m.bulb, [0, 1.74, 0])
}
/** A sagging sheet of tarpaulin (flat, w × d). */
export function tarp(w: number, d: number, seed: number) {
  const g = new PlaneGeometry(w, d, 18, 22).rotateX(-Math.PI / 2), p = g.attributes.position as BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / w, z = p.getZ(i) / d
    p.setY(i, -0.16 * Math.cos(x * Math.PI) * Math.cos(z * Math.PI) + 0.018 * Math.sin(x * 23 + seed) * Math.sin(z * 17 + seed * 2) - 0.1 * Math.max(0, Math.abs(x) - 0.44) * 10 * (0.6 + 0.4 * Math.sin(z * 40)))
  }
  g.computeVertexNormals()
  return g
}
/** A slatted plastic crate, open on top. */
export function buildCrate(s: SetKit, color: number, full = -1) {
  const m = street(), c = m.plastic[color % 4]
  s.put(rb(0.52, 0.02, 0.36), c, [0, 0.01, 0])
  for (let i = 0; i < 4; i++) { for (const z of [-0.17, 0.17]) s.put(rb(0.52, 0.045, 0.015), c, [0, 0.045 + i * 0.07, z]); for (const x of [-0.25, 0.25]) s.put(rb(0.015, 0.045, 0.34), c, [x, 0.045 + i * 0.07, 0]) }
  for (const x of [-0.25, 0.25]) for (const z of [-0.17, 0.17]) s.put(rb(0.03, 0.29, 0.03), c, [x, 0.145, z])
  if (full >= 0) heap(s, full, 0.24, 0.15, 0.2, 24, full + color)
}
/** A jute sack, slumped, its mouth rolled down. */
let sackG: BufferGeometry | null = null
export function buildSack(s: SetKit, full = -1) {
  sackG ??= new LatheGeometry([[0, 0], [0.2, 0], [0.27, 0.06], [0.29, 0.2], [0.26, 0.38], [0.25, 0.46], [0.28, 0.5], [0.27, 0.45], [0.22, 0.42]].map(([x, y]) => new Vector2(x, y)), 22)
  s.put(sackG, street().jute, [0, 0, 0])
  if (full >= 0) heap(s, full, 0.2, 0.2, 0.42, 30, full)
}

// ── vegetables: lathe profiles and colours ─────────────────────────────────────────────────
const VEG = [
  { c: '#c8281a', r: 0.036, sy: 0.85 }, // tomato
  { c: '#9a3a5a', r: 0.034, sy: 0.95 }, // onion
  { c: '#b08a58', r: 0.038, sy: 0.8 }, // potato
  { c: '#3a7a2c', r: 0.05, sy: 0.55 }, // capsicum / lime
  { c: '#e08a1c', r: 0.042, sy: 0.95 }, // orange
  { c: '#4a2050', r: 0.045, sy: 1.5 }, // brinjal
]
let vegM: Material[] | null = null
export const vegMats = () => (vegM ??= VEG.map((q) => painted({ color: q.c, roughness: 0.3, spec: 1.1, detail: [0.05, 40, 0.1, 0.2] })))
/** A heap of one vegetable: a mound of balls on an ellipse. */
export function heap(s: SetKit, kind: number, rx: number, rz: number, y: number, n: number, seed: number) {
  const r = rng(seed * 7 + 3), v = VEG[kind % VEG.length], mat = vegMats()[kind % VEG.length]
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, d = Math.sqrt(r()), k = 0.85 + r() * 0.35
    s.put(sp(v.r, 9), mat, [Math.cos(a) * d * rx, y + (1 - d * d) * Math.min(rx, rz) * 0.55 + r() * 0.01, Math.sin(a) * d * rz], [r() * 3, r() * 3, r() * 3], [k, k * v.sy, k])
  }
}

// ── weapons: hand-held, the fist closes round the origin, +y up the shaft ──────────────────
const held = (fn: (s: SetKit) => void) => () => { const s = makeSet(); fn(s); const g = new Group(); g.add(s.build()); return g }
/** A cricket stump, pulled out of the ground: earth still on its point. */
export const buildStump = held((s) => { const m = street(); s.put(cy(0.016, 0.017, 0.66, 14), m.wood, [0, 0.26, 0]); s.put(cy(0.017, 0.003, 0.09, 14), m.jute, [0, -0.115, 0]); for (const y of [0.5, 0.53]) s.put(to(0.0165, 0.002, 16), m.paint[0], [0, y, 0], [Math.PI / 2, 0, 0]) })
/** A cricket bat: bound handle, shoulders, a ridged blade. */
export const buildBat = held((s) => {
  const m = street()
  s.put(cy(0.017, 0.017, 0.34, 12), m.rubber, [0, 0.05, 0]); for (let i = 0; i < 12; i++) s.put(to(0.0172, 0.0016, 14), m.paint[0], [0, -0.1 + i * 0.026, 0], [Math.PI / 2, 0, 0])
  s.put(rb(0.108, 0.54, 0.034, 0.014), m.wood, [0, 0.5, 0]); s.put(rb(0.045, 0.46, 0.06, 0.02), m.wood, [0, 0.5, 0.008]); s.put(rb(0.07, 0.08, 0.034, 0.014), m.wood, [0, 0.22, 0]); s.put(rb(0.1, 0.14, 0.037, 0.003), m.paint[1], [0, 0.5, -0.0])
})
/** A bamboo lathi, jointed. */
export const buildLathi = held((s) => { const m = street(); s.put(cy(0.014, 0.017, 1.35, 10), m.wood, [0, 0.42, 0]); for (let i = 0; i < 6; i++) s.put(to(0.0165, 0.003, 12), m.wood, [0, -0.2 + i * 0.24, 0], [Math.PI / 2, 0, 0]) })
/** A leather belt doubled round the fist, its buckle swinging free: a strip that is bent per frame. */
export function buildBelt() {
  const N = 16, geo = new PlaneGeometry(0.036, 0.8, 1, N), mesh = new Mesh(geo, painted({ color: '#3a2014', roughness: 0.45, spec: 1, side: DoubleSide }))
  mesh.frustumCulled = false
  const s = makeSet(), m = street(); s.put(to(0.026, 0.005, 4), m.steel, [0, 0, 0], [0, 0, Math.PI / 4]); s.bar([0, -0.02, 0], [0, 0.02, 0], 0.003, m.steel)
  const buckle = s.build(), wrap = makeSet(); for (let i = 0; i < 3; i++) wrap.put(to(0.045, 0.011, 20), mesh.material as Material, [0, -0.03 + i * 0.03, 0], [Math.PI / 2, 0, 0], [1, 1, 1.6])
  const g = new Group(); g.add(mesh, buckle, wrap.build())
  const p = geo.attributes.position as BufferAttribute
  /** Bend it: `swing` −1..1 is how hard it trails behind the hand. */
  const bend = (swing: number, t: number) => {
    let y = 0.02, z = 0, a = 0.3 + swing * 0.5
    for (let i = 0; i <= N; i++) {
      for (let k = 0; k < 2; k++) p.setXYZ(i * 2 + k, k ? 0.018 : -0.018, y, z)
      a += (swing * 1.5 + 0.35 * Math.sin(t * 9 - i * 0.5)) / N
      y += Math.cos(a) * 0.05; z += Math.sin(a) * 0.05
    }
    p.needsUpdate = true; geo.computeVertexNormals()
    buckle.position.set(0, y, z)
    buckle.rotation.x = a
  }
  bend(0, 0)
  return { g, bend }
}
/** A constable's khaki cap with its badge, for the head bone. */
export const buildCap = held((s) => { const m = street(), k = painted({ color: '#a8854c', roughness: 0.85 }); s.put(cy(0.135, 0.105, 0.07, 26), k, [0, 0.05, 0], [0, 0, 0], [0.92, 1, 1.08]); s.put(cy(0.107, 0.107, 0.035, 26), m.paint[0], [0, 0.01, 0], [0, 0, 0], [0.92, 1, 1.08]); s.put(cy(0.1, 0.11, 0.012, 22), m.black, [0, 0.0, 0.065], [0.3, 0, 0], [0.85, 1, 0.8]); s.put(sp(0.018, 8), m.steel, [0, 0.045, 0.125]) })

void RepeatWrapping
