// 05.5 — The hunger (creator, 2026-12-09). He is alone now, and hungry: for work, for money,
// for power — as wants, not apologies. Night. A desk on a high ledge with nothing around it but
// a city below: one warm lamp, the laptop open (numbers climbing, code), contracts weighted by a
// watch, a stack of notes. We work. Then the camera lifts off the desk and looks out over the
// city — every lit window someone else's life — and the far, dark hill on the horizon that the
// next scene climbs. "Money was the third voice in every argument. Now it answers to me."
// (It answers Chapter 01: money was the third voice in his parents' fights.)
//
// HOW: the city is one InstancedMesh of boxes; lit windows are a second InstancedMesh of tiny
// emissive quads on the facades (instanceColor varies their warmth). The laptop screen is a
// canvas redrawn each frame (a chart that climbs, a terminal that scrolls).

import { useMemo } from 'react'
import { BoxGeometry, CanvasTexture, Color, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Vector3 } from 'three'
import { audio } from '../../audio/engine'
import type { SceneRange } from '../../content/film'
import { fx } from '../../engine/fx'
import { range, rng, smoothstep } from '../../engine/math'
import { makeTriggers } from '../../engine/triggers'
import { painted } from '../../gl/materials/painted'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { SceneSpec } from '../types'
import { banknote } from '../draw'
import { canvasTex, glow, hemi, light, O5, skyMaterial, within } from '../kit'

// (its own region, far to the side: the city must not overlap the mountain)
const O = new Vector3(O5.x - 1200, 60, O5.z - 400)

/** The laptop screen at scene time u: a revenue line that climbs, and a terminal beside it. */
function drawScreen(c: CanvasRenderingContext2D, w: number, h: number, u: number) {
  c.fillStyle = '#0b0e14'
  c.fillRect(0, 0, w, h)
  // the chart
  c.strokeStyle = '#7fffd4'
  c.lineWidth = 3
  c.beginPath()
  const n = 40
  const shown = Math.floor(range(u, 0.2, 3.6) * n)
  for (let i = 0; i <= shown; i++) {
    const x = 20 + (i / n) * (w * 0.55)
    const y = h * 0.8 - Math.pow(i / n, 1.6) * h * 0.6 - Math.sin(i * 1.7) * 8
    if (i === 0) c.moveTo(x, y)
    else c.lineTo(x, y)
  }
  c.stroke()
  c.fillStyle = '#e9c46a'
  c.font = 'bold 22px monospace'
  c.fillText(`₹ ${(Math.pow(range(u, 0.2, 3.6), 1.6) * 4.8).toFixed(2)} cr`, 24, 36)
  // the terminal
  c.fillStyle = '#9fb0c0'
  c.font = '13px monospace'
  const lines = ['$ deploy --prod', '✓ build 41s', '✓ 3 regions', '$ git push', 'contract: signed', 'invoice #0412: paid', '$ ship it']
  const k = Math.floor(u * 3)
  for (let i = 0; i < 7; i++) c.fillText(lines[(i + k) % lines.length], w * 0.64, 40 + i * 20)
}

