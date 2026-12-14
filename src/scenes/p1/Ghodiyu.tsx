// 01.1 — The ghodiyu (P1-21). The camera is a small child in a swinging cradle in front of the
// television, in an Ahmedabad flat, 2002–2008. Design: docs/phases/p1-the-name.md §01.1.
//
// HOW IT IS STAGED
//  • SCROLL ROCKS THE CRADLE. The camera keys alternate: forward = the front room (the TV, the
//    family leaning in), back = the doorway on the right and the parents' fight behind it. The
//    cradle's cloth, ropes and bells hang from the bar and follow the camera's own swing angle.
//  • The vignettes are cut by the child's blinks, mid-swing: people change places behind the lids.
//  • Last, the arc is so wide that both worlds share one frame: adored on the left, the fight on
//    the right.
//  • EXIT: the picture collapses to a line, then a dot; we go through the dark glass, and the dot
//    is the filament that runs on to the first frame (the room is hidden only once the black
//    glass fills the view, so nothing pops).
//
// Local layout: z counts from the front wall (the TV wall) toward us; `F` is that wall in world z.

import { useMemo } from 'react'
import { BoxGeometry, BufferGeometry, CatmullRomCurve3, CylinderGeometry, DoubleSide, Group, Mesh, MathUtils, PlaneGeometry, SphereGeometry, TorusGeometry, Vector3 } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { audio } from '../../audio/engine'
import { sceneRange, type SceneRange } from '../../content/film'
import { view } from '../../engine/anchors'
import { film } from '../../engine/director'
import { fx } from '../../engine/fx'
import { clamp, smoothstep } from '../../engine/math'
import { makeTriggers } from '../../engine/triggers'
import { painted, triSet } from '../../gl/materials/painted'
import { drive, livePose, type MKey } from '../../gl/motion/animator'
import { Animator } from '../../gl/motion/animator'
import { useMotionLibrary } from '../../gl/motion/clips'
import { POSES, mixPose, newPose, useArm } from '../../gl/parts/arm'
import { preloadCast, useCastBuilder, type CastFigure, type CastName } from '../../gl/parts/cast'
import { makeDust } from '../../gl/parts/Dust'
import { FIG, poseAt, type FigurePose } from '../../gl/parts/figure'
import { makeFilament } from '../../gl/parts/Filament'
import { buildBed, buildEyelids, buildFan, buildGhodiyu, buildGifts, buildSpill, buildThali, buildTv, shaftMaterial } from '../../gl/parts/homeProps'
import { Prop } from '../../gl/parts/propKit'
import { P } from '../poses'
import { camPoint, canvasTex, glow, hemi, light } from '../kit'
import { povPlace } from '../pov'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { CamKey, SceneSpec, V3 } from '../types'

const CAST: CastName[] = ['mother', 'father', 'grandmother', 'grandfather', 'man_shirt']
preloadCast(CAST)

// ── layout (metres) ───────────────────────────────────────────────────────────────────────
/** World z of the front wall. The TV glass is 0.66 m in front of it. */
const F = -31.8
const ROOM = { x0: -2.5, x1: 2.6, depth: 6.4, h: 2.85 }
/** Under the cradle's bar; the child's eyes rest here. */
const CRADLE = 4.3, EYE = 0.84
/** The doorway in the right wall (z from..to) and the parents' room behind it. */
const DOOR = { z0: 1.6, z1: 3.4, h: 2.12 }
const SCREEN: V3 = [-0.05, 0.94, 0.4 + 0.243]
const w = (x: number, y: number, z: number): V3 => [x, y, F + z]
const v = (x: number, y: number, z: number) => new Vector3(x, y, F + z)

// ── beats (scene-local u) ─────────────────────────────────────────────────────────────────
/** The camera flash, the thali leaving the table, her body hitting the wall, the two slaps. */
const FLASH = 4.35, SWEEP = 5.36, WALL = 5.62, HERS = 5.8, HIS = 5.94, REST = 6.75
const TV_LOUD = 6.95, TV_OFF = 7.3, DAWN = 8.72, COLLAPSE = 11.1, LEN = 12

/** The filament: out of the dot on the glass, down to the floor, on to the frame's corner. */
const LINE = new CatmullRomCurve3(
  [v(SCREEN[0], SCREEN[1], SCREEN[2]), v(0, 0.6, -0.5), v(0.12, 0.12, -1.8), new Vector3(0.3, 0.08, -36.2), new Vector3(0.6, 0.075, -39), new Vector3(1.3, 0.075, -45),
    new Vector3(2.4, 0.075, -53), new Vector3(3.1, 0.075, -60), new Vector3(3.3, 0.075, -63.3), new Vector3(3.32, 0.6, -63.75), new Vector3(3.32, 1.0, -63.8)],
  false, 'centripetal',
)

// ── poses ─────────────────────────────────────────────────────────────────────────────────
const ahead = { headFwd: [0, 0, 1] as const }
/** Bent over the cradle, hands on the knees or coming in. */
const LEAN: FigurePose = {
  ...FIG.stand, ...ahead, spine_01: [0, 1, 0.6], spine_02: [0, 1, 0.95], spine_03: [0, 1, 1.1], neck_01: [0, 0.9, 0.6],
  upperarm_r: [-0.2, -0.8, 0.6], lowerarm_r: [0, -0.35, 1], hand_r: [0, -0.2, 1], upperarm_l: [0.25, -0.9, 0.35], lowerarm_l: [-0.1, -0.8, 0.55], hand_l: [0, -0.8, 0.5],
  thigh_r: [-0.08, -1, 0.14], calf_r: [0, -1, -0.16], thigh_l: [0.08, -1, 0.1], calf_l: [0, -1, -0.14],
}
/** Standing for a photograph: straight, hands folded in front. */
const PORTRAIT: FigurePose = { ...FIG.stand, ...ahead, upperarm_r: [-0.15, -1, 0.12], lowerarm_r: [0.55, -0.55, 0.6], hand_r: [0.8, -0.4, 0.3], upperarm_l: [0.15, -1, 0.12], lowerarm_l: [-0.55, -0.55, 0.6], hand_l: [-0.8, -0.4, 0.3] }
/** The back of a wrist drawn across the cheek. */
const WIPE: FigurePose = { ...PORTRAIT, upperarm_r: [-0.35, -0.55, 0.7], lowerarm_r: [0.45, 0.85, 0.25], hand_r: [0.7, 0.6, -0.1], headFwd: [0.25, -0.35, 1], neck_01: [0, 1, 0.3] }
/** An arm drawn back across the body, and the sweep that clears a table. */
const SWEEP_IN: FigurePose = { ...FIG.accuse, ...ahead, upperarm_r: [0.5, -0.5, 0.7], lowerarm_r: [0.8, -0.2, 0.5], hand_r: [0.8, -0.2, 0.4] }
const SWEEP_OUT: FigurePose = { ...FIG.accuse, ...ahead, upperarm_r: [-0.9, -0.25, 0.4], lowerarm_r: [-0.95, -0.15, 0.2], hand_r: [-1, 0, 0] }
/** A slap: the arm far back, then through. */
const SLAP_BACK: FigurePose = { ...FIG.stand, ...ahead, spine_02: [0, 1, -0.06], upperarm_r: [-0.9, 0.2, -0.35], lowerarm_r: [-0.4, 0.6, 0.6], hand_r: [-0.2, 0.8, 0.5], chestFwd: [-0.5, 0, 1] }
const SLAP_THRU: FigurePose = { ...FIG.stand, ...ahead, spine_02: [0, 1, 0.15], upperarm_r: [0.1, 0.1, 1], lowerarm_r: [0.75, 0.25, 0.6], hand_r: [0.9, 0.2, 0.2], chestFwd: [0.5, 0, 1] }
const fwd = (p: FigurePose): FigurePose => ({ ...p, headFwd: p.headFwd ?? [0, 0, 1] })
/** Sitting on the edge of the bed, folded over. */
const BED_HIM: FigurePose = { ...P.sitChair, spine_01: [0, 1, 0.3], spine_02: [0, 1, 0.42], spine_03: [0, 1, 0.45], neck_01: [0, 1, 0.5], headFwd: [0.5, -0.3, 1] }
const BED_HER: FigurePose = { ...P.sitChair, ...{ spine_01: [0, 1, 0.12], spine_02: [0, 1, 0.22], neck_01: [0, 1, 0.35], headFwd: [-0.5, -0.15, 1] } }
const BED_WIPE: FigurePose = { ...BED_HER, upperarm_r: [-0.3, -0.5, 0.75], lowerarm_r: [0.35, 0.9, 0.2], hand_r: [0.5, 0.75, -0.2], headFwd: [0, -0.4, 1] }
/** Puja: one hand turning the bell, the other at the heart. */
const PUJA: FigurePose = { ...FIG.stand, ...ahead, spine_03: [0, 1, 0.16], neck_01: [0, 1, 0.3], upperarm_r: [-0.2, -0.35, 0.9], lowerarm_r: [0, 0.55, 0.85], hand_r: [0, 0.4, 0.9], upperarm_l: [0.2, -0.95, 0.3], lowerarm_l: [-0.55, 0.45, 0.7], hand_l: [-0.5, 0.8, 0.2] }

