// Adaptive quality: a tier ladder (3 high, 2 medium, 1 low, 0 phone) that drops heavy
// effects before pixels, plus fine DPR tuning inside a tier. Plan: docs/quality-tiers.md.
// Tier changes never recompile shaders: PostFX only flips uniforms, `enabled` and `halfRes`.

import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { useUI, type Quality } from './director'
import { useSettings, type QualityChoice } from './settings'

/** Pixel budget at full quality (~2560x1440). Large/HiDPI screens start below native. */
const PIXEL_BUDGET = 3.7e6

/** Lowest DPR the controller will ever use (below this the paint look turns to mush). */
const DPR_FLOOR = 0.5

/** Per-tier DPR ceiling; tier 3 uses the budget-based native value instead. */
const TIER_DPR_CAP: Record<Quality, number> = { 0: 0.85, 1: 1.0, 2: 1.25, 3: Infinity }

/** Per-tier effect settings read by PostFX each frame (paint radius cap, AO mode). */
export const TIER_FX: Record<Quality, { paintRadius: number; paint: boolean; ao: 'full' | 'half' | 'off' }> = {
  3: { paintRadius: 5, paint: true, ao: 'full' },
  2: { paintRadius: 3, paint: true, ao: 'half' },
  1: { paintRadius: 2, paint: true, ao: 'half' },
  0: { paintRadius: 1, paint: false, ao: 'off' },
}

// Frame-time thresholds (seconds per frame): below 48 fps is slow, above 58 fps is comfortable.
const SLOW = 1 / 48
const FAST = 1 / 58
// Good seconds needed before climbing: DPR climbs quickly, tiers slowly so they don't ping-pong.
const GOOD_FOR_DPR = 3
const GOOD_FOR_TIER = 8

/** Native DPR clamped to 2 and to the pixel budget: the tier-3 ceiling. */
export function initialDpr() {
  const native = Math.min(window.devicePixelRatio || 1, 2)
  const css = window.innerWidth * window.innerHeight
  return Math.max(0.6, Math.min(native, Math.sqrt(PIXEL_BUDGET / css)))
}

/** `?q=0..3` forces a tier and freezes auto changes (QA / measuring). Null if absent. */
function forcedTier(): Quality | null {
  const q = new URLSearchParams(location.search).get('q')
  if (q === null) return null
  const n = Number(q)
  return n === 0 || n === 1 || n === 2 || n === 3 ? n : null
}

/** Best-guess start tier from the GPU name and device shape, before any frame is timed. */
export function detectTier(gl: WebGLRenderingContext | WebGL2RenderingContext): Quality {
  // Unmasked renderer string, e.g. "ANGLE (NVIDIA, ... RTX 5050 ...)"; may be hidden (Firefox, Safari).
  const ext = gl.getExtension('WEBGL_debug_renderer_info')
  const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).toLowerCase()
  // Software rasterisers cannot run the paint/AO stack at all.
  if (/swiftshader|llvmpipe|software|basic render/.test(name)) return 0
  // Touch-first and small: a phone or small tablet.
  const coarse = matchMedia('(pointer: coarse)').matches
  if (coarse && Math.min(screen.width, screen.height) < 900) return 0
  // Mobile GPU families (and Apple GPUs on touch devices = iPad).
  if (/mali|adreno|powervr/.test(name) || (coarse && /apple/.test(name))) return 1
  // Integrated desktop GPUs: Intel, or AMD "Radeon Graphics" APUs without a model number.
  if (/intel|radeon\(tm\) graphics|radeon graphics/.test(name)) return 2
  return 3
}

export function useAdaptiveQuality() {
  const setDpr = useThree((s) => s.setDpr)
  const gl = useThree((s) => s.gl)
  // acc/frames: frame-time accumulator for the 1 s window; good: consecutive fast windows;
  // native: tier-3 DPR ceiling; locked: true when ?q forced the tier.
  const st = useRef({ acc: 0, frames: 0, lastChange: 0, good: 0, dpr: 1, native: 1, tier: 3 as Quality, locked: false })

  // DPR ceiling for a tier on this screen (never above native/budget).
  const capFor = (tier: Quality) => Math.min(st.current.native, TIER_DPR_CAP[tier])

  useEffect(() => {
    const s = st.current
    s.native = initialDpr()
    const forced = forcedTier()
    s.locked = forced !== null
    s.tier = forced ?? detectTier(gl.getContext())
    s.dpr = capFor(s.tier)
    setDpr(s.dpr)
    useUI.getState().setQuality(s.tier)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setDpr, gl])

  // the Settings page can pin a tier (locks the ladder) or hand it back to 'auto'; ?q still wins
  useEffect(() => {
    const apply = (choice: QualityChoice) => {
      const s = st.current
      if (forcedTier() !== null) return
      if (choice === 'auto') {
        s.locked = false
        return
      }
      s.locked = true
      s.tier = choice
      s.dpr = capFor(choice)
      setDpr(s.dpr)
      useUI.getState().setQuality(choice)
    }
    apply(useSettings.getState().quality)
    return useSettings.subscribe((n, p) => {
      if (n.quality !== p.quality) apply(n.quality)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setDpr])

  useFrame((_, delta) => {
    const s = st.current
    if (s.locked) return
    if (delta > 0.25) return // tab switch / hitch spike, ignore
    s.acc += delta
    s.frames++
    if (s.acc < 1) return
    const avg = s.acc / s.frames
    s.acc = 0
    s.frames = 0
    const now = performance.now()
    if (now - s.lastChange < 2000) return

    if (avg > SLOW) {
      s.good = 0
      if (s.tier > 0) {
        // Effects go first: one tier down, and pull DPR under the new tier's cap.
        s.tier = (s.tier - 1) as Quality
        s.dpr = Math.min(s.dpr, capFor(s.tier))
      } else if (s.dpr > DPR_FLOOR) {
        // Already at phone tier: only resolution is left to give; step harder when very slow.
        s.dpr = Math.max(DPR_FLOOR, s.dpr - (avg > 1 / 30 ? 0.25 : 0.12))
      } else return
    } else if (avg < FAST) {
      s.good++
      const cap = capFor(s.tier)
      if (s.dpr < cap - 0.001) {
        // Pixels come back first, in small steps.
        if (s.good < GOOD_FOR_DPR) return
        s.dpr = Math.min(cap, s.dpr + 0.1)
      } else if (s.tier < 3) {
        // At this tier's resolution cap and still fast for a while: re-enable effects.
        if (s.good < GOOD_FOR_TIER) return
        s.tier = (s.tier + 1) as Quality
      } else return
      s.good = 0
    } else return

    s.lastChange = now
    setDpr(s.dpr)
    useUI.getState().setQuality(s.tier)
  })
}
