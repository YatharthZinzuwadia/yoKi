// The war kit for chapter 05's land of bodies and the throne: making baked people look dead,
// fur (instanced strand cards on any surface), waving banners, skulls and bones, the throne
// itself, and the king's mantle, moustache and beard. Pure builders; Mountain.tsx places them.

import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  TubeGeometry,
  Vector3,
} from 'three'
import { rng } from '../../engine/math'
import { painted } from '../../gl/materials/painted'
import { bx, cy, makeSet, rb, sp, to, type SetKit } from '../../gl/parts/setkit'
import { canvasTex } from '../kit'

// ── the dead ────────────────────────────────────────────────────────────────────────────────

/**
 * Turn a baked person's vertex colours into a corpse's: drain the colour toward a grey-green
 * pallor (`k` how far), darken toward the ground side, and soak a few random wounds in black
 * blood. Works on a copy, so the same bake can give several dead.
 */
export function deaden(src: BufferGeometry, seed: number, k = 0.55): BufferGeometry {
  const g = src.clone()
  const c = g.getAttribute('color') as BufferAttribute, p = g.getAttribute('position') as BufferAttribute
  const r = rng(seed)
  // wound centres: random vertices of the body
  const wounds = Array.from({ length: 2 + Math.floor(r() * 3) }, () => {
    const i = Math.floor(r() * p.count)
    return [p.getX(i), p.getY(i), p.getZ(i), 0.08 + r() * 0.14] as const
  })
  const pale = new Color(0.36, 0.38, 0.32)
  const col = new Color()
  for (let i = 0; i < c.count; i++) {
    col.setRGB(c.getX(i), c.getY(i), c.getZ(i))
    const l = col.r * 0.3 + col.g * 0.59 + col.b * 0.11
    // drained: the hue goes, a sick green-grey comes in, and a bruise purple in the shadows
    col.lerp(pale.clone().multiplyScalar(0.6 + l), k)
    col.r *= 0.95; col.b *= 1.04
    // wounds: dark red at the edge, near black at the centre
    let w = 0
    for (const [x, y, z, rad] of wounds) {
      const d = Math.hypot(p.getX(i) - x, p.getY(i) - y, p.getZ(i) - z)
      w = Math.max(w, 1 - d / rad)
    }
    if (w > 0) col.lerp(new Color(0.16, 0.012, 0.012), Math.min(1, w * 1.6))
    c.setXYZ(i, col.r, col.g, col.b)
  }
  c.needsUpdate = true
  return g
}

/** A matrix for a body lying on the ground: tipped onto its back (or front), then turned. */
const _q = new Quaternion(), _qt = new Quaternion(), _X = new Vector3(1, 0, 0), _Y = new Vector3(0, 1, 0), _Z = new Vector3(0, 0, 1)
export function lying(x: number, y: number, z: number, yaw: number, faceUp: boolean, roll: number, s: number, out = new Matrix4()) {
  // tip −90° about X puts the face up (+Z → +Y); +90° puts it face down; then a roll about the
  // body's length, then the turn about the world's up
  _qt.setFromAxisAngle(_X, faceUp ? -Math.PI / 2 : Math.PI / 2)
  _q.setFromAxisAngle(_Z, roll).premultiply(_qt).premultiply(new Quaternion().setFromAxisAngle(_Y, yaw))
  return out.compose(new Vector3(x, y, z), _q, new Vector3(s, s, s))
}

/** An InstancedMesh from ready matrices. */
export function instancedM(geo: BufferGeometry, mat: Material, ms: Matrix4[]) {
  const im = new InstancedMesh(geo, mat, Math.max(1, ms.length))
  ms.forEach((m, i) => im.setMatrixAt(i, m))
  im.count = ms.length
  im.instanceMatrix.needsUpdate = true
  im.frustumCulled = false
  im.receiveShadow = true
  return im
}

