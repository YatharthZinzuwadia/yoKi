// 05.2 — The landing (breath). We lie on rough ground in grey dust after the fall. Low grey-
// white light; dust settles very slowly. Nothing moves for a while. Then the camera sits up and
// a hand pushes off the ground. Around us, fallen at random: fragments of the whole film — a
// corner of the giant frame, a guitar string, a strip of court paint, a cracked ring of light
// (the kada's shape), a phone with a shattered screen, one white shoe, the peacock feather, a
// torn family portrait, a worn Bhagavad Gita, a closed laptop. "I fell. I got up. That's all."
//
// 05.3 — What is worth carrying. Light settles on each fragment in turn. Picked up: the Gita,
// the brother's half of the portrait, the feather (tucked into the Gita), the laptop. Left: the
// shoe, the phone, the frame, the applause.
//
// 05.4 — The cut. We stand. Black threads run from our body back down the slope into the dark,
// dozens of them, each knotted round a tiny fragment of someone. The Gita's pages turn by
// themselves and stop on 2.47; a cold Krishna-blue light crosses the page and the threads — the
// only time this colour appears in the film. Our right hand takes a shard of the headlight's
// glass (the thing that cut us) and cuts the first thread: it parts, the end whips away down
// the slope, and somewhere below something heavy falls. Then the next, faster. The thin saffron
// thread to the family portrait, and the one to the Gita, stay.
//
// HOW: one place for all three scenes (one component spanning them). Picked items fly to a
// point below the camera and shrink away. Each thread is a sagging tube from the chest to a far
// anchor; when cut it is hidden and a short "whip" tube flies off along its old direction.

import { useMemo } from 'react'
import { BoxGeometry, CatmullRomCurve3, CylinderGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SphereGeometry, TorusGeometry, TubeGeometry, Vector3 } from 'three'
import { audio } from '../../audio/engine'
import type { SceneRange } from '../../content/film'
import { fx } from '../../engine/fx'
import { rng, smoothstep } from '../../engine/math'
import { makeTriggers } from '../../engine/triggers'
import { makeDust } from '../../gl/parts/Dust'
import { mixPose, newPose, POSES, preloadArms, useArm } from '../../gl/parts/arm'
import { painted } from '../../gl/materials/painted'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { SceneSpec } from '../types'
import { graphiteBust, paper } from '../draw'
import { camPoint, canvasTex, glow, hemi, light, O5, skyMaterial, sun, within } from '../kit'
import { mixArgs, povPlace, type PovArgs } from '../pov'

preloadArms(['adult'])

const O = new Vector3(O5.x, 0, O5.z - 200)
/** The fragments on the ground (x, z relative to O) and whether they are carried. */
const FRAG = {
  frame: [-1.6, -1.2],
  string: [1.1, -0.6],
  court: [-0.6, -2.6],
  kada: [0.4, -1.4],
  phone: [1.8, -2.0],
  shoe: [-1.9, -0.2],
  feather: [0.9, -2.9],
  portrait: [-0.3, -1.0],
  gita: [0.2, -0.55],
  laptop: [-1.1, -2.1],
} as const
/** When each carried item is picked up (u within the carry scene). */
const PICK = { gita: 0.8, portrait: 1.6, feather: 2.2, laptop: 3.0 } as const
const THREADS = 26
/** Cut times within the cut scene (u); the first two are slow, then faster. */
const CUTS = Array.from({ length: THREADS }, (_, i) => (i < 2 ? 2.6 + i * 0.7 : 4.0 + (i - 2) * 0.07))
/** Threads that are never cut: index 0 (saffron, the family) and 1 (the Gita). */
const KEEP = new Set([0, 1])

