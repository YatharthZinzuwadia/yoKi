// 05.6 — The climb through the discarded. As the light rises the slope ahead is not rock: it is
// bodies, thousands, piled into a mountain, and we are climbing it. Grey-green skin, bruise
// purple, dried blood black; limbs over limbs. Flies lift as we pass; crows circle. Our hands
// grab and pull us up. Ash falls like snow; far below, pyre smoke rises from the base — this is
// a smashan. Among the dead, things we know: a gold hoop, a white shoe, a chai glass, a
// basketball, a broken frame, the wreck of the Hunter, a guitar with snapped strings; and gold
// glints of what is still possible. "Every one of them, I loved once. Every one of them is
// beneath me now."
//
// 05.7 — The throne (the finale). Night has fallen during the climb: indigo sky, a thin
// crescent moon, cold cyan light on every edge, and far behind a tiny warm ember where the
// clearing was. At the top, a crude throne built from what he won — a car door, trophies,
// medals, contracts, gold. We turn and sit. Stillness. Then the camera leaves his eyes for the
// first time: it rises and turns, and we see him — a beaten, battered king on the throne of what
// he won, on the mountain of everyone he lost. "I won everything I wanted. The price was
// everyone I had." He stands, steps down the far side, and walks on toward the moon. The last
// shot is the path, not the throne. The full sigil burns in the sky (content/copy.ts).
//
// HOW: the mountain is a smooth mound mesh (so no gaps show) dressed with ~1,700 instanced
// BAKED bodies (six poses) laid on its surface at random turns. Ash is a points cloud that
// falls in its own shader. The king is the one live, posed body; the camera track does the
// out-of-body move.
// v2 motion: the king is an Animator. Enthroned he breathes like a man who fought his way up
// (slow, deep, shoulders heavy); he rises on real motion capture (CMU 111_09, the get-up part
// of the clip scrubbed by the scroll), turns round over a beat, and walks down the far side on
// a heavy, unhurried walk (CMU 137_42) paced by the distance he covers, his face lifting to
// the moon.

import { useMemo } from 'react'
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three'
import { audio } from '../../audio/engine'
import { view } from '../../engine/anchors'
import type { SceneRange } from '../../content/film'
import { fx } from '../../engine/fx'
import { range, rng, smoothstep } from '../../engine/math'
import { makeTriggers } from '../../engine/triggers'
import { mixPose, newPose, POSES, preloadArms, useArm } from '../../gl/parts/arm'
import { buildFigure, FIG, useFigureSource } from '../../gl/parts/figure'
import type { Object3D } from 'three'
import { buildHunter } from '../../gl/parts/bikes'
import { makeSet } from '../../gl/parts/setkit'
import { Animator, drive, type MKey } from '../../gl/motion/animator'
import { useMotionLibrary } from '../../gl/motion/clips'
import { painted, sharedUniforms } from '../../gl/materials/painted'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { SceneSpec } from '../types'
import { canvasTex, glow, hemi, instanced, light, O5, skyMaterial, sun, useBaked, type Placement } from '../kit'
import { P } from '../poses'
import { mixArgs, povPlace, type PovArgs } from '../pov'

preloadArms(['adult'])

const M = new Vector3(O5.x, 0, O5.z - 700)
/** The mound: radius and height; the surface height at distance d from the centre. */
const RAD = 46, HT = 26
const surf = (d: number) => HT * Math.max(0, 1 - Math.pow(Math.min(1, d / RAD), 1.35))
/** The climb path: from the base on the +z side straight up to the summit. */
const pathAt = (k: number, out: Vector3) => {
  const d = (1 - k) * (RAD - 4) + 0.8
  out.set(M.x + Math.sin(k * 2.2) * 2.2 * (1 - k), surf(d), M.z + d)
  return out
}
const TOP = new Vector3(M.x, HT, M.z)
/** Throne seat (the king sits facing +z, back to the moon). */
const SEAT = new Vector3(M.x, HT, M.z - 0.2)
/** Where the moon hangs (he looks up at it as he walks). */
const MOON = new Vector3(M.x + 30, 120, M.z - 300)

