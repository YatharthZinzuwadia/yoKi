// 04.6 — SHIVI · the bite, and the leaving (creator, 2026-12-10: "I left"). One room we keep
// returning to (crimson and black, a red neon sign through the window, fairy lights), with two
// incidents opening off it. Eight beats, 18 units:
//  1. HEAT (0–3.2): three nights cut together like a music video; the neon changes colour each
//     night. She kneels on the bed, her long nails down our chest, laughing in our ear. She bites
//     our LEFT shoulder; we turn to look at the mark (the bite sigil lights).
//  2. ALWAYS THERE (3.2–5.6): the ward bleeds into her room (the voices crawl on her walls, the
//     walls breathe in). She holds our face in both hands and talks; her subtitles arrive empty.
//  3. THE WEIGHT (5.6–7.2): the phone face-up on the sheet, family, work and money stacking; the
//     friends' chat silent. On her wall our shadow is smaller than hers.
//  4. THE BREAKS (7.2–8.6): a crimson line from our hand to hers snaps and is knotted back, three
//     times. The knots stay, and the line gets shorter.
//  5. DEHRADUN (8.6–11.4): alone, the room dark. Calls ring out; unreachable; not delivered. Then a
//     video call connects: far away, in a dim room, she is curled with her head in another man's
//     lap, his hand in her hair. He is a shape, a hand, a jaw. Our thumb hovers. We say nothing.
//  6. THE TATTOO (11.4–14.2): a cramped, unsafe parlour, a bare bulb, a stained reclining chair. She
//     lies back in a thin bra, micro shorts and a see-through top while a stranger's hands work on
//     her lower collarbone; the machine's buzz fills everything; ink and a bead of blood. We sit on a
//     plastic stool across the room, fist locked, the kada pressing in. We stay.
//  7. REASSURANCE (14.2–16.2): back in her room, both her hands flat on our chest. "You're not a bad
//     person. You're just misunderstood." The camera cannot hold her eyes. (These hands push us in
//     04.8.)
//  8. THE LEAVING (16.2–18): we stand, take the keys, walk to the door. She stays on the bed. The
//     crimson line runs out under the door and goes dark; under the door, sunlight.
//
// HOW: Shivi is the real cast figure (her GLB carries both outfits; parts are shown per beat) on
// mocap and poses through the animator, with two-bone IK for hands on our chest and face. The video
// call is a second little scene (never mounted in the film's scene, so its own lights change
// nothing there) rendered into a low-resolution texture on the phone, pixelated like a bad call.

import { useEffect, useMemo } from 'react'
import { AmbientLight, BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, NearestFilter, PerspectiveCamera, PlaneGeometry, PointLight, Quaternion, Scene, Vector3, WebGLRenderTarget } from 'three'
import { useThree } from '@react-three/fiber'
import { audio } from '../../audio/engine'
import type { SceneRange } from '../../content/film'
import { view } from '../../engine/anchors'
import { film } from '../../engine/director'
import { fx } from '../../engine/fx'
import { range, smoothstep } from '../../engine/math'
import { makeTriggers } from '../../engine/triggers'
import { painted } from '../../gl/materials/painted'
import { Animator, drive, type MKey } from '../../gl/motion/animator'
import { clipPose, useMotionLibrary } from '../../gl/motion/clips'
import { POSES, preloadArms, useArm } from '../../gl/parts/arm'
import { preloadCast, useCastBuilder } from '../../gl/parts/cast'
import type { FigurePose } from '../../gl/parts/figure'
import { bx, cy, makeSet, rb, sp } from '../../gl/parts/setkit'
import { street } from '../../gl/parts/street'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { SceneSpec } from '../types'
import { phoneScreen, wallWriting } from '../draw'
import { camDir, camPoint, canvasTex, glow, hemi, light, O4, within } from '../kit'
import { P } from '../poses'

preloadArms(['adult'])
preloadCast(['shivi', 'yoki', 'man_shirt', 'man_jacket'])

/** Her room (centre of the floor). The parlour is a separate set beside it, reached by cuts. */
const OH = new Vector3(O4.x, 0, O4.z - 1200)
const OT = new Vector3(O4.x + 14, 0, O4.z - 1200)
/** Room bounds: walls at x = ±RX, back wall z = ZB, front wall z = ZF; the door on the left wall at z = DZ. */
const RX = 2.2, ZB = -3, ZF = 1.5, DZ = 0.3
/** Bed top height. */
const BED = 0.5

// beat boundaries
const THERE = 3.2, WEIGHT = 5.6, BREAKS = 7.2, CALL = 8.6, TATTOO = 11.4, REASSURE = 14.2, LEAVE = 16.2
/** The three nights of the heat beat (each a cut with its own neon colour), and the bite. */
const NIGHTS = [0, 1.1, 2.0], BITE = 2.45
const NEON = ['#ff2e4d', '#d02aff', '#ff5a2e', '#ff2e4d']
/** The line's snaps (each knotted back after a beat). */
const SNAPS = [7.55, 7.95, 8.3]

/** Lying back in the tattoo chair: the sitting legs, the spine laid back on the reclined back. */
const RECLINED: FigurePose = {
  ...P.sitChair,
  spine_01: [0, 0.75, -0.66], spine_02: [0, 0.7, -0.7], spine_03: [0, 0.7, -0.7], neck_01: [0, 0.9, -0.3],
  upperarm_l: [0.3, -0.5, -0.8], lowerarm_l: [0.1, -0.2, 1], hand_l: [0, -0.2, 1],
  upperarm_r: [-0.3, -0.5, -0.8], lowerarm_r: [-0.1, -0.2, 1], hand_r: [0, -0.2, 1],
}
/** Her script: what she does when (the at/facing come from `herPlace`). */
const HER: MKey[] = [
  [0, { clip: 'wait_her', loop: true }],
  [NIGHTS[1], { clip: 'idle', loop: true, upper: P.handsUp, upperW: 0.55 }, 0.05],
  [NIGHTS[2], { clip: 'wait_her', loop: true, t0: 2 }, 0.05],
  [THERE, { clip: 'wait_her', loop: true, t0: 4 }, 0.2],
  [WEIGHT, { clip: 'sit_ground', loop: true, t0: 1 }, 0.1],
  [TATTOO, RECLINED, 0.05],
  [REASSURE, { clip: 'wait_her', loop: true, t0: 1 }, 0.05],
  [LEAVE + 0.2, { clip: 'sit_ground', loop: true, t0: 3 }, 0.3],
]

/** Where she is at u: position (room-local) and facing. We sit on the bed's front edge, facing +z. */
function herPlace(u: number, at: Vector3, face: Vector3) {
  if (u < NIGHTS[1]) at.set(0.0, 0, 0.22), face.set(0, 0, -1)
  else if (u < NIGHTS[2]) at.set(0.35, 0, 0.34), face.set(-0.3, 0, -1)
  else if (u < THERE) {
    // the third night: she comes in close, and down to our left shoulder for the bite
    const k = smoothstep(BITE - 0.25, BITE, u) * (1 - smoothstep(BITE + 0.3, BITE + 0.6, u))
    at.set(0.05 + k * 0.12, 0, 0.14 - k * 0.1), face.set(-0.15 * k, 0, -1)
  } else if (u < WEIGHT) at.set(0, 0, 0.05), face.set(0, 0, -1)
  else if (u < TATTOO) {
    // sitting on the bed behind us; after each knot she sits a little closer
    let n = 0
    for (const t of SNAPS) n += smoothstep(t + 0.12, t + 0.3, u)
    at.set(0.6 - n * 0.12, BED - 0.12, -1.65 + n * 0.15), face.set(-1, 0, 0.25)
  } else if (u < REASSURE) at.set(14, 0, 0), face.set(0, 0, 1)
  else if (u < LEAVE) at.set(0, 0, 0.22), face.set(0, 0, -1)
  else at.set(0.3, BED - 0.12, -1.45), face.set(-1, 0, 0.6)
  at.x += OH.x; at.z += OH.z
  face.normalize()
}

