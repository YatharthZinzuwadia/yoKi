// 03.5 — The ward (inward force). A treatment room: fluorescent tubes, green-white walls, one
// bed, a tray, blister packs; a nurse's silhouette behind the door's window, never entering.
// The room is slowly getting smaller — the walls breathe in. The voices become writing that
// crawls across the walls in many hands; faces push out of the plaster as if through latex.
// Our own shadow stands up off the floor, turns to us and reaches for the throat; the frame
// closes in. The work years bleed in (a clock spinning, a commute's headlights sweeping the
// ceiling). Then the grip loosens, the shadow sinks back into the floor, and a seam of light
// opens in the wall with one thread of light hanging in it. We follow it (into Chapter 04).
//
// HOW: the walls carry a canvas of writing whose UVs scroll (texture.offset) so the words crawl.
// Faces are wall-coloured ellipsoids that swell out of the plane (scale.z grows), each with
// three dark dents for eyes and mouth. The shadow is a baked body flattened to a sheet.

import { useMemo } from 'react'
import { BoxGeometry as BoxG, CircleGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry as PlaneG, RepeatWrapping, SphereGeometry, Vector3 } from 'three'
import { audio } from '../../audio/engine'
import type { SceneRange } from '../../content/film'
import { fx } from '../../engine/fx'
import { lerp, rng, smoothstep } from '../../engine/math'
import { makeTriggers } from '../../engine/triggers'
import { FIG } from '../../gl/parts/figure'
import { painted } from '../../gl/materials/painted'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { SceneSpec } from '../types'
import { wallWriting } from '../draw'
import { canvasTex, glow, hemi, light, O3, silhouette, useBaked } from '../kit'

const O = new Vector3(O3.x, 0, O3.z - 800)
const VOICES = ['they know', 'you’re not real', 'look at the door', 'don’t eat that', 'they’re watching you', 'pagal', 'nobody is coming', 'say it again', 'you did this']
/** Room half-size at rest (x, z) and height. */
const RX = 2.4, RZ = 2.8, RH = 2.9