/** Ground texture: a tangle of limbs, bone and blood, drawn once and tiled under the real dead. */
export function limbsTexture(seed: number) {
  const t = canvasTex(1024, 1024, (c, w, h) => {
    const r = rng(seed)
    c.fillStyle = '#1c1512'; c.fillRect(0, 0, w, h)
    // dark blood pools under everything
    for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(${40 + r() * 30},4,6,${0.4 + r() * 0.4})`; c.beginPath(); c.ellipse(r() * w, r() * h, 30 + r() * 90, 20 + r() * 60, r() * 3, 0, 7); c.fill() }
    // limbs: thick round strokes, each with a dark outline (shadow) under a pale skin or cloth stroke
    c.lineCap = 'round'
    const skins = ['#6e6a58', '#7a6e60', '#5c5048', '#4e4450', '#857a68', '#3e3630', '#2c2a2e', '#4a3c30']
    for (let i = 0; i < 520; i++) {
      const x = r() * w, y = r() * h, a = r() * Math.PI * 2, l = 40 + r() * 120, th = 10 + r() * 22
      const bend = (r() - 0.5) * 0.9
      const mx = x + Math.cos(a) * l * 0.5 + Math.cos(a + 1.57) * l * bend * 0.3, my = y + Math.sin(a) * l * 0.5 + Math.sin(a + 1.57) * l * bend * 0.3
      const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l
      for (const [col, wd] of [['rgba(0,0,0,0.75)', th + 6], [skins[Math.floor(r() * skins.length)], th]] as const) {
        c.strokeStyle = col; c.lineWidth = wd
        c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(mx, my, ex, ey); c.stroke()
      }
      // a hand or a head at some ends
      if (r() < 0.25) { c.fillStyle = skins[Math.floor(r() * 4)]; c.beginPath(); c.arc(ex, ey, th * (0.8 + r() * 0.5), 0, 7); c.fill() }
    }
    // wet blood on top, and bone white
    for (let i = 0; i < 160; i++) { c.fillStyle = `rgba(${70 + r() * 40},6,8,${0.5 + r() * 0.4})`; c.beginPath(); c.arc(r() * w, r() * h, 3 + r() * 16, 0, 7); c.fill() }
    for (let i = 0; i < 40; i++) { c.strokeStyle = '#b8ae98'; c.lineWidth = 4 + r() * 5; const x = r() * w, y = r() * h, a = r() * 6; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 40, y + Math.sin(a) * 40); c.stroke() }
  })
  t.wrapS = t.wrapT = RepeatWrapping
  return t
}

// ── fur ─────────────────────────────────────────────────────────────────────────────────────

/** A strand card's texture: many tapering hairs on transparent. */
let furTexture: ReturnType<typeof canvasTex> | null = null
function furTex() {
  return (furTexture ??= canvasTex(128, 256, (c, w, h) => {
    const r = rng(171)
    c.clearRect(0, 0, w, h)
    for (let i = 0; i < 160; i++) {
      const x = r() * w, len = h * (0.55 + r() * 0.45), sway = (r() - 0.5) * 30
      const g = c.createLinearGradient(0, h, 0, h - len)
      const v = 150 + r() * 105
      g.addColorStop(0, `rgba(${v},${v},${v},1)`); g.addColorStop(1, `rgba(${v},${v},${v},0)`)
      c.strokeStyle = g; c.lineWidth = 1 + r() * 2.2
      c.beginPath(); c.moveTo(x, h); c.quadraticCurveTo(x + sway * 0.3, h - len * 0.5, x + sway, h - len); c.stroke()
    }
  }))
}
/** The fur material: strand cards cut out with alpha, a soft sheen. */
export const furMaterial = (color: string) => painted({ map: furTex(), color, alphaTest: 0.32, side: DoubleSide, roughness: 0.75, spec: 0.35, rim: [0.8, 0.9, 1, 0.35] })

/**
 * Grow fur on a surface: `n` strand cards scattered over the triangles of `base` (area
 * weighted), each standing out along the surface normal, drooping by `droop` toward `down`
 * (base-local), `len` long. Instance colours vary the tone a little; `blood` stains a share red.
 */
export function furOn(base: BufferGeometry, n: number, len: number, mat: Material, o: { seed?: number; droop?: number; down?: Vector3; blood?: number; width?: number } = {}) {
  const { seed = 1, droop = 0.6, down = new Vector3(0, -1, 0), blood = 0, width = 0.55 } = o
  const g = base.index ? base.toNonIndexed() : base
  const p = g.getAttribute('position')
  const tris = p.count / 3
  const A = new Vector3(), B = new Vector3(), C = new Vector3(), N = new Vector3(), D = new Vector3()
  // cumulative area for weighted picks
  const cum = new Float32Array(tris)
  let tot = 0
  for (let t = 0; t < tris; t++) {
    A.fromBufferAttribute(p, t * 3); B.fromBufferAttribute(p, t * 3 + 1); C.fromBufferAttribute(p, t * 3 + 2)
    tot += B.clone().sub(A).cross(C.clone().sub(A)).length() / 2
    cum[t] = tot
  }
  const card = new PlaneGeometry(len * width, len).translate(0, len / 2, 0)
  const im = new InstancedMesh(card, mat, n)
  const r = rng(seed), m = new Matrix4(), q = new Quaternion(), q2 = new Quaternion(), S = new Vector3(), col = new Color()
  for (let i = 0; i < n; i++) {
    // binary search the triangle
    const x = r() * tot
    let lo = 0, hi = tris - 1
    while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < x) lo = mid + 1; else hi = mid }
    A.fromBufferAttribute(p, lo * 3); B.fromBufferAttribute(p, lo * 3 + 1); C.fromBufferAttribute(p, lo * 3 + 2)
    N.copy(B).sub(A).cross(C.clone().sub(A)).normalize()
    let a = r(), b = r()
    if (a + b > 1) { a = 1 - a; b = 1 - b }
    const P = A.clone().addScaledVector(B.clone().sub(A), a).addScaledVector(C.clone().sub(A), b)
    D.copy(N).addScaledVector(down, droop).add(new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.5)).normalize()
    q.setFromUnitVectors(new Vector3(0, 1, 0), D)
    q2.setFromAxisAngle(D, r() * Math.PI)
    const s = 0.6 + r() * 0.7
    m.compose(P, q2.multiply(q), S.set(s, s * (0.8 + r() * 0.4), s))
    im.setMatrixAt(i, m)
    // tone: dark brown to near black with grey guard hairs; some matted with blood
    const v = 0.55 + r() * 0.6
    col.setRGB(v, v * 0.95, v * 0.9)
    if (r() < blood) col.setRGB(0.9, 0.12, 0.1)
    im.setColorAt(i, col)
  }
  im.instanceMatrix.needsUpdate = true
  if (im.instanceColor) im.instanceColor.needsUpdate = true
  im.frustumCulled = false
  im.castShadow = true
  return im
}

// ── banners ─────────────────────────────────────────────────────────────────────────────────

/** A torn war banner's cloth: crimson or black, an emblem (a crescent over three spears), rags. */
export function bannerTexture(seed: number, ground: string) {
  return canvasTex(256, 640, (c, w, h) => {
    const r = rng(seed)
    c.fillStyle = ground; c.fillRect(0, 0, w, h)
    // grime and scorch
    for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(0,0,0,${r() * 0.25})`; c.beginPath(); c.arc(r() * w, r() * h, 10 + r() * 40, 0, 7); c.fill() }
    c.strokeStyle = '#c8a24a'; c.fillStyle = '#c8a24a'; c.lineWidth = 8
    c.beginPath(); c.arc(w / 2, 170, 52, 0.4, Math.PI * 2 - 0.4, false); c.stroke()
    for (const dx of [-40, 0, 40]) { c.beginPath(); c.moveTo(w / 2 + dx, 400); c.lineTo(w / 2 + dx * 0.6, 240); c.stroke(); c.beginPath(); c.moveTo(w / 2 + dx * 0.6 - 10, 250); c.lineTo(w / 2 + dx * 0.6, 225); c.lineTo(w / 2 + dx * 0.6 + 10, 250); c.fill() }
    // tears: cut away the bottom into rags and punch holes
    c.globalCompositeOperation = 'destination-out'
    for (let x = 0; x < w; x += 12) { const d = 40 + r() * 200; c.fillRect(x, h - d, 6 + r() * 8, d) }
    for (let i = 0; i < 14; i++) { c.beginPath(); c.ellipse(r() * w, 60 + r() * (h - 200), 6 + r() * 20, 10 + r() * 30, r() * 3, 0, 7); c.fill() }
    c.globalCompositeOperation = 'source-over'
  })
}
/** A banner on its pole. `wave(t)` moves its cloth (cheap: ~90 vertices). */
export function banner(seed: number, ground: string, height: number) {
  const g = new Group()
  const iron = painted({ color: '#2a2622', roughness: 0.7, spec: 0.6 })
  const pole = new Mesh(cy(0.035, 0.045, height, 8), iron); pole.position.y = height / 2
  const cross = new Mesh(cy(0.025, 0.025, 1.2, 6), iron); cross.rotation.z = Math.PI / 2; cross.position.set(0.6, height - 0.08, 0)
  const geo = new PlaneGeometry(1.15, 2.9, 6, 12).translate(0.6, height - 1.55, 0)
  const rest = Float32Array.from(geo.getAttribute('position').array as Float32Array)
  const cloth = new Mesh(geo, painted({ map: bannerTexture(seed, ground), alphaTest: 0.5, side: DoubleSide, roughness: 0.85, spec: 0.3 }))
  cloth.castShadow = true
  g.add(pole, cross, cloth)
  const ph = rng(seed)() * 10
  return {
    g,
    wave(t: number) {
      const p = geo.getAttribute('position') as BufferAttribute
      for (let i = 0; i < p.count; i++) {
        const x = rest[i * 3], y = rest[i * 3 + 1]
        // the cloth is held at the cross-bar (top) and loose below; the wind pushes along +x
        const loose = Math.min(1, (height - 0.1 - y) / 2.6) * (0.4 + x * 0.6)
        p.setZ(i, Math.sin(t * 2.1 + ph + y * 1.6 + x * 2.4) * 0.16 * loose + Math.sin(t * 3.7 + y * 3) * 0.04 * loose)
        p.setX(i, x + loose * loose * 0.18)
      }
      p.needsUpdate = true
      geo.computeVertexNormals()
    },
  }
}

