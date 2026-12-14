// 01.4 — The house of frosted glass. Child eye-level. Behind backlit frosted panes we see
// only shadows of real bodies: the father accusing, the bills thrown down; a plate thrown
// and shattering on the glass; the mother sliding down the wall; the youngest's palm on
// the glass; the eldest (him, nine) walking in to put a hand on her shoulder. Pencil
// height marks with demands. A tiny hand takes our finger.

import { use, useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import {
  CanvasTexture, Color, CylinderGeometry, LinearFilter, LinearMipmapLinearFilter, MathUtils, Matrix4, Mesh, MeshBasicMaterial,
  PerspectiveCamera, PlaneGeometry, Scene, SRGBColorSpace, ShaderMaterial, Vector3, Vector4, WebGLRenderTarget, type Texture,
} from 'three'
import { audio } from '../../audio/engine'
import type { SceneRange } from '../../content/film'
import { setAnchor, view } from '../../engine/anchors'
import { film } from '../../engine/director'
import { fx, sceneLights } from '../../engine/fx'
import { clamp, smoothstep } from '../../engine/math'
import { makeTriggers } from '../../engine/triggers'
import { mixPose, newPose, POSES, preloadArms, useArm } from '../../gl/parts/arm'
import { buildFigure, FIG, mixFigure, poseAt, preloadFigure, useFigureSource, walk, type Figure } from '../../gl/parts/figure'
// v2 motion: the family's shadows are posed through livePose (breath, drift, follow-through:
// the jab whips, the slide down the wall settles) with the same keyed timing as before
import { livePose } from '../../gl/motion/animator'
import { painted, triSet } from '../../gl/materials/painted'
import { preloadCast, useCast } from '../../gl/parts/cast'
import { P } from '../poses'
import { preloadProps, Prop } from '../../gl/parts/propKit'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { SceneSpec } from '../types'
import { HOUSE } from './world'

preloadArms(['child', 'baby'])
preloadFigure()
preloadProps()
preloadCast(['grandmother', 'grandfather'])

// ── frosted pane: real shadows of real bodies ───────────────────────────────
// Behind each pane, a lamp stands 4 m deep in the room. The people in that room are posed
// MakeHuman bodies (gl/parts/figure.ts). Each frame we render them, as seen FROM THE LAMP,
// into a small texture (white body on black, green = how far from the glass). Every point
// on the glass looks up that texture through the lamp's projection — which is exactly
// where a real shadow lands. Bodies near the glass are sharp; deeper ones blur and grow,
// because frosted glass diffuses what is further from it.
const paneFrag = /* glsl */ `
uniform float uTime, uGlow, uAspect;
uniform vec4 uShard;    // originX, originY, t (since impact), alpha
uniform vec3 uLamp;     // lamp uv x, y, warmth
uniform sampler2D uWords; // the argument, as smeared shadow-letters on the glass
uniform float uWordsA;
uniform sampler2D uSil; // the bodies seen from the lamp: r = body, g = r × distance-to-glass (0..1)
uniform mat4 uSilVP;    // the lamp camera's view-projection
uniform float uSilOn;   // 0 for panes with nobody behind them
varying vec2 vUv;
varying vec3 vWorld;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
// the frosted shadow: blur radius follows each body's distance from the glass
float bodies() {
  vec4 cp = uSilVP * vec4(vWorld, 1.0);
  // behind the lamp (w <= 0) nothing can cast onto this point
  if (cp.w <= 0.0) return 0.0;
  vec2 suv = cp.xy / cp.w * 0.5 + 0.5;
  // a very blurred look tells how far the nearby body is (mip 5 ≈ a 32-texel neighbourhood)
  vec2 m = textureLod(uSil, suv, 5.0).rg;
  float far = m.r > 0.003 ? clamp(m.g / m.r, 0.0, 1.0) : 1.0;
  float lod = mix(0.4, 3.6, far);
  float rad = exp2(lod) * 0.9 / 512.0;
  // 8 taps on a rotated ring + the centre, read from the matching mip level (cheap wide blur)
  float cov = textureLod(uSil, suv, lod).r;
  for (int k = 0; k < 8; k++) {
    float a = float(k) * 0.785 + 0.3;
    cov += textureLod(uSil, suv + vec2(cos(a), sin(a)) * rad, lod).r;
  }
  return cov / 9.0;
}
void main() {
  vec2 p = vec2(vUv.x * uAspect, vUv.y);
  // backlight: the lamp behind the glass
  vec2 lp = vec2(uLamp.x * uAspect, uLamp.y);
  float lamp = exp(-length(p - lp) * 1.6) * 1.2 + 0.25;
  vec3 light = mix(vec3(1.0, 0.86, 0.66), vec3(1.0, 0.68, 0.38), uLamp.z) * lamp * uGlow;
  float shadow = uSilOn > 0.5 ? bodies() * 0.97 : 0.0;
  // the plate's shards, falling after it bursts against the glass
  if (uShard.w > 0.0) {
    for (int k = 0; k < 16; k++) {
      float fk = float(k);
      vec2 v0 = vec2(h(vec2(fk, 1.0)) - 0.5, h(vec2(fk, 2.0)) * 0.6) * 0.9;
      // start already scattered (no 'comic burst' star at the impact point), then fall
      vec2 sp = uShard.xy + v0 * (0.08 + uShard.z) + vec2(0.0, -2.2 * uShard.z * uShard.z);
      vec2 q = p - sp;
      float a = h(vec2(fk, 3.0)) * 6.28 + uShard.z * 4.0;
      q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
      float s = 0.006 + h(vec2(fk, 4.0)) * 0.016;
      float tri = max(abs(q.x) * 0.866 + q.y * 0.5, -q.y) - s;
      shadow = max(shadow, smoothstep(0.004, -0.004, tri) * uShard.w);
    }
  }
  // the words shouted on the other side, bleeding through as soft shadow
  if (uWordsA > 0.0) shadow = max(shadow, texture2D(uWords, vUv).a * uWordsA * 0.9);
  // frost: mottled diffusion and condensation
  float frost = 0.82 + 0.18 * n(p * 38.0) + 0.06 * n(p * 140.0);
  vec3 col = light * (1.0 - shadow * 0.93) * frost;
  // frame grime at the edges
  float edge = smoothstep(0.0, 0.03, vUv.x) * smoothstep(1.0, 0.97, vUv.x) * smoothstep(0.0, 0.04, vUv.y) * smoothstep(1.0, 0.96, vUv.y);
  gl_FragColor = vec4(col * edge, 1.0);
}`

// the pane's vertex shader also hands the fragment its world position (for the lamp lookup)
const vert = /* glsl */ `varying vec2 vUv; varying vec3 vWorld; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`

function makePane(aspect: number) {
  return new ShaderMaterial({
    vertexShader: vert,
    fragmentShader: paneFrag,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uGlow: { value: 0 },
      uAspect: { value: aspect },
      uShard: { value: new Vector4() },
      uLamp: { value: [0.5, 0.6, 0.4] },
      uWords: { value: null },
      uWordsA: { value: 0 },
      uSil: { value: null },
      uSilVP: { value: new Matrix4() },
      uSilOn: { value: 0 },
    },
  })
}

