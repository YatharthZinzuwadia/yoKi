// Volumetric-looking light: an open cone drawn additively, bright where we look across it and
// fading at its rim and its foot, so it never shows a hard edge. Set `.material.uniforms.uK`
// for its strength (0 hides it); the apex is the mesh's origin and it points down −y.

import { AdditiveBlending, Color, ConeGeometry, DoubleSide, Mesh, ShaderMaterial } from 'three'

/** A light cone whose edges and foot fade out (no hard silhouette). */
export function beamCone(color: string, h: number, r: number) {
  const geo = new ConeGeometry(r, h, 48, 1, true)
  geo.translate(0, -h / 2, 0)
  const m = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, toneMapped: false,
    uniforms: { uColor: { value: new Color(color) }, uK: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `uniform vec3 uColor; uniform float uK; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ float f = clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0); gl_FragColor = vec4(uColor * uK * f * f * f * smoothstep(0.02, 0.75, vUv.y) * (0.3 + 0.7 * vUv.y), 1.0); }`,
  })
  return new Mesh(geo, m)
}

