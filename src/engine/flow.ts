// The flow director: per-frame state for the chapter ritual (content/flow.ts) that the camera,
// the post stack, the overlays and the sound read. Ticked from film.onFrame, so it runs once per
// frame before the camera and the render.

import { FINISH_AT, GLIDE_EDGE, GLIDE_RANGES, SEAMS, type Seam } from '../content/flow'
import { PHASE_STARTS, TOTAL } from '../content/film'
import { film, useUI } from './director'
import { clamp, easeInOutCubic, smoothstep } from './math'
import { prefs } from './settings'

type Phase = 1 | 2 | 3 | 4 | 5

/** Listeners for ritual beats (sound and UI subscribe; the engine stays free of imports). */
type Beat = 'seam-close' | 'arrive' | 'finish'
const beatListeners = new Set<(b: Beat, phase: Phase) => void>()

const VISITED_KEY = 'yoki.visited'

export const flow = {
  /** 0 = his eyes (handheld, breath, steps), 1 = memory glide (still at rest). */
  calm: 0,
  /** Matte coverage 0..1 and its colour (linear-ish rgb 0..1), read by the grade pass. */
  matte: 0,
  matteColor: [0, 0, 0] as [number, number, number],
  /** Wall-clock (film.clock) when the current chapter was arrived at; overlays time their reveals from it. */
  arrivedAt: 0,
  /** Chapters the visitor has reached (memory map). */
  visited: new Set<number>(),

  // ── internals ──
  prevT: 0,
  reveal: { from: -1, dur: 1, color: [0, 0, 0] as [number, number, number] },
  closing: -1,
  finishArmed: true,
  /** The chapter last arrived at (0 = not entered yet). */
  phase: 0 as 0 | Phase,

  on(fn: (b: Beat, phase: Phase) => void) {
    beatListeners.add(fn)
    return () => {
      beatListeners.delete(fn)
    }
  },
  emit(b: Beat, phase: Phase) {
    for (const fn of beatListeners) fn(b, phase)
  },

  /** Mark a chapter as reached and persist it (the map shows visited chapters). */
  visit(p: number) {
    if (this.visited.has(p)) return
    this.visited.add(p)
    try {
      localStorage.setItem(VISITED_KEY, JSON.stringify([...this.visited]))
    } catch {
      /* private mode */
    }
  },

  update() {
    const t = film.t
    const k = film.clock
    const dt = t - this.prevT
    const entered = useUI.getState().entered

    // ── memory glide: max of all glide windows, ramped at their edges ─────────────────────
    let calm = 0
    for (const [a, b] of GLIDE_RANGES) {
      if (t < a - GLIDE_EDGE || t > b + GLIDE_EDGE) continue
      calm = Math.max(calm, smoothstep(a - GLIDE_EDGE, a, t) * (1 - smoothstep(b, b + GLIDE_EDGE, t)))
    }
    this.calm = prefs.steady ? 1 : calm

    // ── seams: the matte closes with the scroll, then opens on its own clock ──────────────
    let cover = 0
    let coverSeam: Seam | null = null
    let coverPhase: Phase = 2
    for (let n = 2 as Phase; n <= 5; n++) {
      const seam = SEAMS[n as 2 | 3 | 4 | 5]
      if (!seam) continue
      const at = PHASE_STARTS[n - 1]
      if (t > at - seam.cover - 0.01 && t < at) {
        cover = easeInOutCubic(clamp((t - (at - seam.cover)) / (seam.cover - 0.02)))
        coverSeam = seam
        coverPhase = n
      }
      // crossing a seam forwards with ordinary scrolling (not a nav jump): open from the centre
      const jumped = Math.abs(dt) > 1.0
      if (!jumped && this.prevT < at && t >= at) {
        hex(seam.color, this.reveal.color)
        this.reveal.from = k
        this.reveal.dur = seam.reveal
      }
      // crossing backwards: open quickly onto the chapter we returned to
      if (!jumped && this.prevT >= at && t < at) this.reveal.from = -1
    }
    // the end-of-chapter chime as the matte starts to close (forwards only)
    if (coverSeam && cover > 0.02 && this.closing !== coverPhase && dt > 0) {
      this.closing = coverPhase
      this.emit('seam-close', coverPhase)
    }
    if (!coverSeam && cover === 0 && this.closing !== -1 && t < PHASE_STARTS[this.closing - 1] - 1) this.closing = -1

    let open = 0
    if (this.reveal.from >= 0) {
      const e = (k - this.reveal.from) / this.reveal.dur
      if (e >= 1) this.reveal.from = -1
      else open = 1 - easeInOutCubic(clamp(e))
    }
    if (cover >= open && coverSeam) {
      hex(coverSeam.color, this.matteColor)
      this.matte = cover
    } else {
      this.matteColor[0] = this.reveal.color[0]
      this.matteColor[1] = this.reveal.color[1]
      this.matteColor[2] = this.reveal.color[2]
      this.matte = open
    }

    // ── arrival: a new chapter (by scroll or a jump), or the first entry once the camera has landed ─
    if (entered && film.intro > 0.6 && film.phase !== this.phase) {
      this.phase = film.phase
      this.arrive(film.phase)
    }

    // ── the finish: reaching the very end opens the credits once (re-armed by scrolling back) ─
    if (entered && t >= TOTAL - FINISH_AT && dt >= 0 && this.finishArmed) {
      this.finishArmed = false
      this.emit('finish', 5)
    }
    if (t < TOTAL - 1.5) this.finishArmed = true

    this.prevT = t
  },

  /** Called by the director when the chapter changes (scroll, nav jump or first entry). */
  arrive(p: Phase) {
    this.arrivedAt = film.clock
    this.visit(p)
    this.emit('arrive', p)
  },
}

// restore the visited chapters from the last visit
try {
  const v = JSON.parse(localStorage.getItem(VISITED_KEY) ?? '[]') as number[]
  v.forEach((p) => flow.visited.add(p))
} catch {
  /* nothing stored */
}

/** '#rrggbb' → rgb 0..1 into `out` (sRGB values; the grade pass mixes in display space). */
function hex(h: string, out: [number, number, number]) {
  const n = parseInt(h.slice(1), 16)
  out[0] = ((n >> 16) & 255) / 255
  out[1] = ((n >> 8) & 255) / 255
  out[2] = (n & 255) / 255
}
