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
 * Magnetic hover: the element leans toward the pointer (up to `strength` px) and settles back on
 * leave. Pure transform; off for touch screens and reduced motion.
 *
 * v2 (2026-12-14): the old version wrote the raw offset straight into `transform`, so the button
 * jumped a few px the instant the pointer crossed its edge and snapped home on leave. Now a
 * critically damped spring (frame-rate independent, no overshoot) chases the offset, so the lean
 * eases in, follows smoothly and glides home; the pull also fades in from the edge (eased by
 * distance), so entering never kicks. The loop stops once the element is home and at rest.
 */
export function useMagnetic<T extends HTMLElement>(strength = 10) {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || !matchMedia('(hover: hover) and (pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    // the rect is read ONCE on enter, not on every move: reading layout inside pointermove while
    // the film writes overlay styles every frame forces a synchronous layout per event (jank)
    // spring state [x, vx, y, vy] of the lean (px)
    const s = new Float32Array(4)
    // the element's centre AT REST and half-size, measured on enter (minus any lean it still has)
    let c: { x: number; y: number; hw: number; hh: number } | null = null
    const measure = () => {
      const r = el.getBoundingClientRect()
      c = { x: r.left + r.width / 2 - s[0], y: r.top + r.height / 2 - s[2], hw: r.width / 2, hh: r.height / 2 }
      return c
    }
    let raf = 0
    let last = 0
    // goal offset (px) the spring chases
    let gx = 0
    let gy = 0
    // ~90 ms half-life: quick enough to feel attached, soft enough to read as weight
    const y = (4 * Math.LN2) / 0.09 / 2
    const step = (i: number, goal: number, dt: number) => {
      const j0 = s[i] - goal
      const j1 = s[i + 1] + j0 * y
      const e = Math.exp(-y * dt)
      s[i] = e * (j0 + j1 * dt) + goal
      s[i + 1] = e * (s[i + 1] - j1 * y * dt)
    }
    const tick = (now: number) => {
      // the spring is exact for any step, so only a tab-switch gap is capped
      const dt = Math.min(0.25, last ? (now - last) / 1000 : 1 / 60)
      last = now
      step(0, gx, dt)
      step(2, gy, dt)
      const rest = Math.abs(s[0] - gx) < 0.02 && Math.abs(s[2] - gy) < 0.02 && Math.abs(s[1]) + Math.abs(s[3]) < 0.5
      // home and still: clear the inline transform so CSS (press scale etc.) owns it again
      if (rest && gx === 0 && gy === 0) {
        el.style.transform = ''
        raf = 0
        last = 0
        return
      }
      el.style.transform = `translate3d(${s[0].toFixed(2)}px, ${s[2].toFixed(2)}px, 0)`
      raf = rest ? 0 : requestAnimationFrame(tick)
      if (!raf) last = 0
    }
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(tick)
    }
    const enter = () => measure()
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return
      const m = c ?? measure()
      const nx = (e.clientX - m.x) / m.hw
      const ny = (e.clientY - m.y) / m.hh
      // ease the pull by distance from the centre: full near the middle, ~0 at the edge, so the
      // element never jumps when the pointer first crosses its border
      const d = Math.min(1, Math.hypot(nx, ny))
      const k = strength * (1 - d * d * d) * 0.85 + strength * 0.15 * (1 - d)
      gx = nx * k
      gy = ny * k
      wake()
    }
    const leave = () => {
      c = null
      gx = 0
      gy = 0
      wake()
    }
    el.addEventListener('pointerenter', enter)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
    return () => {
      cancelAnimationFrame(raf)
      el.style.transform = ''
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
