// Extra whole-body poses for Chapters 03–05 (crowds, the cast, the fight, the dead).
// Directions are in the figure's own frame: +Y up, +Z the way it faces, −X ITS right side
// (see gl/parts/figure.ts). Poses only need the bones that differ from standing.

import { FIG, type FigurePose } from '../gl/parts/figure'

type D = readonly [number, number, number]
const arms = (r: [D, D, D], l: [D, D, D]): FigurePose => ({ upperarm_r: r[0], lowerarm_r: r[1], hand_r: r[2], upperarm_l: l[0], lowerarm_l: l[1], hand_l: l[2] })
const legs = (r: [D, D, D], l: [D, D, D]): FigurePose => ({ thigh_r: r[0], calf_r: r[1], foot_r: r[2], thigh_l: l[0], calf_l: l[1], foot_l: l[2] })
const spine = (s1: D, s2: D, s3: D, neck: D): FigurePose => ({ spine_01: s1, spine_02: s2, spine_03: s3, neck_01: neck })

export const P: Record<string, FigurePose> = {
  // ── the club ──────────────────────────────────────────────────────────────────────
  /** Both hands up, a crowd at a gig. */
  handsUp: { ...FIG.stand, ...arms([[-0.35, 1, 0.1], [-0.15, 1, 0.2], [0, 1, 0.1]], [[0.35, 1, 0.1], [0.15, 1, 0.2], [0, 1, 0.1]]), ...spine([0, 1, -0.05], [0, 1, -0.1], [0, 1, -0.1], [0, 1, -0.3]) },
  /** One fist up, the other arm down, mid-jump lean. */
  fistUp: { ...FIG.stand, ...arms([[-0.2, 1, 0.25], [-0.05, 1, 0.1], [0, 1, 0]], [[0.15, -1, 0.1], [0.1, -0.6, 0.6], [0, -0.5, 0.8]]), ...spine([0, 1, 0.05], [0, 1, 0.1], [0, 1, 0.05], [0, 1, 0.2]) },
  /** Holding a phone up at face height to film. */
  phoneUp: { ...FIG.stand, ...arms([[-0.25, -0.2, 0.9], [0.1, 0.75, 0.6], [0, 1, 0.1]], [[0.15, -1, 0.05], [0.05, -1, 0.1], [0, -1, 0.05]]), ...spine([0, 1, 0.02], [0, 1, 0.02], [0, 1, 0], [0, 1, 0.05]) },
  /** Leaning back against a bike or a wall, arms folded. */
  lean: { ...FIG.stand, ...arms([[-0.15, -1, 0.35], [0.95, 0.1, 0.3], [1, 0, 0]], [[0.15, -1, 0.35], [-0.95, 0.15, 0.25], [-1, 0, 0]]), ...spine([0, 1, -0.12], [0, 1, -0.08], [0, 1, 0], [0, 1, 0.1]) },
  // ── confrontation ─────────────────────────────────────────────────────────────────
  /** Both palms forward, a shove. */
  shove: { ...FIG.stand, ...arms([[-0.15, 0.05, 1], [-0.05, 0.15, 1], [0, 0.5, 1]], [[0.15, 0.05, 1], [0.05, 0.15, 1], [0, 0.5, 1]]), ...spine([0, 1, 0.15], [0, 1, 0.2], [0, 1, 0.2], [0, 1, 0.25]), ...legs([[-0.05, -1, 0.3], [0, -1, -0.05], [0, -0.3, 1]], [[0.06, -1, -0.25], [0.02, -1, -0.2], [0, -0.3, 1]]) },
  /** Fists up, guard. */
  guard: { ...FIG.stand, ...arms([[-0.35, -0.6, 0.7], [0.15, 0.9, 0.4], [0, 1, 0.2]], [[0.35, -0.6, 0.7], [-0.15, 0.9, 0.4], [0, 1, 0.2]]), ...spine([0, 1, 0.08], [0, 1, 0.1], [0, 1, 0.1], [0, 1, 0.25]), ...legs([[-0.12, -1, 0.2], [-0.04, -1, -0.15], [0, -0.3, 1]], [[0.12, -1, -0.2], [0.04, -1, -0.2], [0, -0.3, 1]]) },
  /** Head snapped back and to the side from a hit. */
  hit: { ...FIG.stand, ...arms([[-0.5, -0.6, -0.2], [-0.4, -0.7, 0.1], [0, -1, 0]], [[0.6, -0.5, -0.1], [0.5, -0.6, 0.1], [0, -1, 0]]), ...spine([0, 1, -0.15], [0.1, 1, -0.3], [0.2, 1, -0.35], [0.5, 0.6, -0.6]) },
  /** On the ground, on his back, one knee up (the figure is laid flat by the caller). */
  down: { ...FIG.stand, ...arms([[-0.9, 0.1, -0.2], [-0.6, 0.6, 0], [0, 1, 0]], [[0.7, -0.6, 0.1], [0.4, -0.9, 0], [0, -1, 0]]), ...legs([[-0.1, -1, 0.5], [-0.05, -1, -0.6], [0, -0.3, 1]], [[0.15, -1, 0], [0.05, -1, 0], [0, -0.3, 1]]), neck_01: [0.4, 1, 0] },
  // ── tenderness ────────────────────────────────────────────────────────────────────
  /** Sitting on the floor, knees up, arms around them. */
  sitKnees: { ...FIG.sitHeadDown },
  /** An embrace: both arms reaching forward and around someone in front. */
  embrace: { ...FIG.stand, ...arms([[-0.25, -0.2, 0.95], [0.75, 0.1, 0.65], [1, 0, 0.2]], [[0.25, -0.2, 0.95], [-0.75, 0.1, 0.65], [-1, 0, 0.2]]), ...spine([0, 1, 0.04], [0, 1, 0.08], [0, 1, 0.06], [0, 1, 0.1]) },
  /** On tiptoe, reaching up (a short woman kissing a tall man). */
  tiptoe: { ...FIG.stand, ...arms([[-0.3, 0.6, 0.75], [0.3, 0.8, 0.5], [0, 1, 0.1]], [[0.3, 0.6, 0.75], [-0.3, 0.8, 0.5], [0, 1, 0.1]]), ...legs([[-0.05, -1, 0], [0, -1, 0], [0, -1, 0.35]], [[0.05, -1, 0], [0, -1, 0], [0, -1, 0.35]]), neck_01: [0, 1, -0.35] },
  /** Hands on the chest of the person in front (the push, before it happens). */
  palmsChest: { ...FIG.stand, ...arms([[-0.2, -0.45, 0.85], [-0.05, 0.4, 0.95], [0, 0.95, 0.3]], [[0.2, -0.45, 0.85], [0.05, 0.4, 0.95], [0, 0.95, 0.3]]), ...spine([0, 1, 0.05], [0, 1, 0.06], [0, 1, 0.05], [0, 1, 0.1]) },
  /** Sitting on a chair: thighs forward, shins down. */
  sitChair: { ...FIG.stand, ...legs([[-0.12, -0.1, 1], [-0.05, -1, 0.05], [0, -0.3, 1]], [[0.12, -0.1, 1], [0.05, -1, 0.05], [0, -0.3, 1]]), ...arms([[-0.2, -1, 0.3], [-0.1, -0.3, 0.95], [0, -0.3, 1]], [[0.2, -1, 0.3], [0.1, -0.3, 0.95], [0, -0.3, 1]]) },
  /** Sitting, laughing, head back, one hand up with a cigarette. */
  sitLaugh: { ...FIG.stand, ...legs([[-0.15, -0.1, 1], [-0.1, -1, 0.1], [0, -0.3, 1]], [[0.15, -0.1, 1], [0.1, -1, 0.1], [0, -0.3, 1]]), ...arms([[-0.3, -0.5, 0.6], [-0.1, 0.8, 0.5], [0, 1, 0.2]], [[0.25, -1, 0.2], [0.1, -0.3, 0.95], [0, -0.3, 1]]), ...spine([0, 1, -0.15], [0, 1, -0.2], [0, 1, -0.15], [0, 1, -0.45]) },
  // ── the dead (laid flat and tumbled by the caller) ─────────────────────────────────
  sprawlA: { ...FIG.stand, ...arms([[-1, 0.2, 0.1], [-0.8, 0.5, -0.2], [0, 1, 0]], [[0.7, 0.7, 0], [0.3, 1, 0.1], [0, 1, 0]]), ...legs([[-0.25, -1, 0.15], [-0.2, -1, -0.3], [0, -0.3, 1]], [[0.3, -1, -0.1], [0.1, -1, 0.2], [0, -0.3, 1]]), neck_01: [0.5, 0.8, 0.3] },
  sprawlB: { ...FIG.stand, ...arms([[-0.4, -1, 0.3], [0.2, -0.9, 0.5], [0, -1, 0]], [[1, 0.1, 0.2], [0.9, -0.3, 0.3], [0, -1, 0]]), ...legs([[-0.05, -0.3, 1], [0, -1, -0.1], [0, -0.3, 1]], [[0.15, -1, 0.1], [0.05, -1, 0], [0, -0.3, 1]]), ...spine([0, 1, 0.3], [0, 1, 0.4], [0, 1, 0.3], [-0.4, 0.4, 0.8]) },
  curled: { ...FIG.sitHeadDown, neck_01: [0, 0.2, 1] },
  reaching: { ...FIG.stand, ...arms([[-0.1, 1, 0.3], [0, 1, 0.25], [0, 1, 0]], [[0.6, 0.2, 0.7], [0.4, 0.3, 0.8], [0, 0, 1]]), ...legs([[-0.1, -1, -0.2], [-0.05, -1, 0.3], [0, -0.3, 1]], [[0.2, -1, 0.3], [0.1, -1, -0.4], [0, -0.3, 1]]), neck_01: [-0.3, 0.9, 0.3] },
  // ── the throne ────────────────────────────────────────────────────────────────────
  /** The king: seated, forearms on the armrests, legs apart, head level. */
  enthroned: { ...FIG.stand, ...legs([[-0.25, -0.08, 1], [-0.12, -1, 0.1], [0, -0.3, 1]], [[0.25, -0.08, 1], [0.12, -1, 0.1], [0, -0.3, 1]]), ...arms([[-0.35, -1, 0.15], [-0.15, -0.05, 1], [0, -0.2, 1]], [[0.35, -1, 0.15], [0.15, -0.05, 1], [0, -0.2, 1]]), ...spine([0, 1, -0.05], [0, 1, -0.02], [0, 1, 0], [0, 1, 0.05]) },
  /** Rising from the seat: weight forward over the feet. */
  rising: { ...FIG.stand, ...legs([[-0.2, -0.6, 0.8], [-0.1, -1, -0.1], [0, -0.3, 1]], [[0.2, -0.6, 0.8], [0.1, -1, -0.1], [0, -0.3, 1]]), ...arms([[-0.3, -0.9, 0.4], [-0.1, -0.9, 0.4], [0, -1, 0.2]], [[0.3, -0.9, 0.4], [0.1, -0.9, 0.4], [0, -1, 0.2]]), ...spine([0, 1, 0.35], [0, 1, 0.4], [0, 1, 0.3], [0, 1, 0.2]) },
}

/** Nataraja: on the right leg, the left lifted and swung across, right hand raised, left arm sweeping. */
export const NATARAJA: FigurePose = {
  ...FIG.stand, pelvisFwd: [0, 0, 1], chestFwd: [0, 0, 1], headFwd: [0, 0, 1],
  thigh_r: [-0.12, -1, 0.28], calf_r: [-0.05, -1, -0.3], foot_r: [-0.2, -0.3, 1], thigh_l: [-0.45, -0.05, 0.9], calf_l: [-0.75, -0.55, 0.2], foot_l: [-0.7, -0.35, 0.6],
  upperarm_r: [-0.95, -0.15, 0.25], lowerarm_r: [-0.1, 1, 0.25], hand_r: [0, 1, 0.3], upperarm_l: [0.15, 0.1, 1], lowerarm_l: [-0.95, -0.1, 0.35], hand_l: [-0.7, -0.75, 0.1],
  spine_02: [0.1, 1, 0], spine_03: [0.12, 1, 0], neck_01: [0.08, 1, 0.1],
}