function Shivi({ range: r }: { range: SceneRange }) {
  useMotionLibrary()
  const gl = useThree((s) => s.gl)
  const make = useCastBuilder(['shivi', 'yoki', 'man_shirt', 'man_jacket'])
  const arm = useArm('adult', { sleeve: '#141416' })
  const trig = useMemo(() => makeTriggers(), [])
  const her = useMemo(() => { const fig = make('shivi', { seed: 61 }); return Object.assign(new Animator(fig, { seed: 61, softness: 1.25, breath: 1.4 }), { fig }) }, [make])
  /** Her two outfits, from the parts of one GLB: the room (top, skirt, fishnets) and the parlour. */
  const outfit = useMemo(() => (kind: 'room' | 'heat' | 'parlour') => {
    const show = { room: ['top', 'skirt', 'net'], heat: ['bra', 'skirt', 'net'], parlour: ['bra', 'shorts', 'sheer'] }[kind]
    for (const g of ['bra', 'shorts', 'net', 'top', 'sheer', 'skirt']) { const m = her.fig.parts[g]; if (m) m.visible = show.includes(g) }
  }, [her])

  // ── her room ──────────────────────────────────────────────────────────────────────────────
  const room = useMemo(() => buildRoom(), [])
  const neonSign = useMemo(() => {
    const t = canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.font = 'italic 92px serif'; c.textAlign = 'center'; c.shadowColor = '#ff2e4d'; c.shadowBlur = 30; c.fillStyle = '#ffd0d8'; c.fillText('open late', w / 2, h / 2 + 30) })
    const m = glow('#ffffff'); m.map = t
    const mesh = new Mesh(new PlaneGeometry(1.1, 0.55), m)
    mesh.position.set(OH.x + 1.2, 1.75, OH.z + ZB - 0.6)
    return mesh
  }, [])
  // the ward's voices crawling on her walls (transparent writing, faded in by the beat)
  const voices = useMemo(() => {
    const t = canvasTex(1024, 512, (c, w, h) => wallWriting(c, w, h, ['they know', 'she’s lying', 'look at her phone', 'you’re not enough', 'they’re laughing', 'pagal'], 93, 'rgba(255,190,200,0.75)'))
    const m = new MeshBasicMaterial({ map: t, transparent: true, opacity: 0, depthWrite: false })
    const g = new Group()
    const back = new Mesh(new PlaneGeometry(RX * 2, 2.8), m); back.position.set(OH.x, 1.45, OH.z + ZB + 0.02)
    const right = new Mesh(new PlaneGeometry(ZF - ZB, 2.8), m); right.position.set(OH.x + RX - 0.02, 1.45, OH.z + (ZB + ZF) / 2); right.rotation.y = -Math.PI / 2
    g.add(back, right)
    return { g, m, t }
  }, [])
  // the phone face-up on the sheet: three screens as the weight stacks
  const bedPhone = useMemo(() => {
    const screens = [
      ['Mummy: call me (6)', 'Papa: missed call', 'Boss: report by 9?'],
      ['EMI overdue · HDFC', 'Rent: due today', 'Mummy (9)'],
      ['Ballers · no new messages', 'Kshitij · last seen 3w ago', ''],
    ].map((l, k) => canvasTex(160, 300, (c, w, h) => phoneScreen(c, w, h, l, 80 + k)))
    const g = new Group(), mat = glow('#ffffff')
    const body = new Mesh(rb(0.08, 0.008, 0.16, 0.006), painted({ color: '#101012', roughness: 0.3, spec: 1.5 }))
    const scr = new Mesh(new PlaneGeometry(0.072, 0.15).rotateX(-Math.PI / 2), mat); scr.position.y = 0.0045
    g.add(body, scr)
    g.position.set(OH.x + 0.35, BED + 0.025, OH.z - 0.85)
    g.rotation.y = 0.5
    return { g, mat, screens }
  }, [])
  // our shadow and hers on the back wall: flat black people, hers tall, ours small and bent
  const shadowMat = useMemo(() => new MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.8, depthWrite: false }), [])
  const shadows = useMemo(() => {
    const hers = make('shivi', { material: shadowMat, scale: 1.45, seed: 62 }), ours = make('yoki', { material: shadowMat, scale: 0.78, seed: 63 })
    hers.pose(clipPose('wait_her', 1.2), new Vector3(OH.x + 0.9, 0.2, OH.z + ZB + 0.06), new Vector3(-0.2, 0, 1))
    ours.pose(clipPose('walk_sad', 0.4), new Vector3(OH.x - 0.4, 0.2, OH.z + ZB + 0.06), new Vector3(0.2, 0, 1))
    for (const f of [hers, ours]) f.root.scale.z = 0.01
    const g = new Group(); g.add(hers.root, ours.root)
    return g
  }, [make, shadowMat])
  // the crimson line: segments along a sagging curve from our hand to hers, and its knots
  const line = useMemo(() => {
    const seg = new InstancedMesh(cy(0.006, 0.006, 1, 6).clone().translate(0, 0.5, 0), glow('#ff2e4d'), 48)
    const knots = new InstancedMesh(sp(0.018, 10), glow('#ff6070'), SNAPS.length)
    seg.frustumCulled = knots.frustumCulled = false
    return { seg, knots }
  }, [])
  // the mark on our left shoulder, carried with the camera (a patch of skin with her teeth in it)
  const biteMark = useMemo(() => {
    const t = canvasTex(256, 192, (c, w, h) => {
      const g = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2)
      g.addColorStop(0, '#b07a66'); g.addColorStop(1, 'rgba(176,122,102,0)')
      c.fillStyle = g; c.fillRect(0, 0, w, h)
      // two arcs of tooth marks, crimson, the skin bruised around them
      c.fillStyle = 'rgba(150,20,40,0.35)'; c.beginPath(); c.ellipse(w / 2, h / 2, 70, 50, 0, 0, 7); c.fill()
      c.fillStyle = '#7a0018'
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const a = (i / 5 - 0.5) * 2; c.beginPath(); c.ellipse(w / 2 + a * 48, h / 2 + s * (30 - a * a * 12), 7, 4, a * s * 0.4, 0, 7); c.fill() }
    })
    const m = new Mesh(new PlaneGeometry(0.075, 0.056), new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.85 }))
    return m
  }, [])
  // our own left shoulder (bare in her room), where the mark sits
  const shoulder = useMemo(() => { const m = new Mesh(sp(0.1, 20), painted({ color: '#b3907a', roughness: 0.55, spec: 0.9 })); m.scale.set(0.95, 0.75, 0.85); m.position.set(OH.x + 0.2, 0.86, OH.z - 0.5); return m }, [])
  // keys on the side table by the door; we pick them up
  const keys = useMemo(() => { const s = makeSet(), m = street(); s.put(sp(0.012, 8), m.steel, [0, 0, 0]); s.put(rb(0.012, 0.045, 0.004, 0.002), m.steel, [0.015, -0.025, 0], [0, 0, 0.5]); s.put(rb(0.012, 0.04, 0.004, 0.002), m.steel, [-0.012, -0.024, 0], [0, 0, -0.4]); s.put(rb(0.03, 0.05, 0.012, 0.006), painted({ color: '#b0002a', roughness: 0.5 }), [0, 0.035, 0]); const g = new Group(); g.add(s.build()); return g }, [])

  // ── the parlour ───────────────────────────────────────────────────────────────────────────
  const parlour = useMemo(() => buildParlour(), [])
  const artist = useMemo(() => { const fig = make('man_shirt', { dye: { top: '#1a1a1c', bottom: '#2a2a30' }, seed: 64 }); return Object.assign(new Animator(fig, { seed: 64, breath: 1 }), { fig }) }, [make])
  const machine = useMemo(() => { const s = makeSet(), m = street(); s.put(cy(0.012, 0.012, 0.11, 10), m.steel, [0, 0, 0]); s.put(rb(0.03, 0.04, 0.025, 0.006), m.black, [0, 0.02, 0.02]); s.put(cy(0.002, 0.002, 0.02, 4), m.steel, [0, 0.065, 0]); const g = new Group(); g.add(s.build()); artist.fig.hold(g, 'r'); return g }, [artist])
  const ink = useMemo(() => { const m = new Mesh(new PlaneGeometry(0.06, 0.03), new MeshBasicMaterial({ color: '#0a0a18', transparent: true, opacity: 0.85, depthWrite: false })); const b = new Mesh(sp(0.004, 8), painted({ color: '#7a0010', roughness: 0.1, spec: 2 })); return { m, b } }, [])

  // ── the video call: a dim room far away, rendered into the phone ──────────────────────────
  const call = useMemo(() => {
    const scene = new Scene()
    const warm = new MeshLambertMaterial({ color: '#8a6456' }), dark = new MeshLambertMaterial({ color: '#2a2a30' })
    const sofa = new MeshLambertMaterial({ color: '#4a3a40' }), wallM = new MeshLambertMaterial({ color: '#3a3038' })
    const she = make('shivi', { material: warm, seed: 65 }), he = make('man_jacket', { material: dark, seed: 66 })
    she.pose({ ...P.curled }, new Vector3(0.0, 0, 0), new Vector3(0, 0, 1))
    // she lies along the sofa on her side, curled, facing the phone, her head in his lap
    // (the figure's up axis turned to +x: her head lands at x ≈ 0.5, on his thighs)
    const lie = new Group(); lie.add(she.root); lie.rotation.z = -Math.PI / 2; lie.position.set(-1.0, 0.58, -0.1)
    // a sitting pose keeps the hips at standing height, so the root goes down onto the cushion
    he.pose(P.sitChair, new Vector3(0.55, -0.42, -0.1), new Vector3(0, 0, 1))
    const seat = new Mesh(new BoxGeometry(2.2, 0.45, 0.8), sofa); seat.position.set(0, 0.22, -0.15)
    const back = new Mesh(new BoxGeometry(2.2, 0.6, 0.2), sofa); back.position.set(0, 0.7, -0.5)
    const wall = new Mesh(new PlaneGeometry(6, 4), wallM); wall.position.set(0, 1.5, -0.7)
    const lamp = new PointLight('#ffb070', 22, 5, 1.2); lamp.position.set(1.3, 1.4, 0.5)
    scene.add(new AmbientLight('#8a7090', 1.6), lamp, lie, he.root, seat, back, wall)
    // the phone camera: held above, a little to one side, looking down at them
    const cam = new PerspectiveCamera(70, 180 / 320, 0.05, 10)
    cam.position.set(0.1, 1.35, 1.45); cam.lookAt(0.1, 0.6, -0.1)
    const rt = new WebGLRenderTarget(126, 224)
    rt.texture.magFilter = NearestFilter
    return { scene, cam, rt, she, he, lamp }
  }, [make])
  useEffect(() => { gl.compile(call.scene, call.cam); return () => call.rt.dispose() }, [gl, call])
  // the phone in our hand: dialling, unreachable, not delivered, then the call itself
  const myPhone = useMemo(() => {
    const states = [
      ['Calling Shivi…', 'ringing', ''],
      ['Shivi', 'unreachable', 'call ended'],
      ['me: where are you', 'not delivered', 'not delivered'],
    ].map((l, k) => canvasTex(160, 300, (c, w, h) => phoneScreen(c, w, h, l, 90 + k, '#ff2e4d')))
    const g = new Group(), b = new Mesh(new PlaneGeometry(0.078, 0.158), painted({ color: '#0c0c0e', roughness: 0.25, spec: 1.6, side: 2 }))
    const mat = new MeshBasicMaterial({ map: states[0] })
    const scr = new Mesh(new PlaneGeometry(0.07, 0.145), mat); scr.position.z = 0.002
    g.add(b, scr)
    return { g, mat, states }
  }, [])
  const T = useMemo(() => ({ at: new Vector3(), face: new Vector3(), a: new Vector3(), b: new Vector3(), c: new Vector3(), m: new Matrix4(), q: new Quaternion(), up: new Vector3(0, 1, 0) }), [])

  useSceneFrame(r, (u) => {
    const p = trig.step(u)
    const inRoom = u < TATTOO || u >= REASSURE
    // ── light: the neon (one colour per night of the heat), red bounce, fairy lights, the bulb ─
    const night = u < THERE ? NIGHTS.filter((t) => u >= t).length - 1 : 3
    const buzz = 0.85 + 0.15 * Math.sin(film.clock * 60) * Math.sin(film.clock * 7)
    const dark = range(u, CALL, CALL + 0.3) * (1 - smoothstep(TATTOO - 0.1, TATTOO, u))
    hemi([0.05, 0.01, 0.02], [0.015, 0.0, 0.006])
    if (inRoom) {
      light(OH.x + 1.2, 1.8, OH.z + ZB + 0.2, 7, NEON[night], 6 * buzz * (1 - dark * 0.7))
      light(OH.x - 1, 0.7, OH.z - 1, 3, '#b0002a', 1.5 * (1 - dark))
      light(OH.x, 2.3, OH.z - 1.2, 4, '#ffc890', 1.4 * (1 - dark)) // the fairy lights' glow
    } else {
      light(OT.x, 2.1, OT.z - 0.4, 5, '#fff0c8', 9)
      light(OT.x + 1.6, 1.0, OT.z + 1.2, 3, '#a0b8ff', 0.6)
    }
    // the heat's nights are hard cuts: a frame of black between them
    for (const t of NIGHTS.slice(1)) fx.black += Math.max(0, 1 - Math.abs(u - t) / 0.05)
    for (const t of [TATTOO, REASSURE]) fx.black += Math.max(0, 1 - Math.abs(u - t) / 0.06)

    // ── her ─────────────────────────────────────────────────────────────────────────────────
    outfit(u < THERE ? 'heat' : u >= TATTOO && u < REASSURE ? 'parlour' : 'room')
    her.fig.root.visible = !(u >= CALL && u < TATTOO)
    herPlace(u, T.at, T.face)
    if (u >= TATTOO && u < REASSURE) T.at.set(OT.x - 0.05, 0.42, OT.z - 0.55)
    her.lookAt = u >= TATTOO && u < REASSURE ? null : view.camera?.position ?? null
    her.lookWeight = u < BITE - 0.1 ? 0.9 : u < THERE ? 0.3 : u < WEIGHT ? 1 : u < CALL ? 0.6 : u < REASSURE ? 0 : u < LEAVE ? 0.5 : 0.7
    drive(her, HER, u, T.at, T.face, 0)
    // her hands: nails down our chest (heat); our face in her hands (always there); flat on our chest
    const nails = range(u, 0.15, 0.4) * (1 - smoothstep(0.95, 1.1, u)) + range(u, NIGHTS[2] + 0.1, NIGHTS[2] + 0.3) * (1 - smoothstep(BITE - 0.2, BITE, u))
    const holdFace = range(u, THERE + 0.2, THERE + 0.6) * (1 - smoothstep(WEIGHT - 0.4, WEIGHT - 0.1, u))
    const flat = range(u, REASSURE + 0.2, REASSURE + 0.6) * (1 - smoothstep(LEAVE - 0.2, LEAVE + 0.1, u))
    if (nails > 0) {
      // the nails drag down over the beat
      const d = ((u % 1.1) / 1.1) * 0.25
      her.fig.reach('l', camPoint(0.08, -0.25 - d, -0.12, T.a), nails, camDir(0.6, -0.7, 0, T.c))
      her.fig.reach('r', camPoint(-0.06, -0.22 - d, -0.12, T.a), nails, camDir(-0.6, -0.7, 0, T.c))
    }
    if (holdFace > 0) {
      her.fig.reach('l', camPoint(0.1, -0.06, -0.07, T.a), holdFace, camDir(0.6, -0.8, 0, T.c))
      her.fig.reach('r', camPoint(-0.1, -0.06, -0.07, T.a), holdFace, camDir(-0.6, -0.8, 0, T.c))
    }
    if (flat > 0) {
      her.fig.reach('l', camPoint(0.09, -0.38, -0.12, T.a), flat, camDir(0.8, -0.6, 0, T.c))
      her.fig.reach('r', camPoint(-0.09, -0.38, -0.12, T.a), flat, camDir(-0.8, -0.6, 0, T.c))
    }
    her.fig.grip.l = her.fig.grip.r = flat > 0.5 ? 0 : 0.25
    // her face: laughing in the heat, talking (no words reach us), sad as we leave
    const talking = range(u, THERE + 0.3, THERE + 0.5) * (1 - smoothstep(WEIGHT - 0.3, WEIGHT, u)) + range(u, REASSURE + 0.4, REASSURE + 0.6) * (1 - smoothstep(15.9, 16.1, u))
    her.fig.face('smile', u < THERE ? 0.6 : 0)
    her.fig.face('shout', talking * (0.15 + 0.25 * Math.abs(Math.sin(film.clock * 9))))
    her.fig.face('sad', u >= LEAVE ? 0.9 : u >= WEIGHT && u < CALL ? 0.5 : 0)
    if (trig.crossed(p, u, 0.3) || trig.crossed(p, u, 2.1)) audio.cue('laugh', { gain: 0.35, pan: -0.3, rate: 1.15 })
    if (trig.crossed(p, u, 0.45) || trig.crossed(p, u, 2.2)) audio.cue('rustle1', { gain: 0.5, rate: 1.4 })
    // the bite: a jolt, red at the left of frame, the mark on our shoulder (with the camera)
    const bite = bumpK(u, BITE - 0.02, BITE + 0.5, 0.15)
    fx.blood += bite * 0.45
    fx.shake += bite * 0.012
    if (trig.crossed(p, u, BITE)) { audio.cue('breath', { gain: 0.55, rate: 1.3 }); audio.cue('slap', { gain: 0.15, rate: 0.6 }) }
    biteMark.visible = u > BITE && u < THERE + 0.1
    shoulder.visible = u > BITE - 0.3 && u < THERE + 0.1
    if (biteMark.visible) {
      biteMark.position.set(OH.x + 0.19, 0.925, OH.z - 0.47)
      biteMark.lookAt(view.camera!.position)
      biteMark.translateZ(0.005)
    }

    // ── the ward bleeds in; the walls breathe ──────────────────────────────────────────────
    const ward = range(u, THERE, THERE + 0.6) * (1 - smoothstep(WEIGHT - 0.3, WEIGHT + 0.2, u))
    voices.m.opacity = ward * 0.55
    voices.t.offset.set(u * 0.04, u * 0.01)
    const breathe = 1 - ward * (0.05 + 0.02 * Math.sin(u * 4))
    room.scale.set(breathe, 1, breathe)
    room.position.set(OH.x * (1 - breathe), 0, (OH.z - 1) * (1 - breathe))
    if (trig.crossed(p, u, THERE + 0.3)) audio.cue('whisper1', { gain: 0.35, pan: 0.6 })
    if (trig.crossed(p, u, THERE + 1.2)) audio.cue('whisper2', { gain: 0.3, pan: -0.6 })

    // ── the weight: the phone on the sheet stacks; the shadows on the wall ───────────────────
    const ph = u < WEIGHT + 0.5 ? 0 : u < WEIGHT + 1.0 ? 1 : 2
    bedPhone.mat.map = bedPhone.screens[ph]
    bedPhone.g.visible = u > WEIGHT - 0.5 && u < BREAKS + 0.4
    bedPhone.g.position.x = OH.x + 0.35 + Math.sin(film.clock * 80) * 0.0015 * (ph < 2 ? 1 : 0)
    if (trig.crossed(p, u, WEIGHT + 0.1) || trig.crossed(p, u, WEIGHT + 0.55) || trig.crossed(p, u, WEIGHT + 0.85)) audio.cue('buzz', { gain: 0.4 })
    shadows.visible = range(u, WEIGHT + 0.6, WEIGHT + 0.9) * (1 - smoothstep(BREAKS + 0.1, BREAKS + 0.4, u)) > 0.01

    // ── the breaks: the line from our hand to hers, snapped and knotted ─────────────────────
    const lineOn = range(u, BREAKS, BREAKS + 0.2) * (1 - smoothstep(CALL - 0.15, CALL, u)) + range(u, LEAVE + 0.9, LEAVE + 1.1) * (1 - smoothstep(17.6, 17.9, u))
    line.seg.visible = line.knots.visible = lineOn > 0.01
    if (line.seg.visible) {
      // from our hand (or, as we leave, the gap under the door) to her right hand
      if (u < LEAVE) arm.tip('index', T.a)
      else T.a.set(OH.x - RX + 0.05, 0.01, OH.z + DZ)
      her.fig.bonePos('hand_r', T.b)
      let k = 0
      for (let i = 0; i < 48; i++) {
        const t0 = i / 48, t1 = (i + 1) / 48
        // a snap: the segments near the break vanish until it is knotted back
        let gone = false
        SNAPS.forEach((s, j) => { const cut = 0.3 + j * 0.2; if (u > s && u < s + 0.14 && Math.abs(t0 - cut) < 0.05) gone = true })
        if (gone) { T.m.makeScale(0, 0, 0); line.seg.setMatrixAt(i, T.m); continue }
        const pa = curve(T.a, T.b, t0, 0.12, T.c).clone(), pb = curve(T.a, T.b, t1, 0.12, T.c)
        const d = pb.clone().sub(pa), len = d.length()
        T.q.setFromUnitVectors(T.up, d.normalize())
        T.m.compose(pa, T.q, new Vector3(1, len, 1))
        line.seg.setMatrixAt(i, T.m)
        k++
      }
      SNAPS.forEach((s, j) => {
        const on = u > s + 0.14 ? 1 : 0
        T.m.makeScale(on, on, on).setPosition(curve(T.a, T.b, 0.3 + j * 0.2, 0.12, T.c))
        line.knots.setMatrixAt(j, T.m)
        if (trig.crossed(p, u, s)) { audio.cue('snap', { gain: 0.5, rate: 1.5 }); fx.flash += 0.1 }
      })
      line.seg.instanceMatrix.needsUpdate = line.knots.instanceMatrix.needsUpdate = true
      void k
      light(T.b.x, T.b.y, T.b.z, 1.2, '#ff2e4d', 1.5 * lineOn)
    }

    // ── Dehradun: the calls, then the video call rendered into the phone ────────────────────
    const ringing = u >= CALL && u < TATTOO
    myPhone.g.visible = ringing && u > CALL + 0.1
    const st = u < CALL + 0.7 ? 0 : u < CALL + 1.1 ? 1 : u < CALL + 1.45 ? 2 : 3
    if (st < 3) myPhone.mat.map = myPhone.states[st]
    else {
      myPhone.mat.map = call.rt.texture
      // the call: she breathes and trembles; his hand moves in her hair; the lamp flickers
      call.he.reach('r', call.she.bonePos('head', T.c).add(T.a.set(0.02, 0.08 + Math.sin(film.clock * 1.3) * 0.02, 0)), 1, T.b.set(0.5, -0.5, 0.5))
      call.lamp.intensity = 22 + Math.sin(film.clock * 23) * 1.5
      // the far phone's camera is hand-held too: a little drift
      call.cam.position.set(0.1 + Math.sin(film.clock * 0.7) * 0.03, 1.35 + Math.sin(film.clock * 1.1) * 0.02, 1.45)
      call.cam.lookAt(0.1, 0.6, -0.1)
      const prev = gl.getRenderTarget()
      gl.setRenderTarget(call.rt)
      gl.render(call.scene, call.cam)
      gl.setRenderTarget(prev)
    }
    myPhone.mat.needsUpdate = true
    if (trig.crossed(p, u, CALL + 0.15) || trig.crossed(p, u, CALL + 0.45)) audio.cue('ringout', { gain: 0.45 })
    if (trig.crossed(p, u, CALL + 1.45)) audio.cue('chime', { gain: 0.25, rate: 1.6 })

    // ── the tattoo: the artist's hands at her collarbone, the buzz, ink and a bead of blood ──
    artist.fig.root.visible = machine.visible = u > TATTOO - 0.1 && u < REASSURE + 0.1
    if (artist.fig.root.visible) {
      artist.lookAt = her.fig.bonePos('clavicle_l', T.c)
      artist.lookWeight = 1
      drive(artist, [[0, { ...P.sitChair, spine_02: [0, 1, 0.4], spine_03: [0, 1, 0.5], neck_01: [0, 0.8, 0.6] }]], u, T.at.set(OT.x - 0.62, 0, OT.z - 0.3), T.face.set(1, 0, -0.2), 0)
      // the needle on her lower collarbone (her left, our right), working in small strokes
      her.fig.bonePos('clavicle_l', T.b).add(T.a.set(0.03 + Math.sin(film.clock * 3) * 0.01, -0.06, 0.06))
      artist.fig.reach('r', T.b, 1, T.c.set(-0.3, -1, 0))
      artist.fig.reach('l', T.a.copy(T.b).add(T.c.set(-0.06, -0.05, 0.04)), 0.8, T.c.set(0, -1, 0.3))
      ink.m.position.copy(T.b).add(T.c.set(-0.03, -0.01, 0.005))
      ink.m.lookAt(T.a.copy(ink.m.position).add(T.c.set(0, 0.6, 1)))
      ink.m.scale.setScalar(0.3 + smoothstep(TATTOO + 0.3, REASSURE - 0.3, u) * 0.7)
      ink.b.position.copy(T.b).add(T.c.set(-0.012, -0.012 - smoothstep(12.8, 13.6, u) * 0.02, 0.012))
      ink.b.scale.setScalar(smoothstep(12.4, 12.8, u) * (1 + smoothstep(12.8, 13.6, u)))
    }
    ink.m.visible = ink.b.visible = artist.fig.root.visible
    if (u > TATTOO && u < REASSURE) for (let t = TATTOO + 0.1; t < REASSURE; t += 0.45) if (trig.crossed(p, u, t)) audio.cue('tattoo', { gain: 0.55, pan: -0.2 })

    // ── our hand ────────────────────────────────────────────────────────────────────────────
    // the line (breaks); the phone (Dehradun); a fist on our knee (tattoo); the keys (leaving)
    const lineHand = range(u, BREAKS, BREAKS + 0.3) * (1 - smoothstep(CALL - 0.2, CALL, u))
    const phoneHand = range(u, CALL, CALL + 0.3) * (1 - smoothstep(TATTOO - 0.1, TATTOO, u))
    const fist = range(u, TATTOO + 0.6, TATTOO + 1.0) * (1 - smoothstep(REASSURE - 0.1, REASSURE, u))
    const keysHand = range(u, 16.45, 16.75)
    arm.root.visible = (lineHand + phoneHand + fist + keysHand > 0.01) && u > -0.02 && u < r.length + 0.02
    if (arm.root.visible) {
      const sh = camPoint(0.2, -0.32, 0.06, new Vector3())
      if (phoneHand > 0.01) {
        // the call raises the phone to the middle of the frame
        const up = smoothstep(CALL + 1.4, CALL + 1.7, u)
        arm.setPose(POSES.grip)
        arm.place({ shoulder: sh, wrist: camPoint(0.07 - up * 0.03, -0.22 - (1 - phoneHand) * 0.4 + up * 0.1, -0.34, T.a), pole: camDir(0.8, -0.6, 0, new Vector3()), fingers: camDir(-0.7, 0.6, -0.2, new Vector3()), palm: camDir(-0.2, 0.5, 0.85, new Vector3()) })
        // the phone sits in front of the fingers that hold it (the screen faces us, unblocked)
        myPhone.g.position.copy(arm.bones.middle_01_r.getWorldPosition(T.b)).add(camDir(-0.35, 0.45, 0.8, T.a).multiplyScalar(0.06))
        myPhone.g.quaternion.copy(view.camera!.quaternion)
        myPhone.g.rotateX(0.3 - up * 0.2)
      } else if (fist > 0.01) {
        arm.setPose(POSES.fist)
        const tr = Math.sin(film.clock * 33) * 0.004 * fist
        arm.place({ shoulder: sh, wrist: camPoint(0.12 + tr, -0.48, -0.28, T.a), pole: camDir(0.8, -0.4, 0.3, new Vector3()), fingers: camDir(-0.6, -0.2, -0.7, new Vector3()), palm: camDir(-0.3, -0.9, 0.1, new Vector3()) })
      } else if (lineHand > 0.01) {
        arm.setPose(POSES.grip)
        arm.place({ shoulder: sh, wrist: camPoint(0.16, -0.32, -0.38, T.a), pole: camDir(0.8, -0.6, 0, new Vector3()), fingers: camDir(-0.3, 0.2, -1, new Vector3()), palm: camDir(-0.9, 0.2, -0.2, new Vector3()) })
      } else {
        arm.setPose(POSES.grip)
        arm.place({ shoulder: sh, wrist: camPoint(0.14, -0.36, -0.36, T.a), pole: camDir(0.8, -0.6, 0, new Vector3()), fingers: camDir(-0.4, 0.3, -1, new Vector3()), palm: camDir(-0.9, 0.2, -0.2, new Vector3()) })
      }
    }
    // the keys: on the side table until we take them, then in our hand
    if (keysHand > 0.5 && arm.root.visible) { keys.position.copy(arm.bones.middle_01_r.getWorldPosition(T.b)); keys.quaternion.copy(view.camera!.quaternion) }
    else keys.position.set(OH.x - 1.75, 0.78, OH.z - 0.35), keys.rotation.set(-Math.PI / 2, 0, 0.6)
    if (trig.crossed(p, u, 16.6)) audio.cue('clink', { gain: 0.5 })

    // ── the leaving: the door, the sunlight under it ────────────────────────────────────────
    const sunK = smoothstep(LEAVE + 0.5, 17.8, u)
    if (sunK > 0) light(OH.x - RX + 0.2, 0.15, OH.z + DZ, 2.5, '#fff1c8', 5 * sunK)
    if (trig.crossed(p, u, 17.5)) audio.cue('creak0', { gain: 0.4 })
    fx.flash += smoothstep(17.55, 18, u) * 0.95 * within(u, r.length)
  })

  return (
    <SceneRoot range={r}>
      <primitive object={room} />
      <primitive object={neonSign} />
      <primitive object={voices.g} />
      <primitive object={bedPhone.g} />
      <primitive object={shadows} />
      <primitive object={line.seg} />
      <primitive object={line.knots} />
      <primitive object={biteMark} />
      <primitive object={shoulder} />
      <primitive object={keys} />
      <primitive object={parlour} />
      <primitive object={her.fig.root} />
      <primitive object={artist.fig.root} />
      <primitive object={ink.m} />
      <primitive object={ink.b} />
      <primitive object={myPhone.g} />
      <primitive object={arm.root} />
    </SceneRoot>
  )
}

