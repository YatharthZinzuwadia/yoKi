// 04.4 — Panditaein · the long parallel (Jan 2023 → ~mid 2025). A very long corridor of warm
// peach light. Two lines of light run side by side along the floor for a long time — two and a
// half years — and the camera moves slowly. Moments pass on either side like rooms seen from a
// train: her on tiptoe to kiss him (4'10½", her head at his chest); two cups; the floor plan
// of a future home drawn on a napkin; the two of them asleep under light through blinds. Then
// the conflict: in a small kitchen her shadow is small and his is huge ("Take it to a
// therapist. Not me."); then a stairwell of boxes — he carried them down. At the end the two
// lines stop running side by side: one goes on, the other turns away. Neither breaks.
//
// HOW: each moment is a lit alcove (a box room open to the corridor) holding posed bodies or
// props; the two floor lines are glowing strips whose far ends diverge on a curve.

// v2 motion: the kiss is posed through livePose (the two of them breathe and sway together).
import { useMemo } from 'react'
import { CatmullRomCurve3, Group, Mesh, MeshBasicMaterial, TubeGeometry, Vector3 } from 'three'
import { audio } from '../../audio/engine'
import type { SceneRange } from '../../content/film'
import { fx } from '../../engine/fx'
import { smoothstep } from '../../engine/math'
import { makeTriggers } from '../../engine/triggers'
import { buildFigure, FIG, useFigureSource } from '../../gl/parts/figure'
import { livePose } from '../../gl/motion/animator'
import { painted } from '../../gl/materials/painted'
import { SceneRoot, useSceneFrame } from '../SceneRoot'
import type { SceneSpec } from '../types'
import { canvasTex, glow, hemi, light, O4, silhouette, useBaked, within } from '../kit'
import { P } from '../poses'

const O = new Vector3(O4.x, 0, O4.z - 800)
const LEN = 70
/** The alcoves: z (relative to O), side, and what each holds. */
const ALCOVES = [
  { z: -9, side: -1, kind: 'kiss' },
  { z: -17, side: 1, kind: 'cups' },
  { z: -25, side: -1, kind: 'plan' },
  { z: -33, side: 1, kind: 'asleep' },
  { z: -43, side: -1, kind: 'kitchen' },
  { z: -53, side: 1, kind: 'boxes' },
] as const

/** His half of the kiss: holding her, head bowed to hers (a module constant: no per-frame object). */
const KISS_HIM = { ...P.embrace, neck_01: [0, 0.7, 0.7] as const }

