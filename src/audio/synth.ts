// Offline synthesis of every sound into Float32 buffers (done once at entry,
// so playback never costs CPU or hitches). All procedural, all original.

import { rng } from '../engine/math'

export const SR = 44100

type Mono = Float32Array
const buf = (sec: number) => new Float32Array(Math.floor(sec * SR))

function normalize(b: Mono, peak = 0.9) {
  let m = 0
  for (let i = 0; i < b.length; i++) m = Math.max(m, Math.abs(b[i]))
  if (m > 0) for (let i = 0; i < b.length; i++) b[i] *= peak / m
  return b
}

/** One-pole low-pass in place. */
function lowpass(b: Mono, hz: number) {
  const a = Math.exp((-2 * Math.PI * hz) / SR)
  let y = 0
  for (let i = 0; i < b.length; i++) b[i] = y = (1 - a) * b[i] + a * y
  return b
}
function highpass(b: Mono, hz: number) {
  const a = Math.exp((-2 * Math.PI * hz) / SR)
  let y = 0, x1 = 0
  for (let i = 0; i < b.length; i++) {
    const x = b[i]
    y = a * (y + x - x1)
    x1 = x
    b[i] = y
  }
  return b
}
/** Two-pole resonant band-pass (biquad) in place. */
function bandpass(b: Mono, hz: number, q: number) {
  const w = (2 * Math.PI * hz) / SR, al = Math.sin(w) / (2 * q), c = Math.cos(w)
  const b0 = al, b2 = -al, a0 = 1 + al, a1 = -2 * c, a2 = 1 - al
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let i = 0; i < b.length; i++) {
    const x = b[i]
    const y = (b0 * x + b2 * x2 - a1 * y1 - a2 * y2) / a0
    x2 = x1; x1 = x; y2 = y1; y1 = y
    b[i] = y
  }
  return b
}

