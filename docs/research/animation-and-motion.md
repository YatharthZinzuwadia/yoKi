# Animation and motion: research and the chosen pipeline (2026-12-10)

The creator's brief: v1's people move like mannequins and the camera like a dolly on rails.
Make the characters humane and the motion fluid, the way games and films do it; research
first, then build. This is what was found, what was chosen and why. The how-to for future work
is the skill `.claude/skills/yoki-motion/SKILL.md`.

## 1. What makes motion read as human (and what v1 lacked)

| Ingredient | Games/film practice | v1 | v2 |
|---|---|---|---|
| Primary motion | Motion capture, or keys by an animator | ~20 hand-made poses blended with smoothstep | **Mocap clips** (CMU) + hand poses for unique beats |
| Overlap / follow-through | Spring-damper layer on top of the base animation (spring bones, Houdini KineFX "Secondary Motion", Unity spring bones) | None: every bone lands at once | **Per-bone critically damped springs**: stiff core, loose hands, steady head |
| Breathing, idle drift | Procedural breath (chest, shoulders) + low-frequency noise so nobody freezes | None | **Breath + 3-sine drift**, per-person seed |
| Attention | Look-at controller on neck/head with limits, smoothed target | Neck keyed by hand | **Look-at** with human limits; the chest takes a third of a big turn |
| Reactions | Physics/impulses (hit reactions, ragdoll) | A "hit" pose | **Spring kicks** (impulse into the springs) + a pose overlay |
| Transitions | Crossfades, layered/masked blending (upper/lower body) | Pose lerp | **Crossfades between acts**, **upper-body layers** (a laugh over sitting) |
| Foot contact | Root motion / foot IK | Procedural sine walk | Walks **paced by distance** (clip speed from the capture), grounding |

## 2. Motion data (free)

- **CMU Graphics Lab Motion Capture Database**, BVH conversion by Bruce Hahne (cgspeed). CMU
  places no restrictions on the original data and Hahne adds none to the BVH conversion
  (READMEFIRST.txt in the copy). Copy used: `github.com/sfd158/cmu-mocap` (2,554 BVH + index).
  Partial clone works from the cloud (`--filter=blob:none`), only the needed files are checked out.
  CMU notes toe and hand joints are noisy: the converter smooths them.
- Alternatives seen: meshula/cmu-mocap, Shriinivas/cmubvh (categorised previews);
  adventuring/mocap; the 4TU FBX conversion is CC BY-NC (avoid); Bandai Namco dataset CC BY-NC
  (avoid); Quaternius' animation library is CC0 but only on opengameart (blocked from the cloud).
- **Text-to-motion (laptop, GPU)** for beats CMU does not have (a specific Bollywood move, the
  bite, the push): **NVIDIA Kimodo** (March 2026, v1.1 April 2026; code Apache-2.0, SOMA weights
  under the NVIDIA Open Model License, "ready for commercial use"; exports **BVH**; ~5 GB VRAM
  with 4-bit quantisation, fits the RTX 5050) and **Tencent HY-Motion 1.0** (Dec 2025, DiT flow
  matching, 200+ motion categories). Both feed the same converter once their skeleton is mapped
  (add a `SKELETONS` entry in `tools/mocap/bvh_to_clip.py`).

## 3. Retargeting: why directions, not three.js retargetClip

three.js `SkeletonUtils.retarget/retargetClip` exists but is known to be fiddly (bone rolls,
rest-pose differences; long forum threads, no official example), and `upf-gti/retargeting-threejs`
solves it with bind-pose alignment. yoKi's solver already poses by **bone directions**, which
sidesteps bone rolls entirely. So the pipeline is:

```
BVH ─FK─▶ joint world positions/rotations ─▶ per-frame heading frame (hip line, smoothed 0.4 s)
    ─▶ 17 bone directions + 3 facing vectors (hips, chest, head) in that frame
    ─▶ 30 fps, int8 unit vectors, base64 ─▶ public/motion/library.json (43 clips, ~820 KB)
runtime: Catmull-Rom between samples ─▶ animator layers ─▶ figure.poseM (aim, twist, head, ground)
```
Facing vectors add the twist a direction cannot carry (shoulders turning in a punch, a head
turning to look). Proportions never matter. Lift (jumps) and root motion are stored too.

## 4. Springs (the core of "fluid")

