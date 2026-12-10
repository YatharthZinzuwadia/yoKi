---
name: yoki-motion
description: yoKi's character-motion and camera pipeline. Use when animating any person in the film (mocap clips, poses, crowds, look-at, hits), adding or converting motion capture (BVH, Kimodo/HY-Motion output), or changing how the camera moves (springs, handheld, cuts).
---

# yoKi motion pipeline (v2, 2026-12-10)

People in yoKi are MakeHuman bodies posed by **bone directions** in the figure's own frame
(+Y up, +Z facing, +X the figure's LEFT). Motion is layered on top of that. Read
`docs/research/animation-and-motion.md` for the why; this file is the how.

## Files
| What | Where |
|---|---|
| Channel format (20 unit vectors: 17 bone aims + hips/chest/head facing) | `src/gl/motion/channels.ts` |
| Clip library loader + Catmull-Rom sampler, `clipPose()` for baking | `src/gl/motion/clips.ts` |
| Animator (acts, crossfades, upper-body layers, breath, drift, look-at, springs, kicks), `drive()`, `livePose()`, `overlay()` | `src/gl/motion/animator.ts` |
| Solver (aim + twist + head turn + grounding + lift) | `src/gl/parts/figure.ts` (`poseM`) |
| BVH → clips converter and manifest | `tools/mocap/bvh_to_clip.py`, `tools/mocap/clips.json` |
| Built library (served) | `public/motion/library.json` |
| Camera (springs + feed-forward, lead, bank, footsteps, handheld noise) | `src/gl/CameraRig.tsx`; per-key `hand` in `src/scenes/types.ts` |
| Bench | `/?lab=mo&clips=walk,idle&t=1.2` (`&soft=1` = with the animator); `node tools/qa/lab-shot.mjs "lab=mo&clips=..." name` |

## Animate a person in a scene
```ts
useMotionLibrary()                                   // suspends until clips are loaded
const anim = useMemo(() => new Animator(fig, { seed: 7, breath: 1.2, softness: 1.1 }), [fig])
const KEYS: MKey[] = [
  [0,   { clip: 'idle', loop: true }],                // loops run on the wall clock (alive at rest)
  [1.5, P.shove, 0.15],                              // hand-made pose, 0.15 u crossfade
  [2.0, { clip: 'sit_rise', t0: 2, perU: 3.4 }],     // one-shot scrubbed by the scroll
  [3.0, { clip: 'sit_hang', loop: true, upper: { clip: 'laugh_b', loop: true }, upperW: 0.8 }],
]
// in useSceneFrame:
anim.lookAt = view.camera?.position ?? null; anim.lookWeight = 1   // eye contact
if (trig.crossed(p, u, HIT)) anim.kick('neck_01', 2, 0, -7)        // a blow: springs recover
drive(anim, KEYS, u, at, facing, personOffsetSeconds, (m) => overlay(m, P.hit, w))
```
- Walks: give the act `dist` (metres covered, from the scene's own path) instead of time, so the
  feet never slide, even when scrubbed: `{ clip: 'walk_her', loop: true, dist }`.
- Crowds: different `t0`, `mirror` on alternate people, a clock `offset` per person.
- Static crowds (instanced): bake frames with `useBaked({ a: clipPose('dance_club', 2.0) })`.
- A figure that only needs life on existing keyed poses: `livePose(fig, pose, at, facing, opts)`.
- Turning round: interpolate the facing angle (`face.set(sin a, 0, cos a)`); never flip it.
- Lying down (root rotation by the scene): call `anim.snap()` on the switch.

## Add motion capture
1. Put BVH files outside the repo (default `../mocap-src`, or set `YOKI_BVH_DIR`). CMU (Hahne
   conversion) is free for any use: `git clone --filter=blob:none --no-checkout
   https://github.com/sfd158/cmu-mocap` then `git checkout HEAD -- data/0NN/NN_MM.bvh`.
   The index is `cmu-mocap-index-text.txt`.
2. Look before choosing a range: `python tools/mocap/bvh_to_clip.py sheet file.bvh out.png 1.0`
   (front + side stick figures, one per second).
3. Add an entry to `tools/mocap/clips.json` (`src`, `start`, `end`, `loop`, optional `mirror`,
   `speed`). Loops are made seamless by the converter.
4. `python tools/mocap/bvh_to_clip.py build`, then check it on the bench.
5. Other skeletons (Kimodo SOMA, Mixamo): add a joint map to `SKELETONS` in the converter
   (aim pairs, facing joints, hip joints, feet, unit). Nothing else changes.

## Camera
- Author keys as before; the rig springs toward them with velocity feed-forward (no drag behind
  the path), leads the aim into travel, banks into turns, adds footsteps at eye height and
  walking speed, breath, and handheld rotation noise. `fx.shake` = authored amplitude, noise.
- Per key `hand`: 1 = his eyes (default), 0–0.3 = floating/out of body, 1.5–2.5 = rattled.
- Hidden `cut` keys and jumps > 0.5 u snap the springs.

## Rules
- Comment every important block (code-comment-discipline). Directions are figure-frame.
- Keep clip names in the manifest stable: scenes reference them by name (`clip()` throws on typos).
- Rebuild the library after manifest edits and commit `public/motion/library.json`.
