// 03.1 — The street. An Ahmedabad night street: shops shuttered under painted signboards, flats
// above with lit windows, balconies and washing, wires in bundles between concrete poles, sodium
// lamps, a chai cart still steaming. Men lean on their bikes, and as we pass their eyes come to us,
// one after another. Our shadow walks with us along the wall, three storeys tall; at a niche in
// the wall a small Hanuman shrine, fresh sindoor and an oil lamp, and our hand goes to it.
//
// HOW: the whole street is a SetKit (gl/parts/street.ts) merged into ~20 draws. The men are the
// real cast on mocap idles with look-at. The giant shadow is the real "yoki" figure in flat black,
// squashed against the wall and walked by distance so its feet never slide. The thread round our
// neck hangs from a point under the camera, so it swings into frame whenever we look down.

import { useMemo } from 'react'
import { CylinderGeometry, Group, Mesh, MeshBasicMaterial, SphereGeometry, Vector3 } from 'three'
import { audio } from '../../audio/engine'
import type { SceneRange } from '../../content/film'
import { view } from '../../engine/anchors'
import { film } from '../../engine/director'
import { fx } from '../../engine/fx'
import { rng, smoothstep } from '../../engine/math'
import { makeTriggers } from '../../engine/triggers'
import { painted } from '../../gl/materials/painted'
import { Animator, drive, seedOf, type MKey } from '../../gl/motion/animator'
import { useMotionLibrary } from '../../gl/motion/clips'
import { mixPose, newPose, POSES, preloadArms, useArm } from '../../gl/parts/arm'
import { preloadCast, useCast, useCastBuilder, type CastName } from '../../gl/parts/cast'
import { makeContacts } from '../../gl/parts/contact'
import { makeDust } from '../../gl/parts/Dust'
import { makePuffs } from '../../gl/parts/puffs'
import { bx, cy, makeSet, rb, sp, to } from '../../gl/parts/setkit'
import { buildBike, buildCart, buildHouse, buildPole, buildWires, street } from '../../gl/parts/street'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { SceneSpec } from '../types'
import { touchFar } from '../pov'
import { camPoint, glow, hemi, light, O3, skyMaterial, sun, within } from '../kit'
import { P } from '../poses'

preloadArms(['adult'])
preloadCast(['lad', 'brute', 'man_jacket', 'man_shirt', 'vendor', 'yoki'])

const O = O3
/** The walk: camera z (relative to O) at scene time u. */
const walkZ = (u: number) => 4 - (Math.max(0, Math.min(u, 6)) / 6) * 46
/** Lamp posts: z, side (−1 left). */
const POLES = [[-2, 1], [-13, -1], [-24.5, 1], [-36, -1], [-48, 1], [-60, -1]] as const
const SHRINE = new Vector3(O.x - 5.62, 1.45, O.z - 24)
/** The men by their bikes: who, x, z, facing x, act. */
const MEN: [CastName, number, number, number, MKey[]][] = [
  ['lad', -3.4, -9, 1, [[0, { clip: 'talk', loop: true, t0: 3 }]]],
  ['brute', 3.6, -15, -1, [[0, { clip: 'wait_man', loop: true, t0: 1, upper: P.lean, upperW: 0.6 }]]],
  ['man_jacket', -3.5, -31, 1, [[0, { clip: 'idle_weight', loop: true, t0: 4, upper: P.lean, upperW: 0.5 }]]],
  ['man_shirt', 3.4, -36.5, -1, [[0, { clip: 'wait_bus', loop: true, mirror: true }]]],
]