function white(sec: number, seed = 1) {
  const r = rng(seed), b = buf(sec)
  for (let i = 0; i < b.length; i++) b[i] = r() * 2 - 1
  return b
}
function brown(sec: number, seed = 2) {
  const r = rng(seed), b = buf(sec)
  let y = 0
  for (let i = 0; i < b.length; i++) {
    y = (y + 0.02 * (r() * 2 - 1)) / 1.02
    b[i] = y * 3.5
  }
  return b
}
function pink(sec: number, seed = 3) {
  const r = rng(seed), b = buf(sec)
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0
  for (let i = 0; i < b.length; i++) {
    const w = r() * 2 - 1
    b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852
    b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898
    b[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11
    b6 = w * 0.115926
  }
  return b
}

/** Crossfade the end into the start so a loop is seamless. */
function loopify(b: Mono, fadeSec = 0.5) {
  const n = Math.floor(fadeSec * SR)
  const out = b.slice(0, b.length - n)
  for (let i = 0; i < n; i++) {
    const k = i / n
    out[i] = out[i] * k + b[b.length - n + i] * (1 - k)
  }
  return out
}


// ── beds (loops) ────────────────────────────────────────────────────────────
export function bedAir() {
  return normalize(loopify(lowpass(brown(9, 11), 420)), 0.5)
}
export function bedRoom() {
  const b = lowpass(pink(9, 12), 900)
  highpass(b, 60)
  return normalize(loopify(b), 0.35)
}
export function bedWind() {
  const b = pink(12, 13)
  // slow gusts: amplitude + band movement approximated by mixing two bandpassed copies
  const a = bandpass(b.slice(), 380, 0.7), c = bandpass(b.slice(), 900, 0.9)
  const out = buf(12)
  for (let i = 0; i < out.length; i++) {
    const t = i / SR
    const g = 0.55 + 0.45 * Math.sin(t * 0.52 + Math.sin(t * 0.21) * 2)
    out[i] = a[i] * g + c[i] * (1 - g) * 0.6
  }
  return normalize(loopify(out, 1), 0.5)
}
export function bedHum() {
  const out = buf(6)
  for (let i = 0; i < out.length; i++) {
    const t = i / SR
    out[i] = Math.sin(2 * Math.PI * 50 * t) * 0.5 + Math.sin(2 * Math.PI * 100 * t) * 0.3 + Math.sin(2 * Math.PI * 150 * t) * 0.12
  }
  const n = lowpass(white(6, 14), 3000)
  for (let i = 0; i < out.length; i++) out[i] += n[i] * 0.04
  return normalize(out, 0.3)
}
export function bedCrowd() {
  // murmur: many band-passed noise "voices" with syllabic amplitude
  const out = buf(10), r = rng(15)
  for (let v = 0; v < 14; v++) {
    const n = bandpass(pink(10, 100 + v), 300 + r() * 900, 3)
    const rate = 2.5 + r() * 3, ph = r() * 10
    for (let i = 0; i < out.length; i++) {
      const t = i / SR
      const syl = Math.max(0, Math.sin(t * rate * 6.283 + ph) * Math.sin(t * rate * 1.7 + ph * 2))
      out[i] += n[i] * syl
    }
  }
  return normalize(loopify(out, 1), 0.4)
}

/** A slow drone chord; frequencies snapped so the loop is seamless. */
export function bedDrone(freqs: number[], sec = 8, seed = 20) {
  const out = buf(sec), r = rng(seed)
  for (const f0 of freqs) {
    for (let d = -1; d <= 1; d++) {
      const f = Math.round((f0 * (1 + d * 0.0035)) * sec) / sec
      const ph = r() * 6.283
      const am = Math.round((0.06 + r() * 0.1) * sec) / sec
      for (let i = 0; i < out.length; i++) {
        const t = i / SR
        out[i] += Math.sin(2 * Math.PI * f * t + ph) * (0.6 + 0.4 * Math.sin(2 * Math.PI * am * t + ph)) * (d === 0 ? 1 : 0.5)
      }
    }
  }
  lowpass(out, 1800)
  return normalize(out, 0.5)
}

// ── one-shots ───────────────────────────────────────────────────────────────
export function drip(seed = 1) {
  const r = rng(seed), n = Math.floor(0.25 * SR), b = buf(0.25)
  const f0 = 900 + r() * 900
  let ph = 0
  for (let i = 0; i < n; i++) {
    const t = i / SR
    const f = f0 * (0.45 + 0.55 * Math.exp(-t * 40))
    ph += (2 * Math.PI * f) / SR
    b[i] = Math.sin(ph) * Math.exp(-t * 28) * (t < 0.002 ? t / 0.002 : 1)
  }
  return normalize(b, 0.7)
}
export function shutter() {
  const b = buf(0.35), n = white(0.35, 30)
  bandpass(n, 3200, 1.2)
  for (let i = 0; i < b.length; i++) {
    const t = i / SR
    const c1 = Math.exp(-t * 300), c2 = t > 0.11 ? Math.exp(-(t - 0.11) * 260) : 0
    b[i] = n[i] * (c1 + c2 * 0.8)
  }
  return normalize(b, 0.8)
}
export function flash() {
  const len = 0.9, b = buf(len)
  let ph = 0
  for (let i = 0; i < b.length; i++) {
    const t = i / SR
    const f = 1800 + 5200 * Math.min(1, t / 0.6)
    ph += (2 * Math.PI * f) / SR
    b[i] = Math.sin(ph) * 0.08 * Math.min(1, t / 0.05) * (t < 0.62 ? 1 : 0)
  }
  // the pop
  const pop = white(0.3, 31)
  lowpass(pop, 2500)
  for (let i = 0; i < pop.length; i++) {
    const j = Math.floor(0.62 * SR) + i
    if (j < b.length) b[j] += pop[i] * Math.exp(-(i / SR) * 40) * 0.9
  }
  return normalize(b, 0.8)
}
export function clap(seed = 1) {
  const n = white(0.18, 40 + seed)
  bandpass(n, 1100 + seed * 37, 1.1)
  for (let i = 0; i < n.length; i++) {
    const t = i / SR
    const multi = Math.exp(-t * 90) + (t > 0.008 ? Math.exp(-(t - 0.008) * 70) * 0.6 : 0) + (t > 0.016 ? Math.exp(-(t - 0.016) * 50) * 0.4 : 0)
    n[i] *= multi
  }
  return normalize(n, 0.8)
}
export function applause(sec = 4.5) {
  const out = buf(sec), r = rng(41)
  const claps = [0, 1, 2, 3].map((s) => clap(s))
  const count = Math.floor(sec * 140)
  for (let k = 0; k < count; k++) {
    const t = r() * sec
    const shape = Math.sin(Math.PI * Math.min(1, t / sec)) ** 0.7
    if (r() > shape) continue
    const c = claps[Math.floor(r() * 4)]
    const start = Math.floor(t * SR), g = 0.2 + r() * 0.5
    for (let i = 0; i < c.length && start + i < out.length; i++) out[start + i] += c[i] * g
  }
  lowpass(out, 6000)
  return normalize(out, 0.7)
}
export function shatter() {
  const len = 1.6, out = buf(len), r = rng(50)
  const n = white(len, 51)
  highpass(n, 1500)
  for (let i = 0; i < out.length; i++) out[i] = n[i] * Math.exp(-(i / SR) * 9) * 0.6
  for (let k = 0; k < 40; k++) {
    const t0 = Math.pow(r(), 1.8) * len * 0.9, f = 2500 + r() * 6000, a = 0.1 + r() * 0.3
    const s = Math.floor(t0 * SR)
    for (let i = 0; i < 0.12 * SR && s + i < out.length; i++) out[s + i] += Math.sin((2 * Math.PI * f * i) / SR) * Math.exp(-(i / SR) * 45) * a
  }
  return normalize(out, 0.85)
}
/** Karplus–Strong plucked string. */
export function pluck(freq: number, sec = 2.5, bright = 0.5, seed = 60) {
  const r = rng(seed), out = buf(sec)
  const period = Math.max(2, Math.round(SR / freq))
  const ring = new Float32Array(period)
  for (let i = 0; i < period; i++) ring[i] = r() * 2 - 1
  let idx = 0
  const damp = 0.996 - (1 - bright) * 0.004
  for (let i = 0; i < out.length; i++) {
    const a = ring[idx], b = ring[(idx + 1) % period]
    const v = (a + b) * 0.5 * damp
    ring[idx] = v
    out[i] = a
    idx = (idx + 1) % period
  }
  return normalize(out, 0.7)
}
export function thud(freq = 55, sec = 0.9) {
  const out = buf(sec)
  let ph = 0
  const n = lowpass(white(sec, 70), 400)
  for (let i = 0; i < out.length; i++) {
    const t = i / SR
    ph += (2 * Math.PI * freq * (1 + 1.5 * Math.exp(-t * 18))) / SR
    out[i] = Math.sin(ph) * Math.exp(-t * 5) + n[i] * Math.exp(-t * 25) * 0.8
  }
  return normalize(out, 0.95)
}
export function breath(sec = 2.6, seed = 80) {
  const n = pink(sec, seed)
  bandpass(n, 900, 0.6)
  const out = buf(sec)
  for (let i = 0; i < out.length; i++) {
    const t = i / SR
    const inhale = Math.sin(Math.PI * Math.min(1, t / (sec * 0.45))) * (t < sec * 0.45 ? 1 : 0)
    const exhale = t > sec * 0.5 ? Math.sin(Math.PI * Math.min(1, (t - sec * 0.5) / (sec * 0.5))) * 0.8 : 0
    out[i] = n[i] * (inhale + exhale)
  }
  return normalize(out, 0.6)
}
export function squeak(sec = 0.5, seed = 90) {
  const r = rng(seed), out = buf(sec)
  let ph = 0
  const f0 = 1700 + r() * 600
  for (let i = 0; i < out.length; i++) {
    const t = i / SR
    const f = f0 * (1 + 0.08 * Math.sin(t * 47) + 0.05 * Math.sin(t * 13))
    ph += (2 * Math.PI * f) / SR
    out[i] = Math.sin(ph) * Math.sin(Math.PI * (t / sec)) * (0.6 + 0.4 * Math.sin(t * 90))
  }
  return normalize(out, 0.25)
}
export function swell(sec = 3.2) {
  const out = buf(sec)
  const n = lowpass(pink(sec, 95), 1400)
  for (let i = 0; i < out.length; i++) {
    const t = i / SR
    const e = Math.sin(Math.PI * Math.min(1, t / sec)) ** 2
    out[i] = (n[i] * 0.7 + Math.sin(2 * Math.PI * 73.4 * t) * 0.25 + Math.sin(2 * Math.PI * 110 * t) * 0.15) * e
  }
  return normalize(out, 0.7)
}
export function clink(seed = 1) {
  const r = rng(200 + seed), out = buf(0.6)
  const fs = [2400 + r() * 1200, 3900 + r() * 1500, 6100 + r() * 1800]
  for (let i = 0; i < out.length; i++) {
    const t = i / SR
    out[i] = fs.reduce((s, f, k) => s + Math.sin(2 * Math.PI * f * t) * Math.exp(-t * (18 + k * 9)) / (k + 1), 0)
  }
  return normalize(out, 0.5)
}
export function heartbeat() {
  const out = buf(1.1)
  for (const [t0, g] of [[0, 1], [0.24, 0.7]] as const) {
    let ph = 0
    for (let i = 0; i < 0.25 * SR; i++) {
      const t = i / SR
      ph += (2 * Math.PI * (48 + 30 * Math.exp(-t * 30))) / SR
      out[Math.floor(t0 * SR) + i] += Math.sin(ph) * Math.exp(-t * 22) * g
    }
  }
  return normalize(out, 0.9)
}

/** A muffled shout heard through glass: a vowel-formant sawtooth with a jagged pitch contour. */
export function shout(seed = 1, sec = 0.9) {
  const r = rng(500 + seed), out = buf(sec)
  const f0 = 140 + r() * 90
  let ph = 0
  const syl = 2 + Math.floor(r() * 3)
  for (let i = 0; i < out.length; i++) {
    const t = i / SR
    const k = t / sec
    const f = f0 * (1 + 0.25 * Math.sin(k * Math.PI) + 0.06 * Math.sin(t * 31 + seed))
    ph += f / SR
    const saw = 2 * (ph - Math.floor(ph)) - 1
    const env = Math.pow(Math.max(0, Math.sin(Math.PI * ((k * syl) % 1))), 0.6) * Math.sin(Math.PI * k)
    out[i] = saw * env
  }
  const a = bandpass(out.slice(), 650 + r() * 150, 3), b = bandpass(out.slice(), 1150 + r() * 250, 4)
  for (let i = 0; i < out.length; i++) out[i] = a[i] + b[i] * 0.7
  lowpass(out, 900) // through the glass
  return normalize(out, 0.7)
}


// ── Chapters 02–05 (2026-12-09 night build) ────────────────────────────────

/** A temple bell: inharmonic partials, long ring. */
export function bell(sec = 4.5) {
  const out = buf(sec)
  const parts: [number, number, number][] = [[392, 1, 0.9], [784 * 1.01, 0.5, 1.4], [1176 * 0.98, 0.35, 2.2], [1650, 0.2, 3.1], [2390, 0.12, 4.5]]
  for (let i = 0; i < out.length; i++) {
    const t = i / SR
    let v = 0
    for (const [f, a, d] of parts) v += Math.sin(2 * Math.PI * f * t) * a * Math.exp(-t * d)
    out[i] = v * (1 - Math.exp(-t * 400))
  }
  return normalize(out, 0.6)
}
/** A club kick through a wall or on stage: a pitched-down sine thump with a click. */
export function kick(muffled = false) {
  const sec = 0.5, out = buf(sec)
  let ph = 0
  const n = white(sec, 401)
  for (let i = 0; i < out.length; i++) {
    const t = i / SR
    ph += (2 * Math.PI * (48 + 110 * Math.exp(-t * 35))) / SR
    out[i] = Math.sin(ph) * Math.exp(-t * 7) + (muffled ? 0 : n[i] * Math.exp(-t * 120) * 0.4)
  }
  if (muffled) lowpass(out, 180)
  return normalize(out, 0.95)
}
/** A phone vibrating on a hard surface: a buzzing square burst. */
export function buzz(sec = 0.7) {
  const out = buf(sec)
  for (let i = 0; i < out.length; i++) {
    const t = i / SR
    const on = (t % 0.35) < 0.22 ? 1 : 0
    out[i] = Math.sign(Math.sin(2 * Math.PI * 170 * t)) * on * (0.6 + 0.4 * Math.sin(2 * Math.PI * 23 * t))
  }
  lowpass(out, 1200)
  return normalize(out, 0.4)
}
/** A real punch: a dull low thud, a slap of skin, no movie whoosh. */
export function punch(seed = 1) {
  const sec = 0.45, out = buf(sec), r = rng(600 + seed)
  let ph = 0
  const n = white(sec, 601 + seed)
  bandpass(n, 900 + r() * 500, 1.2)
  for (let i = 0; i < out.length; i++) {
    const t = i / SR
    ph += (2 * Math.PI * (70 + 60 * Math.exp(-t * 40))) / SR
    out[i] = Math.sin(ph) * Math.exp(-t * 16) + n[i] * Math.exp(-t * 60) * 1.4
  }
  return normalize(out, 0.95)
}
/** A rolling shutter hit by a body: a metallic crash with a long rattling ring. */
export function metal(sec = 2) {
  const out = buf(sec), r = rng(700)
  const n = white(sec, 701)
  highpass(n, 600)
  const fs = Array.from({ length: 14 }, () => 300 + r() * 3500)
  for (let i = 0; i < out.length; i++) {
    const t = i / SR
    let v = n[i] * Math.exp(-t * 6) * 0.6
    for (let k = 0; k < fs.length; k++) v += Math.sin(2 * Math.PI * fs[k] * t + k) * Math.exp(-t * (2 + k * 0.6)) * 0.12
    out[i] = v * (1 + 0.5 * Math.sin(2 * Math.PI * 22 * t))
  }
  return normalize(out, 0.9)
}
/** Tinnitus: a thin high sine that slowly falls in level. */
export function tinnitus(sec = 5) {
  const out = buf(sec)
  for (let i = 0; i < out.length; i++) {
    const t = i / SR
    out[i] = Math.sin(2 * Math.PI * 7400 * t) * Math.exp(-t * 0.5) * Math.min(1, t * 20)
  }
  return normalize(out, 0.18)
}
/** Whispers: breathy formant noise in short syllables (unintelligible on purpose). */
export function whisper(seed = 1, sec = 1.6) {
  const r = rng(800 + seed), out = buf(sec)
  const n = pink(sec, 801 + seed)
  const a = bandpass(n.slice(), 1800 + r() * 900, 2.5), b = bandpass(n.slice(), 3200 + r() * 1200, 3)
  const syl = 4 + Math.floor(r() * 4)
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, k = t / sec
    out[i] = (a[i] + b[i] * 0.6) * Math.pow(Math.max(0, Math.sin(Math.PI * ((k * syl) % 1))), 1.5) * Math.sin(Math.PI * k)
  }
  return normalize(out, 0.45)
}
/** The crash: a horn, an impact, then metal and skin grinding on asphalt (3 s, then cut). */
export function crash() {
  const sec = 4.2, out = buf(sec)
  const n = white(sec, 901)
  const grind = bandpass(white(sec, 902), 2400, 0.8)
  for (let i = 0; i < out.length; i++) {
    const t = i / SR
    // horn 0–0.5 s
    const horn = t < 0.5 ? Math.sign(Math.sin(2 * Math.PI * 420 * t)) * 0.35 * Math.sin(Math.PI * (t / 0.5)) : 0
    // impact at 0.55 s
    const ti = t - 0.55
    const hit = ti > 0 ? n[i] * Math.exp(-ti * 9) * 1.2 + Math.sin(2 * Math.PI * 60 * ti) * Math.exp(-ti * 6) : 0
    // the scrape 0.7–3.7 s, high and ugly, then cut dead
    const ts = t - 0.7
    const scrape = ts > 0 && ts < 3 ? grind[i] * (0.8 + 0.4 * Math.sin(t * 61)) * (1 - ts / 4) : 0
    out[i] = horn + hit + scrape
  }
  return normalize(out, 0.95)
}
/** A single cable snapping: a sharp crack with a whipping fall in pitch. */
export function snap() {
  const sec = 0.8, out = buf(sec)
  let ph = 0
  const n = white(sec, 1001)
  highpass(n, 2000)
  for (let i = 0; i < out.length; i++) {
    const t = i / SR
    ph += (2 * Math.PI * (2200 * Math.exp(-t * 7) + 120)) / SR
    out[i] = n[i] * Math.exp(-t * 50) + Math.sin(ph) * Math.exp(-t * 6) * 0.5
  }
  return normalize(out, 0.9)
}
/** The low, private laugh (a placeholder until the creator records his own). */
export function laugh() {
  const sec = 2.6, out = buf(sec)
  let ph = 0
  const n = pink(sec, 1101)
  bandpass(n, 500, 1.5)
  for (let i = 0; i < out.length; i++) {
    const t = i / SR
    // exhale through the nose first, then three low "ha"s
    const pulses = t > 0.7 ? Math.pow(Math.max(0, Math.sin(Math.PI * ((t - 0.7) / 0.32))), 2) * Math.exp(-(t - 0.7) * 1.1) : 0
    ph += (2 * Math.PI * (98 + 8 * Math.sin(t * 4))) / SR
    const voice = (2 * (ph - Math.floor(ph / (2 * Math.PI)) * 2 * Math.PI) / (2 * Math.PI) - 1) * pulses
    out[i] = voice * 0.6 + n[i] * (t < 0.6 ? Math.sin(Math.PI * t / 0.6) * 0.7 : pulses * 0.4)
  }
  lowpass(out, 1400)
  return normalize(out, 0.6)
}
/** A wide, warm major chord (the clearing): slow attack, long tail. */
export function chord(freqs: number[] = [146.83, 185, 220, 293.66, 369.99], sec = 7) {
  const out = buf(sec)
  for (let i = 0; i < out.length; i++) {
    const t = i / SR
    const env = Math.min(1, t / 1.6) * Math.exp(-Math.max(0, t - 2) * 0.5)
    let v = 0
    for (let k = 0; k < freqs.length; k++) v += Math.sin(2 * Math.PI * freqs[k] * t * (1 + 0.002 * Math.sin(t * (0.7 + k)))) / (k + 1.5)
    out[i] = v * env
  }
  return normalize(out, 0.55)
}
/** A heavy body falling somewhere below (the cut threads): low thud, a little debris. */
export function bodyFall() {
  const t = thud(42, 1.4)
  const n = lowpass(white(1.4, 1201), 700)
  for (let i = 0; i < t.length; i++) t[i] += n[i] * Math.exp(-(i / SR) * 5) * 0.3
  lowpass(t, 500)
  return normalize(t, 0.7)
}
/** A crow, once. */
export function crow() {
  const sec = 0.9, out = buf(sec)
  let ph = 0
  for (let c = 0; c < 2; c++) {
    const t0 = c * 0.42
    for (let i = 0; i < 0.3 * SR; i++) {
      const t = i / SR
      ph += (2 * Math.PI * (620 - t * 500)) / SR
      const saw = Math.sin(ph) + 0.6 * Math.sin(ph * 2.1) + 0.4 * Math.sin(ph * 3.3)
      out[Math.floor(t0 * SR) + i] += saw * Math.sin(Math.PI * t / 0.3)
    }
  }
  bandpass(out, 1100, 1.2)
  return normalize(out, 0.5)
}
/** Flies: a cloud of thin, wobbling buzzes (a bed). */
export function bedFlies() {
  const sec = 6, out = buf(sec), r = rng(1301)
  const fs = Array.from({ length: 7 }, () => 180 + r() * 160)
  for (let i = 0; i < out.length; i++) {
    const t = i / SR
    let v = 0
    for (let k = 0; k < fs.length; k++) v += Math.sin(2 * Math.PI * fs[k] * t + 3 * Math.sin(t * (2 + k))) * (0.5 + 0.5 * Math.sin(t * (0.7 + k * 0.3) + k))
    out[i] = v
  }
  return loopify(normalize(out, 0.35))
}
/** A club heard from inside: four-on-the-floor kick, offbeat hats, a sub bass (a bed). */
export function bedClub() {
  const sec = 4, out = buf(sec), bpm = 120, beat = 60 / bpm
  const k = kick(false), h = highpass(white(0.05, 1401), 6000)
  for (let b = 0; b < sec / beat; b++) {
    const s = Math.floor(b * beat * SR)
    for (let i = 0; i < k.length && s + i < out.length; i++) out[s + i] += k[i] * 0.8
    const sh = Math.floor((b + 0.5) * beat * SR)
    for (let i = 0; i < h.length && sh + i < out.length; i++) out[sh + i] += h[i] * Math.exp(-(i / SR) * 80) * 0.3
  }
  for (let i = 0; i < out.length; i++) out[i] += Math.sin(2 * Math.PI * 55 * (i / SR)) * 0.25 * (0.5 + 0.5 * Math.sin(2 * Math.PI * (i / SR) / beat))
  return normalize(out, 0.8)
}
/** The fluorescent hum of a ward (a bed). */
export function bedFluoro() {
  const sec = 4, out = buf(sec)
  const n = white(sec, 1501)
  highpass(n, 3000)
  for (let i = 0; i < out.length; i++) {
    const t = i / SR
    out[i] = Math.sin(2 * Math.PI * 100 * t) * 0.5 + Math.sin(2 * Math.PI * 200 * t) * 0.25 + n[i] * 0.03 * (1 + Math.sin(t * 9))
  }
  return loopify(normalize(out, 0.4))
}

