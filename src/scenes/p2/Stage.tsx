// 02.4 — Dance (P2-01). Five rooms, cut on the beat by the lights themselves:
//   A  0.0–3.0   the rehearsal studio: he is the eyes, and the mirror shows him dancing hip-hop
//   B  3.0–7.2   the stage with Dharmesh: contemporary in sync, then traded b-boy phrases, then
//                both freeze as Nataraja and look at us
//   C  7.2–9.2   the same studio by day: he leads, a class of children follows half a beat late;
//                his hand lifts one child's arm into line
//   D  9.2–11.0  the cypher: footwork, then the one-hand freeze on the LEFT hand. The camera goes
//                into his eyes, upside down, looking along that arm. It breaks. Silence.
//   E 11.0–14.0  hospital white: the X-ray with its pins, the plaster, four months of pages, the
//                shoes gathering dust. The drip line starts to glow and becomes the cable of 02.5.
//
// HOW
//  • Motion: `full` mocap takes (gl/motion/animator.ts `performRoutine`), every one conformed to
//    120 BPM and started on a foot plant; their clock is the sound engine's beat, so steps land
//    on the music even while the scroll rests. Only the fatal freeze is scrubbed by the scroll.
//  • The mirror: people are solved where they really stand (z > 0, our side), then their whole
//    group is reflected through the mirror plane by one matrix. Left is left, as in a real mirror,
//    and our head (the camera) sways with the real head.
//  • The five rooms are stacked 40 m apart in height; each cut hides in a blackout or a white-out.

import { useMemo } from 'react'
import {
  AdditiveBlending, BackSide, BoxGeometry, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, DoubleSide, Group, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion,
  ShaderMaterial, SphereGeometry, TubeGeometry, Vector2, Vector3, type BufferGeometry, type Material, type Object3D,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { audio } from '../../audio/engine'
import type { SceneRange } from '../../content/film'
import { view } from '../../engine/anchors'
import { film } from '../../engine/director'
import { fx } from '../../engine/fx'
import { clamp, rng, smoothstep } from '../../engine/math'
import { makeTriggers } from '../../engine/triggers'
import { painted, triSet } from '../../gl/materials/painted'
import { Animator, drive, livePose, overlay, perform, performRoutine, seedOf, type MKey, type Routine } from '../../gl/motion/animator'
import { CH } from '../../gl/motion/channels'
import { useMotionLibrary } from '../../gl/motion/clips'
import { POSES, mixPose, newPose, preloadArms, useArm } from '../../gl/parts/arm'
import { preloadCast, useCastBuilder, type CastName } from '../../gl/parts/cast'
import { makeContacts } from '../../gl/parts/contact'
import { makeDust } from '../../gl/parts/Dust'
import { FIG, mixFigure, type FigurePose } from '../../gl/parts/figure'
import { canvasTex, glow, hemi, instanced, light, O2, useBaked, within, type Placement } from '../kit'
import { P as POSE } from '../poses'
import { povPlace } from '../pov'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { CamKey, SceneSpec, V3 } from '../types'

const CAST: CastName[] = ['yoki', 'dharmesh', 'kid_boy', 'kid_girl', 'man_shirt', 'man_jacket', 'kshitij']
preloadCast(CAST)
preloadArms(['adult'])

const O = new Vector3(O2.x, 0, O2.z - 760)
/** Floor height of each room. */
const Y = { studio: 0, stage: 40, cypher: 80, ward: 120 }
/** Scene times of the cuts. */
const CUT = { stage: 3.0, klass: 7.2, cypher: 9.2, ward: 11.25 }
const FREEZE = 6.3, CRACK = 10.92, END = 14

// ── routines (seconds of beat; every clip starts on a count) ──────────────────────────────
const HIPHOP: Routine = [{ clip: 'b_groove', x: 0, z: 0 }, { clip: 'b_top', x: 0, z: 0 }]
const CONTEMPORARY: Routine = [{ clip: 'c_phrase', x: 0, z: 0 }, { clip: 'c_leap', x: 0, z: 0 }, { clip: 'c_turn', x: 0, z: 0 }, { clip: 'c_fold', x: 0, z: 0 }]
// traded phrases: while one goes down to the floor the other keeps the groove
const TRADE_HIM: Routine = [{ clip: 'b_foot', x: 0, z: 0.5 }, { clip: 'b_top2', x: 0, z: 0 }]
const TRADE_D: Routine = [{ clip: 'b_top', x: 0, z: 0 }, { clip: 'b_power', x: 0, z: 0.5 }]
const FLOORWORK: Routine = [{ clip: 'b_foot', x: 0, z: 0 }, { clip: 'b_power', x: 0, z: 0 }]
/** The class learns one eight-count, over and over. */
const BASICS: Routine = [{ clip: 'b_top', x: 0, z: 0, from: 0, to: 4 }]
const NOD: MKey[] = [[0, { clip: 'idle_weight', loop: true }]]

/** Nataraja: on the right leg, the left lifted and swung across, right hand raised, left arm sweeping. */
const NATARAJA: FigurePose = {
  ...FIG.stand, pelvisFwd: [0, 0, 1], chestFwd: [0, 0, 1], headFwd: [0, 0, 1],
  thigh_r: [-0.12, -1, 0.28], calf_r: [-0.05, -1, -0.3], foot_r: [-0.2, -0.3, 1], thigh_l: [-0.45, -0.05, 0.9], calf_l: [-0.75, -0.55, 0.2], foot_l: [-0.7, -0.35, 0.6],
  upperarm_r: [-0.95, -0.15, 0.25], lowerarm_r: [-0.1, 1, 0.25], hand_r: [0, 1, 0.3], upperarm_l: [0.15, 0.1, 1], lowerarm_l: [-0.95, -0.1, 0.35], hand_l: [-0.7, -0.75, 0.1],
  spine_02: [0.1, 1, 0], spine_03: [0.12, 1, 0], neck_01: [0.08, 1, 0.1],
}
/** The audience's three attitudes (baked once). */
const CROWD = { stand: FIG.stand, cheer: POSE.handsUp, phone: POSE.phoneUp }
/** The child's arm before and after the correction. */
const ARM_LOW: FigurePose = { ...FIG.stand, headFwd: [0.2, 0.1, 1], upperarm_l: [0.8, -0.65, 0.1], lowerarm_l: [0.75, -0.6, 0.3], hand_l: [0.5, -0.8, 0.2], upperarm_r: [-0.8, -0.5, 0.1], lowerarm_r: [-0.9, -0.2, 0.3], hand_r: [-1, 0, 0.1] }
const ARM_LINE: FigurePose = { ...ARM_LOW, headFwd: [0.35, 0.25, 1], upperarm_l: [1, 0.08, 0.1], lowerarm_l: [1, 0.12, 0.12], hand_l: [1, 0.05, 0.1], upperarm_r: [-1, 0.05, 0.1], lowerarm_r: [-1, 0.1, 0.12], hand_r: [-1, 0, 0.1] }

// ── sets ──────────────────────────────────────────────────────────────────────────────────
const put = (g: Object3D, geo: BufferGeometry, mat: Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
  const m = new Mesh(geo, mat)
  m.position.set(x, y, z)
  m.rotation.set(rx, ry, rz)
  m.receiveShadow = true
  g.add(m)
  return m
}

/** The rehearsal studio as the mirror shows it: everything at z < 0 is reflection. */
function buildStudio() {
  const g = new Group()
  g.position.set(O.x, Y.studio, O.z)
  const wood = painted({ color: '#9a6c44', roughness: 0.28, tri: { set: triSet('woodfloor041'), scale: 0.55, normal: 0.35, rough: 0.5 }, spec: 1.1 })
  const wall = painted({ color: '#8b8680', roughness: 0.9, tri: { set: triSet('plaster001'), scale: 0.5, normal: 0.6, rough: 0.5 }, spec: 0.3 })
  const dark = painted({ color: '#1b1a1c', roughness: 0.5 })
  const rail = painted({ color: '#7a5030', roughness: 0.35, tri: { set: triSet('wood049'), scale: 2, normal: 0.4, rough: 0.3 } })
  put(g, new PlaneGeometry(11, 14), wood, 0, 0, -1.5, -Math.PI / 2)
  put(g, new PlaneGeometry(11, 8.5), wall, 0, 3.4, -4.2, Math.PI / 2)
  put(g, new PlaneGeometry(8.5, 3.4), wall, -5.2, 1.7, -4.2, 0, Math.PI / 2)
  put(g, new PlaneGeometry(8.5, 3.4), wall, 5.2, 1.7, -4.2, 0, -Math.PI / 2)
  // the far wall: three tall windows with real reveals
  const far: BufferGeometry[] = []
  const bx = (x0: number, y0: number, x1: number, y1: number) => { const b = new BoxGeometry(x1 - x0, y1 - y0, 0.24); b.translate((x0 + x1) / 2, (y0 + y1) / 2, -8.2); far.push(b) }
  bx(-5.3, 0, 5.3, 0.75); bx(-5.3, 2.9, 5.3, 3.4)
  for (const [a, b] of [[-5.3, -3.9], [-2.3, -0.8], [0.8, 2.3], [3.9, 5.3]]) bx(a, 0.75, b, 2.9)
  put(g, mergeGeometries(far), wall, 0, 0, 0)
  const pane = glow('#ffffff')
  for (const x of [-3.1, 0, 3.1]) {
    put(g, new PlaneGeometry(1.7, 2.2), pane, x, 1.83, -8.33)
    for (const dx of [-0.8, -0.27, 0.27, 0.8]) put(g, new BoxGeometry(0.04, 2.15, 0.05), dark, x + dx, 1.83, -8.25)
    for (const y of [0.78, 1.5, 2.2, 2.88]) put(g, new BoxGeometry(1.6, 0.04, 0.05), dark, x, y, -8.25)
  }
  // a barre along the far wall, the speaker, bags and a bottle by the wall
  put(g, new CylinderGeometry(0.022, 0.022, 10, 14), rail, 0, 1.02, -7.85, 0, 0, Math.PI / 2)
  for (const x of [-4.5, -1.5, 1.5, 4.5]) put(g, new CylinderGeometry(0.012, 0.012, 0.25, 8), dark, x, 1.02, -7.98, Math.PI / 2)
  const spk = new Group()
  put(spk, new BoxGeometry(0.42, 0.72, 0.36), dark, 0, 0.36, 0)
  const cone = painted({ color: '#3a393d', roughness: 0.6 })
  const woofers = [[0.24, 0.15], [0.55, 0.08]].map(([y, r]) => put(spk, new SphereGeometry(r, 26, 10, 0, 7, 0, 1.0), cone, 0, y, 0.19 - r * 0.55, Math.PI / 2))
  spk.position.set(-3.7, 0, -6.9)
  spk.rotation.y = 0.5
  g.add(spk)
  const cloth = painted({ color: '#3a4a5a', roughness: 0.95, detail: [0.3, 30, 0.3, 0.2] })
  put(g, new SphereGeometry(0.24, 20, 14), cloth, 3.6, 0.16, -7.5).scale.set(1.4, 0.75, 0.8)
  put(g, new CylinderGeometry(0.035, 0.035, 0.22, 16), painted({ color: '#7fb0c8', roughness: 0.15 }), 3.05, 0.11, -7.3)
  // ceiling tubes
  const tube = glow('#ffffff')
  for (const z of [-2.4, -5.4]) for (const x of [-2.4, 2.4]) put(g, new BoxGeometry(1.3, 0.04, 0.06), tube, x, 3.36, z)
  // the mirror itself: panels with thin seams, smudges and palm prints at hand height
  for (let x = -4.5; x <= 4.5; x += 1.5) put(g, new BoxGeometry(0.008, 2.6, 0.012), dark, x, 1.42, 0)
  put(g, new BoxGeometry(11, 0.14, 0.05), dark, 0, 0.07, 0)
  put(g, new BoxGeometry(11, 0.8, 0.05), wall, 0, 3.1, 0)
  const smudge = canvasTex(1024, 512, (c, W, H) => {
    const r = rng(5)
    c.clearRect(0, 0, W, H)
    for (let i = 0; i < 46; i++) {
      c.save()
      c.translate(r() * W, H * (0.3 + r() * 0.55)); c.rotate((r() - 0.5) * 1.2)
      c.strokeStyle = `rgba(255,255,255,${0.02 + r() * 0.05})`; c.lineWidth = 3 + r() * 9; c.lineCap = 'round'
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(30 + r() * 60, r() * 20, 60 + r() * 90, r() * 30); c.stroke()
      c.restore()
    }
    for (let i = 0; i < 5; i++) {
      c.save()
      c.translate(W * (0.2 + r() * 0.6), H * (0.45 + r() * 0.2)); c.rotate((r() - 0.5) * 0.5)
      c.fillStyle = 'rgba(255,255,255,0.07)'
      c.beginPath(); c.ellipse(0, 0, 11, 13, 0, 0, 7); c.fill()
      for (let f = 0; f < 4; f++) { c.beginPath(); c.ellipse(-9 + f * 6, -24 - (f === 1 || f === 2 ? 4 : 0), 2.4, 9, (f - 1.5) * 0.1, 0, 7); c.fill() }
      c.restore()
    }
  })
  put(g, new PlaneGeometry(10.4, 2.6), new MeshBasicMaterial({ map: smudge, transparent: true, depthWrite: false, color: '#8fa4ac', opacity: 0.22 }), 0, 1.42, 0.004)
  return { g, pane, tube, woofers }
}

/** A light cone whose edges and foot fade out (no hard silhouette). */
function beamCone(color: string, h: number, r: number) {
  const geo = new ConeGeometry(r, h, 48, 1, true)
  geo.translate(0, -h / 2, 0)
  const m = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, toneMapped: false,
    uniforms: { uColor: { value: new Color(color) }, uK: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `uniform vec3 uColor; uniform float uK; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ float f = clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0); gl_FragColor = vec4(uColor * uK * f * f * f * smoothstep(0.02, 0.75, vUv.y) * (0.3 + 0.7 * vUv.y), 1.0); }`,
  })
  return new Mesh(geo, m)
}

