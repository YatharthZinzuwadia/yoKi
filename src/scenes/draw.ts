// Canvas drawings used as textures in Chapters 02–05: graphite portraits, banknotes, phone
// screens, a CRT, wall writing, a Gita page. All procedural, so nothing has to be downloaded;
// any of them can be replaced by a real image later (see gl/parts/images.ts `useImage`).

import { rng } from '../engine/math'
import { SIGIL, SIGIL_SHADE } from '../ui/sigil/paths'

type Ctx = CanvasRenderingContext2D

/** Off-white paper with fibres and a soft vignette. */
export function paper(ctx: Ctx, w: number, h: number, seed = 1, tone = '#efe6d2') {
  const r = rng(seed)
  ctx.fillStyle = tone
  ctx.fillRect(0, 0, w, h)
  ctx.globalAlpha = 0.05
  for (let i = 0; i < 1400; i++) {
    ctx.strokeStyle = r() > 0.5 ? '#7a6a52' : '#ffffff'
    ctx.lineWidth = 0.6
    const x = r() * w, y = r() * h, a = r() * Math.PI
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + Math.cos(a) * 10, y + Math.sin(a) * 10)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  const g = ctx.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.75)
  g.addColorStop(0, 'rgba(0,0,0,0)')
  g.addColorStop(1, 'rgba(80,60,30,0.22)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
}

/** Graphite hatching inside the current clip path: parallel strokes at `angle`, `gap` apart. */
function hatch(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, angle: number, gap: number, alpha: number, seed: number) {
  const r = rng(seed)
  ctx.save()
  ctx.strokeStyle = `rgba(46,44,48,${alpha})`
  ctx.lineWidth = 1
  const d = Math.hypot(x1 - x0, y1 - y0)
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
  const ca = Math.cos(angle), sa = Math.sin(angle)
  for (let o = -d; o < d; o += gap) {
    const jitter = (r() - 0.5) * gap * 0.5
    ctx.beginPath()
    ctx.moveTo(cx - ca * d - sa * (o + jitter), cy - sa * d + ca * (o + jitter))
    ctx.lineTo(cx + ca * d - sa * (o + jitter), cy + sa * d + ca * (o + jitter))
    ctx.stroke()
  }
  ctx.restore()
}

/**
 * A graphite head-and-shoulders: contour, a shadow side built from two hatch layers, hair
 * mass. `s` scales it; (x, y) is the top of the head. Good enough to read as a drawing.
 */
export function graphiteBust(ctx: Ctx, x: number, y: number, s: number, seed: number, o: { hair?: 'short' | 'long' | 'bun'; light?: 1 | -1 } = {}) {
  const lightSide = o.light ?? 1
  const head = new Path2D()
  head.ellipse(x, y + 62 * s, 44 * s, 58 * s, 0, 0, Math.PI * 2)
  const body = new Path2D()
  body.moveTo(x - 30 * s, y + 112 * s)
  body.quadraticCurveTo(x - 26 * s, y + 140 * s, x - 100 * s, y + 160 * s)
  body.quadraticCurveTo(x - 128 * s, y + 175 * s, x - 132 * s, y + 260 * s)
  body.lineTo(x + 132 * s, y + 260 * s)
  body.quadraticCurveTo(x + 128 * s, y + 175 * s, x + 100 * s, y + 160 * s)
  body.quadraticCurveTo(x + 26 * s, y + 140 * s, x + 30 * s, y + 112 * s)
  body.closePath()
  // shadow side of the body and head (two crossing hatch layers)
  for (const p of [body, head]) {
    ctx.save()
    ctx.clip(p)
    ctx.beginPath()
    ctx.rect(lightSide > 0 ? x - 200 * s : x, y - 10, 200 * s, 300 * s)
    ctx.clip()
    hatch(ctx, x - 200 * s, y, x + 200 * s, y + 280 * s, 0.9, 4 * s, 0.32, seed)
    hatch(ctx, x - 200 * s, y, x + 200 * s, y + 280 * s, -0.5, 6 * s, 0.18, seed + 1)
    ctx.restore()
  }
  // a light tone over the whole body (clothes are darker than skin)
  ctx.save()
  ctx.clip(body)
  hatch(ctx, x - 200 * s, y, x + 200 * s, y + 280 * s, 1.2, 5 * s, 0.22, seed + 2)
  ctx.restore()
  // hair mass
  ctx.save()
  const hair = new Path2D()
  if (o.hair === 'long') {
    hair.ellipse(x, y + 52 * s, 52 * s, 58 * s, 0, Math.PI, Math.PI * 2)
    hair.rect(x - 52 * s, y + 52 * s, 16 * s, 90 * s)
    hair.rect(x + 36 * s, y + 52 * s, 16 * s, 90 * s)
  } else {
    hair.ellipse(x, y + 44 * s, 47 * s, 40 * s, 0, Math.PI * 1.02, Math.PI * 1.98)
    if (o.hair === 'bun') hair.ellipse(x, y + 4 * s, 20 * s, 16 * s, 0, 0, Math.PI * 2)
  }
  ctx.clip(hair)
  hatch(ctx, x - 80 * s, y - 20 * s, x + 80 * s, y + 160 * s, -0.4, 2.2 * s, 0.6, seed + 3)
  ctx.restore()
  // contours
  ctx.strokeStyle = 'rgba(40,38,42,0.85)'
  ctx.lineWidth = 1.6 * s
  ctx.stroke(head)
  ctx.stroke(body)
  // eyes, nose, mouth (simple, calm)
  ctx.lineWidth = 1.4 * s
  for (const dx of [-16, 16]) {
    ctx.beginPath()
    ctx.moveTo(x + (dx - 8) * s, y + 60 * s)
    ctx.quadraticCurveTo(x + dx * s, y + 55 * s, x + (dx + 8) * s, y + 60 * s)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(x + dx * s, y + 60 * s, 2.5 * s, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(40,38,42,0.8)'
    ctx.fill()
  }
  ctx.beginPath()
  ctx.moveTo(x - 2 * s, y + 66 * s)
  ctx.lineTo(x - 6 * s, y + 84 * s)
  ctx.lineTo(x + 3 * s, y + 86 * s)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x - 12 * s, y + 98 * s)
  ctx.quadraticCurveTo(x, y + 101 * s, x + 12 * s, y + 98 * s)
  ctx.stroke()
}

