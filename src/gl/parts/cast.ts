// THE CAST — clothed, textured people whose faces act (models: tools/cast/make_cast.py).
//
// HOW IT FITS TOGETHER
//  • Every person is one GLB on the same skeleton as the old mannequin, so `buildFigure`, the
//    pose library and every mocap clip work on them unchanged. `useCast(name)` returns a Figure
//    plus `face(expression, amount)`.
//  • The GLB has no textures: each mesh carries a material NAME (skin, hair, top, sari…). `LOOK`
//    below says what each name is made of, and `WHO` dyes it per person. Textures are shared.
//  • Expressions are morph targets present on the skin, brows, lashes, eyes and teeth alike;
//    `face()` drives all of them together. Blinking runs by itself.

import { useLoader } from '@react-three/fiber'
import { useMemo } from 'react'
import {
  CanvasTexture, Color, DoubleSide, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector2, type Material, type Mesh, type Object3D, type SkinnedMesh, type Texture,
} from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { film } from '../../engine/director'
import { painted, type PaintedMaterial, type PaintedParams } from '../materials/painted'
import { buildFigure, type Figure } from './figure'

export type CastName = keyof typeof WHO
export type Expression = 'shout' | 'smile' | 'sad' | 'anger' | 'shut'

// ── textures (shared, loaded once) ────────────────────────────────────────────────────────
const tex = new Map<string, Texture>()
const loader = new TextureLoader()
/** A texture from /textures/cast (glTF UV convention: not flipped). */
function castTex(name: string, srgb = true): Texture {
  const key = name + srgb
  let t = tex.get(key)
  if (!t) {
    t = loader.load(`${import.meta.env.BASE_URL}textures/cast/${name}.webp`)
    t.flipY = false
    t.wrapS = t.wrapT = RepeatWrapping
    t.anisotropy = 8
    if (srgb) t.colorSpace = SRGBColorSpace
    tex.set(key, t)
  }
  return t
}

// ── what each person wears ────────────────────────────────────────────────────────────────
/** One garment or body part: a colour over an optional texture. */
interface Dye extends Omit<PaintedParams, 'map' | 'normalMap'> {
  map?: string
  normalMap?: string
  /** A drawn texture instead of a file, made on first use. */
  tex?: () => Texture
  /** Multiplies the dye (the grey cloth textures average 0.62, so they would darken it). */
  bright?: number
  /** Repeats of `tex` per UV unit. */
  repeat?: number
}
interface Person {
  skin: string
  hair?: [texture: string, colour: string]
  brow?: string
  lash?: string
  /** Overrides or extra material names for this person. */
  wear?: Record<string, Dye>
  /** Overall scale of the GLB (1 = as modelled, real metres). */
  scale?: number
}

/** A dyed MakeHuman suit: grey cloth texture + its folds. */
const suit = (name: string, top: string, bottom: string): Record<string, Dye> => ({
  top: { map: name, normalMap: name + '_n', color: top, roughness: 0.88, spec: 0.25, bright: 1.6 },
  bottom: { map: name, normalMap: name + '_n', color: bottom, roughness: 0.92, spec: 0.2, bright: 1.6 },
})

