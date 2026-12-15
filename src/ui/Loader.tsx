// The loader: a point of light traces the sigil with REAL loading progress,
// `yoKi` signs itself, then one click enters (and unlocks sound — on by default).
//
// Progress v2 (2026-12-14, "a casual user thinks it's stuck"): real progress arrives in lumps
// (assets one by one, then long silent stretches while textures upload and shaders compile), so a
// counter tied to it froze for seconds at 80, 88, 97. Now:
//  • the number is a DISPLAY value: it springs toward real progress and, while real progress
//    stalls, creeps on toward the next checkpoint (an exponential approach that never reaches
//    it, so it never lies by more than one stage and never runs backwards);
//  • a hairline under it fills with the same value, and a glint travels along it forever as a
//    CSS animation (compositor thread: it keeps moving even if a shader compile blocks JS);
//  • a short status line says what is happening, in the film's voice, and changes per stage.
// The sigil's trace follows the same display value, so line, number and drawing agree.

import { useEffect, useRef, useState } from 'react'
import { audio } from '../audio/engine'
import { film, useUI } from '../engine/director'
import { easeInOutCubic, range } from '../engine/math'
import { startScroll } from '../engine/scroll'
import { startIdle } from './sigil/idle'
import { Sigil, Wordmark, type SigilHandle, type WordmarkHandle } from './sigil/Sigil'
import { sound } from './kit'
import { usePage, type PageId } from './pages/router'

/** Doors on the start screen: read about the film or set it up before entering. */
const DOORS: [PageId, string][] = [
  ['about', 'about'],
  ['settings', 'settings'],
  ['contact', 'contact'],
]

const FIGURE = ['contour', 'beard', 'moustache'] as const

/**
 * Loading stages: real progress checkpoints (set in gl/Stage.tsx: assets fill 0–0.8, then 0.82
 * textures, 0.88 shader compile, 0.97 last frames) and what each one is called on screen.
 * `to` is the next checkpoint: the creep may approach it but never reach it.
 */
const STAGES: { to: number; say: string }[] = [
  { to: 0.8, say: 'gathering the rooms' },
  { to: 0.88, say: 'laying down the light' },
  { to: 0.97, say: 'lighting the lamps' },
  { to: 1, say: 'almost there' },
]
const stageOf = (real: number) => STAGES.find((st) => real < st.to - 1e-4) ?? STAGES[STAGES.length - 1]
/**
 * Creep pace (s): a hyperbolic approach, half way to the cap after this long, three quarters after
 * 3×, 90% after 9×. Unlike an exponential it never visibly stops, so even a long shader compile on
 * a slow machine still ticks a digit now and then.
 */
const CREEP_HALF = 5
/** How far ahead of real progress the creep may run (fraction), and how close to the cap. */
const CREEP_LEAD = 0.14
const CREEP_GAP = 0.012

