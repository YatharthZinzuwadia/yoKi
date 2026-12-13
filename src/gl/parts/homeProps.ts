// Props of an Ahmedabad home, early 2000s (P1-21): the ghodiyu, the CRT television, a bed, a
// steel thali, toys. Everything is built from lathes, boxes and tubes at load; each builder
// returns a ready group plus the handles a scene animates.

import {
  BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, CircleGeometry, CylinderGeometry, DoubleSide, Group, LatheGeometry, Mesh, MeshBasicMaterial, PlaneGeometry,
  RepeatWrapping, ShaderMaterial, SphereGeometry, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector2, Vector3, type Material,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { rng } from '../../engine/math'
import { painted, triSet } from '../materials/painted'

/** Add a mesh to a group at a position (shadows on). */
function put(g: Group, geo: BufferGeometry, mat: Material, x = 0, y = 0, z = 0) {
  const m = new Mesh(geo, mat)
  m.position.set(x, y, z)
  m.castShadow = m.receiveShadow = true
  g.add(m)
  return m
}

const brass = () => painted({ color: '#b98a35', roughness: 0.28, metalness: 0.4, spec: [2.4, 1.6, 0.7] })
const steel = () => painted({ color: '#a9adb0', roughness: 0.2, metalness: 0.4, spec: [2, 2.05, 2.1] })
const teak = (color = '#6a3d22') => painted({ color, roughness: 0.42, tri: { set: triSet('wood049'), scale: 2.4, normal: 0.5, rough: 0.4 } })

/** A turned wooden post with lacquer bands: the profile every ghodiyu leg and bed post shares. */
function turnedPost(len: number, r: number) {
  const pts: Vector2[] = []
  for (let i = 0; i <= 60; i++) {
    const t = i / 60
    // beads and coves: a slow swell, with three sharp rings
    let k = 0.78 + 0.2 * Math.sin(t * Math.PI * 3)
    for (const c of [0.14, 0.5, 0.86]) k += 0.42 * Math.exp(-(((t - c) / 0.018) ** 2))
    pts.push(new Vector2(r * k, t * len))
  }
  return new LatheGeometry(pts, 20)
}

/** Tie-dyed cotton (bandhani): rings of small undyed dots on deep red, yellow at their hearts. */
function bandhani() {
  const c = document.createElement('canvas')
  c.width = c.height = 1024
  const g = c.getContext('2d')!, r = rng(31)
  g.fillStyle = '#7d1a20'
  g.fillRect(0, 0, 1024, 1024)
  // uneven dye
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '150,40,36' : '70,10,18'},0.05)`; g.beginPath(); g.arc(r() * 1024, r() * 1024, 20 + r() * 70, 0, 7); g.fill() }
  const dot = (x: number, y: number, s: number, col: string) => {
    g.fillStyle = col
    g.beginPath(); g.arc(x + (r() - 0.5) * 2, y + (r() - 0.5) * 2, s * (0.8 + r() * 0.4), 0, 7); g.fill()
    g.fillStyle = '#7d1a20'
    g.beginPath(); g.arc(x, y, s * 0.35, 0, 7); g.fill()
  }
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const x = 128 + i * 256, y = 128 + j * 256
    for (const [n, R, col] of [[6, 22, '#e2a62e'], [14, 48, '#ead9b4'], [24, 80, '#ead9b4']] as const) for (let k = 0; k < n; k++) dot(x + Math.cos((k / n) * 6.283) * R, y + Math.sin((k / n) * 6.283) * R, 5, col)
    for (let k = -3; k <= 3; k++) { dot(x + 128, y + k * 22, 4, '#e2a62e'); dot(x + k * 22, y + 128, 4, '#e2a62e') }
  }
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.wrapS = t.wrapT = RepeatWrapping
  t.anisotropy = 8
  return t
}

/**
 * The ghodiyu: a stand of turned teak with red and green lacquer bands, and a cloth hammock hung
 * from its bar on ropes threaded with brass bells. `swing` turns about the bar (local x axis).
 * Origin: on the floor under the bar. The child's feet point to −z.
 */
export function buildGhodiyu() {
  const root = new Group(), swing = new Group()
  const BAR = 1.74
  const wood = teak(), red = painted({ color: '#a3201c', roughness: 0.22 }), green = painted({ color: '#1e6b46', roughness: 0.22 }), gold = brass()
  for (const sx of [-1, 1]) {
    // the foot: a long rail on the floor, so one post per end is enough (and the view stays open)
    put(root, new RoundedBoxGeometry(0.09, 0.07, 1.1, 3, 0.02), wood, sx * 0.9, 0.035, 0)
    {
      const foot = new Vector3(sx * 0.9, 0.06, 0), top = new Vector3(sx * 0.84, BAR, 0)
      const dir = top.clone().sub(foot)
      const leg = put(root, turnedPost(dir.length(), 0.032), wood, foot.x, foot.y, foot.z)
      leg.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), dir.clone().normalize())
      for (const [t, m] of [[0.3, red], [0.34, green], [0.66, green], [0.7, red]] as const) {
        const band = put(root, new CylinderGeometry(0.036, 0.036, 0.035, 18), m, foot.x + dir.x * t, dir.y * t, foot.z + dir.z * t)
        band.quaternion.copy(leg.quaternion)
      }
    }
    put(root, new SphereGeometry(0.05, 18, 12), red, sx * 0.86, BAR, 0)
  }
  const bar = put(root, turnedPost(1.72, 0.03), wood, 0.86, BAR, 0)
  bar.rotation.z = Math.PI / 2

  swing.position.y = BAR
  root.add(swing)
  // the hammock: a sheet sagging between four corners (a warm printed cotton)
  const N = 26, M = 30, pos: number[] = [], uv: number[] = [], idx: number[] = []
  for (let j = 0; j <= M; j++)
    for (let i = 0; i <= N; i++) {
      const x = (i / N - 0.5) * 2, z = j / M
      const wide = 0.3 + 0.05 * Math.sin(z * Math.PI)
      const sag = 0.2 * Math.sin(Math.PI * (0.12 + 0.76 * z))
      // gathered folds run lengthwise and die toward the middle
      const fold = 0.008 * Math.sin(i * 1.9) * Math.abs(z - 0.5) * 2
      pos.push(x * wide, 0.68 - BAR - sag * (1 - x * x * 0.92) + fold, -0.78 + z * 1.16)
      uv.push(i / N, z * 2)
    }
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; idx.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2) }
  const cloth = new BufferGeometry()
  cloth.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  cloth.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  cloth.setIndex(idx)
  cloth.computeVertexNormals()
  put(swing, cloth, painted({ map: bandhani(), roughness: 0.95, side: DoubleSide, spec: 0.15, detail: [0.05, 220, 0.1, 0.08] }))
  // a red border rolled along both long edges
  for (const sx of [-1, 1]) {
    const edge = new CatmullRomCurve3(Array.from({ length: 9 }, (_, k) => { const z = k / 8; return new Vector3(sx * (0.3 + 0.05 * Math.sin(z * Math.PI)), 0.685 - BAR - 0.016 * Math.sin(z * Math.PI), -0.78 + z * 1.16) }))
    put(swing, new TubeGeometry(edge, 40, 0.012, 8), painted({ color: '#8a1a22', roughness: 0.9, spec: 0.2 }))
  }
  // ropes from the corners to the bar, with bells on the front pair
  const rope = painted({ color: '#b09a72', roughness: 1, spec: 0.1, detail: [0.5, 300, 0.4, 0.1] })
  const bells: Mesh[] = []
  const bellGeo = new LatheGeometry([[0, 0.02], [0.006, 0.019], [0.009, 0.012], [0.011, 0.004], [0.016, 0], [0.0145, -0.001]].map(([x, y]) => new Vector2(x, y)), 14)
  for (const sx of [-1, 1])
    for (const [z, front] of [[-0.78, true], [0.38, false]] as const) {
      const a = new Vector3(sx * 0.3, 0.69 - BAR, z), b = new Vector3(sx * 0.42, 0, 0)
      put(swing, new TubeGeometry(new CatmullRomCurve3([a, a.clone().lerp(b, 0.5), b]), 8, 0.006, 6), rope)
      if (front) for (let k = 1; k <= 4; k++) bells.push(put(swing, bellGeo, gold, a.x + (b.x - a.x) * k * 0.17, a.y + (b.y - a.y) * k * 0.17 - 0.02, a.z + (b.z - a.z) * k * 0.17))
    }
  // and a hanging string of them over the child's chest: what the hand reaches for
  for (const [x, l] of [[-0.12, 0.42], [0, 0.5], [0.12, 0.44]] as const) {
    put(swing, new CylinderGeometry(0.0015, 0.0015, l, 5), rope, x, -l / 2, -0.02 - 0.3 * 0).position.z = -0.02
    const b = put(swing, bellGeo, gold, x, -l - 0.03, -0.02)
    b.scale.setScalar(1.7)
    bells.push(b)
  }
  return { root, swing, bells, BAR }
}

/** CRT picture: an original cartoon and an original serial, scanlines, switch-on and collapse. */
export function crtMaterial() {
  return new ShaderMaterial({
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      /** 0 = off, 0–0.4 a bright line grows, 0.4–1 it opens into a picture. */
      uOn: { value: 0 },
      /** The collapse's last dot (0..1). */
      uDot: { value: 0 },
      /** 0 = cartoon, 1 = the family serial. */
      uShow: { value: 0 },
      uGain: { value: 1 },
    },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uOn, uDot, uShow, uGain;
      varying vec2 vUv;
      float disc(vec2 p, vec2 c, float r) { return smoothstep(r + 0.008, r - 0.008, length(p - c)); }
      // a round hero chasing a ball over rolling hills
      vec3 cartoon(vec2 p) {
        float t = uTime;
        vec3 c = mix(vec3(0.95, 0.8, 0.45), vec3(0.25, 0.6, 0.95), smoothstep(-0.2, 0.8, p.y));
        c = mix(c, vec3(1.0, 0.95, 0.5), disc(p, vec2(0.75, 0.55), 0.16));
        float h1 = -0.15 + 0.16 * sin(p.x * 3.0 + t * 0.5);
        c = mix(c, vec3(0.2, 0.55, 0.3), smoothstep(0.01, -0.01, p.y - h1));
        float h2 = -0.42 + 0.08 * sin(p.x * 5.0 + t * 1.6);
        c = mix(c, vec3(0.42, 0.75, 0.25), smoothstep(0.01, -0.01, p.y - h2));
        float hop = abs(sin(t * 5.0));
        vec2 b = vec2(-0.25 + 0.1 * sin(t), -0.2 + hop * 0.16);
        c = mix(c, vec3(0.9, 0.25, 0.15), disc(p, b, 0.17));
        c = mix(c, vec3(1.0), disc(p, b + vec2(0.05, 0.05), 0.05));
        c = mix(c, vec3(0.05), disc(p, b + vec2(0.07, 0.05), 0.024));
        c = mix(c, vec3(0.9, 0.25, 0.15), disc(p, b + vec2(-0.12, 0.15), 0.06) + disc(p, b + vec2(0.1, 0.17), 0.06));
        c = mix(c, vec3(1.0, 0.85, 0.2), disc(p, vec2(0.45 + 0.1 * sin(t * 1.3), -0.3 + 0.34 * abs(sin(t * 3.3))), 0.08));
        return c;
      }
      // two profiles, a red room, and the serial's three shock zooms
      vec3 serial(vec2 p) {
        float beat = fract(uTime * 0.5);
        float zoom = 1.0 - 0.18 * (step(0.6, beat) + step(0.72, beat) + step(0.84, beat)) * 0.8;
        p *= zoom;
        vec3 c = mix(vec3(0.42, 0.1, 0.08), vec3(0.85, 0.5, 0.2), smoothstep(0.9, -0.4, length(p - vec2(0.0, 0.3))));
        for (int i = 0; i < 2; i++) {
          float s = i == 0 ? -1.0 : 1.0;
          vec2 q = vec2(p.x * s - 0.48, p.y);
          float f = max(disc(q, vec2(0.0, 0.18), 0.24), smoothstep(0.01, -0.01, abs(q.x + 0.02) - 0.3 + (q.y + 0.1) * 0.2) * step(q.y, -0.08));
          c = mix(c, i == 0 ? vec3(0.2, 0.06, 0.12) : vec3(0.1, 0.1, 0.16), f);
          c = mix(c, vec3(0.8, 0.55, 0.4), disc(q, vec2(-0.05, 0.14), 0.17));
        }
        return c + step(0.6, beat) * step(beat, 0.64) * 0.6;
      }
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        // the tube bulges: bend the picture and darken its corners
        p *= 1.0 + 0.06 * dot(p, p);
        float open = clamp((uOn - 0.4) / 0.6, 0.0, 1.0);
        float wide = clamp(uOn / 0.4, 0.0, 1.0);
        vec2 q = vec2(p.x / max(0.02, wide), p.y / max(0.004, open));
        vec3 c = mix(cartoon(vec2(q.x * 1.25, q.y)), serial(vec2(q.x * 1.25, q.y)), step(0.5, uShow));
        c *= step(abs(q.x), 1.0) * step(abs(q.y), 1.0);
        // while it is a line, all the light of the picture sits in the line
        c = mix(vec3(0.9, 0.97, 1.0) * 3.0 * step(abs(q.x), 1.0), c, smoothstep(0.0, 0.25, open)) * step(0.001, uOn) * smoothstep(0.02 + open, 0.004 + open, abs(p.y));
        c *= 0.82 + 0.18 * sin(vUv.y * 720.0);
        c *= 0.94 + 0.06 * sin(uTime * 60.0 + vUv.y * 9.0);
        c += vec3(1.0, 0.86, 0.62) * 5.0 * uDot * exp(-dot(p, p) * 900.0);
        // dead glass still catches a little of the room
        c += vec3(0.010, 0.012, 0.013);
        c *= smoothstep(1.5, 1.1, length(max(abs(p), 0.0) * vec2(1.0, 1.0)));
        gl_FragColor = vec4(c * uGain, 1.0);
      }`,
  })
}

