// P1-03 — the sigil's idle life: it should feel like a portrait that is quietly alive, not an
// animation. Three layers, all subtle and slow:
//   • breath: the whole figure swells 0.5% (and rises 0.6 units) on a 4.6 s cycle, anchored at
//     the base of the bust, so the shoulders move and the head barely does;
//   • the moustache: one tip at a time lifts and curls (a "twirl" without a hand), then relaxes;
//   • a blink: the upper lids drop onto the lower lids for ~0.2 s every 3.5–7 s, sometimes twice.
//
// HOW: keyframe B of each moving stroke is computed here from the generated paths (paths.ts is
// rebuilt by tools/sigil/build_sigil.py, so nothing is hard-coded by index). Both keyframes share
// their command structure, so `makeMorph` blends the numbers each frame. The eye strokes are found
// by geometry (strokes that sit inside each eye box), so a new sigil keeps blinking as long as its
// eyes stay where the measured landmarks put them.

import { clamp, smoothstep } from '../../engine/math'
import { makeMorph } from './morph'
import { SIGIL } from './paths'
import type { SigilHandle } from './Sigil'

// one number, as written in the generated paths
const NUM = /-?\d*\.?\d+(?:e[-+]?\d+)?/gi

/** Points of a stroke made only of M/L/C commands (every number is part of an x,y pair). */
function points(d: string): [number, number][] {
  const n = (d.match(NUM) ?? []).map(Number)
  const out: [number, number][] = []
  for (let i = 0; i + 1 < n.length; i += 2) out.push([n[i], n[i + 1]])
  return out
}

/** Rewrite every x,y pair of an M/L/C stroke through fn (keeps the command structure). */
function mapPoints(d: string, fn: (x: number, y: number) => [number, number]) {
  if (/[^MLC\d\s.,eE+-]/.test(d)) throw new Error('idle: only M/L/C strokes can be remapped')
  const n = (d.match(NUM) ?? []).map(Number)
  const gaps = d.split(NUM)
  let s = gaps[0]
  for (let i = 0; i + 1 < n.length; i += 2) {
    const [x, y] = fn(n[i], n[i + 1])
    s += x.toFixed(2) + gaps[i + 1] + y.toFixed(2) + gaps[i + 2]
  }
  return s
}

// ── the moustache: each tip curls up about a pivot near the corner of the mouth ─────────────
// The figure is symmetric about x = 200. A point's weight grows with its distance from the centre,
// so the roots stay put and only the tip lifts (rot1) and curls tighter at the very end (rot2).
const MID = 200
function twirl(side: -1 | 1) {
  return (x: number, y: number): [number, number] => {
    const d = (x - MID) * side
    if (d <= 0) return [x, y]
    // pivot ~22 units out from the centre line, on the moustache's lower edge
    const px = MID + side * 22, py = 187
    const a = (side * -1) * ((10 * smoothstep(20, 36, d) + 16 * smoothstep(32, 40, d)) * Math.PI) / 180
    const vx = x - px, vy = y - py
    const c = Math.cos(a), s = Math.sin(a)
    return [px + vx * c - vy * s, py + vx * s + vy * c - 0.8 * smoothstep(30, 40, d)]
  }
}

// ── the eyes: strokes wholly inside each eye box (lids, lower lid, crease, iris arc) ────────
// Boxes are wide enough for the measured landmarks of v3; the brows sit above them (y < 118).
const EYE_BOXES = [
  { x0: 148, x1: 192, y0: 118, y1: 140 },
  { x0: 208, x1: 252, y0: 118, y1: 140 },
]

interface Lid {
  i: number
  /** Blends open → closed. */
  m: (k: number) => string
}

function buildEyes() {
  const lids: Lid[] = []
  const irises: number[] = []
  for (const box of EYE_BOXES) {
    const inBox = SIGIL.contour
      .map((d, i) => ({ d, i, p: points(d) }))
      .filter(({ p }) => p.length > 1 && p.every(([x, y]) => x >= box.x0 && x <= box.x1 && y >= box.y0 && y <= box.y1))
    const arcs = inBox.filter(({ d }) => /A/i.test(d))
    const lines = inBox.filter(({ d }) => !/A/i.test(d))
    irises.push(...arcs.map(({ i }) => i))
    if (lines.length < 2) continue
    const meanY = (p: [number, number][]) => p.reduce((a, [, y]) => a + y, 0) / p.length
    // the lower lid is the lowest stroke: it stays, everything above closes onto its height
    const lower = lines.reduce((a, b) => (meanY(b.p) > meanY(a.p) ? b : a))
    const floor = meanY(lower.p)
    for (const s of lines) {
      if (s === lower) continue
      // the crease (the highest line) only follows halfway; the lid lines land on the lower lid
      const crease = meanY(s.p) < floor - 9
      const f = crease ? 0.55 : 0.12
      const closed = mapPoints(s.d, (x, y) => [x, floor + (y - floor) * f - (crease ? 0 : 0.6)])
      lids.push({ i: s.i, m: makeMorph(s.d, closed) })
    }
  }
  return { lids, irises }
}

