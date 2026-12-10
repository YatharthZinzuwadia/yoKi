# v2 — the motion pass (2026-12-10)

The creator, after v1: "the animations, movements of characters, camera angles, and everything
else related to ambience and lighting needs A LOT of work… they need to be fluid." v1 is tagged
`v1`; this is what changed on top of it. Research and reasoning: `docs/research/animation-and-motion.md`.
How to use it: `.claude/skills/yoki-motion/SKILL.md`.

## Read this first (5 lines)
1. **People move on real motion capture now**: 43 CMU clips (walks, idles, waiting, talking,
   sitting, laughing, crying, dancing, boxing, getting up, throwing), converted to our bodies.
2. **Every live figure has a living layer**: breath, slow drift, springs (arms trail the body,
   the head steadies), eye contact (look-at), and hits as spring kicks.
3. **The camera is a person's eyes**: it springs toward the authored path (corners rounded, no
   lag), leads into travel, banks into turns, steps when walking, breathes, and has handheld
   noise; out of his body at the summit it floats; the fight, crash, ward and pit are rattled.
4. **Ambience** in the key scenes: visible air in every light, a cold moon fill against Sukki's
   lamp, the string lights sway, a long-lens pull on Sukki's one look back.
5. Checked on software GL in the cloud only. **Check on the RTX 5050**: feel of the camera springs
   and footsteps at your scroll speed, and frame time with the animators running.

## Scene by scene
| Scene | Before | Now |
|---|---|---|
| p2.stage | Dharmesh blended between 4 hand poses | Real modern-dance capture (05_02 / 05_12) on the wall clock; the Nataraja freeze kept, and he looks at us in it; the kids follow ~0.4 s late, looser; haze in the spot |
| p3.street | Loafers in one lean pose, neck keyed | Each man stands around differently (waiting, shifting weight, talking) with the lean layered on top; their eyes follow us as we pass |
| p3.club | Three hand-made strobe poses | Strobe frames baked from real dance capture |
| p3.calls | Static poses | livePose: the friend on the floor sobs (deep breath), the shouter is out of breath |
| p3.fight | Pose keys | Boxer's guard (13_17) bobbing on the wall clock, the shove and a punch at us as overlays, each blow a spring kick (snap and recover), eye contact, breathing harder as it goes, moths under the lamp, the filmers sway; rattled handheld |
| p4.sukki | Pose keys | A real seated laugh (laugh over a sitting clip), eyes to the phone when it lights and following it to the wall, a flinch kick at the shatter, real crying after; lamp motes, cold moon fill |
| p4.sendoff | Hug pose, sine walk, flip turn | Breathing hug, an eased turn, a graceful walk paced by distance (no foot slide even scrubbed), the look back over her shoulder (look-at), and the camera's long-lens pull to catch it; dawn dust |
| p4.panditaein, p4.crash | Static | livePose (breath, drift) |
| p4.group | One laugh pose for everyone | Seven different seated laughs (offset, mirrored), glances at Kshitij, then quiet (chin in hand) as the light turns; insects round the bulbs, the string sways |
| p4.shivi | Pose | Springs, breath, she holds our eyes until the bite |
| p4.clearing / push | Static stand, instant turn | She waits like a person at the edge with the wind leaning her, turns round over a beat, finds our eyes, the embrace breathes, her weight goes into the push |
| p5.summit | Pose keys, sine walk | Heavy breath enthroned, rises on real get-up capture (111_09), turns round, walks on a heavy walk (137_42) paced by distance, face lifting to the moon; camera floats once it leaves his eyes |
| p1.house | Pose keys | Same timing through livePose: breath, follow-through on the jab and the slide down the wall |

## New files
| File | What |
|---|---|
| `src/gl/motion/channels.ts` | The 20-channel pose format, mixing, mirroring, the upper-body mask |
| `src/gl/motion/clips.ts` | Loads/decodes the library; Catmull-Rom sampling; lift and root motion; `clipPose` for baking |
| `src/gl/motion/animator.ts` | Acts and keys with crossfades and upper layers; the Animator (breath, drift, look-at, springs, kicks); `drive`, `overlay`, `livePose` |
| `src/gl/parts/figure.ts` | `poseM`: pelvis aim, hip/chest twist, head turn, lift |
| `src/gl/CameraRig.tsx` | The v2 camera (rewritten) |
| `src/engine/track.ts`, `src/scenes/types.ts`, `src/scenes/index.ts` | `crossesCut`; per-key `hand` |
| `src/lab/Lab.tsx` | `/?lab=mo` clip bench |
| `tools/mocap/` | BVH converter, clip manifest, README |
| `tools/qa/lab-shot.mjs` | Screenshot a lab bench in the cloud |
| `public/motion/library.json` | The clips (~820 KB) |
| `.claude/skills/yoki-motion`, `.claude/skills/blender-web-pipeline` | Pipeline skill (ours), Blender→glTF skill (MIT) |
| `docs/research/animation-and-motion.md` | Research and choices |

## Known rough edges / next
1. **Real-GPU check** of camera feel (spring half-lives are in `CameraRig.tsx`: `HL_POS`, `HL_AT`,
   footstep `BOB_Y`) and frame time.
2. Feet can still slip a little where a scene moves a person at a speed the clip wasn't captured at
   (only walks are distance-paced). Foot IK is the next step if it shows.
3. Bodies are still the MakeHuman base with tube clothes; faces featureless (needs MPFB2 outfits
   and hair on the laptop).
4. Beats CMU has no capture for (a Bollywood choreography for Dharmesh, the push, the bite, a
   two-person hug) are still hand poses with springs: Kimodo on the laptop can generate them.
5. Crowds (club, mountain) are still static baked frames (now from real capture).
