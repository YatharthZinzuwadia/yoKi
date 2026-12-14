// The page shell: a dark sheet that rises over the film with a curved leading edge that flattens
// as it arrives (after Persepolis's story curtain), the film dimmed to plum behind it, one
// universal close control (also Esc and the browser's Back). Content scrolls inside the sheet;
// the film's own scroll is held by the router while it is open.

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { audio } from '../../audio/engine'
import { sound, useMagnetic, useReveal } from '../kit'
import { usePage } from './router'

/** How long the open transition takes before the film is fully covered (ms; matches the CSS). */
const COVER_MS = 1150
/** How long the close transition runs before the page unmounts (ms; matches the CSS). */
const LEAVE_MS = 750

export function Sheet({ id, variant = '', children, label }: { id: string; variant?: string; children: ReactNode; label: string }) {
  const close = usePage((s) => s.close)
  const setCovered = usePage((s) => s.setCovered)
  const [state, setState] = useState<'enter' | 'open' | 'leave'>('enter')
  const scroller = useRef<HTMLDivElement>(null)
  const closeBtn = useMagnetic<HTMLButtonElement>(8)
  const leaving = useRef(false)

  // enter: one frame at the start pose, then the open pose (so the CSS transition runs)
  useEffect(() => {
    const prevFocus = document.activeElement as HTMLElement | null
    audio.ui('open', 0.8)
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => setState('open')))
    const cover = window.setTimeout(() => setCovered(true), COVER_MS)
    // focus moves into the page for keyboard and screen-reader users, without painting a ring
    // on the close control for everyone who opened the page with a mouse
    closeBtn.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions)
    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(cover)
      prevFocus?.focus?.({ preventScroll: true, focusVisible: false } as FocusOptions)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const leave = () => {
    if (leaving.current) return
    leaving.current = true
    audio.ui('close', 0.8)
    // the film must draw again before the sheet slides off it
    setCovered(false)
    setState('leave')
    window.setTimeout(close, LEAVE_MS)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') leave()
    }
    // other components (a chapter link inside a page) ask for the same exit through an event
    const onLeave = () => leave()
    window.addEventListener('keydown', onKey)
    window.addEventListener('yoki:leave-page', onLeave)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('yoki:leave-page', onLeave)
    }
  })

  useReveal(scroller, [id])

  return (
    <div className={`sheet sheet-${id} ${variant} is-${state}`} role="dialog" aria-modal="true" aria-label={label}>
      <div className="sheet-dim" onClick={leave} />
      <div className="sheet-panel">
        <span className="sheet-curve" aria-hidden="true" />
        <div ref={scroller} className="sheet-scroll" data-lenis-prevent>
          {children}
        </div>
      </div>
      <button ref={closeBtn} className="sheet-close" onClick={leave} data-cursor="close" aria-label="Close" onPointerEnter={sound.onPointerEnter}>
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="46" pathLength={1} />
          <path d="M38 38 L62 62 M62 38 L38 62" />
        </svg>
        <kbd>esc</kbd>
      </button>
    </div>
  )
}

/**
 * Page header: a display title that assembles and an optional lead that rises after it. The old
 * mono eyebrow above the title is gone (it repeated what the title says: a template habit), so
 * `eyebrow` is accepted but no longer drawn.
 */
export function PageHead({ title, lead }: { eyebrow?: string; title: ReactNode; lead?: string }) {
  return (
    <header className="page-head">
      <h1 className="page-title">{title}</h1>
      {lead && <p className="page-lead">{lead}</p>}
    </header>
  )
}