// the physical fight, beat by beat (both give, both take; nobody wins)
const HIM: [number, FigurePose][] = [
  [4.9, fwd(FIG.accuse)], [5.06, fwd(FIG.jab)], [5.16, fwd(FIG.accuse)], [5.28, SWEEP_IN], [SWEEP + 0.02, SWEEP_OUT], [5.48, fwd(FIG.hipsFists)],
  [5.58, fwd(P.shove)], [5.7, fwd(FIG.jab)], [HERS - 0.01, fwd(FIG.accuse)], [HERS + 0.05, P.hit], [5.89, SLAP_BACK], [HIS, SLAP_THRU], [6.06, fwd(FIG.accuse)], [6.3, fwd(FIG.stand)],
]
const HER: [number, FigurePose][] = [
  [4.9, fwd(FIG.plead)], [5.2, fwd(FIG.accuse)], [SWEEP, fwd(FIG.flinch)], [5.5, fwd(FIG.plead)], [5.57, fwd(FIG.plead)], [WALL, P.hit], [5.73, SLAP_BACK], [HERS, SLAP_THRU],
  [5.9, fwd(FIG.flinch)], [HIS + 0.03, P.hit], [6.12, fwd(FIG.headInHands)], [6.4, fwd(FIG.headInHands)],
]
// the argument before it (real mocap: two people really talking over each other)
const ARGUE_HIM: MKey[] = [[0, { clip: 'idle_weight', loop: true, upper: { clip: 'argue', loop: true } }]]
const ARGUE_HER: MKey[] = [[0, { clip: 'talk', loop: true, t0: 2.2, rate: 1.25 }]]
/** Where the two of them stand: between the curtain and the door frame, seen from the cradle. */
const HER_AT = [3.3, 1.95] as const, HIM_AT = [3.86, 2.48] as const
/** The blinks that cut from one room to the other. */
const BLINKS = [2.5, 3.58, 4.78, 9.96, COLLAPSE + 0.04]

// ── the room ──────────────────────────────────────────────────────────────────────────────
const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => {
  const g = new BoxGeometry(x1 - x0, y1 - y0, z1 - z0)
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, F + (z0 + z1) / 2)
  return g
}

/** Walls with real thickness, the doorway cut through, a dado line of darker distemper. */
function roomGeometry() {
  const { x0, x1, depth: D, h: H } = ROOM, T = 0.16
  const upper: BufferGeometry[] = [], lower: BufferGeometry[] = [], trim: BufferGeometry[] = [], floor: BufferGeometry[] = []
  /** A wall piece, split at 1.15 m into two paints. */
  const wall = (a: number, za: number, b: number, zb: number, y0 = 0, y1 = H) => {
    if (y0 < 1.15) lower.push(box(a, y0, za, b, Math.min(y1, 1.15), zb))
    if (y1 > 1.15) upper.push(box(a, Math.max(y0, 1.15), za, b, y1, zb))
  }
  wall(x0 - T, -T, x1, 0) // front
  wall(x0 - T, D, x1 + T, D + T) // back
  wall(x0 - T, 0, x0, 2.9) // left, with the window
  wall(x0 - T, 4.1, x0, D)
  wall(x0 - T, 2.9, x0, 4.1, 0, 1.0)
  wall(x0 - T, 2.9, x0, 4.1, 2.1, H)
  wall(x1, -T, x1 + T, DOOR.z0) // right, with the doorway
  wall(x1, DOOR.z1, x1 + T, D)
  wall(x1, DOOR.z0, x1 + T, DOOR.z1, DOOR.h, H)
  // the parents' room beyond it
  wall(x1 + T, -0.4, 5.7, -0.24)
  wall(5.7, -0.4, 5.86, 4.6)
  wall(x1 + T, 4.5, 5.86, 4.66)
  // skirting, door casing, window frame and bars
  trim.push(box(x0, 0, 0, x1, 0.1, 0.018), box(x0, 0, 0, x0 + 0.018, 0.1, D), box(x1 - 0.018, 0, 0, x1, 0.1, DOOR.z0), box(x1 - 0.018, 0, DOOR.z1, x1, 0.1, D), box(x0, 1.14, 0, x1, 1.165, 0.012))
  for (const z of [DOOR.z0 - 0.07, DOOR.z1]) trim.push(box(x1 - 0.025, 0, z, x1 + T + 0.025, DOOR.h + 0.07, z + 0.07))
  trim.push(box(x1 - 0.025, DOOR.h, DOOR.z0, x1 + T + 0.025, DOOR.h + 0.07, DOOR.z1))
  for (let i = 0; i <= 8; i++) trim.push(box(x0 - 0.1, 1.0, 2.9 + i * 0.1475, x0 - 0.085, 2.1, 2.915 + i * 0.1475))
  for (const y of [1.0, 1.54, 2.06]) trim.push(box(x0 - 0.11, y, 2.9, x0 - 0.07, y + 0.04, 4.1))
  // kota stone slabs with open joints
  for (let x = x0 - T; x < 5.86; x += 0.6) for (let z = -0.4; z < D + T; z += 0.6) floor.push(box(x + 0.003, -0.03, z + 0.003, Math.min(x + 0.597, 5.86), 0, Math.min(z + 0.597, D + T)))
  const ceiling = [box(x0 - T, H, -0.4, 5.86, H + 0.1, D + T)]
  return { upper: mergeGeometries(upper), lower: mergeGeometries(lower), trim: mergeGeometries(trim), floor: mergeGeometries(floor), ceiling: mergeGeometries(ceiling) }
}

