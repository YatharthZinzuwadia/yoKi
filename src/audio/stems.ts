// THE SCORE — one procedural music stem per chapter, plus the UI sound palette.
//
// After Persepolis Reimagined (docs/research/persepolis-getty-analysis.md §10): every chapter's
// loop starts at the same instant on one transport and never stops; only their gains move, with
// ~3 s crossfades, so returning to a chapter resumes in phase. All five loops share one grid
// (75 BPM, 6 bars of 4/4 = 19.2 s) so they could even be layered.
//
// HOW: each stem is rendered once, at entry, by an OfflineAudioContext (oscillators, filters and
// envelopes rendered on the audio thread, not in JavaScript loops), with its own reverb. The
// release tail past the loop end is folded back onto the start, so the loop is seamless. Every
// stem is then matched to one RMS level (Persepolis's loops sat 14 LU below its intro; ours
// don't).
//
// SWAPPING IN REAL MUSIC: give a chapter a `file` (in public/audio/music/) and the engine decodes
// and loops that file in the stem's place; if it fails to load, the procedural stem plays.

import { impulse } from './synth'

export const BPM = 75
const BEAT = 60 / BPM
/** Loop length in seconds: 6 bars of 4 beats. */
export const LOOP = BEAT * 4 * 6
const SR = 44100
/** Target RMS for every stem (the engine's music level then scales all of them alike). */
const TARGET_RMS = 0.11

export interface StemDef {
  phase: 1 | 2 | 3 | 4 | 5
  /** Optional real track (public/audio/music/<file>) that replaces the procedural stem. */
  file?: string
  /** Level under the beds (0..1) before the visitor's music setting. */
  level: number
  /** What it is (docs only). */
  note: string
}

export const STEMS: StemDef[] = [
  { phase: 1, level: 0.5, note: 'The Name — a lullaby: tanpura drone on D, a music-box motif over a warm pad.' },
  { phase: 2, level: 0.55, note: 'The Many — bright Lydian arpeggios, plucked, everything at once and in tune.' },
  { phase: 3, level: 0.5, note: 'The Law of Force — a low pulse on every beat, a dark Phrygian pad, struck metal.' },
  { phase: 4, level: 0.5, note: 'Love, Loyalty & the Cost of Staying — soft electric-piano chords that never resolve.' },
  { phase: 5, level: 0.55, note: 'The Throne — wide low strings and a held drone; a slow choir of formants.' },
]

// ── helpers ──────────────────────────────────────────────────────────────────────────────
const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12)

/** A voice: oscillators through a low-pass and an ADSR gain, panned. */
function voice(
  ctx: OfflineAudioContext,
  out: AudioNode,
  o: { f: number; t: number; dur: number; type?: OscillatorType; detune?: number[]; gain?: number; a?: number; r?: number; lp?: number; lpEnv?: number; pan?: number; q?: number },
) {
  const { f, t, dur, type = 'sine', detune = [0], gain = 0.2, a = 0.02, r = 0.6, lp = 4000, lpEnv = 0, pan = 0, q = 0.7 } = o
  const g = ctx.createGain()
  const filt = ctx.createBiquadFilter()
  filt.type = 'lowpass'
  filt.Q.value = q
  // the filter opens with the note and closes as it decays (plucks); lpEnv 0 = static
  filt.frequency.setValueAtTime(lp + lpEnv, t)
  if (lpEnv) filt.frequency.exponentialRampToValueAtTime(Math.max(80, lp), t + Math.min(dur, 0.6))
  const p = ctx.createStereoPanner()
  p.pan.value = pan
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(gain, t + a)
  g.gain.setValueAtTime(gain, t + Math.max(a, dur))
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(a, dur) + r)
  g.connect(filt).connect(p).connect(out)
  for (const d of detune) {
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.value = f
    osc.detune.value = d
    osc.connect(g)
    osc.start(t)
    osc.stop(t + Math.max(a, dur) + r + 0.05)
  }
}

