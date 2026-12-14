// The lab: isolated test benches for building blocks, outside the film.
//   /?lab=arm    — the four POV arms in poses (hands, kada, IK)
//   /?lab=tex    — triplanar texture sets on spheres and boxes
//   /?lab=pic    — the five cave paintings as flat textures on sandstone colour
//   /?lab=fig    — whole-body figures in every named pose, side view, as black shadows
//   /?lab=cast&who=yoki&clip=b_foot&strip=0,0.5,1   — one person at several moments of a clip
//   /?lab=cast   — the clothed cast: &who=mother,father &clip=idle&t=1 &face=shout:1 &cam=face|full|back
//   /?lab=bike   — the two-wheelers (Hunter, commuter, scooter): &cam=side|three|front|back|top
//                  &who=hunter|commuter|scooter (default all three) &lean=0.13 &steer=0.3
//   /?lab=sigil  — the sigil fully drawn, idle running (P1-03); freeze it with
//                  &blink=0..1&twirlL=0..1&twirlR=0..1, light the kada with &sheen=0..1 (P1-15)
// Used by tools/qa (screenshots) and by you, to see one thing at a time.

import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef } from 'react'
import { poseIdle, startIdle } from '../ui/sigil/idle'
import { Sigil, SIGIL_ORDER, type SigilHandle } from '../ui/sigil/Sigil'
import { Group, MeshBasicMaterial, PerspectiveCamera, Vector3, type Mesh } from 'three'
import { makeSet } from '../gl/parts/setkit'
import { buildCommuter, buildHunter, buildScooter } from '../gl/parts/bikes'
import { sceneLights } from '../engine/fx'
import { mixPose, newPose, POSES, useArm, type ArmAge } from '../gl/parts/arm'
import { buildFigure, FIG, useFigureSource, walk } from '../gl/parts/figure'
import { useCastBuilder, WHO as CAST, type CastFigure, type CastName, type Expression } from '../gl/parts/cast'
import { PICTOGRAPHS, pictographTexture } from '../gl/parts/pictographs'
import { painted, triSet, sharedUniforms } from '../gl/materials/painted'
import { Animator } from '../gl/motion/animator'
import { clip, sampleClip, sampleLift, useMotionLibrary } from '../gl/motion/clips'

const Q = new URLSearchParams(location.search)

function Lights() {
  const camera = useThree((s) => s.camera)
  useFrame(() => {
    if (Q.get('lab') !== 'cast') sceneLights.reset()
    if (Q.get('lab') !== 'cast') sceneLights.push(0.8, 1.0, 0.2, 6, 1, 0.9, 0.78, 5)
    if (Q.get('lab') !== 'cast') sceneLights.push(-1.2, 0.2, -0.8, 6, 0.6, 0.7, 0.9, 2)
    const m = camera.matrixWorldInverse
    sceneLights.select(camera.position.x, camera.position.y, camera.position.z)
    for (let i = 0; i < sceneLights.count; i++) {
      const p = sceneLights.pos[i]
      sceneLights.view[i].set(p.x, p.y, p.z, 1).applyMatrix4(m)
      sceneLights.view[i].w = p.w
    }
    sharedUniforms.uTime.value += 1 / 60
  }, -10)
  return <hemisphereLight args={['#b8b8c8', '#202024', 0.6]} />
}

// One arm at a time, placed as in the film: camera at the origin looking down −Z, the
// shoulder just below/behind the camera on the right, the hand out in front.
//   /?lab=arm&age=teen&pose=write&sleeve=1   (sleeve=1 adds the hoodie sleeve)
const AGE = (Q.get('age') ?? 'adult') as ArmAge
const POSE = (Q.get('pose') ?? 'point') as keyof typeof POSES

const CLOSE = Q.get('cam') === 'close'

function ArmBench() {
  const arm = useArm(AGE, { sleeve: Q.get('sleeve') ? '#1b1a1d' : '' })
  const pose = useMemo(newPose, [])
  const camera = useThree((s) => s.camera)
  useFrame(() => {
    mixPose(POSES[POSE], POSES[POSE], 1, pose)
    arm.setPose(pose)
    const s = arm.lengths.upper + arm.lengths.fore
    arm.place({
      shoulder: new Vector3(0.36 * s, -0.46 * s, 0.05),
      wrist: new Vector3(0.06 * s, -0.16 * s, -0.78 * s),
      pole: new Vector3(0.6, -1, 0.2),
      fingers: new Vector3(-0.25, 0.3, -1),
      palm: new Vector3(-0.3, -1, -0.1),
    })
    if (CLOSE) {
      // look down at the back of the hand from ~14 cm (nails, knuckles, pores)
      const h = arm.bones.hand_r.getWorldPosition(new Vector3())
      camera.position.set(h.x - 0.1, h.y + 0.09, h.z + 0.02)
      camera.lookAt(h.x - 0.02, h.y - 0.01, h.z - 0.1)
    }
  })
  return <primitive object={arm.root} />
}