/** Blink envelope 0 (open) → 1 (closed) → 0 over `dur` seconds; closing is quicker than opening. */
function blinkShape(t: number, dur = 0.22) {
  if (t < 0 || t > dur) return 0
  const close = dur * 0.38
  return t < close ? smoothstep(0, close, t) : 1 - smoothstep(close, dur, t)
}

/**
 * Hold the idle at fixed values (no loop) — for the `?lab=sigil` bench and screenshots.
 * blink 0..1 (1 = closed), twirlL / twirlR 0..1 (1 = tip fully curled).
 */
export function poseIdle(sig: SigilHandle, { blink = 0, twirlL = 0, twirlR = 0 }) {
  const { lids, irises } = buildEyes()
  SIGIL.moustache.forEach((d, i) => {
    const side: -1 | 1 = points(d).some(([x]) => x < MID - 5) ? -1 : 1
    sig.morph('moustache', i, makeMorph(d, mapPoints(d, twirl(side)))(side < 0 ? twirlL : twirlR))
  })
  for (const lid of lids) sig.morph('contour', lid.i, lid.m(blink))
  for (const i of irises) sig.strokeAlpha('contour', i, clamp(1 - blink * 1.6, 0, 1))
}

/**
 * Start the idle loop on a sigil. Returns `stop()`, which also puts every stroke back.
 * Reduced motion: only the blink runs (no breath, no twirl).
 */
export function startIdle(sig: SigilHandle) {
  const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  const { lids, irises } = buildEyes()
  // moustache strokes per side: left = those reaching x < MID, right = the rest
  const tips = SIGIL.moustache.map((d, i) => {
    const side: -1 | 1 = points(d).some(([x]) => x < MID - 5) ? -1 : 1
    return { i, side, m: makeMorph(d, mapPoints(d, twirl(side))) }
  })

  const t0 = performance.now() / 1000
  let nextBlink = 1.4 + Math.random() * 1.5
  let blinkAt = -10
  let double = false
  let raf = 0
  let lastTwirl = -1

  const frame = (nowMs: number) => {
    const t = nowMs / 1000 - t0
    const body = sig.body

    // breath: 4.6 s cycle, anchored at the base of the bust (x 200, y 478)
    if (body && !reduced) {
      const b = 0.5 - 0.5 * Math.cos((t * Math.PI * 2) / 4.6)
      body.setAttribute('transform', `translate(200 478) scale(${(1 + 0.005 * b).toFixed(5)}) translate(-200 -478) translate(0 ${(-0.6 * b).toFixed(3)})`)
    }

    // the twirl: a 7 s loop; the left tip curls at 1.0–3.2 s, the right at 4.5–6.7 s
    if (!reduced) {
      const loop = t % 7
      const env = (a: number) => smoothstep(a, a + 0.9, loop) * (1 - smoothstep(a + 1.4, a + 2.2, loop))
      const kL = env(1.0), kR = env(4.5)
      const key = Math.round(kL * 200) * 1000 + Math.round(kR * 200)
      if (key !== lastTwirl) {
        lastTwirl = key
        for (const tip of tips) sig.morph('moustache', tip.i, tip.m(tip.side < 0 ? kL : kR))
      }
    }

    // the blink: random spacing, one in four is a double blink
    if (t > nextBlink) {
      blinkAt = t
      double = Math.random() < 0.25
      nextBlink = t + 3.5 + Math.random() * 3.5
    }
    const bt = t - blinkAt
    const k = Math.max(blinkShape(bt), double ? blinkShape(bt - 0.34) : 0)
    if (bt < 0.7) {
      for (const lid of lids) sig.morph('contour', lid.i, lid.m(k))
      for (const i of irises) sig.strokeAlpha('contour', i, clamp(1 - k * 1.6, 0, 1))
    }
    raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)

  return () => {
    cancelAnimationFrame(raf)
    sig.body?.removeAttribute('transform')
    for (const tip of tips) sig.morph('moustache', tip.i, tip.m(0))
    for (const lid of lids) sig.morph('contour', lid.i, lid.m(0))
    for (const i of irises) sig.strokeAlpha('contour', i, 1)
  }
}
