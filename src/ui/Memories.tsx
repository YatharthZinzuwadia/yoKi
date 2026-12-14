// THEN / NOW: optional rings pinned to things in the film (content/pages.ts MEMORIES). A ring
// shows a slowly drifting thumbnail of the place today; clicking it opens the photograph through
// a circular iris that grows from the ring to the farthest corner (after Persepolis's
// past/present rings), with a switch between then and now. The film's scroll is held while the
// photo is open; Esc or the close ring shuts it the way it came.

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { MEMORIES, type Memory } from '../content/pages'
import { sceneRange } from '../content/film'
import { anchors, project } from '../engine/anchors'
import { film, useUI } from '../engine/director'
import { holdScroll } from '../engine/scroll'
import { audio } from '../audio/engine'
import { sound } from './kit'
import { usePage } from './pages/router'

/** Pixels below the anchor where the ring sits (anchors mark the top edge of a frame). */
const DROP = 46

export function Memories() {
  const entered = useUI((s) => s.entered)
  const els = useRef<(HTMLButtonElement | null)[]>([])
  const ranges = useRef(MEMORIES.map((m) => sceneRange(m.scene)))
  const pos = useRef({ x: 0, y: 0, z: 0 })
  const [openAt, setOpenAt] = useState<{ m: Memory; x: number; y: number } | null>(null)

  // place each ring on its anchor every frame; hide it off-screen, outside its scene or under a page
  useEffect(
    () =>
      film.onAfterFrame((f) => {
        const pageOpen = !!usePage.getState().page
        MEMORIES.forEach((m, i) => {
          const el = els.current[i]
          if (!el) return
          const r = ranges.current[i]
          const a = anchors.get(m.anchor)
          const s = !pageOpen && f.t >= r.start && f.t <= r.end && a ? project(a, pos.current) : null
          const W = window.innerWidth, H = window.innerHeight
          const on = !!s && s.x > W * 0.08 && s.x < W * 0.92 && s.y > H * 0.08 && s.y < H * 0.85
          el.classList.toggle('is-on', on)
          if (on && s) el.style.transform = `translate3d(${s.x.toFixed(1)}px, ${(s.y + DROP).toFixed(1)}px, 0)`
        })
      }),
    [],
  )

  const open = (m: Memory, el: HTMLElement) => {
    const b = el.getBoundingClientRect()
    setOpenAt({ m, x: b.left + b.width / 2, y: b.top + b.height / 2 })
  }

  if (!entered) return null
  return (
    <>
      <div className="memories" aria-label="Memories">
        {MEMORIES.map((m, i) => (
          <button
            key={m.anchor}
            ref={(el) => {
              els.current[i] = el
            }}
            className="memory-ring"
            onClick={(e) => open(m, e.currentTarget)}
            data-cursor="then / now"
            aria-label={`Open the photograph: ${m.title}`}
            {...sound}
          >
            <span className="memory-thumb" style={{ backgroundImage: `url(${m.now})` }} />
            <span className="memory-pulse" />
          </button>
        ))}
      </div>
      {openAt && <MemoryView {...openAt} onClose={() => setOpenAt(null)} />}
    </>
  )
}

/** The open photograph: an iris from the ring, then a then/now switch and the caption. */
function MemoryView({ m, x, y, onClose }: { m: Memory; x: number; y: number; onClose: () => void }) {
  const [state, setState] = useState<'enter' | 'open' | 'leave'>('enter')
  const [now, setNow] = useState(false)
  // the iris must reach the farthest corner from the ring
  const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))

  useEffect(() => {
    holdScroll('memory', true)
    audio.ui('open', 0.8)
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => setState('open')))
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') leave()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('keydown', onKey)
      holdScroll('memory', false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const leave = () => {
    audio.ui('close', 0.8)
    setState('leave')
    window.setTimeout(onClose, 800)
  }

  return (
    <div className={`memory-view is-${state}`} style={{ '--x': `${x}px`, '--y': `${y}px`, '--r': `${R}px` } as CSSProperties} role="dialog" aria-modal="true" aria-label={m.title}>
      <div className="memory-photos">
        <img className={!now ? 'is-shown' : ''} src={m.then} alt={`${m.title}, then`} />
        <img className={now ? 'is-shown' : ''} src={m.now} alt={`${m.title}, today`} />
      </div>
      <div className="memory-caption">
        <span className="memory-when">{now ? 'today' : m.when}</span>
        <h2>{m.title}</h2>
        <p>{m.text}</p>
        <div className="seg memory-switch" role="radiogroup" aria-label="Then or now" style={{ '--n': 2, '--i': now ? 1 : 0 } as CSSProperties}>
          <span className="seg-glide" aria-hidden="true" />
          <button role="radio" aria-checked={!now} className={!now ? 'is-on' : ''} onClick={() => setNow(false)} {...sound}>
            then
          </button>
          <button role="radio" aria-checked={now} className={now ? 'is-on' : ''} onClick={() => setNow(true)} {...sound}>
            now
          </button>
        </div>
      </div>
      <button className="sheet-close memory-close" onClick={leave} data-cursor="close" aria-label="Close" onPointerEnter={sound.onPointerEnter}>
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="46" pathLength={1} />
          <path d="M38 38 L62 62 M62 38 L38 62" />
        </svg>
        <kbd>esc</kbd>
      </button>
    </div>
  )
}