Daniel Holden's "Spring-It-On" (theorangeduck.com) gives an exact critically damped spring,
stable at any frame rate, parameterised by half-life: the same maths as Unity SmoothDamp and
Unreal's `CriticallyDampedSmoothing`/`CriticalSpringDamper`. Ryan Juckett's damped springs
derive the general (under/over-damped) case. Used for every bone channel and the camera.
A critically damped spring trails a constant-velocity target by about half-life / ln 2 seconds
(Unreal's docs say the same), so the camera aims its springs ahead by the goal's velocity
(**feed-forward**): smoothing without lagging into walls.

## 5. Camera

- Cinemachine's guidance: handheld reads as **rotation** noise more than position noise; use
  layered, non-repeating noise, not a sine.
- Squirrel Eiserloh, "Juicing Your Cameras With Math" (GDC 2016): shake from noise, scaled
  (trauma); smooth and continuous. v2 keeps the scenes' authored shake amounts but drives them
  with band-limited noise.
- First-person "eyes": footstep bob at the step rate (head drops at each footfall, sways at half
  the rate), a breath, banking into turns, aim leading the direction of travel.
- Per-key `hand` amount: 1 his eyes, ~0.15 out of body (the summit), 1.5–2.5 rattled.
- Considered, not adopted now: Theatre.js (visual keyframe editor for R3F; worth it if the creator
  wants to author camera moves by hand), GSAP ScrollTrigger (Lenis already drives the scroll),
  camera-controls (built for user-controlled cameras).

## 6. Skills (for Claude sessions)

| Skill | Source / licence | Status |
|---|---|---|
| threejs-* (animation, fundamentals, r3f, …) | CloudAI-X/threejs-skills, MIT | Already installed; identical to upstream (checked) |
| blender-web-pipeline | freshtechbro/claudedesignskills, MIT | **Installed** (Blender → glTF, bpy batch scripts, LODs; for the laptop body/outfit work). Content checked: no network calls |
| threejs-animation (popey/claude-code-skills) | MIT | Not installed: a copy of the CloudAI-X skill |
| gsap-scrolltrigger, react-spring-physics (freshtechbro) | MIT | Not installed: we use Lenis and our own springs |
| **yoki-motion** (ours) | this repo | **Written**: the pipeline above, step by step |

## 7. What next (needs the laptop)

1. **Bodies and faces**: MPFB2 (2.0.16+) outfits, geometry-nodes hair, PBR skin exported with a
   game-engine rig; same bone names keep everything above working.
2. **Kimodo** on the RTX 5050 for the specific beats (Dharmesh's Bollywood choreography, the
   push, the bite, the hug as a two-person motion), exported to BVH, mapped once.
3. **Foot IK** (two-bone IK on the legs against the ground) if sliding shows on real hardware.
4. **Crowds** that move: vertex-animation textures (VAT) baked from clips, if the club/mountain
   need motion rather than strobe frames.

## Sources
- CMU mocap BVH copy: https://github.com/sfd158/cmu-mocap ; https://github.com/Shriinivas/cmubvh
- Holden, Spring-It-On: https://theorangeduck.com/page/spring-roll-call
- Juckett, Damped Springs: https://www.ryanjuckett.com/damped-springs/
- Unreal CriticallyDampedSmoothing: https://dev.epicgames.com/documentation/unreal-engine/API/Runtime/Core/FMath/CriticallyDampedSmoothing
- Cinemachine noise profiles: https://docs.unity3d.com/Packages/com.unity.cinemachine@3.0/manual/CinemachineNoiseProfiles.html
- Eiserloh GDC 2016 (via Bevy's example): https://bevy.org/examples/camera/2d-screen-shake/
- Secondary motion overview: https://www.sidefx.com/docs/houdini/character/kinefx/secondarymotion.html
- Look-at controllers: https://docs.vulkan.org/tutorial/latest/Advanced_glTF/Procedural_Animation_IK/05_look_at.html
- Kimodo: https://research.nvidia.com/labs/sil/projects/kimodo ; https://huggingface.co/nvidia/Kimodo-SOMA-SEED-v1.1
- HY-Motion 1.0: https://arxiv.org/abs/2512.23464v1
- three.js retargeting discussion: https://discourse.threejs.org/t/fixing-skeletonutils-retarget-and-retargetclip-functions/65149
- Skills: https://github.com/cloudai-x/threejs-skills ; https://github.com/freshtechbro/claudedesignskills