// ── Chapter 01 sound pass (P1-16, 2026-12-10) ─────────────────────────────

/** Steam: a soft, wide hiss that never quite settles (the bathroom; a bed). */
export function bedSteam() {
  const sec = 6, n = white(sec, 1701)
  highpass(n, 2500)
  lowpass(n, 9000)
  for (let i = 0; i < n.length; i++) {
    const t = i / SR
    n[i] *= 0.6 + 0.25 * Math.sin((2 * Math.PI * t) / 3) + 0.15 * Math.sin((2 * Math.PI * t) / 2 + 1)
  }
  return normalize(loopify(n, 0.8), 0.3)
}

/** Dry paper or a brittle leaf of rock-dust: a cluster of tiny crackles (near the cave art). */
export function rustle(seed = 1, sec = 0.9) {
  const r = rng(1800 + seed), out = buf(sec)
  const n = white(sec, 1801 + seed)
  bandpass(n, 2600 + r() * 1400, 0.9)
  // 30–50 crackle grains under a soft swell
  const grains = 30 + Math.floor(r() * 20)
  for (let g = 0; g < grains; g++) {
    const t0 = r() * sec * 0.85, len = 0.004 + r() * 0.02, a = 0.3 + r() * 0.7
    const s0 = Math.floor(t0 * SR)
    for (let i = 0; i < len * SR && s0 + i < out.length; i++) out[s0 + i] += n[s0 + i] * a * Math.exp(-(i / SR) * 260)
  }
  for (let i = 0; i < out.length; i++) out[i] += n[i] * 0.08 * Math.sin((Math.PI * i) / out.length)
  return normalize(out, 0.5)
}