// ── the mound's skin: a lathe-like cone with a noisy profile ───────────────────────────
function moundGeometry() {
  const g = new BufferGeometry()
  const rings = 40, segs = 96
  const pos: number[] = [], idx: number[] = []
  const r = rng(151)
  const bumps = Array.from({ length: segs }, () => 0.7 + r() * 0.6)
  for (let i = 0; i <= rings; i++) {
    const d = (i / rings) * RAD
    for (let j = 0; j <= segs; j++) {
      const a = (j / segs) * Math.PI * 2
      const n = bumps[j % segs] * Math.sin(d * 0.7 + j) * 0.5
      pos.push(Math.cos(a) * d, surf(d) + n * (1 - i / rings) * 0.6 - 0.4, Math.sin(a) * d)
    }
  }
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < segs; j++) {
      const a = i * (segs + 1) + j, b = a + segs + 1
      idx.push(a, b, a + 1, b, b + 1, a + 1)
    }
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

// ── ash: points that fall forever in their own shader ─────────────────────────────────────
function ash() {
  const n = 4000
  const r = rng(152)
  const pos = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    pos[i * 3] = M.x + (r() - 0.5) * 70
    pos[i * 3 + 1] = r() * 40
    pos[i * 3 + 2] = M.z + 10 + (r() - 0.5) * 70
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(pos, 3))
  const m = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: sharedUniforms.uTime },
    vertexShader: /* glsl */ `uniform float uTime; varying float vA;
      void main(){ vec3 p = position; p.y = mod(p.y - uTime * 0.9, 40.0);
        p.x += sin(uTime * 0.6 + position.z) * 0.6;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(60.0 / -mv.z, 1.0, 6.0); vA = clamp(1.2 - (-mv.z) / 60.0, 0.15, 1.0); }`,
    fragmentShader: /* glsl */ `varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; if (dot(d,d) > 0.25) discard; gl_FragColor = vec4(vec3(0.85, 0.84, 0.82), 0.65 * vA); }`,
  })
  const pts = new Points(g, m)
  pts.frustumCulled = false
  return pts
}