function Panditaein({ range: r }: { range: SceneRange }) {
  const body = useFigureSource()
  const sil = useMemo(() => silhouette('#2a1a1a', [1, 0.75, 0.65, 0.8]), [])
  // the kiss: him (5'10") and her (4'10½" ≈ 0.84 of him) on tiptoe
  const kiss = useMemo(
    () => ({
      him: buildFigure(body, { material: sil, top: silhouette('#1c1c22', [1, 0.75, 0.65, 0.8]), bottom: silhouette('#14161c', [1, 0.75, 0.65, 0.6]) }),
      her: buildFigure(body, { material: sil, top: silhouette('#f2d8c8', [1, 0.75, 0.65, 0.8]), dress: 'long', scale: 0.84, hair: 'long' }),
    }),
    [body, sil],
  )
  const baked = useBaked({ lie: FIG.stand, lie2: P.curled })
  const walls = useMemo(() => painted({ color: '#d9a58a', roughness: 0.92, detail: [0.06, 3, 0.06, 0.08] }), [])
  const floor = useMemo(() => painted({ color: '#8a5a48', roughness: 0.35, metalness: 0.1 }), [])
  const wood = useMemo(() => painted({ color: '#6a4030', roughness: 0.5 }), [])
  const ceramic = useMemo(() => painted({ color: '#f4ece0', roughness: 0.3 }), [])
  const cardboard = useMemo(() => painted({ color: '#b08a5a', roughness: 0.9, bands: 0.1 }), [])
  const sheet = useMemo(() => painted({ color: '#efe2d4', roughness: 0.95 }), [])
  const plan = useMemo(
    () =>
      canvasTex(512, 384, (c, w, h) => {
        c.fillStyle = '#f4efe4'
        c.fillRect(0, 0, w, h)
        c.strokeStyle = '#2a3a8a'
        c.lineWidth = 3
        c.strokeRect(40, 40, w - 80, h - 80)
        c.beginPath()
        c.moveTo(w * 0.45, 40)
        c.lineTo(w * 0.45, h * 0.6)
        c.moveTo(40, h * 0.6)
        c.lineTo(w - 40, h * 0.6)
        c.moveTo(w * 0.7, h * 0.6)
        c.lineTo(w * 0.7, h - 40)
        c.stroke()
        c.fillStyle = '#2a3a8a'
        c.font = 'italic 22px serif'
        c.fillText('us', w * 0.2, h * 0.35)
        c.fillText('kitchen', w * 0.55, h * 0.35)
        c.fillText('balcony ☼', w * 0.15, h * 0.85)
        c.fillText('his desk', w * 0.75, h * 0.85)
      }),
    [],
  )
  // the two lines along the floor; the second turns away at the end
  const lines = useMemo(() => {
    const mk = (pts: Vector3[], col: string) => new Mesh(new TubeGeometry(new CatmullRomCurve3(pts), 400, 0.014, 5, false), new MeshBasicMaterial({ color: col, toneMapped: false }))
    const a = mk([new Vector3(O.x - 0.22, 0.01, O.z + 4), new Vector3(O.x - 0.22, 0.01, O.z - 40), new Vector3(O.x - 0.22, 0.01, O.z - LEN)], '#ffc4a3')
    const b = mk(
      [new Vector3(O.x + 0.22, 0.01, O.z + 4), new Vector3(O.x + 0.22, 0.01, O.z - 50), new Vector3(O.x + 0.5, 0.01, O.z - 58), new Vector3(O.x + 1.45, 0.01, O.z - 61), new Vector3(O.x + 1.45, 0.01, O.z - 61.2)],
      '#f2a0a8',
    )
    return { a, b, na: a.geometry.index!.count, nb: b.geometry.index!.count }
  }, [])
  // blinds: stripes of light over the sleepers (a canvas used as an additive overlay)
  const blinds = useMemo(
    () =>
      canvasTex(64, 256, (c, w, h) => {
        c.clearRect(0, 0, w, h)
        for (let y = 0; y < h; y += 20) {
          c.fillStyle = 'rgba(255,220,180,0.55)'
          c.fillRect(0, y, w, 9)
        }
      }),
    [],
  )
  // the kitchen: two flat shadows on the wall, hers small, his huge
  const shadows = useMemo(() => {
    const g = new Group()
    const m = new MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.65, depthWrite: false })
    const hers = new Mesh(baked.lie, m)
    hers.scale.set(0.8, 0.8, 0.01)
    hers.position.set(O.x - 3.45, 0.2, O.z - 43.6)
    hers.rotation.y = Math.PI / 2
    const his = new Mesh(baked.lie, m)
    his.scale.set(1.6, 1.6, 0.01)
    his.position.set(O.x - 3.45, 0.1, O.z - 42)
    his.rotation.y = Math.PI / 2
    g.add(hers, his)
    return g
  }, [baked])
  const trig = useMemo(() => makeTriggers(), [])
  const tmp = useMemo(() => ({ at: new Vector3(), face: new Vector3() }), [])

  useSceneFrame(r, (u) => {
    const p = trig.step(u)
    const cz = O.z + 4 - (Math.max(0, Math.min(u, r.length)) / r.length) * 60
    hemi([0.12, 0.08, 0.07], [0.06, 0.04, 0.035])
    // the corridor's warm ceiling lights, and each alcove's own lamp
    for (let z = 0; z > -LEN; z -= 10) light(O.x, 3, O.z + z, 9, '#ffcaa8', 2)
    light(O.x + 0.6, 0.6, O.z - 60, 6, '#f2a0a8', 3)
    light(O.x, 2.5, O.z - LEN, 10, '#f6e8dc', 2.5)
    ALCOVES.forEach((a, i) => {
      const sad = i >= 4 ? 1 : 0
      light(O.x + a.side * 2.4, 2.2, O.z + a.z + 0.6, 5, sad ? '#c8c0bc' : '#ffb894', 3.4)
    })
    // the kiss: her on tiptoe, his head bowed to her
    const kz = O.z + ALCOVES[0].z
    livePose(kiss.him, KISS_HIM, tmp.at.set(O.x - 2.6, 0, kz - 0.32), tmp.face.set(0, 0, 1), { seed: 91, breath: 1.3 })
    livePose(kiss.her, P.tiptoe, tmp.at.set(O.x - 2.6, 0, kz + 0.3), tmp.face.set(0, 0, -1), { seed: 92, breath: 1.3 })
    // the lines draw ahead of us; in the last stretch the second turns away
    lines.a.geometry.setDrawRange(0, Math.floor((lines.na * Math.min(1, (O.z + 8 - cz) / 74)) / 3) * 3)
    lines.b.geometry.setDrawRange(0, Math.floor((lines.nb * Math.min(1, (O.z + 8 - cz) / 74)) / 3) * 3)
    if (trig.crossed(p, u, 3.0)) audio.cue('whisper2', { gain: 0.08 })
    if (trig.crossed(p, u, 6.6)) audio.cue('thud', { gain: 0.25, rate: 2 })
    fx.flash += smoothstep(7.5, 8, u) * 0.6 * within(u, r.length)
  })

  return (
    <SceneRoot range={r}>
      <mesh position={[O.x, 0, O.z - LEN / 2]} rotation-x={-Math.PI / 2} material={floor} receiveShadow>
        <planeGeometry args={[3, LEN + 10]} />
      </mesh>
      <mesh position={[O.x, 3.2, O.z - LEN / 2]} rotation-x={Math.PI / 2} material={walls}>
        <planeGeometry args={[3, LEN + 10]} />
      </mesh>
      {/* corridor walls with an opening at each alcove */}
      {[-1, 1].map((s) => {
        const gaps = ALCOVES.filter((a) => a.side === s).map((a) => a.z)
        const segs: [number, number][] = []
        let z0 = 6
        for (const g of gaps) {
          segs.push([z0, g + 1.6])
          z0 = g - 1.6
        }
        segs.push([z0, -LEN - 6])
        return segs.map(([a, b], i) => (
          <mesh key={`${s}${i}`} position={[O.x + s * 1.5, 1.6, O.z + (a + b) / 2]} rotation-y={-s * Math.PI / 2} material={walls}>
            <planeGeometry args={[a - b, 3.2]} />
          </mesh>
        ))
      })}
      {/* each alcove: a little room open to the corridor */}
      {ALCOVES.map((a, i) => (
        <group key={i} position={[O.x + a.side * 2.6, 0, O.z + a.z]}>
          <mesh position={[a.side * 1.1, 1.6, 0]} rotation-y={-a.side * Math.PI / 2} material={walls}>
            <planeGeometry args={[3.2, 3.2]} />
          </mesh>
          <mesh rotation-x={-Math.PI / 2} material={floor}>
            <planeGeometry args={[2.2, 3.2]} />
          </mesh>
          {a.kind === 'cups' && (
            <>
              <mesh position={[0, 0.72, 0]} material={wood}>
                <cylinderGeometry args={[0.45, 0.45, 0.04, 32]} />
              </mesh>
              {[-0.12, 0.12].map((x) => (
                <mesh key={x} position={[x, 0.8, x]} material={ceramic}>
                  <cylinderGeometry args={[0.045, 0.04, 0.1, 16]} />
                </mesh>
              ))}
              <mesh position={[0, 0.36, 0]} material={wood}>
                <cylinderGeometry args={[0.04, 0.04, 0.72, 8]} />
              </mesh>
            </>
          )}
          {a.kind === 'plan' && (
            <>
              <mesh position={[0, 0.72, 0]} material={wood}>
                <boxGeometry args={[1.2, 0.04, 0.8]} />
              </mesh>
              <mesh position={[0, 0.745, 0]} rotation-x={-Math.PI / 2}>
                <planeGeometry args={[0.5, 0.38]} />
                <meshStandardMaterial map={plan} roughness={0.9} />
              </mesh>
            </>
          )}
          {a.kind === 'asleep' && (
            <>
              <mesh position={[0, 0.25, 0]} material={sheet}>
                <boxGeometry args={[1.6, 0.5, 2.1]} />
              </mesh>
              <mesh geometry={baked.lie2} material={sil} position={[-0.2, 0.52, 0.1]} rotation={[0, 0, Math.PI / 2]} scale={0.85} />
              <mesh geometry={baked.lie2} material={sil} position={[0.3, 0.52, 0]} rotation={[0, 0, Math.PI / 2]} />
              <mesh position={[0, 1.4, 0]} rotation-y={-a.side * Math.PI / 2}>
                <planeGeometry args={[2, 2.6]} />
                <meshBasicMaterial map={blinds} transparent blending={2} depthWrite={false} toneMapped={false} />
              </mesh>
            </>
          )}
          {a.kind === 'boxes' &&
            [0, 1, 2, 3, 4].map((k) => (
              <mesh key={k} position={[(k % 2) * 0.5 - 0.25, 0.2 + Math.floor(k / 2) * 0.4, (k % 3) * 0.3 - 0.3]} rotation-y={k * 0.3} material={cardboard}>
                <boxGeometry args={[0.5, 0.4, 0.4]} />
              </mesh>
            ))}
        </group>
      ))}
      <primitive object={kiss.him.root} />
      <primitive object={kiss.her.root} />
      <primitive object={shadows} />
      <primitive object={lines.a} />
      <primitive object={lines.b} />
      <mesh position={[O.x, 1.5, O.z - LEN - 4]} material={glow('#f6e8dc')}>
        <planeGeometry args={[3, 3]} />
      </mesh>
    </SceneRoot>
  )
}

