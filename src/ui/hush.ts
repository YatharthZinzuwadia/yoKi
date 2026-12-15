// ONE VOICE AT A TIME (2026-12-15). The film's DOM layers (statements, context cards, margin
// notes, the age ruler, the teaser, memory rings) were each timed on their own, so the chapter
// title could land on top of a context card, a margin note and the ruler at once. This module
// names the moments that belong to a LEAD layer, and every quieter layer multiplies its opacity
// by `1 - hush(t)` so it steps back while the lead speaks:
//   • the arrival plate: PLATES below, ~the first PLATE_UNITS of each chapter (the name owns the frame)
//   • the full-screen sigil thresholds (the sigil owns the frame)
// Scrubbed by film time (like the layers it quiets), so scrolling back brings everything back.
// tools/qa/hud-audit.mjs checks the result across the whole film at seven screen sizes.

import { PLATE_UNITS } from '../content/flow'
import { PHASE_STARTS, sceneRange } from '../content/film'
import { THRESHOLDS } from '../content/copy'
import { smoothstep } from '../engine/math'

/** Ramp (units) over which a quiet layer leaves before a lead and returns after it. */
const EDGE = 0.18

/** Full-screen sigil windows (the corner "mini" sigil shares the frame, so it leads nothing). */
const SIGILS: [number, number][] = THRESHOLDS.filter((th) => !th.mini).map((th) => {
  const r = sceneRange(th.scene)
  return [r.start + th.from, r.start + th.to]
})

/**
 * The arrival plate's window per chapter (index = chapter - 1). Normally the first PLATE_UNITS
 * of the chapter; when the chapter OPENS on a full-screen sigil (04's corridor, 05's shattered
 * sigil) the name waits until the sigil has gone, so the two never share the frame.
 */
export const PLATES: [number, number][] = PHASE_STARTS.map((ps) => {
  // any full-screen sigil still up when the plate would start (one that opens the chapter, or
  // one that closes the previous chapter right on the seam, like 02's)
  const sigil = SIGILS.find(([a, b]) => a <= ps + 0.05 && b >= ps - 0.02)
  // the sigil dissolves over its own last third, so a hair after its end the frame is clear
  const start = sigil ? sigil[1] + 0.06 : ps - 0.02
  return [start, start + PLATE_UNITS + (sigil ? 0 : 0.02)]
})

/** [start, end] film-time windows that belong to a lead layer. */
const LEADS: [number, number][] = [...PLATES, ...SIGILS]

/** 0 = nothing leads, 1 = a lead layer owns the frame: quiet layers should be fully gone. */
export function hush(t: number): number {
  let h = 0
  for (const [a, b] of LEADS) {
    if (t < a - EDGE || t > b + EDGE) continue
    // fully quiet inside the window, ramping out over EDGE on each side
    h = Math.max(h, smoothstep(a - EDGE, a, t) * (1 - smoothstep(b, b + EDGE, t)))
  }
  return h
}

/** true inside a full-screen sigil window (the teaser, a lead itself, still yields to the sigil). */
export function sigilAt(t: number): boolean {
  return SIGILS.some(([a, b]) => t >= a && t <= b)
}

/**
 * Below the leads, a fixed pecking order: statement > margin note > age ruler. Each layer
 * writes how visible it is this frame (0..1) and the layers under it yield by that much, so two
 * voices never talk over each other. Layers subscribe to the frame in mount order (App.tsx:
 * Statements, then Marginalia, then AgeRuler), so a lower layer always reads this frame's value.
 */
export const voices = { statement: 0, margin: 0 }