function TexBench() {
  const sets = ['rock030', 'plaster001', 'woodfloor041', 'wood049', 'concrete034']
  const mats = useMemo(() => sets.map((s) => painted({ color: '#ffffff', roughness: 0.8, tri: { set: triSet(s), scale: 1.2 } })), [])
  return (
    <>
      {mats.map((m, i) => (
        <group key={i} position={[(i - 2) * 1.1, 0, -1.5]}>
          <mesh material={m} position={[0, 0.35, 0]}>
            <sphereGeometry args={[0.4, 64, 32]} />
          </mesh>
          <mesh material={m} position={[0, -0.45, 0]} rotation={[0.5, 0.6, 0]}>
            <boxGeometry args={[0.6, 0.6, 0.6]} />
          </mesh>
        </group>
      ))}
    </>
  )
}

// Every pose in FIG in a row, plus a walk, in profile (facing right), as flat black shapes —
// exactly how they will read as shadows on the frosted glass. &who=mother|child|toddler
const WHO = Q.get('who') ?? 'father'
const NAMES = [...Object.keys(FIG), 'walk']
function FigBench() {
  const src = useFigureSource()
  const camera = useThree((s) => s.camera)
  const figs = useMemo(() => {
    const material = new MeshBasicMaterial({ color: '#000000' })
    const o = { father: {}, mother: { scale: 0.93, sari: true }, child: { scale: 0.74, head: 1.15 }, toddler: { scale: 0.5, head: 1.32 } }[WHO] ?? {}
    return NAMES.map(() => buildFigure(src, { material, ...o }))
  }, [src])
  useFrame(() => {
    // far away with a narrow lens ≈ orthographic, so every figure is seen in true profile
    const cam = camera as PerspectiveCamera
    cam.fov = 4.2
    cam.far = 400
    cam.updateProjectionMatrix()
    cam.position.set((NAMES.length - 1) * 0.6, 0.9, 120)
    cam.lookAt((NAMES.length - 1) * 0.6, 0.9, 0)
    figs.forEach((f, i) => f.pose(NAMES[i] === 'walk' ? walk(0.9) : FIG[NAMES[i]], new Vector3(i * 1.2, 0, 0), new Vector3(1, 0, 0)))
  })
  return <>{figs.map((f, i) => <primitive key={i} object={f.root} />)}</>
}

// Mocap clips on our body (v2 motion pass): one figure per clip in a row, seen from the front
// (top row) and from the side (bottom row) as flat black shapes.
//   /?lab=mo&clips=walk,idle,dance_a&t=1.5    t = clip seconds (omit to play live)
//   &soft=1 runs the animator (springs, breath, drift); without it the raw clip is shown.
const CLIPS = (Q.get('clips') ?? 'walk,idle,dance_a,box_guard,sit_rise,laugh_b').split(',')
const T = Q.get('t')
function MoBench() {
  useMotionLibrary()
  const src = useFigureSource()
  const camera = useThree((s) => s.camera)
  const rows = useMemo(() => {
    const material = new MeshBasicMaterial({ color: '#000000' })
    return [0, 1].map(() => CLIPS.map((_, i) => new Animator(buildFigure(src, { material }), { seed: i, softness: Q.get('soft') ? 1 : 0, breath: Q.get('soft') ? 1 : 0, alive: Q.get('soft') ? 1 : 0 })))
  }, [src])
  const tmp = useMemo(() => ({ at: new Vector3(), face: new Vector3() }), [])
  useFrame((st, dt) => {
    const cam = camera as PerspectiveCamera
    cam.fov = 6
    cam.far = 400
    cam.updateProjectionMatrix()
    const w = (CLIPS.length - 1) * 1.6
    cam.position.set(w / 2, 1.9, 60)
    cam.lookAt(w / 2, 1.9, 0)
    const time = T ? Number(T) : st.clock.elapsedTime
    rows.forEach((row, r) =>
      row.forEach((a, i) => {
        const c = clip(CLIPS[i])
        sampleClip(c, time, a.target, true)
        a.lift = sampleLift(c, time, true)
        // top row faces the camera; bottom row is turned to show its right side
        a.update(T ? 1 / 60 : dt, tmp.at.set(i * 1.6, r === 0 ? 2.1 : 0, 0), r === 0 ? tmp.face.set(0, 0, 1) : tmp.face.set(-1, 0, 0))
      }),
    )
  })
  return <>{rows.flat().map((a, i) => <primitive key={i} object={a.fig.root} />)}</>
}

