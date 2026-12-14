// The menu: one quiet "menu" control top-right that morphs into a close mark, and a LAYERED SERIF
// DRAWER from the right (2026-12-14 UX pass). Two sheets slide in one after the other (a thin
// ember under-layer leads, the ink panel follows 70 ms later and covers it), so the drawer reads
// as paper being laid down, not a box appearing. Inside: the five chapters set large in the serif
// (each with how much of it you have lived), then the side doors (memory map, about, contact,
// settings, credits) and the sound switch.
//
// Why a drawer instead of the four loose top-right doors: one place for everything, reachable on
// phones (the old text links were hidden under 820 px), and the film stays visible on the left so
// opening it never feels like leaving the take. Behaviour: holds the film's scroll while open,
// traps Tab inside, Esc / the scrim / the button close it, focus returns to the button.

import { useEffect, useRef, type CSSProperties } from 'react'
import { create } from 'zustand'
import { PHASES, PHASE_STARTS, RANGES, TOTAL } from '../content/film'
import { MAP_LINES } from '../content/pages'
import { film, useUI } from '../engine/director'
import { holdScroll, jumpTo } from '../engine/scroll'
import { Arrow, roman, sound } from './kit'
import { usePage, type PageId } from './pages/router'

/** Open/closed state, shared by the trigger (in Chrome) and the drawer. */
export const useMenu = create<{ open: boolean; set: (o: boolean) => void }>((set) => ({
  open: false,
  set: (open) => set({ open }),
}))

/** The film-time end of each chapter (for the "lived" hairline under each name). */
const PHASE_ENDS = PHASES.map((p) => RANGES.filter((r) => r.phase === p.index).at(-1)!.end)

/** The side doors, in reading order. */
const DOORS: { id: PageId; label: string; hint: string }[] = [
  { id: 'map', label: 'Memory map', hint: 'every scene, one click away' },
  { id: 'about', label: 'About', hint: 'what this is' },
  { id: 'contact', label: 'Contact', hint: 'write to me' },
  { id: 'settings', label: 'Settings', hint: 'sound, comfort, picture' },
  { id: 'finish', label: 'Credits', hint: 'the end titles' },
]

/** The morphing trigger: two hairlines that fold into an ×, and a word that rolls to "close". */
export function MenuButton() {
  const open = useMenu((s) => s.open)
  const set = useMenu((s) => s.set)
  return (
    <button
      id="menu-button"
      className={`menu-btn ${open ? 'is-open' : ''}`}
      onClick={() => set(!open)}
      aria-expanded={open}
      aria-controls="menu-drawer"
      data-cursor={open ? 'close' : 'menu'}
      {...sound}
    >
      {/* the word rolls: "menu" slides up and "close" follows from below */}
      <span className="menu-btn-word" aria-hidden="true">
        <span>menu</span>
        <span>close</span>
      </span>
      <span className="menu-btn-icon" aria-hidden="true">
        <i />
        <i />
      </span>
      <span className="sr-only">{open ? 'Close the menu' : 'Open the menu'}</span>
    </button>
  )
}

export function MenuDrawer() {
  const open = useMenu((s) => s.open)
  const set = useMenu((s) => s.set)
  const phase = useUI((s) => s.phase)
  const muted = useUI((s) => s.muted)
  const setMuted = useUI((s) => s.setMuted)
  const openPage = usePage((s) => s.open)
  const panel = useRef<HTMLDivElement>(null)
  const lived = useRef<(HTMLSpanElement | null)[]>([])
  const pct = useRef<HTMLSpanElement>(null)

  // while open: hold the film, play the UI sound, move focus in; on close, give focus back
  useEffect(() => {
    if (!open) return
    holdScroll('menu', true)
    const prev = document.activeElement as HTMLElement | null
    // focus after the panel has started moving (focusing a transformed element can jump it)
    const t = window.setTimeout(() => panel.current?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true }), 120)
    return () => {
      window.clearTimeout(t)
      holdScroll('menu', false)
      prev?.focus?.({ preventScroll: true })
    }
  }, [open])

  // the "lived" hairlines and the percentage: written once per open (film time doesn't move
  // while the scroll is held, so there is nothing to update per frame)
  useEffect(() => {
    if (!open) return
    PHASES.forEach((_, i) => {
      const k = Math.min(1, Math.max(0, (film.t - PHASE_STARTS[i]) / (PHASE_ENDS[i] - PHASE_STARTS[i])))
      lived.current[i]?.style.setProperty('--lived', k.toFixed(3))
    })
    if (pct.current) pct.current.textContent = `${String(Math.round((film.t / TOTAL) * 100)).padStart(2, '0')}%`
  }, [open])

  // Esc closes; Tab stays inside the drawer (focus trap) while it is open
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        set(false)
      }
      if (e.key !== 'Tab' || !panel.current) return
      // the trigger stays reachable too (it is the close control)
      const items = [document.getElementById('menu-button'), ...panel.current.querySelectorAll<HTMLElement>('button, a[href]')].filter(Boolean) as HTMLElement[]
      const first = items[0], last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [open, set])

  // close first, then cut: the drawer's exit and the black cut overlap instead of queueing
  const go = (i: number) => {
    set(false)
    window.setTimeout(() => jumpTo(PHASE_STARTS[i]), 180)
  }
  const door = (id: PageId) => {
    set(false)
    openPage(id)
  }

  return (
    <div id="menu-drawer" className={`drawer ${open ? 'is-open' : ''}`} aria-hidden={!open} inert={!open}>
      <div className="drawer-scrim" onClick={() => set(false)} />
      <span className="drawer-under" aria-hidden="true" />
      <div ref={panel} className="drawer-panel" role="dialog" aria-modal="true" aria-label="Menu">
        <div className="drawer-scroll" data-lenis-prevent>
          <p className="drawer-meta">
            <span>the film</span>
            <span>
              <span ref={pct} className="num">00%</span> lived
            </span>
          </p>
          <ol className="drawer-chapters">
            {PHASES.map((p, i) => (
              <li key={p.id} style={{ '--i': i } as CSSProperties} className={p.index === phase ? 'is-current' : ''}>
                <button onClick={() => go(i)} data-cursor="go there" aria-current={p.index === phase ? 'step' : undefined} {...sound}>
                  <span className="drawer-num">{roman(p.index)}</span>
                  <span className="drawer-name">{p.name}</span>
                  <span className="drawer-line">{MAP_LINES[p.index] ?? p.subtitle}</span>
                  <span
                    className="drawer-lived"
                    aria-hidden="true"
                    ref={(el) => {
                      lived.current[i] = el
                    }}
                  />
                  <Arrow className="drawer-arrow" />
                </button>
              </li>
            ))}
          </ol>
          <ul className="drawer-doors">
            {DOORS.map((d, j) => (
              <li key={d.id} style={{ '--i': PHASES.length + j } as CSSProperties}>
                <button onClick={() => door(d.id)} data-cursor={d.hint} {...sound}>
                  <span data-text={d.label}>{d.label}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="drawer-foot">
            <button className={`drawer-sound ${muted ? 'is-muted' : ''}`} onClick={() => setMuted(!muted)} aria-pressed={!muted} {...sound}>
              <span className="navpill-sound" aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
              </span>
              sound {muted ? 'off' : 'on'}
            </button>
            <span className="drawer-keys">
              <kbd>1</kbd>–<kbd>5</kbd> chapters · <kbd>m</kbd> sound · <kbd>esc</kbd> close
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