/** The set on its stand. Origin: floor, the screen facing +z. `screen` = centre of the glass. */
export function buildTv() {
  const root = new Group()
  const shell = painted({ color: '#24211f', roughness: 0.42, detail: [0.06, 60, 0.1, 0.05] })
  const wood = teak('#5a3520')
  const mat = crtMaterial()
  // the stand, a lace cloth over it
  put(root, new BoxGeometry(0.95, 0.04, 0.5), wood, 0, 0.6, 0)
  for (const x of [-0.43, 0.43]) for (const z of [-0.2, 0.2]) put(root, new BoxGeometry(0.05, 0.6, 0.05), wood, x, 0.3, z)
  put(root, new BoxGeometry(0.88, 0.025, 0.44), wood, 0, 0.22, 0)
  put(root, new BoxGeometry(0.5, 0.09, 0.3), painted({ color: '#2c2c30', roughness: 0.4 }), -0.1, 0.28, 0) // the VCR
  const lace = painted({ color: '#e6dcc6', roughness: 1, side: DoubleSide, spec: 0.1, detail: [0.3, 150, 0.4, 0.1] })
  put(root, new BoxGeometry(0.99, 0.008, 0.54), lace, 0, 0.625, 0)
  const hang = new BufferGeometry()
  // scalloped edge hanging over the front
  const v: number[] = []
  for (let i = 0; i < 24; i++) {
    const x0 = -0.495 + i * 0.04125, x1 = x0 + 0.04125, xm = (x0 + x1) / 2
    v.push(x0, 0.628, 0.272, x0, 0.56, 0.276, x1, 0.628, 0.272, x1, 0.628, 0.272, x0, 0.56, 0.276, x1, 0.56, 0.276, x0, 0.56, 0.276, xm, 0.535, 0.278, x1, 0.56, 0.276)
  }
  hang.setAttribute('position', new BufferAttribute(new Float32Array(v), 3))
  hang.computeVertexNormals()
  put(root, hang, lace)
  // the box: a rounded front and a tapering back
  const y = 0.94
  put(root, new RoundedBoxGeometry(0.78, 0.6, 0.14, 4, 0.03), shell, 0, y, 0.17)
  const back = put(root, new CylinderGeometry(0.3, 0.5, 0.36, 4, 1), shell, 0, y, -0.06)
  back.rotation.set(-Math.PI / 2, Math.PI / 4, 0, 'XYZ')
  back.scale.set(1, 1, 0.78)
  // the glass: a slightly domed sheet
  const glass = new PlaneGeometry(0.6, 0.46, 20, 16)
  const gp = glass.attributes.position
  for (let i = 0; i < gp.count; i++) gp.setZ(i, 0.022 * (1 - (gp.getX(i) / 0.3) ** 2) * (1 - (gp.getY(i) / 0.23) ** 2))
  const screen = new Mesh(glass, mat)
  screen.position.set(-0.05, y, 0.243)
  root.add(screen)
  // knobs, speaker slots, aerial
  const chrome = steel()
  for (const ky of [0.16, 0.06]) put(root, new CylinderGeometry(0.022, 0.024, 0.03, 18), chrome, 0.325, y + ky, 0.25).rotation.x = Math.PI / 2
  for (let i = 0; i < 7; i++) put(root, new BoxGeometry(0.06, 0.006, 0.01), chrome, 0.325, y - 0.06 - i * 0.02, 0.24)
  for (const s of [-1, 1]) {
    const a = put(root, new CylinderGeometry(0.002, 0.004, 0.62, 6), chrome, s * 0.14, y + 0.56, 0)
    a.rotation.z = -s * 0.5
  }
  return { root, mat, screen }
}

