// The menu (rev. 2026-12-14 evening, after the creator found the first drawer cluttered and
// static): one quiet word top-right ("menu", rolls to "close"). Opening it is a scene change, not
// a box appearing:
//  1. the film RECEDES: the canvas eases back (scale + slide left, rounded corners), so the take
//     stays visible but clearly paused behind the menu (compositor-only transform on the canvas);
//  2. a dark sheet SLIDES in from the right with a curved leading edge that flattens as it lands
//     (the same language as the page sheets' rising curve);
//  3. the five chapter names PHASE IN one after another: each rises out of a mask while a short
//     blur + skew settles (a soft distortion), 55 ms apart. Hovering a name lets its one-line
//     summary slide in under it. Exit is quicker and all at once.
// Only the five names and one quiet row of doors are on the sheet; nothing else competes.
// Behaviour: holds the film's scroll, traps Tab, Esc / scrim / button close, focus returns.

import { useEffect, useRef, type CSSProperties } from 'react'
import { create } from 'zustand'
import { PHASES, PHASE_STARTS } from '../content/film'
import { MAP_LINES } from '../content/pages'
import { useUI } from '../engine/director'
import { holdScroll, jumpTo } from '../engine/scroll'
import { roman, sound } from './kit'
import { usePage, type PageId } from './pages/router'

/** Open/closed state, shared by the trigger (in Chrome) and the drawer. */
export const useMenu = create<{ open: boolean; set: (o: boolean) => void }>((set) => ({
  open: false,
  set: (open) => set({ open }),
}))

/** The side doors, in reading order. */
const DOORS: { id: PageId; label: string }[] = [
  { id: 'map', label: 'map' },
  { id: 'about', label: 'about' },
  { id: 'contact', label: 'contact' },
  { id: 'settings', label: 'settings' },
  { id: 'finish', label: 'credits' },
]

/** The trigger: a word that rolls to "close" beside two short hairlines that fold into an ×. */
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
  const openPage = usePage((s) => s.open)
  const panel = useRef<HTMLDivElement>(null)

  // while open: hold the film, let the canvas recede (html.menu-open, CSS), move focus in;
  // on close, give focus back without painting a focus ring on a mouse user's button
  useEffect(() => {
    if (!open) return
    holdScroll('menu', true)
    document.documentElement.classList.add('menu-open')
    const prev = document.activeElement as HTMLElement | null
    // focus once the sheet has mostly landed (focusing a moving element can make it jump)
    const t = window.setTimeout(() => panel.current?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true, focusVisible: false } as FocusOptions), 380)
    return () => {
      window.clearTimeout(t)
      holdScroll('menu', false)
      document.documentElement.classList.remove('menu-open')
      prev?.focus?.({ preventScroll: true, focusVisible: false } as FocusOptions)
    }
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
      const items = [document.getElementById('menu-button'), ...panel.current.querySelectorAll<HTMLElement>('button')].filter(Boolean) as HTMLElement[]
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

  // close, then cut once the film has come forward again (the black cut reads as one move)
  const go = (i: number) => {
    set(false)
    window.setTimeout(() => jumpTo(PHASE_STARTS[i]), 420)
  }
  const door = (id: PageId) => {
    set(false)
    openPage(id)
  }

  return (
    <div id="menu-drawer" className={`drawer ${open ? 'is-open' : ''}`} aria-hidden={!open} inert={!open}>
      <div className="drawer-scrim" onClick={() => set(false)} />
      <div ref={panel} className="drawer-panel" role="dialog" aria-modal="true" aria-label="Menu">
        {/* the curved leading edge: a half-ellipse on the sheet's left that flattens as it lands */}
        <span className="drawer-curve" aria-hidden="true" />
        <nav className="drawer-body" aria-label="Chapters and pages" data-lenis-prevent>
          <ol className="drawer-chapters">
            {PHASES.map((p, i) => (
              <li key={p.id} style={{ '--i': i } as CSSProperties} className={p.index === phase ? 'is-current' : ''}>
                <button onClick={() => go(i)} data-cursor="go there" aria-current={p.index === phase ? 'step' : undefined} {...sound}>
                  <span className="drawer-num">{roman(p.index)}</span>
                  {/* the mask the name rises out of */}
                  <span className="drawer-mask">
                    <span className="drawer-name">{p.name}</span>
                  </span>
                  <span className="drawer-line">{MAP_LINES[p.index] ?? p.subtitle}</span>
                </button>
              </li>
            ))}
          </ol>
          <ul className="drawer-doors" style={{ '--i': PHASES.length } as CSSProperties}>
            {DOORS.map((d) => (
              <li key={d.id}>
                <button onClick={() => door(d.id)} data-cursor={d.label} {...sound}>
                  {d.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  )
}
