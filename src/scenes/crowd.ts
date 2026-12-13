// Clothed crowds: the real cast, posed and frozen (setkit.bakeCast), then instanced. One bake per
// person × pose; each is a single draw however many copies stand in the crowd.

import { useMemo } from 'react'
import { Vector3, type BufferGeometry, type Material } from 'three'
import { painted } from '../gl/materials/painted'
import { useCastBuilder, type CastName } from '../gl/parts/cast'
import type { FigurePose } from '../gl/parts/figure'
import { bakeCast } from '../gl/parts/setkit'
import { instanced, type Placement } from './kit'

/** A person to bake: who, and any garments re-dyed ({ top: '#…' }). */
export type Extra = readonly [CastName, Record<string, string>?]

/** Bake every extra in every pose: result[pose][extra]. */
export function useCastBakes(extras: readonly Extra[], poses: readonly FigurePose[], cell = 0.025): BufferGeometry[][] {
  const make = useCastBuilder([...new Set(extras.map((e) => e[0]))])
  return useMemo(() => {
    const at = new Vector3(), face = new Vector3(0, 0, 1)
    return poses.map((p) =>
      extras.map(([who, dye], i) => {
        const fig = make(who, { dye, seed: i })
        fig.grip.l = fig.grip.r = 0.4
        fig.pose(p, at, face)
        return bakeCast(fig, cell, dye)
      }),
    )
    // extras and poses are module constants
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [make])
}

/** The one material for baked people: vertex colours, cloth-like shine, a rim to lift them off the dark. */
let crowdMat: Material | null = null
export const crowdMaterial = () => (crowdMat ??= painted({ vertexColors: true, roughness: 0.75, spec: 0.45, rim: [1, 0.85, 0.7, 0.35], detail: [0.05, 160, 0.12, 0.06] }))

/** Instance a crowd: each placement uses bakes[i % bakes.length] (a mixed crowd). */
export function crowdOf(bakes: BufferGeometry[], items: Placement[], mat = crowdMaterial()) {
  return bakes.map((g, k) => instanced(g, mat, items.filter((_, i) => i % bakes.length === k)))
}
