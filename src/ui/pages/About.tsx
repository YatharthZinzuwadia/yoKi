// About: what the film is, a portrait, the five chapters (each a door into the film), how it was
// made, and the content note. Copy lives in content/pages.ts (sample text for now).

import type { CSSProperties } from 'react'
import { ABOUT, MAP_LINES } from '../../content/pages'
import { PHASES, PHASE_STARTS, RANGES } from '../../content/film'
import { useUI } from '../../engine/director'
import { jumpTo } from '../../engine/scroll'
import { Ring, SplitChars, roman, sound } from '../kit'
import { leavePage, usePage } from './router'
import { PageHead, Sheet } from './Sheet'

/** Leave the page and cut to a chapter (if the film has been entered; otherwise just close). */
export function goToChapter(i: number) {
  leavePage()
  if (useUI.getState().entered) window.setTimeout(() => jumpTo(PHASE_STARTS[i]), 200)
}

export function About() {
  const open = usePage((s) => s.open)
  return (
    <Sheet id="about" label="About yoKi">
      <div className="page">
        <PageHead eyebrow={ABOUT.eyebrow} title={<SplitChars text={ABOUT.title} delay={0.55} />} lead={ABOUT.lead} />

        <section className="about-intro">
          <figure className="about-portrait" data-reveal>
            <span className="about-portrait-arch">
              <img src={ABOUT.portrait.src} alt={ABOUT.portrait.alt} loading="lazy" decoding="async" />
            </span>
            <figcaption>{ABOUT.portrait.caption}</figcaption>
          </figure>
          <div className="about-copy">
            {ABOUT.paragraphs.map((p, i) => (
              <p key={i} data-reveal style={{ '--rd': `${i * 0.08}s` } as CSSProperties}>
                {p}
              </p>
            ))}
            <dl className="about-facts" data-reveal>
              {ABOUT.facts.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="page-section">
          <h2 className="section-title" data-reveal>
            Five chapters
          </h2>
          <ol className="chapters">
            {PHASES.map((p, i) => (
              <li key={p.id} data-reveal style={{ '--rd': `${i * 0.06}s` } as CSSProperties}>
                <button className="chapter-row" onClick={() => goToChapter(i)} data-cursor="go there" {...sound}>
                  <Ring size={58}>
                    <span className="chapter-num">{roman(p.index)}</span>
                  </Ring>
                  <span className="chapter-name">{p.name}</span>
                  <span className="chapter-line">{MAP_LINES[p.index] ?? p.subtitle}</span>
                  <span className="chapter-count">{RANGES.filter((r) => r.phase === p.index).length} scenes</span>
                  <span className="chapter-arrow" aria-hidden="true">
                    →
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </section>

        <section className="page-section">
          <h2 className="section-title" data-reveal>
            How it is made
          </h2>
          <div className="making">
            {ABOUT.making.map((m, i) => (
              <article key={m.k} className="making-card" data-reveal style={{ '--rd': `${i * 0.07}s` } as CSSProperties}>
                <span className="making-k">{String(i + 1).padStart(2, '0')} · {m.k}</span>
                <p>{m.v}</p>
              </article>
            ))}
          </div>
        </section>

        <footer className="page-foot" data-reveal>
          <p>Real feelings, changed names. The people on screen are made-up bodies; some events are folded together.</p>
          <div className="page-foot-links">
            <button className="pill" onClick={() => open('contact')} {...sound} data-cursor="contact">
              write to me
            </button>
            <button className="pill is-ghost" onClick={() => open('finish')} {...sound} data-cursor="credits">
              credits
            </button>
          </div>
        </footer>
      </div>
    </Sheet>
  )
}