function Mountain({ range: r, summit }: { range: SceneRange; summit: SceneRange }) {
  const body = useFigureSource()
  const arm = useArm('adult', { sleeve: '#121214' })
  const king = useMemo(
    () =>
      buildFigure(body, {
        material: painted({ color: '#7a5440', roughness: 0.6, rim: [0.75, 0.9, 0.95, 1.1] }),
        top: painted({ color: '#0c0c0e', roughness: 0.9, rim: [0.75, 0.9, 0.95, 0.9] }),
        bottom: painted({ color: '#14161c', roughness: 0.9, rim: [0.75, 0.9, 0.95, 0.7] }),
      }),
    [body],
  )
  useMotionLibrary()
  const kingAnim = useMemo(() => new Animator(king, { seed: 61, softness: 1.2, breath: 1.7, alive: 0.6 }), [king])
  // his walk is paced by distance (filled each frame)
  const kingWalk = useMemo(() => ({ clip: 'walk_king', loop: true, dist: 0 }), [])
  const kingKeys = useMemo<MKey[]>(
    () => [
      [0, P.enthroned],
      // the get-up of the clip (its seconds 2.0 → 4.4) over the scroll from 5.6 to 6.3
      [5.6, { clip: 'sit_rise', t0: 2.0, perU: 3.4 }, 0.25],
      [6.3, kingWalk, 0.4],
    ],
    [kingWalk],
  )
  const baked = useBaked({ a: P.sprawlA, b: P.sprawlB, c: P.curled, d: P.reaching, e: P.down, f: FIG.sitHeadDown }, { cell: 0.04 })
  const sky = useMemo(() => skyMaterial([0.02, 0.025, 0.07], [0.05, 0.065, 0.14], [0.14, 0.12, 0.13]), [])
  const corpse = useMemo(() => painted({ color: '#7d7a6a', roughness: 0.62, rim: [0.75, 0.9, 0.95, 0.55], detail: [0.2, 3, 0.35, 0.35] }), [])
  const bruised = useMemo(() => painted({ color: '#5a4a52', roughness: 0.55, rim: [0.75, 0.9, 0.95, 0.5], detail: [0.2, 3, 0.4, 0.3] }), [])
  const bloodied = useMemo(() => painted({ color: '#3a1c1a', roughness: 0.35, metalness: 0.1, rim: [0.75, 0.9, 0.95, 0.4] }), [])
  const moundMat = useMemo(() => painted({ color: '#2a2420', roughness: 0.9, detail: [0.3, 1.2, 0.4, 0.3] }), [])
  const mound = useMemo(() => moundGeometry(), [])
  // the dead: six poses × three skins, laid on the mound at random turns
  const dead = useMemo(() => {
    const rr = rng(153)
    const geos = [baked.a, baked.b, baked.c, baked.d, baked.e, baked.f]
    const mats = [corpse, bruised, bloodied]
    const out: InstancedMesh[] = []
    geos.forEach((g, gi) =>
      mats.forEach((m, mi) => {
        const n = mi === 0 ? 150 : 70
        const items: Placement[] = []
        for (let i = 0; i < n; i++) {
          const a = rr() * Math.PI * 2
          const d = Math.sqrt(rr()) * (RAD - 2)
          // keep the last metres of the summit clear for the throne
          if (d < 2.2) continue
          const y = surf(d) - 0.25 + rr() * 0.35
          const lie = rr() < 0.8
          items.push({ p: [M.x + Math.cos(a) * d, y, M.z + Math.sin(a) * d], r: [lie ? -Math.PI / 2 + (rr() - 0.5) * 0.8 : (rr() - 0.5) * 0.6, rr() * Math.PI * 2, lie ? (rr() - 0.5) * 1.2 : 0], s: 0.85 + rr() * 0.3 })
        }
        void gi
        out.push(instanced(g, m, items))
      }),
    )
    return out
  }, [baked, corpse, bruised, bloodied])
  const ashPts = useMemo(ash, [])
  // the moon: a crescent on a plane, far behind the throne, high
  const moon = useMemo(
    () =>
      canvasTex(512, 512, (c, w, h) => {
        c.clearRect(0, 0, w, h)
        const g = c.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.5)
        g.addColorStop(0, 'rgba(191,227,232,0.25)')
        g.addColorStop(1, 'rgba(191,227,232,0)')
        c.fillStyle = g
        c.fillRect(0, 0, w, h)
        c.fillStyle = '#e8f6f8'
        c.beginPath()
        c.arc(w / 2, h / 2, w * 0.2, 0, Math.PI * 2)
        c.fill()
        c.globalCompositeOperation = 'destination-out'
        c.beginPath()
        c.arc(w / 2 + w * 0.08, h / 2 - w * 0.04, w * 0.19, 0, Math.PI * 2)
        c.fill()
      }),
    [],
  )
  // stars
  const stars = useMemo(() => {
    const rr = rng(154)
    const n = 900
    const pos = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const a = rr() * Math.PI * 2, e = 0.12 + rr() * 1.3
      pos[i * 3] = M.x + Math.cos(a) * Math.cos(e) * 400
      pos[i * 3 + 1] = Math.sin(e) * 400
      pos[i * 3 + 2] = M.z + Math.sin(a) * Math.cos(e) * 400
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(pos, 3))
    const p = new Points(g, new ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_PointSize = 1.6; }', fragmentShader: 'void main(){ gl_FragColor = vec4(0.85,0.92,1.0,0.8); }' }))
    p.frustumCulled = false
    return p
  }, [])
  // the throne: crude, asymmetric, built from what he won
  const throne = useMemo(() => {
    const g = new Group()
    const gold = painted({ color: '#c9a227', roughness: 0.3, metalness: 1, rim: [0.8, 0.95, 1, 0.8] })
    const iron = painted({ color: '#1a1a1c', roughness: 0.5, metalness: 0.6, rim: [0.75, 0.9, 0.95, 0.6] })
    const carRed = painted({ color: '#4a0e0e', roughness: 0.3, metalness: 0.7, rim: [0.75, 0.9, 0.95, 0.7] })
    const paperM = painted({ color: '#d8d0bc', roughness: 0.9, side: DoubleSide })
    const add = (m: Mesh, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
      m.position.set(x, y, z)
      m.rotation.set(rx, ry, rz)
      m.castShadow = true
      g.add(m)
    }
    add(new Mesh(new BoxGeometry(1.1, 0.45, 0.75), iron), 0, 0.22, 0)
    // the back: a car door stood on end, contracts nailed over it
    add(new Mesh(new BoxGeometry(1.15, 1.5, 0.1), carRed), 0.02, 1.15, -0.38, -0.08, 0, 0.03)
    for (let k = 0; k < 5; k++) add(new Mesh(new PlaneGeometry(0.21, 0.29), paperM), -0.35 + k * 0.17, 1.0 + (k % 2) * 0.35, -0.32, -0.08, 0, (k - 2) * 0.15)
    // trophies welded along the top and on the arms
    for (const [x, y, s] of [[-0.45, 2.0, 1], [0.05, 2.1, 1.3], [0.5, 1.95, 0.9], [-0.62, 0.75, 0.7], [0.62, 0.75, 0.8]] as const) {
      add(new Mesh(new CylinderGeometry(0.08 * s, 0.05 * s, 0.22 * s, 16), gold), x, y, -0.33)
      add(new Mesh(new SphereGeometry(0.09 * s, 14, 10), gold), x, y + 0.14 * s, -0.33)
    }
    // the arms: gold bars stacked
    for (const x of [-0.6, 0.6]) for (let k = 0; k < 3; k++) add(new Mesh(new BoxGeometry(0.14, 0.08, 0.5), gold), x, 0.5 + k * 0.08, 0.02 + (k % 2) * 0.03)
    // medals hanging off the back
    for (let k = 0; k < 6; k++) add(new Mesh(new CylinderGeometry(0.05, 0.05, 0.01, 20), gold), -0.48 + k * 0.19, 1.55 + Math.sin(k) * 0.08, -0.31, Math.PI / 2)
    g.position.copy(SEAT)
    return g
  }, [])
  // tokens on the climb: things we know, among the dead
  const tokens = useMemo(() => {
    const g = new Group()
    const at = (k: number, dx: number, m: Object3D, y = 0.3) => {
      const p = pathAt(k, new Vector3())
      m.position.set(p.x + dx, p.y + y, p.z)
      g.add(m)
    }
    at(0.15, -0.9, new Mesh(new TorusGeometry(0.05, 0.008, 8, 24), painted({ color: '#d4af37', metalness: 1, roughness: 0.2, rim: [1, 0.9, 0.6, 0.8] })))
    const shoe = new Mesh(new SphereGeometry(0.06, 14, 10), painted({ color: '#e8e8e2', roughness: 0.5 }))
    shoe.scale.set(1, 0.8, 2.2)
    at(0.28, 1.1, shoe)
    at(0.38, -1.2, new Mesh(new CylinderGeometry(0.035, 0.03, 0.09, 12), painted({ color: '#cfe0d8', roughness: 0.05, transparent: true, opacity: 0.6 })))
    at(0.5, 1.3, new Mesh(new SphereGeometry(0.12, 18, 12), painted({ color: '#d2601a', roughness: 0.7 })))
    const fr = new Mesh(new BoxGeometry(0.7, 0.08, 0.1), painted({ color: '#0d0c0e', roughness: 0.2 }))
    fr.rotation.z = 0.5
    at(0.6, -1.4, fr)
    // the wreck of the Hunter: the real model (bikes.ts), lamp glass gone, bars bent, dull paint,
    // dropped on its side among the dead
    const ws = makeSet()
    buildHunter(ws, { paint: painted({ color: '#3a4030', roughness: 0.6, spec: 0.8 }), wreck: true, steer: 0.7 })
    const wreck = ws.build()
    wreck.rotation.set(0.15, 0.8, 1.45)
    at(0.7, 1.8, wreck, 0.35)
    const gt = new Mesh(new CylinderGeometry(0.3, 0.3, 0.08, 24), painted({ color: '#a8743a', roughness: 0.5 }))
    gt.rotation.x = 1.1
    at(0.8, -1.1, gt, 0.35)
    return g
  }, [])
  const glints = useMemo(() => {
    const rr = rng(155)
    const items: Placement[] = Array.from({ length: 70 }, () => {
      const a = rr() * Math.PI * 2, d = 3 + rr() * (RAD - 6)
      return { p: [M.x + Math.cos(a) * d, surf(d) + 0.1, M.z + Math.sin(a) * d] as const, s: 0.03 }
    })
    return instanced(new SphereGeometry(1, 6, 4), new MeshBasicMaterial({ color: '#ffcf6a', toneMapped: false, blending: AdditiveBlending, transparent: true }), items)
  }, [])
  // flies near the camera, crows over the summit, pyre smoke below
  const flies = useMemo(() => {
    const im = new InstancedMesh(new SphereGeometry(0.008, 5, 4), new MeshBasicMaterial({ color: '#050505' }), 60)
    im.frustumCulled = false
    return im
  }, [])
  const crows = useMemo(() => {
    return Array.from({ length: 4 }, () => {
      const g = new Group()
      const m = new MeshBasicMaterial({ color: '#050507', side: DoubleSide })
      const l = new Mesh(new PlaneGeometry(0.5, 0.14), m)
      const rgt = new Mesh(new PlaneGeometry(0.5, 0.14), m)
      l.position.x = -0.25
      rgt.position.x = 0.25
      const body2 = new Mesh(new SphereGeometry(0.08, 8, 6), m)
      body2.scale.set(1, 0.7, 2)
      g.add(l, rgt, body2)
      return { g, l, r: rgt }
    })
  }, [])
  const smoke = useMemo(() => {
    const rr = rng(156)
    return Array.from({ length: 6 }, () => {
      const a = rr() * Math.PI * 2, d = RAD + 8 + rr() * 20
      const m = new Mesh(new CylinderGeometry(1.5, 4, 60, 12, 1, true), new MeshBasicMaterial({ color: '#4a4a4c', transparent: true, opacity: 0.12, depthWrite: false, side: DoubleSide }))
      m.position.set(M.x + Math.cos(a) * d, 20, M.z + Math.sin(a) * d)
      return { m, x: m.position.x, z: m.position.z }
    })
  }, [])
  const kada = useMemo(() => new Mesh(new TorusGeometry(0.045, 0.01, 10, 28), painted({ color: '#d8dce0', roughness: 0.15, metalness: 1, rim: [0.8, 0.95, 1, 1] })), [])
  const trig = useMemo(() => makeTriggers(), [])
  const tmp = useMemo(() => ({ a: new Vector3(), b: new Vector3(), m: new Matrix4(), at: new Vector3(), face: new Vector3(), pose: newPose() }), [])

  useSceneFrame(
    r,
    (u) => {
      const p = trig.step(u)
      const us = u - r.length // time into the summit
      // dusk falls during the climb; night at the top
      const night = smoothstep(2, r.length, u)
      hemi([0.16 - 0.12 * night, 0.15 - 0.1 * night, 0.16 - 0.06 * night], [0.08 - 0.06 * night, 0.06 - 0.045 * night, 0.06 - 0.04 * night])
      // the moon (cold cyan) from behind the throne, high; the ember far behind us
      sun([0.15, 0.55, -1], [0.62, 0.86, 0.92], 0.6 + night * 1.6, tmp.a.set(TOP.x, TOP.y - 4, TOP.z + 6))
      smoke.forEach((s, i) => light(s.x, 2, s.z, 18, '#ff7a2a', 3 + Math.sin(u * 3 + i) * 0.8))
      light(TOP.x, TOP.y + 4, TOP.z - 3, 12, '#bfe3e8', 1.4 * night)
      // the reveal: a cold moonlit key from the front-left so we can see him, and an ember low
      light(TOP.x - 2.5, TOP.y + 3, TOP.z + 3.5, 9, '#bfe3e8', 4.5 * smoothstep(3.4, 4.6, us))
      light(TOP.x + 1.5, TOP.y + 0.6, TOP.z + 2, 4, '#ff9a4a', 1.4 * smoothstep(3.4, 4.6, us))
      // our hands: reach up, grip, pull (alternating), all the way up the climb
      const climbing = u < r.length - 0.3
      arm.root.visible = climbing && u > 0.3
      if (arm.root.visible) {
        const cyc = (u * 1.6) % 1
        const reach = Math.sin(cyc * Math.PI)
        const UP: PovArgs = { shoulder: [0.2, -0.3, 0.05], wrist: [0.12, 0.02, -0.6], pole: [0.8, -0.5, 0], fingers: [-0.1, 0.2, -1], palm: [0, -1, 0] }
        const DOWN: PovArgs = { shoulder: [0.2, -0.3, 0.05], wrist: [0.18, -0.34, -0.28], pole: [0.8, -0.5, 0], fingers: [-0.1, -0.4, -0.9], palm: [0, -1, 0.2] }
        mixPose(POSES.open, POSES.grip, smoothstep(0.4, 0.6, cyc), tmp.pose)
        povPlace(arm, mixArgs(DOWN, UP, reach), tmp.pose)
      }
      // flies swarm round the lens while we climb (thinner at the top)
      for (let i = 0; i < 60; i++) {
        const s = Math.max(0, 1 - night * 0.8)
        const ang = u * (3 + (i % 7)) + i
        tmp.a.set(Math.sin(ang) * (0.4 + (i % 5) * 0.15), Math.cos(ang * 1.3) * 0.3, -0.6 - (i % 9) * 0.12)
        const w = flyWorld(tmp.a, tmp.b)
        tmp.m.makeScale(s, s, s).setPosition(w)
        flies.setMatrixAt(i, tmp.m)
      }
      flies.instanceMatrix.needsUpdate = true
      // crows circling the summit, flapping
      crows.forEach((c, i) => {
        const a = u * 0.4 + i * 1.6
        c.g.position.set(TOP.x + Math.cos(a) * (8 + i * 2), TOP.y + 5 + i * 1.2, TOP.z + Math.sin(a) * (8 + i * 2))
        c.g.rotation.y = -a
        const f = Math.sin(u * 14 + i) * 0.6
        c.l.rotation.z = f
        c.r.rotation.z = -f
      })
      if (trig.crossed(p, u, 1.2) || trig.crossed(p, u, 4.6)) audio.cue('crow', { gain: 0.35, pan: 0.6 })
      smoke.forEach((s, i) => (s.m.rotation.y = u * 0.1 + i))

      // ── the summit: the king appears when the camera leaves his eyes ─────────────────
      const out = smoothstep(3.4, 4.2, us)
      king.root.visible = us > 3.5
      if (king.root.visible) {
        // he steps down behind the throne and walks on, down the far side, toward the moon:
        // the turn round and the first step are eased (no flip), the walk is paced by distance
        const k = range(us, 6.3, 9)
        const d = 1.2 + k * 14
        kingWalk.dist = k * 14
        const go = smoothstep(6.2, 6.75, us)
        const a = Math.PI * go
        const at = tmp.at.copy(SEAT).lerp(tmp.b.set(M.x + 0.4, surf(d), M.z - d), go)
        kingAnim.lookAt = MOON
        kingAnim.lookWeight = smoothstep(6.6, 7.4, us) * 0.55
        kingAnim.breath = 1.8 - go * 0.6
        drive(kingAnim, kingKeys, us, at, tmp.face.set(Math.sin(a), 0, Math.cos(a)))
        king.bonePos('hand_r', tmp.b)
        kada.position.copy(tmp.b)
        kada.visible = true
      } else kada.visible = false
      if (trig.crossed(p, us, 4.2)) audio.cue('breath', { gain: 0.6, rate: 0.75 })
      if (trig.crossed(p, us, 5.6)) audio.cue('laugh', { gain: 0.35 })
      fx.ca += out * 0.2 * (1 - smoothstep(4.2, 5, us))
    },
    { after: summit.length + 1.3 },
  )

  /** Camera-local fly position → world (inline helper kept here for readability). */
  function flyWorld(local: Vector3, out: Vector3) {
    return out.copy(local).applyMatrix4(cameraMatrix())
  }

  return (
    <SceneRoot range={r} after={summit.length + 1.3}>
      <mesh position={[M.x, 0, M.z]} material={sky} renderOrder={-10}>
        <sphereGeometry args={[440, 32, 16]} />
      </mesh>
      <primitive object={stars} />
      <mesh position={[M.x + 30, 120, M.z - 300]} rotation-y={0}>
        <planeGeometry args={[110, 110]} />
        <meshBasicMaterial map={moon} transparent toneMapped={false} depthWrite={false} />
      </mesh>
      {/* the valley floor, the mound's skin, the dead on it */}
      <mesh position={[M.x, -0.2, M.z]} rotation-x={-Math.PI / 2} material={painted({ color: '#1a1614', roughness: 1 })} receiveShadow>
        <circleGeometry args={[300, 48]} />
      </mesh>
      <mesh geometry={mound} material={moundMat} position={[M.x, 0, M.z]} receiveShadow />
      {dead.map((im, i) => (
        <primitive key={i} object={im} />
      ))}
      <primitive object={tokens} />
      <primitive object={glints} />
      <primitive object={ashPts} />
      <primitive object={flies} />
      {crows.map((c, i) => (
        <primitive key={`c${i}`} object={c.g} />
      ))}
      {smoke.map((s, i) => (
        <primitive key={`s${i}`} object={s.m} />
      ))}
      {/* the ember on the far horizon where the clearing was */}
      <mesh position={[M.x - 20, 6, M.z + 280]} material={glow('#ffc86b')}>
        <sphereGeometry args={[1.4, 12, 8]} />
      </mesh>
      <primitive object={throne} />
      <primitive object={king.root} />
      <primitive object={kada} />
      <primitive object={arm.root} />
    </SceneRoot>
  )
}