/** The black box: boards, a brick wall, a truss with lamps, and the front rows' heads. */
function buildStage(bodies: BufferGeometry[]) {
  const g = new Group()
  g.position.set(O.x, Y.stage, O.z)
  put(g, new PlaneGeometry(16, 10), painted({ color: '#6a5a50', roughness: 0.3, tri: { set: triSet('woodfloor041'), scale: 0.6, normal: 0.4, rough: 0.5 }, spec: 1.2 }), 0, 0, -1, -Math.PI / 2)
  put(g, new PlaneGeometry(16, 8), painted({ color: '#1d1718', roughness: 0.95, tri: { set: triSet('concrete034'), scale: 0.5, normal: 1, rough: 0.5 } }), 0, 4, -4.8)
  const steel = painted({ color: '#17171a', roughness: 0.5 })
  for (const y of [5.6, 6.0]) for (const z of [1.6, 2.0]) put(g, new CylinderGeometry(0.025, 0.025, 14, 8), steel, 0, y, z, 0, 0, Math.PI / 2)
  for (let x = -6.5; x < 7; x += 0.8) put(g, new BoxGeometry(0.02, 0.56, 0.02), steel, x, 5.8, 1.8, 0.7)
  const spots = [[-1.2, '#ffe6cc'], [1.2, '#ffe6cc'], [-4.2, '#ff3fa0'], [4.2, '#5f7cff']] as const
  const beams = spots.map(([x, c], i) => {
    const b = beamCone(c, 5.55, i < 2 ? 1.05 : 1.5)
    b.position.set(x, 5.6, i < 2 ? 1.4 : -2)
    g.add(b)
    put(g, new CylinderGeometry(0.13, 0.17, 0.3, 18), steel, x, 5.65, i < 2 ? 1.4 : -2)
    return b
  })
  // dark side curtains in folds
  const cur = new PlaneGeometry(3, 7, 60, 1), cp = cur.attributes.position
  for (let i = 0; i < cp.count; i++) cp.setZ(i, Math.sin(cp.getX(i) * 14) * 0.12)
  cur.computeVertexNormals()
  for (const s of [-1, 1]) put(g, cur, painted({ color: '#2a0c16', roughness: 1, side: DoubleSide, spec: 0.1 }), s * 6.6, 3.5, -1.5, 0, -s * 0.5)
  // the audience, from behind: real bodies, near-black and unlit so no lamp gives them away
  const r = rng(12), items: Placement[][] = [[], [], []], screens: BufferGeometry[] = []
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 13; i++) {
      const x = (i - 6) * 0.62 + (r() - 0.5) * 0.25, z = 4.9 + row * 0.8 + (r() - 0.5) * 0.2
      if (Math.abs(x) < 0.5) continue // the aisle we come down
      const k = r(), kind = k > 0.86 ? 2 : k > 0.72 ? 1 : 0
      const size = 0.94 + r() * 0.12
      // the pit is 85 cm below the boards
      items[kind].push({ p: [x, -0.85, z], r: [0, Math.PI + (r() - 0.5) * 0.4, 0], s: size })
    }
  const black = new MeshBasicMaterial({ color: '#060407' })
  bodies.forEach((b, i) => g.add(instanced(b, black, items[i])))
  for (const it of items[2]) { const p = new PlaneGeometry(0.075, 0.14); p.translate(it.p[0] + 0.1, 0.95, it.p[2] - 0.35); screens.push(p) }
  if (screens.length) put(g, mergeGeometries(screens), glow('#5a6c88'), 0, 0, 0)
  return { g, beams }
}

