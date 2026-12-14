// The film's quiet chrome: the wordmark top-left and the menu control top-right (the menu's
// layered drawer holds the chapters and every page: ui/Menu.tsx). Like the nav pill, it steps
// back while you scroll and returns when you rest, move toward the top edge, or reach the start
// or end — the film always has the frame. It always shows while the menu is open (the button is
// the close control).

import { useEffect, useRef, useState } from 'react'
import { TOTAL } from '../content/film'
import { film, useUI } from '../engine/director'
import { sound } from './kit'
import { MenuButton, useMenu } from './Menu'
import { usePage } from './pages/router'

export function Chrome() {
  const entered = useUI((s) => s.entered)
  const open = usePage((s) => s.open)
  const page = usePage((s) => s.page)
  const menu = useMenu((s) => s.open)
  const [shown, setShown] = useState(true)
  const hover = useRef(false)

  useEffect(
    () =>
      film.onAfterFrame((f) => {
        const idle = performance.now() - f.lastInput > 2400
        const edge = f.t < 0.4 || f.t > TOTAL - 1.5
        const want = hover.current || idle || edge
        // a state change only when the answer flips: no React work on ordinary frames
        setShown((s) => (s === want ? s : want))
      }),
    [],
  )
  // the top edge wakes the chrome even mid-scroll (a flag only: no layout read, no render here)
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      hover.current = e.clientY < 90
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [])

  if (!entered) return null
  return (
    <header className={`chrome ${(shown || menu) && !page ? 'is-shown' : ''} ${menu ? 'is-menu' : ''}`}>
      <button className="chrome-mark" onClick={() => open('about')} data-cursor="about yoKi" aria-label="About yoKi" {...sound}>
        yo<em>K</em>i
      </button>
      <MenuButton />
    </header>
  )
}
