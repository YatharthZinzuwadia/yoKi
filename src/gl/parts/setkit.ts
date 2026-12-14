// Building sets out of hundreds of small parts without hundreds of draw calls.
//
// `makeSet()` collects parts by material; `build()` MERGES every part that shares a material into
// one mesh. A street of 2,000 boxes, pipes and signs becomes ~15 draws. `at()` nests a local frame,
// so a shop or a motorbike is written around its own origin and stamped anywhere.
//
// Also here: `bakeCast`, which freezes a posed, clothed person into one vertex-coloured mesh so a
// crowd of them is a single instanced draw.

import { Box3, BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, Euler, Group, Matrix4, Mesh, Quaternion, SphereGeometry, TorusGeometry, Vector3, type Material, type MeshStandardMaterial, type SkinnedMesh } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { CastFigure } from './cast'

type N3 = readonly [number, number, number]

// shared primitive shapes, made once per size
const cache = new Map<string, BufferGeometry>()
const once = (k: string, f: () => BufferGeometry) => {
  let g = cache.get(k)
  if (!g) cache.set(k, (g = f()))
  return g
}
/** Plain box. */
export const bx = (w: number, h: number, d: number) => once(`b${w},${h},${d}`, () => new BoxGeometry(w, h, d))
/** Box with rounded edges (catches light on its corners). */
export const rb = (w: number, h: number, d: number, r = 0.01) => once(`r${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)))
/** Cylinder: top radius, bottom radius, height. */
export const cy = (a: number, b: number, h: number, n = 14, open = false) => once(`c${a},${b},${h},${n},${open}`, () => new CylinderGeometry(a, b, h, n, 1, open))
export const sp = (r: number, n = 14) => once(`s${r},${n}`, () => new SphereGeometry(r, n, Math.ceil(n * 0.7)))
export const to = (r: number, t: number, n = 28) => once(`t${r},${t},${n}`, () => new TorusGeometry(r, t, 8, n))

export type Put = (geo: BufferGeometry, mat: Material, p: N3, r?: N3, s?: number | N3) => void
export interface SetKit {
  put: Put
  /** Run `fn` with everything it puts moved to p, turned by ry (and scaled by s). */
  at(p: N3, ry: number, fn: () => void, s?: number): void
  /** Like `at`, but with a full rotation [rx, ry, rz] (XYZ order): a bike's lean, a raked fork. */
  atR(p: N3, r: N3, fn: () => void, s?: number): void
  /** A thin round bar between two points. */
  bar(a: N3, b: N3, r: number, mat: Material, n?: number): void
  build(): Group
}

export function makeSet(shadows = true): SetKit {
  const bins = new Map<Material, BufferGeometry[]>()
  const stack: Matrix4[] = [new Matrix4()]
  const q = new Quaternion(), e = new Euler(), P = new Vector3(), S = new Vector3(), M = new Matrix4()
  const add = (geo: BufferGeometry, mat: Material, m: Matrix4) => {
    // the merge needs identical attribute sets: position, normal, uv and no index
    const g = geo.index ? geo.toNonIndexed() : geo.clone()
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k)
    if (!g.attributes.normal) g.computeVertexNormals()
    if (!g.attributes.uv) g.setAttribute('uv', new BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2))
    g.morphAttributes = {}
    g.clearGroups()
    g.applyMatrix4(m)
    const list = bins.get(mat)
    if (list) list.push(g)
    else bins.set(mat, [g])
  }
  const put: Put = (geo, mat, p, r = [0, 0, 0], s = 1) => {
    q.setFromEuler(e.set(r[0], r[1], r[2]))
    if (typeof s === 'number') S.setScalar(s)
    else S.set(s[0], s[1], s[2])
    M.compose(P.set(p[0], p[1], p[2]), q, S).premultiply(stack[stack.length - 1])
    add(geo, mat, M)
  }
  return {
    put,
    at(p, ry, fn, s = 1) {
      const m = new Matrix4().compose(new Vector3(...p), new Quaternion().setFromEuler(new Euler(0, ry, 0)), new Vector3(s, s, s))
      stack.push(m.premultiply(stack[stack.length - 1]))
      fn()
      stack.pop()
    },
    atR(p, r, fn, s = 1) {
      const m = new Matrix4().compose(new Vector3(...p), new Quaternion().setFromEuler(new Euler(r[0], r[1], r[2])), new Vector3(s, s, s))
      stack.push(m.premultiply(stack[stack.length - 1]))
      fn()
      stack.pop()
    },
    bar(a, b, r, mat, n = 8) {
      const A = new Vector3(...a), B = new Vector3(...b), d = B.clone().sub(A), l = d.length()
      M.compose(A.add(B).multiplyScalar(0.5), q.setFromUnitVectors(new Vector3(0, 1, 0), d.normalize()), S.set(r, l, r)).premultiply(stack[stack.length - 1])
      add(cy(1, 1, 1, n), mat, M)
    },
    build() {
      const g = new Group()
      for (const [mat, list] of bins) {
        const mesh = new Mesh(mergeGeometries(list)!, mat)
        mesh.castShadow = shadows && !(mat as { isMeshBasicMaterial?: boolean }).isMeshBasicMaterial
        mesh.receiveShadow = true
        g.add(mesh)
        for (const x of list) x.dispose()
      }
      bins.clear()
      return g
    },
  }
}

// ── crowds of clothed people ────────────────────────────────────────────────────────────────
// average colour of what the textures would have shown (the bake has no textures)
const FLAT: Record<string, string> = { skin: '#9a6a4c', eye: '#b8b0a4', teeth: '#8a8070', shoes: '#55504c', hair: '#16110e' }
const SKIP = new Set(['lash', 'brow', 'teeth'])
const _v = new Vector3(), _c = new Color(), _vc = new Color()

/**
 * Freeze a posed cast member into ONE geometry with vertex colours (cloth, skin, hair). `cell` is
 * the level of detail: vertices closer than this merge (0 = keep all). Pose the figure at the
 * origin facing +Z first. Use with painted({ vertexColors: true }).
 */
export function bakeCast(fig: CastFigure, cell = 0.02, tint: Record<string, string> = {}): BufferGeometry {
  fig.root.updateMatrixWorld(true)
  const inv = new Matrix4().copy(fig.root.matrixWorld).invert()
  const pos: number[] = [], col: number[] = [], cnt: number[] = [], idx: number[] = []
  for (const [name, part] of Object.entries(fig.parts)) {
    if (SKIP.has(name) || !part.visible) continue
    const m = part as SkinnedMesh, src = m.geometry, p = src.getAttribute('position'), vc = src.getAttribute('color')
    const mat = m.material as MeshStandardMaterial
    // cloth textures average 0.62 of their dye
    if (tint[name] ?? FLAT[name]) _c.set(tint[name] ?? FLAT[name])
    else _c.copy(mat.color).multiplyScalar(mat.map ? 0.62 : 1)
    const map = new Map<string, number>(), remap = new Int32Array(p.count)
    for (let i = 0; i < p.count; i++) {
      _v.fromBufferAttribute(p, i)
      m.applyBoneTransform(i, _v)
      _v.applyMatrix4(m.matrixWorld).applyMatrix4(inv)
      // (clusters never cross a garment's edge, so collars and cuffs stay sharp)
      const key = cell ? `${Math.floor(_v.x / cell)},${Math.floor(_v.y / cell)},${Math.floor(_v.z / cell)}` : `${i}`
      let j = map.get(key)
      if (j === undefined) {
        map.set(key, (j = cnt.length))
        pos.push(0, 0, 0); col.push(0, 0, 0); cnt.push(0)
      }
      _vc.copy(_c)
      // painted beards and moustaches live in the skin's vertex colours
      if (name === 'skin' && vc) _vc.r *= vc.getX(i), _vc.g *= vc.getY(i), _vc.b *= vc.getZ(i)
      pos[j * 3] += _v.x; pos[j * 3 + 1] += _v.y; pos[j * 3 + 2] += _v.z
      col[j * 3] += _vc.r; col[j * 3 + 1] += _vc.g; col[j * 3 + 2] += _vc.b
      cnt[j]++
      remap[i] = j
    }
    const ix = src.index!
    for (let t = 0; t < ix.count; t += 3) {
      const a = remap[ix.getX(t)], b = remap[ix.getX(t + 1)], c = remap[ix.getX(t + 2)]
      if (a !== b && b !== c && a !== c) idx.push(a, b, c)
    }
  }
  for (let j = 0; j < cnt.length; j++) for (let k = 0; k < 3; k++) { pos[j * 3 + k] /= cnt[j]; col[j * 3 + k] /= cnt[j] }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}

/** Height of a geometry's lowest point (to rest a baked body on the ground). */
export const bottomOf = (g: BufferGeometry) => new Box3().setFromBufferAttribute(g.getAttribute('position') as BufferAttribute).min.y
