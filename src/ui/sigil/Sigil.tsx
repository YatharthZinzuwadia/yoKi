// The sigil and wordmark as SVG, driven imperatively (no React re-render per frame).
// Every path uses pathLength=1 so "draw progress" is just a dash offset.

import { forwardRef, useId, useImperativeHandle, useRef } from 'react'
import { SIGIL, SIGIL_SHADE, SIGIL_VIEWBOX, WORDMARK, WORDMARK_VIEWBOX, type SigilPart } from './paths'

export const PART_COLOR: Record<SigilPart, string> = {
  contour: '#ede6d6',
  kada: '#e6eef5',
  thread: '#ff8c1a',
  capsule: '#ffb35c',
  scar: '#ff4040',
  bite: '#ff2e4d',
  moustache: '#ffe2a8',
  beard: '#ede6d6',
  moon: '#bfe3e8',
}

// The kada's box in sigil units (from the generated strokes), for the P1-15 steel sheen and halo.
const KADA_BOX = (() => {
  const n = SIGIL.kada.join(' ').match(/-?\d*\.?\d+/g)?.map(Number) ?? [0, 0]
  const xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2 === 1)
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
  return { x0, x1, y0, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, r: Math.max(x1 - x0, y1 - y0) }
})()

const ORDER: SigilPart[] = ['contour', 'beard', 'moustache', 'kada', 'thread', 'capsule', 'scar', 'bite', 'moon']

export interface PartState {
  /** 0..1 how much of the stroke is drawn. */
  draw: number
  /** 0..1 glow/ignition. */
  glow: number
  /** 0..1 overall opacity. */
  alpha: number
}

export interface SigilHandle {
  set(part: SigilPart, s: Partial<PartState>): void
  /** Replace stroke i of a part (base + glow copies) — the idle morphs (moustache, eyelids). */
  morph(part: SigilPart, i: number, d: string): void
  /** Opacity of one stroke of a part (base + glow), e.g. the irises during a blink. */
  strokeAlpha(part: SigilPart, i: number, a: number): void
  /**
   * P1-15 — the kada's steel sheen: a bright band sweeps across the bangle as `k` goes 0 → 1
   * (top-left to bottom-right), at opacity `a`. And `halo`: the soft light the kada throws.
   */
  sheen(k: number, a: number): void
  halo(a: number): void
  root: SVGSVGElement | null
  /** Wrapper of every drawn layer: the idle breath scales this, so CSS transforms on the <svg> stay free. */
  body: SVGGElement | null
}

function setPaths(group: SVGGElement | null, draw: number) {
  if (!group) return
  const paths = group.querySelectorAll('path')
  const n = paths.length
  // strokes inside a part are drawn one after another
  paths.forEach((p, i) => {
    const local = Math.min(1, Math.max(0, draw * n - i))
    p.style.strokeDashoffset = String(1 - local)
  })
}