/**
 * One photographer's camera: each body has its own shutter (pitch, the gap between the two
 * curtain clicks, a little mirror slap) so the gallery reads as many people, not one sample.
 */
export function shutterOf(seed = 1) {
  const r = rng(1900 + seed), sec = 0.4, out = buf(sec)
  const n = white(sec, 1901 + seed)
  bandpass(n, 2400 + r() * 2200, 1 + r() * 0.8)
  const gap = 0.06 + r() * 0.08, slap = r() * 0.6
  let ph = 0
  for (let i = 0; i < out.length; i++) {
    const t = i / SR
    const c1 = Math.exp(-t * 320), c2 = t > gap ? Math.exp(-(t - gap) * 280) * 0.85 : 0
    ph += (2 * Math.PI * (180 + 60 * r())) / SR
    out[i] = n[i] * (c1 + c2) + Math.sin(ph) * Math.exp(-t * 60) * slap * 0.4
  }
  return normalize(out, 0.8)
}

/** The almirah's glass doors and metal rattling after a hit: a buzz of tiny impacts, dying away. */
export function rattle(sec = 1.2) {
  const r = rng(2001), out = buf(sec)
  const fs = [1900, 2700, 3400, 5200]
  for (let k = 0; k < 26; k++) {
    const t0 = Math.pow(r(), 1.6) * sec * 0.8, f = fs[k % fs.length] * (0.94 + r() * 0.12)
    const a = (0.2 + r() * 0.8) * Math.exp(-t0 * 3)
    const s0 = Math.floor(t0 * SR)
    for (let i = 0; i < 0.05 * SR && s0 + i < out.length; i++) out[s0 + i] += Math.sin((2 * Math.PI * f * i) / SR) * Math.exp(-(i / SR) * 90) * a
  }
  const n = bandpass(white(sec, 2002), 700, 1.2)
  for (let i = 0; i < out.length; i++) out[i] += n[i] * Math.exp(-(i / SR) * 14) * 0.5
  return normalize(out, 0.6)
}