/**
 * The material the bodies are drawn with into the lamp's view: r = 1 (a body is here),
 * g = its distance behind the glass in 0..2 m mapped to 0..1. Skinning works as usual
 * (three adds it for skinned meshes); we only grab the skinned world position.
 */
function silhouetteMaterial(planePoint: Vector3, planeNormal: Vector3) {
  const m = new MeshBasicMaterial({ color: '#ffffff', fog: false })
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uPlaneP = { value: planePoint }
    sh.uniforms.uPlaneN = { value: planeNormal }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSilW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvSilW = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSilW; uniform vec3 uPlaneP, uPlaneN;')
      .replace('#include <dithering_fragment>', 'gl_FragColor = vec4(1.0, clamp(dot(vSilW - uPlaneP, uPlaneN) / 2.0, 0.0, 1.0), 0.0, 1.0);')
  }
  return m
}

/** Size (px) of each lamp's view texture. 512² over a 4.6 m wide glass ≈ 9 mm per texel. */
const SIL = 512
/** The lamp: this far behind the glass (m) and this high (m). */
const LAMP_D = 5.0, LAMP_Y = 1.25

// ── the argument, in Gujarati, as it reached the corridor ───────────────────
// (authored lines — FICTION tag — in the family's language; translations are subtitled)
const WORDS: Record<string, string[]> = {
  fight: ['પૈસા ક્યાંથી લાવશું?', 'તમે કંઈ જ નથી કરતા!'],
  empty: ['ચૂપ!'],
  plate: ['બસ કરો!'],
  mother: ['છોકરાઓ સાંભળે છે…'],
}
const wordsPromise: Promise<Record<string, Texture>> =
  typeof document === 'undefined'
    ? new Promise(() => {})
    : document.fonts.load('500 120px "Noto Serif Gujarati"').then(() => {
        const out: Record<string, Texture> = {}
        for (const [k, lines] of Object.entries(WORDS)) {
          const c = document.createElement('canvas')
          c.width = 1024
          c.height = 560
          const ctx = c.getContext('2d')!
          ctx.filter = 'blur(6px)'
          ctx.fillStyle = '#000'
          ctx.textAlign = 'center'
          // fit: shrink the type until the widest line spans at most ~86% of the pane, so a
          // long line (છોકરાઓ સાંભળે છે) is never cut off at the glass edge
          const base = lines.length > 1 ? 104 : 150
          ctx.font = `500 ${base}px "Noto Serif Gujarati"`
          const widest = Math.max(...lines.map((l) => ctx.measureText(l).width))
          const size = Math.floor(base * Math.min(1, 880 / widest))
          ctx.font = `500 ${size}px "Noto Serif Gujarati"`
          lines.forEach((l, i) => ctx.fillText(l, 512, lines.length > 1 ? 210 + i * 170 : 330))
          out[k] = new CanvasTexture(c)
        }
        return out
      })