/** Woven cloth drawn on a canvas: ground colour, small motifs and a zari border. */
const weaves = new Map<string, Texture>()
function weave(kind: 'sari' | 'pallu' | 'net' | 'tee', ground: string, zari: string): Texture {
  const key = kind + ground + zari
  let t = weaves.get(key)
  if (t) return t
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const g = c.getContext('2d')!
  if (kind === 'net') {
    // fishnet: diagonal threads on nothing (cut out with alpha)
    g.strokeStyle = ground
    g.lineWidth = 13
    for (let i = -1; i < 3; i++) {
      g.beginPath(); g.moveTo(i * 256, 0); g.lineTo(i * 256 + 512, 512); g.moveTo(i * 256 + 256, 0); g.lineTo(i * 256 - 256, 512); g.stroke()
    }
  } else {
    g.fillStyle = ground
    g.fillRect(0, 0, 512, 512)
    g.fillStyle = zari
    // buttis: little four-petal motifs, offset row by row
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const cx = x * 64 + (y % 2 ? 32 : 0) + 16, cy = y * 64 + 24
      for (const [dx, dy] of [[0, -5], [0, 5], [-5, 0], [5, 0]]) { g.beginPath(); g.arc(cx + dx, cy + dy, 3.2, 0, 7); g.fill() }
    }
    // border: at the hem for the skirt (v = metres above the floor), along both edges for the pallu
    const band = (x: number, y: number, w: number, h: number) => {
      g.fillStyle = zari; g.fillRect(x, y, w, h)
      g.fillStyle = ground
      const n = Math.round(Math.max(w, h) / 16)
      for (let i = 0; i < n; i++) { g.beginPath(); g.arc(w > h ? x + i * 16 + 8 : x + w / 2, w > h ? y + h / 2 : y + i * 16 + 8, 4.5, 0, 7); g.fill() }
    }
    if (kind === 'sari') band(0, 456, 512, 26)
    else { band(0, 0, 44, 512); band(468, 0, 44, 512) }
  }
  t = new CanvasTexture(c)
  t.flipY = false
  t.wrapS = t.wrapT = RepeatWrapping
  t.anisotropy = 8
  t.colorSpace = SRGBColorSpace
  weaves.set(key, t)
  return t
}
/** A sari set: blouse, draped skirt and pallu in one ground colour with a zari (gold thread) border. */
const sari = (ground: string, zari: string, blouse: string): Record<string, Dye> => ({
  blouse: { color: blouse, roughness: 0.8, spec: 0.3, detail: [0.05, 260, 0.1, 0.05] },
  sari: { tex: () => weave('sari', ground, zari), roughness: 0.6, spec: 0.5, detail: [0.04, 160, 0.08, 0.05] },
  pallu: { tex: () => weave('pallu', ground, zari), roughness: 0.6, spec: 0.5, detail: [0.04, 160, 0.08, 0.05] },
})
/** Plain knitted or woven cloth without a texture. */
const plain = (color: string, rough = 0.92): Dye => ({ color, roughness: rough, spec: 0.22, detail: [0.1, 190, 0.14, 0.08] })

export const WHO = {
  mother: { skin: 'skin_woman', hair: ['long01', '#1a100c'], brow: 'eyebrow009', lash: 'eyelashes02', wear: { ...sari('#a8243c', '#d8a648', '#5c1026'), bangle: { color: '#9c1226', roughness: 0.15 } } },
  father: { skin: 'skin_man', hair: ['short04', '#100c0a'], brow: 'eyebrow006', wear: suit('male_casualsuit03', '#d8cfb8', '#4a4038') },
  grandmother: { skin: 'skin_oldwoman', hair: ['long01', '#b8b2a8'], brow: 'eyebrow001', wear: sari('#d8d2c2', '#7a8a5a', '#c8c0ac') },
  grandfather: { skin: 'skin_oldman', hair: ['short01', '#c8c4bc'], brow: 'eyebrow006', wear: { top: plain('#e6e0d2'), bottom: plain('#ded8ca') } },
  yoki: { skin: 'skin_man', hair: ['short02', '#120d0a'], brow: 'eyebrow006', wear: suit('male_casualsuit06', '#1c1a1c', '#24262c') },
  dharmesh: { skin: 'skin_man2', hair: ['short02', '#140e0a'], wear: suit('male_casualsuit02', '#b8b0a4', '#1c1c20') },
  man_shirt: { skin: 'skin_man2', hair: ['short01', '#100c0a'], brow: 'eyebrow006', wear: suit('male_casualsuit01', '#e4e0d8', '#2c2e36') },
  man_jacket: { skin: 'skin_man', hair: ['short04', '#100c0a'], wear: suit('male_casualsuit05', '#4c4a3c', '#34465c') },
  kshitij: { skin: 'skin_man', hair: ['afro01', '#150f0b'], brow: 'eyebrow006', wear: suit('male_casualsuit04', '#8a9a3c', '#3a4658') },
  sukki: { skin: 'skin_woman', hair: ['long01', '#140d0a'], brow: 'eyebrow009', lash: 'eyelashes02', wear: { top: plain('#8a7a68'), bottom: plain('#16161a', 0.7) } },
  panditaein: { skin: 'skin_woman', hair: ['bob02', '#20130d'], brow: 'eyebrow009', lash: 'eyelashes02', wear: { top: plain('#e8b8a4') } },
  shivi: {
    skin: 'skin_woman', hair: ['long01', '#140d0c'], brow: 'eyebrow009', lash: 'eyelashes03',
    wear: {
      bra: plain('#0c0a0c', 0.6), shorts: plain('#101014', 0.6),
      top: { color: '#0e0c0e', roughness: 0.35, spec: 0.8, detail: [0.06, 60, 0.1, 0.04] },
      skirt: { color: '#120e10', roughness: 0.32, spec: 0.9, detail: [0.06, 60, 0.1, 0.04] },
      net: { tex: () => weave('net', '#0a080a', ''), repeat: 26, alphaTest: 0.4, roughness: 0.8, spec: 0.2 },
      sheer: { color: '#1a1216', transparent: true, opacity: 0.34, depthWrite: false, roughness: 0.5, spec: 0.5 },
    },
  },
  her: { skin: 'skin_woman', hair: ['long01', '#2a1810'], brow: 'eyebrow009', lash: 'eyelashes02', wear: { dress: { color: '#efe2cc', roughness: 0.7, spec: 0.3, rim: [1, 0.9, 0.7, 0.5] } } },
} satisfies Record<string, Person>