/**
 * The paranoid eye motif: a wet lid-click, then three glassy notes a semitone apart that
 * hang, out of tune with each other (the gaze, made audible). Each wave plays it a step higher.
 */
export function eyes(step = 0) {
  const sec = 2.4, out = buf(sec)
  // the lid: a soft wet click
  const n = bandpass(white(0.06, 2100 + step), 1200, 2)
  for (let i = 0; i < n.length; i++) out[i] += n[i] * Math.exp(-(i / SR) * 120) * 0.9
  // the motif: E5 · F5 · E5+ (a little sharp), a semitone higher per wave
  const base = 659.25 * Math.pow(2, step / 12)
  const notes: [t0: number, f: number][] = [[0.05, base], [0.22, base * 1.0595], [0.39, base * 1.012]]
  for (const [t0, f] of notes) {
    const s0 = Math.floor(t0 * SR)
    for (let i = 0; s0 + i < out.length; i++) {
      const t = i / SR
      const vib = 1 + 0.004 * Math.sin(2 * Math.PI * 5.5 * t)
      out[s0 + i] += (Math.sin(2 * Math.PI * f * vib * t) + 0.3 * Math.sin(2 * Math.PI * f * 2.01 * t)) * Math.min(1, t / 0.02) * Math.exp(-t * 1.6) * 0.3
    }
  }
  return normalize(out, 0.45)
}

