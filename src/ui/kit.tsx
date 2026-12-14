// Shared UI pieces for the chrome and the pages: split-text reveals, the kada ring motif,
// magnetic buttons, in-view reveals and the UI sound hooks. Motion is CSS-driven (transforms and
// opacity only, so it stays on the compositor); these components just set classes and indices.

import { Fragment, useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { audio } from '../audio/engine'

/**
 * Characters that assemble one by one (each rotates in from 12°, after Persepolis's titles).
 * Words stay unbroken (white-space per word), and `--i` carries each character's stagger index.
 */
export function SplitChars({ text, className = '', delay = 0 }: { text: string; className?: string; delay?: number }) {
  let i = 0
  return (
    <span className={`split-chars ${className}`} aria-label={text} role="text">
      {text.split(' ').map((w, wi) => (
        // the space sits OUTSIDE the inline-block word (inside it, it would collapse), so
        // words keep their gaps and lines wrap between words
        <Fragment key={wi}>
          {wi > 0 && ' '}
          <span className="split-word" aria-hidden="true">
            {[...w].map((ch, ci) => (
              <span key={ci} className="split-char" style={{ '--i': i++, '--d': `${delay}s` } as CSSProperties}>
                {ch}
              </span>
            ))}
          </span>
        </Fragment>
      ))}
    </span>
  )
}

/** Words that rise out of a mask, one after another (0.6 s each, 0.06 s apart). */
export function SplitWords({ text, className = '', delay = 0 }: { text: string; className?: string; delay?: number }) {
  return (
    <span className={`split-words ${className}`} aria-label={text} role="text">
      {text.split(' ').map((w, i) => (
        <Fragment key={i}>
          {i > 0 && ' '}
          <span className="split-mask" aria-hidden="true">
            <span className="split-w" style={{ '--i': i, '--d': `${delay}s` } as CSSProperties}>
              {w}
            </span>
          </span>
        </Fragment>
      ))}
    </span>
  )
}

/**
 * The kada ring: the film's one motif (the steel bangle). A thin circle that draws itself, a
 * dotted outer ring that turns slowly, and whatever sits inside (a numeral, an icon).
 */
export function Ring({ children, size = 96, className = '', progress }: { children?: ReactNode; size?: number; className?: string; progress?: number }) {
  return (
    <span className={`kring ${className}`} style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle className="kring-dots" cx="50" cy="50" r="48" pathLength={120} />
        <circle className="kring-line" cx="50" cy="50" r="42" pathLength={1} />
        {progress !== undefined && (
          <circle className="kring-progress" cx="50" cy="50" r="42" pathLength={1} style={{ strokeDashoffset: 1 - progress }} />
        )}
      </svg>
      <span className="kring-in">{children}</span>
    </span>
  )
}

/** Roman numerals for the chapter plates (I–V). */
export const roman = (n: number) => ['', 'I', 'II', 'III', 'IV', 'V'][n] ?? String(n)

/**
 * Magnetic hover: the element leans toward the pointer (up to `strength` px) and springs back on
 * leave. Pure transform; disabled on touch screens and for reduced motion.
 */
export function useMagnetic<T extends HTMLElement>(strength = 10) {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || matchMedia('(pointer: coarse), (prefers-reduced-motion: reduce)').matches) return
    // the rect is read ONCE on enter, not on every move: reading layout inside pointermove while
    // the film writes overlay styles every frame forces a synchronous layout per event (jank)
    let r: DOMRect | null = null
    let raf = 0
    let x = 0
    let y = 0
    const enter = () => {
      el.style.transform = ''
      r = el.getBoundingClientRect()
    }
    // pointer events can fire several times a frame: keep the latest and write once per frame
    const move = (e: PointerEvent) => {
      if (!r) r = el.getBoundingClientRect()
      x = (e.clientX - (r.left + r.width / 2)) / (r.width / 2)
      y = (e.clientY - (r.top + r.height / 2)) / (r.height / 2)
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0
          el.style.transform = `translate3d(${(x * strength).toFixed(2)}px, ${(y * strength).toFixed(2)}px, 0)`
        })
    }
    const leave = () => {
      cancelAnimationFrame(raf)
      raf = 0
      r = null
      el.style.transform = ''
    }
    el.addEventListener('pointerenter', enter)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
    return () => {
      cancelAnimationFrame(raf)
      el.removeEventListener('pointerenter', enter)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerleave', leave)
    }
  }, [strength])
  return ref
}

/**
 * The one arrow (an authored stroke icon instead of a unicode glyph, so it matches the rings'
 * 1.4 px line and can draw itself). `dir` turns it: east for "go there", north-east for "leaves the site".
 */
export function Arrow({ dir = 'e', className = '' }: { dir?: 'e' | 'ne'; className?: string }) {
  return (
    <svg className={`arrow arrow-${dir} ${className}`} viewBox="0 0 24 24" aria-hidden="true">
      {dir === 'e' ? <path d="M4 12h15M13 6l6 6-6 6" /> : <path d="M7 17L17 7M9 7h8v8" />}
    </svg>
  )
}

/**
 * Adds `is-in` to every `[data-reveal]` inside `root` as it scrolls into view (once), so blocks
 * rise in as the page is read. `scroller` is the element that scrolls (a page sheet).
 */
export function useReveal(root: React.RefObject<HTMLElement | null>, deps: unknown[] = []) {
  useEffect(() => {
    const el = root.current
    if (!el) return
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('is-in')
            io.unobserve(e.target)
          }
        }),
      { root: el, rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
    )
    el.querySelectorAll('[data-reveal]').forEach((n) => io.observe(n))
    return () => io.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}

/** UI sound props for a control: a random soft tick on hover, a click on press. */
export const sound = {
  onPointerEnter: () => audio.ui('hover0', 0.6),
  onClickCapture: () => audio.ui('click', 0.8),
}
