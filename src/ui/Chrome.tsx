// The film's quiet chrome: the wordmark top-left and four doors top-right (the memory map,
// About, Contact, Settings). Like the nav pill, it steps back while you scroll and returns when
// you rest, hover the top edge, or reach the start or end — the film always has the frame.

import { useEffect, useRef, useState } from 'react'
import { TOTAL } from '../content/film'
import { film, useUI } from '../engine/director'
import { sound, useMagnetic } from './kit'
import { usePage, type PageId } from './pages/router'

const DOORS: { id: PageId; label: string }[] = [
  { id: 'about', label: 'about' },
  { id: 'contact', label: 'contact' },
]

export function Chrome() {
  const entered = useUI((s) => s.entered)
  const open = usePage((s) => s.open)
  const page = usePage((s) => s.page)
  const [shown, setShown] = useState(true)
  const hover = useRef(false)
  const mapBtn = useMagnetic<HTMLButtonElement>(6)

  useEffect(
    () =>
      film.onAfterFrame((f) => {
        const idle = performance.now() - f.lastInput > 1400
        const edge = f.t < 0.4 || f.t > TOTAL - 1.5
        const want = hover.current || idle || edge
        setShown((s) => (s === want ? s : want))
      }),
    [],
  )
  // the top edge wakes the chrome even mid-scroll
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      hover.current = e.clientY < 90
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [])

  if (!entered) return null
  return (
    <header className={`chrome ${shown && !page ? 'is-shown' : ''}`}>
      <button className="chrome-mark" onClick={() => open('about')} data-cursor="about yoKi" aria-label="About yoKi" {...sound}>
        yo<em>K</em>i
      </button>
      <nav className="chrome-doors" aria-label="Pages">
        <button ref={mapBtn} className="chrome-map" onClick={() => open('map')} data-cursor="memory map" aria-label="Open the memory map" {...sound}>
          <span className="chrome-map-dots" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
            <i />
          </span>
          map
        </button>
        {DOORS.map((d) => (
          <button key={d.id} className="chrome-link" onClick={() => open(d.id)} data-cursor={d.label} {...sound}>
            <span data-text={d.label}>{d.label}</span>
          </button>
        ))}
        <button className="chrome-gear" onClick={() => open('settings')} data-cursor="settings" aria-label="Settings" {...sound}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="3.2" />
            <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" />
          </svg>
        </button>
      </nav>
    </header>
  )
}