/** A tanpura-like drone: a bright saw through a narrow band-pass that slowly sweeps (the jawari buzz). */
function drone(ctx: OfflineAudioContext, out: AudioNode, f: number, gain: number, len: number, pan = 0) {
  const osc = ctx.createOscillator()
  osc.type = 'sawtooth'
  osc.frequency.value = f
  const bp = ctx.createBiquadFilter()
  bp.type = 'bandpass'
  bp.Q.value = 6
  // the sweep repeats a whole number of times per loop so the seam is invisible
  const cycles = 3
  bp.frequency.setValueAtTime(f * 4.25, 0)
  for (let i = 0; i <= cycles * 8; i++) bp.frequency.linearRampToValueAtTime(f * (3 + 2.5 * (0.5 + 0.5 * Math.sin((i / 8) * Math.PI * 2))), (i / (cycles * 8)) * len)
  const g = ctx.createGain()
  g.gain.value = gain
  const p = ctx.createStereoPanner()
  p.pan.value = pan
  osc.connect(bp).connect(g).connect(p).connect(out)
  osc.start(0)
  osc.stop(len + 4)
}

// ── the five scores ───────────────────────────────────────────────────────────────────────
// Each takes (ctx, bus) and schedules six bars. Chords are MIDI note lists, one per bar.
type Score = (ctx: OfflineAudioContext, bus: AudioNode) => void

