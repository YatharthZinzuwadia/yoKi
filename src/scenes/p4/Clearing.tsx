// 04.7 — The clearing (solace). The door opens onto the brightest place in the film: an
// overexposed meadow at the edge of a cliff, tall grass and wildflowers moving in the wind,
// pollen in the air, a white-gold sky. Our eyes take a beat to adjust (exposure falls from
// blown-out white into colour). A peacock feather lies in the grass; we glance and walk past.
// She stands at the cliff edge with her back to us, dress and hair lifting. We walk to her; she
// turns, her face lost in the glare, and holds us. One long beat of peace and a warm chord.
//
// 04.8 — The push (the chapter's climax). In the embrace her hands slide to our chest, flat.
// Her face flickers through four others in four frames (Sukki, Panditaein, Shivi, K.) — told
// here in four flashes of their colours. Then she pushes, hard. The camera tips backward over
// the edge; her silhouette above, getting smaller; the sunlit path snaps; we fall past the rock
// face, the meadow shrinking to a slit of light, into the dark. (Impact opens Chapter 05.)
//
// HOW: grass is one InstancedMesh of tapered blades with a tiny custom shader that bends each
// blade by a travelling sine (wind) — no per-frame CPU work. The fall is the camera track.
// v2 motion: she is an Animator — at the edge she waits like a person (CMU graceful wait,
// weight shifting, the wind leaning her), she turns round over a beat instead of flipping, her
// face finds ours, the embrace breathes, and the push is a hand-made pose with a spring kick of
// her whole weight behind it.

import { useMemo } from 'react'
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, InstancedMesh, Matrix4, ShaderMaterial, SphereGeometry, Vector3 } from 'three'
import { audio } from '../../audio/engine'
import type { SceneRange } from '../../content/film'
import { fx } from '../../engine/fx'
import { bump, rng, smoothstep } from '../../engine/math'
import { makeTriggers } from '../../engine/triggers'
import { makeDust } from '../../gl/parts/Dust'
import { buildFigure, useFigureSource } from '../../gl/parts/figure'
import { Animator, drive, type MKey } from '../../gl/motion/animator'
import { useMotionLibrary } from '../../gl/motion/clips'
import { CH } from '../../gl/motion/channels'
import { view } from '../../engine/anchors'
import { painted, sharedUniforms } from '../../gl/materials/painted'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { SceneSpec } from '../types'
import { canvasTex, glow, hemi, light, O4, silhouette, skyMaterial, sun, within } from '../kit'
import { P } from '../poses'

const O = new Vector3(O4.x, 0, O4.z - 1400)
/** The cliff edge (z relative to O); beyond it the ground drops away. */
const EDGE = -26
const HER = new Vector3(O.x + 0.3, 0, O.z + EDGE + 1.2)
const BLADES = 9000

