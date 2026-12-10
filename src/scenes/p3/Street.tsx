// 03.1 — The street. An Ahmedabad-like night street, stylised: shuttered shops, sagging
// wires between poles, sodium lamps, a chai cart still steaming, wet asphalt. Men lean on
// their bikes and, as we pass, their heads turn — a ripple, not all at once. Our shadow on the
// wall is three storeys tall (a lamp behind us); in a wall niche a small Hanuman shrine, fresh
// sindoor and an oil lamp, catches our eye as we lean to look.
//
// 03.2 — Ballers Club. Through a curtain (a black hidden cut) onto the stage: the crowd's hands
// and phones up, sweat in the strobe. Each scroll step is one frozen strobe frame of the crowd
// in a different pose (three baked crowds, one shown per flash), blackness between. Our shadow
// towers over them on the back wall. It ends on a blackout.
//
// HOW: buildings, poles and shutters are boxes from one seeded layout; wires are sagging tubes
// (a parabola between two pole tops); the crowd is three InstancedMeshes of baked poses.
// v2 motion: the men on the bikes are Animators — standing around on real idle/waiting/talking
// mocap with the lean against the bike layered over the upper body, each on his own clock, and
// their eyes actually follow us as we come level (look-at), a ripple from one to the next. The
// club's three strobe frames are baked from real dance capture instead of hand-made poses.

import { Text } from '@react-three/drei'
import { useMemo } from 'react'
import { BoxGeometry, CatmullRomCurve3, Group, InstancedMesh, Mesh, MeshBasicMaterial, PlaneGeometry, SphereGeometry, TorusGeometry, TubeGeometry, Vector3 } from 'three'
import { audio } from '../../audio/engine'
import type { SceneRange } from '../../content/film'
import { fx } from '../../engine/fx'
import { range, rng, smoothstep } from '../../engine/math'
import { makeTriggers } from '../../engine/triggers'
import { makeDust } from '../../gl/parts/Dust'
import { buildFigure, FIG, mixFigure, useFigureSource } from '../../gl/parts/figure'
import { Animator, drive, seedOf, type MKey } from '../../gl/motion/animator'
import { clipPose, useMotionLibrary } from '../../gl/motion/clips'
import { view } from '../../engine/anchors'
import { painted } from '../../gl/materials/painted'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { SceneSpec } from '../types'
import { canvasTex, FONT, glow, hemi, instanced, light, O3, silhouette, skyMaterial, useBaked, within } from '../kit'
import { P } from '../poses'

const O = O3
const LEN = 60
const POLES = [-4, -16, -28, -40, -52].map((z) => z)
const SHRINE = new Vector3(O.x - 4.85, 1.35, O.z - 24)

/** Corrugated rolling shutter as a texture (stripes, rust, a painted shop name). */
function shutterTex(seed: number) {
  return canvasTex(256, 256, (c, w, h) => {
    const r = rng(seed)
    const base = ['#5b6168', '#6a5a4a', '#4f5a52', '#7a6650'][seed % 4]
    c.fillStyle = base
    c.fillRect(0, 0, w, h)
    for (let y = 0; y < h; y += 6) {
      c.fillStyle = 'rgba(255,255,255,0.08)'
      c.fillRect(0, y, w, 2)
      c.fillStyle = 'rgba(0,0,0,0.25)'
      c.fillRect(0, y + 3, w, 2)
    }
    for (let i = 0; i < 30; i++) {
      c.fillStyle = `rgba(120,60,20,${r() * 0.3})`
      c.fillRect(r() * w, r() * h, r() * 30, r() * 8)
    }
    c.fillStyle = 'rgba(255,220,150,0.55)'
    c.font = 'bold 26px sans-serif'
    c.fillText(['શ્રી ગણેશ', 'KIRANA', 'મોબાઇલ', 'TAILOR'][seed % 4], 20, 40)
  })
}