function Ward({ range: r }: { range: SceneRange }) {
  const baked = useBaked({ reach: { ...FIG.stand, upperarm_r: [-0.2, 0.2, 1], lowerarm_r: [0, 0.3, 1], upperarm_l: [0.2, 0.2, 1], lowerarm_l: [0, 0.3, 1] }, nurse: FIG.stand })
  const writing = useMemo(() => {
    const t = canvasTex(1024, 512, (c, w, h) => wallWriting(c, w, h, VOICES, 71, 'rgba(40,30,28,0.9)', '#c9d4c8'))
    t.wrapS = t.wrapT = RepeatWrapping
    return t
  }, [])
  const wallMat = useMemo(() => painted({ map: writing, roughness: 0.9, color: '#e8ede6' }), [writing])
  const floorMat = useMemo(() => painted({ color: '#9fb8a0', roughness: 0.5, bands: 0.06 }), [])
  const steel = useMemo(() => painted({ color: '#b8bcbc', roughness: 0.35, metalness: 0.8 }), [])
  const sheet = useMemo(() => painted({ color: '#e8ede6', roughness: 0.95 }), [])
  const tube = useMemo(() => glow('#f4fff6'), [])
  // the room is a group so it can breathe in (scale x/z) around the camera
  const room = useMemo(() => new Group(), [])
  // faces in the walls: ellipsoids of the wall's own material, with dark dents
  const faces = useMemo(() => {
    const rr = rng(72)
    const skinWall = painted({ color: '#dfe6dc', roughness: 0.6, rim: [0.8, 0.9, 0.8, 0.4] })
    const dent = new MeshBasicMaterial({ color: '#1a1e1a' })
    return Array.from({ length: 7 }, (_, i) => {
      const g = new Group()
      const head = new Mesh(new SphereGeometry(0.22, 24, 16), skinWall)
      head.scale.set(1, 1.3, 1)
      g.add(head)
      for (const [x, y, s] of [[-0.075, 0.07, 0.035], [0.075, 0.07, 0.035], [0, -0.12, 0.05]] as const) {
        const d = new Mesh(new SphereGeometry(s, 10, 8), dent)
        d.position.set(x, y, 0.19)
        d.scale.set(1, i % 2 && y < 0 ? 1.6 : 0.8, 0.4)
        g.add(d)
      }
      // on one of the four walls, spread around the room
      const wallIx = i % 3
      const along = (rr() - 0.5) * 3
      const y = 1.1 + rr() * 1.2
      if (wallIx === 0) g.position.set(along, y, -RZ), g.rotation.set(0, 0, 0)
      else if (wallIx === 1) g.position.set(-RX, y, along * 0.8), g.rotation.set(0, Math.PI / 2, 0)
      else g.position.set(RX, y, along * 0.8), g.rotation.set(0, -Math.PI / 2, 0)
      return { g, delay: rr() * 1.4 }
    })
  }, [])
  // our shadow: a black sheet of a man, rising off the floor and reaching
  const shadow = useMemo(() => {
    const m = new Mesh(baked.reach, new MeshBasicMaterial({ color: '#000', side: DoubleSide }))
    m.scale.set(1, 1, 0.04)
    return m
  }, [baked])
  const nurse = useMemo(() => new Mesh(baked.nurse, silhouette('#2a302c', [0.8, 0.9, 0.8, 0.3])), [baked])
  // the clock of the work years, spinning
  const clock = useMemo(() => {
    const g = new Group()
    const face = new Mesh(new CircleGeometry(0.28, 32), painted({ color: '#f2f2ee', roughness: 0.4 }))
    const hand = new Mesh(new CircleGeometry(0.02, 4), new MeshBasicMaterial({ color: '#111' }))
    hand.scale.set(1, 10, 1)
    hand.position.y = 0.09
    const pivot = new Group()
    pivot.add(hand)
    g.add(face, pivot)
    return { g, pivot }
  }, [])
  // the seam of light that opens in the far wall, and the thread hanging in it
  const seam = useMemo(() => new Mesh(new CircleGeometry(1, 4), glow('#fff6e8')), [])
  const thread = useMemo(() => new Mesh(new SphereGeometry(1, 6, 4), glow('#ffd9a0')), [])
  const trig = useMemo(() => makeTriggers(), [])

  useSceneFrame(r, (u) => {
    const p = trig.step(u)
    hemi([0.12, 0.15, 0.13], [0.06, 0.07, 0.06])
    // the tubes flicker (one of them dying)
    const fl = u % 0.9 < 0.05 ? 0.3 : 1
    light(O.x, RH - 0.2, O.z - 0.5, 6, '#eaffef', 3 * fl)
    light(O.x - 1, RH - 0.2, O.z - 2, 4, '#eaffef', 1.6)
    // the walls breathe in (the room shrinks ~22% across the scene)
    const shrink = 1 - smoothstep(0, 4.6, u) * 0.22 + Math.sin(u * 3.1) * 0.01 + smoothstep(5.2, 6.5, u) * 0.22
    room.scale.set(shrink, 1, shrink)
    room.position.set(O.x, 0, O.z)
    // the writing crawls
    writing.offset.set(u * 0.05, u * 0.012)
    // faces push out of the plaster, one after another
    faces.forEach((f, i) => {
      const k = smoothstep(1 + f.delay, 2.2 + f.delay, u) * (1 - smoothstep(5, 5.6, u))
      f.g.scale.set(1, 1, 0.05 + k * 0.9)
      f.g.visible = k > 0.01
      if (trig.crossed(p, u, 1 + f.delay)) audio.cue((['whisper0', 'whisper1', 'whisper2'] as const)[i % 3], { gain: 0.35, pan: f.g.position.x / RX })
    })
    // the shadow: lying flat on the floor in front of us, standing up, reaching; then sinking
    const rise = smoothstep(2.6, 3.4, u) * (1 - smoothstep(4.6, 5.3, u))
    shadow.visible = rise > 0.01 || u < 2.6
    shadow.position.set(O.x, 0.005, O.z - lerp(0.6, 0.75, rise))
    shadow.rotation.set(-Math.PI / 2 * (1 - rise), Math.PI, 0)
    const grip = smoothstep(3.3, 3.9, u) * (1 - smoothstep(4.5, 5.1, u))
    fx.black += grip * 0.55
    fx.shake += grip * 0.006
    if (trig.crossed(p, u, 3.4)) audio.cue('heart', { gain: 0.7 })
    if (trig.crossed(p, u, 3.9)) audio.cue('heart', { gain: 0.8, rate: 1.15 })
    // the work years: a clock spinning, headlights sweeping the ceiling
    clock.pivot.rotation.z = -u * 9
    const sweep = (u * 0.7) % 1
    light(O.x - RX + sweep * RX * 2, RH - 0.1, O.z - 1, 3, '#ffffff', 1.2 * Math.sin(sweep * Math.PI) * smoothstep(1.5, 2.5, u))
    // the seam opens (a tall thin diamond of light) and the thread hangs in it
    const open = smoothstep(5.3, 6.3, u)
    seam.visible = thread.visible = open > 0.001
    seam.scale.set(0.02 + open * 0.25, 1.4 * open + 0.01, 1)
    seam.position.set(O.x + 0.2, 1.5, O.z - RZ * shrink + 0.03)
    thread.scale.set(0.006, 0.9 * open + 0.01, 0.006)
    thread.position.set(O.x + 0.2, 1.5, O.z - RZ * shrink + 0.3)
    if (open > 0) light(O.x + 0.2, 1.5, O.z - RZ * shrink + 0.5, 4, '#fff1d8', 3 * open)
    if (trig.crossed(p, u, 5.3)) audio.cue('breath', { gain: 0.6, rate: 0.85 })
    // the nurse at the door window, never entering
    nurse.position.set(O.x + RX * shrink + 0.6, 0, O.z + 1.2)
    nurse.rotation.y = -Math.PI / 2
  })

  return (
    <SceneRoot range={r}>
      <primitive object={room} />
      {/* everything inside `room` scales with the breathing walls */}
      <RoomContents room={room} wallMat={wallMat} floorMat={floorMat} steel={steel} sheet={sheet} tube={tube} faces={faces.map((f) => f.g)} clock={clock.g} />
      <primitive object={shadow} />
      <primitive object={nurse} />
      <primitive object={seam} />
      <primitive object={thread} />
    </SceneRoot>
  )
}