/** A steel thali (plate with a rim). Axis = +y. */
export function buildThali() {
  const g = new Group()
  put(g, new LatheGeometry([[0, 0], [0.135, 0], [0.145, 0.006], [0.152, 0.024], [0.157, 0.026], [0.155, 0.02], [0.148, 0.002], [0.14, -0.003], [0, -0.003]].map(([x, y]) => new Vector2(x, y)), 48), steel())
  return g
}

/** Sweets and toys the relatives bring, each about a hand's size, sitting on +z of the palm. */
export function buildGifts() {
  const penda = new Group(), rattle = new Group(), car = new Group(), spoon = new Group()
  const sweet = painted({ color: '#d8a868', roughness: 0.85, spec: 0.2, detail: [0.2, 260, 0.2, 0.1] })
  put(penda, new CylinderGeometry(0.02, 0.023, 0.014, 20), sweet, 0, 0, 0.01).rotation.x = Math.PI / 2
  put(penda, new SphereGeometry(0.006, 10, 8), painted({ color: '#4f7d2e', roughness: 0.7 }), 0, 0, 0.018)
  put(rattle, new CylinderGeometry(0.007, 0.007, 0.12, 10), painted({ color: '#e9e2d0', roughness: 0.3 }))
  put(rattle, new SphereGeometry(0.036, 22, 16), painted({ color: '#c92a2a', roughness: 0.22 }), 0, 0.09)
  put(rattle, new TorusGeometry(0.037, 0.006, 8, 30), painted({ color: '#e8b62c', roughness: 0.25 }), 0, 0.09).rotation.x = Math.PI / 2
  const tin = painted({ color: '#1f5fa8', roughness: 0.2, spec: 1.4 })
  put(car, new RoundedBoxGeometry(0.11, 0.028, 0.05, 3, 0.008), tin, 0, 0, 0.02)
  put(car, new RoundedBoxGeometry(0.055, 0.026, 0.044, 3, 0.008), tin, -0.005, 0.024, 0.02)
  for (const x of [-0.034, 0.034]) for (const z of [-0.004, 0.046]) put(car, new CylinderGeometry(0.013, 0.013, 0.01, 16), painted({ color: '#111', roughness: 0.7 }), x, -0.014, z).rotation.x = Math.PI / 2
  put(spoon, new CylinderGeometry(0.003, 0.004, 0.14, 8), steel(), 0, 0.05)
  const bowl = put(spoon, new SphereGeometry(0.018, 16, 10), steel(), 0, 0.13)
  bowl.scale.set(1, 1.3, 0.4)
  put(spoon, new SphereGeometry(0.014, 12, 8), sweet, 0, 0.13, 0.008)
  return { penda, rattle, car, spoon }
}