// ── bones ───────────────────────────────────────────────────────────────────────────────────

/** Put a skull at p, facing ry (cranium, cheekbones, jaw, dark sockets and teeth line). */
export function skull(s: SetKit, bone: Material, dark: Material, p: readonly [number, number, number], ry: number, k = 1, tilt = 0) {
  s.at(p as [number, number, number], ry, () => {
    s.put(sp(0.1, 14), bone, [0, 0.05, -0.01], [tilt, 0, 0], [1, 1.02, 1.18])
    s.put(rb(0.13, 0.07, 0.1, 0.03), bone, [0, -0.03, 0.04], [tilt, 0, 0])
    s.put(rb(0.1, 0.05, 0.08, 0.02), bone, [0, -0.085, 0.05], [tilt + 0.2, 0, 0])
    for (const x of [-0.035, 0.035]) s.put(sp(0.024, 8), dark, [x, 0.03, 0.085])
    s.put(sp(0.012, 6), dark, [0, -0.01, 0.1])
    s.put(bx(0.07, 0.008, 0.01), dark, [0, -0.06, 0.088])
  }, k)
}
/** A long bone between a and b, with knuckled ends. */
export function femur(s: SetKit, bone: Material, a: Vector3, b: Vector3, r = 0.025) {
  s.bar(a.toArray() as [number, number, number], b.toArray() as [number, number, number], r, bone, 8)
  for (const e of [a, b]) for (const o of [-1, 1]) s.put(sp(r * 1.35, 8), bone, [e.x + o * r * 0.8, e.y, e.z])
}

