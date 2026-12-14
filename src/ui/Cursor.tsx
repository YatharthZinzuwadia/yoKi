// The kada: a small steel ring as the pointer, which tightens to ember and names meaningful
// things (any element with data-cursor="label").
//
// v2 (2026-12-14, "the mouse feels weird"): the ring IS the system cursor now. It used to be a
// DOM ring chasing a hidden pointer with a per-frame lerp (0.22 of the gap each frame): it
// trailed 80–150 ms behind the hand, trailed more when the film dropped frames (the lerp was
// frame-rate dependent) and swam against the look-around camera. A CSS `cursor: image-set(...)`
// is drawn by the OS: zero latency, never stalls with the main thread. The two ring images
// (rest / on) live in public/cursor and are swapped by CSS (app.css, "kada cursor").
//
// What stays in JS is only the LABEL: a word that rides beside the ring on a critically damped
// spring (frame-rate independent, never overshoots) so it trails by a breath and feels attached,
// not glued. Nothing runs while the label is hidden and settled.

import { useEffect, useRef } from 'react'

/** Label offset from the hotspot (px): right of and just below the ring. */
const OFF_X = 16
const OFF_Y = 6
/** Spring half-life of the label (s): ~45 ms, a short trail that reads as weight, not lag. */
const HL = 0.045

/** Holden's critically damped spring on [x, v] at s[i], s[i+1] (same as CameraRig's). */
function spring(s: Float32Array, i: number, goal: number, dt: number) {
  const y = (4 * Math.LN2) / HL / 2
  const j0 = s[i] - goal
  const j1 = s[i + 1] + j0 * y
  const e = Math.exp(-y * dt)
  s[i] = e * (j0 + j1 * dt) + goal
  s[i + 1] = e * (s[i + 1] - j1 * y * dt)
}

export function Cursor() {
  const label = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    // touch screens and pens keep the platform's own behaviour (no cursor, no label)
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return
    document.documentElement.classList.add('has-kada')
    // pointer target (tx, ty) and the label's spring state [x, vx, y, vy]
    let tx = -100
    let ty = -100
    const s = new Float32Array([tx, 0, ty, 0])
    let raf = 0
    let last = 0
    let text = ''
    let seen = false

    // one frame of the label's spring; keeps running only while it still moves or shows
    const tick = (now: number) => {
      // the spring is exact for any step, so only a tab-switch gap is capped
      const dt = Math.min(0.25, last ? (now - last) / 1000 : 1 / 60)
      last = now
      spring(s, 0, tx, dt)
      spring(s, 2, ty, dt)
      const el = label.current
      if (el) el.style.transform = `translate3d(${(s[0] + OFF_X).toFixed(1)}px, ${(s[2] + OFF_Y).toFixed(1)}px, 0)`
      const settled = Math.abs(s[0] - tx) < 0.1 && Math.abs(s[2] - ty) < 0.1 && Math.abs(s[1]) + Math.abs(s[3]) < 1
      raf = settled && !text ? 0 : requestAnimationFrame(tick)
      if (!raf) last = 0
    }
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(tick)
    }

    // name whatever labelled element is under the pointer (fades in via .is-on in CSS)
    const show = (el: Element | null) => {
      const next = el?.closest<HTMLElement>('[data-cursor]')?.dataset.cursor ?? ''
      if (next === text) return
      text = next
      const node = label.current
      if (!node) return
      if (next) node.textContent = next
      node.classList.toggle('is-on', !!next)
      wake()
    }

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return
      tx = e.clientX
      ty = e.clientY
      // the first move places the label at the pointer instead of flying in from a corner
      if (!seen) {
        seen = true
        s[0] = tx
        s[2] = ty
      }
      show(e.target as Element | null)
      wake()
    }
    const onLeave = () => show(null)
    // things appear and vanish under a still pointer (plates, rings): re-check 4× a second.
    // elementFromPoint forces a style + layout flush, so it runs on a slow timer, never per frame
    const recheck = window.setInterval(() => seen && show(document.elementFromPoint(tx, ty)), 250)

    window.addEventListener('pointermove', onMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
    return () => {
      cancelAnimationFrame(raf)
      window.clearInterval(recheck)
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      document.documentElement.classList.remove('has-kada')
    }
  }, [])

  return <span ref={label} className="kada-label" aria-hidden="true" />
}
