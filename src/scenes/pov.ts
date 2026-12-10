// POV hands: place a real arm (gl/parts/arm.ts) in CAMERA space, so a hand stays in frame
// while the camera moves through the take. All inputs are camera-local (x right, y up, −z
// forward, metres); they are converted to world space each frame before the IK runs.

import { Vector3 } from 'three'
import type { ArmPose, ArmRig } from '../gl/parts/arm'
import { camDir, camPoint } from './kit'

export type V = readonly [number, number, number]

export interface PovArgs {
  /** Shoulder joint, camera-local. Right shoulder ≈ (0.2, −0.3, 0.1). */
  shoulder: V
  /** Wrist target, camera-local. */
  wrist: V
  /** Which way the elbow bends (camera-local direction). */
  pole?: V
  /** Where the fingers point (camera-local direction). */
  fingers: V
  /** Where the palm faces (camera-local direction). */
  palm: V
}

const s = new Vector3(), w = new Vector3(), pl = new Vector3(), f = new Vector3(), pa = new Vector3()

/** Place `arm` from camera-local args (call every frame from useSceneFrame). */
export function povPlace(arm: ArmRig, a: PovArgs, pose?: ArmPose) {
  if (pose) arm.setPose(pose)
  arm.place({
    shoulder: camPoint(a.shoulder[0], a.shoulder[1], a.shoulder[2], s),
    wrist: camPoint(a.wrist[0], a.wrist[1], a.wrist[2], w),
    pole: camDir(...(a.pole ?? ([0.6, -0.8, 0.2] as V)), pl),
    fingers: camDir(a.fingers[0], a.fingers[1], a.fingers[2], f),
    palm: camDir(a.palm[0], a.palm[1], a.palm[2], pa),
  })
}

/** Blend two camera-local arg sets (k 0..1), e.g. a punch from guard to impact. */
export function mixArgs(a: PovArgs, b: PovArgs, k: number): PovArgs {
  const m = (x: V, y: V): V => [x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k, x[2] + (y[2] - x[2]) * k]
  return {
    shoulder: m(a.shoulder, b.shoulder),
    wrist: m(a.wrist, b.wrist),
    pole: m(a.pole ?? [0.6, -0.8, 0.2], b.pole ?? [0.6, -0.8, 0.2]),
    fingers: m(a.fingers, b.fingers),
    palm: m(a.palm, b.palm),
  }
}
