// The shared toolkit for Chapters 02–05: fonts for 3D text, camera-space helpers for POV
// hands, BAKED bodies for crowds (one posed MakeHuman body frozen into a plain mesh, then
// instanced hundreds of times), a few materials and light shorthands.
//
// HOW BAKING WORKS (learning notes):
//  • `buildFigure` gives a skinned, poseable body. Posing it every frame is fine for a few
//    people, far too slow for a club crowd or a mountain of the dead.
//  • `bakeFigure` runs the skinning ON THE CPU once: every vertex is moved by its bones
//    (SkinnedMesh.applyBoneTransform) into the posed shape and written into an ordinary
//    BufferGeometry. That geometry is static, so one InstancedMesh can draw it N times in one
//    draw call, each copy with its own position, turn and scale.

import { useMemo } from 'react'
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Euler,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  SRGBColorSpace,
  ShaderMaterial,
  Vector3,
  type Material,
  type SkinnedMesh,
} from 'three'
import monoUrl from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff?url'
import monoItalicUrl from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-italic.woff?url'
import serifUrl from '@fontsource/tiro-devanagari-sanskrit/files/tiro-devanagari-sanskrit-latin-400-normal.woff?url'
import serifItalicUrl from '@fontsource/tiro-devanagari-sanskrit/files/tiro-devanagari-sanskrit-latin-400-italic.woff?url'
import devaUrl from '@fontsource/tiro-devanagari-sanskrit/files/tiro-devanagari-sanskrit-devanagari-400-normal.woff?url'
import { view } from '../engine/anchors'
import { env, sceneLights } from '../engine/fx'
import { rng } from '../engine/math'
import { buildFigure, useFigureSource, type Figure, type FigurePose } from '../gl/parts/figure'
import { painted } from '../gl/materials/painted'

/** Fonts for in-world text (troika reads .woff; the serif is Tiro's Latin cut). */
export const FONT = { mono: monoUrl, monoItalic: monoItalicUrl, serif: serifUrl, serifItalic: serifItalicUrl, deva: devaUrl }

// ── world origins: each chapter lives in its own region so nothing overlaps ──────────────
export const O2 = new Vector3(1000, 0, 0)
export const O3 = new Vector3(2000, 0, 0)
export const O4 = new Vector3(3000, 0, 0)
export const O5 = new Vector3(4000, 0, 0)

// ── camera space ────────────────────────────────────────────────────────────────────────
// The rig finishes the camera before scenes run (priority −50 vs 0), so these are final.

/** A camera-local point (x right, y up, −z forward, metres) in world space. */
export function camPoint(x: number, y: number, z: number, out: Vector3) {
  const c = view.camera
  out.set(x, y, z)
  if (c) out.applyMatrix4(c.matrixWorld)
  return out
}

/** A camera-local direction in world space (unit length). */
export function camDir(x: number, y: number, z: number, out: Vector3) {
  const c = view.camera
  out.set(x, y, z)
  if (c) out.transformDirection(c.matrixWorld)
  return out.normalize()
}

// ── baking posed bodies ─────────────────────────────────────────────────────────────────
const _v = new Vector3()

/**
 * Freeze a posed figure into a static geometry in the figure's own frame (origin at its feet,
 * facing +Z). Pose it at the origin facing +Z first; the result is centred on that.
 */
export function bakeFigure(f: Figure): BufferGeometry {
  f.root.updateMatrixWorld(true)
  let skinned: SkinnedMesh | null = null
  f.root.traverse((o) => {
    if (!skinned && (o as SkinnedMesh).isSkinnedMesh) skinned = o as SkinnedMesh
  })
  const m = skinned as unknown as SkinnedMesh
  const src = m.geometry
  const pos = src.getAttribute('position')
  const out = new Float32Array(pos.count * 3)
  const inv = new Matrix4().copy(f.root.matrixWorld).invert()
  for (let i = 0; i < pos.count; i++) {
    _v.fromBufferAttribute(pos, i)
    m.applyBoneTransform(i, _v)
    _v.applyMatrix4(m.matrixWorld).applyMatrix4(inv)
    out[i * 3] = _v.x
    out[i * 3 + 1] = _v.y
    out[i * 3 + 2] = _v.z
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(out, 3))
  if (src.index) g.setIndex(src.index.clone())
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}