// ── the height-marks wall (pencil on plaster) ───────────────────────────────
const heightsPromise: Promise<Texture> =
  typeof document === 'undefined'
    ? new Promise(() => {})
    : document.fonts.load('italic 60px "Fraunces Variable"').then(() => {
        const w = 1024, h = 1536
        const c = document.createElement('canvas')
        c.width = w
        c.height = h
        const ctx = c.getContext('2d')!
        ctx.fillStyle = '#cbbfa8'
        ctx.fillRect(0, 0, w, h)
        for (let i = 0; i < 9000; i++) {
          ctx.fillStyle = `rgba(${90 + Math.random() * 60},${80 + Math.random() * 50},${60 + Math.random() * 40},${Math.random() * 0.08})`
          ctx.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 8, 2 + Math.random() * 8)
        }
        // marks: [height px from floor, label, demand]
        const marks: [number, string, string][] = [
          [520, '4\'1"', 'top 3'],
          [640, '4\'6"', 'engineer.'],
          [760, '5\'0"', 'be the elder'],
          [880, '5\'4"', 'don\'t cry'],
          [1010, '5\'8"', 'make us proud'],
          [1150, '6\'', '—'],
        ]
        // the creator's own marks: engineer; no 'doctor?' (2026-10-12)
        ctx.strokeStyle = 'rgba(40,36,34,0.85)'
        ctx.fillStyle = 'rgba(40,36,34,0.88)'
        ctx.lineCap = 'round'
        marks.forEach(([y, hgt, dem], i) => {
          const yy = h - y
          ctx.lineWidth = 3 + (i % 2)
          ctx.beginPath()
          ctx.moveTo(300 + Math.random() * 10, yy + Math.random() * 3)
          ctx.lineTo(620 + Math.random() * 20, yy - 2 + Math.random() * 4)
          ctx.stroke()
          ctx.font = 'italic 44px "Fraunces Variable"'
          ctx.fillText(hgt, 640, yy + 14)
          ctx.font = 'italic 56px "Fraunces Variable"'
          ctx.fillText(dem, 300, yy - 18)
        })
        // a second, lower column in blue pencil: the brother (8 years younger) and the
        // expectations handed down to him: commerce, then CA
        const bro: [number, string, string][] = [
          [380, '3\'4"', 'his turn'],
          [470, '3\'8"', 'commerce'],
          [560, '4\'0"', 'CA'],
        ]
        ctx.strokeStyle = 'rgba(38,58,96,0.85)'
        ctx.fillStyle = 'rgba(38,58,96,0.9)'
        bro.forEach(([y, hgt, dem]) => {
          const yy = h - y
          ctx.lineWidth = 3
          ctx.beginPath()
          ctx.moveTo(70, yy)
          ctx.lineTo(250, yy + 2)
          ctx.stroke()
          ctx.font = 'italic 36px "Fraunces Variable"'
          ctx.fillText(hgt, 160, yy + 34)
          ctx.font = 'italic 46px "Fraunces Variable"'
          ctx.fillText(dem, 70, yy - 14)
        })
        const t = new CanvasTexture(c)
        t.colorSpace = SRGBColorSpace
        t.anisotropy = 8
        return t
      })

// ── the scene ───────────────────────────────────────────────────────────────
const PANES = [
  // side, z centre, width — left panes show the fight; right panes the plate and the mother
  { side: -1, z: -145.4, w: 4.4, kind: 'fight' },
  { side: -1, z: -150.4, w: 4.4, kind: 'empty' },
  { side: 1, z: -147.9, w: 4.4, kind: 'plate' },
  { side: 1, z: -152.9, w: 4.4, kind: 'mother' },
] as const
const PANE_H = 2.4

/** A pane-local point → world: `a` along the glass (+ = the viewer's right), `d` deep into the room. */
function paneToWorld(pn: { side: number; z: number }, a: number, d: number, y: number, out: Vector3) {
  return out.set(pn.side * (HOUSE.halfW + d), y, pn.z + pn.side * a)
}

/** Who is behind which pane, and with what build (see figure.ts FigureOpts). */
type Cast = 'father' | 'mother' | 'child' | 'toddler'
const BUILD: Record<Cast, { scale?: number; head?: number; sari?: boolean }> = {
  father: {},
  mother: { scale: 0.93, sari: true },
  child: { scale: 0.74, head: 1.15 },
  toddler: { scale: 0.5, head: 1.32 },
}
const ROOMS: Record<(typeof PANES)[number]['kind'], Cast[]> = {
  fight: ['father', 'mother'],
  empty: ['toddler'],
  plate: ['father', 'mother'],
  mother: ['mother', 'father', 'child'],
}

// ── choreography (scene-local u). Poses blend between keys; see figure.ts FIG. ──
const K = {
  // the fight: he squares up, then accuses, jabbing; raises the bills, slams them down
  fightFather: [[0, FIG.hipsFists], [1.2, FIG.hipsFists], [1.45, FIG.accuse], [1.95, FIG.accuse], [2.12, FIG.billsUp], [2.32, FIG.throwOut], [2.6, FIG.accuse]] as const,
  // she has her back to him, turns, pleads, then holds her head
  fightMother: [[0, FIG.stand], [1.35, FIG.stand], [1.6, FIG.plead], [2.15, FIG.plead], [2.45, FIG.headInHands]] as const,
  // the plate: wind up, throw; she flinches as it passes her
  plateFather: [[0, FIG.stand], [2.35, FIG.stand], [2.55, FIG.windup], [2.68, FIG.throwOut], [3.2, FIG.throwOut], [3.6, FIG.stand]] as const,
  plateMother: [[0, FIG.plead], [2.62, FIG.plead], [2.84, FIG.flinch], [3.7, FIG.flinch]] as const,
  // she slides down the wall; he leaves; the eldest walks in and puts a hand on her
  wallMother: [[0, FIG.headInHands], [3.2, FIG.headInHands], [3.5, FIG.sliding], [3.8, FIG.sitHeadDown]] as const,
  // the youngest: a small palm pressed flat to the glass
  toddler: [[0, FIG.stand], [2.85, FIG.stand], [3.25, FIG.palmOnGlass]] as const,
}
/** Release of the bills, the plate's throw and its impact on the glass (u). */
const BILLS_AT = 2.24, THROW_AT = 2.64, IMPACT_AT = 2.98

