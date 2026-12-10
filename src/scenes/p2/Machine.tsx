// 02.5 — The first machine. A child's bedroom floor at night: a beige PC tower lies open,
// dusty fan, ribbon cables, floppies scattered; the CRT on the desk hums. On its screen a globe
// turns and zooms down from space toward home (Ahmedabad), then the screen gives way to code.
// A phone bill is taped to the monitor's edge (age 12: he thought the internet was free).
// The cable becomes a circuit trace that climbs the wall, and one line of code walks along it.
// Late, a dim window labelled `nexushub` opens, flickers, and closes: praised, not enough.
//
// HOW: the CRT is a CanvasTexture redrawn every frame (globe → zoom → code). The trace is a
// glowing tube whose draw range follows u; the code is troika Text placed along the wall.

import { Text } from '@react-three/drei'
import { useMemo } from 'react'
import { BoxGeometry, CanvasTexture, CatmullRomCurve3, Group, Mesh, MeshBasicMaterial, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector3 } from 'three'
import { audio } from '../../audio/engine'
import type { SceneRange } from '../../content/film'
import { fx } from '../../engine/fx'
import { range, rng, smoothstep } from '../../engine/math'
import { makeTriggers } from '../../engine/triggers'
import { painted } from '../../gl/materials/painted'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { SceneSpec } from '../types'
import { canvasTex, FONT, hemi, light, O2, within } from '../kit'

const O = new Vector3(O2.x, 0, O2.z - 960)
const DESK = new Vector3(O.x, 0, O.z - 2.2)