/** The young parents' wedding portrait, drawn as a hand-tinted studio print. */
function weddingTexture() {
  return canvasTex(384, 480, (g, W, H) => {
    const bg = g.createRadialGradient(W / 2, H * 0.42, 30, W / 2, H / 2, H * 0.7)
    bg.addColorStop(0, '#c9a27a'); bg.addColorStop(1, '#4a2c22')
    g.fillStyle = bg; g.fillRect(0, 0, W, H)
    const person = (x: number, body: string, skin: string, veil?: string) => {
      g.fillStyle = body
      g.beginPath(); g.moveTo(x - 92, H); g.quadraticCurveTo(x - 88, H * 0.56, x - 26, H * 0.52); g.lineTo(x + 26, H * 0.52); g.quadraticCurveTo(x + 88, H * 0.56, x + 92, H); g.fill()
      if (veil) { g.fillStyle = veil; g.beginPath(); g.ellipse(x, H * 0.39, 56, 78, 0, 0, 7); g.fill() }
      g.fillStyle = skin; g.fillRect(x - 14, H * 0.45, 28, 40)
      g.beginPath(); g.ellipse(x, H * 0.375, 35, 47, 0, 0, 7); g.fill()
      g.fillStyle = '#1c110d'
      g.beginPath(); g.ellipse(x, H * 0.31, 37, 26, 0, Math.PI, 0); g.fill()
      for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + s * 13, H * 0.372, 5, 2.6, 0, 0, 7); g.fill() }
      g.strokeStyle = '#7a3028'; g.lineWidth = 3; g.beginPath(); g.arc(x, H * 0.405, 10, 0.4, Math.PI - 0.4); g.stroke()
    }
    person(W * 0.35, '#7a1622', '#c99a78', '#9c1f2c')
    person(W * 0.66, '#d9cba8', '#a9785a')
    g.fillStyle = '#17100d'; g.fillRect(W * 0.66 - 13, H * 0.39, 26, 5) // his moustache
    g.fillStyle = '#e3a52c'
    for (const x of [W * 0.35, W * 0.66]) for (let i = 0; i < 17; i++) { const a = (i / 16) * Math.PI; g.beginPath(); g.arc(x - Math.cos(a) * 40, H * 0.54 + Math.sin(a) * 92, 8, 0, 7); g.fill() }
  })
}