const v = (x: number, y: number, z: number) => [O.x + x, y, O.z + z] as const

export const panditaeinSpec: SceneSpec = {
  id: 'p4.panditaein',
  Component: Panditaein,
  camera: [
    { u: 0, pos: v(0, 1.65, 4), at: v(0, 1.4, -6), fov: 56, cut: true },
    { u: 1.0, pos: v(0, 1.65, -4), at: v(-2.6, 1.4, -9), fov: 54 },
    { u: 2.0, pos: v(0.1, 1.65, -13), at: v(2.6, 1.0, -17), fov: 54 },
    { u: 3.0, pos: v(0, 1.65, -21), at: v(-2.6, 0.8, -25), fov: 52 },
    { u: 4.0, pos: v(0, 1.65, -29), at: v(2.6, 0.7, -33), fov: 52 },
    { u: 5.2, pos: v(0, 1.65, -39), at: v(-3.4, 1.8, -43), fov: 54 },
    { u: 6.4, pos: v(0, 1.65, -49), at: v(2.6, 0.6, -53), fov: 54 },
    { u: 8, pos: v(0, 1.4, -56), at: v(0.8, 0.0, -62), fov: 56 },
  ],
  look: [
    { u: 0, veilWhite: 0.9, veilBlack: 0, exposure: 0.35, saturation: 1.05, contrast: 1.04, tint: [1.08, 0.97, 0.92], paint: 0.55, ink: 0.4, bloom: 0.9, vignette: 0.45, grain: 0.3, paper: 0.25, bloodLeft: 0.35 },
    { u: 0.5, veilWhite: 0 },
    { u: 4.4, saturation: 1.0 },
    { u: 6, saturation: 0.55, tint: [0.98, 0.98, 1.0] },
  ],
  fog: { color: '#3a2420', near: 10, far: 50 },
}