/** Her voice through the glass: higher, softer, pleading, the pitch falling at each phrase end. */
export function plead(seed = 1, sec = 1.1) {
  const r = rng(2200 + seed), out = buf(sec)
  const f0 = 230 + r() * 50
  let ph = 0
  const syl = 3 + Math.floor(r() * 3)
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, k = t / sec
    const f = f0 * (1.08 - 0.22 * k + 0.05 * Math.sin(t * 23 + seed))
    ph += f / SR
    const saw = 2 * (ph - Math.floor(ph)) - 1
    const env = Math.pow(Math.max(0, Math.sin(Math.PI * ((k * syl) % 1))), 0.9) * Math.sin(Math.PI * k)
    out[i] = saw * env
  }
  const a = bandpass(out.slice(), 820 + r() * 120, 3.5), b = bandpass(out.slice(), 1500 + r() * 300, 4.5)
  for (let i = 0; i < out.length; i++) out[i] = a[i] + b[i] * 0.6
  lowpass(out, 1100) // through the glass
  return normalize(out, 0.55)
}

/**
 * The kada's chime (the Chapter 01 threshold): a struck steel ring. Partials follow a free
 * ring/bar (1 : 2.76 : 5.40 : 8.93), slightly detuned pairs so it shimmers as it decays.
 */