function Ghodiyu({ range: r }: { range: SceneRange }) {
  useMotionLibrary()
  const make = useCastBuilder(CAST)
  const frame = sceneRange('p1.frame')
  const baby = useArm('baby')

  // who is in the room. The visiting relatives are the same few bodies, differently dressed
  const who = useMemo(() => {
    const person = (n: CastName, seed: number, dye?: Record<string, string>, scale = 1) => {
      const fig = make(n, { seed, dye, scale })
      return { fig, a: new Animator(fig, { seed }) }
    }
    return {
      mother: person('mother', 1), father: person('father', 2), grandma: person('grandmother', 3), grandpa: person('grandfather', 4),
      aunt: person('mother', 5, { sari: '#9ad0b0', pallu: '#9ad0b0', blouse: '#1f5a4a' }, 1.03),
      uncle: person('father', 6, { top: '#7fa0b8', bottom: '#5a5046' }, 0.96), guest: person('man_shirt', 7, { top: '#c9b48a', bottom: '#3a3026' }, 0.94),
    }
  }, [make])

  const room = useMemo(roomGeometry, [])
  const mats = useMemo(() => ({
    upper: painted({ color: '#b9ad8c', roughness: 0.92, tri: { set: triSet('plaster001'), scale: 0.6, normal: 0.8, rough: 0.6 }, spec: 0.3, detail: [0, 1, 0, 0.16] }),
    lower: painted({ color: '#4f7f78', roughness: 0.5, tri: { set: triSet('plaster001'), scale: 0.6, normal: 0.7, rough: 0.4 }, spec: 0.5, detail: [0, 1, 0, 0.2] }),
    trim: painted({ color: '#4a3222', roughness: 0.5, tri: { set: triSet('wood049'), scale: 2, normal: 0.4, rough: 0.3 } }),
    floor: painted({ color: '#6f7a68', roughness: 0.3, tri: { set: triSet('concrete034'), scale: 0.8, normal: 0.3, rough: 0.5 }, spec: 0.8, detail: [0, 1.6, 0, 0.35] }),
    ceiling: painted({ color: '#a39a84', roughness: 0.95, tri: { set: triSet('plaster001'), scale: 0.5, normal: 0.5, rough: 0.5 }, spec: 0.2 }),
    curtain: painted({ color: '#a8552c', roughness: 0.95, side: DoubleSide, spec: 0.2, detail: [0.08, 160, 0.15, 0.1] }),
    beyond: painted({ color: '#1b1a1d', roughness: 0.8, tri: { set: triSet('rock061'), scale: 0.42, normal: 0.8, rough: 0.5 } }),
    gold: painted({ color: '#d9a441', metalness: 0.4, roughness: 0.25, spec: [2.6, 1.8, 0.7] }),
    sky: glow('#ffe9c4'),
  }), [])

  const props = useMemo(() => {
    const cradle = buildGhodiyu(), tv = buildTv(), bed = buildBed(), fan = buildFan(), fan2 = buildFan(), thali = buildThali(), spill = buildSpill(), gifts = buildGifts(), lids = buildEyelids()
    cradle.root.position.set(...w(0, 0, CRADLE))
    tv.root.position.set(...w(0, 0, 0.4))
    bed.position.set(...w(-1.72, 0, 5.0))
    fan.root.position.set(...w(0.1, ROOM.h, 2.6))
    fan2.root.position.set(...w(4.2, ROOM.h, 1.8))
    spill.position.set(...w(2.95, 0, 2.6))
    // the table the thali is swept from, in the other room
    const table = new Group()
    const top = new Mesh(new BoxGeometry(0.9, 0.04, 0.6), mats.trim)
    top.position.set(...w(4.6, 0.74, 2.3))
    table.add(top)
    for (const x of [-0.4, 0.4]) for (const z of [-0.25, 0.25]) { const l = new Mesh(new BoxGeometry(0.05, 0.74, 0.05), mats.trim); l.position.set(...w(4.6 + x, 0.37, 2.3 + z)); table.add(l) }
    // the wedding photograph: frame + print, hung on a nail above its centre
    const photo = new Group()
    const fr = new Mesh(new BoxGeometry(0.03, 0.62, 0.5), mats.trim), pr = new Mesh(new PlaneGeometry(0.42, 0.53), painted({ map: weddingTexture(), roughness: 0.35 }))
    fr.position.y = pr.position.y = -0.36
    pr.position.x = -0.018
    pr.rotation.y = -Math.PI / 2
    photo.add(fr, pr)
    photo.position.set(...w(ROOM.x1 - 0.02, 2.02, 0.92))
    // the curtain, pulled to the far side of the doorway in deep folds
    const cg = new PlaneGeometry(0.5, 2.0, 60, 12), cp = cg.attributes.position
    for (let i = 0; i < cp.count; i++) {
      const x = cp.getX(i) + 0.25, y = cp.getY(i)
      cp.setZ(i, Math.sin(x * 62) * 0.045 * (0.6 + 0.4 * (1 - (y + 1) / 2)))
    }
    cg.computeVertexNormals()
    const curtain = new Mesh(cg, mats.curtain)
    curtain.rotation.y = Math.PI / 2
    curtain.position.set(...w(ROOM.x1 + 0.08, 1.08, DOOR.z0 + 0.22))
    // the thin gold chain, the kajal on grandmother's finger, the guest's camera, a puja bell
    const chain = new Mesh(new TorusGeometry(0.075, 0.0012, 8, 90), mats.gold)
    const kajal = new Mesh(new SphereGeometry(0.007, 12, 8), painted({ color: '#060506', roughness: 0.5 }))
    const camera = new Group()
    camera.add(new Mesh(new BoxGeometry(0.13, 0.08, 0.045), painted({ color: '#141416', roughness: 0.4 })))
    const lens = new Mesh(new CylinderGeometry(0.026, 0.028, 0.04, 22), painted({ color: '#26262a', roughness: 0.15 }))
    lens.rotation.x = Math.PI / 2
    lens.position.z = 0.04
    const bulb = new Mesh(new PlaneGeometry(0.035, 0.018), glow('#ffffff'))
    bulb.position.set(0.04, 0.026, 0.0235)
    camera.add(lens, bulb)
    const bell = new Mesh(new CylinderGeometry(0.008, 0.032, 0.05, 20), mats.gold)
    bell.position.y = 0.07
    // broken bangle pieces
    const shards = Array.from({ length: 5 }, (_, i) => new Mesh(new TorusGeometry(0.031, 0.002, 6, 10, 1.1), painted({ color: i % 2 ? '#9c1226' : '#b01830', roughness: 0.12 })))
    const beam = new Mesh(new PlaneGeometry(3.4, 1.5), shaftMaterial())
    beam.position.set(...w(-1.15, 1.0, 3.5))
    beam.rotation.set(0, 0, -0.5)
    // the night bulb and tonight's only light
    const zero = new Mesh(new SphereGeometry(0.022, 14, 10), glow('#8ff0c0'))
    zero.position.set(...w(ROOM.x0 + 0.06, 2.25, 4.75))
    return { cradle, tv, bed, fan, fan2, thali, spill, gifts, lids, table, photo, curtain, chain, kajal, camera, bulb, bell, shards, beam, zero }
  }, [mats])

  // gifts go into hands once
  useMemo(() => {
    who.aunt.fig.hold(props.gifts.rattle, 'r')
    who.uncle.fig.hold(props.gifts.car, 'r')
    who.grandma.fig.hold(props.gifts.penda, 'r')
    who.grandma.fig.hold(props.kajal, 'r')
    who.grandma.fig.hold(props.bell, 'r')
    who.grandpa.fig.hold(props.gifts.spoon, 'l')
    props.kajal.position.set(0.075, 0.03, 0.012)
  }, [who, props])

  const fil = useMemo(() => makeFilament(LINE, { radius: 0.011, segments: 700, color: '#ffc77a', intensity: 7 }), [])
  const dust = useMemo(() => makeDust({ count: 420, center: [0, 1.4, F + 3], size: [5, 2.6, 6], seed: 9, brightness: 0.7 }), [])
  const roomRef = useMemo(() => new Group(), [])
  const trig = useMemo(() => makeTriggers(), [])
  const armPose = useMemo(newPose, [])
  const T = useMemo(() => ({ at: new Vector3(), face: new Vector3(), eye: new Vector3(), h: new Vector3(), p: new Vector3(), swing: 0, prevSwing: 0, side: 0, cam: new Vector3() }), [])

  useSceneFrame(r, (u) => {
    const cam = view.camera
    if (!cam) return
    const k = film.clock, p = trig.step(u)
    T.cam.copy(cam.position)
    const inRoom = T.cam.z > F + SCREEN[2] + 0.05 && u < LEN
    roomRef.visible = inRoom || u < 1

    // ── the line of light that leaves the dot ───────────────────────────────────────────
    const reveal = 0.005 + 0.4 * smoothstep(LEN - 0.62, LEN - 0.02, u) + 0.595 * smoothstep(LEN - 0.1, LEN + 1.4, u)
    fil.material.uniforms.uReveal.value = u > COLLAPSE + 0.3 ? reveal : 0
    fil.material.uniforms.uTime.value = k
    const away = smoothstep(LEN - 0.45, LEN - 0.15, u) * (1 - smoothstep(LEN + 1.5, LEN + 3, u))
    if (away > 0) {
      for (const [back, rad, i] of [[0.004, 6, 6], [0.05, 4.5, 2.4], [0.1, 4, 2.2]] as const) {
        LINE.getPointAt(clamp(reveal - back), T.p)
        light(T.p.x, T.p.y + 0.22, T.p.z, rad, '#ffc37a', i * away)
      }
    }
    if (!roomRef.visible) return

    // ── time of day: day with guests, night, dawn, day ──────────────────────────────────
    const night = smoothstep(TV_OFF, TV_OFF + 0.12, u) * (1 - smoothstep(DAWN - 0.05, DAWN, u))
    const dawn = smoothstep(DAWN - 0.02, DAWN + 0.2, u) * (1 - smoothstep(COLLAPSE, COLLAPSE + 0.3, u))
    const day = smoothstep(0.9, 1.45, u) * (1 - smoothstep(6.5, TV_OFF, u))
    const end = 1 - smoothstep(COLLAPSE + 0.05, COLLAPSE + 0.35, u)

    // ── the television ──────────────────────────────────────────────────────────────────
    const on = smoothstep(0.08, 0.62, u) * (1 - smoothstep(TV_OFF - 0.02, TV_OFF + 0.12, u)) + smoothstep(9.75, 9.95, u) * (1 - smoothstep(COLLAPSE, COLLAPSE + 0.3, u))
    const U = props.tv.mat.uniforms
    U.uTime.value = k
    U.uOn.value = on
    U.uDot.value = smoothstep(COLLAPSE + 0.18, COLLAPSE + 0.32, u) + smoothstep(0.0, 0.05, u) * (1 - smoothstep(0.1, 0.2, u))
    U.uShow.value = u > 4.8 && u < 8 ? 1 : 0
    U.uGain.value = 1.15 + 0.25 * smoothstep(TV_LOUD, TV_LOUD + 0.1, u) * (1 - night)
    // its light: blue-white, shifting with the picture; the key light of the whole scene
    const flick = 0.82 + 0.1 * Math.sin(k * 7.3) + 0.08 * Math.sin(k * 17.1 + 2) + (U.uShow.value && (k * 0.5) % 1 > 0.6 && (k * 0.5) % 1 < 0.64 ? 0.5 : 0)
    light(0, 1.05, F + 1.25, 7, '#a9ccff', 5.2 * on * flick)

    // ── the swing: read it back from the camera, so cloth and eyes always agree ──────────
    const th = Math.asin(clamp((T.cam.z - (F + CRADLE)) / 0.95, -0.5, 0.5))
    T.swing = u > COLLAPSE + 0.1 ? MathUtils.damp(T.swing, 0, 3, film.dt) : th
    const speed = (T.swing - T.prevSwing) / Math.max(film.dt, 1e-3)
    T.prevSwing = T.swing
    props.cradle.swing.rotation.x = -T.swing + Math.sin(k * 1.7) * 0.006
    props.cradle.bells.forEach((b, i) => { b.rotation.x = -T.swing * -1.4 + clamp(speed, -2, 2) * 0.25 * Math.sin(k * 21 + i * 1.9); b.rotation.z = Math.sin(k * 2.1 + i) * 0.05 })
    // bells and wood answer each time the cradle passes the bottom of its arc
    const side = T.swing > 0.02 ? 1 : T.swing < -0.02 ? -1 : T.side
    if (side !== T.side && Math.abs(speed) > 0.02) {
      audio.cue(side > 0 ? 'ghughra0' : 'ghughra1', { gain: 0.34, wet: 0.3, rate: 0.94 + Math.random() * 0.12 })
      audio.cue(side > 0 ? 'creak0' : 'creak1', { gain: 0.3, wet: 0.2, delay: 0.08 })
    }
    T.side = side

    // ── room light ──────────────────────────────────────────────────────────────────────
    const amb = 0.1 + 0.2 * day + 0.24 * dawn - 0.045 * night
    hemi([amb * (1 + 0.15 * dawn), amb * (1 - 0.05 * night), amb * (0.92 + 0.5 * night)], [amb * 0.45, amb * 0.42, amb * 0.36], end * 0.85 + 0.15)
    light(0.6, 2.5, F + 3.0, 7, '#ffe2b4', 3.2 * day * end) // afternoon from the hall side
    light(0.35, 1.5, F + CRADLE + 0.35, 3.6, '#ffe0bd', 2.6 * Math.max(day, smoothstep(9.9, 10, u)) * end) // bounce off the back wall: the faces over the cradle
    light(3.0, 1.9, F + 3.1, 2.6, '#ffe6c0', 1.6 * day * end) // and off the door frame, onto the two of them
    light(-1.9, 1.8, F + 3.3, 6.5, '#ffdcae', (6.5 * dawn + 1.6 * day) * end) // the window
    light(4.3, 2.35, F + 1.9, 5, '#fff0cc', (3.6 * smoothstep(2.0, 2.6, u) * (1 - night) + 0.0) * end) // the parents' bare bulb
    light(-1.72, 1.45, F + 0.42, 1.9, '#ff9a40', (1.5 + Math.sin(k * 9) * 0.18 + Math.sin(k * 23) * 0.1) * end) // the diya
    light(ROOM.x0 + 0.25, 2.15, F + 4.75, 5, '#7fe0b4', 3.4 * night)
    light(0.1, 1.5, F + 5.6, 3.6, '#7fa6e0', 1.2 * night) // street light through the gap in the door
    light(0.2, 1.25, F + 4.2, 2.6, '#8fb4d8', 1.5 * night) // and what it leaves on their faces // the zero-watt bulb
    ;(props.zero.material as ReturnType<typeof glow>).color.setRGB(0.25, 0.9, 0.6).multiplyScalar(0.15 + 1.6 * night)
    ;(mats.sky as ReturnType<typeof glow>).color.setRGB(1, 0.86, 0.66).multiplyScalar((0.02 + 1.5 * dawn + 1.0 * day) * end + 0.01)
    ;(props.beam.material as ReturnType<typeof shaftMaterial>).opacity = 0.055 * dawn * end
    props.fan.blades.rotation.y = k * 5.2
    props.fan2.blades.rotation.y = k * 6

    // ── half asleep ─────────────────────────────────────────────────────────────────────
    const drowse = night * (0.26 + 0.1 * Math.sin(k * 0.8) + 0.05 * Math.sin(k * 2.3))
    const blink = BLINKS.reduce((m, b) => Math.max(m, 1 - smoothstep(0.02, 0.1, Math.abs(u - b))), 0)
    const shut = smoothstep(8.45, 8.62, u) * (1 - smoothstep(DAWN + 0.02, DAWN + 0.2, u))
    const asleep = smoothstep(TV_OFF - 0.02, TV_OFF + 0.1, u) * (1 - smoothstep(TV_OFF + 0.14, TV_OFF + 0.26, u))
    props.lids.mat.uniforms.uShut.value = Math.max(drowse, shut, asleep, blink)

    // ── the people ──────────────────────────────────────────────────────────────────────
    camPoint(0, 0.02, 0, T.eye)
    const toward = (x: number, z: number) => T.face.set(x, 0, z - 0).normalize()
    /** Place someone: position (room space), facing (room-space point), pose, then eyes on `look`. */
    const stand = (q: { fig: CastFigure; a: Animator }, x: number, z: number, fx1: number, fz: number, pose: FigurePose, look: Vector3 | null = T.eye) => {
      q.fig.root.visible = true
      const a = livePose(q.fig, pose, T.at.set(x, 0, F + z), toward(fx1 - x, fz - z))
      a.lookAt = look
    }
    /** Leaning over the cradle and bringing a hand to a camera-space point. */
    const visit = (q: { fig: CastFigure; a: Animator }, x: number, z: number, hand: V3 | null, side2: 'l' | 'r' = 'r', grin = 0.85) => {
      stand(q, x, z, 0, CRADLE, LEAN)
      q.fig.face('smile', grin * (0.85 + 0.15 * Math.sin(k * 1.3 + x * 5)))
      q.fig.face('shout', 0.16 * Math.max(0, Math.sin(k * 8 + x * 9)) * Math.max(0, Math.sin(k * 1.1 + z * 3)))
      if (hand) q.fig.reach(side2, camPoint(hand[0], hand[1], hand[2], T.h), 0.95)
    }
    for (const q of Object.values(who)) q.fig.root.visible = false
    const { mother, father, grandma, grandpa, aunt, uncle, guest } = who
    const clear = (q: { fig: CastFigure }) => { for (const e of ['shout', 'smile', 'sad', 'anger', 'shut'] as const) q.fig.face(e, 0) }
    ;[mother, father, grandma, grandpa, aunt, uncle, guest].forEach(clear)
    props.gifts.penda.visible = u < 3
    props.kajal.visible = u > 3 && u < 5
    props.bell.visible = u > DAWN - 0.3 && u < 9.6
    grandma.fig.grip.r = props.bell.visible ? 0.85 : props.kajal.visible ? 0.4 : 0.35
    aunt.fig.grip.r = 0.95
    uncle.fig.grip.r = 0.45
    grandpa.fig.grip.l = 0.8

    // grandfather keeps to the television: he watches it, not the fight, and turns it up
    if (u < TV_OFF + 0.15 || (u > BLINKS[3] && u < BLINKS[4])) {
      const turnKnob = smoothstep(TV_LOUD - 0.16, TV_LOUD, u) * (1 - smoothstep(TV_LOUD + 0.2, TV_OFF + 0.05, u)) 
      stand(grandpa, 0.98, 0.98, u < 6 ? 0.3 : 0, u < 6 ? 3 : 2.2, { ...fwd(FIG.stand), spine_01: [0, 1, 0.1], spine_02: [0, 1, 0.16], neck_01: [0, 1, 0.25] }, T.p.set(0, 1, F + 0.7))
      grandpa.fig.face('sad', 0.35)
      grandpa.fig.reach('r', T.h.set(SCREEN[0] + 0.375, SCREEN[1] + 0.16, F + SCREEN[2] + 0.09), turnKnob)
    }

    if (u < BLINKS[0]) {
      // THE SHOW, 1: the house leans in over the cradle
      const come = smoothstep(0.95, 1.5, u)
      // they come in from the sides of the frame
      const off = (1 - come) * 2.4
      const offer = smoothstep(1.4, 1.75, u)
      if (u > 0.9) {
        visit(grandma, -0.52 - off, 2.95, offer > 0 ? [-0.17, -0.16 - (1 - offer) * 0.12, -0.46] : null)
        visit(aunt, 0.1 + off, 2.7, offer > 0 ? [0.15 + 0.02 * Math.sin(k * 9) * offer, -0.06, -0.6] : null)
        visit(uncle, 0.74 + off, 3.1, offer > 0 ? [0.31, -0.16 - (1 - offer) * 0.12, -0.5] : null)
      }
    } else if (u < BLINKS[1]) {
      // THE OTHER ROOM, 1: words
      const shoutA = Math.max(0, Math.sin(k * 6.1)) * Math.max(0, Math.sin(k * 0.9)), shoutB = Math.max(0, Math.sin(k * 7.3 + 1)) * Math.max(0, Math.sin(k * 0.9 + Math.PI))
      for (const q of [mother, father]) q.fig.root.visible = true
      father.a.lookAt = mother.fig.bonePos('head', T.p).clone()
      drive(father.a, ARGUE_HIM, u, T.at.set(HIM_AT[0], 0, F + HIM_AT[1]), toward(-0.72, -0.69), 1)
      mother.a.lookAt = father.fig.bonePos('head', T.p).clone()
      drive(mother.a, ARGUE_HER, u, T.at.set(HER_AT[0], 0, F + HER_AT[1]), toward(0.72, 0.69), 4)
      father.fig.face('anger', 0.9); father.fig.face('shout', shoutA * 0.9)
      mother.fig.face('sad', 0.5); mother.fig.face('anger', 0.4); mother.fig.face('shout', shoutB * 0.9)
    } else if (u < BLINKS[2]) {
      // THE SHOW, 2: the kajal dot, the gold chain, the photograph
      const dot = smoothstep(3.72, 3.95, u) * (1 - smoothstep(4.02, 4.16, u))
      visit(grandma, -0.78, 3.12, dot > 0 ? [-0.1 - (1 - dot) * 0.14, -0.1 - (1 - dot) * 0.12, -0.34 - (1 - dot) * 0.12] : null)
      // the parents, young and beautiful, one on each side; she dries her face first
      const wipe = smoothstep(3.8, 3.95, u) * (1 - smoothstep(4.1, 4.22, u))
      stand(mother, -0.18, 2.5, 0.05, CRADLE, poseAt([[0, WIPE], [1, PORTRAIT]], 1 - wipe))
      mother.fig.face('sad', 0.8 * (1 - smoothstep(4.1, 4.26, u)))
      mother.fig.face('smile', 0.95 * smoothstep(4.16, 4.3, u))
      stand(father, 0.52, 2.46, 0.05, CRADLE, { ...PORTRAIT, spine_03: [0, 1, -0.05] })
      father.fig.face('smile', 0.55 * smoothstep(4.12, 4.3, u))
      // the guest with the camera
      const click = T.p.set(1.06, 0, 3.1)
      stand(guest, click.x, click.z, 0, CRADLE, P.phoneUp.headFwd ? P.phoneUp : fwd(P.phoneUp))
      guest.fig.face('smile', 0.6)
      guest.fig.bonePos('head', T.h)
      props.camera.position.set(T.h.x - 0.1, T.h.y + 0.03, T.h.z + 0.17)
      props.camera.lookAt(T.eye)
      for (const s of ['l', 'r'] as const) guest.fig.reach(s, T.h.copy(props.camera.position).add(T.p.set(s === 'l' ? 0.06 : -0.08, -0.06, -0.05)), 1)
    } else if (u < 6.9) {
      // THE OTHER ROOM, 2: it turns physical, both ways
      const push = smoothstep(5.57, WALL, u) * 0.42 - smoothstep(5.68, HERS, u) * 0.4
      const mx = HER_AT[0] - push * 0.6, mz = HER_AT[1] - push * 0.5
      const loud = u < 6.1 ? 1 : 0.2
      const hit = (at: number) => Math.max(0, 1 - Math.abs(u - at) / 0.05)
      // grandmother comes between them
      const come = smoothstep(5.95, 6.3, u)
      const fx0 = HIM_AT[0] + smoothstep(6.05, 6.35, u) * 0.35, fz0 = HIM_AT[1] + smoothstep(6.05, 6.35, u) * 0.05
      stand(father, fx0, fz0, mx, mz, poseAt(HIM, u), mother.fig.bonePos('head', T.p).clone())
      stand(mother, mx, mz, fx0, fz0, poseAt(HER, u), u < 6.05 ? father.fig.bonePos('head', T.p).clone() : null)
      father.fig.face('anger', 1 - 0.5 * come); father.fig.face('shout', loud * (0.3 + 0.7 * Math.abs(Math.sin(k * 6.3))) * (1 - come)); father.fig.face('shut', hit(HERS + 0.03))
      mother.fig.face('sad', 0.8); mother.fig.face('shout', loud * (0.2 + 0.8 * Math.abs(Math.sin(k * 5.1 + 1))) * (1 - come)); mother.fig.face('shut', hit(HIS + 0.03) + hit(WALL))
      father.fig.grip.r = u < 5.3 ? 0.5 : 0.1
      if (u > 5.85) {
        stand(grandma, 2.55 + come * 1.02, 3.6 - come * 1.38, 4.2, 2.5, come < 1 ? { ...fwd(FIG.stand), upperarm_l: [0.4, -0.2, 0.9], lowerarm_l: [0, 0.2, 1], hand_l: [0, 0.8, 0.5] } : fwd(P.shove), null)
        grandma.fig.face('sad', 0.8); grandma.fig.face('shout', 0.5 * Math.abs(Math.sin(k * 5)) * come)
      }
    } else if (u < DAWN - 0.1) {
      // THE NIGHT: the same two people on the edge of the bed, an arm's length away, whispering
      const wipe = 0.5 - 0.5 * Math.cos(clamp((u - 7.85) / 0.5) * Math.PI * 2)
      if (u > TV_OFF + 0.05) {
        stand(father, -1.12, 4.8, 0.2, 4.4, BED_HIM, null)
        stand(mother, -1.12, 5.56, 0.4, 5.0, poseAt([[0, BED_HER], [1, BED_WIPE]], wipe), null)
        for (const q of [father, mother]) q.fig.root.position.y = -0.36
        father.fig.face('anger', 0.6); father.fig.face('shout', 0.2 * Math.max(0, Math.sin(k * 7)) * Math.max(0, Math.sin(k * 0.8)))
        mother.fig.face('sad', 1); mother.fig.face('shout', 0.16 * Math.max(0, Math.sin(k * 8)) * Math.max(0, Math.sin(k * 0.8 + 3)))
      }
    } else if (u < BLINKS[3]) {
      // THE MORNING: puja before light; then the father, standing over the cradle
      const ring = Math.sin(k * 13) * 0.12
      stand(grandma, -1.5, 0.72, -1.72, 0, { ...PUJA, hand_r: [ring, 0.4, 0.9] }, null)
      stand(mother, 1.9, 2.75, 1.0, CRADLE, fwd(FIG.stand), T.eye)
      mother.fig.face('sad', 0.75)
      const loom = smoothstep(9.12, 9.4, u) * (1 - smoothstep(9.72, 9.9, u))
      if (u > 9.05) {
        stand(father, 0.5 + (1 - loom) * 0.75, 3.18 - (1 - loom) * 0.5, 0, CRADLE, poseAt([[0, fwd(FIG.stand)], [0.6, fwd(FIG.hipsFists)], [1, fwd(FIG.accuse)]], loom * (0.75 + 0.25 * Math.sin(k * 5))))
        father.fig.face('anger', loom); father.fig.face('shout', loom * 0.6 * Math.max(0, Math.sin(k * 6.6)))
        // his shadow fills the frame
        fx.exposure -= 0.3 * loom
      }
    } else if (u < BLINKS[4]) {
      // BOTH WORLDS, one frame: adored on the left, the fight on the right, the same second
      visit(grandma, -0.62, 3.0, [-0.36, -0.14, -0.6])
      visit(aunt, 0.12, 2.6, [0.02, -0.08, -0.85])
      visit(uncle, -0.32, 2.2, null)
      const a = (k * 0.9) % 2
      for (const q of [mother, father]) q.fig.root.visible = true
      father.a.lookAt = mother.fig.bonePos('head', T.p).clone()
      mother.a.lookAt = father.fig.bonePos('head', T.p).clone()
      drive(father.a, ARGUE_HIM, u, T.at.set(HIM_AT[0], 0, F + HIM_AT[1]), toward(-0.72, -0.69), 6)
      drive(mother.a, ARGUE_HER, u, T.at.set(HER_AT[0], 0, F + HER_AT[1]), toward(0.72, 0.69), 2)
      father.fig.face('anger', 0.9); father.fig.face('shout', a < 1 ? Math.abs(Math.sin(k * 6)) : 0)
      mother.fig.face('sad', 0.7); mother.fig.face('shout', a >= 1 ? Math.abs(Math.sin(k * 6.5)) : 0)
    }

    // ── things ──────────────────────────────────────────────────────────────────────────
    props.camera.visible = u > 3.6 && u < 4.75
    const chainK = smoothstep(4.42, 4.72, u)
    props.chain.visible = chainK > 0 && chainK < 1
    if (props.chain.visible) {
      camPoint(0, 0.22 - chainK * 0.42, -0.46 + chainK * 0.26, props.chain.position)
      props.chain.quaternion.copy(cam.quaternion)
      props.chain.rotateX(-1.25)
    }
    // the flash, and what it leaves in the eyes
    const fl = u - FLASH
    if (fl > -0.02 && fl < 0.4) fx.flash += Math.exp(-Math.max(0, fl) * 16) * (fl < 0 ? 0.4 : 0.8)
    ;(props.bulb.material as ReturnType<typeof glow>).color.setScalar(fl > -0.03 && fl < 0.05 ? 12 : 0.5)

    // the thali: on the table, swept off, across the stone on its rim, spinning down by the cradle
    {
      const t = props.thali, s = clamp((u - SWEEP) / (REST - SWEEP))
      if (u < SWEEP) { t.position.set(...w(4.3, 0.775, 2.4)); t.rotation.set(0, 0, 0) } else {
        const fall = clamp(s / 0.12), roll = smoothstep(0.1, 0.62, s), spin = clamp((s - 0.55) / 0.45)
        const x = 4.3 - fall * 1.0 - roll * 1.35, z = 2.4 + fall * 0.2 + roll * 0.3 - Math.sin(roll * Math.PI) * 0.15
        // on its rim while rolling; then it falls into a wobble that gets faster as it gets flatter
        const tilt = spin <= 0 ? Math.PI / 2 * fall : (Math.PI / 2) * (1 - spin) ** 1.6
        const y = fall < 1 ? 0.775 - fall * fall * 0.62 : 0.004 + Math.sin(tilt) * 0.155
        t.position.set(...w(x, y, z))
        t.rotation.set(0, 0, 0)
        t.rotateY(spin > 0 ? 2.2 * Math.PI * 6 * spin ** 1.8 : 0)
        t.rotateX(tilt)
        t.rotateY(-roll * 1.35 / 0.155)
      }
    }
    props.spill.visible = u > SWEEP + 0.07
    props.spill.scale.setScalar(0.4 + 0.6 * smoothstep(SWEEP + 0.07, SWEEP + 0.18, u))
    // the wedding photograph takes the blow from the other side of the wall and never hangs straight again
    const d = Math.max(0, u - WALL)
    props.photo.rotation.x = u < WALL ? 0 : 0.2 * (1 - Math.exp(-d * 9) * Math.cos(d * 46))
    // a bangle breaks in his grip
    props.shards.forEach((m, i) => {
      const t = u - HIS
      m.visible = t > 0
      const f = clamp(t / 0.14), a = i * 1.26
      m.position.set(...w(3.6 + Math.cos(a) * 0.3 * f - 0.3 * f, Math.max(0.006, 1.25 * (1 - f * f)), 1.85 + Math.sin(a) * 0.3 * f + 0.4 * f))
      m.rotation.set(Math.PI / 2 + (1 - f) * 7, a, 0)
    })

    // ── his hand: up into the light, toward the bells ────────────────────────────────────
    const up = smoothstep(0.35, 0.85, u) * (1 - smoothstep(1.45, 1.8, u)) + smoothstep(9.9, 10.2, u) * (1 - smoothstep(10.9, 11.1, u)) * 0.85
    baby.root.visible = up > 0.01
    if (up > 0.01) {
      mixPose(POSES.relaxed, POSES.open, 0.5 + 0.5 * Math.sin(k * 1.6), armPose)
      povPlace(baby, {
        shoulder: [0.1, -0.2, -0.04], wrist: [0.05 + 0.01 * Math.sin(k * 1.1), -0.26 + 0.24 * up + 0.008 * Math.sin(k * 1.9), -0.2 - 0.03 * up],
        pole: [0.7, -0.7, 0.1], fingers: [-0.12, 0.9, -0.45], palm: [-0.15, 0.4, -0.9],
      }, armPose)
    }

    // ── sounds ──────────────────────────────────────────────────────────────────────────
    const at = (x: number, name: Parameters<typeof audio.cue>[0], o: Parameters<typeof audio.cue>[1]) => { if (trig.crossed(p, u, x)) audio.cue(name, o) }
    at(0.1, 'crtOn', { gain: 0.5, wet: 0.2 })
    at(1.55, 'laugh', { gain: 0.3, pan: -0.3 })
    at(2.0, 'clink2', { gain: 0.3, pan: 0.2 })
    ;[2.75, 3.15].forEach((x, i) => at(x, i ? 'shout1' : 'shout0', { gain: 0.6, pan: 0.6, wet: 0.35 }))
    ;[2.95, 3.35].forEach((x, i) => at(x, i ? 'plead1' : 'plead0', { gain: 0.6, pan: 0.55, wet: 0.35 }))
    at(FLASH - 0.04, 'shutterB', { gain: 0.6, pan: 0.3 })
    at(FLASH, 'flash', { gain: 0.5, pan: 0.3 })
    at(4.6, 'clink3', { gain: 0.25 })
    at(4.98, 'shout2', { gain: 0.75, pan: 0.5 })
    at(5.18, 'plead2', { gain: 0.7, pan: 0.45 })
    at(SWEEP + 0.05, 'metal', { gain: 0.4, pan: 0.5 })
    at(SWEEP + 0.08, 'thali', { gain: 0.9, pan: 0.35, wet: 0.5 })
    at(WALL, 'thud', { gain: 0.7, pan: 0.5 })
    at(WALL + 0.02, 'rattle', { gain: 0.3, pan: 0.4 })
    at(HERS, 'slap', { gain: 0.6, pan: 0.5 })
    at(HIS, 'slap', { gain: 0.8, pan: 0.5 })
    at(HIS + 0.03, 'clink', { gain: 0.5, pan: 0.5 })
    at(TV_OFF, 'crtOff', { gain: 0.4 })
    ;[7.55, 8.05].forEach((x, i) => at(x, i ? 'whisper1' : 'whisper0', { gain: 0.5, pan: -0.6 }))
    at(7.95, 'clink2', { gain: 0.3, pan: -0.6 })
    ;[DAWN + 0.05, DAWN + 0.2, DAWN + 0.35].forEach((x) => at(x, 'chime', { gain: 0.2, pan: -0.6, rate: 2.1 }))
    at(9.3, 'shout0', { gain: 0.55, pan: 0.1 })
    at(9.78, 'crtOn', { gain: 0.35 })
    ;[10.25, 10.7].forEach((x, i) => at(x, i ? 'plead0' : 'shout1', { gain: 0.5, pan: 0.6 }))
    at(10.45, 'laugh', { gain: 0.3, pan: -0.5 })
    at(COLLAPSE, 'crtOff', { gain: 0.6 })
    // the tap never stops; after every fight it is all that is left
    const quiet = smoothstep(6.3, 6.8, u) + smoothstep(3.4, 3.6, u) * 0.4
    if (Math.floor(k / 1.3) !== Math.floor((k - film.dt) / 1.3)) audio.cue((['drip0', 'drip1', 'drip2'] as const)[Math.floor(k / 1.3) % 3], { gain: 0.16 + 0.34 * Math.min(1, quiet) * (u < 9 ? 1 : 0), pan: 0.5, wet: 0.8 })
    if (u > WALL && u < WALL + 0.12) fx.shake += 0.004
  }, { after: frame.length + 1.25 })

  return (
    <SceneRoot range={r} after={frame.length + 1.25}>
      {/* the dark floor between the glass and the chamber, and the line that crosses it */}
      <mesh material={mats.beyond} rotation-x={-Math.PI / 2} position={[0, -0.04, -38]}>
        <planeGeometry args={[30, 13]} />
      </mesh>
      <mesh geometry={fil.geometry} material={fil.material} frustumCulled={false} renderOrder={5} />
      <primitive object={roomRef}>
        <mesh geometry={room.upper} material={mats.upper} receiveShadow />
        <mesh geometry={room.lower} material={mats.lower} receiveShadow />
        <mesh geometry={room.trim} material={mats.trim} />
        <mesh geometry={room.floor} material={mats.floor} receiveShadow />
        <mesh geometry={room.ceiling} material={mats.ceiling} />
        {/* the sky outside the window */}
        <mesh material={mats.sky} position={w(ROOM.x0 - 0.5, 1.6, 3.5)} rotation-y={Math.PI / 2}>
          <planeGeometry args={[2.6, 2]} />
        </mesh>
        <Prop name="almirah" position={w(ROOM.x0 + 0.28, 0, 2.2)} rotation-y={Math.PI / 2} />
        <Prop name="mandir" position={w(-1.72, 1.15, 0)} />
        <Prop name="calendar" position={w(1.55, 1.75, 0.02)} />
        <Prop name="clock" position={w(0, 2.2, 0.02)} />
        <Prop name="switchboard" position={w(ROOM.x1, 1.35, 3.62)} rotation-y={-Math.PI / 2} />
        <Prop name="bucket" position={w(5.2, 0, 0.3)} />
        <Prop name="shelf" position={w(4.4, 1.6, -0.22)} />
        {[props.cradle.root, props.tv.root, props.bed, props.fan.root, props.fan2.root, props.thali, props.spill, props.table, props.photo, props.curtain, props.chain, props.camera, props.beam, props.zero, props.lids.mesh, ...props.shards].map((o, i) => (
          <primitive key={i} object={o} />
        ))}
        {Object.values(who).map((q, i) => <primitive key={i} object={q.fig.root} />)}
        <primitive object={baby.root} />
        <primitive object={dust} />
      </primitive>
    </SceneRoot>
  )
}