/** One grass blade: a tapered strip, 4 segments tall (bends smoothly). */
function bladeGeometry() {
  const g = new BufferGeometry()
  const pos: number[] = [], idx: number[] = []
  const seg = 4
  for (let i = 0; i <= seg; i++) {
    const y = i / seg, w = 0.035 * (1 - y * 0.9)
    pos.push(-w, y, 0, w, y, 0)
    if (i < seg) {
      const a = i * 2
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
  }
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  return g
}

const grassMat = () =>
  new ShaderMaterial({
    side: DoubleSide,
    uniforms: { uTime: sharedUniforms.uTime, uBase: { value: new Color('#5a7a2e') }, uTip: { value: new Color('#f2e6a0') } },
    vertexShader: /* glsl */ `
      uniform float uTime; varying float vY; varying float vR;
      void main(){
        vec4 wp = instanceMatrix * vec4(position, 1.0);
        vec4 w = modelMatrix * wp;
        float h = position.y;
        // wind: a gust travelling across the field, strongest at the tips
        float gust = sin(w.x * 0.35 + w.z * 0.22 + uTime * 1.6) * 0.5 + sin(w.z * 0.9 - uTime * 2.3) * 0.2;
        w.x += gust * h * h * 0.45;
        w.z += gust * h * h * 0.2;
        vY = h; vR = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9, 78.2))) * 437.5);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uBase, uTip; varying float vY; varying float vR;
      void main(){
        vec3 c = mix(uBase, uTip, smoothstep(0.1, 1.0, vY));
        c *= 0.85 + vR * 0.3;
        gl_FragColor = vec4(c * 1.6, 1.0);
      }`,
  })

function Clearing({ range: r, push }: { range: SceneRange; push: SceneRange }) {
  const body = useFigureSource()
  // a long white dress (bodice and skirt) that the wind lifts; her face is lost in the glare
  const dress = useMemo(() => painted({ color: '#f4efe4', roughness: 0.9, rim: [1, 0.95, 0.8, 1.2] }), [])
  const her = useMemo(() => buildFigure(body, { material: silhouette('#3a2a22', [1, 0.95, 0.75, 1.4]), top: dress, scale: 0.94, hair: 'long', dress: 'long' }), [body, dress])
  useMotionLibrary()
  const anim = useMemo(() => new Animator(her, { seed: 41, softness: 1.2 }), [her])
  // her acts in clearing time v (the push runs on in the same place after r.length)
  const keys = useMemo<MKey[]>(
    () => [
      [0, { clip: 'wait_her', loop: true }],
      [3.3, { clip: 'idle', loop: true, t0: 1 }, 0.5],
      [4.05, P.embrace, 0.35],
      [r.length + 0.4, P.palmsChest, 0.3],
      [r.length + 1.45, P.shove, 0.14],
    ],
    [r.length],
  )
  const sky = useMemo(() => skyMaterial([0.75, 0.82, 0.85], [1.0, 0.98, 0.9], [1.0, 0.95, 0.8]), [])
  const ground = useMemo(() => painted({ color: '#7a9a4a', roughness: 0.95 }), [])
  const rock = useMemo(() => painted({ color: '#6a6258', roughness: 0.9, detail: [0.25, 0.6, 0.3, 0.2] }), [])
  // the field: blades scattered up to the cliff edge, denser near the path
  const grass = useMemo(() => {
    const im = new InstancedMesh(bladeGeometry(), grassMat(), BLADES)
    const rr = rng(111)
    const m = new Matrix4()
    for (let i = 0; i < BLADES; i++) {
      const x = (rr() - 0.5) * 30, z = 6 + rr() * (EDGE - 6.5)
      const h = 0.5 + rr() * 0.8
      m.makeRotationY(rr() * Math.PI).scale(new Vector3(1, h, 1)).setPosition(O.x + x, 0, O.z + z)
      im.setMatrixAt(i, m)
    }
    im.frustumCulled = false
    return im
  }, [])
  // wildflowers: small coloured heads above the grass
  const flowers = useMemo(() => {
    const rr = rng(112)
    const cols = ['#f4f0ff', '#ffd23f', '#ff6f91', '#9b7bff']
    return cols.map((c) => {
      const g = new InstancedMesh(new SphereGeometry(1, 8, 6), glow(c), 120)
      const m = new Matrix4()
      for (let i = 0; i < 120; i++) {
        m.makeScale(0.04, 0.04, 0.04).setPosition(O.x + (rr() - 0.5) * 26, 0.6 + rr() * 0.5, O.z + 4 + rr() * (EDGE - 5))
        g.setMatrixAt(i, m)
      }
      g.frustumCulled = false
      return g
    })
  }, [])
  const pollen = useMemo(() => makeDust({ count: 900, center: [O.x, 2, O.z - 12], size: [16, 4, 30], seed: 113, brightness: 2.5, pointSize: 1.3 }), [])
  const feather = useMemo(
    () =>
      canvasTex(128, 512, (c, w, h) => {
        c.clearRect(0, 0, w, h)
        // the shaft, the green-bronze barbs, the eye near the top
        c.strokeStyle = '#d8d0b0'
        c.lineWidth = 3
        c.beginPath()
        c.moveTo(w / 2, h)
        c.lineTo(w / 2, 40)
        c.stroke()
        for (let y = 60; y < h - 20; y += 4) {
          c.strokeStyle = `rgba(${60 + (y % 40)},${120 + (y % 30)},${60},0.6)`
          c.beginPath()
          c.moveTo(w / 2, y)
          c.lineTo(w / 2 - 40 * Math.sin((y / h) * Math.PI), y - 14)
          c.moveTo(w / 2, y)
          c.lineTo(w / 2 + 40 * Math.sin((y / h) * Math.PI), y - 14)
          c.stroke()
        }
        for (const [rad, col] of [[34, '#1a6a3a'], [26, '#c8a040'], [18, '#1a8aa0'], [10, '#102a6a']] as const) {
          c.fillStyle = col
          c.beginPath()
          c.ellipse(w / 2, 90, rad * 0.8, rad, 0, 0, Math.PI * 2)
          c.fill()
        }
      }),
    [],
  )
  const trig = useMemo(() => makeTriggers(), [])
  const tmp = useMemo(() => ({ at: new Vector3(), face: new Vector3() }), [])
  // flicker colours: Sukki (dawn blue), Panditaein (peach), Shivi (crimson), K. (bricked grey)
  const flick = ['#7fa7d9', '#ffc4a3', '#ff2e4d', '#8a8a8a']

  useSceneFrame(
    r,
    (u) => {
      const p = trig.step(u)
      // the push scene continues in this same place; v = time since the clearing began
      const v = u
      hemi([0.55, 0.6, 0.5], [0.3, 0.32, 0.2])
      sun([0.2, 0.7, -0.6], [1, 0.95, 0.8], 3.4, tmp.at.set(O.x, 0, O.z - 12))
      light(HER.x, 2.5, HER.z + 1, 6, '#fff6d8', 2)
      // the glare that hides her face once she turns (a hot light just above her head)
      if (v > 3.3) light(HER.x, 1.9, HER.z + 0.5, 2.2, '#fffbe8', 9 * smoothstep(3.3, 3.8, v))
      // her: back to us at the edge; turns at 3.3; holds us 4.2+; palms to the chest; the push
      const pv = v - r.length // time into the push
      // she turns round over ~0.6 units (facing swings from the valley to us), then looks at us
      const a = Math.PI * (1 - smoothstep(3.3, 3.95, v))
      anim.lookAt = view.camera ? view.camera.position : null
      anim.lookWeight = smoothstep(3.6, 3.9, v) * (1 - smoothstep(r.length + 1.3, r.length + 1.5, v))
      anim.breath = 1 + smoothstep(4, 4.6, v) * 0.6
      if (trig.crossed(p, v, r.length + 1.45)) {
        // her whole weight goes into the push
        anim.kick('spine_03', 0, 0, 6)
        anim.kick('spine_02', 0, 0, 4)
        anim.kick('headFwd', 0, -2, 3)
      }
      // the wind leans her a little (a slow lean of the upper spine, lifting with the gusts)
      const wind = Math.sin(v * 2.2) * 0.05 + Math.sin(v * 5.3) * 0.015
      drive(anim, keys, v, tmp.at.set(HER.x, 0, HER.z), tmp.face.set(Math.sin(a), 0, Math.cos(a)), 0, (m) => {
        const i = CH.spine_03 * 3
        if (v < 3.4 && !Number.isNaN(m[i])) m[i] += wind
      })
      if (trig.crossed(p, v, 4.25)) audio.cue('chord', { gain: 0.6 })
      // the flicker: four frames, four colours, her face lost in each
      if (pv > 0.8 && pv < 1.4) {
        const i = Math.floor((pv - 0.8) / 0.15)
        light(HER.x, 1.6, HER.z + 0.6, 3, flick[i % 4], 8)
        fx.flash += 0.08
      }
      if (trig.crossed(p, v, r.length + 1.5)) {
        audio.cue('snap', { gain: 0.9 })
        audio.cue('thud', { gain: 0.6, rate: 0.6 })
      }
      fx.shake += bump(pv, 1.45, 1.8, 0.3) * 0.04
      // the fall: darkness rushes in
      fx.black += smoothstep(3.6, 5, pv) * within(pv, push.length)
    },
    { after: push.length + 1.3 },
  )

  return (
    <SceneRoot range={r} after={push.length + 1.3}>
      <mesh position={[O.x, 0, O.z - 20]} material={sky} renderOrder={-10}>
        <sphereGeometry args={[300, 32, 16]} />
      </mesh>
      <mesh position={[O.x, 0, O.z + (EDGE + 6) / 2]} rotation-x={-Math.PI / 2} material={ground} receiveShadow>
        <planeGeometry args={[60, -EDGE + 6]} />
      </mesh>
      {/* the cliff face: a tall rough wall going down from the edge, the valley far below */}
      <mesh position={[O.x, -60, O.z + EDGE - 0.6]} material={rock}>
        <boxGeometry args={[60, 120, 1.2]} />
      </mesh>
      <mesh position={[O.x, -160, O.z + EDGE - 80]} rotation-x={-Math.PI / 2} material={painted({ color: '#3a4a3a', roughness: 1 })}>
        <planeGeometry args={[400, 200]} />
      </mesh>
      <primitive object={grass} />
      {flowers.map((f, i) => (
        <primitive key={i} object={f} />
      ))}
      <primitive object={pollen} />
      <mesh position={[O.x + 1.1, 0.03, O.z - 9]} rotation={[-Math.PI / 2, 0, 0.6]}>
        <planeGeometry args={[0.12, 0.48]} />
        <meshBasicMaterial map={feather} transparent toneMapped={false} depthWrite={false} side={DoubleSide} />
      </mesh>
      <primitive object={her.root} />
    </SceneRoot>
  )
}

const v = (x: number, y: number, z: number) => [O.x + x, y, O.z + z] as const

export function clearingSpecs(push: SceneRange): SceneSpec[] {
  return [
    {
      id: 'p4.clearing',
      Component: (p) => <Clearing {...p} push={push} />,
      camera: [
        { u: 0, pos: v(0, 1.65, 6), at: v(0, 1.5, -10), fov: 58, cut: true },
        { u: 1.6, pos: v(0.2, 1.65, 0), at: v(1.1, 0.0, -9), fov: 56 },
        { u: 3.3, pos: v(0.2, 1.65, -14), at: v(0.3, 1.5, EDGE), fov: 54 },
        { u: 4.3, pos: v(0.25, 1.62, EDGE + 2.6), at: v(0.4, 2.4, EDGE - 2), fov: 54 },
        { u: 5, pos: v(0.25, 1.62, EDGE + 2.5), at: v(0.4, 2.5, EDGE - 2), fov: 52 },
      ],
      look: [
        { u: 0, veilWhite: 0.6, veilBlack: 0, exposure: 2.4, saturation: 0.9, contrast: 0.95, tint: [1.05, 1.02, 0.94], paint: 0.55, ink: 0.35, inkFar: 60, bloom: 1.2, vignette: 0.25, grain: 0.2, paper: 0.25, bloodLeft: 0.3 },
        { u: 0.6, veilWhite: 0 },
        { u: 2.0, exposure: 0.55, saturation: 1.15 },
        { u: 4.2, exposure: 0.45, bloodLeft: 0.2 },
      ],
      fog: { color: '#f6f0dc', near: 30, far: 220 },
    },
  ]
}

export function pushSpec(): SceneSpec {
  return {
    id: 'p4.push',
    // the clearing's component keeps rendering through the push (same place)
    Component: () => null,
    camera: [
      { u: 0, pos: v(0.25, 1.62, EDGE + 2.5), at: v(0.4, 2.5, EDGE - 2), fov: 52 },
      { u: 1.4, pos: v(0.25, 1.62, EDGE + 2.4), at: v(0.35, 1.9, EDGE), fov: 50 },
      // pushed: back and over the edge (the edge is behind her, so we go past her; we tip backward)
      { u: 1.75, pos: v(0.2, 1.4, EDGE + 0.4), at: v(0.3, 2.6, EDGE + 1.5), fov: 60, roll: 0.3 },
      { u: 2.3, pos: v(0.1, -3, EDGE - 1.5), at: v(0.3, 4, EDGE + 1.0), fov: 66, roll: -0.4 },
      { u: 3.4, pos: v(0.0, -30, EDGE - 4), at: v(0.2, 6, EDGE + 0.5), fov: 72, roll: 0.9 },
      { u: 5, pos: v(0.0, -80, EDGE - 6), at: v(0.2, 0, EDGE), fov: 80, roll: 2.2 },
    ],
    look: [
      { u: 0, exposure: 0.45 },
      { u: 1.5, exposure: 0.6, ca: 0 },
      { u: 2.5, ca: 0.6, saturation: 0.8 },
      { u: 5, ca: 1.0, saturation: 0.4, exposure: -0.6 },
    ],
    fog: { color: '#a8b0a0', near: 20, far: 160 },
  }
}
