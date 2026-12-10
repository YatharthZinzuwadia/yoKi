// 04.3 — The crash (the road takes the eye). Every fact from the creator's account; the camera
// adds only what a body would feel.
//  1. Dawn ride home on the Hunter 350, fourteen days new: chrome tank, the speedo at a lawful
//     speed, the kada on the right grip. Empty one-way road, sodium lamps dying into blue.
//  2. An Activa swings out from the left divider across the one-way road — an illegal U-turn,
//     the rider helmetless, lit white by our headlight for an instant. Horn.
//  3. Impact: white for two frames; the bike goes down on the right; the world turns sideways.
//  4–5. The drag: the asphalt rushes past centimetres from the lens, sparks fan off the footpeg,
//     a blood stripe widens behind us.
//  6. The headlight shatters against the curb; a fan of glass flies at the left eye; the left of
//     the frame floods red — and that blood veil stays for the rest of Chapter 04.
//  7. Stop. Silence. The front wheel still turning, ticking. Sky. A bird. The Activa gone.
//  8. Much later: the bike repaired, standing in morning sun. He still rides it.
//
// HOW: the bike's front (bars, tank, speedo, the kada'd grip) is a group re-placed in CAMERA
// space every frame while riding, so it stays in the POV. After impact it's left behind in the
// world. The drag is the camera at 12 cm over a fast-scrolling asphalt texture (texture.offset),
// rolled ~80°, with sparks and glass as InstancedMeshes timed on u.

// v2 motion: the Activa rider is posed through livePose (breath, drift).
import { useMemo } from 'react'
import { BoxGeometry, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, RepeatWrapping, SphereGeometry, TorusGeometry, Vector3 } from 'three'
import { audio } from '../../audio/engine'
import type { SceneRange } from '../../content/film'
import { view } from '../../engine/anchors'
import { fx } from '../../engine/fx'
import { bump, range, rng, smoothstep } from '../../engine/math'
import { makeTriggers } from '../../engine/triggers'
import { buildFigure, FIG, useFigureSource } from '../../gl/parts/figure'
import { livePose } from '../../gl/motion/animator'
import { painted } from '../../gl/materials/painted'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { SceneSpec } from '../types'
import { camPoint, canvasTex, glow, hemi, light, O4, silhouette, skyMaterial, sun } from '../kit'

const O = new Vector3(O4.x, 0, O4.z - 600)
const T = { uturn: 0.9, impact: 1.55, dragEnd: 3.7, glass: 3.0, stop: 3.9, repaired: 5.0 }
const SPARKS = 80

function asphaltTex() {
  const t = canvasTex(512, 512, (c, w, h) => {
    const r = rng(101)
    c.fillStyle = '#2b2b2b'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 9000; i++) {
      const g = 30 + r() * 60
      c.fillStyle = `rgb(${g},${g},${g})`
      c.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2)
    }
    // the lane marking (dashed white) down the middle
    c.fillStyle = '#d8d6cc'
    for (let y = 0; y < h; y += 128) c.fillRect(w / 2 - 6, y, 12, 64)
  })
  t.wrapS = t.wrapT = RepeatWrapping
  return t
}

