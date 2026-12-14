// Settings & accessibility: sound levels, a steady camera, calm flashes, text size, quality, UI
// sounds, and the keyboard map. Every control is a native input underneath (keyboard and screen
// reader friendly) dressed in the film's rings and hairlines. Saved per browser (engine/settings.ts).

import type { CSSProperties, ReactNode } from 'react'
import { audio } from '../../audio/engine'
import { useUI } from '../../engine/director'
import { useSettings, type QualityChoice, type Settings } from '../../engine/settings'
import { SplitChars, sound } from '../kit'
import { PageHead, Sheet } from './Sheet'

/** A labelled row: title + hint on the left, the control on the right. */
function Row({ title, hint, children, i }: { title: string; hint?: string; children: ReactNode; i: number }) {
  return (
    <div className="set-row" data-reveal style={{ '--rd': `${i * 0.04}s` } as CSSProperties}>
      <div className="set-label">
        <span>{title}</span>
        {hint && <small>{hint}</small>}
      </div>
      <div className="set-control">{children}</div>
    </div>
  )
}

/** 0..1 level slider; the filled track is a CSS variable so it paints without re-layout. */
function Level({ k }: { k: 'music' | 'ambience' | 'effects' }) {
  const v = useSettings((s) => s[k])
  const set = useSettings((s) => s.set)
  return (
    <label className="slider" style={{ '--v': v } as CSSProperties}>
      <input
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={v}
        onChange={(e) => set(k, Number(e.target.value))}
        onPointerUp={() => audio.ui('toggle', 0.7)}
        aria-label={k}
      />
      <output>{Math.round(v * 100)}</output>
    </label>
  )
}

/** An on/off switch (a real checkbox). */
function Toggle({ k, label }: { k: 'steady' | 'calmFlashes' | 'uiSounds'; label: string }) {
  const v = useSettings((s) => s[k])
  const set = useSettings((s) => s.set)
  return (
    <label className={`switch ${v ? 'is-on' : ''}`} {...sound}>
      <input type="checkbox" checked={v} onChange={(e) => set(k, e.target.checked)} aria-label={label} />
      <span className="switch-track">
        <span className="switch-knob" />
      </span>
      <span className="switch-text">{v ? 'on' : 'off'}</span>
    </label>
  )
}

/** A segmented choice (radio group) with a sliding highlight. */
function Segmented<K extends keyof Settings>({ k, options, label }: { k: K; options: [Settings[K], string][]; label: string }) {
  const v = useSettings((s) => s[k])
  const set = useSettings((s) => s.set)
  const idx = Math.max(0, options.findIndex(([o]) => o === v))
  return (
    <div className="seg" role="radiogroup" aria-label={label} style={{ '--n': options.length, '--i': idx } as CSSProperties}>
      <span className="seg-glide" aria-hidden="true" />
      {options.map(([o, text]) => (
        <button key={String(o)} role="radio" aria-checked={o === v} className={o === v ? 'is-on' : ''} onClick={() => set(k, o)} {...sound}>
          {text}
        </button>
      ))}
    </div>
  )
}

const SHORTCUTS: [string, string][] = [
  ['scroll · ↓ · space', 'move through the film'],
  ['1 – 5', 'cut to a chapter'],
  ['0', 'back to the start'],
  ['m', 'sound on / off'],
  ['esc', 'close any page'],
]

export function SettingsPage() {
  const muted = useUI((s) => s.muted)
  const setMuted = useUI((s) => s.setMuted)
  const reset = useSettings((s) => s.reset)
  const tier = useUI((s) => s.quality)
  let i = 0
  return (
    <Sheet id="settings" label="Settings">
      <div className="page is-narrow">
        <PageHead eyebrow="settings · accessibility" title={<SplitChars text="Make it yours." delay={0.55} />} lead="Everything here is remembered in this browser." />

        <section className="set-group">
          <h2 className="set-title" data-reveal>
            Sound
          </h2>
          <Row title="Sound" hint="the m key does the same" i={i++}>
            <label className={`switch ${!muted ? 'is-on' : ''}`} {...sound}>
              <input type="checkbox" checked={!muted} onChange={(e) => setMuted(!e.target.checked)} aria-label="Sound" />
              <span className="switch-track">
                <span className="switch-knob" />
              </span>
              <span className="switch-text">{muted ? 'off' : 'on'}</span>
            </label>
          </Row>
          <Row title="Score" hint="the chapter music and songs" i={i++}>
            <Level k="music" />
          </Row>
          <Row title="Ambience" hint="rooms, streets, weather" i={i++}>
            <Level k="ambience" />
          </Row>
          <Row title="Effects" hint="footsteps, voices, impacts" i={i++}>
            <Level k="effects" />
          </Row>
          <Row title="Interface sounds" hint="soft ticks and chimes" i={i++}>
            <Toggle k="uiSounds" label="Interface sounds" />
          </Row>
        </section>

        <section className="set-group">
          <h2 className="set-title" data-reveal>
            Comfort
          </h2>
          <Row title="Steady camera" hint="no handheld sway, breath or footsteps anywhere" i={i++}>
            <Toggle k="steady" label="Steady camera" />
          </Row>
          <Row title="Calm flashes" hint="softens camera flashes and strobes (always under 3 a second)" i={i++}>
            <Toggle k="calmFlashes" label="Calm flashes" />
          </Row>
          <Row title="Text size" hint="lines and captions over the film" i={i++}>
            <Segmented
              k="textScale"
              label="Text size"
              options={[
                [0.9, 'small'],
                [1, 'normal'],
                [1.15, 'large'],
                [1.3, 'larger'],
              ]}
            />
          </Row>
        </section>

        <section className="set-group">
          <h2 className="set-title" data-reveal>
            Picture
          </h2>
          <Row title="Quality" hint={`auto adapts to your machine · now ${['phone', 'light', 'balanced', 'full'][tier]}`} i={i++}>
            <Segmented
              k="quality"
              label="Quality"
              options={
                [
                  ['auto', 'auto'],
                  [1, 'light'],
                  [2, 'balanced'],
                  [3, 'full'],
                ] as [QualityChoice, string][]
              }
            />
          </Row>
        </section>

        <section className="set-group">
          <h2 className="set-title" data-reveal>
            Keys
          </h2>
          <dl className="keys" data-reveal>
            {SHORTCUTS.map(([k, v]) => (
              <div key={k}>
                <dt>
                  <kbd>{k}</kbd>
                </dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </section>

        <footer className="page-foot" data-reveal>
          <button className="pill is-ghost" onClick={reset} {...sound} data-cursor="reset">
            reset to defaults
          </button>
        </footer>
      </div>
    </Sheet>
  )
}