/** The sigil's engraving drawn as graphite on paper: the "hyperreal" portrait after Angel Ganev. */
export function graphiteSigil(ctx: Ctx, w: number, h: number) {
  const s = Math.min(w / 400, h / 480) * 0.92
  ctx.save()
  ctx.translate((w - 400 * s) / 2, (h - 480 * s) / 2 + 10)
  ctx.scale(s, s)
  ctx.lineCap = 'round'
  ctx.strokeStyle = 'rgba(38,36,40,0.55)'
  ctx.lineWidth = 0.8
  for (const d of SIGIL_SHADE) ctx.stroke(new Path2D(d))
  ctx.strokeStyle = 'rgba(30,28,32,0.9)'
  ctx.lineWidth = 1.4
  for (const part of ['contour', 'beard', 'moustache', 'kada', 'thread', 'capsule'] as const) for (const d of SIGIL[part]) ctx.stroke(new Path2D(d))
  ctx.restore()
}

/** An Indian banknote seen small: denomination colour, a lighter panel, a portrait oval. */
export function banknote(ctx: Ctx, w: number, h: number, base: string, value: string) {
  ctx.fillStyle = base
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = 'rgba(255,255,255,0.28)'
  ctx.fillRect(w * 0.06, h * 0.12, w * 0.5, h * 0.76)
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.ellipse(w * 0.72, h * 0.5, h * 0.26, h * 0.32, 0, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = 'rgba(0,0,0,0.55)'
  ctx.font = `bold ${h * 0.24}px serif`
  ctx.fillText(`₹${value}`, w * 0.1, h * 0.38)
  ctx.font = `${h * 0.12}px serif`
  ctx.fillText('RESERVE BANK OF INDIA', w * 0.1, h * 0.8)
}

/** A phone lock screen stacked with notifications (night mode). */
export function phoneScreen(ctx: Ctx, w: number, h: number, lines: string[], seed: number, accent = '#7fb2ff') {
  const r = rng(seed)
  const g = ctx.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, '#0b1020')
  g.addColorStop(1, '#1a1030')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#e8ecf5'
  ctx.font = `200 ${w * 0.26}px sans-serif`
  ctx.textAlign = 'center'
  ctx.fillText(`3:${String(Math.floor(r() * 50) + 10)}`, w / 2, h * 0.2)
  ctx.textAlign = 'left'
  lines.forEach((t, i) => {
    const y = h * 0.3 + i * h * 0.12
    ctx.fillStyle = 'rgba(255,255,255,0.13)'
    ctx.beginPath()
    ctx.roundRect(w * 0.06, y, w * 0.88, h * 0.1, w * 0.04)
    ctx.fill()
    ctx.fillStyle = accent
    ctx.beginPath()
    ctx.arc(w * 0.14, y + h * 0.05, w * 0.04, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#f3f3f7'
    ctx.font = `${w * 0.065}px sans-serif`
    ctx.fillText(t, w * 0.22, y + h * 0.062)
  })
}

/** Lines of writing across a surface in many hands (the voices in the ward and the pit). */
export function wallWriting(ctx: Ctx, w: number, h: number, words: string[], seed: number, color = 'rgba(30,20,20,0.85)', bg = '') {
  const r = rng(seed)
  if (bg) {
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, w, h)
  }
  const fonts = ['serif', 'sans-serif', 'monospace', 'cursive']
  for (let i = 0; i < 90; i++) {
    const t = words[Math.floor(r() * words.length)]
    const size = 14 + r() * r() * 60
    ctx.save()
    ctx.translate(r() * w, r() * h)
    ctx.rotate((r() - 0.5) * 0.5)
    ctx.globalAlpha = 0.35 + r() * 0.6
    ctx.fillStyle = color
    ctx.font = `${r() > 0.7 ? 'italic ' : ''}${size.toFixed(0)}px ${fonts[Math.floor(r() * fonts.length)]}`
    ctx.fillText(t, 0, 0)
    ctx.restore()
  }
}
