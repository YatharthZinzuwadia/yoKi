// The chapter ritual's DOM half (content/flow.ts): the ARRIVAL PLATE (numeral in a kada ring,
// the chapter's name assembling letter by letter, its subtitle rising word by word) over the
// first units of every chapter, and the TEASER (the next chapter's numeral and name, with a ring
// that fills as you near the seam) over the last units.
//
// Reveals are TIME-based, not scrubbed (after Persepolis: words never sit half-visible): the
// film's position only decides whether a plate is up; CSS transitions do the motion.

import { useEffect, useRef, useState } from 'react'
import { PLATE_UNITS, TEASER_UNITS } from '../content/flow'
import { PHASES, PHASE_STARTS } from '../content/film'
import { film, useUI } from '../engine/director'
import { clamp } from '../engine/math'
import { Ring, SplitChars, SplitWords, roman } from './kit'
import { usePage } from './pages/router'

/** Chapters whose opening frame is bright paper: the plate is set in ink instead of bone. */
const INK = new Set([2])

export function ChapterPlate() {
  const entered = useUI((s) => s.entered)
  const [plate, setPlate] = useState(1)
  const [teaser, setTeaser] = useState(2)
  // the teaser sits over the CURRENT chapter's last frames: on paper chapters it is set in ink
  const [teaserInk, setTeaserInk] = useState(false)
  const plateEl = useRef<HTMLDivElement>(null)
  const teaserEl = useRef<HTMLDivElement>(null)
  const ringEl = useRef<HTMLSpanElement>(null)

  useEffect(
    () =>
      film.onAfterFrame((f) => {
        const pageOpen = !!usePage.getState().page
        const live = useUI.getState().entered && f.intro > 0.75 && !pageOpen
        // ── arrival: inside the first PLATE_UNITS of the current chapter ──
        const ps = PHASE_STARTS[f.phase - 1]
        const onPlate = live && f.t >= ps - 0.02 && f.t <= ps + PLATE_UNITS
        if (onPlate) setPlate((p) => (p === f.phase ? p : f.phase))
        plateEl.current?.classList.toggle('is-in', onPlate)

        // ── teaser: inside the last TEASER_UNITS before the next chapter ──
        const next = f.phase < 5 ? f.phase + 1 : 0
        const ns = next ? PHASE_STARTS[next - 1] : Infinity
        const onTeaser = live && next > 0 && f.t >= ns - TEASER_UNITS && f.t < ns
        if (onTeaser) {
          setTeaser((p) => (p === next ? p : next))
          setTeaserInk((v) => (v === INK.has(f.phase) ? v : INK.has(f.phase)))
        }
        teaserEl.current?.classList.toggle('is-in', onTeaser)
        // the ring fills with the remaining distance (scrubbed: it is a gauge, not text)
        if (onTeaser && ringEl.current) {
          const k = clamp((f.t - (ns - TEASER_UNITS)) / TEASER_UNITS)
          ringEl.current.style.setProperty('--fill', (1 - k).toFixed(4))
        }
      }),
    [],
  )

  if (!entered) return null
  const P = PHASES[plate - 1]
  const N = PHASES[teaser - 1]
  return (
    <>
      <div ref={plateEl} className={`plate${INK.has(plate) ? ' is-ink' : ''}`} aria-live="polite" key={`plate-${plate}`}>
        <Ring size={88} className="plate-ring">
          <span className="plate-num">{roman(plate)}</span>
        </Ring>
        <div className="plate-text">
          <span className="plate-eyebrow">chapter {String(plate).padStart(2, '0')}</span>
          <h2 className="plate-title">
            <SplitChars text={P.name} delay={0.25} />
          </h2>
          <p className="plate-sub">
            <SplitWords text={P.subtitle} delay={0.9} />
          </p>
        </div>
        <span className="plate-hint" aria-hidden="true">
          <i />
          scroll
        </span>
      </div>
      <div ref={teaserEl} className={`teaser${teaserInk ? ' is-ink' : ''}`} aria-hidden="true">
        <span ref={ringEl} className="teaser-ring">
          <Ring size={54}>
            <span className="teaser-num">{roman(teaser)}</span>
          </Ring>
        </span>
        <span className="teaser-text">
          <small>next</small>
          <span>{N.name}</span>
        </span>
      </div>
    </>
  )
}
