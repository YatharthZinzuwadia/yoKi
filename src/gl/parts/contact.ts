// Contact shadows: soft dark pools where bodies touch or near the floor. One instanced draw for
// a whole crowd. Without them people look pasted on; the pooled point lights cast no shadows.
//
// USE: const c = makeContacts(64); each frame: c.begin(); c.body(fig, floorY); c.end()

import { DoubleSide, InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, ShaderMaterial, Vector3 } from 'three'
import type { Figure } from './figure'

/** [bone, pool radius in metres, darkness, height at which the pool has faded out] */
const SPOTS = [
  ['foot_l', 0.2, 0.7, 0.4], ['foot_r', 0.2, 0.7, 0.4],
  ['hand_l', 0.14, 0.6, 0.3], ['hand_r', 0.14, 0.6, 0.3],
  ['pelvis', 0.55, 0.6, 1.5],
] as const

export function makeContacts(max: number) {
  const geo = new PlaneGeometry(2, 2)
  geo.rotateX(-Math.PI / 2)
  const dark = new InstancedBufferAttribute(new Float32Array(max), 1)
  geo.setAttribute('aDark', dark)
  const mat = new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: /* glsl */ `attribute float aDark; varying vec2 vP; varying float vD; void main(){ vP = position.xz; vD = aDark; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `varying vec2 vP; varying float vD; void main(){ float f = clamp(1.0 - dot(vP, vP), 0.0, 1.0); gl_FragColor = vec4(0.0, 0.0, 0.0, vD * f * f); }`,
  })
  const mesh = new InstancedMesh(geo, mat, max)
  mesh.frustumCulled = false
  mesh.count = 0
  const m = new Matrix4(), p = new Vector3()
  let n = 0
  /** One pool by hand (props). */
  const spot = (x: number, y: number, z: number, r: number, k: number) => {
    if (n >= max || k <= 0.01) return
    // each a hair higher than the last, so overlapping pools never z-fight
    mesh.setMatrixAt(n, m.makeScale(r, 1, r).setPosition(x, y + 0.008 + n * 0.00005, z))
    dark.setX(n++, k)
  }
  return {
    mesh, spot,
    begin() { n = 0 },
    /** The pools under one posed person; `floor` is the height they stand on. */
    body(fig: Figure, floor: number, k = 1) {
      for (const [bone, r, d, top] of SPOTS) {
        fig.bonePos(bone, p)
        // wider and fainter with height, like a real penumbra
        const h = Math.max(0, p.y - floor) / top
        if (h < 1) spot(p.x, floor, p.z, r * (0.8 + 0.6 * h), k * d * (1 - h) )
      }
    },
    end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; dark.needsUpdate = true },
  }
}