export function Loader() {
  const ready = useUI((s) => s.ready)
  const muted = useUI((s) => s.muted)
  const [phase, setPhase] = useState<'loading' | 'signing' | 'waiting' | 'entering' | 'gone'>('loading')
  const sig = useRef<SigilHandle>(null)
  const word = useRef<WordmarkHandle>(null)
  // the display value 0..1 (what the number, the line and the trace show) and its velocity
  // creep runs from `from` (real progress when the stall began, at time `since`) toward the cap
  const shown = useRef({ p: 0, v: 0, creep: 0, said: STAGES[0].say, from: 0, since: 0 })
  const root = useRef<HTMLDivElement>(null)
  const num = useRef<HTMLSpanElement>(null)
  const fill = useRef<HTMLElement>(null)
  const status = useRef<HTMLSpanElement>(null)

  // one loop drives the display value, the number, the line and the sigil's trace
  useEffect(() => {
    let raf = 0
    let last = 0
    let swap = 0
    const S = shown.current
    // critically damped spring toward the target (half-life 0.35 s: lumps of progress glide in;
    // 0.2 s once ready, so the last stretch to 100 doesn't dawdle while the name signs)
    const yLoad = (4 * Math.LN2) / 0.35 / 2
    const yReady = (4 * Math.LN2) / 0.2 / 2
    const tick = (now: number) => {
      const dt = Math.min(0.1, last ? (now - last) / 1000 : 1 / 60)
      last = now
      const ui = useUI.getState()
      const real = ui.ready ? 1 : ui.progress
      const stage = stageOf(real)
      // creep: drift toward a cap just short of the next checkpoint (and not too far past real)
      // every time real progress moves, the creep restarts from there
      if (real !== S.from || !S.since) {
        S.from = real
        S.since = now
      }
      const cap = ui.ready ? 1 : Math.min(stage.to - CREEP_GAP, real + CREEP_LEAD)
      const t = (now - S.since) / 1000
      S.creep = Math.max(S.creep, real + Math.max(0, cap - real) * (t / (t + CREEP_HALF)))
      const goal = Math.max(real, S.creep)
      const y = ui.ready ? yReady : yLoad
      // spring (monotonic: the shown value never steps back, even if the spring would dip)
      const j0 = S.p - goal
      const j1 = S.v + j0 * y
      const e = Math.exp(-y * dt)
      const next = e * (j0 + j1 * dt) + goal
      S.v = e * (S.v - j1 * y * dt)
      S.p = Math.min(1, Math.max(S.p, next))
      const p = S.p

      // the number: three tabular digits, written only when it changes
      const n = Math.min(100, Math.floor(p * 100 + 1e-6)).toString().padStart(3, '0')
      if (num.current && num.current.textContent !== n) num.current.textContent = n
      // the line fills from the left (transform only)
      if (fill.current) fill.current.style.transform = `scaleX(${p.toFixed(4)})`
      // the status line: a quick blur-crossfade when the stage changes (CSS .is-swap)
      // "ready" only once the number has actually reached 100 (never "099 · ready")
      const say = ui.ready && p > 0.995 ? 'ready' : stage.say
      if (say !== S.said && status.current && !swap) {
        const el = status.current
        el.classList.add('is-swap')
        swap = window.setTimeout(() => {
          el.textContent = say
          S.said = say
          el.classList.remove('is-swap')
          swap = 0
        }, 220)
      }

      // trace the figure at the same display value
      FIGURE.forEach((part, i) => {
        const local = easeInOutCubic(range(p, i * 0.22, 0.6 + i * 0.2))
        sig.current?.set(part, { draw: local, alpha: 1, glow: 0.15 + 0.15 * Math.sin(now / 600) })
      })
      if (phase === 'loading' || phase === 'signing') raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(swap)
    }
  }, [phase])

  // P1-03 idle life (breath, moustache twirl, blink) while the sigil is on screen. It stops when
  // the click starts the zoom through the eye, so the eye is never mid-blink as we fall into it.
  const idle = phase === 'loading' || phase === 'signing' || phase === 'waiting'
  useEffect(() => {
    if (!idle || !sig.current) return
    return startIdle(sig.current)
  }, [idle])

  // once everything is compiled: sign the name, then wait for the click
  useEffect(() => {
    if (ready && phase === 'loading') setPhase('signing')
  }, [ready, phase])

  const signing = phase === 'signing'
  useEffect(() => {
    if (!signing) return
    let raf = 0
    let start = 0
    const sign = (now: number) => {
      if (!start) start = now
      const k = Math.min(1, (now - start) / 1700)
      word.current?.draw(easeInOutCubic(k))
      if (k < 1) raf = requestAnimationFrame(sign)
      else setPhase('waiting')
    }
    const delay = window.setTimeout(() => (raf = requestAnimationFrame(sign)), 450)
    return () => {
      window.clearTimeout(delay)
      cancelAnimationFrame(raf)
    }
  }, [signing])

  const enter = async () => {
    // a page open over the start screen owns clicks and keys until it closes
    if (phase !== 'waiting' || usePage.getState().page) return
    // P1-02 — "through the sigil's eye": CSS zooms the sigil around its left eye while
    // film.intro (0 → 1 over 3 s) lifts the black and settles the camera into the cave.
    // Scroll stays locked until the camera has arrived, so the take never starts mid-move.
    setPhase('entering')
    film.intro = 0
    await audio.unlock(useUI.getState().muted)
    audio.cue('enter')
    audio.cue('breath', { gain: 0.5, delay: 1.3 })
    useUI.getState().enter()
    const DUR = 3000
    let start = 0
    const step = (now: number) => {
      if (!start) start = now
      film.intro = Math.min(1, (now - start) / DUR)
      if (film.intro < 1) requestAnimationFrame(step)
      else startScroll()
    }
    requestAnimationFrame(step)
    window.setTimeout(() => setPhase('gone'), 2600)
  }

  useEffect(() => {
    if (phase !== 'waiting') return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        enter()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (phase === 'gone') return null
  return (
    <div
      ref={root}
      className={`loader is-${phase}`}
      onClick={enter}
      role="button"
      tabIndex={0}
      aria-label="Enter yoKi"
      aria-busy={phase === 'loading'}
      // the "enter" ring and word only once a click can actually enter
      data-cursor={phase === 'waiting' ? 'enter' : undefined}
    >
      <div className="loader-figure">
        <Sigil ref={sig} className="loader-sigil" stroke={2.2} />
        <Wordmark ref={word} className="loader-word" />
      </div>
      {/* the start screen speaks from ONE place (2026-12-15): the prompt, then the viewing notes,
          then the content warning, centred under the sigil. The notes used to sit alone in the
          bottom-left corner, a third cluster competing with the prompt and the doors. */}
      <div className="loader-prompt">
        <span>click anywhere to enter · sound {muted ? 'off' : 'on'}</span>
        <small>headphones · lights low · ≈ 40 min</small>
        <small>18+ · violence · gore · sexuality · psychosis · death</small>
      </div>
      {/* the start screen's doors (clicks here must not enter the film) */}
      <nav className="loader-doors" aria-label="Before you enter" onClick={(e) => e.stopPropagation()}>
        {DOORS.map(([id, label]) => (
          <button key={id} onClick={() => usePage.getState().open(id)} data-cursor={label} {...sound}>
            {label}
          </button>
        ))}
      </nav>
      {/* progress: number · a hairline with a travelling glint · what is happening (all written
          by the loop above, never by React renders) */}
      <div className="loader-progress" aria-hidden="true">
        <span ref={num} className="lp-num num">000</span>
        <span className="lp-line">
          <i ref={fill} className="lp-fill" />
          <i className="lp-glint" />
        </span>
        <span ref={status} className="lp-status">{STAGES[0].say}</span>
      </div>
    </div>
  )
}