// ── the throne ──────────────────────────────────────────────────────────────────────────────

/**
 * The war-king's throne, built at the origin facing +Z (seat top 0.55 high): an iron seat under
 * a fur throw; a tall back of the car door, the contracts, the medals and the gold, framed in
 * bones and crowned by a fan of femurs and a row of skulls; chains; skull-capped arms of gold;
 * a dais of shields and helmets. Morbid and enormous. Returns the group and the brazier fire points.
 */
export function buildThrone() {
  const s = makeSet()
  const r = rng(181)
  const bone = painted({ color: '#c2b496', roughness: 0.6, spec: 0.5, detail: [0.3, 14, 0.3, 0.25] })
  const dark = painted({ color: '#0a0706', roughness: 0.9 })
  const iron = painted({ color: '#24221f', roughness: 0.45, spec: 1.3, detail: [0.3, 6, 0.3, 0.3] })
  const rust = painted({ color: '#4a2a1a', roughness: 0.8, spec: 0.5, detail: [0.4, 9, 0.4, 0.35] })
  const gold = painted({ color: '#b8902c', roughness: 0.28, metalness: 1, spec: 1.6 })
  const carRed = painted({ color: '#4a0c0c', roughness: 0.3, metalness: 0.6, spec: 1.6 })
  const paper = painted({ color: '#cfc6b0', roughness: 0.9, side: DoubleSide })
  const blood = painted({ color: '#2a0405', roughness: 0.15, spec: 1.8 })
  const leather = painted({ color: '#2a1a12', roughness: 0.6, spec: 0.6 })
  // the dais: a low mound of shields and helmets under the throne
  for (let i = 0; i < 46; i++) {
    const a = r() * Math.PI * 2, d = 0.6 + r() * 1.6
    s.put(cy(0.32, 0.32, 0.04, 18), r() < 0.5 ? iron : rust, [Math.cos(a) * d, 0.04 + r() * 0.18, Math.sin(a) * d], [(r() - 0.5) * 0.8, r() * 3, (r() - 0.5) * 0.8])
    if (r() < 0.5) s.put(sp(0.13, 12), iron, [Math.cos(a + 0.3) * d, 0.08 + r() * 0.12, Math.sin(a + 0.3) * d], [r() * 2, r() * 3, 0], [1, 0.8, 1.1])
  }
  s.put(cy(1.25, 1.55, 0.28, 24), rust, [0, 0.14, 0])
  // the seat: iron box, a fur throw over it (fur cards are added by the caller), gold bars as arms
  s.put(rb(1.2, 0.42, 0.85, 0.04), iron, [0, 0.49, 0])
  for (const x of [-0.68, 0.68]) {
    for (let k = 0; k < 4; k++) s.put(rb(0.16, 0.08, 0.55, 0.01), gold, [x, 0.74 + k * 0.08, 0.02 + (k % 2) * 0.03], [0, (r() - 0.5) * 0.1, 0])
    skull(s, bone, dark, [x, 1.13, 0.28], 0, 1.1)
  }
  // the back: the car door stood on end, contracts nailed over it, medals, gold, blood run
  s.put(rb(1.3, 1.6, 0.1, 0.02), carRed, [0, 1.45, -0.42], [-0.06, 0, 0.02])
  s.put(rb(0.5, 0.3, 0.02, 0.01), painted({ color: '#1a2024', roughness: 0.05, spec: 3 }), [-0.2, 1.95, -0.36], [-0.06, 0, 0])
  for (let k = 0; k < 7; k++) s.put(new PlaneGeometry(0.21, 0.29), paper, [-0.45 + k * 0.15, 1.05 + (k % 3) * 0.28, -0.36], [-0.06, 0, (r() - 0.5) * 0.4])
  for (let k = 0; k < 9; k++) { const x = -0.52 + k * 0.13; s.put(cy(0.05, 0.05, 0.012, 20), gold, [x, 1.72 + Math.sin(k) * 0.08, -0.35], [Math.PI / 2 - 0.06, 0, 0]); s.bar([x, 1.82, -0.355], [x, 1.76 + Math.sin(k) * 0.08, -0.355], 0.004, blood, 4) }
  s.put(rb(0.04, 1.2, 0.01, 0.005), blood, [0.3, 1.2, -0.355], [-0.06, 0, 0.04])
  // the frame of bones: two uprights of stacked skulls, and a fan of femurs behind like a crown
  for (const x of [-0.78, 0.78]) {
    s.bar([x, 0.5, -0.45], [x, 2.6, -0.5], 0.05, iron)
    for (let k = 0; k < 9; k++) skull(s, bone, dark, [x + (r() - 0.5) * 0.06, 0.75 + k * 0.23, -0.4], (x < 0 ? 0.3 : -0.3) + (r() - 0.5) * 0.4, 0.9 + r() * 0.2, (r() - 0.5) * 0.3)
  }
  for (let k = 0; k < 17; k++) {
    const a = -1.25 + (k / 16) * 2.5, len = 1.0 + Math.cos(a) * 0.9 + r() * 0.2
    femur(s, bone, new Vector3(Math.sin(a) * 0.25, 2.25, -0.55), new Vector3(Math.sin(a) * (0.25 + len), 2.25 + Math.cos(a) * len, -0.6 - r() * 0.1), 0.028)
  }
  // a crest row of skulls along the top of the door, and the biggest at the centre
  for (let k = 0; k < 7; k++) skull(s, bone, dark, [-0.54 + k * 0.18, 2.32, -0.42], (r() - 0.5) * 0.3, 0.95)
  skull(s, bone, dark, [0, 2.55, -0.44], 0, 1.7)
  // trophies welded onto the crest, gold
  for (const [x, y, k] of [[-0.66, 2.75, 1], [0.66, 2.8, 1.1]] as const) { s.put(cy(0.1 * k, 0.06 * k, 0.26 * k, 16), gold, [x, y, -0.48]); s.put(sp(0.11 * k, 14), gold, [x, y + 0.17 * k, -0.48]); s.put(cy(0.07 * k, 0.09 * k, 0.08, 14), gold, [x, y - 0.17 * k, -0.48]) }
  // chains: hanging in loops from the uprights, and wound round the seat
  const link = to(0.035, 0.009, 10)
  for (const x of [-0.78, 0.78]) for (let k = 0; k < 14; k++) { const t = k / 13; s.put(link, iron, [x * (1 - Math.sin(t * Math.PI) * 0.12), 2.3 - t * 1.6 - Math.sin(t * Math.PI) * 0.1, -0.2 + Math.sin(t * Math.PI) * 0.35], [k % 2 ? Math.PI / 2 : 0, 0.3, 0]) }
  for (let k = 0; k < 38; k++) { const a = (k / 38) * Math.PI * 2; s.put(link, iron, [Math.cos(a) * 0.64, 0.33 + Math.sin(a * 3) * 0.02, Math.sin(a) * 0.46], [k % 2 ? Math.PI / 2 : 0, -a, 0]) }
  // what he carried up: the closed laptop at the foot, the Gita with the feather, a sword driven in
  s.put(rb(0.34, 0.025, 0.24, 0.008), painted({ color: '#2a2c30', roughness: 0.3, spec: 1.4, metalness: 0.4 }), [0.35, 0.3, 0.75], [0.06, 0.4, 0.04])
  s.put(rb(0.2, 0.05, 0.27, 0.01), painted({ color: '#7a1a14', roughness: 0.7 }), [-0.4, 0.3, 0.8], [0.04, -0.3, 0])
  s.put(new PlaneGeometry(0.03, 0.2).rotateX(-Math.PI / 2), painted({ color: '#2a5a8a', roughness: 0.5, side: DoubleSide }), [-0.4, 0.33, 0.8], [0, -0.6, 0])
  s.bar([-1.05, 0.2, 0.55], [-0.95, 1.25, 0.45], 0.018, painted({ color: '#9aa0a6', roughness: 0.25, metalness: 1, spec: 2 }), 4)
  s.put(rb(0.32, 0.05, 0.06, 0.01), leather, [-0.95, 1.2, 0.46], [0, 0.3, 0.1])
  // braziers either side, a step in front: iron bowls on legs (the fire is lit by the caller)
  const fires: [number, number, number][] = []
  for (const x of [-1.6, 1.6]) {
    s.put(cy(0.32, 0.18, 0.22, 16, true), iron, [x, 1.05, 0.35])
    s.put(cy(0.3, 0.3, 0.05, 16), painted({ color: '#ff8a3a', roughness: 1, emissive: '#ff5a10', emissiveIntensity: 2 }), [x, 1.08, 0.35])
    for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2; s.bar([x + Math.cos(a) * 0.3, 0.1, 0.35 + Math.sin(a) * 0.3], [x + Math.cos(a) * 0.15, 0.96, 0.35 + Math.sin(a) * 0.15], 0.022, iron, 6) }
    fires.push([x, 1.15, 0.35])
  }
  // the bloodied cricket stump planted at his right hand (the turf wars)
  s.bar([1.0, 0.2, 0.35], [0.97, 1.2, 0.33], 0.019, painted({ color: '#c8b088', roughness: 0.6 }), 8)
  s.bar([1.0, 0.6, 0.35], [0.98, 1.1, 0.335], 0.0195, blood, 8)
  const g = s.build()
  return { g, fires, iron, rust }
}