// The cast in a row under a warm key and a cool fill (see the header for the parameters).
const STRIP = Q.get('strip')?.split(',').map(Number)
const CAST_NAMES = (STRIP ? STRIP.map(() => Q.get('who') ?? 'yoki') : (Q.get('who') ?? Object.keys(CAST).join(',')).split(',')) as CastName[]
function CastBench() {
  useMotionLibrary()
  const make = useCastBuilder(CAST_NAMES)
  const camera = useThree((s) => s.camera)
  const people = useMemo(() => CAST_NAMES.map((n, i) => new Animator(make(n, { seed: i * 3 + 1 }), { seed: i })), [make])
  const tmp = useMemo(() => ({ at: new Vector3(), face: new Vector3(), head: new Vector3() }), [])
  useFrame((st, dt) => {
    const cam = camera as PerspectiveCamera
    const mode = Q.get('cam') ?? 'full'
    const gap = mode === 'face' ? 0.42 : STRIP ? 1.5 : 1.0
    const w = (CAST_NAMES.length - 1) * gap
    const turn = Number(Q.get('turn') ?? 0.35)
    const time = T ? Number(T) : st.clock.elapsedTime
    people.forEach((a, i) => {
      const c = clip(Q.get('clip') ?? 'idle')
      const t = STRIP ? STRIP[i] : time
      sampleClip(c, t, a.target, !c.full)
      a.lift = sampleLift(c, t, !c.full)
      a.fig.allFours = c.full
      a.update(T ? 1 / 60 : dt, tmp.at.set(i * gap, 0, 0), tmp.face.set(Math.sin(turn), 0, Math.cos(turn) * (mode === 'back' ? -1 : 1)))
      const f = a.fig as CastFigure
      for (const e of (Q.get('face') ?? '').split(',').filter(Boolean)) f.face(e.split(':')[0] as Expression, Number(e.split(':')[1] ?? 1))
    })
    people[0].fig.bonePos('head', tmp.head)
    const y = mode === 'face' ? tmp.head.y + 0.05 : 0.9
    cam.fov = 24
    cam.updateProjectionMatrix()
    // &dist= steps back for a bust (the portraits in tools/portraits)
    const d = Q.get('dist') ? Number(Q.get('dist')) : mode === 'face' ? 0.75 + w * 1.5 : Math.max(5, w * 1.45)
    cam.position.set(w / 2, y, d)
    cam.lookAt(w / 2, y, 0)
    sceneLights.reset()
    sceneLights.push(w / 2 - 2.2, y + 1.5, 2.6, 14, 1, 0.86, 0.7, 11)
    sceneLights.push(w / 2 + 3, y + 0.6, 0.5, 12, 0.5, 0.65, 1, 5)
    sceneLights.push(w / 2, y + 1.4, -2.2, 10, 1, 0.75, 0.5, 7)
  }, -20)
  return (
    <>
      {people.map((a, i) => <primitive key={i} object={a.fig.root} />)}
      {/* &key: a flat green ground instead of a floor, to cut the person out */}
      {Q.has('key') ? (
        <mesh position={[0, 0, -6]}>
          <planeGeometry args={[60, 60]} />
          <meshBasicMaterial color="#00ff00" toneMapped={false} />
        </mesh>
      ) : (
        <mesh rotation-x={-Math.PI / 2}>
          <planeGeometry args={[40, 40]} />
          <meshStandardMaterial color="#3a3836" />
        </mesh>
      )}
    </>
  )
}