function Fragments({ range: r, carry, cut }: { range: SceneRange; carry: SceneRange; cut: SceneRange }) {
  const arm = useArm('adult', { sleeve: '#121214' })
  const sky = useMemo(() => skyMaterial([0.2, 0.2, 0.22], [0.5, 0.49, 0.47], [0.62, 0.6, 0.56]), [])
  const dustGround = useMemo(() => painted({ color: '#8e8b85', roughness: 1, detail: [0.25, 1.2, 0.25, 0.15] }), [])
  const dust = useMemo(() => makeDust({ count: 1400, center: [O.x, 1.5, O.z - 1], size: [8, 3, 8], seed: 131, brightness: 1.2 }), [])
  // ── the fragments ─────────────────────────────────────────────────────────────────────
  const items = useMemo(() => {
    const at = (k: keyof typeof FRAG, y = 0.02) => new Vector3(O.x + FRAG[k][0], y, O.z + FRAG[k][1])
    const m: Record<string, Group> = {}
    const add = (k: keyof typeof FRAG, ...meshes: Mesh[]) => {
      const g = new Group()
      g.position.copy(at(k))
      meshes.forEach((x) => {
        x.castShadow = true
        g.add(x)
      })
      m[k] = g
    }
    const lacquer = painted({ color: '#0d0c0e', roughness: 0.2, metalness: 0.1, rim: [0.9, 0.8, 0.7, 0.3] })
    const f1 = new Mesh(new BoxGeometry(0.9, 0.12, 0.14), lacquer)
    const f2 = new Mesh(new BoxGeometry(0.14, 0.12, 0.7), lacquer)
    f1.position.set(0.38, 0.06, 0)
    f2.position.set(0, 0.06, 0.28)
    add('frame', f1, f2)
    const st = new Mesh(new TorusGeometry(0.25, 0.004, 6, 48, Math.PI * 1.6), painted({ color: '#b98a4a', metalness: 1, roughness: 0.3 }))
    st.rotation.x = -Math.PI / 2
    add('string', st)
    const cp = new Mesh(new BoxGeometry(0.8, 0.01, 0.12), painted({ color: '#e76f51', roughness: 0.6 }))
    add('court', cp)
    const kd = new Mesh(new TorusGeometry(0.08, 0.012, 10, 28, Math.PI * 1.85), glow('#e6eef5', 0.9))
    kd.rotation.x = -Math.PI / 2
    kd.position.y = 0.012
    add('kada', kd)
    const ph = new Mesh(new BoxGeometry(0.075, 0.008, 0.15), painted({ color: '#111', roughness: 0.3 }))
    const crack = new Mesh(new PlaneGeometry(0.068, 0.14), new MeshBasicMaterial({ map: canvasTex(64, 128, (c, w, h) => {
      c.fillStyle = '#0a0f18'
      c.fillRect(0, 0, w, h)
      c.strokeStyle = 'rgba(220,230,255,0.8)'
      c.lineWidth = 1
      for (let i = 0; i < 9; i++) {
        c.beginPath()
        c.moveTo(w * 0.4, h * 0.35)
        c.lineTo(w * 0.4 + Math.cos(i * 0.7) * w, h * 0.35 + Math.sin(i * 0.7) * h)
        c.stroke()
      }
    }) }))
    crack.rotation.x = -Math.PI / 2
    crack.position.y = 0.005
    add('phone', ph, crack)
    const sh = new Mesh(new SphereGeometry(0.06, 16, 10), painted({ color: '#f2f2ee', roughness: 0.5 }))
    sh.scale.set(1, 0.8, 2.2)
    sh.position.y = 0.05
    add('shoe', sh)
    const fe = new Mesh(new PlaneGeometry(0.06, 0.32), new MeshBasicMaterial({ color: '#2a7a5a', transparent: true, opacity: 0.85 }))
    fe.rotation.set(-Math.PI / 2, 0, 0.8)
    add('feather', fe)
    const pt = new Mesh(new PlaneGeometry(0.22, 0.28), new MeshBasicMaterial({ map: canvasTex(256, 320, (c, w, h) => {
      paper(c, w, h, 7)
      graphiteBust(c, w * 0.5, h * 0.12, 0.8, 31, { hair: 'short' })
      // torn: the left edge ragged
      c.fillStyle = '#8e8b85'
      c.beginPath()
      c.moveTo(0, 0)
      const rr = rng(133)
      for (let y = 0; y <= h; y += 12) c.lineTo(8 + rr() * 12, y)
      c.lineTo(0, h)
      c.fill()
    }) }))
    pt.rotation.set(-Math.PI / 2, 0, -0.3)
    pt.position.y = 0.004
    add('portrait', pt)
    const book = new Mesh(new BoxGeometry(0.16, 0.05, 0.22), painted({ color: '#7a1a14', roughness: 0.7 }))
    const pages = new Mesh(new BoxGeometry(0.15, 0.04, 0.21), painted({ color: '#efe6d2', roughness: 0.9 }))
    pages.position.set(0.005, 0, 0)
    book.position.y = 0.025
    pages.position.y = 0.025
    add('gita', book, pages)
    const lap = new Mesh(new BoxGeometry(0.34, 0.025, 0.24), painted({ color: '#2a2a2e', roughness: 0.3, metalness: 0.7, rim: [0.8, 0.85, 0.9, 0.4] }))
    lap.position.y = 0.013
    add('laptop', lap)
    return m
  }, [])
  // ── the threads: from the chest down the slope behind, each with a knotted token ──────
  const threads = useMemo(() => {
    const rr = rng(132)
    const tokenCols = ['#ff9933', '#7a1a14', '#e3b04b', '#ffc4a3', '#b5d99c', '#ff2e4d', '#e9e6df', '#d4af37', '#8a8a8a']
    return Array.from({ length: THREADS }, (_, i) => {
      const a = (rr() - 0.5) * 2.6
      const far = new Vector3(O.x + Math.sin(a) * (14 + rr() * 8), -4 - rr() * 3, O.z + 6 + Math.cos(a) * (10 + rr() * 8))
      const col = i === 0 ? '#ff9933' : '#0b0b0c'
      const mat = new MeshBasicMaterial({ color: col })
      const token = new Mesh(new SphereGeometry(0.05, 10, 8), glow(tokenCols[i % tokenCols.length]))
      return { far, mat, token, mesh: null as Mesh | null, whip: new Mesh(new CylinderGeometry(0.007, 0.007, 1, 5), mat), a }
    })
  }, [])
  const glassShard = useMemo(() => new Mesh(new CylinderGeometry(0.0, 0.012, 0.07, 3), painted({ color: '#cfe0ff', roughness: 0.05, metalness: 0.4, emissive: '#2a3a5a', emissiveIntensity: 0.8 })), [])
  const pageTex = useMemo(
    () =>
      canvasTex(512, 360, (c, w, h) => {
        paper(c, w, h, 9, '#efe6d2')
        c.fillStyle = '#2a1a10'
        c.textAlign = 'center'
        c.font = '30px serif'
        c.fillText('कर्मण्येवाधिकारस्ते मा फलेषु कदाचन ।', w / 2, h * 0.42)
        c.fillText('मा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि ॥', w / 2, h * 0.58)
        c.font = '18px serif'
        c.fillText('२.४७', w / 2, h * 0.8)
      }),
    [],
  )
  const openBook = useMemo(() => {
    const g = new Group()
    const page = new Mesh(new PlaneGeometry(0.34, 0.24), new MeshBasicMaterial({ map: pageTex }))
    page.rotation.x = -Math.PI / 2.6
    g.add(page)
    return g
  }, [pageTex])
  const trig = useMemo(() => makeTriggers(), [])
  const tmp = useMemo(() => ({ chest: new Vector3(), a: new Vector3(), b: new Vector3(), pose: newPose() }), [])
  // live thread tubes are added here as they are first built
  const threadGroup = useMemo(() => new Group(), [])

  useSceneFrame(
    r,
    (u) => {
      const p = trig.step(u)
      const uc = u - r.length // time in "carry"
      const ux = u - r.length - carry.length // time in "cut"
      hemi([0.4, 0.39, 0.37], [0.24, 0.22, 0.2])
      sun([0.4, 0.6, 0.5], [0.9, 0.9, 0.88], 1.4, tmp.a.set(O.x, 0, O.z - 1))
      // light settles on each carried thing as it is chosen
      ;(Object.keys(PICK) as (keyof typeof PICK)[]).forEach((k) => {
        const t = uc - PICK[k]
        const it = items[k]
        const on = smoothstep(-0.6, -0.1, t) * (1 - smoothstep(0.4, 0.6, t))
        if (on > 0.01) light(it.position.x, 0.8, it.position.z + 0.2, 1.8, '#fff6e0', 2 * on)
        // the pick-up: rise toward a point below the camera, then gone (into a pocket)
        const k2 = smoothstep(0, 0.5, t)
        if (k2 > 0) {
          camPoint(0.1, -0.5, -0.35, tmp.a)
          tmp.b.set(O.x + FRAG[k][0], 0.02, O.z + FRAG[k][1]).lerp(tmp.a, k2)
          it.position.copy(tmp.b)
          it.scale.setScalar(1 - smoothstep(0.35, 0.5, t) * 0.999)
        } else {
          it.position.set(O.x + FRAG[k][0], 0.02, O.z + FRAG[k][1])
          it.scale.setScalar(1)
        }
      })
      if (trig.crossed(p, u, r.length + 0.2)) audio.cue('breath', { gain: 0.4, rate: 0.9 })

      // ── the cut ─────────────────────────────────────────────────────────────────────
      const showThreads = ux > -0.3
      camPoint(0, -0.35, 0.05, tmp.chest)
      threads.forEach((t, i) => {
        const cutAt = CUTS[i]
        const isCut = !KEEP.has(i) && ux > cutAt
        // rebuild the live thread geometry rarely: only when the chest moved noticeably
        if (showThreads && !isCut) {
          const key = `${tmp.chest.x.toFixed(2)},${tmp.chest.y.toFixed(2)},${tmp.chest.z.toFixed(2)}`
          if (!t.mesh || t.mesh.userData.key !== key) {
            const mid = tmp.a.copy(tmp.chest).lerp(t.far, 0.5)
            mid.y -= 0.8
            const geo = new TubeGeometry(new CatmullRomCurve3([tmp.chest.clone(), mid.clone(), t.far]), 24, i === 0 ? 0.009 : 0.007, 5, false)
            if (!t.mesh) {
              t.mesh = new Mesh(geo, t.mat)
              threadGroup.add(t.mesh)
            } else {
              t.mesh.geometry.dispose()
              t.mesh.geometry = geo
            }
            t.mesh.userData.key = key
            // the token knotted on it, a little way down
            t.token.position.copy(tmp.chest).lerp(t.far, 0.06 + (i % 5) * 0.015)
            t.token.position.y -= 0.18
          }
        }
        if (t.mesh) t.mesh.visible = showThreads && !isCut
        t.token.visible = showThreads && !isCut
        // the whip: the released end flying away down the slope
        const w = ux - cutAt
        t.whip.visible = !KEEP.has(i) && w > 0 && w < 0.6
        if (t.whip.visible) {
          tmp.a.copy(tmp.chest).lerp(t.far, 0.2 + w * 1.4)
          t.whip.position.copy(tmp.a)
          t.whip.scale.set(1, 2 * (1 - w), 1)
          t.whip.lookAt(t.far)
          t.whip.rotateX(Math.PI / 2)
        }
        if (!KEEP.has(i) && trig.crossed(p, ux, cutAt)) {
          audio.cue('snap', { gain: i < 2 ? 0.5 : 0.25, rate: 1.4 })
          if (i < 6 || i % 4 === 0) audio.cue('bodyFall', { gain: 0.5, delay: 0.5 + (i % 3) * 0.2, pan: Math.sin(t.a) })
        }
      })
      // the Gita, open in the left hand's place, lit Krishna-blue while the verse holds
      openBook.visible = ux > 0.2 && ux < 3.2
      camPoint(-0.12, -0.28, -0.42, openBook.position)
      openBook.lookAt(camPoint(0, 0.2, 0.3, tmp.a))
      const blue = smoothstep(0.6, 1.2, ux) * (1 - smoothstep(3.6, 4.6, ux))
      if (blue > 0) light(openBook.position.x + 0.3, openBook.position.y + 0.6, openBook.position.z, 4, '#2e4a7d', 4 * blue)
      // the hand with the shard: rest low → cut at each thread (a short slicing stroke)
      const show = smoothstep(2.0, 2.4, ux) * (1 - smoothstep(cut.length - 0.4, cut.length, ux))
      arm.root.visible = glassShard.visible = show > 0.01
      if (arm.root.visible) {
        let slash = 0
        for (const c of CUTS) slash = Math.max(slash, Math.max(0, 1 - Math.abs(ux - c) / 0.12))
        const REST: PovArgs = { shoulder: [0.2, -0.32, 0.08], wrist: [0.14, -0.24, -0.36], pole: [0.8, -0.6, 0], fingers: [-0.3, 0.3, -0.9], palm: [-0.6, -0.7, 0.1] }
        const CUT: PovArgs = { shoulder: [0.2, -0.32, 0.08], wrist: [-0.02, -0.33, -0.3], pole: [0.8, -0.6, 0], fingers: [-0.7, -0.4, -0.6], palm: [-0.2, -0.9, 0.1] }
        mixPose(POSES.grip, POSES.fist, 0.3, tmp.pose)
        povPlace(arm, mixArgs(REST, CUT, slash), tmp.pose)
        arm.tip('index', tmp.a)
        arm.tip('thumb', tmp.b)
        glassShard.position.copy(tmp.a).add(tmp.b).multiplyScalar(0.5)
        glassShard.lookAt(camPoint(-0.4, -0.6, -0.6, tmp.b))
        glassShard.rotateX(Math.PI / 2)
      }
      fx.black += smoothstep(cut.length - 0.4, cut.length, ux) * within(ux, cut.length)
    },
    { after: carry.length + cut.length + 1.3 },
  )


  return (
    <SceneRoot range={r} after={carry.length + cut.length + 1.3}>
      <mesh position={[O.x, 0, O.z]} material={sky} renderOrder={-10}>
        <sphereGeometry args={[150, 32, 16]} />
      </mesh>
      <mesh position={[O.x, 0, O.z]} rotation-x={-Math.PI / 2} material={dustGround} receiveShadow>
        <circleGeometry args={[60, 48]} />
      </mesh>
      {/* the slope behind falls away into the dark (where the threads lead) */}
      <mesh position={[O.x, -6, O.z + 22]} rotation-x={-Math.PI / 2 + 0.35} material={painted({ color: '#2a2826', roughness: 1 })}>
        <planeGeometry args={[80, 40]} />
      </mesh>
      <primitive object={dust} />
      {Object.entries(items).map(([k, g]) => (
        <primitive key={k} object={g} />
      ))}
      <primitive object={threadGroup} />
      {threads.map((t, i) => (
        <group key={i}>
          <primitive object={t.token} />
          <primitive object={t.whip} />
        </group>
      ))}
      <primitive object={openBook} />
      <primitive object={glassShard} />
      <primitive object={arm.root} />
    </SceneRoot>
  )
}

