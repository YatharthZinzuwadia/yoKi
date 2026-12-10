// A wall that is skin: real faces pushing out through a stretched latex sheet.
//
// HOW: `headField` takes a posed cast figure's skin and eyes (skinned on the CPU) and rasterises
// the triangles of its face, seen from the front, into a small grid of heights (a software
// z-buffer: no GPU readback, no render target). `makeMembrane` lays a finely divided patch over
// the wall for each face; its vertices are pushed out along its normal by those height grids, each scaled by its own 0..1
// strength, plus a soft tent around each face where the rubber stretches. Normals are rebuilt
// only on frames where a strength actually changed.

import { Matrix4, Mesh, PlaneGeometry, Vector3, type Material, type SkinnedMesh } from 'three'
import type { CastFigure } from './cast'

/** A face's relief: heights in metres over a w × h box, nx × ny cells (row 0 = top). */
export interface Field { nx: number; ny: number; w: number; h: number; d: Float32Array }

/**
 * The front relief of a posed figure's head (figure at the origin, facing +z).
 * The box is sized from the head's own vertices (chin to the top of the hair).
 */
export function headField(fig: CastFigure, nx = 44, ny = 56, depth = 0.13): Field {
  // the face only: skin and eyes in the figure's own frame (hair and clothes would read as blobs
  // through rubber; a bald mask reads as a face)
  fig.root.updateMatrixWorld(true)
  const inv = new Matrix4().copy(fig.root.matrixWorld).invert()
  const head = fig.bonePos('head', new Vector3()).applyMatrix4(inv)
  const tris: number[] = [], v = new Vector3()
  let eyeZ = 0, eyes = 0
  for (const name of ['skin', 'eye']) {
    const m = fig.parts[name] as SkinnedMesh | undefined
    if (!m) continue
    const g = m.geometry, p = g.getAttribute('position'), ix = g.index!
    const w = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      m.applyBoneTransform(i, v)
      v.applyMatrix4(m.matrixWorld).applyMatrix4(inv)
      w[i * 3] = v.x; w[i * 3 + 1] = v.y; w[i * 3 + 2] = v.z
      if (name === 'eye') { eyeZ += v.z - head.z; eyes++ }
    }
    for (let t = 0; t < ix.count; t++) { const k = ix.getX(t) * 3; tris.push(w[k], w[k + 1], w[k + 2]) }
  }
  // which way the face looks: toward the eyes (measured, like the figure's own facing)
  const sgn = eyes && eyeZ < 0 ? -1 : 1
  // the head's extent: skin above the chin line and within a skull's width of the bone
  let top = -Infinity
  for (let k = 0; k < tris.length; k += 3) if (tris[k + 1] > head.y - 0.05 && Math.abs(tris[k] - head.x) < 0.13) top = Math.max(top, tris[k + 1])
  const bottom = head.y - 0.04, h = top - bottom + 0.01, w = h * 0.82, cx = head.x, cy = (top + bottom) / 2
  const y0 = cy + h / 2
  // software z-buffer: keep the front-most depth of every triangle covering a cell centre
  // (seen from the front, so x is mirrored when the face looks down −z)
  const zb = new Float32Array(nx * ny).fill(-Infinity)
  for (let k = 0; k < tris.length; k += 9) {
    const ax = (sgn * (tris[k] - cx) + w / 2) / w * nx, ay = (y0 - tris[k + 1]) / h * ny, az = sgn * tris[k + 2]
    const bx = (sgn * (tris[k + 3] - cx) + w / 2) / w * nx, by = (y0 - tris[k + 4]) / h * ny, bz = sgn * tris[k + 5]
    const qx = (sgn * (tris[k + 6] - cx) + w / 2) / w * nx, qy = (y0 - tris[k + 7]) / h * ny, qz = sgn * tris[k + 8]
    const i0 = Math.max(0, Math.floor(Math.min(ax, bx, qx))), i1 = Math.min(nx - 1, Math.ceil(Math.max(ax, bx, qx)))
    const j0 = Math.max(0, Math.floor(Math.min(ay, by, qy))), j1 = Math.min(ny - 1, Math.ceil(Math.max(ay, by, qy)))
    if (i0 > i1 || j0 > j1) continue
    // signed area; skip degenerate (edge-on) triangles
    const area = (bx - ax) * (qy - ay) - (by - ay) * (qx - ax)
    if (Math.abs(area) < 1e-9) continue
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = i + 0.5, py = j + 0.5
      // barycentric weights from the sub-triangle areas
      const wa = ((bx - px) * (qy - py) - (by - py) * (qx - px)) / area
      const wb = ((qx - px) * (ay - py) - (qy - py) * (ax - px)) / area
      const wc = 1 - wa - wb
      if (wa < 0 || wb < 0 || wc < 0) continue
      const z = wa * az + wb * bz + wc * qz
      if (z > zb[j * nx + i]) zb[j * nx + i] = z
    }
  }
  // heights over a plane `depth` behind the tip of the nose; empty cells are 0
  let zmax = -Infinity
  for (const z of zb) if (z > zmax) zmax = z
  let d = new Float32Array(nx * ny)
  for (let k = 0; k < d.length; k++) d[k] = Number.isFinite(zb[k]) ? Math.max(0, zb[k] - (zmax - depth)) : 0
  // fade the rim of the box (an ellipse) and the neck, so the face rises out of the sheet
  // instead of standing on a cliff
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const ex = (i + 0.5) / nx * 2 - 1, ey = (j + 0.5) / ny * 2 - 1, e = ex * ex + ey * ey
    const rim = 1 - Math.min(1, Math.max(0, (e - 0.45) / 0.5)), neck = 1 - Math.min(1, Math.max(0, ((j + 0.5) / ny - 0.78) / 0.2))
    d[j * nx + i] *= rim * rim * (3 - 2 * rim) * neck
  }
  // two box blurs: rubber softens every edge (no hair strands, no lash spikes)
  for (let pass = 0; pass < 2; pass++) {
    const o = new Float32Array(d.length)
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      let s = 0, n = 0
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ii = i + di, jj = j + dj; if (ii >= 0 && jj >= 0 && ii < nx && jj < ny) { s += d[jj * nx + ii]; n++ } }
      o[j * nx + i] = s / n
    }
    d = o
  }
  return { nx, ny, w, h, d }
}