/** A low wooden bed with a printed sheet and two pillows. Origin: floor at its centre, long axis z. */
export function buildBed() {
  const g = new Group()
  const wood = teak('#4d2d1b')
  put(g, new BoxGeometry(1.5, 0.12, 2.0), wood, 0, 0.3, 0)
  for (const x of [-0.7, 0.7]) for (const z of [-0.95, 0.95]) put(g, turnedPost(0.36, 0.035), wood, x, 0, z)
  put(g, new BoxGeometry(1.5, 0.55, 0.05), wood, 0, 0.55, 1.0)
  put(g, new RoundedBoxGeometry(1.46, 0.14, 1.94, 4, 0.05), painted({ color: '#7d8fa3', roughness: 0.95, spec: 0.15, detail: [0.16, 40, 0.2, 0.2] }), 0, 0.42, 0)
  for (const x of [-0.36, 0.36]) put(g, new RoundedBoxGeometry(0.58, 0.12, 0.36, 5, 0.055), painted({ color: '#cfc6b4', roughness: 0.95, spec: 0.15, detail: [0.1, 60, 0.2, 0.1] }), x, 0.54, 0.74)
  return g
}

/** A three-blade ceiling fan; spin `blades` about y. Origin: at the ceiling. */
export function buildFan() {
  const root = new Group(), blades = new Group()
  const enamel = painted({ color: '#8d8674', roughness: 0.4 })
  put(root, new CylinderGeometry(0.012, 0.012, 0.28, 10), enamel, 0, -0.14)
  blades.position.y = -0.32
  put(blades, new CylinderGeometry(0.11, 0.13, 0.09, 24), enamel)
  for (let i = 0; i < 3; i++) {
    const b = put(blades, new BoxGeometry(0.56, 0.006, 0.13), enamel, Math.cos((i * Math.PI * 2) / 3) * 0.4, 0, -Math.sin((i * Math.PI * 2) / 3) * 0.4)
    b.rotation.set(0.14, (i * Math.PI * 2) / 3, 0, 'YXZ')
  }
  root.add(blades)
  return { root, blades }
}