function Street({ range: r }: { range: SceneRange }) {
  const body = useFigureSource()
  const sky = useMemo(() => skyMaterial([0.005, 0.01, 0.03], [0.02, 0.035, 0.07], [0.12, 0.07, 0.04]), [])
  const asphalt = useMemo(() => painted({ color: '#121214', roughness: 0.28, metalness: 0.35, detail: [0.12, 3, 0.12, 0.15] }), [])
  const curb = useMemo(() => painted({ color: '#3a3836', roughness: 0.9 }), [])
  const concrete = useMemo(() => painted({ color: '#4a4440', roughness: 0.92, detail: [0.15, 1.5, 0.2, 0.15] }), [])
  const metal = useMemo(() => painted({ color: '#2a2a2c', roughness: 0.5, metalness: 0.6 }), [])
  const sodiumBulb = useMemo(() => glow('#ffb05a'), [])
  const windowLit = useMemo(() => glow('#ffcf8a', 0.85), [])
  const trig = useMemo(() => makeTriggers(), [])
  // the shrine's painted words, in the browser's own Devanagari font
  const jaiTex = useMemo(
    () =>
      canvasTex(512, 128, (c, w, h) => {
        c.clearRect(0, 0, w, h)
        c.fillStyle = '#ffcf8a'
        c.font = '72px serif'
        c.textAlign = 'center'
        c.fillText('जय श्री राम', w / 2, h * 0.72)
      }),
    [],
  )

  // ── the two rows of buildings with shutters at street level and lit windows above ────
  const city = useMemo(() => {
    const g = new Group()
    const r = rng(31)
    const shutters = [0, 1, 2, 3].map((k) => painted({ map: shutterTex(k), roughness: 0.6, metalness: 0.4 }))
    for (const side of [-1, 1]) {
      let z = 6
      while (z > -LEN - 10) {
        const w = 4 + r() * 4, hgt = 6 + r() * 8
        const b = new Mesh(new BoxGeometry(5, hgt, w - 0.2), concrete)
        b.position.set(O.x + side * 7.5, hgt / 2, O.z + z - w / 2)
        b.castShadow = b.receiveShadow = true
        g.add(b)
        // the shutter at street level
        const sh = new Mesh(new PlaneGeometry(w - 1, 2.6), shutters[Math.floor(r() * 4)])
        sh.position.set(O.x + side * 4.98, 1.3, O.z + z - w / 2)
        sh.rotation.y = -side * Math.PI / 2
        g.add(sh)
        // two or three lit windows (a pressure cooker somewhere)
        for (let k = 0; k < 3; k++) {
          if (r() < 0.45) continue
          const win = new Mesh(new PlaneGeometry(0.9, 1.1), windowLit)
          win.position.set(O.x + side * 4.98, 3.6 + k * 2.4, O.z + z - 0.8 - r() * (w - 1.6))
          win.rotation.y = -side * Math.PI / 2
          g.add(win)
        }
        z -= w
      }
    }
    return g
  }, [concrete, windowLit])

  // ── poles, lamps and the sagging wires between them ──────────────────────────────────
  const poles = useMemo(() => {
    const g = new Group()
    const wireMat = painted({ color: '#0a0a0b', roughness: 0.6 })
    POLES.forEach((z, i) => {
      const x = i % 2 ? 4.3 : -4.3
      const p = new Mesh(new BoxGeometry(0.18, 7, 0.18), metal)
      p.position.set(O.x + x, 3.5, O.z + z)
      const arm = new Mesh(new BoxGeometry(1.4, 0.08, 0.08), metal)
      arm.position.set(O.x + x * 0.86, 6.8, O.z + z)
      const bulb = new Mesh(new SphereGeometry(0.16, 12, 8), sodiumBulb)
      bulb.position.set(O.x + x * 0.74, 6.65, O.z + z)
      g.add(p, arm, bulb)
      // wires to the next pole on both sides of the street: a sagging curve
      if (i < POLES.length - 1) {
        for (const dy of [0, 0.35, 0.7]) {
          const a = new Vector3(O.x + x, 6.2 - dy, O.z + z)
          const b = new Vector3(O.x + (i % 2 ? -4.3 : 4.3), 6.2 - dy, O.z + POLES[i + 1])
          const mid = a.clone().lerp(b, 0.5)
          mid.y -= 1.2 + dy
          g.add(new Mesh(new TubeGeometry(new CatmullRomCurve3([a, mid, b]), 20, 0.012, 4, false), wireMat))
        }
      }
    })
    return g
  }, [metal, sodiumBulb])

  // ── men leaning on bikes; their heads turn toward us as we pass ──────────────────────
  const loafers = useMemo(() => {
    const spots = [[-3.1, -9, 1], [3.2, -14, -1], [-3.0, -31, 1], [3.1, -36, -1], [3.3, -38, -1]] as const
    const mat = silhouette('#151214', [1, 0.6, 0.3, 0.5])
    return spots.map(([x, z, face]) => {
      const f = buildFigure(body, { material: mat, top: silhouette(['#2a1e1a', '#1a2230', '#3a3026'][Math.abs(Math.round(z)) % 3], [1, 0.6, 0.3, 0.5]), bottom: silhouette('#101216', [1, 0.6, 0.3, 0.4]) })
      // the bike: two wheels and a tank, side-on to the street
      const bike = new Group()
      for (const dz of [-0.65, 0.65]) {
        const wh = new Mesh(new TorusGeometry(0.32, 0.06, 8, 24), painted({ color: '#111', roughness: 0.6 }))
        wh.position.set(0, 0.34, dz)
        wh.rotation.y = Math.PI / 2
        bike.add(wh)
      }
      const tank = new Mesh(new BoxGeometry(0.28, 0.3, 1.1), painted({ color: ['#7a1414', '#1c2a44', '#2a2a2a'][Math.abs(Math.round(z)) % 3], roughness: 0.3, metalness: 0.6 }))
      tank.position.set(0, 0.72, 0)
      bike.add(tank)
      bike.position.set(O.x + x - face * 0.5, 0, O.z + z)
      // each man: a different way of standing around (waiting, shifting weight, talking), the
      // lean on the bike layered over his upper body, mirrored on alternate men
      const clips = ['wait_bus', 'idle_weight', 'talk', 'wait_man', 'idle']
      const i = spots.findIndex((sp) => sp[1] === z)
      const keys: MKey[] = [[0, { clip: clips[i % clips.length], loop: true, t0: i * 2.9, mirror: i % 2 === 1, upper: P.lean, upperW: i === 2 ? 0.25 : 0.55 }]]
      const anim = new Animator(f, { seed: seedOf(i + 70) })
      return { f, bike, x, z, face, keys, anim }
    })
  }, [body])
  useMotionLibrary()

  // ── the chai cart and its steam ───────────────────────────────────────────────────────
  const steam = useMemo(() => makeDust({ count: 300, center: [O.x + 2.8, 2.2, O.z - 19], size: [0.6, 1.8, 0.6], seed: 33, brightness: 1.6 }), [])
  const moths = useMemo(() => makeDust({ count: 500, center: [O.x, 6.3, O.z - 28], size: [9, 2, 50], seed: 34, brightness: 2.2, pointSize: 1.4 }), [])

  // ── our giant shadow on the right-hand wall (a lamp low behind us) ───────────────────
  const baked = useBaked({ walk: mixFigure(FIG.stand, P.lean, 0.0) })
  const shadow = useMemo(() => {
    const m = new Mesh(baked.walk, new MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.7, depthWrite: false }))
    m.scale.set(4.2, 4.2, 0.01)
    m.rotation.y = -Math.PI / 2
    return m
  }, [baked])

  const tmp = useMemo(() => ({ at: new Vector3(), face: new Vector3() }), [])

  useSceneFrame(r, (u) => {
    const p = trig.step(u)
    const cz = O.z + 4 - (Math.max(0, Math.min(u, r.length)) / r.length) * 46
    hemi([0.02, 0.03, 0.06], [0.03, 0.018, 0.01])
    // sodium lamps (the pool keeps the nearest), the shrine's oil lamp, the cart's bulb
    POLES.forEach((z, i) => light(O.x + (i % 2 ? 3.2 : -3.2), 6.5, O.z + z, 14, '#ff8c1a', 4.2))
    const flame = 0.8 + 0.2 * Math.sin(u * 37) * Math.sin(u * 11)
    light(SHRINE.x + 0.3, SHRINE.y + 0.1, SHRINE.z, 2.6, '#ffb347', 3 * flame)
    light(O.x + 2.8, 2.2, O.z - 19, 4, '#ffe0a0', 1.6)
    // eyes follow us as we come level (a ripple: each one a little later than the last)
    loafers.forEach((l, i) => {
      const d = cz - (O.z + l.z)
      l.anim.lookAt = view.camera ? view.camera.position : null
      l.anim.lookWeight = smoothstep(7, 1.5, Math.abs(d)) * smoothstep(-0.1, 0.4, u - i * 0.15)
      drive(l.anim, l.keys, u, tmp.at.set(O.x + l.x, 0, O.z + l.z), tmp.face.set(l.face, 0, 0.3), i * 1.3)
    })
    // the shadow slides along the wall with us, three storeys high
    shadow.position.set(O.x + 4.9, 0.02, cz - 6)
    if (trig.crossed(p, u, 3.2)) audio.cue('bell', { gain: 0.35, pan: -0.6 })
    if (trig.crossed(p, u, 1.0)) audio.cue('whisper0', { gain: 0.05, pan: 0.5 })
    fx.black += smoothstep(5.6, 6, u) * within(u, r.length)
  })

  return (
    <SceneRoot range={r}>
      <mesh position={[O.x, 0, O.z - 30]} material={sky} renderOrder={-10}>
        <sphereGeometry args={[300, 32, 16]} />
      </mesh>
      <mesh position={[O.x, 0, O.z - 30]} rotation-x={-Math.PI / 2} material={asphalt} receiveShadow>
        <planeGeometry args={[10, 90]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[O.x + s * 4.6, 0.08, O.z - 30]} material={curb} receiveShadow>
          <boxGeometry args={[0.8, 0.16, 90]} />
        </mesh>
      ))}
      <primitive object={city} />
      <primitive object={poles} />
      {loafers.map((l, i) => (
        <group key={i}>
          <primitive object={l.f.root} />
          <primitive object={l.bike} />
        </group>
      ))}
      {/* the chai cart: a box on wheels, a kettle, glasses */}
      <group position={[O.x + 2.8, 0, O.z - 19]}>
        <mesh position={[0, 0.9, 0]} material={painted({ color: '#2a5a8a', roughness: 0.6 })} castShadow>
          <boxGeometry args={[1, 0.7, 1.8]} />
        </mesh>
        <mesh position={[0, 1.4, 0.2]} material={metal}>
          <cylinderGeometry args={[0.18, 0.22, 0.3, 16]} />
        </mesh>
        <mesh position={[0, 2.3, 0]} material={glow('#fff0c8')}>
          <sphereGeometry args={[0.07, 10, 8]} />
        </mesh>
      </group>
      <primitive object={steam} />
      <primitive object={moths} />
      {/* the shrine: a niche in the wall, saffron, a small murti in sindoor, the diya */}
      <group position={[SHRINE.x, SHRINE.y, SHRINE.z]}>
        <mesh position={[-0.05, 0, 0]} material={painted({ color: '#e8701a', roughness: 0.7, emissive: '#5a1a00', emissiveIntensity: 0.4 })}>
          <boxGeometry args={[0.12, 0.9, 0.7]} />
        </mesh>
        <mesh position={[0.08, 0.05, 0]} material={painted({ color: '#d4380e', roughness: 0.4, emissive: '#6a1000', emissiveIntensity: 0.5, rim: [1, 0.7, 0.3, 0.8] })}>
          <capsuleGeometry args={[0.1, 0.28, 8, 16]} />
        </mesh>
        <mesh position={[0.12, -0.32, 0]} material={glow('#ffd27a')}>
          <coneGeometry args={[0.025, 0.07, 8]} />
        </mesh>
        {/* (Devanagari as a canvas texture: troika would fetch a fallback font for the spaces) */}
        <mesh position={[0.13, 0.36, 0]} rotation-y={Math.PI / 2}>
          <planeGeometry args={[0.42, 0.1]} />
          <meshBasicMaterial map={jaiTex} transparent toneMapped={false} depthWrite={false} />
        </mesh>
      </group>
      <primitive object={shadow} />
    </SceneRoot>
  )
}