function Street({ range: r }: { range: SceneRange }) {
  useMotionLibrary()
  const make = useCastBuilder(['lad', 'brute', 'man_jacket', 'man_shirt', 'vendor'])
  const shadowMat = useMemo(() => new MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.75, depthWrite: false }), [])
  const giant = useCast('yoki', { material: shadowMat, scale: 5 })
  const giantAnim = useMemo(() => new Animator(giant, { breath: 0, alive: 0 }), [giant])
  const arm = useArm('adult', { sleeve: '#141416' })
  const sky = useMemo(() => skyMaterial([0.004, 0.008, 0.025], [0.02, 0.03, 0.06], [0.16, 0.08, 0.035]), [])
  const trig = useMemo(() => makeTriggers(), [])

  // ── the street: road, footpaths, two rows of houses, poles and wires, bikes, the chai cart ──
  const set = useMemo(() => {
    const s = makeSet(), m = street(), rr = rng(31)
    s.put(bx(9.2, 0.1, 96), m.road, [O.x, -0.05, O.z - 30])
    for (const x of [-1, 1]) {
      s.put(bx(1.25, 0.2, 96), m.concrete, [O.x + x * 5.2, 0.1, O.z - 30])
      s.put(rb(0.2, 0.22, 96, 0.03), m.concrete, [O.x + x * 4.58, 0.1, O.z - 30])
      // houses down this side, front at the footpath's edge
      let z = 10, k = x > 0 ? 3 : 0
      while (z > -78) {
        const w = 3.6 + rr() * 2.6
        // leave the shrine's wall on the left: a plain plastered stretch with the niche
        if (x < 0 && z - w < -21 && z > -27) { s.at([O.x - 5.8 - 1, 0, O.z - 24], Math.PI / 2, () => s.put(bx(6, 5.4, 2), m.walls[1], [0, 2.7, -1])); z = -27; continue }
        s.at([O.x + x * 5.8, 0, O.z + z - w / 2], -x * Math.PI / 2, () => buildHouse(s, w, 1 + Math.floor(rr() * 3), k++, (x > 0 && k === 5) || (x < 0 && k === 3)))
        z -= w
      }
    }
    // poles, the wires between them and into the houses
    POLES.forEach(([z, side], i) => {
      s.at([O.x + side * 4.95, 0.2, O.z + z], 0, () => buildPole(s, -side))
      const nx = POLES[i + 1]
      if (nx) buildWires(s, [O.x + side * 4.95, 6.4, O.z + z], [O.x + nx[1] * 4.95, 6.4, O.z + nx[0]], 6, i)
      buildWires(s, [O.x + side * 4.95, 6.3, O.z + z], [O.x + side * 5.8, 4.3, O.z + z - 3], 2, i + 20)
    })
    // bikes along the curbs (the men's, and others), one scooter-ish knot near the cart
    const bikes: [number, number, number][] = [[-3.6, -7.6, 0.4], [3.75, -14, 2.7], [-3.7, -29.5, 0.5], [3.65, -35, 2.8], [-3.8, -12, 0.6], [3.7, -40, 2.6], [-3.6, -42, 0.3], [3.8, -4, 2.9]]
    bikes.forEach(([x, z, ry], i) => s.at([O.x + x, 0, O.z + z], ry, () => buildBike(s, i)))
    // the chai cart: stove, kettle, a tray of glasses, a stool
    s.at([O.x + 3.4, 0, O.z - 19.5], 0, () => {
      buildCart(s, 1)
      s.put(cy(0.16, 0.18, 0.12, 18), m.iron, [0.2, 0.92, 0.4]); s.put(to(0.1, 0.015, 14), glow('#ff6a1a'), [0.2, 0.99, 0.4], [Math.PI / 2, 0, 0])
      s.put(cy(0.11, 0.13, 0.22, 18), m.steel, [0.2, 1.1, 0.4]); s.put(sp(0.07, 12), m.steel, [0.2, 1.22, 0.4]); s.bar([0.3, 1.12, 0.4], [0.42, 1.22, 0.4], 0.012, m.steel)
      s.put(rb(0.4, 0.02, 0.3), m.steel, [-0.15, 0.87, -0.2])
      for (let i = 0; i < 10; i++) s.put(cy(0.025, 0.02, 0.08, 10), m.glass, [-0.3 + (i % 5) * 0.075, 0.92, -0.27 + Math.floor(i / 5) * 0.1])
      s.put(cy(0.16, 0.18, 0.42, 14), m.plastic[2], [-0.9, 0.21, 0.4])
    })
    // the shrine: a niche cut in the plaster, saffron inside, the murti, its garland and lamp
    s.at([SHRINE.x, 0, SHRINE.z], Math.PI / 2, () => {
      const marigold = painted({ color: '#ff8a10', roughness: 0.85, detail: [0.4, 300, 0.4, 0.1] }), marigold2 = painted({ color: '#ffbe20', roughness: 0.85, detail: [0.4, 300, 0.4, 0.1] })
      const saffron = painted({ color: '#e8681a', roughness: 0.7, spec: 0.4 }), sindoor = painted({ color: '#d0341a', roughness: 0.35, spec: 1.4 }), gold = painted({ color: '#d8a030', roughness: 0.3, spec: [2.2, 1.6, 0.6] })
      s.put(bx(0.9, 1.15, 0.05), saffron, [0, 1.45, -0.28]); s.put(bx(0.06, 1.15, 0.3), saffron, [-0.45, 1.45, -0.13]); s.put(bx(0.06, 1.15, 0.3), saffron, [0.45, 1.45, -0.13])
      s.put(bx(1.0, 0.07, 0.42), m.concrete, [0, 0.88, -0.07]); s.put(bx(1.0, 0.1, 0.36), m.concrete, [0, 2.05, -0.1])
      // the murti, as most roadside ones are: a stone worn round under a century of sindoor, two
      // big eyes of silver foil, a little crown; a red cloth with a gold border hung behind it
      const lump = new SphereGeometry(0.16, 32, 24), lp = lump.attributes.position
      for (let i = 0; i < lp.count; i++) {
        const x = lp.getX(i), y = lp.getY(i), z = lp.getZ(i), k = 1 + 0.07 * Math.sin(x * 31 + y * 17) * Math.sin(z * 23 - y * 11) + 0.12 * Math.max(0, -y / 0.16)
        lp.setXYZ(i, x * k, y * (y > 0 ? 1.25 : 1), z * k * (z > 0 ? 0.8 : 0.5))
      }
      lump.computeVertexNormals()
      s.put(lump, sindoor, [0, 1.12, -0.15])
      s.put(sp(0.07, 16), sindoor, [0, 1.1, -0.04], [0, 0, 0], [1, 0.7, 0.8])
      const silver = painted({ color: '#e4e6ea', roughness: 0.2, spec: 2.4 })
      for (const x of [-0.055, 0.055]) { s.put(sp(0.034, 14), silver, [x, 1.2, -0.04], [0, 0, 0], [1, 0.8, 0.45]); s.put(sp(0.012, 10), m.black, [x * 0.92, 1.2, -0.024]) }
      s.put(cy(0.06, 0.085, 0.08, 18), gold, [0, 1.36, -0.13]); s.put(sp(0.025, 10), gold, [0, 1.42, -0.13])
      s.put(bx(0.5, 0.62, 0.005), painted({ color: '#b0141a', roughness: 0.6, spec: 0.8 }), [0, 1.35, -0.25]); s.put(bx(0.52, 0.03, 0.008), gold, [0, 1.05, -0.25]); s.put(bx(0.52, 0.03, 0.008), gold, [0, 1.65, -0.25])
      for (let i = 0; i < 26; i++) { const a = -0.1 + (i / 25) * (Math.PI + 0.2); s.put(sp(0.024, 7), i % 2 ? marigold : marigold2, [Math.cos(a) * 0.17, 1.13 - Math.sin(a) * 0.15, -0.03 + Math.sin(a) * 0.04]) }
      s.put(cy(0.05, 0.03, 0.03, 14), painted({ color: '#a8582a', roughness: 0.6 }), [0.22, 0.93, 0.02])
      s.put(cy(0.07, 0.08, 0.01, 16), m.steel, [-0.2, 0.92, 0.0]); for (let i = 0; i < 5; i++) s.put(sp(0.014, 6), painted({ color: '#ffb020' }), [-0.22 + (i % 3) * 0.02, 0.935, -0.01 + i * 0.006])
      s.bar([0, 2.0, 0.1], [0, 1.88, 0.1], 0.003, m.iron, 4); s.put(cy(0.03, 0.04, 0.05, 12), gold, [0, 1.85, 0.1])
      s.put(bx(0.004, 0.1, 0.16), saffron, [0.48, 2.4, 0.12]); s.bar([0.48, 2.2, 0.04], [0.48, 2.55, 0.04], 0.006, m.wood, 5)
    })
    return s.build()
  }, [])
  // the diya's flame, a tiny teardrop of light
  const flame = useMemo(() => {
    const f = new Mesh(new SphereGeometry(0.014, 10, 8), glow('#ffd27a'))
    f.scale.set(1, 2.2, 1)
    f.position.set(SHRINE.x + 0.02, 0.97, SHRINE.z + 0.22)
    return f
  }, [])

  // ── people ──────────────────────────────────────────────────────────────────────────────
  const men = useMemo(() => MEN.map(([who], i) => { const fig = make(who, { seed: i + 3 }); return Object.assign(new Animator(fig, { seed: seedOf(i + 70) }), { fig }) }), [make])
  const vendor = useMemo(() => { const fig = make('vendor', { seed: 9 }); return Object.assign(new Animator(fig, { seed: 9, breath: 0.8 }), { fig }) }, [make])
  const contacts = useMemo(() => makeContacts(40), [])
  const steam = useMemo(() => makePuffs(20, { color: '#c8b8a8' }), [])
  const moths = useMemo(() => makeDust({ count: 600, center: [O.x, 5.9, O.z - 28], size: [9, 1.6, 60], seed: 34, brightness: 2.2, pointSize: 1.4 }), [])
  // the thread round our neck: red cord, a silver capsule
  const thread = useMemo(() => {
    const g = new Group()
    const cord = new Mesh(new CylinderGeometry(0.0018, 0.0018, 1, 5).translate(0, -0.5, 0), painted({ color: '#a8141c', roughness: 0.7 }))
    const cap = new Mesh(new CylinderGeometry(0.008, 0.008, 0.045, 12), painted({ color: '#c8ccd2', roughness: 0.2, spec: 2.4 }))
    g.add(cord, cap)
    return { g, cord, cap }
  }, [])
  const T = useMemo(() => ({ at: new Vector3(), face: new Vector3(), a: new Vector3(), b: new Vector3(), pose: newPose(), swing: 0 }), [])

  useSceneFrame(r, (u) => {
    const p = trig.step(u)
    const cz = O.z + walkZ(u)
    // night: a blue sky light, the moon as the one shadow-caster, sodium lamps doing the rest
    hemi([0.07, 0.085, 0.13], [0.05, 0.035, 0.025])
    sun([-0.35, 0.75, 0.45], [0.55, 0.65, 0.95], 0.55, T.a.set(O.x, 0, cz - 8))
    POLES.forEach(([z, side]) => light(O.x + side * 3.45, 5.95, O.z + z, 15, '#ffa858', 9))
    const fl = 0.8 + 0.2 * Math.sin(film.clock * 23) * Math.sin(film.clock * 7.3)
    light(SHRINE.x + 0.25, 1.2, SHRINE.z, 2.4, '#ffb347', 4.5 * fl)
    flame.scale.set(1, 2.2 * (0.85 + 0.25 * fl), 1)
    light(O.x + 3.4, 1.8, O.z - 19.5, 4.5, '#ffd090', 5)
    // the open shops spill their tube light onto the footpath
    light(O.x - 4.6, 2.4, O.z - 14, 5, '#d8ecff', 2.2)
    light(O.x + 4.6, 2.4, O.z - 34, 5, '#d8ecff', 2.2)

    // the men: each on his own idle, eyes coming to us as we draw level (a ripple down the street)
    contacts.begin()
    men.forEach((a, i) => {
      const [, x, z, fx, keys] = MEN[i]
      a.lookAt = view.camera ? view.camera.position : null
      a.lookWeight = smoothstep(8, 2, Math.abs(cz - (O.z + z))) * smoothstep(0, 0.5, u - i * 0.2)
      drive(a, keys, u, T.at.set(O.x + x, 0.2, O.z + z), T.face.set(fx, 0, 0.25), i * 1.3)
      contacts.body(a.fig, 0.2)
    })
    drive(vendor, [[0, { clip: 'idle', loop: true, t0: 2, upper: P.phoneUp, upperW: 0.15 }]], u, T.at.set(O.x + 3.35, 0, O.z - 18.2), T.face.set(-0.3, 0, -1))
    vendor.lookAt = view.camera?.position ?? null
    vendor.lookWeight = smoothstep(6, 2, Math.abs(cz - (O.z - 19)))
    contacts.body(vendor.fig, 0)
    contacts.end()
    steam.begin()
    steam.column(O.x + 3.6, 1.25, O.z - 19.1, 10, film.clock, { life: 2.6, rise: 1.4, size: 0.12, alpha: 0.35, drift: 0.25 })
    steam.end()

    // our shadow on the right wall, three storeys tall, walking with us a few steps ahead
    const dist = Math.max(0, u) * (46 / 6)
    drive(giantAnim, [[0, { clip: 'walk', loop: true, dist }]], u, T.at.set(O.x + 5.77, 0.2, cz - 5), T.face.set(0, 0, -1))
    giant.root.scale.set(0.004, 1, 1)
    giant.root.visible = u > -0.3 && u < 6.2

    // the shrine: our hand goes to it, touches the wall below the murti, comes back
    const reach = smoothstep(2.55, 3.05, u) * (1 - smoothstep(3.35, 3.75, u))
    arm.root.visible = reach > 0.01
    if (arm.root.visible) {
      // forced perspective: the fingertips sit on the line from our eye to the foot of the murti,
      // so on screen they touch it; on the way in and out they come up from below the frame
      mixPose(POSES.relaxed, POSES.point, reach * 0.4, T.pose)
      T.b.set(SHRINE.x + 0.12, 1.0 - (1 - reach) * 1.2, SHRINE.z + 0.2)
      touchFar(arm, T.b, 0.5, { shoulder: [0.18, -0.3, 0.06], pole: [0.8, -0.6, 0], fingers: [-0.2, 0.15, -1], palm: [-0.5, -0.7, -0.2] }, T.pose, 'middle')
    }
    // the thread hangs from under our chin; looking down brings it into frame, and it swings
    if (view.camera) {
      const neck = camPoint(0.0, -0.17, -0.07, T.a)
      T.swing += (Math.sin(film.clock * 2.1) * 0.04 + (u > 2.5 && u < 3.6 ? 0.12 : 0) - T.swing) * 0.05
      thread.g.position.copy(neck)
      thread.g.rotation.set(T.swing, 0, Math.sin(film.clock * 1.4) * 0.05)
      thread.cord.scale.y = 0.24
      thread.cap.position.y = -0.26
    }
    // a few moths around every lamp, a temple bell somewhere, a whisper
    if (trig.crossed(p, u, 3.1)) audio.cue('bell', { gain: 0.35, pan: -0.6 })
    if (trig.crossed(p, u, 1.0)) audio.cue('whisper0', { gain: 0.05, pan: 0.5 })
    fx.black += smoothstep(5.6, 6, u) * within(u, r.length)
  })
  return (
    <SceneRoot range={r}>
      <mesh position={[O.x, 0, O.z - 30]} material={sky} renderOrder={-10}>
        <sphereGeometry args={[300, 32, 16]} />
      </mesh>
      <primitive object={set} />
      <primitive object={flame} />
      {men.map((a, i) => <primitive key={i} object={a.fig.root} />)}
      <primitive object={vendor.fig.root} />
      <primitive object={giant.root} />
      <primitive object={contacts.mesh} />
      <primitive object={steam.mesh} />
      <primitive object={moths} />
      <primitive object={arm.root} />
      <primitive object={thread.g} />
    </SceneRoot>
  )
}