/** A point on the sagging line from a to b at t (0..1). */
function curve(a: Vector3, b: Vector3, t: number, sag: number, out: Vector3) {
  return out.copy(a).lerp(b, t).setY(a.y + (b.y - a.y) * t - Math.sin(Math.PI * t) * sag)
}
/** 0 → 1 → 0 over [a, b], peaking at fraction `peak`. */
function bumpK(u: number, a: number, b: number, peak: number) {
  if (u < a || u > b) return 0
  const m = a + (b - a) * peak
  return u < m ? smoothstep(a, m, u) : 1 - smoothstep(m, b, u)
}

/** Her room: crimson and black, the window with the neon beyond, the bed, fairy lights. */
function buildRoom(): Group {
  const s = makeSet(), m = street()
  const wall = painted({ color: '#3a0e18', roughness: 0.9, detail: [0.2, 3, 0.2, 0.2] })
  const floor = painted({ color: '#2a1810', roughness: 0.5, spec: 0.9, detail: [0.25, 8, 0.25, 0.15] })
  const sheets = painted({ color: '#8a0a22', roughness: 0.85, spec: 0.6, detail: [0.3, 10, 0.2, 0.15] })
  const black = painted({ color: '#121014', roughness: 0.7 })
  const O = OH
  s.put(bx(RX * 2, 0.05, ZF - ZB), floor, [O.x, -0.025, O.z + (ZB + ZF) / 2])
  s.put(bx(RX * 2, 0.05, ZF - ZB), black, [O.x, 2.8, O.z + (ZB + ZF) / 2])
  // the walls; the back wall has the window (a gap with the neon behind it)
  s.put(bx(RX * 2 - 1.6, 2.8, 0.1), wall, [O.x - 0.8, 1.4, O.z + ZB])
  s.put(bx(1.6, 0.9, 0.1), wall, [O.x + RX - 0.8, 0.45, O.z + ZB]); s.put(bx(1.6, 0.6, 0.1), wall, [O.x + RX - 0.8, 2.5, O.z + ZB])
  s.put(bx(0.1, 1.3, 0.04), black, [O.x + RX - 0.8, 1.55, O.z + ZB + 0.02]); s.put(bx(1.6, 0.04, 0.06), black, [O.x + RX - 0.8, 0.92, O.z + ZB + 0.04])
  s.put(bx(RX * 2 + 4, 6, 0.1), black, [O.x, 2, O.z + ZB - 0.9])
  s.put(bx(0.1, 2.8, ZF - ZB), wall, [O.x + RX, 1.4, O.z + (ZB + ZF) / 2])
  // the left wall with the door gap at DZ
  s.put(bx(0.1, 2.8, DZ - 0.45 - ZB), wall, [O.x - RX, 1.4, O.z + (ZB + DZ - 0.45) / 2])
  s.put(bx(0.1, 2.8, ZF - DZ - 0.45), wall, [O.x - RX, 1.4, O.z + (ZF + DZ + 0.45) / 2])
  s.put(bx(0.1, 0.7, 0.9), wall, [O.x - RX, 2.45, O.z + DZ])
  s.put(bx(0.05, 2.1, 0.9), painted({ color: '#140508', roughness: 0.6 }), [O.x - RX - 0.01, 1.07, O.z + DZ])
  s.put(bx(0.06, 0.02, 0.86), m.bulb, [O.x - RX + 0.02, 0.012, O.z + DZ]) // sunlight under the door
  s.put(bx(RX * 2, 2.8, 0.1), wall, [O.x, 1.4, O.z + ZF])
  // the bed: low frame, mattress, crimson sheets, pillows, a black throw half off
  s.put(rb(1.6, 0.28, 2.1, 0.03), black, [O.x + 0.1, 0.14, O.z - 1.55])
  s.put(rb(1.55, 0.2, 2.05, 0.06), sheets, [O.x + 0.1, 0.38, O.z - 1.55])
  for (const x of [-0.3, 0.45]) s.put(rb(0.6, 0.14, 0.38, 0.07), sheets, [O.x + x, 0.55, O.z - 2.4])
  s.put(rb(1.0, 0.05, 0.8, 0.03), black, [O.x + 0.4, 0.5, O.z - 1.0], [0, 0.3, 0.05])
  s.put(bx(1.6, 0.9, 0.06), black, [O.x + 0.1, 0.75, O.z - 2.63])
  // fairy lights along the top of the back wall and down the right
  for (let i = 0; i < 26; i++) { const t = i / 25; s.put(sp(0.012, 6), m.bulb, [O.x - RX + 0.1 + t * (RX * 2 - 0.2), 2.45 - Math.sin(t * Math.PI * 5) * 0.06, O.z + ZB + 0.08]) }
  // the side table by the door (the keys lie on it), a vanity with a mirror, a chair with clothes
  s.put(rb(0.45, 0.04, 0.35, 0.01), black, [O.x - 1.75, 0.75, O.z - 0.35]); s.put(cy(0.02, 0.02, 0.73), black, [O.x - 1.75, 0.37, O.z - 0.35])
  s.put(rb(0.9, 0.05, 0.4, 0.01), black, [O.x + RX - 0.25, 0.78, O.z + 0.4], [0, Math.PI / 2, 0])
  s.put(bx(0.03, 0.8, 0.6), painted({ color: '#6a5a68', roughness: 0.03, spec: 3 }), [O.x + RX - 0.06, 1.35, O.z + 0.4])
  for (let i = 0; i < 6; i++) s.put(cy(0.015, 0.015, 0.08 + (i % 3) * 0.03, 8), m.plastic[i % 4], [O.x + RX - 0.3, 0.84, O.z + 0.15 + i * 0.09])
  s.at([O.x + 1.3, 0, O.z + 1.0], -0.8, () => { s.put(rb(0.45, 0.04, 0.45, 0.02), black, [0, 0.45, 0]); s.put(rb(0.45, 0.5, 0.04, 0.02), black, [0, 0.72, -0.22]); s.put(rb(0.5, 0.1, 0.4, 0.05), sheets, [0, 0.5, 0.02], [0.2, 0, 0.1]) })
  // a bottle, two glasses and an ashtray on the floor by the bed
  s.put(cy(0.035, 0.035, 0.24, 12), painted({ color: '#2a4a2a', roughness: 0.05, spec: 2.5, transparent: true, opacity: 0.8 }), [O.x - 0.75, 0.12, O.z - 2.2])
  for (const x of [-0.6, -0.5]) s.put(cy(0.03, 0.025, 0.09, 12), m.glass, [O.x + x, 0.045, O.z - 2.0])
  s.put(cy(0.06, 0.05, 0.025, 14), m.steel, [O.x - 0.7, 0.012, O.z - 1.8])
  const g = s.build()
  return g
}

