// 05.0 + 05.1 — Impact and the pit (madness). After the fall: black, a crunch in the low end,
// the shattered sigil (content/copy.ts THRESHOLDS). Then we are on our back at the bottom of a
// shaft that is plainly the inside of a mind. The walls are stretched skin: every face of the
// film pushes through, mouths open; arms press through the membrane from the other side and
// reach for us. The voices crawl over everything as writing (English, Hindi, Gujarati, in
// Latin letters). Time skips — whole moments are missing. The eye scar reopens and bleeds into
// the left of frame. At the end our own hand covers our eyes: dark. One breath in, one out.
//
// HOW: the shaft is an open cylinder seen from inside, its material the canvas of writing.
// Faces are ellipsoid bumps of the same skin; the arms are baked "reaching" bodies standing
// OUTSIDE the cylinder so only their forearms and hands come through the wall. Missing time is
// quantised black frames; flashes are capped (≤ 3 per second) for photosensitive viewers.

import { useMemo } from 'react'
import { BackSide, CylinderGeometry, Group, Mesh, MeshBasicMaterial, RepeatWrapping, SphereGeometry } from 'three'
import { audio } from '../../audio/engine'
import type { SceneRange } from '../../content/film'
import { fx } from '../../engine/fx'
import { bump, rng, smoothstep } from '../../engine/math'
import { makeTriggers } from '../../engine/triggers'
import { painted } from '../../gl/materials/painted'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { SceneSpec } from '../types'
import { wallWriting } from '../draw'
import { canvasTex, hemi, instanced, light, O5, useBaked, within } from '../kit'
import { P } from '../poses'

const O = O5
const R = 3.2, HGT = 26
const VOICES = ['you’re nothing', 'pagal', 'she never loved you', 'they’re laughing', 'look behind you', 'tu kuch nahi hai', 'badho', 'koi nathi', 'nobody stayed', 'you did this']