// ── the club ──────────────────────────────────────────────────────────────────────────
const C = new Vector3(O.x, 0, O.z - 200)

function Club({ range: r }: { range: SceneRange }) {
  useMotionLibrary()
  // the three strobe frames: two real dance moments from capture, and the phones up
  const baked = useBaked({ a: clipPose('dance_club', 2.0), b: clipPose('dance_twist', 1.1, true), c: P.phoneUp }, { cell: 0.03 })
  const crowdMat = useMemo(() => silhouette('#120a14', [1, 0.3, 0.8, 1.0]), [])
  // three crowds in three poses on the same spots (one is shown per strobe frame)
  const crowds = useMemo(() => {
    const r = rng(41)
    const spots = Array.from({ length: 70 }, () => [C.x + (r() - 0.5) * 16, 0, C.z - 3 - r() * 14, r()] as const)
    return (['a', 'b', 'c'] as const).map((k, ci) =>
      instanced(
        baked[k],
        crowdMat,
        spots.map(([x, y, z, q]) => ({ p: [x + (ci - 1) * 0.08, y, z] as const, r: [0, Math.PI + (q - 0.5) * 0.6 + ci * 0.1, 0] as const, s: 0.92 + q * 0.16 })),
      ),
    )
  }, [baked, crowdMat])
  const screens = useMemo(() => {
    const r = rng(42)
    const g = new PlaneGeometry(0.07, 0.13)
    return instanced(g, glow('#cfe2ff'), Array.from({ length: 24 }, () => ({ p: [C.x + (r() - 0.5) * 14, 1.85 + r() * 0.3, C.z - 3 - r() * 12] as const, r: [0, Math.PI, 0] as const })))
  }, [])
  const stage = useMemo(() => painted({ color: '#0d0c10', roughness: 0.4, metalness: 0.2 }), [])
  const wallM = useMemo(() => painted({ color: '#16101c', roughness: 0.9 }), [])
  const bakedMe = useBaked({ me: P.fistUp })
  const shadow = useMemo(() => {
    const m = new Mesh(bakedMe.me, new MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.75, depthWrite: false }))
    m.scale.set(5.5, 5.5, 0.01)
    m.position.set(C.x + 1, 0.5, C.z - 21.7)
    return m
  }, [bakedMe])
  const trig = useMemo(() => makeTriggers(), [])

  useSceneFrame(r, (u) => {
    const p = trig.step(u)
    hemi([0.02, 0.0, 0.03], [0.0, 0.0, 0.0])
    // strobe: each 0.28 units is one frozen frame; a white flash at its start, dark between
    const step = Math.floor(Math.max(0, u) / 0.28)
    const ph = (Math.max(0, u) / 0.28) % 1
    crowds.forEach((im, i) => ((im as InstancedMesh).visible = step % 3 === i))
    const strobe = Math.exp(-ph * 9)
    light(C.x, 6, C.z - 4, 22, '#ffffff', 6 * strobe)
    light(C.x - 6, 4, C.z - 8, 12, '#c2187a', 3.2)
    light(C.x + 6, 4, C.z - 10, 12, '#3a5aff', 2.6)
    light(C.x, 2.5, C.z + 1.5, 6, '#ff4fa3', 2)
    fx.flash += strobe * 0.12 * range(u, 0.2, 0.6)
    fx.shake += 0.002 * (1 - ph)
    if (trig.crossed(p, u, 0.05)) audio.cue('kick', { gain: 0.8 })
    fx.black += smoothstep(4.6, 5, u) * within(u, r.length)
  })

  return (
    <SceneRoot range={r}>
      {/* the stage we stand on, the dance floor, the room's walls */}
      <mesh position={[C.x, 0.6, C.z + 2]} material={stage} receiveShadow>
        <boxGeometry args={[12, 1.2, 4]} />
      </mesh>
      <mesh position={[C.x, 0, C.z - 10]} rotation-x={-Math.PI / 2} material={stage}>
        <planeGeometry args={[24, 28]} />
      </mesh>
      <mesh position={[C.x, 6, C.z - 22]} material={wallM}>
        <planeGeometry args={[30, 12]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[C.x + s * 11, 6, C.z - 10]} rotation-y={-s * Math.PI / 2} material={wallM}>
          <planeGeometry args={[30, 12]} />
        </mesh>
      ))}
      {crowds.map((c, i) => (
        <primitive key={i} object={c} />
      ))}
      <primitive object={screens} />
      <primitive object={shadow} />
      <Text font={FONT.mono} fontSize={0.5} color="#ff4fa3" position={[C.x, 7.5, C.z - 21.6]} anchorX="center">
        {'BALLERS CLUB'}
      </Text>
    </SceneRoot>
  )
}