/** The cypher: a basement car park, one lamp, a square of lino taped to the concrete. */
function buildCypher() {
  const g = new Group()
  g.position.set(O.x, Y.cypher, O.z)
  const conc = painted({ color: '#57534e', roughness: 0.8, tri: { set: triSet('concrete034'), scale: 0.45, normal: 0.8, rough: 0.6 } })
  put(g, new PlaneGeometry(18, 18), conc, 0, 0, 0, -Math.PI / 2)
  put(g, new PlaneGeometry(18, 18), conc, 0, 2.9, 0, Math.PI / 2)
  for (const [x, z] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) put(g, new BoxGeometry(0.6, 2.9, 0.6), conc, x, 1.45, z)
  put(g, new PlaneGeometry(18, 2.9), conc, 0, 1.45, -7)
  const lino = canvasTex(1024, 1024, (c, W, H) => {
    const r = rng(3)
    c.fillStyle = '#5c3a32'; c.fillRect(0, 0, W, H)
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) { c.fillStyle = '#9a8d78'; c.fillRect(i * 128, j * 128, 128, 128) }
    // scuffs, all turning about the middle
    for (let i = 0; i < 260; i++) { c.strokeStyle = `rgba(${r() > 0.5 ? '20,16,14' : '230,220,200'},${r() * 0.16})`; c.lineWidth = 1 + r() * 5; c.beginPath(); const a = r() * 7; c.arc(W / 2 + (r() - 0.5) * 200, H / 2 + (r() - 0.5) * 200, 60 + r() * 420, a, a + r() * 0.8); c.stroke() }
    c.strokeStyle = '#9a9a96'; c.lineWidth = 26; c.strokeRect(6, 6, W - 12, H - 12)
  })
  put(g, new PlaneGeometry(3.4, 3.4), painted({ map: lino, roughness: 0.35 }), 0, 0.006, 0, -Math.PI / 2)
  put(g, new ConeGeometry(0.22, 0.16, 24, 1, true), painted({ color: '#1c2a24', roughness: 0.4, side: DoubleSide }), 0, 2.62, 0)
  put(g, new SphereGeometry(0.05, 14, 10), glow('#ffe0b0'), 0, 2.56, 0)
  // a boombox at the edge
  const box = painted({ color: '#222226', roughness: 0.4 })
  put(g, new BoxGeometry(0.62, 0.3, 0.16), box, -1.9, 0.15, -1.5, 0, 0.7)
  for (const d of [-0.19, 0.19]) put(g, new CylinderGeometry(0.1, 0.1, 0.02, 24), painted({ color: '#6a6a70', roughness: 0.35 }), -1.9 + d * 0.76 + 0.055, 0.15, -1.5 - d * 0.64 + 0.065, Math.PI / 2, 0, -0.7)
  return { g }
}

