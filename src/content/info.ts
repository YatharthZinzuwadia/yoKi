// THE INFOGRAPHIC LAYER — all data and words for the age ruler, the margin notes and the
// drawn charts. Edit freely; no rendering code here. Times are scene-local units.

// ── age ruler ─────────────────────────────────────────────────────────────────
/** Which years of his life each scene is about (the ruler highlights this span). */
export const AGE_SPANS: { scene: string; from: number; to: number; label: string }[] = [
  { scene: 'p1.ghodiyu', from: 0, to: 6, label: '0–6 · the first throne' },
  { scene: 'p1.frame', from: 9, to: 9, label: 'age 9 · the portfolio' },
  { scene: 'p1.gallery', from: 4, to: 13, label: 'ages 4–13 · being seen' },
  { scene: 'p1.house', from: 7, to: 12, label: 'ages 7–12 · home' },
  { scene: 'p1.name', from: 14, to: 15, label: 'age 14 · the name' },
]
/** The ruler's scale for each phase. */
export const AGE_SCALE: Record<number, [number, number]> = { 1: [0, 15], 2: [8, 22], 3: [17, 24], 4: [18, 29], 5: [24, 30] }

// ── margin notes (handwritten, first person; project-authored, not quotes) ───
export interface MarginNote {
  scene: string
  from: number
  to: number
  text: string
  /** Screen position in % of the viewport, and a slight rotation in degrees. */
  x: number
  y: number
  rot?: number
}
// at most one short note per scene (docs/11-voice.md)
export const MARGINALIA: MarginNote[] = [
  // 2026-12-15: each note now has the frame to itself (it used to share it with a statement)
  { scene: 'p1.ghodiyu', from: 4.3, to: 5.25, text: 'mom wiped her cheeks before every photo. I learned to smile from her.', x: 66, y: 74, rot: -2 },
  { scene: 'p1.frame', from: 1.0, to: 2.3, text: 'chin up. hands in pockets. don’t blink.', x: 66, y: 70, rot: 2.5 },
  { scene: 'p1.gallery', from: 1.2, to: 2.6, text: 'every flash felt like being loved. I learned to earn it.', x: 68, y: 76, rot: 2 },
  // the seed of the hunger that drives the rest of the film (money, then power)
  // before the argument, not under its subtitles (it foreshadows the shouting)
  { scene: 'p1.house', from: 0.2, to: 1.2, text: 'money was the third voice in every argument. I swore it would never speak for us again.', x: 64, y: 72, rot: 1.5 },
  { scene: 'p1.name', from: 0.6, to: 1.9, text: 'the first thing I owned that nobody gave me.', x: 64, y: 20, rot: 2 },
]

// ── drawn charts ──────────────────────────────────────────────────────────────
export interface Chart {
  scene: string
  from: number
  to: number
  title: string
  note?: string
  /** Screen box in % of the viewport. */
  x: number
  y: number
  w: number
  h: number
  kind: 'bars' | 'line' | 'web'
  /** bars/line: [label, value 0..1]; web: centre label + spokes. */
  data: [string, number][]
  centre?: string
}
// No charts in the film for now (creator, 2026-12-09: they read as clutter). The renderer stays
// in ui/info/Info.tsx in case a later chapter needs one.
export const CHARTS: Chart[] = []