function Hunger({ range: r }: { range: SceneRange }) {
  const sky = useMemo(() => skyMaterial([0.005, 0.008, 0.02], [0.02, 0.03, 0.06], [0.1, 0.07, 0.05]), [])
  const wood = useMemo(() => painted({ color: '#2a1a12', roughness: 0.4, bands: 0.08 }), [])
  const metal = useMemo(() => painted({ color: '#2a2a2e', roughness: 0.3, metalness: 0.8, rim: [0.9, 0.9, 1, 0.4] }), [])
  const gold = useMemo(() => painted({ color: '#d4af37', roughness: 0.25, metalness: 1, rim: [1, 0.9, 0.6, 0.6] }), [])
  const paperM = useMemo(() => painted({ color: '#e8e2d4', roughness: 0.9 }), [])
  const screen = useMemo(() => {
    const cv = document.createElement('canvas')
    cv.width = 512
    cv.height = 320
    const t = new CanvasTexture(cv)
    t.colorSpace = SRGBColorSpace
    return { cv, ctx: cv.getContext('2d')!, t }
  }, [])
  const notes = useMemo(() => canvasTex(256, 120, (c, w, h) => banknote(c, w, h, '#a6a0c8', '500')), [])
  // the city below: towers on a grid, windows lit at random
  const city = useMemo(() => {
    const rr = rng(141)
    const N = 900
    const towers = new InstancedMesh(new BoxGeometry(1, 1, 1), painted({ color: '#0e1016', roughness: 0.8 }), N)
    const wins = new InstancedMesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ toneMapped: false }), N * 6)
    const m = new Matrix4(), c = new Color()
    let w = 0
    for (let i = 0; i < N; i++) {
      const x = (rr() - 0.5) * 400, z = -30 - rr() * 380
      const h = 6 + rr() * rr() * 70
      const s = 6 + rr() * 8
      m.makeScale(s, h, s).setPosition(O.x + x, h / 2, O.z + z)
      towers.setMatrixAt(i, m)
      for (let k = 0; k < 6; k++) {
        if (rr() < 0.35) continue
        m.makeScale(1.2, 1.6, 1).setPosition(O.x + x + (rr() - 0.5) * s * 0.8, 3 + rr() * (h - 4), O.z + z + s / 2 + 0.05)
        wins.setMatrixAt(w, m)
        c.set(rr() < 0.8 ? '#ffcf8a' : '#cfe2ff').multiplyScalar(0.6 + rr() * 0.6)
        wins.setColorAt(w, c)
        w++
      }
    }
    wins.count = w
    towers.frustumCulled = wins.frustumCulled = false
    return { towers, wins }
  }, [])
  const trig = useMemo(() => makeTriggers(), [])

  useSceneFrame(r, (u) => {
    const p = trig.step(u)
    hemi([0.015, 0.02, 0.04], [0.02, 0.015, 0.01])
    drawScreen(screen.ctx, screen.cv.width, screen.cv.height, u)
    screen.t.needsUpdate = true
    // the lamp (warm, close) and the screen (cool, on our hands and face)
    light(O.x - 0.5, O.y + 1.4, O.z - 0.4, 3.5, '#ffcf8a', 3.4)
    light(O.x, O.y + 1.0, O.z - 0.6, 2, '#7fd8ff', 1.4)
    // the glow of the whole city from below
    light(O.x, O.y - 30, O.z - 60, 80, '#ff9a4a', 1.2)
    if (trig.crossed(p, u, 0.5)) audio.cue('clink', { gain: 0.15, rate: 0.6 })
    fx.black += smoothstep(4.6, 5, u) * within(u, r.length)
  })

  return (
    <SceneRoot range={r}>
      <mesh position={[O.x, 0, O.z - 100]} material={sky} renderOrder={-10}>
        <sphereGeometry args={[480, 32, 16]} />
      </mesh>
      <primitive object={city.towers} />
      <primitive object={city.wins} />
      {/* the ledge: a slab of dark stone hanging over the city, and the desk on it */}
      <mesh position={[O.x, O.y - 0.6, O.z - 0.2]} material={painted({ color: '#141416', roughness: 0.7 })}>
        <boxGeometry args={[6, 1.2, 5]} />
      </mesh>
      <mesh position={[O.x, O.y + 0.74, O.z - 0.7]} material={wood} castShadow receiveShadow>
        <boxGeometry args={[1.8, 0.06, 0.85]} />
      </mesh>
      {[[-0.85, -0.35], [0.85, -0.35], [-0.85, -1.05], [0.85, -1.05]].map(([x, z], i) => (
        <mesh key={i} position={[O.x + x, O.y + 0.36, O.z + z]} material={metal}>
          <boxGeometry args={[0.05, 0.72, 0.05]} />
        </mesh>
      ))}
      {/* the laptop: base and open lid with its live screen */}
      <mesh position={[O.x, O.y + 0.78, O.z - 0.62]} material={metal}>
        <boxGeometry args={[0.42, 0.018, 0.29]} />
      </mesh>
      <mesh position={[O.x, O.y + 0.92, O.z - 0.79]} rotation-x={-0.25} material={metal}>
        <boxGeometry args={[0.42, 0.28, 0.012]} />
      </mesh>
      <mesh position={[O.x, O.y + 0.92, O.z - 0.782]} rotation-x={-0.25}>
        <planeGeometry args={[0.39, 0.25]} />
        <meshBasicMaterial map={screen.t} toneMapped={false} />
      </mesh>
      {/* the lamp */}
      <mesh position={[O.x - 0.55, O.y + 1.05, O.z - 0.85]} material={glow('#ffcf8a')}>
        <coneGeometry args={[0.1, 0.14, 20, 1, true]} />
      </mesh>
      <mesh position={[O.x - 0.6, O.y + 0.9, O.z - 0.9]} material={metal}>
        <cylinderGeometry args={[0.01, 0.01, 0.3, 8]} />
      </mesh>
      {/* contracts under the watch, a stack of notes */}
      {[0, 1, 2].map((k) => (
        <mesh key={k} position={[O.x + 0.45 + k * 0.01, O.y + 0.772 + k * 0.002, O.z - 0.55 + k * 0.01]} rotation={[-Math.PI / 2, 0, 0.1 - k * 0.08]} material={paperM}>
          <planeGeometry args={[0.21, 0.29]} />
        </mesh>
      ))}
      <mesh position={[O.x + 0.48, O.y + 0.79, O.z - 0.5]} rotation-x={Math.PI / 2} material={gold}>
        <torusGeometry args={[0.022, 0.006, 8, 20]} />
      </mesh>
      {[0, 1, 2, 3, 4, 5].map((k) => (
        <mesh key={`n${k}`} position={[O.x - 0.35, O.y + 0.775 + k * 0.004, O.z - 0.45]} rotation={[-Math.PI / 2, 0, k * 0.04]}>
          <planeGeometry args={[0.15, 0.07]} />
          <meshStandardMaterial map={notes} roughness={0.85} />
        </mesh>
      ))}
    </SceneRoot>
  )
}

const v = (x: number, y: number, z: number) => [O.x + x, O.y + y, O.z + z] as const

export const hungerSpec: SceneSpec = {
  id: 'p5.hunger',
  Component: Hunger,
  camera: [
    { u: 0, pos: v(0.05, 1.3, -0.05), at: v(0, 0.9, -0.8), fov: 50, cut: true },
    { u: 1.6, pos: v(0.05, 1.25, -0.15), at: v(0, 0.92, -0.8), fov: 44 },
    { u: 3.0, pos: v(0.4, 1.6, 0.6), at: v(0, 0.5, -6), fov: 54 },
    { u: 5, pos: v(1.0, 2.4, 1.6), at: v(-20, -8, -160), fov: 58 },
  ],
  look: [
    { u: 0, veilBlack: 0.9, veilWhite: 0, exposure: 0.45, saturation: 1.1, contrast: 1.15, tint: [1.06, 0.98, 0.9], paint: 0.5, ink: 0.4, inkFar: 40, bloom: 1.3, vignette: 0.55, grain: 0.4, paper: 0.12, ca: 0, bloodLeft: 0, invert: 0 },
    { u: 0.4, veilBlack: 0 },
  ],
  fog: { color: '#120c0a', near: 60, far: 420 },
}