const SCORES: Record<1 | 2 | 3 | 4 | 5, Score> = {
  // 01 The Name: D, lullaby. Drone D+A, pad, a music box picking out a slow cradle tune.
  1: (ctx, bus) => {
    drone(ctx, bus, midi(38), 0.05, LOOP, -0.3)
    drone(ctx, bus, midi(45), 0.035, LOOP, 0.3)
    const chords = [[50, 57, 62, 66], [47, 54, 59, 62], [43, 50, 55, 59], [45, 52, 57, 61], [50, 57, 62, 66], [45, 52, 57, 64]]
    chords.forEach((ch, b) =>
      ch.forEach((n, i) => voice(ctx, bus, { f: midi(n), t: b * BEAT * 4, dur: BEAT * 4 - 0.2, type: 'triangle', detune: [-6, 6], gain: 0.045, a: 1.2, r: 1.6, lp: 1400, pan: i % 2 ? 0.25 : -0.25 })),
    )
    // the music box: a sine with a faint 4th harmonic, struck, long decay
    const tune = [74, 78, 81, 78, 76, 74, 71, 74, 79, 78, 76, 73]
    tune.forEach((n, i) => {
      const t = i * BEAT * 2 + (i % 3 === 2 ? BEAT : 0)
      if (t >= LOOP - 0.5) return
      voice(ctx, bus, { f: midi(n), t, dur: 0.05, gain: 0.07, a: 0.004, r: 2.2, lp: 7000, pan: 0.15 })
      voice(ctx, bus, { f: midi(n) * 4, t, dur: 0.02, gain: 0.012, a: 0.002, r: 0.6, lp: 9000, pan: 0.15 })
    })
  },
  // 02 The Many: F Lydian, eighth-note plucked arpeggios across a bright pad.
  2: (ctx, bus) => {
    const chords = [[53, 60, 64, 71], [55, 62, 67, 71], [50, 57, 64, 69], [53, 60, 67, 71], [48, 55, 64, 71], [55, 62, 66, 71]]
    chords.forEach((ch, b) => {
      ch.forEach((n, i) => voice(ctx, bus, { f: midi(n), t: b * BEAT * 4, dur: BEAT * 4 - 0.3, type: 'sawtooth', detune: [-9, 0, 9], gain: 0.014, a: 0.8, r: 1.2, lp: 1800, pan: (i - 1.5) * 0.3 }))
      for (let s = 0; s < 8; s++) {
        const n = ch[[0, 1, 2, 3, 2, 1, 3, 2][s]] + 12
        voice(ctx, bus, { f: midi(n), t: b * BEAT * 4 + s * (BEAT / 2), dur: 0.05, type: 'triangle', gain: 0.06, a: 0.003, r: 0.55, lp: 900, lpEnv: 3200, pan: s % 2 ? 0.4 : -0.4 })
      }
    })
  },
  // 03 The Law of Force: A Phrygian. A sub pulse on every beat, a dark pad, metal on bar ends.
  3: (ctx, bus) => {
    const chords = [[45, 52, 57, 58], [45, 52, 55, 58], [41, 48, 53, 57], [43, 50, 55, 58], [45, 52, 57, 58], [46, 53, 58, 62]]
    chords.forEach((ch, b) => {
      ch.forEach((n, i) => voice(ctx, bus, { f: midi(n), t: b * BEAT * 4, dur: BEAT * 4 - 0.2, type: 'sawtooth', detune: [-12, 12], gain: 0.018, a: 0.6, r: 1, lp: 700, q: 2, pan: (i - 1.5) * 0.25 }))
      for (let s = 0; s < 4; s++) {
        const t = b * BEAT * 4 + s * BEAT
        voice(ctx, bus, { f: midi(ch[0] - 12), t, dur: 0.12, gain: 0.22, a: 0.004, r: 0.35, lp: 220 })
        // a ghost of the pulse on the off-beat, quieter: a heart under strain
        if (s % 2 === 1) voice(ctx, bus, { f: midi(ch[0] - 12), t: t + BEAT * 0.5, dur: 0.06, gain: 0.08, a: 0.004, r: 0.25, lp: 200 })
      }
      // struck metal: inharmonic partials, very short
      ;[1, 2.76, 5.4].forEach((m, i) => voice(ctx, bus, { f: midi(ch[3] + 12) * m, t: b * BEAT * 4 + BEAT * 3.5, dur: 0.02, gain: 0.03 / (i + 1), a: 0.002, r: 1.4, lp: 8000, pan: 0.5 }))
    })
  },
  // 04 Love, Loyalty: E♭ / C minor colours; soft electric-piano chords (sine + bell partial) that never resolve.
  4: (ctx, bus) => {
    const chords = [[51, 58, 62, 67], [48, 55, 63, 67], [56, 60, 63, 70], [53, 60, 63, 68], [51, 58, 65, 70], [50, 57, 62, 65]]
    chords.forEach((ch, b) => {
      // the chord is played twice a bar, the second time softer and a little late (a held breath)
      ;[0, BEAT * 2.5].forEach((off, k) =>
        ch.forEach((n, i) => {
          const t = b * BEAT * 4 + off + i * 0.035
          voice(ctx, bus, { f: midi(n), t, dur: 0.3, gain: k ? 0.035 : 0.055, a: 0.006, r: 2.4, lp: 2400, pan: (i - 1.5) * 0.3 })
          voice(ctx, bus, { f: midi(n) * 3.01, t, dur: 0.05, gain: k ? 0.006 : 0.01, a: 0.003, r: 0.8, lp: 6000, pan: (i - 1.5) * 0.3 })
        }),
      )
      voice(ctx, bus, { f: midi(ch[0] - 12), t: b * BEAT * 4, dur: BEAT * 3.5, type: 'triangle', gain: 0.06, a: 0.3, r: 1, lp: 400 })
    })
  },
  // 05 The Throne: D minor. Wide low strings, a held drone, a slow choir of formant 'aah's.
  5: (ctx, bus) => {
    drone(ctx, bus, midi(26), 0.05, LOOP, 0)
    const chords = [[38, 45, 50, 53], [34, 41, 46, 50], [36, 43, 48, 52], [33, 40, 45, 49], [38, 45, 50, 53], [41, 48, 53, 57]]
    chords.forEach((ch, b) => {
      ch.forEach((n, i) => voice(ctx, bus, { f: midi(n + 12), t: b * BEAT * 4, dur: BEAT * 4 - 0.1, type: 'sawtooth', detune: [-14, -4, 5, 15], gain: 0.012, a: 1.6, r: 1.8, lp: 900, pan: (i - 1.5) * 0.45 }))
      // the choir: a saw through an 'aa' formant (≈800 Hz) on the chord's top note
      const top = midi(ch[3] + 24)
      const osc = ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.value = top
      const f1 = ctx.createBiquadFilter()
      f1.type = 'bandpass'
      f1.frequency.value = 800
      f1.Q.value = 5
      const g = ctx.createGain()
      const t = b * BEAT * 4
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(0.05, t + 1.4)
      g.gain.setValueAtTime(0.05, t + BEAT * 4 - 0.6)
      g.gain.linearRampToValueAtTime(0, t + BEAT * 4 + 0.8)
      osc.connect(f1).connect(g).connect(bus)
      osc.start(t)
      osc.stop(t + BEAT * 4 + 1)
    })
  },
}