const v = (x: number, y: number, z: number) => [O.x + x, y, O.z + z] as const
export const streetSpec: SceneSpec = {
  id: 'p3.street',
  Component: Street,
  camera: [
    { u: 0, pos: v(0.6, 1.7, 6), at: v(0, 2.4, -10), fov: 55, cut: true },
    { u: 1.6, pos: v(0.4, 1.7, -8), at: v(-1.5, 1.7, -18), fov: 55, hand: 1.2 },
    { u: 2.6, pos: v(-2.5, 1.66, -21.9), at: v(-5.6, 1.25, -24), fov: 52, tension: 0.4 },
    { u: 3.3, pos: v(-3.75, 1.6, -23.1), at: v(-5.6, 1.1, -24), fov: 50, tension: 0.6 },
    { u: 4.6, pos: v(0.2, 1.7, -32), at: v(3, 2.8, -42), fov: 55 },
    { u: 6, pos: v(0, 1.7, -42), at: v(0, 1.9, -60), fov: 55 },
  ],
  look: [
    { u: 0, veilBlack: 0.9, veilWhite: 0, exposure: 0.45, saturation: 1.12, contrast: 1.12, tint: [1.04, 0.98, 0.94], lift: 0.03, liftTint: [0.05, 0.08, 0.18], paint: 0.45, ink: 0.45, inkFar: 40, bloom: 1.2, vignette: 0.5, paper: 0.12, grain: 0.35, ao: 2, aoRadius: 1 },
    { u: 0.5, veilBlack: 0 },
  ],
  fog: { color: '#141a26', near: 22, far: 85 },
}