// ── the camera: a pendulum whose phase is the scroll ──────────────────────────────────────
const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
/** A point on the arc: `s` metres along it (− forward, + back); the eye rises as it swings out. */
const arc = (s: number): V3 => {
  const k = reduced ? 0.5 : 1
  return w(0, EYE + 0.9 * (s * k) ** 2, CRADLE + s * k)
}
const DOORWAY = w(3.5, 1.12, 2.14)
const keys: CamKey[] = [
  { u: 0, pos: arc(0), at: w(-0.05, 0.95, 0.6), fov: 46, hand: 0.6 },
  { u: 0.75, pos: arc(-0.03), at: w(-0.05, 1.0, 0.6), fov: 50 },
  // 1 — forward: faces; back: words
  { u: 1.6, pos: arc(-0.13), at: w(0.02, 1.22, 3.1), fov: 58, tension: 0.4 },
  { u: 2.15, pos: arc(-0.1), at: w(0.05, 1.22, 3.1), fov: 54, tension: 0.4 },
  { u: 2.75, pos: arc(0.16), at: DOORWAY, fov: 36, tension: 0.4, roll: -0.02 },
  { u: 3.3, pos: arc(0.14), at: DOORWAY, fov: 33, tension: 0.4 },
  // 2 — forward: the photograph; back: hands
  { u: 3.85, pos: arc(-0.2), at: w(0.08, 1.24, 2.6), fov: 56, tension: 0.4 },
  { u: 4.55, pos: arc(-0.17), at: w(0.12, 1.26, 2.6), fov: 53, tension: 0.4 },
  { u: 5.05, pos: arc(0.24), at: DOORWAY, fov: 35, tension: 0.5, roll: -0.03 },
  { u: 6.2, pos: arc(0.2), at: DOORWAY, fov: 30, tension: 0.5 },
  // the plate comes to rest by the cradle
  { u: 6.5, pos: arc(0.04), at: w(1.95, 0.16, 2.88), fov: 34, tension: 0.6 },
  { u: 6.74, pos: arc(0.02), at: w(1.95, 0.18, 2.88), fov: 32, tension: 0.5 },
  { u: 7.05, pos: arc(0), at: w(0.25, 1.05, 0.7), fov: 46, tension: 0.6 },
  { u: 7.3, pos: arc(0), at: w(0.2, 1.05, 0.7), fov: 46, tension: 0.6 },
  // 3 — the night: the cradle is still, the head has rolled to the side
  { u: 7.6, pos: arc(0), at: w(-1.1, 1.0, 5.12), fov: 62, tension: 1, roll: 0.12, hand: 0.3 },
  { u: 8.6, pos: arc(0), at: w(-1.1, 1.0, 5.12), fov: 58, tension: 1, roll: 0.14, hand: 0.3 },
  // 4 — the morning
  { u: 8.85, pos: arc(-0.06), at: w(-1.4, 1.2, 0.4), fov: 36, tension: 0.4 },
  { u: 9.12, pos: arc(0.05), at: w(-1.2, 1.2, 0.5), fov: 38, tension: 0.3 },
  { u: 9.45, pos: arc(0.1), at: w(0.42, 1.36, 3.1), fov: 60, tension: 0.5 },
  { u: 9.7, pos: arc(0.1), at: w(0.42, 1.36, 3.1), fov: 60, tension: 0.3 },
  // 5 — the widest arc: both worlds in one frame
  { u: 10.15, pos: arc(0.3), at: w(1.15, 1.12, 2.1), fov: 62, tension: 0.4 },
  { u: 10.85, pos: arc(0.26), at: w(1.1, 1.1, 2.1), fov: 60, tension: 0.4 },
  // out through the dot
  { u: 11.25, pos: w(-0.03, 0.96, 3.4), at: w(...SCREEN), fov: 50, hand: 0.4 },
  { u: 11.55, pos: w(-0.05, 0.94, SCREEN[2] + 0.3), at: w(SCREEN[0], SCREEN[1], SCREEN[2] - 1.5), fov: 50, hand: 0.2 },
  { u: LEN, pos: [0.05, 1.68, -35], at: [0.5, 2.6, -55], fov: 54 },
]