const v = (x: number, y: number, z: number) => [O.x + x, y, O.z + z] as const

export function fragmentSpecs(carry: SceneRange, cut: SceneRange, land: SceneRange): SceneSpec[] {
  return [
    {
      id: 'p5.landing',
      Component: (p) => <Fragments {...p} carry={carry} cut={cut} />,
      camera: [
        // lying on our back, looking up at the grey; then sitting up
        { u: 0, pos: v(0, 0.3, 0.6), at: v(0, 8, -0.6), fov: 62, roll: 0.25, cut: true },
        { u: 1.6, pos: v(0, 0.32, 0.6), at: v(0, 8, -0.8), fov: 62, roll: 0.2, tension: 1 },
        { u: 3.0, pos: v(0, 0.95, 0.5), at: v(0, 0.1, -1.8), fov: 58, roll: 0 },
        { u: land.length, pos: v(0.1, 1.0, 0.45), at: v(-0.8, 0.0, -1.6), fov: 58 },
      ],
      look: [
        { u: 0, veilBlack: 1, veilWhite: 0, exposure: 0.3, saturation: 0.35, contrast: 1.0, tint: [1, 1, 1], paint: 0.6, ink: 0.45, bloom: 0.4, vignette: 0.45, grain: 0.4, paper: 0.3, ca: 0, bloodLeft: 0, invert: 0 },
        { u: 1.2, veilBlack: 0 },
      ],
      fog: { color: '#8e8b85', near: 6, far: 70 },
    },
    {
      id: 'p5.carry',
      Component: () => null,
      camera: [
        { u: 0.6, pos: v(0.1, 1.2, 0.4), at: v(0.2, 0.0, -0.55), fov: 54 },
        { u: 1.4, pos: v(0, 1.3, 0.2), at: v(-0.3, 0.0, -1.0), fov: 54 },
        { u: 2.1, pos: v(0.2, 1.4, -0.6), at: v(0.9, 0.0, -2.9), fov: 54 },
        { u: 2.9, pos: v(-0.3, 1.5, -0.8), at: v(-1.1, 0.0, -2.1), fov: 54 },
        { u: 4, pos: v(0, 1.62, -0.6), at: v(1.8, 0.0, -2.0), fov: 56 },
      ],
      look: [{ u: 0, saturation: 0.45 }],
      fog: { color: '#8e8b85', near: 6, far: 70 },
    },
    {
      id: 'p5.cut',
      Component: () => null,
      camera: [
        { u: 0, pos: v(0, 1.66, -0.6), at: v(0, 1.0, -3.5), fov: 56 },
        { u: 1.0, pos: v(0, 1.66, -0.6), at: v(-0.2, 1.2, -1.2), fov: 52, tension: 0.6 },
        // look back down the slope at the threads
        { u: 2.4, pos: v(0, 1.66, -0.6), at: v(0, 0.6, 4), fov: 60 },
        { u: 4.5, pos: v(0, 1.66, -0.6), at: v(0.4, 0.4, 4), fov: 62 },
        { u: 6, pos: v(0, 1.66, -0.9), at: v(0, 1.4, -6), fov: 58 },
      ],
      look: [
        { u: 0, saturation: 0.5 },
        { u: 1.0, saturation: 0.7, tint: [0.9, 0.95, 1.12] },
        { u: 4.4, saturation: 0.55, tint: [1, 1, 1] },
      ],
      fog: { color: '#6e6b66', near: 6, far: 60 },
    },
  ]
}