/** Bilinear sample of a field at box-local (u, v) in 0..1 (v = 0 at the top); 0 outside. */
function sample(f: Field, u: number, v: number) {
  if (u <= 0 || v <= 0 || u >= 1 || v >= 1) return 0
  const x = u * f.nx - 0.5, y = v * f.ny - 0.5
  const i = Math.max(0, Math.min(f.nx - 2, Math.floor(x))), j = Math.max(0, Math.min(f.ny - 2, Math.floor(y)))
  const fx = Math.min(1, Math.max(0, x - i)), fy = Math.min(1, Math.max(0, y - j))
  const a = f.d[j * f.nx + i], b = f.d[j * f.nx + i + 1], c = f.d[(j + 1) * f.nx + i], e = f.d[(j + 1) * f.nx + i + 1]
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + e * fx) * fy
}

export interface Membrane {
  /** The wall: a flat plane, with one finely divided patch per face as its children. */
  mesh: Mesh
  /** Put a face at plane-local (x, y) (metres from the plane's centre), `s` times life size. */
  add(field: Field, x: number, y: number, s?: number): number
  /** Set every face's strength (0 = flat wall, 1 = pressed through); rebuilds only what changed. */
  press(k: ArrayLike<number>): void
}

/**
 * A W × H latex wall facing +z. The wall itself stays a flat plane; each face gets its own patch
 * (`cell`-metre vertex spacing, fine enough for lips and eyelids) laid a hair in front of it,
 * with UVs cut from the wall's own so the texture runs across the join without a seam. The
 * patch is flat at its border, so it melts into the wall.
 */
export function makeMembrane(W: number, H: number, cell: number, mat: Material): Membrane {
  const mesh = new Mesh(new PlaneGeometry(W, H), mat)
  mesh.receiveShadow = true
  const faces: { f: Field; x: number; y: number; s: number; k: number; g: PlaneGeometry }[] = []
  return {
    mesh,
    add(f, x, y, s = 1) {
      // the patch covers the face and the stretched margin around it (1.2× each way)
      const pw = f.w * s * 2.4, ph = f.h * s * 2.4
      const g = new PlaneGeometry(pw, ph, Math.round(pw / cell), Math.round(ph / cell))
      const uv = g.getAttribute('uv'), pos = g.getAttribute('position')
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + x + W / 2) / W, (pos.getY(i) + y + H / 2) / H)
      const m = new Mesh(g, mat)
      m.position.set(x, y, 0.004)
      m.receiveShadow = m.castShadow = true
      mesh.add(m)
      faces.push({ f, x, y, s, k: -1, g })
      return faces.length - 1
    },
    press(k) {
      for (let i = 0; i < faces.length; i++) {
        const q = faces[i], kk = k[i] ?? 0
        if (Math.abs(q.k - kk) < 1e-4) continue
        q.k = kk
        const pos = q.g.getAttribute('position'), fw = q.f.w * q.s, fh = q.f.h * q.s
        for (let vi = 0; vi < pos.count; vi++) {
          const px = pos.getX(vi), py = pos.getY(vi)
          // the stretched rubber around the face: a soft elliptical tent (clamped before squaring)
          const ex = px / (fw * 1.2), ey = py / (fh * 1.2), e = Math.max(0, 1 - (ex * ex + ey * ey))
          pos.setZ(vi, kk * (sample(q.f, px / fw + 0.5, 0.5 - py / fh) * q.s + 0.05 * q.s * e * e))
        }
        pos.needsUpdate = true
        q.g.computeVertexNormals()
      }
    },
  }
}
