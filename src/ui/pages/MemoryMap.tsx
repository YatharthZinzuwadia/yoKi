// The memory map: an optional side door (never in the way of the five-chapter flow; it opens
// only when asked). The life as one drawn line with five places on it; the part already lived
// through is inked, visited chapters keep a mark, the current one breathes. Hover or focus a
// place to see its scenes; any chapter or scene is one click away (a cut, not a fast-forward).

import { useState, type CSSProperties } from 'react'
import { MAP_LINES } from '../../content/pages'
import { PHASES, PHASE_STARTS, RANGES, TOTAL } from '../../content/film'
import { film, useUI } from '../../engine/director'
import { flow } from '../../engine/flow'
import { jumpTo } from '../../engine/scroll'
import { Ring, SplitChars, roman, sound } from '../kit'
import { goToChapter } from './About'
import { leavePage } from './router'
import { Sheet } from './Sheet'

// the line through the five places, in a 1000×300 box (a slow wave, like a breath)
const NODES = [
  [90, 190],
  [300, 110],
  [500, 200],
  [700, 95],
  [910, 170],
] as const
const PATH = 'M 20 230 C 60 200, 70 190, 90 190 S 230 110, 300 110 S 430 200, 500 200 S 640 95, 700 95 S 850 170, 910 170 S 970 150, 985 140'

export function MemoryMap() {
  const phase = useUI((s) => s.phase)
  const entered = useUI((s) => s.entered)
  const [focus, setFocus] = useState(entered ? phase : 1)
  // how much of the life has been lived through, as a fraction of the line
  const lived = entered ? film.t / TOTAL : 0
  const scenes = RANGES.filter((r) => r.phase === focus)

  const goScene = (t: number) => {
    leavePage()
    if (useUI.getState().entered) window.setTimeout(() => jumpTo(t), 200)
  }

  return (
    <Sheet id="map" variant="is-map" label="Memory map">
      <div className="map">
        <header className="map-head">
          <span className="page-eyebrow">memory map</span>
          <h1 className="map-title">
            <SplitChars text="Go anywhere. It all happened." delay={0.5} />
          </h1>
        </header>

        <div className="map-stage">
          <svg className="map-line" viewBox="0 0 1000 300" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
            <path className="map-path-ghost" d={PATH} pathLength={1} />
            <path className="map-path" d={PATH} pathLength={1} style={{ '--lived': lived.toFixed(4) } as CSSProperties} />
          </svg>
          <ol className="map-nodes">
            {PHASES.map((p, i) => {
              const [x, y] = NODES[i]
              const cls = [p.index === phase && entered ? 'is-current' : '', flow.visited.has(p.index) ? 'is-visited' : '', p.index === focus ? 'is-focus' : ''].join(' ')
              return (
                <li key={p.id} className={`map-node ${cls}`} style={{ left: `${x / 10}%`, top: `${(y / 300) * 100}%`, '--i': i } as CSSProperties}>
                  <button
                    onClick={() => goToChapter(i)}
                    onPointerEnter={() => {
                      setFocus(p.index)
                      sound.onPointerEnter()
                    }}
                    onFocus={() => setFocus(p.index)}
                    data-cursor={`go to ${roman(p.index)}`}
                    aria-label={`Chapter ${p.index}, ${p.name}`}
                  >
                    <Ring size={64}>
                      <span className="map-num">{roman(p.index)}</span>
                    </Ring>
                    <span className="map-name">{p.name}</span>
                    {flow.visited.has(p.index) && <span className="map-seen">seen</span>}
                  </button>
                </li>
              )
            })}
          </ol>
        </div>

        <section className="map-detail" key={focus}>
          <div className="map-detail-head">
            <span className="map-detail-num">{String(focus).padStart(2, '0')}</span>
            <div>
              <h2>{PHASES[focus - 1].name}</h2>
              <p>{MAP_LINES[focus] ?? PHASES[focus - 1].subtitle}</p>
            </div>
          </div>
          <ol className="map-scenes">
            {scenes.map((s, j) => (
              <li key={s.id} style={{ '--j': j } as CSSProperties}>
                <button onClick={() => goScene(s.start)} data-cursor="go there" {...sound}>
                  <span className="map-scene-t">{String(j + 1).padStart(2, '0')}</span>
                  {s.title}
                </button>
              </li>
            ))}
          </ol>
          {!entered && <p className="map-note">Enter the film first; then any place here is one click away.</p>}
          {entered && PHASE_STARTS[focus - 1] > film.t && <p className="map-note">Not lived yet. You can still go.</p>}
        </section>
      </div>
    </Sheet>
  )
}