export function chime(sec = 5) {
  const out = buf(sec)
  const f0 = 523.25
  const parts: [ratio: number, amp: number, decay: number][] = [[1, 1, 0.9], [2.76, 0.55, 1.5], [5.4, 0.3, 2.4], [8.93, 0.16, 3.6]]
  for (let i = 0; i < out.length; i++) {
    const t = i / SR
    let v = 0
    for (const [m, a, d] of parts) v += (Math.sin(2 * Math.PI * f0 * m * t) + Math.sin(2 * Math.PI * f0 * m * 1.0021 * t)) * 0.5 * a * Math.exp(-t * d)
    out[i] = v * (1 - Math.exp(-t * 900))
  }
  return normalize(out, 0.5)
}

// ── the ghodiyu (P1-21) ─────────────────────────────────────────────────────────────────
/** A handful of small brass bells (ghughra) shaken once: many tiny high partials, scattered. */
export function ghughra(seed = 1) {
  const r = rng(1500 + seed), out = buf(1.1)
  for (let n = 0; n < 16; n++) {
    const t0 = r() * 0.34, f = 3100 + r() * 2600, g = 0.4 + r() * 0.6
    for (let i = 0; i < 0.5 * SR; i++) {
      const t = i / SR, k = Math.floor(t0 * SR) + i
      if (k < out.length) out[k] += (Math.sin(2 * Math.PI * f * t) + 0.5 * Math.sin(2 * Math.PI * f * 1.51 * t)) * Math.exp(-t * 17) * g
    }
  }
  return normalize(out, 0.45)
}
/** Wood and rope taking a weight: a slow train of stick-slip ticks through a wooden body. */
export function creak(seed = 1) {
  const r = rng(1600 + seed), out = buf(0.9)
  let t = 0.03
  while (t < 0.7) {
    const i0 = Math.floor(t * SR)
    for (let i = 0; i < 260; i++) if (i0 + i < out.length) out[i0 + i] += (r() * 2 - 1) * Math.exp(-i / 50) * Math.sin(Math.PI * Math.min(1, t / 0.7))
    t += 0.012 + 0.02 * Math.abs(Math.sin(t * 9 + seed))
  }
  const a = bandpass(out.slice(), 420, 6), b = bandpass(out, 980, 7)
  for (let i = 0; i < a.length; i++) a[i] += b[i] * 0.6
  return normalize(a, 0.5)
}
/** A CRT switching on (degauss thump and the 15.6 kHz whine, folded lower) or off (a falling zip). */
export function crt(on = true) {
  const out = buf(1.4), n = white(1.4, 1701)
  let ph = 0
  for (let i = 0; i < out.length; i++) {
    const t = i / SR
    ph += (2 * Math.PI * (on ? 9800 * (1 - Math.exp(-t * 9)) : 5200 * Math.exp(-t * 7))) / SR
    out[i] = Math.sin(ph) * 0.1 * (on ? Math.exp(-t * 2) : Math.exp(-t * 5)) + Math.sin(2 * Math.PI * 50 * t) * Math.exp(-t * 9) * (on ? 0.9 : 0.3) + n[i] * Math.exp(-t * 40) * 0.5
  }
  return normalize(out, 0.5)
}
/** A steel plate hits stone, then rolls on its rim faster and faster until it lies still. */
export function thali() {
  const sec = 3.4, out = buf(sec), fs = [820, 1310, 2140, 3380, 4720]
  const ring = (t0: number, g: number, d: number) => {
    const i0 = Math.floor(t0 * SR)
    for (let i = 0; i < 0.9 * SR && i0 + i < out.length; i++) {
      const t = i / SR
      out[i0 + i] += fs.reduce((s, f, k) => s + Math.sin(2 * Math.PI * f * t + k) * Math.exp(-t * d * (1 + k * 0.4)) / (1 + k * 0.5), 0) * g
    }
  }
  ring(0, 1, 5)
  let t = 0.3, gap = 0.24
  while (t < 3.1) {
    ring(t, 0.34 * (1 - t / 3.6), 14)
    t += gap
    gap = Math.max(0.028, gap * 0.9)
  }
  return normalize(out, 0.8)
}
/** An open hand on a cheek. */
export function slap() {
  const out = white(0.35, 1801)
  highpass(out, 500)
  for (let i = 0; i < out.length; i++) out[i] *= Math.exp(-(i / SR) * 55)
  return normalize(out, 0.75)
}
/** A police siren winding up and down, heard from a street away (square-ish wail, soft top). */
export function siren(sec = 5) {
  const out = buf(sec)
  let ph = 0
  for (let i = 0; i < out.length; i++) {
    const t = i / SR
    // the wail: up and down every 1.7 s, starting low as it winds up
    const f = 620 + 640 * (0.5 - 0.5 * Math.cos((2 * Math.PI * t) / 1.7)) * Math.min(1, t / 0.8)
    ph += (2 * Math.PI * f) / SR
    out[i] = Math.tanh(2.2 * Math.sin(ph)) * Math.min(1, t * 4) * Math.min(1, (sec - t) * 2)
  }
  lowpass(out, 3200)
  return normalize(out, 0.5)
}
/** A constable's whistle: a pea trilling in a steel whistle, two blasts. */
export function whistle() {
  const out = buf(1.3)
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, on = (t < 0.45 ? 1 : 0) + (t > 0.6 && t < 1.25 ? 1 : 0)
    out[i] = Math.sin(2 * Math.PI * 2900 * t + 0.6 * Math.sin(2 * Math.PI * 34 * t)) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 34 * t)) * on
  }
  return normalize(out, 0.45)
}
/** Something soft and wet bursting underfoot (tomatoes). */
export function splat(seed = 1) {
  const out = white(0.25, 1900 + seed)
  lowpass(out, 900)
  for (let i = 0; i < out.length; i++) out[i] *= Math.exp(-(i / SR) * 30) * (1 + 0.6 * Math.sin(i * 0.02))
  return normalize(out, 0.6)
}
/** A tattoo machine: a coil motor buzzing at ~120 Hz, rough and close, with its little rattle. */
export function tattoo(sec = 1.6) {
  const out = buf(sec), r = rng(2100)
  for (let i = 0; i < out.length; i++) {
    const t = i / SR
    // pulse train from the armature (rich harmonics), plus rattle noise riding each stroke
    const ph = (t * 118) % 1
    const stroke = ph < 0.18 ? 1 : -0.25
    out[i] = (stroke * 0.7 + (r() - 0.5) * 0.5 * (ph < 0.3 ? 1 : 0.2)) * Math.min(1, t * 30) * Math.min(1, (sec - t) * 30)
  }
  lowpass(out, 4200)
  return normalize(out, 0.5)
}
/** An Indian ringback tone, ringing out: two 400 Hz bursts, then a gap. */
export function ringout(sec = 3) {
  const out = buf(sec)
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, c = t % 2
    const on = c < 0.4 || (c > 0.6 && c < 1.0) ? 1 : 0
    out[i] = Math.sin(2 * Math.PI * 400 * t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 25 * t)) * on
  }
  return normalize(out, 0.3)
}
/** A television in the next corner of the room: a thin looping tune and chatter through a 3-inch speaker. */
export function bedTv() {
  const sec = 9.6, out = buf(sec), r = rng(1900)
  const scale = [392, 440, 493.9, 587.3, 659.3, 784]
  const step = 0.2
  let f = 392
  for (let n = 0; n < sec / step; n++) {
    if (n % 2 === 0 || r() > 0.5) f = scale[Math.floor(r() * scale.length)]
    const i0 = Math.floor(n * step * SR)
    for (let i = 0; i < step * SR && i0 + i < out.length; i++) {
      const t = i / SR
      out[i0 + i] += Math.sign(Math.sin(2 * Math.PI * f * t)) * Math.exp(-t * 11) * 0.5
    }
  }
  const talk = bandpass(pink(sec, 1901), 1100, 1.4)
  for (let i = 0; i < out.length; i++) {
    const t = i / SR
    out[i] += talk[i] * 1.6 * Math.max(0, Math.sin(t * 13) * Math.sin(t * 2.1)) * Math.min(1, t * 4, (sec - t) * 4)
  }
  return normalize(bandpass(out, 1500, 0.7), 0.5)
}