/** The tattoo parlour: cramped, dingy, a bare bulb, the stained reclining chair, flash on the walls. */
function buildParlour(): Group {
  const s = makeSet(), m = street(), O = OT
  const wall = painted({ color: '#6a6250', roughness: 0.95, detail: [0.3, 2, 0.4, 0.35] })
  const vinyl = painted({ color: '#3a2a26', roughness: 0.4, spec: 1.2, detail: [0.25, 5, 0.3, 0.3] })
  s.put(bx(4, 0.05, 4), painted({ color: '#4a4440', roughness: 0.6, detail: [0.3, 5, 0.4, 0.3] }), [O.x, -0.025, O.z])
  s.put(bx(4, 0.05, 4), wall, [O.x, 2.5, O.z])
  s.put(bx(4, 2.5, 0.1), wall, [O.x, 1.25, O.z - 1.6]); s.put(bx(0.1, 2.5, 4), wall, [O.x - 1.6, 1.25, O.z]); s.put(bx(0.1, 2.5, 4), wall, [O.x + 2.3, 1.25, O.z]); s.put(bx(4, 2.5, 0.1), wall, [O.x, 1.25, O.z + 1.9])
  // the reclining chair: seat, laid-back back, footrest, chrome stem
  s.put(rb(0.6, 0.12, 0.6, 0.05), vinyl, [O.x, 0.48, O.z - 0.35])
  s.put(rb(0.6, 0.1, 0.85, 0.05), vinyl, [O.x, 0.75, O.z - 0.95], [0.85, 0, 0])
  s.put(rb(0.55, 0.08, 0.55, 0.04), vinyl, [O.x, 0.38, O.z + 0.15], [-0.35, 0, 0])
  s.put(cy(0.05, 0.12, 0.42, 14), m.steel, [O.x, 0.21, O.z - 0.4])
  // the bare bulb on its flex
  s.bar([O.x, 2.5, O.z - 0.4], [O.x, 2.15, O.z - 0.4], 0.004, m.black)
  s.put(sp(0.04, 12), m.bulb, [O.x, 2.1, O.z - 0.4])
  // the artist's trolley: needles, ink caps, cling film, a bottle of green soap
  s.put(rb(0.5, 0.03, 0.35, 0.01), m.steel, [O.x + 0.75, 0.8, O.z - 0.85]); s.put(cy(0.015, 0.015, 0.8), m.steel, [O.x + 0.75, 0.4, O.z - 0.85])
  for (let i = 0; i < 7; i++) s.put(cy(0.012, 0.012, 0.015, 8), m.paint[i % 4], [O.x + 0.6 + i * 0.035, 0.825, O.z - 0.95])
  for (let i = 0; i < 4; i++) s.put(cy(0.003, 0.003, 0.08, 4), m.steel, [O.x + 0.65 + i * 0.03, 0.82, O.z - 0.78], [Math.PI / 2, 0, 0.3])
  s.put(cy(0.03, 0.03, 0.16, 12), painted({ color: '#3a8a3a', roughness: 0.1, spec: 2, transparent: true, opacity: 0.85 }), [O.x + 0.9, 0.9, O.z - 0.75])
  // flash sheets on the wall (drawn designs), a mirror, a pedestal fan, our plastic stool
  const flash = canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#e8dcc0'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1a1a1a'; c.lineWidth = 4; for (let i = 0; i < 8; i++) { const x = 40 + (i % 4) * 120, y = 60 + Math.floor(i / 4) * 120; c.beginPath(); if (i % 3 === 0) { c.moveTo(x, y + 30); c.bezierCurveTo(x - 30, y - 10, x + 10, y - 40, x, y + 30); c.bezierCurveTo(x - 10, y - 40, x + 30, y - 10, x, y + 30) } else if (i % 3 === 1) { c.arc(x, y, 28, 0, 7); c.moveTo(x - 12, y - 6); c.arc(x - 12, y - 6, 4, 0, 7); c.moveTo(x + 16, y - 6); c.arc(x + 12, y - 6, 4, 0, 7) } else { c.moveTo(x - 30, y); c.lineTo(x, y - 30); c.lineTo(x + 30, y); c.lineTo(x, y + 30); c.closePath() } c.stroke(); c.fillStyle = ['#b0002a', '#1a5a9a', '#2a8a4a'][i % 3]; c.globalAlpha = 0.5; c.fill(); c.globalAlpha = 1 } })
  s.put(new PlaneGeometry(1.6, 0.8), painted({ map: flash, roughness: 0.8 }), [O.x - 0.2, 1.65, O.z - 1.54])
  s.put(new PlaneGeometry(1.2, 0.6), painted({ map: flash, roughness: 0.8 }), [O.x - 1.54, 1.6, O.z + 0.2], [0, Math.PI / 2, 0])
  s.put(bx(0.03, 0.9, 0.5), painted({ color: '#7a8088', roughness: 0.04, spec: 3 }), [O.x + 2.24, 1.4, O.z - 0.6])
  s.put(cy(0.15, 0.18, 0.04, 16), m.black, [O.x - 1.1, 0.02, O.z - 1.1]); s.put(cy(0.012, 0.012, 1.2), m.steel, [O.x - 1.1, 0.6, O.z - 1.1]); s.put(cy(0.2, 0.2, 0.05, 20, true), m.iron, [O.x - 1.1, 1.25, O.z - 1.05], [Math.PI / 2, 0, 0])
  s.at([O.x + 1.6, 0, O.z + 0.95], 0.3, () => { s.put(cy(0.17, 0.17, 0.03, 16), m.plastic[2], [0, 0.45, 0]); for (let i = 0; i < 4; i++) s.put(cy(0.012, 0.012, 0.45), m.plastic[2], [Math.cos(i * 1.57) * 0.13, 0.22, Math.sin(i * 1.57) * 0.13]) })
  // a stain on the chair's seat, scuffed tape on the back
  s.put(new PlaneGeometry(0.25, 0.18).rotateX(-Math.PI / 2), painted({ color: '#2a1810', roughness: 0.3, transparent: true, opacity: 0.6 }), [O.x + 0.1, 0.545, O.z - 0.32])
  return s.build()
}