function Crash({ range: r }: { range: SceneRange }) {
  const body = useFigureSource()
  const rider = useMemo(() => buildFigure(body, { material: silhouette('#18161a', [1, 1, 1, 0.6]) }), [body])
  const sky = useMemo(() => skyMaterial([0.08, 0.14, 0.3], [0.35, 0.45, 0.65], [0.95, 0.7, 0.5]), [])
  const tex = useMemo(asphaltTex, [])
  const road = useMemo(() => painted({ map: tex, roughness: 0.75 }), [tex])
  const divider = useMemo(() => painted({ color: '#8a8a80', roughness: 0.9, bands: 0.1 }), [])
  const chrome = useMemo(() => painted({ color: '#d0d4d8', roughness: 0.12, metalness: 1, rim: [1, 0.9, 0.8, 0.6] }), [])
  const black = useMemo(() => painted({ color: '#121214', roughness: 0.5 }), [])
  const skin = useMemo(() => painted({ color: '#a87a5e', roughness: 0.6 }), [])
  // the front of the Hunter 350 as the rider sees it: bars, grips, tank, speedo, mirror
  const bike = useMemo(() => {
    const g = new Group()
    const bar = new Mesh(new CylinderGeometry(0.012, 0.012, 0.72, 10), chrome)
    bar.rotation.z = Math.PI / 2
    bar.position.set(0, 0, 0)
    const tank = new Mesh(new SphereGeometry(0.22, 24, 16), painted({ color: '#4a5a3a', roughness: 0.2, metalness: 0.5, rim: [1, 0.9, 0.7, 0.5] }))
    tank.scale.set(1, 0.6, 1.5)
    tank.position.set(0, -0.2, 0.25)
    const speedo = new Mesh(new CylinderGeometry(0.05, 0.05, 0.03, 24), black)
    speedo.rotation.x = Math.PI / 2 - 0.5
    speedo.position.set(0, 0.05, -0.05)
    const dial = new Mesh(new CylinderGeometry(0.044, 0.044, 0.002, 24), glow('#f4f0e0'))
    dial.rotation.x = Math.PI / 2 - 0.5
    dial.position.set(0, 0.055, -0.035)
    const needle = new Mesh(new BoxGeometry(0.002, 0.035, 0.002), glow('#d01010'))
    needle.position.set(0, 0.062, -0.03)
    needle.rotation.set(-0.5, 0, 0.5)
    g.add(bar, tank, speedo, dial, needle)
    for (const x of [-0.33, 0.33]) {
      const grip = new Mesh(new CylinderGeometry(0.018, 0.018, 0.12, 10), black)
      grip.rotation.z = Math.PI / 2
      grip.position.set(x, 0, 0.01)
      // a fist on each grip (simple, dark gloveless knuckles in the dawn)
      const fist = new Mesh(new SphereGeometry(0.045, 12, 10), skin)
      fist.scale.set(1.3, 0.9, 1)
      fist.position.set(x, 0.015, 0.0)
      g.add(grip, fist)
    }
    // the kada on the right wrist, just inside the right fist
    const kada = new Mesh(new TorusGeometry(0.035, 0.007, 10, 28), chrome)
    kada.rotation.y = Math.PI / 2
    kada.position.set(0.25, 0.01, 0.05)
    g.add(kada)
    return g
  }, [chrome, black, skin])
  // the Activa: a scooter shape crossing from the left divider; its rider is helmetless
  const activa = useMemo(() => {
    const g = new Group()
    const shell = new Mesh(new BoxGeometry(0.5, 0.6, 1.5), painted({ color: '#c9c3b6', roughness: 0.4, metalness: 0.2 }))
    shell.position.y = 0.5
    const front = new Mesh(new BoxGeometry(0.45, 0.9, 0.2), shell.material)
    front.position.set(0, 0.75, 0.7)
    const lamp = new Mesh(new SphereGeometry(0.07, 10, 8), glow('#fff6d8'))
    lamp.position.set(0, 1.0, 0.82)
    g.add(shell, front, lamp)
    for (const z of [-0.55, 0.6]) {
      const w = new Mesh(new TorusGeometry(0.2, 0.06, 8, 20), black)
      w.rotation.y = Math.PI / 2
      w.position.set(0, 0.22, z)
      g.add(w)
    }
    return g
  }, [black])
  // the wheel seen spinning after we stop
  const wheel = useMemo(() => {
    const g = new Group()
    const tyre = new Mesh(new TorusGeometry(0.32, 0.07, 10, 36), black)
    g.add(tyre)
    for (let i = 0; i < 8; i++) {
      const spoke = new Mesh(new BoxGeometry(0.008, 0.62, 0.008), chrome)
      spoke.rotation.z = (i / 8) * Math.PI
      g.add(spoke)
    }
    return g
  }, [black, chrome])
  const sparks = useMemo(() => {
    const im = new InstancedMesh(new BoxGeometry(0.004, 0.004, 0.05), new MeshBasicMaterial({ color: '#ffb347', toneMapped: false }), SPARKS)
    im.frustumCulled = false
    const rr = rng(102)
    return { im, seeds: Array.from({ length: SPARKS }, () => [rr(), rr(), rr(), rr()]) }
  }, [])
  const glass = useMemo(() => {
    const im = new InstancedMesh(new PlaneGeometry(0.03, 0.02), new MeshBasicMaterial({ color: '#e8f0ff', toneMapped: false, transparent: true, opacity: 0.8 }), 40)
    im.frustumCulled = false
    const rr = rng(103)
    return { im, seeds: Array.from({ length: 40 }, () => [rr() - 0.5, rr() - 0.5, rr()]) }
  }, [])
  // the blood stripe left behind on the road (a long dark plane that grows)
  const stripe = useMemo(() => new Mesh(new PlaneGeometry(0.35, 1), painted({ color: '#4a0008', roughness: 0.2, metalness: 0.2 })), [])
  const birds = useMemo(() => {
    const g = new Group()
    for (let i = 0; i < 3; i++) {
      const b = new Mesh(new PlaneGeometry(0.5, 0.08), new MeshBasicMaterial({ color: '#1a1a22' }))
      b.position.set(i * 1.2 - 1, 12 + i, -6 - i * 2)
      g.add(b)
    }
    return g
  }, [])
  const trig = useMemo(() => makeTriggers(), [])
  const tmp = useMemo(() => ({ a: new Vector3(), b: new Vector3(), m: new Matrix4(), at: new Vector3(), face: new Vector3() }), [])

  useSceneFrame(r, (u) => {
    const p = trig.step(u)
    hemi([0.28, 0.32, 0.45], [0.16, 0.13, 0.11])
    sun([-0.3, 0.25, -1], [1, 0.78, 0.55], 2.2, tmp.a.set(O.x, 0, O.z - 20))
    // street lamps dying into the dawn
    for (const z of [-20, -60, -100]) light(O.x - 3, 6, O.z + z, 12, '#ff8c1a', 1.2 * (1 - range(u, 0, 2)))
    // riding: the road texture streams under us; after impact it streams faster, then stops
    tex.offset.y = -(u < T.impact ? u * 8 : T.impact * 8 + (u - T.impact) * 10 * (1 - range(u, T.impact, T.dragEnd) * 0.5))

    // the bike's front sits in the POV until the impact, then it is gone from view
    const riding = u < T.impact
    bike.visible = riding
    if (riding) {
      camPoint(0, -0.25, -0.5, bike.position)
      // the bike shares the camera's axes (bars along x, the tank toward us on +z)
      if (view.camera) bike.quaternion.copy(view.camera.quaternion)
    }
    // the Activa: out of the left divider, across our lane, its lamp in our eyes
    const ka = range(u, T.uturn, T.impact)
    activa.visible = u > T.uturn - 0.3 && u < T.impact + 0.4
    activa.position.set(O.x - 4.5 + ka * 5, 0, O.z - 26 + ka * 18)
    activa.rotation.y = Math.PI / 2 - ka * 0.9
    livePose(rider, FIG.stand, tmp.at.set(activa.position.x, 0.5, activa.position.z), tmp.face.set(Math.cos(activa.rotation.y - Math.PI / 2), 0, -Math.sin(activa.rotation.y - Math.PI / 2)), { seed: 95 })
    rider.root.visible = activa.visible
    rider.root.scale.set(1, 0.72, 1)
    if (trig.crossed(p, u, T.uturn + 0.25)) audio.cue('crash', { gain: 1 })
    // impact: white for an instant, a violent jolt
    fx.flash += bump(u, T.impact - 0.02, T.impact + 0.12, 0.3) * 1.6
    fx.shake += bump(u, T.impact, T.impact + 0.6, 0.3) * 0.05 + bump(u, T.impact, T.dragEnd, 0.2) * 0.008
    // sparks off the footpeg, streaming past the lens while we drag
    const drag = u > T.impact && u < T.dragEnd && u < r.length
    for (let i = 0; i < SPARKS; i++) {
      const [s0, s1, s2, s3] = sparks.seeds[i]
      const life = (u * 3 + s0) % 1
      camPoint(0.15 + s1 * 0.4 + life * 0.6, -0.05 - s2 * 0.12 + life * 0.15 * s3, -0.35 - life * 1.4, tmp.a)
      tmp.m.makeScale(drag ? 1 : 0, drag ? 1 : 0, drag ? 1 + s3 * 2 : 0).setPosition(tmp.a)
      sparks.im.setMatrixAt(i, tmp.m)
    }
    sparks.im.instanceMatrix.needsUpdate = true
    if (drag) light(camPoint(0.3, -0.1, -0.6, tmp.a).x, tmp.a.y, tmp.a.z, 2.5, '#ffb347', 2 + Math.sin(u * 60))
    // the blood stripe behind us, widening as we slide
    const sk = range(u, T.impact + 0.2, T.dragEnd)
    stripe.visible = sk > 0
    stripe.scale.set(1 + sk, sk * 40 + 0.01, 1)
    stripe.position.set(O.x + 0.4, 0.004, O.z - 10 + sk * 20)
    stripe.rotation.x = -Math.PI / 2
    // the headlight's glass, a fan flying at the left eye; the red floods in from the left
    const kg = range(u, T.glass, T.glass + 0.3)
    for (let i = 0; i < 40; i++) {
      const [sx, sy, sz] = glass.seeds[i]
      camPoint(-0.1 + sx * 0.6 * (1 - kg), sy * 0.4 * (1 - kg), -1.5 + kg * (1.4 + sz * 0.2), tmp.a)
      tmp.m.makeRotationZ(i).setPosition(tmp.a)
      tmp.m.scale(tmp.b.setScalar(u > T.glass && u < T.glass + 0.35 ? 1 : 0))
      glass.im.setMatrixAt(i, tmp.m)
    }
    glass.im.instanceMatrix.needsUpdate = true
    if (trig.crossed(p, u, T.glass)) audio.cue('shatter', { gain: 0.8, rate: 1.3 })
    fx.blood += smoothstep(T.glass + 0.15, T.glass + 0.5, u) * 0.5
    // stopped: the wheel still turns in the corner of the sky; ticks; a breath with broken ribs
    wheel.visible = u > T.stop && u < T.repaired
    camPoint(0.55, 0.2, -1.6, wheel.position)
    wheel.lookAt(camPoint(0, 0, 0, tmp.a))
    wheel.rotation.z = -u * 4 * (1 - range(u, T.stop, 5.5))
    if (trig.crossed(p, u, T.stop + 0.2)) audio.cue('breath', { gain: 0.6, rate: 0.7 })
    if (trig.crossed(p, u, T.stop + 0.9)) audio.cue('crow', { gain: 0.25 })
    birds.position.copy(camPoint(0, 0, 0, tmp.a))
    birds.visible = u > T.stop && u < T.repaired
    glass.im.visible = sparks.im.visible = u < r.length
    // much later: the repaired bike, standing in morning sun, still ridden
    fx.flash += bump(u, T.repaired - 0.3, T.repaired + 0.2, 0.4) * 1.2
  })

  return (
    <SceneRoot range={r}>
      <mesh position={[O.x, 0, O.z - 60]} material={sky} renderOrder={-10}>
        <sphereGeometry args={[300, 32, 16]} />
      </mesh>
      <mesh position={[O.x, 0, O.z - 60]} rotation-x={-Math.PI / 2} material={road} receiveShadow>
        <planeGeometry args={[9, 200]} />
      </mesh>
      <mesh position={[O.x - 4.8, 0.3, O.z - 60]} material={divider}>
        <boxGeometry args={[0.6, 0.6, 200]} />
      </mesh>
      <mesh position={[O.x + 4.7, 0.12, O.z - 60]} material={divider}>
        <boxGeometry args={[0.4, 0.24, 200]} />
      </mesh>
      {[-20, -60, -100].map((z) => (
        <group key={z}>
          <mesh position={[O.x - 4.8, 3.5, O.z + z]} material={black}>
            <boxGeometry args={[0.14, 7, 0.14]} />
          </mesh>
          <mesh position={[O.x - 3.9, 6.8, O.z + z]} material={glow('#ffb05a', 0.6)}>
            <boxGeometry args={[0.5, 0.1, 0.25]} />
          </mesh>
        </group>
      ))}
      <primitive object={bike} />
      <primitive object={activa} />
      <primitive object={rider.root} />
      <primitive object={sparks.im} />
      <primitive object={glass.im} />
      <primitive object={stripe} />
      <primitive object={wheel} />
      <primitive object={birds} />
      {/* the repaired Hunter, standing in the morning light at the end */}
      <group position={[O.x + 2.2, 0, O.z - 54]} rotation-y={0.9}>
        <mesh position={[0, 0.75, 0]} material={painted({ color: '#4a5a3a', roughness: 0.18, metalness: 0.6, rim: [1, 0.9, 0.7, 0.7] })}>
          <boxGeometry args={[0.35, 0.35, 0.9]} />
        </mesh>
        {[-0.7, 0.7].map((z) => (
          <mesh key={z} position={[0, 0.34, z]} rotation-y={Math.PI / 2} material={black}>
            <torusGeometry args={[0.3, 0.07, 10, 28]} />
          </mesh>
        ))}
      </group>
    </SceneRoot>
  )
}

