// The cue sheet for ambient beds: gain curves along each scene's local time.
// One-shots are fired by the scenes themselves (audio.cue(...)).

import { sceneRange } from '../content/film'

type Curve = { bed: string; scene: string; keys: [u: number, gain: number][] }

const CURVES: Curve[] = [
  // 01 — the ghodiyu: the television, the family's chatter, the quiet at night; the gallery: crowd murmur; the house: room tone + hum
  { bed: 'tv', scene: 'p1.ghodiyu', keys: [[0, 0], [0.6, 0.2], [2.6, 0.12], [6.9, 0.12], [7.0, 0.5], [7.28, 0.5], [7.32, 0], [9.8, 0], [10, 0.2], [11.1, 0.22], [11.15, 0]] },
  { bed: 'crowd', scene: 'p1.ghodiyu', keys: [[0, 0], [1.0, 0], [1.5, 0.22], [2.3, 0.2], [2.7, 0.05], [3.6, 0.06], [3.9, 0.22], [4.6, 0.2], [5, 0], [10, 0], [10.2, 0.16], [11, 0.12], [11.2, 0]] },
  { bed: 'room', scene: 'p1.ghodiyu', keys: [[0, 0.1], [1, 0.16], [7, 0.16], [7.4, 0.34], [8.6, 0.34], [9, 0.16], [11.2, 0.1], [12, 0]] },
  { bed: 'droneDark', scene: 'p1.ghodiyu', keys: [[0, 0], [4.8, 0], [5.6, 0.14], [6.4, 0.04], [7.5, 0.08], [8.5, 0.06], [8.8, 0], [12, 0]] },
  { bed: 'droneLow', scene: 'p1.ghodiyu', keys: [[0, 0], [10.8, 0.02], [12, 0.22]] },
  { bed: 'air', scene: 'p1.ghodiyu', keys: [[0, 0], [11.2, 0], [12, 0.3]] },
  { bed: 'droneLow', scene: 'p1.frame', keys: [[0, 0.22], [5, 0.28]] },
  { bed: 'air', scene: 'p1.frame', keys: [[0, 0.3], [5, 0.2]] },
  { bed: 'crowd', scene: 'p1.gallery', keys: [[0, 0], [1.5, 0.12], [6.0, 0.32], [8.0, 0.0]] },
  { bed: 'droneLow', scene: 'p1.gallery', keys: [[0, 0.28], [8, 0.12], [9, 0.05]] },
  { bed: 'room', scene: 'p1.house', keys: [[0, 0.1], [1, 0.35], [5.2, 0.35], [6, 0.0]] },
  { bed: 'hum', scene: 'p1.house', keys: [[0, 0], [1, 0.08], [5.5, 0.08], [6, 0]] },
  { bed: 'droneDark', scene: 'p1.name', keys: [[0, 0], [1.5, 0.22], [5, 0.26], [6, 0.1]] },
  { bed: 'cave', scene: 'p1.frame', keys: [[0, 0.2], [1.5, 0.05], [5, 0]] },
  { bed: 'steam', scene: 'p1.name', keys: [[0, 0], [0.7, 0.22], [3.6, 0.2], [5.0, 0.06], [5.6, 0]] },
  // ── 02: daylight, then the wood and the court, the stage, the bedroom at night ─────────
  { bed: 'wind', scene: 'p2.paper', keys: [[0, 0.05], [0.6, 0.22], [5, 0.2]] },
  { bed: 'wind', scene: 'p2.drawings', keys: [[0, 0.2], [6, 0.12]] },
  { bed: 'droneWarm', scene: 'p2.strings', keys: [[0, 0.05], [1, 0.18], [4.5, 0.22], [5, 0.0]] },
  { bed: 'room', scene: 'p2.court', keys: [[0, 0.1], [1, 0.3], [5.5, 0.3], [6, 0]] },
  // the beat carries the dance: through a studio speaker, full on stage, small in class, boomy in the
  // car park; it holds its breath in the freeze, dies with the hand, and never comes back
  { bed: 'beat', scene: 'p2.stage', keys: [[0, 0], [0.3, 0.3], [2.9, 0.34], [3.1, 0.5], [6.25, 0.55], [6.3, 0], [7.2, 0], [7.5, 0.18], [9.1, 0.2], [9.25, 0.5], [10.9, 0.55], [10.92, 0], [14, 0]] },
  { bed: 'crowd', scene: 'p2.stage', keys: [[0, 0], [3.0, 0], [3.2, 0.1], [6.2, 0.16], [6.3, 0.02], [6.7, 0.05], [7.0, 0.4], [7.3, 0], [9.2, 0], [9.4, 0.22], [10.9, 0.28], [10.94, 0]] },
  { bed: 'droneWarm', scene: 'p2.stage', keys: [[0, 0], [3, 0], [3.4, 0.16], [5.0, 0.12], [5.2, 0], [7.2, 0], [7.6, 0.1], [9.1, 0.1], [9.3, 0], [14, 0]] },
  { bed: 'fluoro', scene: 'p2.stage', keys: [[0, 0.03], [2.9, 0.03], [3, 0], [11.3, 0], [11.9, 0.12], [13.4, 0.12], [14, 0]] },
  { bed: 'hum', scene: 'p2.machine', keys: [[0, 0], [0.5, 0.12], [5.6, 0.12], [6, 0]] },
  { bed: 'droneWarm', scene: 'p2.converge', keys: [[0, 0.05], [1.5, 0.28], [3.6, 0.3], [6, 0.1]] },
  // ── 03: the street at night, the club through the stage, the calls, the fight, the ward ─
  { bed: 'wind', scene: 'p3.street', keys: [[0, 0.04], [0.6, 0.14], [6, 0.12]] },
  { bed: 'club', scene: 'p3.street', keys: [[0, 0], [4.8, 0], [6, 0.1]] },
  { bed: 'club', scene: 'p3.club', keys: [[0, 0.2], [0.4, 0.55], [4.6, 0.55], [5, 0]] },
  { bed: 'room', scene: 'p3.calls', keys: [[0, 0.05], [0.6, 0.2], [6, 0.18]] },
  { bed: 'crowd', scene: 'p3.fight', keys: [[0, 0.12], [1.3, 0.3], [4.2, 0.35], [5.6, 0.22], [8.4, 0.08], [9, 0.18], [13, 0.18], [14.3, 0.4], [16, 0.05]] },
  { bed: 'droneDark', scene: 'p3.fight', keys: [[0, 0.06], [9, 0.12], [10, 0.22], [12.4, 0.25], [14, 0.08], [16, 0.05]] },
  { bed: 'fluoro', scene: 'p3.ward', keys: [[0, 0.1], [0.6, 0.3], [6.4, 0.3], [7, 0.1]] },
  { bed: 'droneDark', scene: 'p3.ward', keys: [[0, 0.05], [3.4, 0.3], [5, 0.12], [7, 0.05]] },
  // ── 04: the corridor, the rooms, the road at dawn, the terrace, the neon, the meadow ─────
  { bed: 'droneDark', scene: 'p4.corridor', keys: [[0, 0.1], [1, 0.2], [6, 0.18]] },
  { bed: 'room', scene: 'p4.sukki', keys: [[0, 0.1], [0.5, 0.25], [6, 0.2]] },
  { bed: 'air', scene: 'p4.sendoff', keys: [[0, 0.1], [0.5, 0.35], [5, 0.3]] },
  { bed: 'wind', scene: 'p4.crash', keys: [[0, 0.2], [1.5, 0.35], [1.6, 0.0], [3.9, 0.0], [4.4, 0.15], [6, 0.1]] },
  { bed: 'droneWarm', scene: 'p4.panditaein', keys: [[0, 0.05], [1, 0.2], [4.5, 0.2], [6, 0.08], [8, 0.04]] },
  { bed: 'crowd', scene: 'p4.group', keys: [[0, 0.1], [0.5, 0.25], [2.4, 0.25], [4.4, 0.0]] },
  { bed: 'wind', scene: 'p4.group', keys: [[0, 0.05], [4.4, 0.18], [7, 0.15]] },
  { bed: 'hum', scene: 'p4.shivi', keys: [[0, 0.05], [0.5, 0.18], [8.6, 0.12], [9.2, 0.04], [11.4, 0.02], [14.2, 0.16], [18, 0.1]] },
  { bed: 'beat', scene: 'p4.shivi', keys: [[0, 0.0], [0.2, 0.35], [3.0, 0.3], [3.3, 0.0]] },
  { bed: 'wind', scene: 'p4.clearing', keys: [[0, 0.1], [1, 0.3], [5, 0.32]] },
  { bed: 'wind', scene: 'p4.push', keys: [[0, 0.3], [1.5, 0.3], [2, 0.6], [5, 0.0]] },
  // ── 05: the pit, the grey quiet, the city, the mountain, the summit ───────────────────
  { bed: 'droneDark', scene: 'p5.madness', keys: [[0, 0], [1.8, 0.35], [6.2, 0.35], [7, 0]] },
  { bed: 'air', scene: 'p5.landing', keys: [[0, 0], [1.2, 0.2], [4, 0.2]] },
  { bed: 'air', scene: 'p5.carry', keys: [[0, 0.2], [4, 0.2]] },
  { bed: 'wind', scene: 'p5.cut', keys: [[0, 0.1], [3, 0.2], [6, 0.3]] },
  { bed: 'hum', scene: 'p5.hunger', keys: [[0, 0], [0.5, 0.1], [5, 0.08]] },
  { bed: 'droneLow', scene: 'p5.hunger', keys: [[0, 0], [1, 0.15], [5, 0.2]] },
  { bed: 'flies', scene: 'p5.climb', keys: [[0, 0.1], [1, 0.3], [7, 0.25], [9, 0.05]] },
  { bed: 'wind', scene: 'p5.climb', keys: [[0, 0.15], [9, 0.3]] },
  { bed: 'wind', scene: 'p5.summit', keys: [[0, 0.3], [3.4, 0.15], [9, 0.1]] },
  { bed: 'droneLow', scene: 'p5.summit', keys: [[0, 0.05], [4.2, 0.25], [9, 0.3]] },
]

const compiled = CURVES.map((c) => ({ ...c, r: sceneRange(c.scene) }))

function sample(keys: [number, number][], u: number) {
  if (u <= keys[0][0]) return keys[0][1]
  for (let i = 1; i < keys.length; i++) {
    if (u <= keys[i][0]) {
      const [u0, g0] = keys[i - 1], [u1, g1] = keys[i]
      const k = (u - u0) / (u1 - u0)
      return g0 + (g1 - g0) * k * k * (3 - 2 * k)
    }
  }
  return keys[keys.length - 1][1]
}

export const BEDS = {
  level(bed: string, t: number) {
    let sum = 0
    for (const c of compiled) {
      if (c.bed !== bed) continue
      if (t < c.r.start - 0.01 || t > c.r.end + 0.01) continue
      sum += sample(c.keys, t - c.r.start)
    }
    return Math.min(1, sum)
  },
}