const v = (x: number, y: number, z: number) => [O.x + x, y, O.z + z] as const
const c = (x: number, y: number, z: number) => [C.x + x, y, C.z + z] as const

export const streetSpecs: SceneSpec[] = [
  {
    id: 'p3.street',
    Component: Street,
    camera: [
      { u: 0, pos: v(0.6, 1.7, 6), at: v(0, 2.2, -10), fov: 55, cut: true },
      { u: 1.6, pos: v(0.3, 1.7, -8), at: v(-2, 1.6, -18), fov: 55 },
      { u: 3.0, pos: v(-1.6, 1.65, -20.5), at: v(-4.85, 1.4, -24), fov: 46, tension: 0.6 },
      { u: 4.6, pos: v(0.2, 1.7, -33), at: v(4, 3.5, -42), fov: 55 },
      { u: 6, pos: v(0, 1.7, -42), at: v(0, 1.8, -60), fov: 55 },
    ],
    look: [
      { u: 0, veilBlack: 0.9, veilWhite: 0, exposure: 0.25, saturation: 1.15, contrast: 1.15, tint: [1.08, 0.97, 0.9], lift: 0.03, liftTint: [0.05, 0.08, 0.18], paint: 0.5, ink: 0.5, inkFar: 40, bloom: 1.2, vignette: 0.55, paper: 0.15, grain: 0.4, ao: 2, aoRadius: 1 },
      { u: 0.5, veilBlack: 0 },
    ],
    fog: { color: '#0e1a2b', near: 18, far: 70 },
  },
  {
    id: 'p3.club',
    Component: Club,
    camera: [
      { u: 0, pos: c(0, 2.9, 3.4), at: c(0, 2, -6), fov: 60, cut: true },
      { u: 2.5, pos: c(-1.2, 3.0, 2.6), at: c(1, 1.6, -8), fov: 62, roll: 0.04 },
      { u: 5, pos: c(1, 3.1, 2.4), at: c(0, 3.5, -20), fov: 64, roll: -0.04 },
    ],
    look: [
      { u: 0, veilBlack: 0.95, exposure: 0.3, saturation: 1.3, contrast: 1.2, tint: [1.08, 0.9, 1.08], paint: 0.4, ink: 0.35, bloom: 1.4, vignette: 0.6, grain: 0.5, paper: 0.1 },
      { u: 0.35, veilBlack: 0 },
    ],
    fog: { color: '#1c0a20', near: 6, far: 34 },
  },
]
