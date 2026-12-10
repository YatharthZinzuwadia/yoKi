// The motion wire format shared by the mocap clips, the animator and the figure solver.
//
// A pose ("MPose") is a flat Float32Array of 20 unit vectors in the FIGURE frame
// (+Y up, +Z the way the figure faces, +X its left; see gl/parts/figure.ts):
//   • 17 AIM channels: where a bone points (joint → next joint), pelvis first, parents
//     before children (the order the solver aims them in);
//   • 3 FACING channels: which way the hips, the chest and the face look. They carry the
//     twist that a bone direction alone cannot (turning the head, rotating the shoulders).
// A channel holding NaN means "not set": the solver leaves that bone at rest, and mixing
// takes the other side. Static hand-made FigurePoses convert into the same array.
//
// The channel order must match tools/mocap/bvh_to_clip.py (AIMS + FACINGS).

/** Channel names, in wire/solve order. */
export const CHANNELS = [
  'pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01',
  'upperarm_r', 'lowerarm_r', 'hand_r', 'upperarm_l', 'lowerarm_l', 'hand_l',
  'thigh_r', 'calf_r', 'foot_r', 'thigh_l', 'calf_l', 'foot_l',
  'pelvisFwd', 'chestFwd', 'headFwd',
] as const
export type Channel = (typeof CHANNELS)[number]
export const NCH = CHANNELS.length
/** Floats in one pose. */
export const MSIZE = NCH * 3

/** Index of a channel by name (built once). */
export const CH = Object.fromEntries(CHANNELS.map((c, i) => [c, i])) as Record<Channel, number>

/** A pose: NCH unit vectors (x, y, z), NaN where unset. */
export type MPose = Float32Array

/** A fresh, all-unset pose. */
export const mpose = (): MPose => new Float32Array(MSIZE).fill(NaN)

/** Channel index → its mirror partner (left/right swapped). */
export const MIRROR = CHANNELS.map((c) => {
  if (c.endsWith('_r')) return CH[(c.slice(0, -1) + 'l') as Channel]
  if (c.endsWith('_l')) return CH[(c.slice(0, -1) + 'r') as Channel]
  return CH[c]
})

/** Channels that belong to the upper body (for masked layers: a laugh over a sitting pose). */
export const UPPER = new Set<number>(
  ['spine_02', 'spine_03', 'neck_01', 'upperarm_r', 'lowerarm_r', 'hand_r', 'upperarm_l', 'lowerarm_l', 'hand_l', 'chestFwd', 'headFwd'].map(
    (c) => CH[c as Channel],
  ),
)

/** Copy `src` into `out`. */
export function copyM(src: MPose, out: MPose) {
  out.set(src)
  return out
}

/**
 * Mix two poses channel by channel: a·(1−k) + b·k, then renormalised. Where one side is unset
 * the other is taken whole (so a partial pose layers over a full one). `mask` limits the mix
 * to some channels (the rest keep `a`).
 */
export function mixM(a: MPose, b: MPose, k: number, out: MPose, mask?: Set<number>) {
  for (let c = 0; c < NCH; c++) {
    const i = c * 3
    if (mask && !mask.has(c)) {
      out[i] = a[i]; out[i + 1] = a[i + 1]; out[i + 2] = a[i + 2]
      continue
    }
    const an = Number.isNaN(a[i]), bn = Number.isNaN(b[i])
    if (an || bn) {
      const s = an ? b : a
      out[i] = s[i]; out[i + 1] = s[i + 1]; out[i + 2] = s[i + 2]
      continue
    }
    const x = a[i] + (b[i] - a[i]) * k
    const y = a[i + 1] + (b[i + 1] - a[i + 1]) * k
    const z = a[i + 2] + (b[i + 2] - a[i + 2]) * k
    const l = Math.hypot(x, y, z) || 1
    out[i] = x / l; out[i + 1] = y / l; out[i + 2] = z / l
  }
  return out
}

/** Mirror a pose left↔right in place-safe fashion (`out` may not alias `src`). */
export function mirrorM(src: MPose, out: MPose) {
  for (let c = 0; c < NCH; c++) {
    const s = MIRROR[c] * 3, d = c * 3
    out[d] = -src[s]; out[d + 1] = src[s + 1]; out[d + 2] = src[s + 2]
  }
  return out
}