// The five paintings side by side, unlit, on a sandstone colour, to judge what they say.
function PicBench() {
  const camera = useThree((s) => s.camera)
  useFrame(() => {
    camera.position.set(0, 0, 7.2)
    camera.lookAt(0, 0, 0)
  })
  return (
    <>
      {PICTOGRAPHS.map((p, i) => (
        <mesh key={p.id} position={[(i - 2) * 2.2, 0, 0]}>
          <planeGeometry args={[2.1, 2.1]} />
          <meshBasicMaterial map={pictographTexture(p)} transparent color="#ffffff" />
        </mesh>
      ))}
    </>
  )
}

// ── /?lab=bike — the two-wheelers side by side, with their triangle counts in the console ──
function BikeBench() {
  const camera = useThree((st) => st.camera)
  const who = (Q.get('who') ?? 'hunter,commuter,scooter').split(',')
  const group = useMemo(() => {
    const g = new Group()
    who.forEach((w, i) => {
      // each bike in its own set so its triangle count can be read off on its own
      const s = makeSet()
      const o = { lean: Number(Q.get('lean') ?? 0), steer: Number(Q.get('steer') ?? 0), lit: Q.has('lit') }
      if (w === 'hunter') buildHunter(s, o)
      else if (w === 'scooter') buildScooter(s, o)
      else buildCommuter(s, o)
      const b = s.build()
      // a row along x, each bike seen from its left side (front toward +x) unless cam=front/back
      b.position.x = (i - (who.length - 1) / 2) * 2.3
      b.rotation.y = Q.get('cam') === 'front' ? 0 : Q.get('cam') === 'back' ? Math.PI : Math.PI / 2 + (Q.get('cam') === 'side' ? 0 : -0.6)
      let tris = 0
      b.traverse((m) => { if ((m as Mesh).isMesh) tris += (m as Mesh).geometry.attributes.position.count / 3 })
      console.log(`bike ${w}: ${Math.round(tris)} triangles, ${b.children.length} draws`)
      g.add(b)
    })
    return g
  }, [])
  useFrame(() => {
    const span = who.length * 1.35 + 0.9
    const c = Q.get('cam') ?? 'three'
    if (c === 'side' || c === 'front' || c === 'back') camera.position.set(0, 0.7, span)
    else if (c === 'top') camera.position.set(0, span * 1.2, 0.01)
    else camera.position.set(span * 0.25, 1.4, span * 0.9)
    camera.lookAt(0, c === 'top' ? 0 : 0.55, 0)
  })
  return <primitive object={group} />
}

// ── /?lab=sigil — DOM only (no canvas): the sigil drawn in full, alive or frozen ──────────
function SigilBench() {
  const sig = useRef<SigilHandle>(null)
  useEffect(() => {
    const s = sig.current
    if (!s) return
    for (const p of SIGIL_ORDER) s.set(p, { draw: 1, alpha: 1, glow: p === 'kada' ? 0.6 : 0.15 })
    const q = new URLSearchParams(location.search)
    const num = (k: string) => (q.has(k) ? Number(q.get(k)) : null)
    if (num('sheen') !== null) {
      s.sheen(num('sheen')!, 1)
      s.halo(1)
    }
    // any freeze parameter → hold that pose; otherwise run the live idle loop
    if (['blink', 'twirlL', 'twirlR'].some((k) => q.has(k))) {
      poseIdle(s, { blink: num('blink') ?? 0, twirlL: num('twirlL') ?? 0, twirlR: num('twirlR') ?? 0 })
      return
    }
    return startIdle(s)
  }, [])
  return (
    <div className="loader is-waiting" style={{ background: '#0a0a0c' }}>
      <div className="loader-figure">
        <Sigil ref={sig} className="loader-sigil" stroke={2.2} />
      </div>
    </div>
  )
}

export function Lab({ name }: { name: string }) {
  if (name === 'sigil') return <SigilBench />
  return (
    <Canvas className="stage" camera={{ fov: 55, position: [0, 0, 0], near: 0.01, far: 50 }} onCreated={({ camera }) => camera.lookAt(0, -0.05, -1)} gl={{ antialias: true }} flat>
      <color attach="background" args={[name === 'fig' || name === 'mo' ? '#e9dcc4' : name === 'pic' ? '#b49a7a' : '#18181c']} />
      <Lights />
      <Suspense fallback={null}>
        {name === 'cast' ? <CastBench /> : name === 'arm' ? <ArmBench /> : name === 'fig' ? <FigBench /> : name === 'mo' ? <MoBench /> : name === 'pic' ? <PicBench /> : name === 'bike' ? <BikeBench /> : <TexBench />}
      </Suspense>
    </Canvas>
  )
}
