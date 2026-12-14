// Visitor settings (the Settings page): sound levels, motion, flashes, text size, quality.
// One zustand store, saved to localStorage so a visit remembers them. The film reads the
// fast-changing bits through `prefs` (a plain object, no React) once per frame.

import { create } from 'zustand'

export type QualityChoice = 'auto' | 0 | 1 | 2 | 3

export interface Settings {
  /** Bus levels 0..1: the score (stems + songs), ambience beds, and sound effects / UI. */
  music: number
  ambience: number
  effects: number
  /** Steady camera everywhere (no handheld, breath, footsteps or bank). OS reduced motion turns it on. */
  steady: boolean
  /** Softens every flash and strobe (photosensitivity), on top of the ≤3 Hz cap that is always on. */
  calmFlashes: boolean
  /** Scales on-screen lines (statements, captions) for readability: 0.9 – 1.3. */
  textScale: number
  /** 'auto' lets the adaptive ladder pick; a number pins the tier (engine/quality.ts). */
  quality: QualityChoice
  /** Small UI sounds (hover ticks, open/close chimes). */
  uiSounds: boolean
}

const KEY = 'yoki.settings.v1'

// OS-level reduced motion is the default for the steady camera and calm flashes
const osReduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

const DEFAULTS: Settings = {
  music: 0.8,
  ambience: 0.8,
  effects: 0.85,
  steady: osReduced,
  calmFlashes: osReduced,
  textScale: 1,
  quality: 'auto',
  uiSounds: true,
}

// read once at boot; a corrupt or missing entry falls back to the defaults
function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Settings>) } : DEFAULTS
  } catch {
    return DEFAULTS
  }
}

interface SettingsStore extends Settings {
  set: <K extends keyof Settings>(key: K, value: Settings[K]) => void
  reset: () => void
}

export const useSettings = create<SettingsStore>((set, get) => ({
  ...load(),
  set: (key, value) => {
    set({ [key]: value } as Partial<SettingsStore>)
    persist(get())
  },
  reset: () => {
    set(DEFAULTS)
    persist(DEFAULTS)
  },
}))

function persist(s: Settings) {
  try {
    const { music, ambience, effects, steady, calmFlashes, textScale, quality, uiSounds } = s
    localStorage.setItem(KEY, JSON.stringify({ music, ambience, effects, steady, calmFlashes, textScale, quality, uiSounds }))
  } catch {
    /* private mode: settings last for this visit only */
  }
}

/** Per-frame mirror for the render loop (reading a zustand store every frame is fine, this is just shorter). */
export const prefs = {
  get steady() {
    return useSettings.getState().steady
  },
  get calmFlashes() {
    return useSettings.getState().calmFlashes
  },
}

// the text scale is a CSS variable, so every overlay picks it up without re-rendering
function applyTextScale(v: number) {
  if (typeof document !== 'undefined') document.documentElement.style.setProperty('--text-scale', String(v))
}
applyTextScale(useSettings.getState().textScale)
useSettings.subscribe((s) => applyTextScale(s.textScale))
