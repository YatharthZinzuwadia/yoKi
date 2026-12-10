// Soft smoke: camera-facing puffs of noise, one instanced draw. Steam off chai, dust kicked up in
// a fight, haze in a club, smoke over the battlefield. Positions are set per frame from pure
// arithmetic on time, so nothing is simulated and everything scrubs.
//
// USE: const s = makePuffs(40); each frame: s.begin(); s.puff(x, y, z, size, alpha, seed); s.end()

import { AdditiveBlending, Color, InstancedBufferAttribute, InstancedMesh, Matrix4, NormalBlending, PlaneGeometry, ShaderMaterial } from 'three'

export function makePuffs(max: number, o: { color?: string; additive?: boolean; order?: number } = {}) {
  const geo = new PlaneGeometry(2, 2)
  // per puff: alpha, noise seed
  const a = new InstancedBufferAttribute(new Float32Array(max * 2), 2)
  geo.setAttribute('aPuff', a)
  const mat = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: o.additive ? AdditiveBlending : NormalBlending,
    uniforms: { uCol: { value: new Color(o.color ?? '#8a8078') } },
    vertexShader: /* glsl */ `
      attribute vec2 aPuff; varying vec2 vP; varying vec2 vA; varying float vNear;
      void main(){
        vP = position.xy; vA = aPuff;
        // the instance matrix only carries a centre and a size; the quad always faces us
        vec4 c = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.0);
        float s = instanceMatrix[0].x;
        vNear = smoothstep(0.25, 1.4, -c.z); // fade out as it reaches the eye (no pop)
        gl_Position = projectionMatrix * (c + vec4(position.xy * s, 0.0, 0.0));
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uCol; varying vec2 vP; varying vec2 vA; varying float vNear;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.7, 78.2))) * 43758.5); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){
        float r = clamp(1.0 - dot(vP, vP), 0.0, 1.0);
        vec2 q = vP * 1.6 + vA.y * 17.0;
        float k = n(q) * 0.55 + n(q * 2.3) * 0.3 + n(q * 5.1) * 0.15;
        float d = r * r * smoothstep(0.18, 0.75, k + r * 0.25);
        gl_FragColor = vec4(uCol, d * vA.x * vNear);
      }`,
  })
  const mesh = new InstancedMesh(geo, mat, max)
  mesh.frustumCulled = false
  mesh.renderOrder = o.order ?? 5
  mesh.count = 0
  const m = new Matrix4()
  let n = 0
  return {
    mesh,
    color: mat.uniforms.uCol.value as Color,
    begin() { n = 0 },
    puff(x: number, y: number, z: number, size: number, alpha: number, seed = 0) {
      if (n >= max || alpha <= 0.004) return
      mesh.setMatrixAt(n, m.makeScale(size, size, size).setPosition(x, y, z))
      a.setXY(n++, alpha, seed)
    },
    /** A column rising from a point for ever: n puffs, each growing and fading over `life` seconds. */
    column(x: number, y: number, z: number, count: number, clock: number, o: { life?: number; rise?: number; size?: number; alpha?: number; drift?: number } = {}) {
      const { life = 3, rise = 1.2, size = 0.3, alpha = 0.25, drift = 0.2 } = o
      for (let i = 0; i < count; i++) {
        const t = clock / life + i / count, k = t % 1, s = i + Math.floor(t) * 1.37
        this.puff(x + Math.sin(s * 5 + k * 3) * drift * k, y + k * rise, z + Math.cos(s * 7 + k * 2) * drift * k, size * (0.35 + k), alpha * Math.sin(Math.PI * Math.min(1, k * 1.02)) , s)
      }
    },
    end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; a.needsUpdate = true },
  }
}