/** Food thrown on a stone floor: a splash of dal, rice, torn rotli. Lies on y = 0. */
export function buildSpill() {
  const g = new Group()
  const dal = new Mesh(new CircleGeometry(0.34, 48), painted({ color: '#b8791c', roughness: 0.12, transparent: true, opacity: 0.92 }))
  // a ragged splash: the rim is pushed in and out, longest toward the door
  const p = dal.geometry.attributes.position
  for (let i = 1; i < p.count; i++) {
    const a = Math.atan2(p.getY(i), p.getX(i))
    const k = 0.62 + 0.1 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 7 + 2) + 0.04 * Math.sin(a * 13) + 0.45 * Math.max(0, -Math.cos(a)) ** 3
    p.setXY(i, p.getX(i) * k, p.getY(i) * k)
  }
  dal.rotation.x = -Math.PI / 2
  dal.position.y = 0.006
  g.add(dal)
  const rnd = rng(77)
  // droplets thrown past the edge
  for (let i = 0; i < 26; i++) {
    const a = Math.PI + (rnd() - 0.5) * 2.6, d = 0.35 + rnd() * 0.4
    const m = put(g, new CircleGeometry(0.006 + rnd() * 0.02, 12), dal.material, Math.cos(a) * d, 0.005, Math.sin(a) * d)
    m.rotation.x = -Math.PI / 2
  }
  const rice = painted({ color: '#e9e3d2', roughness: 0.8, spec: 0.3 })
  for (let i = 0; i < 90; i++) {
    const a = rnd() * 6.283, r = 0.5 * rnd() ** 0.8
    const m = put(g, new SphereGeometry(0.007, 6, 4), rice, Math.cos(a) * r - 0.1, 0.008, Math.sin(a) * r)
    m.scale.set(1, 0.7, 2)
    m.rotation.y = a * 3
  }
  for (const [x, z, r] of [[0.18, 0.2, 0.3], [-0.34, -0.12, 1.4]] as const) {
    const m = put(g, new CylinderGeometry(0.08, 0.08, 0.004, 26, 1, false, 0, 4.4), painted({ color: '#c9a56c', roughness: 0.9, spec: 0.2, detail: [0.1, 70, 0.5, 0.4] }), x, 0.012, z)
    m.rotation.set(0.05, r, 0.04)
  }
  return g
}

