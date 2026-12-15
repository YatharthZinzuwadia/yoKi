// QA ONLY (`?debug&hud`): runs the film's clock WITHOUT the 3D canvas, so every DOM layer
// (plates, statements, notes, ruler, nav, chrome, sigil thresholds) can be swept across the
// whole film in seconds instead of waiting ~20 min for software GL to compile every scene.
// tools/qa/hud-audit.mjs uses it. 3D-pinned layers (memory rings) have no anchors here, so they
// stay hidden: check those on the real canvas.

import { useEffect } from 'react'
import { film, useUI } from '../engine/director'
import { flow } from '../engine/flow'
import { tickScroll } from '../engine/scroll'

export function HudClock() {
  useEffect(() => {
    // nothing to load: the start screen goes straight to "click to enter"
    useUI.getState().setReady()
    let raf = 0
    let last = performance.now()
    // the same order as gl/Stage.tsx's Director + PostFX: scroll → clock → ritual → overlays
    const tick = (now: number) => {
      const dt = (now - last) / 1000
      last = now
      tickScroll(now)
      film.update(dt)
      flow.update()
      film.emitAfter()
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
  // a flat stand-in for the frame, so light text reads in screenshots
  return <div className="stage" style={{ background: 'linear-gradient(160deg, #2a2a30, #121216 60%, #3a3026)' }} />
}