/** Parts every person has. */
const COMMON: Record<string, Dye> = {
  teeth: { map: 'teeth', color: '#b8ac98', roughness: 0.3, spec: 0.5 },
  gold: { color: '#d9a441', metalness: 0.4, roughness: 0.28, spec: [2.4, 1.6, 0.6] },
  steel: { color: '#9a9ea4', metalness: 0.4, roughness: 0.22, spec: [2.2, 2.2, 2.3] },
  bindi: { color: '#a30d1c', roughness: 0.5 },
  bangle: { color: '#1f7a4c', roughness: 0.15 },
  nail: { color: '#7a0c1c', roughness: 0.12 },
  shoes: { roughness: 0.6, spec: 0.5 },
}
/** Which shoe texture each person's `shoes` mesh uses (tools/cast/cast.json). */
const SHOES: Partial<Record<string, string>> = {
  yoki: 'shoes05', dharmesh: 'shoes06', man_shirt: 'shoes04', man_jacket: 'shoes02', kshitij: 'shoes05', sukki: 'shoes05', shivi: 'shoes03',
}

const mats = new Map<string, PaintedMaterial>()
/** Build (once) the film material for one person's material name. `variant` re-dyes extras. */
function material(who: string, name: string, dye: Record<string, string> | undefined, colours: boolean): Material {
  const key = `${who}:${name}:${dye?.[name] ?? ''}`
  let m = mats.get(key)
  if (m) return m
  const p = WHO[who as CastName] as Person
  if (name === 'skin') {
    // the red rim is light bleeding through thin skin at grazing angles
    m = painted({ map: castTex(p.skin), vertexColors: true, roughness: 0.56, rim: [1, 0.42, 0.28, 0.22], spec: 0.5, detail: [0.02, 420, 0.06, 0.05] })
  } else if (name === 'eye') {
    m = painted({ map: castTex('eye'), roughness: 0.08 })
  } else if (name === 'hair') {
    // strands are cut out with alpha; alphaHash-free so it stays stable under the paint filter
    m = painted({ map: castTex(p.hair?.[0] ?? 'short04'), color: p.hair?.[1] ?? '#1a1411', roughness: 0.68, alphaTest: 0.42, side: DoubleSide, rim: [0.8, 0.7, 0.6, 0.08], spec: 0.22, vertexColors: colours })
    m.color.multiplyScalar(2)
    // the strand texture doubles as relief, so the shine breaks into strands instead of a helmet
    m.bumpMap = m.map
    m.bumpScale = 1.2
  } else if (name === 'brow' || name === 'lash') {
    m = painted({ map: castTex((name === 'brow' ? p.brow : p.lash) ?? (name === 'brow' ? 'eyebrow001' : 'eyelashes01')), color: '#120c0a', transparent: true, depthWrite: false, side: DoubleSide, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1 })
  } else {
    const { map, normalMap, tex: drawn, repeat, bright = 1, ...rest } = p.wear?.[name] ?? COMMON[name] ?? ({ color: '#777777', roughness: 0.9 } as Dye)
    m = painted({ side: DoubleSide, ...rest })
    if (map) m.map = castTex(map)
    if (name === 'shoes' && SHOES[who]) m.map = castTex(SHOES[who]!)
    if (drawn) {
      m.map = drawn()
      if (repeat) m.map.repeat.setScalar(repeat)
    }
    if (normalMap) {
      m.normalMap = castTex(normalMap, false)
      m.normalScale = new Vector2(1.1, 1.1)
    }
    if (dye?.[name]) m.color = new Color(dye[name])
    m.color.multiplyScalar(bright)
  }
  mats.set(key, m)
  return m
}

