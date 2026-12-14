// THE FLOW — the ritual around the five chapters (after Persepolis Reimagined's room ritual,
// docs/research/persepolis-getty-analysis.md §3.3 and §19 P0).
//
// Every chapter: a memory-glide arrival (steady camera) under a title plate (numeral in a kada
// ring + the chapter's name, assembling letter by letter) → the chapter plays as before → near
// its end a small teaser names the next chapter → a matte (ink or mist) closes over the frame as
// you scroll into the seam → crossing it, the matte opens from the centre on its own clock.
// Nothing locks the scroll: the visitor stays in charge (creator, 2026-12-14: "if it doesn't
// interrupt the current flow").

import { sceneRange } from './film'

/** How a chapter seam closes. null = keep the chapter's own authored handover (no matte). */
export interface Seam {
  /** Matte colour (sRGB hex). Ink reads as ink bleeding in; mist as white fog rolling in. */
  color: string
  /** Units before the seam over which the matte closes (scrubbed by scroll). */
  cover: number
  /** Seconds the matte takes to open after the seam is crossed forwards. */
  reveal: number
}

/**
 * The seam INTO chapter n (index = n). 1 has none (the loader opens it). 2 keeps Chapter 01's
 * paper handover (the graphite line that becomes p2's ground line, P1-15), so no matte there.
 */
export const SEAMS: Record<2 | 3 | 4 | 5, Seam | null> = {
  2: null,
  3: { color: '#0a090d', cover: 0.55, reveal: 2.6 },
  4: { color: '#0a090d', cover: 0.55, reveal: 2.8 },
  5: { color: '#e9e4da', cover: 0.6, reveal: 3.2 },
}

/** The arrival title plate shows over the first `PLATE_UNITS` of each chapter. */
export const PLATE_UNITS = 1.0
/** The teaser for the next chapter shows over the last `TEASER_UNITS` of each chapter. */
export const TEASER_UNITS = 1.1

/**
 * Memory glide: windows where the camera goes calm (no handheld, breath, footsteps or bank, a
 * softer glance). "His eyes" stay for lived, physical moments; reflective passages, chapter
 * arrivals and the ending glide. [scene, from u, to u]; edges ramp over `GLIDE_EDGE` units.
 */
export const GLIDES: [scene: string, from: number, to: number][] = [
  // every chapter's arrival (the plate is up)
  ['p1.ghodiyu', 0, 1.2],
  ['p2.paper', 0, 1.4],
  ['p3.street', 0, 1.2],
  ['p4.corridor', 0, 2.2],
  ['p5.madness', 0, 1.6],
  // reflective passages
  ['p1.frame', 0, 5],
  ['p2.converge', 1.0, 6],
  ['p4.clearing', 0, 5],
  ['p5.landing', 0, 4],
  ['p5.carry', 0, 4],
  // the ending: the summit holds still for the last words and the credits
  ['p5.summit', 4.6, 9],
]
export const GLIDE_EDGE = 0.4

/** GLIDES resolved to absolute film time once (scene starts never change at runtime). */
export const GLIDE_RANGES = GLIDES.map(([id, a, b]) => {
  const r = sceneRange(id)
  return [r.start + a, r.start + b] as const
})

/** Film time from the end at which the finish (credits) page opens by itself. */
export const FINISH_AT = 0.12