/** The surface the throne's fur throw lies on (seat and over the back's top), for furOn. */
export function throneFurBase() {
  const s = makeSet(false)
  const m = painted({ color: '#000' })
  s.put(rb(1.25, 0.1, 0.9, 0.04), m, [0, 0.72, 0.05])
  s.put(rb(1.4, 0.5, 0.25, 0.1), m, [0, 2.15, -0.35], [-0.2, 0, 0])
  s.put(rb(0.35, 0.9, 0.2, 0.08), m, [-0.6, 1.7, -0.32], [0, 0, 0.1]); s.put(rb(0.35, 0.9, 0.2, 0.08), m, [0.6, 1.7, -0.32], [0, 0, -0.1])
  const g = s.build()
  return (g.children[0] as Mesh).geometry
}

// ── the king ────────────────────────────────────────────────────────────────────────────────

/**
 * The fur mantle in the king's frame (origin at the base of the neck, +Z his front, +Y up): a
 * thick collar round the shoulders and a cape falling down his back to the calves. Returns the
 * leather under-shape (so no gaps show) and the fur grown on it.
 */
export function mantle() {
  const s = makeSet(false)
  const hide = painted({ color: '#1e140e', roughness: 0.85, spec: 0.3, side: DoubleSide })
  // collar: a fat ring over the shoulders, wider at the sides
  s.put(to(0.17, 0.09, 24), hide, [0, -0.03, -0.02], [Math.PI / 2, 0, 0], [1.25, 1.0, 0.8])
  // the shoulders' pelts, lying over the deltoids
  for (const x of [-1, 1]) s.put(sp(0.13, 14), hide, [x * 0.2, -0.07, -0.02], [0, 0, x * 0.4], [1.2, 0.6, 1.1])
  // the cape: a curved sheet behind the back, flaring out toward the hem
  const cape = new PlaneGeometry(1, 1, 8, 12)
  const p = cape.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5 // u across, v from hem (0) to collar (1)
    const w = 0.42 + (1 - v) * 0.28
    const a = (u - 0.5) * 2.2
    p.setXYZ(i, Math.sin(a) * w, -1.25 + v * 1.25, -0.1 - Math.cos(a) * w * 0.55 - (1 - v) * 0.08)
  }
  cape.computeVertexNormals()
  s.put(cape, hide, [0, 0, 0])
  const g = s.build()
  const base = (g.children[0] as Mesh).geometry
  const fur = furOn(base, 2600, 0.11, furMaterial('#3a2a1e'), { seed: 191, droop: 0.9, blood: 0.06, width: 0.6 })
  const mantleG = new Group()
  mantleG.add(g, fur)
  return mantleG
}