const WOMEN = new Set<string>(['mother', 'grandmother', 'sukki', 'panditaein', 'shivi', 'her'])

// ── building people ───────────────────────────────────────────────────────────────────────
const url = (n: string) => `${import.meta.env.BASE_URL}models/cast/${n}.glb`
/** The GLBs are meshopt-compressed (tools/cast/pack.mjs). */
const withMeshopt = (l: GLTFLoader) => void l.setMeshoptDecoder(MeshoptDecoder)
/** Start loading people while the loader is up (call at module level in a scene). */
export const preloadCast = (names: CastName[]) => names.forEach((n) => useLoader.preload(GLTFLoader, url(n), withMeshopt))

export interface CastFigure extends Figure {
  /** Set an expression's strength 0..1 (they mix). */
  face(e: Expression, k: number): void
  /** Multiply the eyelids' own blinking (0 = a stare; corpses, the king). */
  blink: number
  /** The meshes by material name (to hide a garment, bloody a shirt…). */
  parts: Record<string, Mesh>
}

export interface CastOpts {
  scale?: number
  /** Extra head scale (children). */
  head?: number
  /** Re-dye garments for this copy: { sari: '#2a6', blouse: '#153' }. */
  dye?: Record<string, string>
  /** Replace every material (shadows on glass, silhouettes). */
  material?: Material
  /** Deterministic blink phase. */
  seed?: number
}

/** Clone one person out of a loaded GLB scene. */
export function buildCast(src: Object3D, who: CastName, o: CastOpts = {}): CastFigure {
  const fig = buildFigure(src, { scale: (o.scale ?? 1) * ((WHO[who] as Person).scale ?? 1), head: o.head }) as CastFigure
  const acting: { mesh: SkinnedMesh; dict: Record<string, number> }[] = []
  fig.parts = {}
  // MakeHuman's collarbones are long, which reads as shoulder pads once the arms hang: bring the
  // shoulder joints in a little (women more)
  const inward = WOMEN.has(who) ? 0.86 : 0.93
  for (const s of ['l', 'r']) fig.root.getObjectByName(`upperarm_${s}`)?.position.multiplyScalar(inward)
  fig.root.traverse((ob) => {
    const mesh = ob as SkinnedMesh
    if (!mesh.isMesh) return
    const name = (mesh.material as Material).name
    fig.parts[name] = mesh
    mesh.material = o.material ?? material(who, name, o.dye, !!mesh.geometry.attributes.color)
    mesh.castShadow = name !== 'lash' && name !== 'brow'
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    if (name === 'brow' || name === 'lash') mesh.renderOrder = 1
    if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
      // each clone needs its own influences or everyone would pull the same face
      mesh.morphTargetInfluences = [...mesh.morphTargetInfluences]
      acting.push({ mesh, dict: mesh.morphTargetDictionary })
    }
  })
  const state: Record<string, number> = {}
  const write = (e: string, k: number) => {
    for (const { mesh, dict } of acting) if (dict[e] !== undefined) mesh.morphTargetInfluences![dict[e]] = k
  }
  fig.blink = 1
  fig.face = (e, k) => {
    state[e] = k
    write(e, k)
  }
  // blink: a 160 ms dip every 2.5–5 s, run from the pose call so scenes need not think of it
  const seed = o.seed ?? Math.random() * 50
  const pose = fig.poseM
  fig.poseM = (...a) => {
    pose(...a)
    const t = film.clock + seed
    const period = 3.4 + Math.sin(seed * 7) * 0.9
    const k = (t % period) / 0.16
    const lid = k < 1 ? Math.sin(k * Math.PI) * fig.blink : 0
    write('shut', Math.max(state.shut ?? 0, lid))
  }
  return fig
}

/** Load and build one person (suspends while the GLB loads). */
export function useCast(who: CastName, o: CastOpts = {}): CastFigure {
  const src = useLoader(GLTFLoader, url(who), withMeshopt).scene
  // opts are literals per call site
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => buildCast(src, who, o), [src, who])
}

/** Load several people at once and get a builder (crowds: many copies of a few people). */
export function useCastBuilder(names: CastName[]) {
  const srcs = useLoader(GLTFLoader, names.map(url), withMeshopt)
  return useMemo(() => (who: CastName, o: CastOpts = {}) => buildCast(srcs[names.indexOf(who)].scene, who, o), [srcs])
}
