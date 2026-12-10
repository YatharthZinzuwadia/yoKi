// MUSIC — the songs that score the film (creator, 2026-12-09: "songs and song-related
// experiences in the chapters"). No song files ship with the project: each slot names a file in
// public/audio/music/ that the creator drops in himself (songs are copyrighted; he decides what
// he has the rights to use). A slot whose file is missing is silently skipped, so the film
// always plays.
//
// HOW: each slot is an <audio> element routed into the engine's master (so mute applies). The
// film is scrolled, not played, so music is NOT scrubbed: when film time enters a slot's window
// the song starts (or resumes) at `offset` seconds and fades in; when it leaves, it fades out and
// pauses. Beds and one-shots keep playing underneath at their own levels (`duck` lowers them).

export interface MusicSlot {
  /** File name in public/audio/music/ (e.g. 'let-it-happen.mp3'). */
  file: string
  /** Film-time window: from scene + u to scene + u (scene-local units). */
  from: [scene: string, u: number]
  to: [scene: string, u: number]
  /** Where in the song to start (seconds), and its level 0..1. */
  offset?: number
  gain?: number
  /** Fade in/out time in seconds. */
  fade?: number
  /** What it is for (docs only). */
  note: string
}

// The creator's suggestions are mapped to the chapters they fit. Rename the files to match what
// you drop into public/audio/music/, or change the windows freely.
export const MUSIC: MusicSlot[] = [
  {
    file: 'vayudevtha.mp3',
    from: ['p2.paper', 0.3],
    to: ['p2.converge', 5.5],
    gain: 0.55,
    fade: 2.5,
    note: 'Vayudevtha (Dhanji) — Chapter 02, the many: the range, the joy, the line through everything.',
  },
  {
    file: 'rabbit-run.mp3',
    from: ['p3.street', 0.4],
    to: ['p3.fight', 5.8],
    gain: 0.5,
    fade: 1.5,
    note: 'Rabbit Run (Eminem) — Chapter 03, force: the street, the club, the calls, the fight.',
  },
  {
    file: 'let-it-happen.mp3',
    from: ['p4.clearing', 0.2],
    to: ['p4.push', 1.5],
    gain: 0.6,
    fade: 3,
    note: 'Let It Happen (Tame Impala) — the clearing: the most peaceful moment, cut dead by the push.',
  },
]