// ── the dance (P2-01) ───────────────────────────────────────────────────────────────────
/** A breakbeat at 120 BPM, four bars (8 s exactly, so it loops on the count): kick, snare, hats, a bass line. */
export function bedBeat() {
  const beat = 0.5, sec = 8, out = buf(sec)
  const n = white(sec, 2101), hat = highpass(white(sec, 2102), 7000)
  const add = (t0: number, len: number, f: (t: number, i: number) => number) => {
    const i0 = Math.floor(t0 * SR)
    for (let i = 0; i < len * SR; i++) out[(i0 + i) % out.length] += f(i / SR, (i0 + i) % out.length)
  }
  const bass = [55, 55, 65.4, 49]
  for (let bar = 0; bar < 4; bar++) {
    const b0 = bar * 4 * beat
    for (const q of [0, 0.75, 2.5, ...(bar === 3 ? [3.25] : [])]) add(b0 + q * beat, 0.3, (t) => Math.sin(2 * Math.PI * (48 * t + 9 * (1 - Math.exp(-t * 30)))) * Math.exp(-t * 13))
    for (const q of [1, 3, ...(bar % 2 ? [3.75] : [])]) add(b0 + q * beat, 0.22, (t, i) => (n[i] * 0.55 + Math.sin(2 * Math.PI * 190 * t) * 0.4) * Math.exp(-t * 24))
    for (let e = 0; e < 8; e++) add(b0 + (e / 2 + (e % 2 ? 0.06 : 0)) * beat, 0.06, (t, i) => hat[i] * 0.3 * (e % 2 ? 1 : 0.6) * Math.exp(-t * 70))
    for (const q of [0, 1.5, 2.5, 3.5]) add(b0 + q * beat, 0.24, (t) => Math.tanh(Math.sin(2 * Math.PI * bass[bar] * t) * 2) * 0.35 * Math.exp(-t * 5) * Math.min(1, t * 200))
  }
  return normalize(out, 0.8)
}

/** Generated impulse response for the reverb send (stereo). */
export function impulse(ctx: BaseAudioContext, sec = 3.2, decay = 2.6) {
  const b = ctx.createBuffer(2, Math.floor(sec * ctx.sampleRate), ctx.sampleRate)
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c), r = rng(300 + c)
    for (let i = 0; i < d.length; i++) {
      const t = i / ctx.sampleRate
      d[i] = (r() * 2 - 1) * Math.pow(1 - t / sec, decay) * (t < 0.01 ? t / 0.01 : 1)
    }
  }
  return b
}