/** Ceiling tube lights along the corridor (z). */
const TUBES = [-146.5, -153, -160.5]

/**
 * The flat around the corridor: an Indian family home, ~2005. Doors to the rooms, the steel
 * almirah, a shoe rack at the entrance, switchboards, a calendar, a clock, a garlanded photo,
 * a small shrine with a diya; skirting, a ceiling, tube lights. Props: gl/parts/propKit.
 * Left wall faces +x (rotation-y = π/2), right wall faces −x (rotation-y = −π/2).
 */
function HouseDressing() {
  const W = HOUSE.halfW
  const wall = useMemo(() => painted({ color: '#7d7a66', roughness: 0.9, tri: { set: triSet('plaster001'), scale: 0.6, normal: 0.8, rough: 0.6, tint: [0.95, 0.97, 0.88] }, detail: [0.0, 1, 0, 0.18] }), [])
  const L = Math.PI / 2, R = -Math.PI / 2
  const skirt = useMemo(() => painted({ color: '#3a2618', roughness: 0.6 }), [])
  const ceil = useMemo(() => painted({ color: '#6d685c', roughness: 0.95, tri: { set: triSet('plaster001'), scale: 0.5, normal: 0.6, rough: 0.5 } }), [])
  const mat = useMemo(() => painted({ color: '#5b2a1c', roughness: 0.98, detail: [0.4, 90, 0.3, 0.2] }), [])
  return (
    <group>
      {/* ceiling (the corridor is a room, not a void) */}
      <mesh material={ceil} rotation-x={Math.PI / 2} position={[0, 2.6, (HOUSE.z0 + HOUSE.z1) / 2]}>
        <planeGeometry args={[W * 2, HOUSE.z0 - HOUSE.z1]} />
      </mesh>
      {/* full-length walls just behind the panes, so no stretch of the corridor opens onto
          the void (the panes cover them where they stand) */}
      {[-1, 1].map((sd) => (
        <mesh key={sd} material={wall} position={[sd * (W + 0.006), 1.3, (HOUSE.z0 + HOUSE.z1) / 2]} rotation-y={-sd * Math.PI / 2}>
          <planeGeometry args={[HOUSE.z0 - HOUSE.z1, 2.6]} />
        </mesh>
      ))}
      {/* skirting along both walls */}
      {[-1, 1].map((sd) => (
        <mesh key={sd} material={skirt} position={[sd * (W - 0.008), 0.05, (HOUSE.z0 + HOUSE.z1) / 2]}>
          <boxGeometry args={[0.016, 0.1, HOUSE.z0 - HOUSE.z1]} />
        </mesh>
      ))}
      {TUBES.map((z) => (
        <Prop key={z} name="tube_light" position={[0, 2.6, z]} rotation-x={Math.PI / 2} rotation-z={Math.PI / 2} />
      ))}
      {/* the entrance: a doormat, the shoe rack, a switchboard, the calendar */}
      <mesh material={mat} rotation-x={-Math.PI / 2} position={[0, 0.006, -142.2]}>
        <planeGeometry args={[1.0, 0.6]} />
      </mesh>
      <Prop name="shoe_rack" position={[W - 0.17, 0, -143.2]} rotation-y={R} />
      <Prop name="switchboard" position={[W, 1.3, -142.3]} rotation-y={R} />
      <Prop name="calendar" position={[-W, 1.85, -142.4]} rotation-y={L} />
      {/* between and after the panes */}
      <Prop name="clock" position={[W, 2.05, -156.4]} rotation-y={R} />
      <Prop name="door" position={[-W, 0, -155.6]} rotation-y={L} />
      <Prop name="switchboard" position={[-W, 1.3, -154.7]} rotation-y={L} />
      <Prop name="almirah" position={[-W + 0.26, 0, -159.4]} rotation-y={L} />
      <Prop name="photo_frame" position={[W, 1.7, -161.0]} rotation-y={R} />
      <Prop name="door" position={[W, 0, -163.4]} rotation-y={R} />
      <Prop name="mandir" position={[-W, 1.25, -163.5]} rotation-y={L} />
    </group>
  )
}

/** The grandparents are always home: he sits by the wall and looks at nothing, she prays at the mandir. */
const GRANDPA_AT = new Vector3(-HOUSE.halfW + 0.42, -0.4, -157.5), GRANDMA_AT = new Vector3(-HOUSE.halfW + 0.72, 0, -163.35)
const FACE_IN = new Vector3(1, 0, 0.35).normalize(), FACE_SHRINE = new Vector3(-1, 0, -0.15).normalize()
const SIT = { ...P.sitChair, spine_01: [0, 1, 0.12], spine_02: [0, 1, 0.2], neck_01: [0, 1, 0.4], headFwd: [0, -0.35, 1] } as const
const PRAY = {
  ...FIG.stand, neck_01: [0, 1, 0.35], headFwd: [0, -0.4, 1],
  upperarm_r: [-0.2, -0.8, 0.5], lowerarm_r: [0.55, 0.7, 0.5], hand_r: [0.15, 1, 0.1], upperarm_l: [0.2, -0.8, 0.5], lowerarm_l: [-0.55, 0.7, 0.5], hand_l: [-0.15, 1, 0.1],
} as const

