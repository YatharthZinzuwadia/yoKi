// The kada: a small steel ring that follows the pointer, tightens and labels
// meaningful things (any element with data-cursor="label").
//
// Perf notes (2026-12-14, the hover lag): the ring is its own compositor layer (will-change in
// CSS) and only writes a transform when it actually moved; the "what is under a still pointer"
// re-check runs on a slow timer outside the frame (document.elementFromPoint forces a style +
// layout flush, and doing that inside a frame right after the film's overlays wrote their styles
// cost a full synchronous layout every 20 frames).

import { useEffect, useRef } from 'react'

export function Cursor() {
  const ring = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (matchMedia('(pointer: coarse)').matches) return
    document.documentElement.classList.add('has-kada')
    const st = { x: innerWidth / 2, y: innerHeight / 2, tx: innerWidth / 2, ty: innerHeight / 2, vy: 0, lastY: 0, sx: 1, sy: 1 }
    let raf = 0
    // set the label and the tightened state from whatever element is under the pointer
    const show = (el: Element | null) => {
      const text = el?.closest<HTMLElement>('[data-cursor]')?.dataset.cursor ?? ''
      ring.current?.classList.toggle('is-active', !!text)
      if (label.current && label.current.textContent !== text) label.current.textContent = text
    }
    const onMove = (e: PointerEvent) => {
      st.tx = e.clientX
      st.ty = e.clientY
      show(e.target as Element | null)
    }
    const onLeave = () => ring.current?.classList.add('is-hidden')
    const onEnter = () => ring.current?.classList.remove('is-hidden')
    // things appear and vanish under a still pointer (plates, rings): re-check 4× a second
    const recheck = window.setInterval(() => show(document.elementFromPoint(st.tx, st.ty)), 250)
    const tick = () => {
      const px = st.x, py = st.y
      st.x += (st.tx - st.x) * 0.22
      st.y += (st.ty - st.y) * 0.22
      const sy = window.scrollY
      st.vy += (Math.min(40, Math.abs(sy - st.lastY)) - st.vy) * 0.15
      st.lastY = sy
      // the ring stretches along the scroll (a little motion blur, made of shape)
      const stretch = 1 + st.vy * 0.012
      const sx = 1 / Math.sqrt(stretch)
      // skip the style write when nothing visible changed (a resting ring costs nothing)
      const moved = Math.abs(st.x - px) > 0.05 || Math.abs(st.y - py) > 0.05 || Math.abs(stretch - st.sy) > 0.001
      if (moved && ring.current) {
        st.sx = sx
        st.sy = stretch
        ring.current.style.transform = `translate3d(${st.x.toFixed(1)}px, ${st.y.toFixed(1)}px, 0) scale(${sx.toFixed(3)}, ${stretch.toFixed(3)})`
      }
      raf = requestAnimationFrame(tick)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('pointerleave', onLeave)
    document.addEventListener('pointerenter', onEnter)
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      window.clearInterval(recheck)
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerleave', onLeave)
      document.removeEventListener('pointerenter', onEnter)
      document.documentElement.classList.remove('has-kada')
    }
  }, [])

  return (
    <div ref={ring} className="kada" aria-hidden="true">
      <span ref={label} className="kada-label" />
    </div>
  )
}