/** World point from room coordinates, and from parlour coordinates. */
const vh = (x: number, y: number, z: number) => [OH.x + x, y, OH.z + z] as const
const vt = (x: number, y: number, z: number) => [OT.x + x, y, OT.z + z] as const

export const shiviSpec: SceneSpec = {
  id: 'p4.shivi',
  Component: Shivi,
  camera: [
    // heat: three nights (we sit on the bed's edge; she stands over us)
    { u: 0, pos: vh(0, 1.12, -0.45), at: vh(0, 1.5, 0.25), fov: 50, cut: true, hand: 0.8 },
    { u: 1.05, pos: vh(0, 1.1, -0.48), at: vh(0, 1.4, 0.2), fov: 48, hand: 0.8 },
    { u: 1.1, pos: vh(0.05, 1.1, -0.45), at: vh(0.35, 1.45, 0.35), fov: 50, cut: true, hand: 0.8 },
    { u: 1.95, pos: vh(0.05, 1.12, -0.45), at: vh(0.35, 1.4, 0.35), fov: 48, hand: 0.8 },
    { u: 2.0, pos: vh(0, 1.12, -0.45), at: vh(0.05, 1.45, 0.15), fov: 46, cut: true, hand: 0.8 },
    { u: 2.4, pos: vh(0, 1.12, -0.45), at: vh(0.1, 1.3, 0.05), fov: 46, hand: 1 },
    // the bite: we turn to look at our own left shoulder
    { u: 2.7, pos: vh(-0.02, 1.12, -0.46), at: vh(0.6, 0.72, -0.5), fov: 48, tension: 0.6, hand: 1.2 },
    { u: 3.1, pos: vh(-0.02, 1.12, -0.46), at: vh(0.58, 0.74, -0.5), fov: 48, hand: 1 },
    // always there: her face, close, looking down at us
    { u: 3.4, pos: vh(0, 1.12, -0.45), at: vh(0, 1.45, 0.05), fov: 46 },
    { u: 5.3, pos: vh(0, 1.11, -0.47), at: vh(0, 1.45, 0.05), fov: 44, tension: 0.8 },
    // the weight: the phone on the sheet beside us, then the shadows on the wall behind
    { u: 5.8, pos: vh(0, 1.12, -0.45), at: vh(0.35, 0.5, -0.85), fov: 48 },
    { u: 6.4, pos: vh(0, 1.12, -0.45), at: vh(0.36, 0.5, -0.87), fov: 46 },
    { u: 6.9, pos: vh(0.1, 1.2, -0.4), at: vh(0.2, 1.3, -3), fov: 58 },
    // the breaks: her, sitting on the bed, and the line between us
    { u: 7.4, pos: vh(0.05, 1.12, -0.42), at: vh(0.5, 0.85, -1.5), fov: 54 },
    { u: 8.5, pos: vh(0.05, 1.12, -0.42), at: vh(0.35, 0.85, -1.4), fov: 52 },
    // Dehradun: alone, the phone
    { u: 8.7, pos: vh(0, 1.1, -0.45), at: vh(0.0, 0.8, 0.2), fov: 50 },
    { u: 10.1, pos: vh(0, 1.1, -0.45), at: vh(0.0, 0.9, 0.25), fov: 48 },
    { u: 11.3, pos: vh(0, 1.1, -0.45), at: vh(0.0, 0.93, 0.25), fov: 44, tension: 0.8 },
    // the tattoo parlour, from our stool
    { u: 11.4, pos: vt(1.55, 1.08, 0.9), at: vt(0, 0.85, -0.5), fov: 52, cut: true, hand: 0.6 },
    { u: 12.6, pos: vt(1.5, 1.08, 0.88), at: vt(0.08, 0.95, -0.45), fov: 36, hand: 0.6 },
    { u: 13.3, pos: vt(1.5, 1.06, 0.88), at: vt(1.45, 0.4, 0.35), fov: 50, hand: 0.6 },
    { u: 14.0, pos: vt(1.5, 1.08, 0.9), at: vt(0.05, 0.9, -0.45), fov: 40, hand: 0.6 },
    // reassurance: her hands on our chest; we cannot hold her eyes
    { u: 14.2, pos: vh(0, 1.12, -0.45), at: vh(0, 1.45, 0.05), fov: 46, cut: true },
    { u: 14.9, pos: vh(0, 1.12, -0.46), at: vh(0, 1.45, 0.2), fov: 44 },
    { u: 15.4, pos: vh(0, 1.12, -0.45), at: vh(-1.2, 0.9, 0.5), fov: 48, tension: 0.6 },
    { u: 15.9, pos: vh(0, 1.11, -0.45), at: vh(0, 0.85, 0.15), fov: 48 },
    // the leaving: stand, the keys, look back once, the door
    { u: 16.4, pos: vh(-0.9, 1.62, -0.3), at: vh(-1.75, 0.78, -0.35), fov: 54 },
    { u: 16.9, pos: vh(-1.15, 1.64, -0.05), at: vh(0.25, 1.0, -1.35), fov: 52 },
    { u: 17.5, pos: vh(-1.7, 1.64, 0.25), at: vh(-2.3, 0.6, 0.3), fov: 52 },
    { u: 18, pos: vh(-1.95, 1.6, 0.3), at: vh(-2.4, 0.1, 0.3), fov: 50 },
  ],
  look: [
    { u: 0, veilBlack: 0.9, veilWhite: 0, exposure: 0.42, saturation: 1.2, contrast: 1.12, tint: [1.1, 0.92, 0.95], paint: 0.5, ink: 0.4, bloom: 1.3, vignette: 0.6, grain: 0.45, paper: 0.1 },
    { u: 0.3, veilBlack: 0 },
    { u: 3.2, saturation: 1.1 },
    { u: 4.0, saturation: 0.8, ca: 0.35 },
    { u: 5.6, saturation: 1.0, ca: 0.1 },
    { u: 8.6, exposure: 0.42, saturation: 1.0 },
    { u: 9.0, exposure: 0.3, saturation: 0.7 },
    { u: 11.4, exposure: 0.42, saturation: 0.9, tint: [1.08, 1.02, 0.86] },
    { u: 14.2, saturation: 1.1, tint: [1.1, 0.92, 0.95] },
    { u: 17.4, veilWhite: 0 },
    { u: 18, veilWhite: 0.6 },
  ],
  fog: { color: '#120408', near: 6, far: 20 },
}