/**
 * The Rajwadi moustache: two thick curls from under the nose, out and up to points, in the
 * head's frame (origin between the upper lip and the nose, +Z forward, +Y up). And a full beard
 * of short fur on a jaw shell.
 */
export function moustacheAndBeard() {
  const hair = painted({ color: '#120c08', roughness: 0.55, spec: 0.6 })
  const g = new Group()
  for (const sgn of [-1, 1]) {
    const c = new CatmullRomCurve3([
      new Vector3(0, 0, 0.005), new Vector3(sgn * 0.025, -0.006, 0), new Vector3(sgn * 0.05, -0.008, -0.012),
      new Vector3(sgn * 0.072, 0.004, -0.022), new Vector3(sgn * 0.082, 0.024, -0.026), new Vector3(sgn * 0.074, 0.038, -0.022),
    ])
    const tube = new TubeGeometry(c, 24, 0.006, 6, false)
    // thick at the lip, thin at the curled tips
    const p = tube.getAttribute('position'), cp = new Vector3()
    for (let i = 0; i < p.count; i++) {
      const ring = Math.floor(i / 7) / 24
      c.getPointAt(Math.min(1, ring), cp)
      const k = 1.6 - ring * 1.35
      p.setXYZ(i, cp.x + (p.getX(i) - cp.x) * k, cp.y + (p.getY(i) - cp.y) * k, cp.z + (p.getZ(i) - cp.z) * k)
    }
    tube.computeVertexNormals()
    const m = new Mesh(tube, hair)
    m.castShadow = true
    g.add(m)
  }
  // the beard: fur on the lower half of a shell round the jaw
  const shell = new BufferGeometry()
  const pts: number[] = []
  for (let i = 0; i < 10; i++) for (let j = 0; j < 14; j++) {
    const a0 = -1.5 + (j / 14) * 3, a1 = -1.5 + ((j + 1) / 14) * 3, y0 = -0.025 - (i / 10) * 0.075, y1 = -0.025 - ((i + 1) / 10) * 0.075
    const R = (y: number, a: number) => [Math.sin(a) * (0.075 + y * 0.25), y, -0.06 + Math.cos(a) * (0.072 + y * 0.2)]
    const A = R(y0, a0), B = R(y0, a1), C = R(y1, a0), D = R(y1, a1)
    pts.push(...A, ...C, ...B, ...B, ...C, ...D)
  }
  shell.setAttribute('position', new BufferAttribute(new Float32Array(pts), 3))
  shell.computeVertexNormals()
  const beard = furOn(shell, 900, 0.035, furMaterial('#1a120c'), { seed: 192, droop: 0.9, width: 0.8 })
  g.add(beard)
  return g
}