const _id = new Matrix4()
/** The camera's world matrix (identity before the first frame). */
function cameraMatrix() {
  return view.camera ? view.camera.matrixWorld : _id
}

const pv = (k: number, dy: number, dz = 0) => {
  const p = pathAt(k, new Vector3())
  return [p.x, p.y + dy, p.z + dz] as const
}
const v = (x: number, y: number, z: number) => [M.x + x, y, M.z + z] as const

export function mountainSpecs(summit: SceneRange): SceneSpec[] {
  return [
    {
      id: 'p5.climb',
      Component: (p) => <Mountain {...p} summit={summit} />,
      camera: [
        { u: 0, pos: pv(0, 1.65, 3), at: pv(0.12, 1.2), fov: 58, cut: true },
        { u: 1.5, pos: pv(0.12, 1.4), at: pv(0.24, 0.9), fov: 60 },
        { u: 3.0, pos: pv(0.3, 1.3), at: pv(0.42, 0.8), fov: 60, roll: 0.04 },
        { u: 4.5, pos: pv(0.48, 1.3), at: pv(0.6, 0.6), fov: 60, roll: -0.04 },
        { u: 6.0, pos: pv(0.66, 1.3), at: pv(0.78, 0.6), fov: 60 },
        { u: 7.5, pos: pv(0.84, 1.4), at: pv(0.95, 0.9), fov: 58 },
        { u: 9, pos: pv(0.97, 1.6), at: v(0, HT + 1.4, -0.6), fov: 56 },
      ],
      look: [
        { u: 0, veilBlack: 1, veilWhite: 0, exposure: 0.45, saturation: 0.75, contrast: 1.15, tint: [1.0, 0.97, 0.94], lift: 0.02, liftTint: [0.06, 0.08, 0.14], paint: 0.6, ink: 0.6, inkFar: 60, bloom: 0.8, vignette: 0.6, grain: 0.45, paper: 0.18, ca: 0, bloodLeft: 0, invert: 0 },
        { u: 0.6, veilBlack: 0 },
        { u: 9, exposure: 0.55, saturation: 0.7, tint: [0.9, 0.98, 1.08] },
      ],
      fog: { color: '#2a2628', near: 20, far: 120 },
    },
    {
      id: 'p5.summit',
      Component: () => null,
      camera: [
        // arrive at the throne, turn around and sit (looking back over the mountain)
        { u: 0, pos: pv(0.97, 1.6), at: v(0, HT + 1.4, -0.6), fov: 56 },
        { u: 1.2, pos: v(0, HT + 1.7, 0.9), at: v(0, HT + 1.4, -0.6), fov: 54 },
        { u: 2.2, pos: v(0, HT + 1.25, -0.05), at: v(0, HT - 6, 30), fov: 58, tension: 0.6 },
        { u: 3.4, pos: v(0, HT + 1.25, -0.05), at: v(0, HT - 6, 30), fov: 58, tension: 1, hand: 0.6 },
        // the out-of-body move: up out of his head, forward, and turning back to face him. Out of
        // his body the eyes no longer breathe or step: the camera floats, steady (hand 0.15)
        { u: 4.2, pos: v(0.6, HT + 3.0, 1.6), at: v(0, HT + 1.0, 0), fov: 50, hand: 0.15 },
        { u: 5.2, pos: v(0.9, HT + 1.6, 3.4), at: v(0, HT + 1.0, -0.2), fov: 42, tension: 0.6 },
        { u: 6.4, pos: v(0.9, HT + 1.7, 3.6), at: v(0, HT + 1.1, -0.4), fov: 42, tension: 0.8 },
        // he walks on toward the moon; we pull back and up until he is small, exactly on the path
        { u: 9, pos: v(3, HT + 9, 16), at: v(0.4, HT - 4, -14), fov: 52 },
      ],
      look: [
        { u: 0, exposure: 0.55, saturation: 0.7, contrast: 1.2, tint: [0.9, 0.98, 1.08] },
        { u: 3.4, saturation: 0.6 },
        { u: 5.2, exposure: 0.6, saturation: 0.75, bloom: 1.0 },
        { u: 9, exposure: 0.3, saturation: 0.55, vignette: 0.7 },
      ],
      fog: { color: '#0d1024', near: 30, far: 200 },
    },
  ]
}