export const ghodiyuSpec: SceneSpec = {
  id: 'p1.ghodiyu',
  Component: Ghodiyu,
  camera: keys,
  look: [
    {
      u: 0, exposure: 0.05, contrast: 1.12, saturation: 0.98, tint: [1.0, 0.98, 0.94], lift: 0.012, liftTint: [0.18, 0.2, 0.28],
      paint: 0.3, paintRadius: 2, ink: 0.2, inkColor: [0.05, 0.04, 0.035], inkFar: 14, bloom: 0.7, vignette: 0.55, grain: 0.36, paper: 0.2, veilBlack: 0.3,
    },
    { u: 0.4, veilBlack: 0 },
    { u: 7.2, saturation: 0.98, tint: [1.0, 0.98, 0.94] },
    { u: 7.5, saturation: 0.8, tint: [0.88, 0.98, 1.04] },
    { u: 8.6, saturation: 0.8, tint: [0.88, 0.98, 1.04] },
    { u: 8.75, saturation: 0.95, tint: [1.02, 0.99, 0.93] },
    { u: 12, exposure: 0, contrast: 1.16, saturation: 0.92, tint: [1.0, 0.97, 0.92], paint: 0.42, paintRadius: 3, ink: 0.3, inkFar: 22, bloom: 0.75, vignette: 0.6, grain: 0.38, paper: 0.26 },
  ],
  fog: { color: '#060608', near: 9, far: 52 },
}