/** Redraw the CRT for scene time u: a turning globe that zooms in, then green code. */
function drawCRT(ctx: CanvasRenderingContext2D, w: number, h: number, u: number) {
  ctx.fillStyle = '#04120c'
  ctx.fillRect(0, 0, w, h)
  const zoom = smoothstep(1.0, 2.6, u)
  if (u < 2.9) {
    const R = h * (0.32 + zoom * 2.6)
    const cx = w / 2, cy = h / 2 + zoom * R * 0.25
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cy, R, 0, Math.PI * 2)
    ctx.fillStyle = '#0a3550'
    ctx.fill()
    ctx.clip()
    // continents as drifting blobs; meridians and parallels in thin cyan
    const r = rng(4)
    const spin = u * 0.6
    ctx.fillStyle = '#2f7a4a'
    for (let i = 0; i < 9; i++) {
      const lon = r() * Math.PI * 2 + spin, lat = (r() - 0.5) * 2.2
      const x = cx + Math.sin(lon) * R * Math.cos(lat), y = cy - Math.sin(lat) * R
      if (Math.cos(lon) < 0) continue
      ctx.beginPath()
      ctx.ellipse(x, y, R * (0.12 + r() * 0.2), R * (0.08 + r() * 0.12), r(), 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.strokeStyle = 'rgba(127,255,212,0.35)'
    ctx.lineWidth = 1
    for (let k = -3; k <= 3; k++) {
      ctx.beginPath()
      ctx.ellipse(cx, cy, R * Math.abs(Math.cos(spin + k * 0.45)), R, 0, 0, Math.PI * 2)
      ctx.stroke()
      ctx.beginPath()
      ctx.ellipse(cx, cy - (k / 3.5) * R, R * Math.sqrt(1 - (k / 3.5) ** 2), R * 0.08, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.restore()
    // the target: a pulsing cross-hair on home
    if (zoom > 0.3) {
      ctx.strokeStyle = `rgba(255,140,26,${zoom})`
      ctx.lineWidth = 2
      ctx.strokeRect(w / 2 - 18, h / 2 - 18, 36, 36)
      ctx.fillStyle = `rgba(255,220,180,${zoom})`
      ctx.font = '16px monospace'
      ctx.fillText('ahmedabad', w / 2 + 26, h / 2 + 6)
    }
  } else {
    // the first code: green phosphor, a cursor blinking
    ctx.fillStyle = '#7fffd4'
    ctx.font = '18px monospace'
    const lines = ['C:\\> dir', ' GAMES     <DIR>', ' PAINT     <DIR>', ' HELLO.BAS', 'C:\\> type hello.bas', '10 PRINT "HELLO"', '20 GOTO 10', 'C:\\> _']
    const n = Math.floor(range(u, 2.9, 4.2) * lines.length)
    lines.slice(0, n + 1).forEach((l, i) => ctx.fillText(l, 24, 36 + i * 26))
  }
  // scanlines and the CRT's curve-dark corners
  ctx.fillStyle = 'rgba(0,0,0,0.18)'
  for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1)
  const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.7)
  g.addColorStop(0, 'rgba(0,0,0,0)')
  g.addColorStop(1, 'rgba(0,0,0,0.75)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
}

function Machine({ range: r }: { range: SceneRange }) {
  const beige = useMemo(() => painted({ color: '#d8ccb0', roughness: 0.6, bands: 0.1 }), [])
  const dark = useMemo(() => painted({ color: '#1e1c1a', roughness: 0.7 }), [])
  const wall = useMemo(() => painted({ color: '#3b4550', roughness: 0.92, detail: [0.1, 8, 0.1, 0.08] }), [])
  const floorM = useMemo(() => painted({ color: '#6a5a4a', roughness: 0.8, detail: [0.06, 14, 0.06, 0.08] }), [])
  const pcb = useMemo(() => painted({ color: '#1f6b3a', roughness: 0.5, metalness: 0.2, emissive: '#0a2a14', emissiveIntensity: 0.4 }), [])
  // the CRT screen: a canvas redrawn each frame (small: 384 × 288 is plenty for a CRT)
  const crt = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 384
    c.height = 288
    const t = new CanvasTexture(c)
    t.colorSpace = SRGBColorSpace
    return { c, ctx: c.getContext('2d')!, t }
  }, [])
  const bill = useMemo(
    () =>
      canvasTex(256, 360, (c, w, h) => {
        c.fillStyle = '#f2eee4'
        c.fillRect(0, 0, w, h)
        c.fillStyle = '#333'
        c.font = 'bold 18px sans-serif'
        c.fillText('TELEPHONE BILL', 18, 36)
        c.font = '13px monospace'
        ;['STD/ISD', 'INTERNET (DIAL-UP)', 'RENTAL', 'TAXES'].forEach((t, i) => c.fillText(t, 18, 80 + i * 26))
        c.font = 'bold 26px monospace'
        c.fillText('₹ ████', 60, 250)
        c.strokeStyle = '#c0101a'
        c.lineWidth = 4
        c.beginPath()
        c.ellipse(118, 240, 92, 34, -0.05, 0, Math.PI * 2)
        c.stroke()
      }),
    [],
  )
  // the trace: from the PC tower up the wall and along it (draws itself)
  const trace = useMemo(() => {
    const pts = [
      new Vector3(O.x - 0.6, 0.15, O.z - 1.6), new Vector3(O.x - 1.6, 0.05, O.z - 2.9), new Vector3(O.x - 2.3, 0.4, O.z - 3.45),
      new Vector3(O.x - 2.3, 1.6, O.z - 3.48), new Vector3(O.x - 1.0, 2.3, O.z - 3.48), new Vector3(O.x + 1.2, 2.3, O.z - 3.48), new Vector3(O.x + 2.6, 3.4, O.z - 3.48),
    ]
    return new Mesh(new TubeGeometry(new CatmullRomCurve3(pts, false, 'catmullrom', 0.1), 300, 0.012, 6, false), new MeshBasicMaterial({ color: '#7fffd4', toneMapped: false }))
  }, [])
  const traceCount = trace.geometry.index!.count
  // the open tower on the floor, its fan, the floppies
  const tower = useMemo(() => {
    const g = new Group()
    g.position.set(O.x - 0.5, 0, O.z - 1.2)
    g.rotation.y = 0.5
    const shell = new Mesh(new BoxGeometry(0.2, 0.42, 0.45), beige)
    shell.position.set(-0.1, 0.21, 0)
    shell.castShadow = true
    const board = new Mesh(new BoxGeometry(0.01, 0.36, 0.4), pcb)
    board.position.set(0.01, 0.21, 0)
    const fan = new Mesh(new TorusGeometry(0.05, 0.01, 8, 24), dark)
    fan.position.set(0.02, 0.32, 0.12)
    fan.rotation.y = Math.PI / 2
    g.add(shell, board, fan)
    for (let i = 0; i < 3; i++) {
      const rib = new Mesh(new BoxGeometry(0.005, 0.08, 0.3), painted({ color: '#9a9a9a', roughness: 0.6 }))
      rib.position.set(0.03 + i * 0.01, 0.1 + i * 0.04, 0)
      rib.rotation.x = 0.3 + i * 0.2
      g.add(rib)
    }
    const r = rng(8)
    for (let i = 0; i < 6; i++) {
      const fl = new Mesh(new BoxGeometry(0.09, 0.004, 0.09), painted({ color: ['#1b1b1d', '#2a4c8a', '#7a1f1f'][i % 3], roughness: 0.5 }))
      fl.position.set(0.3 + r() * 0.7, 0.002, -0.2 + r() * 0.6)
      fl.rotation.y = r() * Math.PI
      g.add(fl)
    }
    return g
  }, [beige, pcb, dark])
  const trig = useMemo(() => makeTriggers(), [])

  useSceneFrame(r, (u) => {
    const p = trig.step(u)
    hemi([0.03, 0.04, 0.06], [0.015, 0.012, 0.01])
    // the CRT is the room's light: cool blue-green on everything, flickering with the image
    drawCRT(crt.ctx, crt.c.width, crt.c.height, u)
    crt.t.needsUpdate = true
    const flick = 0.85 + 0.15 * Math.sin(u * 47) * Math.sin(u * 13)
    light(DESK.x, 1.15, DESK.z + 0.4, 5, u < 2.9 ? '#6fa8ff' : '#7fffd4', (u < 2.9 ? 2.4 : 1.3) * flick)
    // the old game's pixel light on the far wall (colour hops)
    const hue = ['#ff4fa3', '#4fd1ff', '#ffd24f'][Math.floor(u * 3) % 3]
    light(O.x + 1.8, 1.4, O.z - 2.8, 3, hue, 0.6)
    // a lamp outside the window, sodium, through the curtain
    light(O.x + 2.6, 2.2, O.z + 0.5, 6, '#ff8c1a', 0.6)
    const k = smoothstep(3.2, 5.0, u)
    trace.geometry.setDrawRange(0, Math.floor((traceCount * k) / 3) * 3)
    if (k > 0) light(O.x - 1.2, 2.2, O.z - 3.0, 3, '#7fffd4', 0.6 * k)
    if (trig.crossed(p, u, 0.3)) audio.cue('squeak', { gain: 0.08, rate: 3 })
    if (trig.crossed(p, u, 2.9)) audio.cue('clink', { gain: 0.3 })
    fx.flash += smoothstep(5.6, 6, u) * 0.9 * within(u, r.length)
  })


  return (
    <SceneRoot range={r}>
      {/* the room: floor, back wall, side wall, a window with the curtain drawn */}
      <mesh position={[O.x, 0, O.z - 1]} rotation-x={-Math.PI / 2} material={floorM} receiveShadow>
        <planeGeometry args={[7, 6]} />
      </mesh>
      <mesh position={[O.x, 1.5, O.z - 3.5]} material={wall} receiveShadow>
        <planeGeometry args={[7, 3]} />
      </mesh>
      <mesh position={[O.x - 2.4, 1.5, O.z - 1]} rotation-y={Math.PI / 2} material={wall}>
        <planeGeometry args={[6, 3]} />
      </mesh>
      <mesh position={[O.x + 3.2, 1.5, O.z - 1]} rotation-y={-Math.PI / 2} material={wall}>
        <planeGeometry args={[6, 3]} />
      </mesh>
      <mesh position={[O.x + 3.18, 1.6, O.z + 0.2]} rotation-y={-Math.PI / 2}>
        <planeGeometry args={[1.2, 1.3]} />
        <meshBasicMaterial color="#5a3010" toneMapped={false} />
      </mesh>
      {/* the desk and the CRT on it */}
      <mesh position={[DESK.x, 0.72, DESK.z]} material={dark} castShadow receiveShadow>
        <boxGeometry args={[1.6, 0.05, 0.7]} />
      </mesh>
      {[-0.75, 0.75].map((x) => (
        <mesh key={x} position={[DESK.x + x, 0.36, DESK.z]} material={dark}>
          <boxGeometry args={[0.05, 0.72, 0.65]} />
        </mesh>
      ))}
      <mesh position={[DESK.x, 1.0, DESK.z - 0.05]} material={beige} castShadow>
        <boxGeometry args={[0.52, 0.44, 0.48]} />
      </mesh>
      <mesh position={[DESK.x, 1.01, DESK.z + 0.191]}>
        <planeGeometry args={[0.42, 0.32]} />
        <meshBasicMaterial map={crt.t} toneMapped={false} />
      </mesh>
      {/* the bill taped to the monitor's edge */}
      <mesh position={[DESK.x + 0.33, 1.05, DESK.z + 0.18]} rotation-y={-0.25} rotation-z={0.06}>
        <planeGeometry args={[0.13, 0.18]} />
        <meshStandardMaterial map={bill} roughness={0.9} />
      </mesh>
      {/* keyboard */}
      <mesh position={[DESK.x, 0.76, DESK.z + 0.26]} material={beige}>
        <boxGeometry args={[0.46, 0.03, 0.16]} />
      </mesh>
      <primitive object={tower} />
      <primitive object={trace} />
      {/* the line of code walking along the trace */}
      <Text font={FONT.mono} fontSize={0.075} color="#7fffd4" position={[O.x + 0.1, 2.42, O.z - 3.46]} anchorX="center">
        {'const me = many.reduce((self, life) => self + life, "")'}
      </Text>
      {/* the stacks he learned, stamped small on the wall like paper seals */}
      <Text font={FONT.mono} fontSize={0.05} color="#9fb0c0" fillOpacity={0.6} position={[O.x + 1.9, 1.7, O.z - 3.46]} anchorX="center">
        {'react · next · node · .net'}
      </Text>
      <Text font={FONT.mono} fontSize={0.045} color="#9fb0c0" fillOpacity={0.45} position={[O.x + 1.9, 1.6, O.z - 3.46]} anchorX="center">
        {'nexushub — praised, not enough'}
      </Text>
    </SceneRoot>
  )
}