/**
 * Eyelids: two black curves that close over the whole picture (the half-asleep child). A quad
 * drawn straight in clip space; uShut 0 = open, 1 = shut.
 */
export function buildEyelids() {
  const m = new ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false,
    uniforms: { uShut: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vP; void main(){ vP = position.xy * 2.0; gl_Position = vec4(vP, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `uniform float uShut; varying vec2 vP;
      void main(){
        // the upper lid falls further than the lower one rises; both are arcs
        float up = mix(1.75, -0.25, uShut) - vP.x * vP.x * 0.35 * (1.0 - uShut * 0.6);
        float lo = mix(-1.75, -0.2, uShut) + vP.x * vP.x * 0.3 * (1.0 - uShut);
        float a = max(smoothstep(up - 0.5, up + 0.05, vP.y), smoothstep(lo + 0.4, lo - 0.05, vP.y));
        gl_FragColor = vec4(0.004, 0.003, 0.004, a * smoothstep(0.0, 0.04, uShut)); }`,
  })
  const q = new Mesh(new PlaneGeometry(1, 1), m)
  q.frustumCulled = false
  q.renderOrder = 999
  return { mesh: q, mat: m }
}

/** A warm additive shaft (sun through a window, incense smoke lit from behind). */
export const shaftMaterial = (color = '#ffd9a0') => {
  // soft on every edge: a plain plane would draw a hard diagonal across the room
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!, img = g.createImageData(128, 128)
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    const k = 255 * Math.sin((Math.PI * x) / 127) ** 1.5 * Math.sin((Math.PI * y) / 127) ** 2
    img.data.set([k, k, k, 255], (y * 128 + x) * 4)
  }
  g.putImageData(img, 0, 0)
  const m = new MeshBasicMaterial({ map: new CanvasTexture(c), color, transparent: true, opacity: 0, depthWrite: false, blending: 2, side: DoubleSide, toneMapped: false })
  return m
}