const v = (x: number, y: number, z: number) => [O.x + x, y, O.z + z] as const

export const crashSpec: SceneSpec = {
  id: 'p4.crash',
  Component: Crash,
  camera: [
    { u: 0, pos: v(0.4, 1.35, 0), at: v(0.4, 1.0, -30), fov: 62, cut: true, hand: 1.5 },
    { u: T.impact - 0.05, pos: v(0.4, 1.35, -8), at: v(0.2, 0.9, -30), fov: 62 },
    // the world turns sideways and drops to the road
    { u: T.impact + 0.25, pos: v(0.6, 0.35, -9.5), at: v(0.6, 0.2, -20), fov: 70, roll: 1.35, cut: true },
    { u: T.dragEnd, pos: v(0.4, 0.13, -11 + 20 * 0.2), at: v(0.3, 0.1, -30), fov: 74, roll: 1.4 },
    { u: T.stop + 0.3, pos: v(0.4, 0.2, -10.5), at: v(0.4, 12, -14), fov: 64, roll: 0.2 },
    { u: T.repaired - 0.05, pos: v(0.4, 0.22, -10.4), at: v(0.4, 14, -12), fov: 60, roll: 0.15 },
    { u: T.repaired + 0.05, pos: v(0.2, 1.6, -49), at: v(2.2, 0.7, -54), fov: 52, cut: true, hand: 1 },
    { u: 6, pos: v(0.5, 1.6, -50.5), at: v(2.2, 0.7, -54), fov: 48 },
  ],
  look: [
    { u: 0, veilBlack: 0.85, veilWhite: 0, exposure: 0.3, saturation: 0.95, contrast: 1.1, tint: [0.96, 0.98, 1.06], paint: 0.4, ink: 0.4, bloom: 0.9, vignette: 0.45, grain: 0.4, paper: 0.12, bloodLeft: 0 },
    { u: 0.4, veilBlack: 0 },
    { u: T.glass + 0.1, bloodLeft: 0 },
    { u: T.glass + 0.6, bloodLeft: 0.85 },
    { u: T.repaired, bloodLeft: 0.85, saturation: 0.95 },
    { u: T.repaired + 0.3, bloodLeft: 0.35 },
    { u: 5.6, veilWhite: 0 },
    { u: 6, veilWhite: 0.9 },
  ],
  fog: { color: '#9aa6bc', near: 30, far: 160 },
}