const v = (x: number, y: number, z: number) => [O.x + x, y, O.z + z] as const

export const machineSpec: SceneSpec = {
  id: 'p2.machine',
  Component: Machine,
  camera: [
    { u: 0, pos: v(0.4, 0.75, 0.6), at: v(-0.5, 0.15, -1.2), fov: 54, cut: true },
    { u: 1.0, pos: v(0.2, 1.1, -0.9), at: v(0, 1.0, -2.2), fov: 48 },
    { u: 2.6, pos: v(0.05, 1.1, -1.15), at: v(0, 1.0, -2.2), fov: 44, tension: 0.8 },
    { u: 3.6, pos: v(0.0, 1.15, -1.3), at: v(-1.8, 1.0, -3.2), fov: 52 },
    { u: 5.0, pos: v(0.4, 1.6, -0.6), at: v(1.2, 2.4, -3.5), fov: 54 },
    { u: 6, pos: v(0.6, 1.8, -1.2), at: v(2.6, 3.4, -3.5), fov: 54 },
  ],
  look: [
    { u: 0, veilBlack: 0.85, veilWhite: 0, exposure: 0.2, saturation: 1.05, contrast: 1.1, paint: 0.45, ink: 0.45, inkFar: 20, bloom: 0.7, vignette: 0.5, paper: 0.2, grain: 0.4, tint: [0.95, 1.02, 1.05] },
    { u: 0.5, veilBlack: 0 },
  ],
  fog: { color: '#05080b', near: 4, far: 18 },
}