/**
 * Level of detail by VERTEX CLUSTERING: snap every vertex to a grid of `cell` metres, merge the
 * vertices that land in the same cell (averaging them), and drop triangles that collapse. A
 * 14,500-vertex body becomes ~1–3k at 3–5 cm cells — fine for crowds seen at a distance.
 */
export function simplify(geo: BufferGeometry, cell: number): BufferGeometry {
  const pos = geo.getAttribute('position')
  const map = new Map<string, number>()
  const remap = new Int32Array(pos.count)
  const sums: number[] = []
  const counts: number[] = []
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
    const key = `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`
    let j = map.get(key)
    if (j === undefined) {
      j = counts.length
      map.set(key, j)
      sums.push(0, 0, 0)
      counts.push(0)
    }
    sums[j * 3] += x
    sums[j * 3 + 1] += y
    sums[j * 3 + 2] += z
    counts[j]++
    remap[i] = j
  }
  const out = new Float32Array(counts.length * 3)
  for (let j = 0; j < counts.length; j++) for (let k = 0; k < 3; k++) out[j * 3 + k] = sums[j * 3 + k] / counts[j]
  const src = geo.index ? geo.index.array : Array.from({ length: pos.count }, (_, i) => i)
  const idx: number[] = []
  for (let t = 0; t < src.length; t += 3) {
    const a = remap[src[t]], b = remap[src[t + 1]], c = remap[src[t + 2]]
    if (a !== b && b !== c && a !== c) idx.push(a, b, c)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(out, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}

/** Body build per person: overall scale and a head scale (children, the short, the tall). */
export interface BakeOpts {
  scale?: number
  head?: number
  hair?: 'long' | 'bob' | 'afro' | 'ponytail'
  dress?: 'short' | 'long'
  /** Simplify the baked bodies to this grid size in metres (crowds); 0 = full detail. */
  cell?: number
}

/** Bake a set of named poses once (shared body; cheap after the first call). */
export function useBaked<K extends string>(poses: Record<K, FigurePose>, opts: BakeOpts = {}): Record<K, BufferGeometry> {
  const src = useFigureSource()
  return useMemo(() => {
    const scratch = painted({ color: '#000' })
    const fig = buildFigure(src, { material: scratch, scale: opts.scale ?? 1, head: opts.head })
    // (hair and dresses are separate meshes; baking keeps only the body — use live figures for them)
    void opts.hair
    const out = {} as Record<K, BufferGeometry>
    const at = new Vector3(0, 0, 0), facing = new Vector3(0, 0, 1)
    for (const k of Object.keys(poses) as K[]) {
      fig.pose(poses[k], at, facing)
      const full = bakeFigure(fig)
      out[k] = opts.cell ? simplify(full, opts.cell) : full
    }
    scratch.dispose()
    return out
    // poses are module constants; opts are literals per call site
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src])
}

/** One instance: position, Euler rotation (radians) and scale. */
export interface Placement {
  p: readonly [number, number, number]
  r?: readonly [number, number, number]
  s?: number | readonly [number, number, number]
}

const _m4 = new Matrix4(), _q = new Quaternion(), _e = new Euler(), _p = new Vector3(), _s = new Vector3()

/** Build an InstancedMesh from a geometry and a list of placements (static; set once). */
export function instanced(geo: BufferGeometry, mat: Material, items: Placement[]) {
  const im = new InstancedMesh(geo, mat, Math.max(1, items.length))
  items.forEach((it, i) => {
    _p.set(it.p[0], it.p[1], it.p[2])
    _e.set(it.r?.[0] ?? 0, it.r?.[1] ?? 0, it.r?.[2] ?? 0)
    _q.setFromEuler(_e)
    const s = it.s ?? 1
    if (typeof s === 'number') _s.setScalar(s)
    else _s.set(s[0], s[1], s[2])
    im.setMatrixAt(i, _m4.compose(_p, _q, _s))
  })
  im.count = items.length
  im.instanceMatrix.needsUpdate = true
  im.frustumCulled = false
  return im
}

/** Move one instance (for the few that animate). */
export function setInstance(im: InstancedMesh, i: number, it: Placement) {
  _p.set(it.p[0], it.p[1], it.p[2])
  _e.set(it.r?.[0] ?? 0, it.r?.[1] ?? 0, it.r?.[2] ?? 0)
  _q.setFromEuler(_e)
  const s = it.s ?? 1
  if (typeof s === 'number') _s.setScalar(s)
  else _s.set(s[0], s[1], s[2])
  im.setMatrixAt(i, _m4.compose(_p, _q, _s))
  im.instanceMatrix.needsUpdate = true
}

// ── materials ───────────────────────────────────────────────────────────────────────────

/** Unlit, untonemapped colour: neon, screens, light sources, glowing lines. */
export const glow = (hex: string, opacity = 1, additive = false) => {
  const m = new MeshBasicMaterial({ color: hex, toneMapped: false, transparent: opacity < 1 || additive, opacity, side: DoubleSide })
  if (additive) {
    m.depthWrite = false
    m.blending = 2 // AdditiveBlending
  }
  return m
}

/** A silhouette body: near-black painted, a little rim so it separates from the dark. */
export const silhouette = (hex = '#0c0b0d', rim: [number, number, number, number] = [0.9, 0.7, 0.55, 0.35]) =>
  painted({ color: hex, roughness: 0.9, rim })

/** A canvas-drawn texture (sRGB, mipmapped). */
export function canvasTex(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!, w, h)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}