export const Sigil = forwardRef<SigilHandle, { className?: string; stroke?: number }>(function Sigil(
  { className, stroke = 2.4 },
  ref,
) {
  const root = useRef<SVGSVGElement>(null)
  const base = useRef<Partial<Record<SigilPart, SVGGElement | null>>>({})
  const glow = useRef<Partial<Record<SigilPart, SVGGElement | null>>>({})
  const state = useRef<Record<string, PartState>>({})
  // the engraving (hatch lines carrying the light on his face): it follows the contour's draw
  // and opacity, thinner and dimmer, with no glow (hundreds of paths under a blur would be slow)
  const shade = useRef<SVGGElement>(null)

  // per-instance ids: the loader and the threshold both mount a sigil, and gradient ids are global
  const uid = useId().replace(/:/g, '')
  const sheenGrad = useRef<SVGLinearGradientElement>(null)
  const sheenG = useRef<SVGGElement>(null)
  const haloEl = useRef<SVGCircleElement>(null)

  // wrapper around all layers; the idle breath transforms it (the loader's zoom owns the <svg>)
  const body = useRef<SVGGElement>(null)

  // stroke i of a part in both its layers (base stroke, blurred glow copy); null if absent
  const strokes = (part: SigilPart, i: number) =>
    [base.current[part], glow.current[part]].map((g) => g?.querySelectorAll('path')[i] ?? null)

  useImperativeHandle(ref, () => ({
    root: root.current,
    body: body.current,
    morph(part, i, d) {
      for (const p of strokes(part, i)) p?.setAttribute('d', d)
    },
    strokeAlpha(part, i, a) {
      for (const p of strokes(part, i)) if (p) p.style.opacity = a.toFixed(3)
    },
    sheen(k, a) {
      const g = sheenGrad.current, el = sheenG.current
      if (!g || !el) return
      // the band is a gradient line from (x−w, y−w) to (x+w, y+w) whose centre travels along the
      // kada's diagonal; outside the band the stroke is transparent, so only the glint shows
      const B = KADA_BOX, w = B.r * 0.5
      const x = B.x0 - w + (B.x1 - B.x0 + 2 * w) * k
      const y = B.y0 - w + (B.y1 - B.y0 + 2 * w) * k
      g.setAttribute('x1', (x - w).toFixed(1))
      g.setAttribute('y1', (y - w).toFixed(1))
      g.setAttribute('x2', (x + w).toFixed(1))
      g.setAttribute('y2', (y + w).toFixed(1))
      el.style.opacity = a.toFixed(3)
    },
    halo(a) {
      if (haloEl.current) haloEl.current.style.opacity = a.toFixed(3)
    },
    set(part, s) {
      const cur = (state.current[part] ??= { draw: 0, glow: 0, alpha: 0 })
      if (s.draw !== undefined && s.draw !== cur.draw) {
        cur.draw = s.draw
        setPaths(base.current[part] ?? null, s.draw)
        setPaths(glow.current[part] ?? null, s.draw)
        if (part === 'contour') setPaths(shade.current, s.draw)
      }
      if (s.alpha !== undefined && s.alpha !== cur.alpha) {
        cur.alpha = s.alpha
        const b = base.current[part]
        if (b) b.style.opacity = String(s.alpha)
        if (part === 'contour' && shade.current) shade.current.style.opacity = String(s.alpha * 0.62)
      }
      if (s.glow !== undefined && s.glow !== cur.glow) {
        cur.glow = s.glow
        const g = glow.current[part]
        if (g) g.style.opacity = String(s.glow * (cur.alpha || 1))
      }
    },
  }))

  const dashed = { strokeDasharray: 1, strokeDashoffset: 1 } as const
  return (
    <svg ref={root} className={className} viewBox={SIGIL_VIEWBOX} aria-hidden="true">
      <defs>
        <filter id="sigil-glow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="5" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        {/* P1-15: the steel glint (white core, cool edges, clear outside the band) */}
        <linearGradient ref={sheenGrad} id={`${uid}-sheen`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="0.38" stopColor="#cfe4ff" stopOpacity="0.35" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="1" />
          <stop offset="0.62" stopColor="#cfe4ff" stopOpacity="0.35" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        {/* the kada's light on the figure: a soft cool pool, no blur filter needed */}
        <radialGradient id={`${uid}-halo`}>
          <stop offset="0" stopColor="#e6f2ff" stopOpacity="0.55" />
          <stop offset="0.35" stopColor="#b9d6ff" stopOpacity="0.18" />
          <stop offset="1" stopColor="#b9d6ff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g ref={body}>
      <circle ref={haloEl} cx={KADA_BOX.cx} cy={KADA_BOX.cy} r={KADA_BOX.r * 2.4} fill={`url(#${uid}-halo)`} style={{ opacity: 0 }} />
      {/* the engraving plate, under every stroke */}
      <g ref={shade} style={{ opacity: 0 }} stroke={PART_COLOR.contour} strokeWidth={stroke * 0.34} fill="none" strokeLinecap="round">
        {SIGIL_SHADE.map((d, i) => (
          <path key={i} d={d} pathLength={1} style={dashed} />
        ))}
      </g>
      {ORDER.map((part) => (
        <g key={part} data-part={part}>
          <g
            ref={(el) => {
              glow.current[part] = el
            }}
            filter="url(#sigil-glow)"
            style={{ opacity: 0 }}
            stroke={PART_COLOR[part]}
            strokeWidth={stroke * 1.6}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {SIGIL[part].map((d, i) => (
              <path key={i} d={d} pathLength={1} style={dashed} />
            ))}
          </g>
          <g
            ref={(el) => {
              base.current[part] = el
            }}
            style={{ opacity: 0 }}
            stroke={part === 'contour' || part === 'beard' || part === 'moustache' ? PART_COLOR.contour : PART_COLOR[part]}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {SIGIL[part].map((d, i) => (
              <path key={i} d={d} pathLength={1} style={dashed} />
            ))}
          </g>
        </g>
      ))}
      {/* the sheen rides on top of the kada's strokes (always fully drawn; only the band is visible) */}
      <g ref={sheenG} style={{ opacity: 0 }} stroke={`url(#${uid}-sheen)`} strokeWidth={stroke * 1.25} fill="none" strokeLinecap="round" strokeLinejoin="round">
        {SIGIL.kada.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
      </g>
    </svg>
  )
})

export interface WordmarkHandle {
  draw(p: number): void
  root: SVGSVGElement | null
}

export const Wordmark = forwardRef<WordmarkHandle, { className?: string; stroke?: number; color?: string }>(
  function Wordmark({ className, stroke = 3.2, color = '#ede6d6' }, ref) {
    const root = useRef<SVGSVGElement>(null)
    const g = useRef<SVGGElement>(null)
    useImperativeHandle(ref, () => ({
      root: root.current,
      draw(p) {
        setPaths(g.current, p)
      },
    }))
    return (
      <svg ref={root} className={className} viewBox={WORDMARK_VIEWBOX} aria-label="yoKi" role="img">
        <g ref={g} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeLinejoin="round">
          {WORDMARK.map((d, i) => (
            <path key={i} d={d} pathLength={1} style={{ strokeDasharray: 1, strokeDashoffset: 1 }} />
          ))}
        </g>
      </svg>
    )
  },
)

export { ORDER as SIGIL_ORDER }