function House({ range: r }: { range: SceneRange }) {
  const grandpa = useCast('grandfather', { seed: 11 }), grandma = useCast('grandmother', { seed: 12 })
  const heights = use(heightsPromise)
  const words = use(wordsPromise)
  const body = useFigureSource()
  const stool = useMemo(() => painted({ color: '#5a3520', roughness: 0.55, tri: { set: triSet('wood049'), scale: 2.2, normal: 0.6, rough: 0.4 } }), [])
  const gl = useThree((st) => st.gl)
  // every pane: its glass material, and the room behind it — lamp camera, view texture, cast
  const panes = useMemo(
    () =>
      PANES.map((p) => {
        const mat = makePane(p.w / PANE_H)
        mat.uniforms.uWords.value = words[p.kind]
        const planeP = paneToWorld(p, 0, 0, 0, new Vector3())
        const planeN = new Vector3(p.side, 0, 0)
        const silMat = silhouetteMaterial(planeP, planeN)
        const scene = new Scene()
        // the lamp looks at the glass; a ~50° square view covers the 4.4 × 2.4 m pane
        const cam = new PerspectiveCamera(2 * MathUtils.radToDeg(Math.atan(2.35 / LAMP_D)), 1, 0.2, 14)
        paneToWorld(p, 0, LAMP_D, LAMP_Y, cam.position)
        cam.lookAt(paneToWorld(p, 0, 0, LAMP_Y, new Vector3()))
        cam.updateMatrixWorld()
        const rt = new WebGLRenderTarget(SIL, SIL, { generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, depthBuffer: true })
        mat.uniforms.uSil.value = rt.texture
        mat.uniforms.uSilVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
        mat.uniforms.uSilOn.value = 1
        const cast = Object.fromEntries(
          ROOMS[p.kind].map((who) => {
            const f = buildFigure(body, { material: silMat, ...BUILD[who] })
            scene.add(f.root)
            return [who, f]
          }),
        ) as Partial<Record<Cast, Figure>>
        // props that cast shadows too: the bills (fight) and the plate (plate)
        const bills = p.kind === 'fight' ? Array.from({ length: 7 }, () => new Mesh(new PlaneGeometry(0.16, 0.07), silMat)) : []
        const plate = p.kind === 'plate' ? new Mesh(new CylinderGeometry(0.13, 0.11, 0.02, 28), silMat) : null
        bills.forEach((b) => scene.add(b))
        if (plate) scene.add(plate)
        return { ...p, mat, scene, cam, rt, cast, bills, plate }
      }),
    [words, body],
  )
  // compile the shadow programs during the loader, never mid-film
  useEffect(() => {
    panes.forEach((pn) => gl.compile(pn.scene, pn.cam))
    return () => panes.forEach((pn) => pn.rt.dispose())
  }, [gl, panes])
  // polished stone floor (kota/terrazzo feel), distemper walls gone grey-green with age,
  // dark teak for the pane frames and skirting
  const floor = useMemo(() => painted({ color: '#6a5d4c', roughness: 0.34, tri: { set: triSet('concrete034'), scale: 0.9, normal: 0.35, rough: 0.5, tint: [1.0, 0.95, 0.86] } }), [])
  const wall = useMemo(() => painted({ color: '#7d7a66', roughness: 0.9, tri: { set: triSet('plaster001'), scale: 0.6, normal: 0.8, rough: 0.6, tint: [0.95, 0.97, 0.88] }, detail: [0.0, 1, 0, 0.18] }), [])
  const wood = useMemo(() => painted({ color: '#4a2f1e', roughness: 0.55, tri: { set: triSet('wood049'), scale: 2, normal: 0.5, rough: 0.4 } }), [])
  const heightsMat = useMemo(() => painted({ map: heights, roughness: 0.9, bands: 0.1 }), [heights])
  const trig = useMemo(() => makeTriggers(), [])
  // real arms (P1-01): his child arm — with the kada, as at every age — and his baby
  // brother's hand, eight years younger, which closes around his finger
  const child = useArm('child')
  const brother = useArm('baby', { kada: false })
  const pose = useMemo(newPose, [])
  const bpose = useMemo(newPose, [])
  const tmp = useMemo(
    () => ({ shoulder: new Vector3(), w: new Vector3(), pole: new Vector3(), fingers: new Vector3(), palm: new Vector3(), tip: new Vector3(), bs: new Vector3(), bw: new Vector3(), up: new Vector3(), at: new Vector3(), face: new Vector3(), hand: new Vector3(), clear: new Color() }),
    [],
  )

  const z0 = HOUSE.z0, z1 = HOUSE.z1, W = HOUSE.halfW
  const len = z0 - z1

  useSceneFrame(r, (u) => {
    const p = trig.step(u)
    const k = film.clock
    const glow = smoothstep(0.4, 1.4, u) * (1 - smoothstep(5.2, 5.9, u))
    livePose(grandpa, SIT, GRANDPA_AT, FACE_IN)
    livePose(grandma, PRAY, GRANDMA_AT, FACE_SHRINE)
    grandpa.face('sad', 0.6)
    grandma.face('shut', 1)
    const T = tmp
    // facing helpers in pane space: +a (the viewer's right), −a, and toward the glass
    const faceA = (pn: (typeof panes)[number], s: number) => T.face.set(0, 0, pn.side * s)
    panes.forEach((pn) => {
      const U = pn.mat.uniforms
      U.uTime.value = k
      U.uGlow.value = glow * (pn.kind === 'empty' ? 0.7 : 1)
      U.uShard.value.set(0, 0, 0, 0)
      const asp = pn.w / PANE_H
      // the words reach the glass with the shouting (see the subtitles in copy.ts)
      const WIN: Record<string, [number, number]> = { fight: [1.25, 2.75], empty: [1.9, 2.75], plate: [2.5, 3.6], mother: [3.3, 4.5] }
      const [wa, wb] = WIN[pn.kind]
      U.uWordsA.value = smoothstep(wa, wa + 0.25, u) * (1 - smoothstep(wb - 0.3, wb, u))
      const c = pn.cast
      if (pn.kind === 'fight') {
        // the father: accusation with a jabbing finger (the jab rides on top of the keys)
        const rage = smoothstep(1.4, 1.6, u) * (1 - smoothstep(1.9, 2.0, u))
        const jab = (Math.sin(k * 6.2) * 0.5 + 0.5) * rage
        livePose(c.father!, mixFigure(poseAt(K.fightFather, u), FIG.jab, jab), paneToWorld(pn, -0.85, 0.75, 0, T.at), faceA(pn, 1))
        // the mother turns round to face him (1.3 → 1.55): from +a, through facing the glass, to −a
        const turn = smoothstep(1.3, 1.55, u) * Math.PI
        T.face.set(-pn.side * Math.sin(turn), 0, pn.side * Math.cos(turn))
        livePose(c.mother!, poseAt(K.fightMother, u), paneToWorld(pn, 0.75, 0.42, 0, T.at), T.face)
        // the bills: held in his raised left hand, then thrown down — they flutter to the floor
        c.father!.bonePos('hand_l', T.hand)
        pn.bills.forEach((b, i) => {
          const t = u - BILLS_AT - i * 0.02
          if (t < 0) {
            b.position.copy(T.hand).add(T.at.set(0, 0.04 + i * 0.008, 0))
            b.rotation.set(0.3 * i, 1.2, 0.2)
          } else {
            // fall at ~1.6 m per unit with a sideways flutter; rest on the floor
            const y = Math.max(0.02, T.hand.y - 1.6 * t)
            const sway = Math.sin(t * 9 + i * 1.7) * 0.18 * Math.min(1, t * 3)
            paneToWorld(pn, -0.4 + i * 0.12 + sway + t * 0.25 * (i % 2 ? 1 : -1), 0.7 + (i % 3) * 0.12, y, b.position)
            b.rotation.set(t * (4 + i), t * 3.1 + i, Math.sin(t * 7 + i) * 0.9)
          }
        })
      } else if (pn.kind === 'empty') {
        // the youngest stands at the glass and puts his palm flat on it
        T.face.set(-pn.side, 0, 0)
        livePose(c.toddler!, poseAt(K.toddler, u), paneToWorld(pn, 0.1, 0.2, 0, T.at), T.face)
      } else if (pn.kind === 'plate') {
        livePose(c.father!, poseAt(K.plateFather, u), paneToWorld(pn, -0.7, 1.1, 0, T.at), faceA(pn, 1))
        livePose(c.mother!, poseAt(K.plateMother, u), paneToWorld(pn, 0.95, 0.55, 0, T.at), faceA(pn, -1))
        // the plate: in his right hand, then a straight flight to the glass, where it bursts
        const plate = pn.plate!
        c.father!.bonePos('hand_r', T.hand)
        const fly = clamp((u - THROW_AT) / (IMPACT_AT - THROW_AT))
        plate.visible = u < IMPACT_AT
        if (u < THROW_AT) plate.position.copy(T.hand)
        else plate.position.copy(T.hand).lerp(paneToWorld(pn, 0.25, 0.03, 1.55, T.at), fly * fly * (3 - 2 * fly) * 0.3 + fly * 0.7)
        plate.rotation.set(1.2 + fly * 9, fly * 4, 0.3)
        // the shard burst starts where it hit (pane uv)
        const ts = clamp((u - IMPACT_AT) / 1.2)
        if (u > IMPACT_AT) U.uShard.value.set(asp * (0.5 + 0.25 / pn.w), (1.55 - 0.12) / PANE_H, ts * 0.55, 1 - smoothstep(0.7, 1, ts))
      } else {
        // the mother slides down the wall, face in her hands (facing −a, the far end of the room)
        livePose(c.mother!, poseAt(K.wallMother, u), paneToWorld(pn, 0.1, 0.22, 0, T.at), faceA(pn, -1))
        // the father walks out of the room toward +a (3.2 → 3.85), deep and blurred
        const out = smoothstep(3.2, 3.85, u)
        const fa = 0.9 + out * 2.4
        const walking = out > 0 && out < 1
        livePose(c.father!, walking ? walk(((fa - 0.9) / 0.6) * Math.PI) : u < 3.2 ? FIG.hipsFists : FIG.stand, paneToWorld(pn, fa, 1.2, 0, T.at), faceA(pn, u < 3.15 ? -1 : 1))
        // the eldest (him, nine) walks in from the far end, toward her, and puts his hand on her shoulder
        const inn = smoothstep(3.45, 3.95, u)
        const ca = -2.6 + inn * 1.9
        const cw = inn > 0 && inn < 1
        livePose(c.child!, cw ? walk(((ca + 2.6) / 0.45) * Math.PI, FIG.stand, 0.36) : mixFigure(FIG.stand, FIG.comfort, smoothstep(3.92, 4.15, u)), paneToWorld(pn, ca, 0.4, 0, T.at), faceA(pn, 1))
      }
      // render what the lamp sees into this pane's shadow texture (only while it can be seen)
      if (glow > 0.001) {
        const prev = gl.getRenderTarget()
        gl.getClearColor(T.clear)
        const prevA = gl.getClearAlpha()
        gl.setRenderTarget(pn.rt)
        gl.setClearColor(0x000000, 0)
        gl.clear()
        gl.render(pn.scene, pn.cam)
        gl.setRenderTarget(prev)
        gl.setClearColor(T.clear, prevA)
      }
    })
    // the argument, through glass (P1-16): his lines are shouts (even), hers are pleas (odd),
    // each from their own side of the corridor
    ;[1.3, 1.75, 2.15, 2.45, 3.35, 3.8].forEach((at, i) => {
      if (!trig.crossed(p, u, at)) return
      const cue = i % 2 ? (['plead0', 'plead1', 'plead2'] as const)[(i >> 1) % 3] : (['shout0', 'shout1', 'shout2'] as const)[(i >> 1) % 3]
      audio.cue(cue, { gain: i % 2 ? 0.5 : 0.58, pan: i % 2 ? -0.5 : 0.4, wet: 0.5 })
    })
    if (trig.crossed(p, u, 2.98)) {
      audio.cue('shatter', { gain: 0.8, pan: 0.5, wet: 0.5 })
      fx.shake += 0.004
    }
    if (u > 2.98 && u < 3.3) fx.shake += 0.006 * (1 - (u - 2.98) / 0.32)

    // lamps behind the glass spill onto the corridor floor
    panes.forEach((pn) => sceneLights.push(pn.side * (W + 0.6), 1.6, pn.z, 5, 1, 0.78, 0.5, 3.4 * glow))
    // the tube lights: a cold, weak fill so the corridor is grim but never black;
    // the second one flickers (a dying starter), the diya at the shrine breathes
    TUBES.forEach((tz, i) => {
      const flick = i === 1 ? (Math.sin(k * 37) > 0.6 || Math.sin(k * 3.1) > 0.95 ? 0.25 : 1) : 1
      sceneLights.push(0, 2.4, tz, 7.5, 0.78, 0.9, 1.0, 2.2 * flick)
    })
    sceneLights.push(-W + 0.25, 1.5, -163.5, 1.8, 1, 0.62, 0.25, 1.2 + Math.sin(k * 9) * 0.15 + Math.sin(k * 23) * 0.1)
    // a bare bulb over the height marks
    sceneLights.push(0.6, 2.3, -158.9, 5, 1, 0.84, 0.6, 3.5 * smoothstep(3.3, 4.0, u) * (1 - smoothstep(5.6, 6, u)))
    setAnchor('p1.heights', W - 0.05, 1.9, -158.8)

    // the hands: our child's hand rises; a tiny hand takes the finger
    // THE HANDS (creator, 2026-12-09: the camera goes to the hands, not the hands to the
    // camera). The arms belong to the BODY, not the head: the shoulder hangs below-right of the
    // eyes and the hands meet low in front of the body, facing down the corridor (−z). The
    // camera turns down to find them (track keys 4.6–5.1), holds while the small hand rises and
    // grips, then lifts to the height marks as we walk on: the hands lead forward together and
    // leave the frame below. Turning the head never moves them.
    const cam = view.camera
    const showChild = u > 4.3 && u < 5.9
    child.root.visible = showChild
    brother.root.visible = showChild && u > 4.45
    if (cam && showChild) {
      const cp = cam.position
      mixPose(POSES.relaxed, POSES.point, smoothstep(4.4, 4.72, u), pose)
      child.setPose(pose)
      // the right shoulder, from the eyes: 17 cm right, 20 cm down (a nine-year-old)
      tmp.shoulder.set(cp.x + 0.17, cp.y - 0.2, cp.z - 0.02)
      // the hand drops from the side and reaches in front, low, toward the small one
      const reachIn = smoothstep(4.35, 4.7, u)
      // (far enough forward that the camera only tilts ~35° down: the cut ends of both arms
      // stay below the frame, so no arm ever floats)
      tmp.w.set(cp.x + 0.07, cp.y - 0.3 - (1 - reachIn) * 0.12, cp.z - 0.3 - reachIn * 0.08)
      tmp.pole.set(0.35, -1, 0.25)
      tmp.fingers.set(-0.08, -0.6, -0.8).normalize()
      tmp.palm.set(0.1, -1, 0.15).normalize()
      child.solveTip('index', tmp.w, { shoulder: tmp.shoulder, pole: tmp.pole, fingers: tmp.fingers, palm: tmp.palm })
      child.tip('index', tmp.tip)
      // the brother's hand rises from below (4.5 → 4.82), palm up, and closes round the finger
      const rise = smoothstep(4.5, 4.82, u)
      const grip = smoothstep(4.8, 5.05, u)
      mixPose(POSES.open, POSES.grip, grip, bpose)
      brother.setPose(bpose)
      tmp.up.set(0, 1, 0)
      tmp.bw.copy(tmp.tip).addScaledVector(tmp.fingers, -0.035).addScaledVector(tmp.up, -0.03 - (1 - grip) * 0.05 - (1 - rise) * 0.25)
      // the baby's shoulder hangs below the fingertip and a little to the left
      const reach = (brother.lengths.upper + brother.lengths.fore) * 0.92
      tmp.bs.copy(tmp.tip).addScaledVector(tmp.up, -reach).addScaledVector(tmp.fingers, 0.03)
      tmp.bs.x -= 0.07
      // and back toward us, so the arm's cut end is always under the bottom of the frame
      tmp.bs.z += 0.12
      tmp.pole.set(-0.4, -1, 0.3)
      brother.place({ shoulder: tmp.bs, wrist: tmp.bw, pole: tmp.pole, fingers: tmp.fingers, palm: tmp.up })
      setAnchor('p1.brother', tmp.bw.x, tmp.bw.y, tmp.bw.z)
      // the warmest light in the house, close to the hands
      const hp = tmp.tip
      sceneLights.push(hp.x + 0.25, hp.y + 0.45, hp.z + 0.35, 2.4, 1, 0.82, 0.62, 2.6 * smoothstep(4.3, 4.6, u))
    }
  })

  return (
    <SceneRoot range={r}>
      <primitive object={grandpa.root} />
      <primitive object={grandma.root} />
      {/* his stool */}
      <mesh material={stool} position={[GRANDPA_AT.x - 0.02, 0.22, GRANDPA_AT.z]} castShadow>
        <boxGeometry args={[0.42, 0.44, 0.42]} />
      </mesh>
      <mesh material={floor} rotation-x={-Math.PI / 2} position={[0, 0, z0 - len / 2]} receiveShadow>
        <planeGeometry args={[W * 2, len + 2]} />
      </mesh>
      <mesh material={wall} rotation-x={Math.PI / 2} position={[0, 2.6, z0 - len / 2]}>
        <planeGeometry args={[W * 2, len + 2]} />
      </mesh>
      {panes.map((pn, i) => (
        <group key={i}>
          <mesh material={pn.mat} position={[pn.side * W, 1.32, pn.z]} rotation-y={-pn.side * Math.PI / 2}>
            <planeGeometry args={[pn.w, PANE_H]} />
          </mesh>
          {[-1, 1].map((e) => (
            <mesh key={e} material={wood} position={[pn.side * (W - 0.02), 1.3, pn.z + e * (pn.w / 2)]}>
              <boxGeometry args={[0.12, 2.6, 0.12]} />
            </mesh>
          ))}
        </group>
      ))}
      {/* plain walls between and after the panes */}
      <mesh material={wall} position={[-W, 1.3, -159.4]} rotation-y={Math.PI / 2}>
        <planeGeometry args={[14, 2.6]} />
      </mesh>
      <mesh material={wall} position={[W, 1.3, -162.4]} rotation-y={-Math.PI / 2}>
        <planeGeometry args={[8, 2.6]} />
      </mesh>
      <mesh material={heightsMat} position={[W - 0.01, 1.3, -158.8]} rotation-y={-Math.PI / 2}>
        <planeGeometry args={[1.7, 2.55]} />
      </mesh>
      <primitive object={child.root} />
      <primitive object={brother.root} />
      <HouseDressing />
    </SceneRoot>
  )
}