// ── lights ──────────────────────────────────────────────────────────────────────────────
const _c = new Color()

/** Push a scene light with a hex colour (see engine/fx.ts for the fixed pool). */
export function light(x: number, y: number, z: number, radius: number, hex: string, intensity: number) {
  _c.set(hex)
  sceneLights.push(x, y, z, radius, _c.r, _c.g, _c.b, intensity)
}

/** Set the ambient hemisphere (sky above, ground below), linear rgb 0..~0.5. */
export function hemi(sky: readonly [number, number, number], ground: readonly [number, number, number], k = 1) {
  env.hemiSky[0] = sky[0] * k; env.hemiSky[1] = sky[1] * k; env.hemiSky[2] = sky[2] * k
  env.hemiGround[0] = ground[0] * k; env.hemiGround[1] = ground[1] * k; env.hemiGround[2] = ground[2] * k
}

/** The one shadow-casting sun: direction (toward the sun), colour, intensity, shadow centre. */
export function sun(dir: readonly [number, number, number], col: readonly [number, number, number], intensity: number, target: Vector3) {
  env.sunDir[0] = dir[0]; env.sunDir[1] = dir[1]; env.sunDir[2] = dir[2]
  env.sunColor[0] = col[0]; env.sunColor[1] = col[1]; env.sunColor[2] = col[2]
  env.sunIntensity = intensity
  env.sunTarget[0] = target.x; env.sunTarget[1] = target.y; env.sunTarget[2] = target.z
}

// ── small utilities ─────────────────────────────────────────────────────────────────────

/** Deterministic scatter of `n` points in a box (for props, dust, crowds). */
export function scatter(n: number, seed: number, c: readonly [number, number, number], size: readonly [number, number, number]) {
  const r = rng(seed)
  return Array.from({ length: n }, () => [c[0] + (r() - 0.5) * size[0], c[1] + (r() - 0.5) * size[1], c[2] + (r() - 0.5) * size[2]] as const)
}

/** Shorthand: a world point relative to an origin. */
export const at = (o: Vector3, x: number, y: number, z: number) => [o.x + x, o.y + y, o.z + z] as const

/**
 * 1 while scene time u is inside the scene, else 0. Scenes keep running in their margins
 * (PRE/POST in SceneRoot), so an exit flash or blackout must be gated by this or it would
 * leak into the next scene.
 */
export const within = (u: number, length: number) => (u >= -0.02 && u <= length + 0.02 ? 1 : 0)

/**
 * A gradient sky for a big back-faced sphere: `low` at the horizon, `mid` just above it, `top`
 * overhead (linear rgb). No lights, no fog — it is the world's backdrop.
 */
export function skyMaterial(top: readonly number[], mid: readonly number[], low: readonly number[]) {
  return new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    toneMapped: false,
    uniforms: { uTop: { value: [...top] }, uMid: { value: [...mid] }, uLow: { value: [...low] } },
    vertexShader: /* glsl */ `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `uniform vec3 uTop, uMid, uLow; varying vec3 vP;
      void main(){ float y = clamp(vP.y, -0.2, 1.0);
        vec3 c = mix(uLow, uMid, smoothstep(0.0, 0.18, y));
        c = mix(c, uTop, smoothstep(0.25, 0.9, y));
        gl_FragColor = vec4(c, 1.0); }`,
  })
}
