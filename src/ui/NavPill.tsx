// The bottom nav: a hairline progress bar while you scroll that fades into a pill when you rest
// (2.4 s), hover, or reach the very start/end.
// Hovering or focusing a chapter dot previews that chapter's name in the pill's label, so the
// dots are never mystery meat. No backdrop blur: a blur over the live WebGL canvas made the
// compositor re-blur the film every frame (the 2–5 fps lag on hover, 2026-12-14).

import { useEffect, useRef, useState } from 'react'
import { PHASES, PHASE_STARTS, RANGES, TOTAL } from '../content/film'
import { film, useUI } from '../engine/director'
import { jumpTo } from '../engine/scroll'
import { SIGIL, SIGIL_VIEWBOX } from './sigil/paths'

const PHASE_ENDS = PHASES.map((p) => RANGES.filter((r) => r.phase === p.index).at(-1)!.end)

export function NavPill() {
  const entered = useUI((s) => s.entered)
  const muted = useUI((s) => s.muted)
  const phase = useUI((s) => s.phase)
  const setMuted = useUI((s) => s.setMuted)
  const [open, setOpen] = useState(false)
  // the chapter whose dot is under the pointer / focus (null = show the current chapter)
  const [preview, setPreview] = useState<number | null>(null)
  const hover = useRef(false)
  const fills = useRef<(HTMLSpanElement | null)[]>([])
  const bar = useRef<HTMLSpanElement>(null)

  useEffect(
    () =>
      film.onAfterFrame((f) => {
        // a longer rest before it returns: less chrome blinking on and off while you watch
        const idle = performance.now() - f.lastInput > 2400
        const edge = f.t < 0.4 || f.t > TOTAL - 1.5
        const want = hover.current || idle || edge
        setOpen((o) => (o === want ? o : want))
        if (bar.current) bar.current.style.transform = `scaleX(${(f.t / TOTAL).toFixed(4)})`
        PHASES.forEach((_, i) => {
          const el = fills.current[i]
          if (!el) return
          const k = Math.min(1, Math.max(0, (f.t - PHASE_STARTS[i]) / (PHASE_ENDS[i] - PHASE_STARTS[i])))
          el.style.transform = `scaleX(${k.toFixed(3)})`
        })
      }),
    [],
  )

  if (!entered) return null
  return (
    <nav
      className={`navpill ${open ? 'is-open' : 'is-closed'}`}
      onPointerEnter={() => (hover.current = true)}
      onPointerLeave={() => (hover.current = false)}
      aria-label="Chapters"
    >
      <span className="navpill-bar" aria-hidden="true">
        <span ref={bar} />
        {PHASE_STARTS.slice(1).map((s, i) => (
          <i key={i} style={{ left: `${(s / TOTAL) * 100}%` }} />
        ))}
      </span>
      <div className="navpill-body">
        <button className="navpill-sigil" onClick={() => jumpTo(0)} data-cursor="from the start" aria-label="Back to the start">
          <svg viewBox={SIGIL_VIEWBOX}>
            {[...SIGIL.contour, ...SIGIL.beard, ...SIGIL.moustache].map((d, i) => (
              <path key={i} d={d} />
            ))}
          </svg>
        </button>
        <ol className="navpill-phases">
          {PHASES.map((p, i) => (
            <li key={p.id} className={phase === p.index ? 'is-current' : ''}>
              <button
                onClick={() => jumpTo(PHASE_STARTS[i])}
                onPointerEnter={() => setPreview(p.index)}
                // also on move: if the pill opened under a resting pointer, no enter event fires
                onPointerMove={() => setPreview(p.index)}
                onPointerLeave={() => setPreview(null)}
                onFocus={() => setPreview(p.index)}
                onBlur={() => setPreview(null)}
                aria-label={`${p.index}. ${p.name}`}
                aria-current={phase === p.index ? 'step' : undefined}
              >
                <span className="dot">
                  <span
                    ref={(el) => {
                      fills.current[i] = el
                    }}
                  />
                </span>
              </button>
            </li>
          ))}
        </ol>
        {/* the label swaps text in place and only its colour eases (no remount flicker) */}
        <span className={`navpill-name ${preview && preview !== phase ? 'is-preview' : ''}`} aria-live="off">
          <span className="num">{String(preview ?? phase).padStart(2, '0')}</span> · {(PHASES[(preview ?? phase) - 1].short ?? PHASES[(preview ?? phase) - 1].name).toLowerCase()}
        </span>
        <button
          className={`navpill-sound ${muted ? 'is-muted' : ''}`}
          onClick={() => setMuted(!muted)}
          data-cursor={muted ? 'sound on' : 'sound off'}
          aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
          aria-pressed={!muted}
        >
          <i />
          <i />
          <i />
          <i />
        </button>
      </div>
    </nav>
  )
}
