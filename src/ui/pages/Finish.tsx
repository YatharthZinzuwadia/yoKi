// Finish: the end of the film. Reached by itself at the very end of the take (mode 'ending'):
// the summit dissolves through an iris into a present-day photograph, one closing line, a slate
// veil, then the credits roll slowly (any wheel, touch or key hands the scroll back). Also
// reachable any time as #finish (mode 'normal': no roll, no wait). Replay cuts to the start
// without the loader (docs/06-experience-ui.md, End page).

import { useEffect, useRef, type CSSProperties } from 'react'
import { FINISH } from '../../content/pages'
import { useUI } from '../../engine/director'
import { jumpTo } from '../../engine/scroll'
import { SplitWords, sound, useMagnetic } from '../kit'
import { leavePage, usePage } from './router'
import { Sheet } from './Sheet'

/** Pixels per second of the credits roll (ending mode). */
const ROLL_SPEED = 38
/** Seconds the photograph holds alone before the roll starts. */
const ROLL_DELAY = 5.5

export function Finish() {
  const mode = usePage((s) => s.mode)
  const open = usePage((s) => s.open)
  const entered = useUI((s) => s.entered)
  const root = useRef<HTMLDivElement>(null)
  const replayBtn = useMagnetic<HTMLButtonElement>(10)

  // the credits roll: scroll the sheet slowly until the visitor takes over or it reaches the end
  useEffect(() => {
    if (mode !== 'ending') return
    const scroller = root.current?.closest('.sheet-scroll') as HTMLElement | null
    if (!scroller || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let raf = 0
    let last = 0
    let pos = scroller.scrollTop
    let stopped = false
    const start = performance.now() + ROLL_DELAY * 1000
    const tick = (now: number) => {
      if (stopped) return
      if (now > start) {
        const dt = last ? Math.min(0.05, (now - last) / 1000) : 0
        pos += ROLL_SPEED * dt
        scroller.scrollTop = pos
        if (pos >= scroller.scrollHeight - scroller.clientHeight - 1) return
      }
      last = now
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    const stop = () => {
      stopped = true
      cancelAnimationFrame(raf)
    }
    const evs = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const
    evs.forEach((e) => scroller.addEventListener(e, stop, { passive: true }))
    window.addEventListener('keydown', stop)
    return () => {
      stop()
      evs.forEach((e) => scroller.removeEventListener(e, stop))
      window.removeEventListener('keydown', stop)
    }
  }, [mode])

  const replay = () => {
    leavePage()
    if (entered) window.setTimeout(() => jumpTo(0), 250)
  }

  return (
    <Sheet id="finish" variant={mode === 'ending' ? 'is-ending' : ''} label="The end and credits">
      <div ref={root} className="finish">
        <figure className="finish-photo" aria-hidden="false">
          <img src={FINISH.photo.src} alt={FINISH.photo.alt} decoding="async" />
          <figcaption>{FINISH.photo.caption}</figcaption>
        </figure>

        <section className="finish-hero">
          <p className="finish-line">
            <SplitWords text={FINISH.closing} delay={mode === 'ending' ? 2.6 : 0.6} />
          </p>
          <span className="finish-scroll" aria-hidden="true">
            <i />
            credits
          </span>
        </section>

        <section className="finish-credits">
          <h2 className="finish-mark" data-reveal="moment">
            yo<em>K</em>i
          </h2>
          <dl>
            {FINISH.credits.map((c, i) => (
              <div key={c.role} className="credit" data-reveal="moment" style={{ '--rd': `${(i % 3) * 0.05}s` } as CSSProperties}>
                <dt>{c.role}</dt>
                {c.names.map((n) => (
                  <dd key={n}>{n}</dd>
                ))}
              </div>
            ))}
          </dl>
        </section>

        <section className="finish-actions" data-reveal>
          <button ref={replayBtn} className="pill is-solid is-big" onClick={replay} data-cursor="from the start" {...sound}>
            replay from the start
          </button>
          <div className="finish-more">
            <button className="pill" onClick={() => open('map')} data-cursor="memory map" {...sound}>
              choose a chapter
            </button>
            <button className="pill is-ghost" onClick={() => open('about')} data-cursor="about" {...sound}>
              about
            </button>
            <button className="pill is-ghost" onClick={() => open('contact')} data-cursor="contact" {...sound}>
              contact
            </button>
          </div>
          <small className="finish-note">18+ · fictionalised memoir · made with three.js, Blender and patience</small>
        </section>
      </div>
    </Sheet>
  )
}