export const houseSpec: SceneSpec = {
  id: 'p1.house',
  Component: House,
  camera: [
    { u: 0, pos: [0, 1.5, -132.9], at: [0, 1.9, -142.4] },
    { u: 1.0, pos: [0, 1.18, -141.2], at: [0, 1.1, -150.4] },
    { u: 1.9, pos: [0.1, 1.05, -144], at: [-1.6, 1.35, -145.9], tension: 0.3 },
    { u: 2.9, pos: [0, 1.05, -146.4], at: [1.6, 1.4, -148.2], tension: 0.3 },
    { u: 3.8, pos: [-0.1, 1.05, -150], at: [1.6, 1.15, -153.2] },
    // hold on the mother's pane while the eldest reaches her
    { u: 4.15, pos: [-0.12, 1.05, -151.4], at: [1.6, 1.0, -153.4] },
    // pan down to the hands (the camera finds them), hold while the small hand grips…
    { u: 4.6, pos: [-0.15, 1.05, -155], at: [-0.02, 0.74, -155.62], tension: 0.5 },
    { u: 5.1, pos: [-0.15, 1.05, -155.1], at: [-0.01, 0.72, -155.68], tension: 0.5 },
    // …then walk on, lifting the eyes to the height marks; the joined hands lead out below
    { u: 5.55, pos: [-0.2, 1.06, -156.3], at: [1.6, 1.55, -158.7], tension: 0.3 },
    { u: 6.0, pos: [0, 1.2, -160.9], at: [0, 1.32, -174.4] },
  ],
  look: [
    { u: 0, exposure: 0.15, saturation: 0.75, tint: [1.02, 0.97, 0.9], paint: 0.5, ink: 0.45, inkFar: 18, vignette: 0.7, lift: 0.035, liftTint: [0.11, 0.1, 0.09] },
    { u: 1.4, exposure: 0.35, saturation: 0.8 },
    { u: 5.4, exposure: 0.3 },
    { u: 6.0, exposure: -0.6, saturation: 0.6 },
  ],
  fog: { color: '#1c1813', near: 4, far: 20 },
}