function Pit({ range: r }: { range: SceneRange }) {
  const baked = useBaked({ reach: P.reaching, reach2: { ...P.shove, neck_01: [0, 1, 0.4] } }, { cell: 0.03 })
  const tex = useMemo(() => {
    const t = canvasTex(1024, 1024, (c, w, h) => wallWriting(c, w, h, VOICES, 121, 'rgba(30,6,10,0.85)', '#8a4a44'))
    t.wrapS = t.wrapT = RepeatWrapping
    t.repeat.set(3, 4)
    return t
  }, [])
  const skin = useMemo(() => painted({ map: tex, color: '#c08a7a', roughness: 0.55, side: BackSide, rim: [1, 0.5, 0.45, 0.4], detail: [0.25, 1.5, 0.2, 0.2] }), [tex])
  const flesh = useMemo(() => painted({ color: '#a8746a', roughness: 0.5, rim: [1, 0.55, 0.5, 0.6] }), [])
  // faces in the walls (a ring of them, at several heights)
  const faces = useMemo(() => {
    const rr = rng(122)
    const dent = new MeshBasicMaterial({ color: '#1a0606' })
    return Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2 + rr() * 0.3
      const y = 1 + rr() * 12
      const g = new Group()
      const head = new Mesh(new SphereGeometry(0.3, 24, 16), flesh)
      head.scale.set(1, 1.3, 1)
      g.add(head)
      for (const [x, yy, s] of [[-0.1, 0.1, 0.05], [0.1, 0.1, 0.05], [0, -0.16, 0.08]] as const) {
        const d = new Mesh(new SphereGeometry(s, 10, 8), dent)
        d.position.set(x, yy, 0.27)
        d.scale.set(1, yy < 0 ? 1.8 : 0.9, 0.4)
        g.add(d)
      }
      g.position.set(O.x + Math.cos(a) * R, y, O.z + Math.sin(a) * R)
      g.lookAt(O.x, y, O.z)
      return { g, delay: rr() * 3 }
    })
  }, [flesh])
  // arms through the wall: bodies standing just outside, facing in, so their hands come through
  const arms = useMemo(() => {
    const rr = rng(123)
    const items = Array.from({ length: 22 }, (_, i) => {
      const a = (i / 22) * Math.PI * 2 + rr()
      const y = -1.4 + rr() * 9
      const d = R + 0.55
      // (positions relative to the shaft's axis; the meshes sit at O so scaling pushes them inward radially)
      return { p: [Math.cos(a) * d, y, Math.sin(a) * d] as const, r: [0, -a - Math.PI / 2, 0] as const, s: 0.95 + rr() * 0.2 }
    })
    const a = instanced(baked.reach, flesh, items.filter((_, i) => i % 2 === 0))
    const b = instanced(baked.reach2, flesh, items.filter((_, i) => i % 2 === 1))
    a.position.copy(O)
    b.position.copy(O)
    return { a, b }
  }, [baked, flesh])
  const trig = useMemo(() => makeTriggers(), [])

  useSceneFrame(r, (u) => {
    const p = trig.step(u)
    hemi([0.16, 0.06, 0.07], [0.08, 0.03, 0.03])
    // a sick light from far above, and a pulse of red near us like a heartbeat
    const beat = Math.pow(Math.max(0, Math.sin(u * 7)), 12)
    light(O.x, HGT - 2, O.z, 30, '#d4c24a', 1.2)
    light(O.x, 2, O.z, 7, '#c0392b', 3 + beat * 3)
    light(O.x, 7, O.z, 10, '#e0a090', 2.5)
    light(O.x + 1, 6, O.z - 1, 8, '#3b1e54', 2)
    tex.offset.set(u * 0.03, -u * 0.05)
    // faces swell out of the skin one after another
    faces.forEach((f) => {
      const k = smoothstep(1.4 + f.delay, 2.6 + f.delay, u) * (1 - smoothstep(6.0, 6.6, u))
      f.g.scale.set(1, 1, 0.05 + k)
      f.g.visible = k > 0.01
    })
    // the arms push further in as it gets worse (shrinking the ring brings the hands inward)
    const push = smoothstep(2.5, 5, u) * (1 - smoothstep(6, 6.6, u))
    arms.a.scale.set(1 - push * 0.14, 1, 1 - push * 0.14)
    arms.b.scale.copy(arms.a.scale)
    // missing time: whole moments simply aren't there (black frames, not flashes)
    if (u > 1.8 && u < 6 && Math.floor(u * 9) % 7 === 0) fx.black += 0.95
    // inverted flashes on strong scroll, capped and softened
    fx.ca += 0.4 + push * 0.6
    fx.blood += smoothstep(3, 4.5, u) * 0.6 * (1 - smoothstep(6.2, 6.6, u))
    for (const t of [2.1, 3.4, 4.6]) if (trig.crossed(p, u, t)) audio.cue((['whisper0', 'whisper1', 'whisper2'] as const)[Math.round(t) % 3], { gain: 0.6, pan: Math.sin(t * 3) })
    for (const t of [1.2, 2.8, 4.0, 5.2]) if (trig.crossed(p, u, t)) audio.cue('heart', { gain: 0.5, rate: 0.8 })
    // our hand covers our eyes: dark. One breath.
    fx.black += smoothstep(6.1, 6.5, u) * within(u, r.length)
    if (trig.crossed(p, u, 6.3)) audio.cue('breath', { gain: 0.7, rate: 0.8 })
    fx.shake += bump(u, 0, 0.4, 0.3) * 0.08
  })

  return (
    <SceneRoot range={r}>
      <mesh position={[O.x, HGT / 2 - 1, O.z]} material={skin}>
        <primitive object={new CylinderGeometry(R, R * 0.8, HGT, 48, 12, true)} attach="geometry" />
      </mesh>
      <mesh position={[O.x, 0, O.z]} rotation-x={-Math.PI / 2} material={painted({ color: '#2a1414', roughness: 0.6 })}>
        <circleGeometry args={[R, 48]} />
      </mesh>
      {faces.map((f, i) => (
        <primitive key={i} object={f.g} />
      ))}
      <primitive object={arms.a} />
      <primitive object={arms.b} />
    </SceneRoot>
  )
}

const v = (x: number, y: number, z: number) => [O.x + x, y, O.z + z] as const

export const pitSpec: SceneSpec = {
  id: 'p5.madness',
  Component: Pit,
  camera: [
    { u: 0, pos: v(0, 0.35, 0.6), at: v(0, 14, -0.4), fov: 70, roll: 0.3, cut: true, hand: 2.2 },
    { u: 1.8, pos: v(0, 0.4, 0.5), at: v(0.5, 10, -1), fov: 66, roll: 0.1 },
    { u: 3.0, pos: v(0, 1.1, 0.3), at: v(-3, 2, 0.5), fov: 62, roll: -0.12 },
    { u: 4.2, pos: v(0, 1.2, 0), at: v(2.5, 3, -2), fov: 58, roll: 0.15 },
    { u: 5.4, pos: v(0, 1.25, 0), at: v(0, 1.6, -3), fov: 54, roll: -0.05 },
    { u: 7, pos: v(0, 1.25, 0), at: v(0, 1.4, -3), fov: 50 },
  ],
  look: [
    { u: 0, veilBlack: 1, veilWhite: 0, exposure: 0.4, saturation: 1.2, contrast: 1.2, tint: [1.1, 0.88, 0.9], paint: 0.6, ink: 0.55, bloom: 0.9, vignette: 0.65, grain: 0.6, paper: 0.1, bloodLeft: 0.3, ca: 0.5, invert: 0 },
    { u: 1.8, veilBlack: 0 },
    { u: 3.2, invert: 0 },
    { u: 3.35, invert: 0.6 },
    { u: 3.5, invert: 0 },
    { u: 4.7, invert: 0 },
    { u: 4.85, invert: 0.6 },
    { u: 5.0, invert: 0 },
  ],
  fog: { color: '#1a0608', near: 6, far: 30 },
}
