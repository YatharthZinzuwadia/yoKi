// The Phase 01 prop kit (public/models/p1-props.glb, built by tools/blender/props_p1.py):
// door, almirah, shoe_rack, switchboard, clock, calendar, photo_frame, mandir, tube_light,
// basin, bucket, geyser, shelf, towel_rail, bulb_holder.
//
// The GLB's materials are plain PBR values. Here each one is swapped, BY NAME, for one of
// our painted materials, so the props are lit by the scene light pool, take triplanar wood
// grain, and get the same grade as the rest of the film. Glowing parts (bulb, tube, diya
// flame) become unlit materials that bloom. Materials are shared across every clone.

import { useLoader, type ThreeElements } from '@react-three/fiber'
import { useMemo } from 'react'
import { MeshBasicMaterial, type Material, type Mesh, type MeshStandardMaterial, type Object3D } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { painted, triSet, type PaintedParams } from '../materials/painted'

const URL_PROPS = '/models/p1-props.glb'

/** Start loading the kit while the loader is up. */
export const preloadProps = () => useLoader.preload(GLTFLoader, URL_PROPS)

/** Per material name: what to use instead (painted params, or 'glow' for emissive parts). */
const LOOK: Record<string, PaintedParams | 'glow'> = {
  // teak and dark wood: real wood grain, triplanar so no UVs are needed
  wood_dark: { color: '#6b4a34', roughness: 0.55, tri: { set: triSet('wood049'), scale: 2.2, normal: 0.6, rough: 0.4 } },
  wood_light: { color: '#a77a55', roughness: 0.6, tri: { set: triSet('wood049'), scale: 1.6, normal: 0.6, rough: 0.4 } },
  // Godrej grey enamel: a little worn (detail noise darkens the crevices)
  steel_paint: { color: '#6f7671', roughness: 0.42, metalness: 0.25, detail: [0.15, 18, 0.2, 0.08] },
  chrome: { color: '#c9ccd0', roughness: 0.18, metalness: 0.7, rim: [0.8, 0.85, 0.9, 0.35] },
  brass: { color: '#a8823a', roughness: 0.32, metalness: 0.7 },
  plastic_white: { color: '#d4cdbd', roughness: 0.42, detail: [0.05, 30, 0.15, 0.06] },
  ceramic: { color: '#e4e1d8', roughness: 0.12 },
  plastic_blue: { color: '#23458f', roughness: 0.38 },
  plastic_red: { color: '#8c1d14', roughness: 0.38 },
  paper: { color: '#d6cbb3', roughness: 0.92, detail: [0.05, 40, 0.1, 0.12] },
  photo: { color: '#5c4c3f', roughness: 0.45 },
  clay: { color: '#7d3d1e', roughness: 0.88, detail: [0.2, 60, 0.25, 0.1] },
  towel: { color: '#3d5368', roughness: 0.98, detail: [0.3, 120, 0.2, 0.1] },
  rubber: { color: '#141414', roughness: 0.75 },
  leather: { color: '#2b1a12', roughness: 0.45 },
  glass: { color: '#a5b6b2', roughness: 0.05, transparent: true, opacity: 0.35 },
  marigold: { color: '#d06a0c', roughness: 0.8, detail: [0.3, 200, 0.3, 0.15] },
  soap: { color: '#b4784f', roughness: 0.35 },
  paint_cream: { color: '#8c7d64', roughness: 0.85 },
  bulb: 'glow',
  flame: 'glow',
}
// glow colours (unlit, above 1.0 so bloom picks them up)
const GLOW: Record<string, string> = { bulb: '#fff2d6', flame: '#ffa040' }

const cache = new Map<string, Material>()
/** The film material for a GLB material name (created once, shared). */
function filmMaterial(src: MeshStandardMaterial): Material {
  const name = src.name
  let m = cache.get(name)
  if (!m) {
    const look = LOOK[name]
    if (look === 'glow') {
      const b = new MeshBasicMaterial({ color: GLOW[name] ?? '#ffffff', toneMapped: false })
      b.color.multiplyScalar(2.2)
      m = b
    } else m = painted(look ?? { color: src.color.clone(), roughness: src.roughness, metalness: src.metalness })
    cache.set(name, m)
  }
  return m
}

/** Returns a function that clones a prop by name, with film materials and shadows on. */
export function useProps() {
  const kit = useLoader(GLTFLoader, URL_PROPS).scene
  return useMemo(
    () => (name: string): Object3D => {
      const src = kit.getObjectByName(name)
      if (!src) throw new Error(`prop kit: no prop named ${name}`)
      const ob = src.clone(true)
      ob.position.set(0, 0, 0)
      ob.traverse((o) => {
        const mesh = o as Mesh
        if (!mesh.isMesh) return
        mesh.material = filmMaterial(mesh.material as MeshStandardMaterial)
        // glowing parts neither cast nor take shadows
        const glow = LOOK[(mesh.material as Material).name] === 'glow' || (mesh.material as MeshBasicMaterial).isMeshBasicMaterial
        mesh.castShadow = !glow
        mesh.receiveShadow = !glow
      })
      return ob
    },
    [kit],
  )
}

/** One prop placed in a scene: <Prop name="door" position={[…]} rotation-y={…} />. */
export function Prop({ name, ...rest }: { name: string } & ThreeElements['group']) {
  const make = useProps()
  const ob = useMemo(() => make(name), [make, name])
  return (
    <group {...rest}>
      <primitive object={ob} />
    </group>
  )
}