/** Render one chapter's stem to a seamless stereo AudioBuffer in `ctx`'s sample rate. */
export async function renderStem(phase: 1 | 2 | 3 | 4 | 5, live: BaseAudioContext): Promise<AudioBuffer> {
  const tail = 4
  const off = new OfflineAudioContext(2, Math.ceil((LOOP + tail) * SR), SR)
  const bus = off.createGain()
  const dry = off.createGain()
  const verb = off.createConvolver()
  verb.buffer = impulse(off, 3.2, 2.6)
  const wet = off.createGain()
  wet.gain.value = phase === 3 ? 0.25 : 0.45
  bus.connect(dry).connect(off.destination)
  bus.connect(verb).connect(wet).connect(off.destination)
  SCORES[phase](off, bus)
  const r = await off.startRendering()

  // fold the tail onto the head (seamless loop), then match loudness
  const n = Math.round(LOOP * SR)
  const out = live.createBuffer(2, n, SR)
  let sum = 0
  for (let c = 0; c < 2; c++) {
    const src = r.getChannelData(c)
    const dst = out.getChannelData(c)
    for (let i = 0; i < n; i++) dst[i] = src[i] + (i + n < src.length ? src[i + n] : 0)
    for (let i = 0; i < n; i += 4) sum += dst[i] * dst[i]
  }
  const rms = Math.sqrt(sum / ((n / 4) * 2))
  const k = rms > 0 ? TARGET_RMS / rms : 1
  for (let c = 0; c < 2; c++) {
    const d = out.getChannelData(c)
    for (let i = 0; i < n; i++) d[i] = Math.max(-1, Math.min(1, d[i] * k))
  }
  return out
}

// ── UI palette ───────────────────────────────────────────────────────────────────────────
// Small, quiet, tuned to D (the film's home key), so they sit inside any chapter's score.
export type UiSound = 'hover0' | 'hover1' | 'hover2' | 'click' | 'open' | 'close' | 'arrive' | 'seam' | 'toggle'

/** Render the whole UI palette (each a short mono buffer) in one go. */
export async function renderUi(live: BaseAudioContext): Promise<Map<UiSound, AudioBuffer>> {
  const make = async (len: number, fn: (ctx: OfflineAudioContext, out: AudioNode) => void) => {
    const off = new OfflineAudioContext(1, Math.ceil(len * SR), SR)
    const g = off.createGain()
    g.connect(off.destination)
    fn(off, g)
    const r = await off.startRendering()
    const b = live.createBuffer(1, r.length, SR)
    b.copyToChannel(r.getChannelData(0), 0)
    return b
  }
  const tick = (f: number) => (ctx: OfflineAudioContext, out: AudioNode) => voice(ctx, out, { f, t: 0, dur: 0.01, gain: 0.12, a: 0.002, r: 0.09, lp: 6000 })
  const m = new Map<UiSound, AudioBuffer>()
  // three hover ticks picked at random so repeated hovers don't machine-gun one sample
  m.set('hover0', await make(0.2, tick(midi(86))))
  m.set('hover1', await make(0.2, tick(midi(88))))
  m.set('hover2', await make(0.2, tick(midi(93))))
  m.set('click', await make(0.4, (c, o) => {
    voice(c, o, { f: midi(74), t: 0, dur: 0.02, gain: 0.2, a: 0.002, r: 0.25, lp: 3000, lpEnv: 3000 })
    voice(c, o, { f: midi(81), t: 0.04, dur: 0.02, gain: 0.12, a: 0.002, r: 0.25, lp: 5000 })
  }))
  m.set('toggle', await make(0.3, tick(midi(79))))
  // open: a rising fifth with a soft swell; close: the same falling
  m.set('open', await make(1.6, (c, o) => {
    ;[62, 69, 74].forEach((n, i) => voice(c, o, { f: midi(n), t: i * 0.07, dur: 0.05, gain: 0.1, a: 0.004, r: 1.1, lp: 5000, pan: (i - 1) * 0.4 }))
  }))
  m.set('close', await make(1.4, (c, o) => {
    ;[74, 69, 62].forEach((n, i) => voice(c, o, { f: midi(n), t: i * 0.06, dur: 0.04, gain: 0.08, a: 0.004, r: 0.9, lp: 4000, pan: (1 - i) * 0.4 }))
  }))
  // a chapter arrives: a struck bowl (kada-steel partials) on D, long
  m.set('arrive', await make(4.5, (c, o) => {
    ;[[1, 0.16, 3.6], [2.76, 0.07, 2.4], [5.4, 0.04, 1.5], [8.93, 0.02, 0.9]].forEach(([k, g, r]) =>
      voice(c, o, { f: midi(62) * k, t: 0, dur: 0.01, gain: g, a: 0.003, r, lp: 9000 }),
    )
  }))
  // a chapter closes: a low breath of noise-like detuned saws through a falling filter
  m.set('seam', await make(3.5, (c, o) => voice(c, o, { f: midi(38), t: 0, dur: 1.2, type: 'sawtooth', detune: [-30, -11, 0, 13, 29], gain: 0.05, a: 0.9, r: 1.6, lp: 220, lpEnv: 900 })))
  return m
}