/** Fills the breathing room group once (walls, floor, ceiling, bed, tray, faces, clock). */
function RoomContents(p: { room: Group; wallMat: Mesh['material']; floorMat: Mesh['material']; steel: Mesh['material']; sheet: Mesh['material']; tube: Mesh['material']; faces: Group[]; clock: Group }) {
  useMemo(() => {
    const { room } = p
    room.clear()
    const wall = (w: number, x: number, z: number, ry: number) => {
      const pm = new Mesh(new PlaneG(w, RH), p.wallMat)
      pm.position.set(x, RH / 2, z)
      pm.rotation.y = ry
      pm.receiveShadow = true
      room.add(pm)
    }
    wall(RX * 2, 0, -RZ, 0)
    wall(RZ * 2, -RX, 0, Math.PI / 2)
    wall(RZ * 2, RX, 0, -Math.PI / 2)
    wall(RX * 2, 0, RZ, Math.PI)
    const floor = new Mesh(new PlaneG(RX * 2, RZ * 2), p.floorMat)
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    const ceil = new Mesh(new PlaneG(RX * 2, RZ * 2), p.floorMat)
    ceil.rotation.x = Math.PI / 2
    ceil.position.y = RH
    room.add(floor, ceil)
    // two fluorescent tubes
    for (const x of [-0.6, 0.6]) {
      const t = new Mesh(new BoxG(0.08, 0.05, 1.6), p.tube)
      t.position.set(x, RH - 0.04, -0.6)
      room.add(t)
    }
    // the bed: steel frame, mattress, sheet; the tray with pills on it
    const frame = new Mesh(new BoxG(1, 0.08, 2.1), p.steel)
    frame.position.set(-1.3, 0.55, -1.2)
    const mat = new Mesh(new BoxG(0.95, 0.18, 2.0), p.sheet)
    mat.position.set(-1.3, 0.68, -1.2)
    mat.castShadow = true
    room.add(frame, mat)
    for (const [x, z] of [[-1.75, -0.2], [-0.85, -0.2], [-1.75, -2.2], [-0.85, -2.2]]) {
      const leg = new Mesh(new BoxG(0.05, 0.55, 0.05), p.steel)
      leg.position.set(x, 0.27, z)
      room.add(leg)
    }
    const tray = new Mesh(new BoxG(0.4, 0.02, 0.3), p.steel)
    tray.position.set(-1.1, 0.8, -0.5)
    room.add(tray)
    for (let i = 0; i < 4; i++) {
      const pill = new Mesh(new BoxG(0.06, 0.01, 0.1), p.sheet)
      pill.position.set(-1.2 + i * 0.07, 0.82, -0.5)
      room.add(pill)
    }
    for (const f of p.faces) room.add(f)
    p.clock.position.set(1.2, 2.1, -RZ + 0.02)
    room.add(p.clock)
  }, [p])
  return null
}

const v = (x: number, y: number, z: number) => [O.x + x, y, O.z + z] as const

export const wardSpec: SceneSpec = {
  id: 'p3.ward',
  Component: Ward,
  camera: [
    { u: 0, pos: v(0.6, 1.6, 2.2), at: v(-0.6, 1.2, -2), fov: 60, cut: true, hand: 1.8 },
    { u: 1.8, pos: v(0.4, 1.58, 1.6), at: v(-2, 1.6, 0), fov: 60 },
    { u: 2.8, pos: v(0.2, 1.55, 1.2), at: v(0, 0.6, -0.8), fov: 58 },
    { u: 3.6, pos: v(0.15, 1.5, 1.1), at: v(0, 1.7, -0.8), fov: 54, roll: 0.04 },
    { u: 4.6, pos: v(0.2, 1.55, 1.1), at: v(1.6, 2.3, -1.5), fov: 60 },
    { u: 5.8, pos: v(0.2, 1.55, 0.6), at: v(0.2, 1.5, -2.8), fov: 52 },
    { u: 7, pos: v(0.2, 1.5, -1.6), at: v(0.2, 1.5, -3.5), fov: 48 },
  ],
  look: [
    { u: 0, veilBlack: 0.9, veilWhite: 0, exposure: 0.35, saturation: 0.8, contrast: 1.05, tint: [0.95, 1.05, 0.97], paint: 0.55, ink: 0.4, bloom: 0.8, vignette: 0.55, grain: 0.45, paper: 0.15, ca: 0.15 },
    { u: 0.4, veilBlack: 0 },
    { u: 3.6, ca: 0.6, saturation: 0.6 },
    { u: 5.2, ca: 0.1, saturation: 0.85 },
    { u: 6.6, veilWhite: 0.0 },
    { u: 7, veilWhite: 0.85 },
  ],
  fog: { color: '#1c241e', near: 4, far: 14 },
}