/** The X-ray: a left hand and wrist with two pins and a plate, drawn as film on a light box. */
const xray = () =>
  canvasTex(768, 1024, (c, W, H) => {
    const r = rng(8)
    c.fillStyle = '#05080c'; c.fillRect(0, 0, W, H)
    const soft = (x0: number, y0: number, x1: number, y1: number, w0: number, a: number) => { c.strokeStyle = `rgba(150,185,205,${a})`; c.lineCap = 'round'; c.lineWidth = w0; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke() }
    /** One long bone: flared ends, a brighter cortex, a darker core. */
    const bone = (x0: number, y0: number, x1: number, y1: number, w0: number, b = 1) => {
      const L = Math.hypot(x1 - x0, y1 - y0)
      c.save(); c.translate(x0, y0); c.rotate(Math.atan2(y1 - y0, x1 - x0))
      const path = () => { c.beginPath(); c.moveTo(0, -w0 * 0.62); c.quadraticCurveTo(L * 0.2, -w0 * 0.3, L * 0.5, -w0 * 0.3); c.quadraticCurveTo(L * 0.8, -w0 * 0.3, L, -w0 * 0.55); c.quadraticCurveTo(L + w0 * 0.25, 0, L, w0 * 0.55); c.quadraticCurveTo(L * 0.8, w0 * 0.3, L * 0.5, w0 * 0.3); c.quadraticCurveTo(L * 0.2, w0 * 0.3, 0, w0 * 0.62); c.quadraticCurveTo(-w0 * 0.25, 0, 0, -w0 * 0.62); c.closePath() }
      path(); c.fillStyle = `rgba(190,215,230,${0.5 * b})`; c.fill()
      c.strokeStyle = `rgba(235,246,252,${0.75 * b})`; c.lineWidth = w0 * 0.13; c.stroke()
      c.restore()
    }
    const palm: [number, number][] = [[470, 560], [415, 545], [358, 555], [305, 585]]
    const tips: [number, number][] = [[560, 190], [440, 120], [325, 165], [215, 280]]
    // flesh first (a blur of the hand's shape)
    c.filter = 'blur(9px)'
    soft(390, 1000, 390, 660, 190, 0.28)
    palm.forEach(([x, y], i) => soft(x, y, tips[i][0], tips[i][1], 62, 0.3))
    soft(500, 720, 640, 500, 66, 0.3)
    c.filter = 'none'
    // radius and ulna; the radius is broken clean across and steps aside
    bone(430, 1010, 436, 862, 60); bone(452, 846, 440, 742, 64); bone(335, 1010, 345, 752, 40)
    c.strokeStyle = 'rgba(3,6,10,0.95)'; c.lineWidth = 7
    c.beginPath(); c.moveTo(392, 868); c.lineTo(420, 850); c.lineTo(446, 862); c.lineTo(492, 842); c.stroke()
    // wrist bones
    for (const [x, y, s] of [[440, 715, 34], [395, 705, 30], [352, 715, 28], [452, 668, 26], [412, 655, 30], [366, 662, 28], [326, 680, 22]]) { c.beginPath(); c.ellipse(x, y, s * 0.72, s * 0.62, r(), 0, 7); c.fillStyle = 'rgba(190,215,230,0.5)'; c.fill(); c.strokeStyle = 'rgba(235,246,252,0.6)'; c.lineWidth = 4; c.stroke() }
    palm.forEach(([x, y], i) => {
      const [tx, ty] = tips[i]
      bone(400 + (x - 388) * 0.6, 640, x, y - 60, 30)
      const p = (t: number) => [x + (tx - x) * t, y - 72 + (ty - y + 72) * t] as const
      bone(...p(0), ...p(0.46), 27); bone(...p(0.5), ...p(0.76), 22); bone(...p(0.8), ...p(1), 17)
    })
    bone(470, 680, 545, 610, 30); bone(555, 600, 605, 535, 26); bone(612, 525, 645, 470, 20)
    // steel: a plate with screws and two long pins, the whitest things on the film
    c.fillStyle = '#fdffff'
    c.save(); c.translate(462, 860); c.rotate(0.04); c.fillRect(-13, -110, 26, 230)
    c.fillStyle = '#0a0e12'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(0, -92 + i * 39, 5, 0, 7); c.fill() }
    c.restore()
    c.strokeStyle = '#ffffff'; c.lineWidth = 7
    c.beginPath(); c.moveTo(560, 640); c.lineTo(392, 905); c.moveTo(300, 655); c.lineTo(470, 915); c.stroke()
    c.font = '600 54px monospace'; c.fillStyle = '#e8f4fa'; c.fillText('L', 60, 110)
    for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(200,220,235,${r() * 0.05})`; c.fillRect(r() * W, r() * H, 2, 2) }
  })

/** One calendar page: a month of days, crossed off by hand. */
const monthPage = (m: number) =>
  canvasTex(384, 512, (c, W, H) => {
    const r = rng(40 + m)
    c.fillStyle = '#efe9da'; c.fillRect(0, 0, W, H)
    c.fillStyle = '#a8281e'; c.fillRect(0, 0, W, 92)
    c.fillStyle = '#f4eedf'; c.font = '600 44px serif'; c.textAlign = 'center'
    c.fillText('S  M  T  W  T  F  S', W / 2, 62)
    c.font = '34px serif'
    const first = (m * 3 + 2) % 7
    for (let d = 0; d < 30; d++) {
      const x = 38 + ((d + first) % 7) * 51, y = 142 + Math.floor((d + first) / 7) * 62
      c.fillStyle = (d + first) % 7 === 0 ? '#a8281e' : '#2a2622'
      c.fillText(String(d + 1), x, y)
      c.strokeStyle = 'rgba(40,50,120,0.75)'; c.lineWidth = 3.5
      c.beginPath(); c.moveTo(x - 18, y - 28 + r() * 8); c.lineTo(x + 18, y + 4 + r() * 8); c.moveTo(x + 17, y - 27 + r() * 8); c.lineTo(x - 17, y + 5 + r() * 8); c.stroke()
    }
  })

function buildWard(shoes: Mesh) {
  const g = new Group()
  g.position.set(O.x, Y.ward, O.z)
  const wall = painted({ color: '#c9cfcb', roughness: 0.85, tri: { set: triSet('plaster001'), scale: 0.5, normal: 0.4, rough: 0.4 }, spec: 0.3 })
  const tile = painted({ color: '#a9b4b0', roughness: 0.25, tri: { set: triSet('concrete034'), scale: 0.6, normal: 0.2, rough: 0.3 } })
  const steel = painted({ color: '#b8bcc0', roughness: 0.2, metalness: 0.3, spec: 1.8 })
  put(g, new PlaneGeometry(7, 7), tile, 0, 0, -0.5, -Math.PI / 2)
  put(g, new PlaneGeometry(7, 3), wall, 0, 1.5, -3)
  put(g, new PlaneGeometry(7, 3), wall, -2.6, 1.5, 0, 0, Math.PI / 2)
  put(g, new PlaneGeometry(7, 3), wall, 2.6, 1.5, 0, 0, -Math.PI / 2)
  put(g, new PlaneGeometry(7, 7), wall, 0, 3, -0.5, Math.PI / 2)
  put(g, new BoxGeometry(5.2, 0.12, 0.02), painted({ color: '#4c7a72', roughness: 0.5 }), 0, 1.0, -2.99)
  // the light box
  put(g, new BoxGeometry(0.86, 1.12, 0.08), steel, -0.75, 1.78, -2.95)
  const film2 = new MeshBasicMaterial({ map: xray(), toneMapped: false })
  put(g, new PlaneGeometry(0.75, 1.0), film2, -0.75, 1.78, -2.905)
  // the calendar: five pages hung on one nail; four of them turn
  const pages = [0, 1, 2, 3, 4].map((m) => {
    const geo = new PlaneGeometry(0.34, 0.45, 1, 14)
    geo.translate(0, -0.225, 0)
    const p = put(g, geo, painted({ map: monthPage(m), roughness: 0.9, spec: 0.2 }), 0.42, 2.0, -2.965 - m * 0.003)
    // the blank back of the sheet (same geometry, so it curls along)
    p.add(new Mesh(geo, painted({ color: '#d8d2c4', roughness: 0.95, side: BackSide, spec: 0.2 })))
    return { p, base: (geo.attributes.position.array as Float32Array).slice() }
  })
  // the bed: a mattress, a sheet over two legs, a steel foot rail
  const sheetGeo = new PlaneGeometry(1.1, 2.1, 50, 70), sp = sheetGeo.attributes.position
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i), y = sp.getY(i)
    const legs = 0.12 * (Math.exp(-(((x - 0.14) / 0.1) ** 2)) + Math.exp(-(((x + 0.12) / 0.1) ** 2))) * smoothstep(-1.1, -0.5, y)
    const feet = 0.09 * Math.exp(-(((y - 0.8) / 0.16) ** 2)) * (Math.exp(-(((x - 0.15) / 0.1) ** 2)) + Math.exp(-(((x + 0.13) / 0.1) ** 2)))
    const folds = 0.012 * Math.sin(x * 22 + Math.sin(y * 5) * 2) * Math.sin(y * 7 + x * 4)
    sp.setZ(i, legs * (1 - smoothstep(0.9, 1.04, y)) + feet + folds - 0.3 * smoothstep(0.48, 0.56, Math.abs(x)))
  }
  sheetGeo.computeVertexNormals()
  put(g, sheetGeo, painted({ color: '#d5dad8', roughness: 0.95, side: DoubleSide, spec: 0.2, detail: [0.05, 120, 0.15, 0.05] }), 0, 0.68, -1.0, -Math.PI / 2)
  put(g, new BoxGeometry(1.0, 0.2, 2.1), wall, 0, 0.55, -1.0)
  for (const y of [0.75, 0.95]) put(g, new CylinderGeometry(0.016, 0.016, 1.06, 10), steel, 0, y, -2.12, 0, 0, Math.PI / 2)
  for (const x of [-0.53, 0.53]) put(g, new CylinderGeometry(0.018, 0.018, 1.0, 10), steel, x, 0.5, -2.12)
  // the drip: stand, bag, and the line down to the hand
  put(g, new CylinderGeometry(0.011, 0.011, 2.05, 10), steel, -0.98, 1.03, -1.25)
  put(g, new CylinderGeometry(0.007, 0.007, 0.3, 8), steel, -0.98, 2.05, -1.25, 0, 0, Math.PI / 2)
  const bag = put(g, new SphereGeometry(0.075, 20, 16), painted({ color: '#cfe0e2', roughness: 0.08, transparent: true, opacity: 0.55 }), -0.87, 1.88, -1.25)
  bag.scale.set(0.85, 1.6, 0.35)
  const line = new CatmullRomCurve3([[-0.36, 0.79, -0.98], [-0.47, 0.83, -1.03], [-0.62, 0.74, -1.12], [-0.8, 0.9, -1.2], [-0.87, 1.35, -1.25], [-0.87, 1.76, -1.25]].map(([x, y, z]) => new Vector3(x, y, z)))
  put(g, new TubeGeometry(line, 120, 0.0035, 8), painted({ color: '#dfe9ea', roughness: 0.1, transparent: true, opacity: 0.7 }), 0, 0, 0)
  // the same line as light: revealed from the hand upward
  const lit = put(g, new TubeGeometry(line, 120, 0.0045, 8), glow('#7fffd4'), 0, 0, 0)
  // the shoes, in the corner, dust on them
  shoes.position.set(1.75, 0, -2.55)
  shoes.rotation.y = 0.5
  g.add(shoes)
  return { g, pages, lit, film: film2, line }
}

/** The plaster: a rough sleeve from the knuckles to below the elbow, along +y. */
function plaster() {
  const pts = [[0.036, 0], [0.046, 0.004], [0.05, 0.03], [0.044, 0.085], [0.041, 0.12], [0.046, 0.2], [0.052, 0.3], [0.05, 0.315], [0.042, 0.318]].map(([x, y]) => new Vector2(x, y))
  const g = new LatheGeometry(pts, 40)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    // the bandage's turns
    const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.018 * Math.sin((y * 190 + a) * 1.0) + 0.01 * Math.sin(a * 5 + y * 40)
    p.setX(i, p.getX(i) * k * 1.06); p.setZ(i, p.getZ(i) * k * 0.94)
  }
  g.computeVertexNormals()
  return new Mesh(g, painted({ color: '#d9d5c8', roughness: 1, spec: 0.15, side: DoubleSide, detail: [0.12, 420, 0.12, 0.04] }))
}

const REFLECT = new Matrix4().set(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 2 * O.z, 0, 0, 0, 1)
const IDENT = new Matrix4()
/** Left hand from the right-hand rig: solved mirrored, then flipped through x = O.x − 0.36. */
const HX = O.x - 0.36
const FLIP = new Matrix4().set(-1, 0, 0, 2 * HX, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)

function Stage({ range: r }: { range: SceneRange }) {
  useMotionLibrary()
  const make = useCastBuilder(CAST)
  const guide = useArm('adult'), broken = useArm('adult', { kada: false })
  const P = useMemo(() => {
    // the figure keeps its cast type (face, grip) next to its animator
    const person = (n: CastName, i: number, soft = 0.45, dye?: Record<string, string>, scale = 1) => {
      const fig = make(n, { seed: seedOf(i), dye, scale })
      return Object.assign(new Animator(fig, { seed: seedOf(i), softness: soft, breath: 1, alive: 0.25 }), { fig })
    }
    return {
      him: person('yoki', 1), dharmesh: person('dharmesh', 2),
      kids: [person('kid_girl', 3, 1.5), person('kid_boy', 4, 1.6), person('kid_girl', 5, 1.4, { top: '#b84a5c' }, 1.06), person('kid_boy', 6, 1.7, { top: '#6a7a4c' }, 0.94)],
      pupil: make('kid_boy', { seed: 9, dye: { top: '#d8c25a' } }),
      ring: (['man_shirt', 'kshitij', 'man_jacket', 'dharmesh', 'man_shirt', 'kshitij'] as CastName[]).map((n, i) => person(n, 20 + i, 1, i > 3 ? { top: i === 4 ? '#8a3a2c' : '#3c5a78' } : undefined)),
    }
  }, [make])

  const crowd = useBaked(CROWD, { cell: 0.018 })
  const studio = useMemo(buildStudio, []), stage = useMemo(() => buildStage([crowd.stand, crowd.cheer, crowd.phone]), [crowd]), cypher = useMemo(buildCypher, [])
  const ward = useMemo(() => {
    // his real shoes: the model's own mesh, fitted to 29 cm, under a film of dust
    const src = make('yoki').parts.shoes as Mesh
    const geo = src.geometry.clone()
    for (const k of Object.keys(geo.attributes)) if (k.startsWith('skin')) geo.deleteAttribute(k)
    geo.morphAttributes = {}
    geo.computeBoundingBox()
    const b = geo.boundingBox!, s = new Vector3()
    b.getSize(s)
    const k = 0.29 / Math.max(s.x, s.y, s.z)
    const m = new Mesh(geo, painted({ color: '#a39d92', roughness: 1, spec: 0.1, detail: [0.2, 90, 0.2, 0.2] }))
    const holder = new Mesh()
    m.scale.setScalar(k)
    m.position.set((-(b.min.x + b.max.x) / 2) * k, -b.min.y * k, (-(b.min.z + b.max.z) / 2) * k)
    holder.add(m)
    return buildWard(holder)
  }, [make])
  const cast = useMemo(plaster, [])
  // everyone who dances lives in this group: reflected in the studio, plain elsewhere
  const floor = useMemo(() => {
    const g = new Group()
    g.matrixAutoUpdate = false
    return g
  }, [])
  const leftArm = useMemo(() => { const g = new Group(); g.matrixAutoUpdate = false; return g }, [])
  const haze = useMemo(() => [makeDust({ count: 900, center: [O.x, Y.stage + 2.5, O.z], size: [9, 5, 6], seed: 143, brightness: 1.2 }), makeDust({ count: 300, center: [O.x, Y.studio + 1.6, O.z - 4], size: [8, 3, 7], seed: 14, brightness: 0.6 }), makeDust({ count: 300, center: [O.x, Y.cypher + 1.4, O.z], size: [5, 2.6, 5], seed: 15, brightness: 0.8 })], [])
  const pools = useMemo(() => makeContacts(60), [])
  const trig = useMemo(() => makeTriggers(), [])
  const armPose = useMemo(newPose, [])
  const T = useMemo(() => ({ f: new Vector3(), a: new Vector3(), b: new Vector3(), c: new Vector3(), look: new Vector3(), up: new Vector3(), q: new Quaternion(), m: new Matrix4(), held: 0, sx: 0, sy: 0 }), [])

  useSceneFrame(r, (u) => {
    const cam = view.camera
    if (!cam) return
    const p = trig.step(u), k = film.clock
    // seconds on the music; `pulse` = a soft hit at the top of every beat
    const bt = audio.beatClock()
    const pulse = Math.exp(-((bt % 0.5) / 0.5) * 5), snare = Math.exp(-(((bt + 0.5) % 1) / 1) * 7)
    const room = u < CUT.stage ? 'studio' : u < CUT.klass ? 'stage' : u < CUT.cypher ? 'class' : u < CUT.ward ? 'cypher' : 'ward'
    const inStudio = room === 'studio' || room === 'class'
    studio.g.visible = inStudio
    stage.g.visible = room === 'stage'
    cypher.g.visible = room === 'cypher'
    ward.g.visible = cast.visible = leftArm.visible = room === 'ward'
    haze[0].visible = room === 'stage'; haze[1].visible = inStudio; haze[2].visible = room === 'cypher'
    floor.visible = room !== 'ward'
    P.him.fig.root.visible = room !== 'ward'
    P.dharmesh.fig.root.visible = room === 'stage'
    P.kids.forEach((a) => (a.fig.root.visible = room === 'class'))
    P.ring.forEach((a) => (a.fig.root.visible = room === 'cypher'))
    P.pupil.root.visible = room === 'class'
    guide.root.visible = false

    // solve everyone in the real room first
    floor.matrix.copy(IDENT)
    floor.updateMatrixWorld(true)
    const him = P.him

    if (inStudio) {
      const day = room === 'class'
      if (!day) performRoutine(him, HIPHOP, bt, T.f.set(0, 0, -1), O.x, O.z + 2.3)
      else {
        performRoutine(him, BASICS, bt, T.f.set(0, 0, -1), O.x, O.z + 2.5)
        // half a beat late, and looser; the smallest one is the latest
        P.kids.forEach((a, i) => {
          performRoutine(a, BASICS, bt - 0.2 - i * 0.045, T.f.set(0, 0, -1), O.x + [-1.75, 1.55, -0.85, 0.75][i], O.z + [3.7, 3.6, 5.0, 4.9][i], 0.35, 0.7)
          a.fig.face('smile', 0.5 + 0.4 * Math.sin(k * 0.7 + i * 2))
        })
      }
      // our head moves with his (a third of it: a mirror, not a fairground)
      him.fig.bonePos('head', T.a)
      const f = 1 - Math.exp(-film.dt * 9)
      T.sx += (clamp(T.a.x - O.x, -0.8, 0.8) * 0.3 - T.sx) * f
      T.sy += (clamp(T.a.y - 1.6, -0.9, 0.3) * 0.3 - T.sy) * f
      const near = within(u, r.length) * (day ? 1 - smoothstep(8.1, 8.4, u) : 1)
      cam.position.x += T.sx * near
      cam.position.y += (T.sy - pulse * 0.008) * near
      cam.rotateZ(-T.sx * 0.09 * near)
      cam.updateMatrixWorld()
      floor.matrix.copy(REFLECT)
      // light: evening tubes and a sodium window; or morning through the windows
      const open = day ? 1 : smoothstep(0.0, 0.35, u)
      ;(studio.tube as MeshBasicMaterial).color.setScalar(day ? 0.5 : 2.2 * open)
      ;(studio.pane as MeshBasicMaterial).color.set(day ? '#ffeccb' : '#1b2740').multiplyScalar(day ? 1.15 : 0.8)
      studio.woofers.forEach((m) => m.scale.setScalar(1 + pulse * 0.05))
      hemi(day ? [0.5, 0.46, 0.4] : [0.34, 0.36, 0.4], day ? [0.24, 0.18, 0.12] : [0.16, 0.12, 0.09], open)
      const y = Y.studio
      if (day) {
        for (const x of [-3.1, 0, 3.1]) light(O.x + x, y + 2.1, O.z - 7.3, 8, '#ffdca8', 5)
        light(O.x, y + 2.8, O.z - 0.6, 8, '#fff0dc', 9)
        light(O.x - 0.4, y + 1.9, O.z + 2.4, 3.5, '#ffe8cc', 2.2)
      } else {
        for (const z of [-2.4, -5.4]) for (const x of [-2.4, 2.4]) light(O.x + x, y + 3.1, O.z + z, 7.5, '#e8f0ff', 6 * open)
        light(O.x, y + 1.9, O.z - 0.9, 4.5, '#ffd8b0', 2.4 * open)
        light(O.x - 3.1, y + 1.6, O.z - 7.6, 5, '#ff9a4c', 2.2 * open)
      }
      // the correction: a child just in front of us; his arm drops, our hand takes it to the line
      const show = smoothstep(8.1, 8.35, u)
      P.pupil.root.visible = day && u > 8.05
      if (P.pupil.root.visible) {
        const lift = smoothstep(8.5, 8.85, u)
        const a = livePose(P.pupil, mixFigure(ARM_LOW, ARM_LINE, lift), T.a.set(O.x - 0.1 + (1 - show) * -2.4, 0, O.z + 1.8), T.f.set(0.1, 0, 1))
        a.lookAt = cam.position
        P.pupil.face('smile', smoothstep(8.8, 9.0, u))
        P.pupil.bonePos('hand_l', T.b).lerp(P.pupil.bonePos('lowerarm_l', T.c), 0.3)
        cam.worldToLocal(T.b)
        guide.root.visible = show > 0.2
        mixPose(POSES.open, POSES.cradle, 0.5, armPose)
        const come = smoothstep(8.28, 8.48, u) * (1 - smoothstep(8.95, 9.15, u))
        povPlace(guide, {
          shoulder: [0.24, -0.34, 0.1], wrist: [T.b.x + 0.07 + (1 - come) * 0.15, T.b.y - 0.1 - (1 - come) * 0.35, T.b.z + 0.1 + (1 - come) * 0.15],
          pole: [0.7, -0.7, 0.2], fingers: [-0.55, 0.45, -0.7], palm: [-0.2, 0.95, 0.2],
        }, armPose)
      }
    } else if (room === 'stage') {
      const y = Y.stage
      const trade = smoothstep(5.0, 5.15, u)
      const hold = smoothstep(FREEZE - 0.06, FREEZE, u)
      if (hold <= 0) T.held = bt
      const list = trade > 0.5
      const eye = hold > 0 ? cam.position : null
      for (const [a, s, lst, late] of [[him, -1, list ? TRADE_HIM : CONTEMPORARY, 0], [P.dharmesh, 1, list ? TRADE_D : CONTEMPORARY, 0.04]] as const) {
        a.lookAt = eye
        a.lookWeight = hold
        a.lift *= 1 - hold
        performRoutine(a, lst, T.held - late, T.f.set(-s * 0.12, 0, 1), O.x + s * 1.15, O.z - (list ? 0.5 : 0), 0.45, 1 - 0.0, y, (t) => overlay(t, NATARAJA, hold))
      }
      // the change of phrase hides in the dip of the spots
      const dip = 1 - 0.95 * Math.exp(-(((u - 5.06) / 0.05) ** 2))
      const open = smoothstep(3.02, 3.25, u) * dip
      const [s0, s1, mag, blu] = stage.beams
      const K = (b: Mesh, v: number) => ((b.material as ShaderMaterial).uniforms.uK.value = v)
      const groove = list ? 0.55 + 0.45 * pulse : 1
      K(s0, 0.13 * open * groove); K(s1, 0.13 * open * groove)
      K(mag, 0.26 * open * (list ? 0.3 + 0.7 * snare : 0.8) * (1 - hold)); K(blu, 0.24 * open * (list ? 0.3 + 0.7 * pulse : 0.6) * (1 - hold))
      hemi([0.05, 0.03, 0.05], [0.02, 0.012, 0.02])
      for (const x of [-1.2, 1.2]) light(O.x + x, y + 4.2, O.z + 2.3, 8, '#ffe4c8', 17 * open * groove)
      light(O.x - 3.6, y + 2.6, O.z - 1.6, 7.5, '#ff3fa0', 5.5 * open * (1 - 0.7 * hold))
      light(O.x + 3.6, y + 2.8, O.z - 1.8, 7.5, '#5f7cff', 5.5 * open * (1 - 0.7 * hold))
      light(O.x, y + 0.9, O.z + 3.4, 6, '#ffd0b0', 4.5 * open)
      // the roar: lamps flare up out of the freeze into morning
      const roar = smoothstep(6.95, CUT.klass, u)
      fx.flash += roar * roar * 0.95
    } else if (room === 'cypher') {
      const y = Y.cypher
      P.ring.forEach((a, i) => {
        const ang = -2.35 + i * 0.94, R = 2.45 + (i % 2) * 0.35
        a.lookAt = him.fig.bonePos('pelvis', T.look)
        T.look.y = Math.max(T.look.y, y + 1.15)
        a.lookWeight = 0.8
        const at = T.a.set(O.x + Math.sin(ang) * R, y, O.z - Math.cos(ang) * R * 0.95)
        // they nod on the beat, knees giving a little
        drive(a, NOD, u, at, T.f.set(O.x - at.x, 0, O.z - at.z).normalize(), i * 1.7, (t) => { t[CH.headFwd * 3 + 1] -= 0.22 * pulse })
        a.fig.face(u > CRACK ? 'sad' : 'shout', u > CRACK ? 1 : 0.5 * snare)
      })
      // footwork on the clock, then the freeze on the scroll
      const go = smoothstep(10.12, 10.26, u)
      const ft = 1.9 + 1.45 * smoothstep(10.16, 10.66, u) + 0.22 * clamp((u - 10.66) / (CRACK - 10.66))
      const fall = smoothstep(CRACK, CRACK + 0.14, u)
      if (go <= 0) T.held = bt
      if (go < 1) performRoutine(him, FLOORWORK, T.held, T.f.set(0, 0, 1), O.x, O.z, 0.35, 1, y, undefined)
      if (go > 0) perform(him, { clip: 'b_freeze', t: ft + fall * 0.5, x: O.x, z: O.z }, T.f.set(0, 0, 1), null, 0, 1, y, (t) => {
        // the arm gives way at the wrist and the elbow
        if (fall > 0) overlay(t, { upperarm_l: [0.8, -0.35, 0.3], lowerarm_l: [-0.5, -0.5, 0.6] }, fall)
      })
      him.fig.grip.l = 0.25 * (1 - go)
      // INTO HIS EYES: at his head, looking along the planted arm; his "up" points at the floor
      const inK = smoothstep(10.5, 10.74, u)
      if (inK > 0) {
        him.fig.bonePos('head', T.a); him.fig.bonePos('neck_01', T.b); him.fig.bonePos('hand_l', T.c)
        T.up.copy(T.a).sub(T.b).normalize()
        T.a.addScaledVector(T.up, 0.07)
        T.f.copy(T.c).sub(T.a).normalize()
        // just in front of the face, so the face itself is never in shot
        T.a.addScaledVector(T.f, 0.13)
        T.c.addScaledVector(T.f, 0.1)
        T.m.lookAt(T.a, T.c, T.up)
        T.q.setFromRotationMatrix(T.m)
        cam.position.lerp(T.a, inK)
        cam.quaternion.slerp(T.q, inK)
        // strain, then the drop
        cam.position.y -= fall * 0.25
        cam.rotateZ(fall * 0.9 + Math.sin(k * 31) * 0.006 * inK)
        cam.updateMatrixWorld()
      }
      hemi([0.16, 0.15, 0.14], [0.08, 0.06, 0.05])
      // a bounce off the lino, so the arm that breaks is readable
      if (inK > 0) light(T.c.x + 0.2, y + 0.45, T.c.z + 0.3, 1.8, '#ffd9b0', 2.2 * inK * (1 - fall))
      const lamp = smoothstep(9.2, 9.35, u) * (1 - smoothstep(CRACK, CRACK + 0.08, u) * 0.6)
      light(O.x, y + 2.45, O.z, 6.5, '#ffdcae', 8.5 * lamp)
      light(O.x + 0.6, y + 1.7, O.z + 2.6, 6, '#ffcf9c', 7 * lamp)
      light(O.x - 4, y + 2, O.z - 3, 7, '#4c7cff', 3 * lamp)
      light(O.x + 3.5, y + 1.6, O.z + 2.5, 6, '#ff7a3c', 2.4 * lamp)
      fx.black += smoothstep(CRACK + 0.08, CRACK + 0.17, u)
      if (u > CRACK) fx.shake += 0.03
      fx.ca += fall * 2
    } else {
      // ── the ward ─────────────────────────────────────────────────────────────────────
      const y = Y.ward, w = smoothstep(CUT.ward + 0.05, CUT.ward + 0.55, u), out = smoothstep(13.35, END - 0.05, u)
      fx.black += 1 - w + smoothstep(13.72, 13.97, u) * within(u, r.length)
      hemi([0.4, 0.43, 0.44], [0.2, 0.21, 0.2], w * (1 - out * 0.85))
      light(O.x + 0.6, y + 2.8, O.z - 1.4, 6, '#eaf6ff', 4.5 * w * (1 - out * 0.9))
      light(O.x - 0.75, y + 1.75, O.z - 2.3, 2.6, '#cfe8ff', 2.6 * w)
      light(O.x + 1.9, y + 1.1, O.z - 1.6, 3, '#ffe2b8', 2.2 * smoothstep(12.5, 12.9, u) * (1 - out))
      ward.film.color.setScalar((1.25 + 0.04 * Math.sin(k * 50)) * w * (1 - out * 0.7))
      // the hand he broke, in plaster on the sheet: the right-hand rig solved, then flipped
      leftArm.matrix.copy(IDENT)
      leftArm.updateMatrixWorld(true)
      mixPose(POSES.relaxed, POSES.cradle, 0.35 + 0.05 * Math.sin(k * 0.9), armPose)
      broken.setPose(armPose)
      const X = (x: number) => 2 * HX - (O.x + x)
      const wrist = T.a.set(X(-0.34), y + 0.765, O.z - 0.86), shoulder = T.b.set(X(-0.3), y + 0.8, O.z - 0.3)
      broken.place({ shoulder, wrist, pole: new Vector3(1, -0.15, 0), fingers: new Vector3(0.05, -0.04, -1), palm: new Vector3(0.1, -1, 0) })
      leftArm.matrix.copy(FLIP)
      leftArm.matrixWorldNeedsUpdate = true
      leftArm.updateMatrixWorld(true)
      cast.position.set(O.x - 0.345, y + 0.765, O.z - 0.945)
      cast.rotation.set(Math.PI / 2 - 0.02, 0, 0.05)
      // four pages lift, curl and fall
      ward.pages.forEach(({ p: pg, base }, i) => {
        const t = smoothstep(12.02 + i * 0.17, 12.22 + i * 0.17, u)
        pg.visible = i === 4 || t < 1
        const pos = pg.geometry.attributes.position
        if (i < 4) for (let j = 0; j < pos.count; j++) {
          const yy = base[j * 3 + 1], s = -yy / 0.45, a = t * 2.6 * s
          pos.setXYZ(j, base[j * 3], yy * Math.cos(a), -yy * Math.sin(a) * 0.8)
        }
        pos.needsUpdate = true
        pg.position.y = 2.0 - smoothstep(0.75, 1, t) * 0.0
      })
      // the drip line wakes up: light climbs it from the hand and leaves with us
      const lit = smoothstep(13.1, 13.65, u)
      ward.lit.visible = lit > 0.002
      ward.lit.geometry.setDrawRange(0, Math.floor((ward.lit.geometry.index!.count * lit) / 48) * 48)
      if (lit > 0) { ward.line.getPointAt(lit, T.c); light(O.x + T.c.x, y + T.c.y, O.z + T.c.z + 0.12, 1.6, '#7fffd4', 2.4 * lit) }
    }
    // contact shadows, in the same (perhaps reflected) space as the dancers
    pools.begin()
    const fy = room === 'stage' ? Y.stage : room === 'cypher' ? Y.cypher : Y.studio
    if (room !== 'ward') for (const a of [P.him, P.dharmesh, ...P.kids, ...P.ring]) if (a.fig.root.visible) pools.body(a.fig, fy)
    pools.end()
    floor.matrixWorldNeedsUpdate = true
    floor.updateMatrixWorld(true)

    // the blackouts and white-outs that cut the rooms together, each on its own u
    const cutBlack = (c: number, a = 0.09, b = 0.12) => smoothstep(c - a, c - 0.01, u) * (1 - smoothstep(c + 0.01, c + b, u))
    fx.black += cutBlack(CUT.stage) + cutBlack(CUT.cypher)
    fx.flash += (u >= CUT.klass ? 1 - smoothstep(CUT.klass, CUT.klass + 0.35, u) : 0) * 0.95

    // ── sounds (the beat itself is a bed: audio/cues.ts) ────────────────────────────────
    const at = (x: number, name: Parameters<typeof audio.cue>[0], o: Parameters<typeof audio.cue>[1]) => { if (trig.crossed(p, u, x)) audio.cue(name, o) }
    // soles on boards, on the off-beats
    if (room !== 'ward' && u < CRACK && Math.floor(bt * 2) !== Math.floor((bt - film.dt) * 2) && Math.floor(bt * 2) % 3 === 1) audio.cue('squeak', { gain: 0.1, rate: 1.2 + 0.4 * Math.sin(bt * 5), pan: 0.3 * Math.sin(bt) })
    at(0.5, 'breath', { gain: 0.3 }); at(1.8, 'breath', { gain: 0.35 })
    at(3.0, 'thud', { gain: 0.6, wet: 0.8 })
    at(FREEZE - 0.02, 'enter', { gain: 0.25, wet: 0.9 })
    at(6.72, 'applause', { gain: 0.9, wet: 0.7 })
    ;[7.6, 8.0].forEach((x) => at(x, 'clap', { gain: 0.3 }))
    at(8.9, 'laugh', { gain: 0.2, rate: 1.35 })
    at(9.5, 'clap', { gain: 0.4, wet: 0.6 }); at(10.3, 'applause', { gain: 0.3, rate: 1.1 })
    at(CRACK, 'snap', { gain: 1, wet: 0.1 })
    at(CRACK + 0.07, 'bodyFall', { gain: 0.9, wet: 0.2 })
    at(CRACK + 0.1, 'tinnitus', { gain: 0.8, wet: 0 })
    ;[12.1, 12.27, 12.44, 12.61].forEach((x, i) => at(x, i % 2 ? 'rustle1' : 'rustle0', { gain: 0.35 }))
    if (room === 'ward' && Math.floor(k / 1.1) !== Math.floor((k - film.dt) / 1.1)) audio.cue('drip1', { gain: 0.12, rate: 1.6, wet: 0.5 })
    at(13.15, 'buzz', { gain: 0.25 })
  })

  return (
    <SceneRoot range={r}>
      {/* people are attached here, not in useMemo: StrictMode runs a memo twice and keeps the emptied group */}
      <primitive object={floor}>
        {[P.him, P.dharmesh, ...P.kids, ...P.ring].map((a, i) => <primitive key={i} object={a.fig.root} />)}
        <primitive object={pools.mesh} />
      </primitive>
      <primitive object={leftArm}><primitive object={broken.root} /></primitive>
      {[studio.g, stage.g, cypher.g, ward.g, cast, P.pupil.root, guide.root, ...haze].map((o, i) => <primitive key={i} object={o} />)}
    </SceneRoot>
  )
}

const v = (y: number, x: number, dy: number, z: number): V3 => [O.x + x, y + dy, O.z + z]
const s = (x: number, y: number, z: number) => v(Y.studio, x, y, z)
const g = (x: number, y: number, z: number) => v(Y.stage, x, y, z)
const c = (x: number, y: number, z: number) => v(Y.cypher, x, y, z)
const h = (x: number, y: number, z: number) => v(Y.ward, x, y, z)

const keys: CamKey[] = [
  // A: the mirror
  { u: 0, pos: s(0.1, 1.58, 2.9), at: s(0, 1.0, -3), fov: 44, cut: true },
  { u: 1.5, pos: s(-0.1, 1.5, 2.3), at: s(0, 0.95, -3), fov: 40 },
  { u: CUT.stage - 0.005, pos: s(0.05, 1.45, 1.5), at: s(0, 0.95, -3), fov: 38 },
  // B: up the aisle, round the two of them, in for the freeze
  { u: CUT.stage, pos: g(0.0, 0.75, 7.6), at: g(0, 1.3, 0), fov: 42, cut: true },
  { u: 3.6, pos: g(0, 0.85, 4.5), at: g(0, 1.2, 0), fov: 44 },
  { u: 4.0, pos: g(-0.9, 0.95, 3.9), at: g(0, 1.05, 0), fov: 46, roll: 0.03 },
  { u: 5.0, pos: g(1.5, 0.8, 4.0), at: g(0, 0.95, -0.1), fov: 48, roll: -0.03 },
  { u: 5.8, pos: g(0.3, 0.55, 3.5), at: g(0, 0.8, 0), fov: 52 },
  { u: FREEZE, pos: g(0, 0.95, 4.1), at: g(0, 1.05, 0), fov: 44, tension: 0.8 },
  { u: CUT.klass - 0.005, pos: g(0, 1.0, 3.5), at: g(0, 1.1, 0), fov: 42, tension: 0.8 },
  // C: the mirror again, by day, then one child
  { u: CUT.klass, pos: s(0, 1.58, 2.6), at: s(0, 0.9, -3.4), fov: 50, cut: true },
  { u: 8.1, pos: s(0.05, 1.5, 2.5), at: s(0, 0.9, -3.4), fov: 48 },
  { u: 8.5, pos: s(0.14, 1.42, 2.55), at: s(0.06, 1.04, 1.75), fov: 58, tension: 0.6 },
  { u: CUT.cypher - 0.005, pos: s(0.14, 1.4, 2.5), at: s(0.06, 1.08, 1.75), fov: 56, tension: 0.6 },
  // D: inside the ring, low; he is carried over by the scene itself for the freeze
  { u: CUT.cypher, pos: c(0.5, 0.9, 2.9), at: c(0, 0.6, 0), fov: 54, cut: true, hand: 2.2 },
  { u: 9.8, pos: c(-1.0, 0.5, 2.1), at: c(0, 0.55, 0), fov: 56, hand: 2.2 },
  { u: 10.4, pos: c(0.5, 0.45, 2.0), at: c(0, 0.75, 0), fov: 58, hand: 1.6 },
  { u: CUT.ward - 0.005, pos: c(0.5, 0.45, 1.8), at: c(0, 0.75, 0), fov: 62, hand: 1 },
  // E: lying still
  { u: CUT.ward, pos: h(-0.35, 1.5, -0.6), at: h(-0.75, 1.78, -3), fov: 40, cut: true, hand: 0.4 },
  { u: 11.75, pos: h(-0.4, 1.5, -0.75), at: h(-0.75, 1.76, -3), fov: 38, hand: 0.4 },
  { u: 12.05, pos: h(0.0, 1.45, -0.7), at: h(0.36, 1.72, -3), fov: 34, tension: 0.4, hand: 0.4 },
  { u: 12.55, pos: h(0.05, 1.42, -0.7), at: h(0.46, 1.68, -3), fov: 34, tension: 0.4, hand: 0.4 },
  { u: 12.85, pos: h(0.5, 1.3, -0.9), at: h(1.75, 0.08, -2.5), fov: 17, tension: 0.6, hand: 0.4 },
  { u: 13.1, pos: h(-0.05, 1.3, -0.2), at: h(-0.36, 0.76, -0.95), fov: 44, tension: 0.4, hand: 0.4 },
  { u: 13.45, pos: h(-0.15, 1.18, -0.45), at: h(-0.6, 0.85, -1.12), fov: 40, hand: 0.3 },
  { u: END, pos: h(-0.6, 1.6, -0.85), at: h(-0.87, 1.9, -1.25), fov: 34, hand: 0.2 },
]

export const stageSpec: SceneSpec = {
  id: 'p2.stage',
  Component: Stage,
  camera: keys,
  look: [
    { u: 0, veilBlack: 0.9, veilWhite: 0, exposure: 0.1, saturation: 1.0, contrast: 1.12, paint: 0.28, ink: 0.2, inkFar: 20, bloom: 0.8, vignette: 0.5, paper: 0.12, grain: 0.35, lift: 0.01, tint: [1.0, 0.99, 0.97] },
    { u: 0.4, veilBlack: 0 },
    { u: 2.99, saturation: 1.0, bloom: 0.8 },
    { u: 3.0, saturation: 1.2, bloom: 1.0, tint: [1.04, 0.96, 1.01] },
    { u: 7.19, saturation: 1.2, bloom: 1.0, tint: [1.04, 0.96, 1.01] },
    { u: 7.2, saturation: 1.02, bloom: 0.7, tint: [1.04, 1.0, 0.94] },
    { u: 9.19, saturation: 1.02, tint: [1.04, 1.0, 0.94] },
    { u: 9.2, saturation: 1.0, tint: [1.0, 0.98, 0.96] },
    { u: 11.2, saturation: 1.0, tint: [1.0, 0.98, 0.96], contrast: 1.12 },
    { u: 11.25, saturation: 0.55, tint: [0.96, 1.01, 1.03], contrast: 1.04, vignette: 0.35 },
    { u: END, saturation: 0.7, tint: [0.96, 1.02, 1.03] },
  ],
  fog: { color: '#070506', near: 12, far: 34 },
}
