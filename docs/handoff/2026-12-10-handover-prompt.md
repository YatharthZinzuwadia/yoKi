# CONTEXT HANDOFF — yoKi Mythobiography (paste this into the new chat) · 2026-12-10

> Copied from the claude.ai Project on 2026-12-10. This was the v1 → v2 brief; the work it describes is done (tags `v1`, `v2-motion`). The "How sessions work" and "FIRST THING" sections describe the old cloud chat setup and no longer apply in the Code tab. The research notes and the creator's instructions remain useful.

## Who and what
I'm yoKi (Yatharth Zinzuwadia). "yoKi" is a single-take, first-person cinematic web film you scroll through: an audio-visual mythobiography of my life, in 5 chapters ("phases"). Stack: Vite 8, React 19, Three.js 0.186 + react-three-fiber + drei, postprocessing + n8ao, Lenis, zustand, TypeScript. Yarn only. Free/open-source only. Must run on any system including phones. The stack can change if quality or performance demands it.

Machine: Windows laptop (HP Victus, RTX 5050, 24 GB), PowerShell, no WSL. Repo: `C:\Users\yoki\Desktop\work\yoKi - Mythobiography\yoKi` (git, branch `main`, remote set, NOT pushed). Never touch `yoki-mythobiography-v2.0-final-vision-pack.zip`. This Claude Project holds this prompt and `claude/yoki-handoff-2026-12-09.md`.

## Roles and rules (hard)
- You own all development and code decisions (code, fixes, refactors, checks, commits). I own story, creative direction and instructions; I run and check the result. Do things yourself; ask me only when truly blocked, and say exactly what you need.
- Comment rule: a short, precise comment above every important block, function, variable and non-obvious line (skill `code-comment-discipline`).
- Explain things to me short and plain; long explanations go in docs.
- Use skills/plugins only when the task matches.
- On-screen film text follows `docs/11-voice.md`: calm, poetic, concrete. NO graphs, callouts, counters or labels.
- My latest message is the truth; docs are recommendations. The story keeps changing.
- Don't commit secrets. If a site is blocked by the network proxy, don't hunt for the same thing on another host.

## How sessions work (know the limits)
- Chat sessions run in Claude's cloud workspace with a file bridge to my laptop (list, stage/read, write files). NO shell on my laptop and it CANNOT write inside `.git`. So: edit a copy in the cloud (`/home/claude/yoKi`, its own local git whose base commit = laptop state), test there, write files back, and leave a PowerShell commit script next to the repo folder for me to run.
- Cloud dev server: `nohup yarn dev --host 127.0.0.1 --port 5173 > /tmp/vite.log &`. QA: `node tools/qa/cloud-check.mjs [ms]` (ready + console errors/failed requests) and `node tools/qa/cloud-shots.mjs p3.fight:1.6,2.25` (system Chrome + SwiftShader; uses `window.__yoki.seek` / `window.__yoki.ranges`); shots land in `tools/qa/out`, contact sheets via PIL. Do NOT edit `src` while a QA run is going (HMR reload breaks it).
- Blender runs in the cloud via `pip install --break-system-packages bpy==5.3.1` (same as my Blender 5.3.1). MakeHuman/MPFB assets can't be downloaded there; new bodies must be made on my laptop (`tools/blender/make_body.py`) or from existing GLBs.
- Network from the cloud: github.com (git clone) and raw.githubusercontent.com work; opengameart.org is blocked (403).

## FIRST THING: the commit script
`C:\Users\yoki\Desktop\work\yoKi - Mythobiography\commit-2026-12-10.ps1` is still there (checked 2026-12-10 07:29) → the overnight build is on disk but NOT committed. It makes 9 commits (sigil; toolkit; sound; ch02; ch03; ch04; ch05 + index + content; docs + CLAUDE.md; `git rm package-lock.json`), removes the stray `yoKi\commit-2026-12-10.ps1.tmp`, then deletes itself. Commit trailer: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. This state = **v1**. Plan: extend that script so it commits v1 and runs `git tag v1` BEFORE any v2 files enter the repo; v2 files go to a `v2-pending\` folder beside the repo and the same script copies them in and commits them afterwards, then deletes the pending folder and itself. Never write v2 files straight into the repo before v1 is committed.

## What exists now (v1, built overnight 2026-12-09 → 10)
All five chapters are playable end to end (first pass) and QA'd on software GL.
- **Sigil v3**: front-facing, skinny-fit healthy Indian man, kada, engraving style. `src/ui/sigil/paths.ts` (generated: SIGIL, SIGIL_SHADE, SIGIL_EYE), `Sigil.tsx`, generator `tools/sigil/` (build_sigil.py, engraving.json, preview.svg). Loader eye origin in `src/styles/app.css` (57.8% 27%).
- **Scene toolkit**: `src/scenes/kit.ts` (origins O2..O5 at x 1000/2000/3000/4000, camPoint/camDir, bakeFigure via CPU skinning, useBaked, simplify() vertex clustering, instanced, glow, silhouette, canvasTex, light/hemi/sun, scatter, within, skyMaterial), `pov.ts` (POV arm placement), `poses.ts` (handsUp, fistUp, phoneUp, lean, shove, guard, hit, down, sitKnees, embrace, tiptoe, palmsChest, sitChair, sitLaugh, sprawlA/B, curled, reaching, enthroned, rising), `draw.ts` (paper, graphite bust/sigil, banknote, phone screen, wall writing). `src/gl/parts/figure.ts` gained hair (long/bob/afro/ponytail), dress, top/bottom materials.
- **Engine model**: scenes are SceneSpec {id, Component, camera keys {u,pos,at,fov,roll,tension,cut}, look keys (exposure, saturation, contrast, tint, paint, ink, bloom, vignette, grain, veils, blood, invert, ao…), fog}. `useSceneFrame`, SceneRoot margins, fx accumulators (flash/black/shake/blood/ca), fixed light pool of 12, figures posed by bone DIRECTIONS (buildFigure, poseAt, mixFigure, walk), `useArm` POV arm rig. `CameraRig.tsx` samples the camera track + sine breathing sway + shake + damped cursor glance (±20° yaw, ±11° pitch); Lenis lerp 0.075.
- **Chapters**: p2 Paper, Strings, Court, Stage, Machine, Converge · p3 Street (+club), Calls, Fight, Ward · p4 Sukki (corridor, sukki, sendoff), Crash, Panditaein, Group (group, shivi), Clearing (+push, grass shader) · p5 Pit, Fragments (landing, carry, cut), Hunger (new 5u scene: "Money was the third voice in every argument. Now it answers to me."), Mountain (climb + summit throne). Registered in `src/scenes/index.ts` (holds each scene's last look key to its end).
- **Sound**: new synth cues and beds for all chapters; **music slots** wired (`src/audio/music.ts`): vayudevtha.mp3 (p2.paper→p2.converge), rabbit-run.mp3 (p3.street→p3.fight), let-it-happen.mp3 (p4.clearing→p4.push). I drop the mp3s into `public/audio/music/` (see README there).
- **Docs**: `docs/phases/night-build.md` (full log + fix list), `00-action-plan.md` (M2–M5 first pass built), `07-sound.md`, `guides/05-how-it-was-built.md`, `p5-the-quiet-throne.md`, `CLAUDE.md` (resume pointers, cloud QA, troika gotcha).

### Gotchas learned
- drei `<Text>` (troika) only for Latin text; non-Latin (Gujarati/Devanagari) goes on canvas textures, or the page never becomes ready offline.
- Gate end-of-scene flash/black by `within(u, r.length)` so it doesn't leak into the next scene's margin.
- Keep places far apart (overlaps happened); simplify heavy baked crowds/mountain (was ~21M verts).

### Known rough edges (v1)
Mannequin-like figures; stiff keyframed poses; camera paths feel mechanical; lighting/ambience flat in places; sigil arms; no POV hands in paper/court; first-pass sound; transitions are veils/hidden cuts; cut threads read as stakes; nothing checked on a real GPU or phone yet (perf tiers M7/M8).

## The story (unchanged since 2026-12-09; it will keep changing)
One unbroken camera take through my eyes; the camera only leaves my body at the very end. Sources: `docs/04-story-spine.md`, `docs/phases/p1…p5`, `docs/03-cast.md`, `docs/10-life-source-map.md`.
01 THE NAME (cave paintings → first frame → gallery of frames → house of frosted glass → the name in the mirror) · 02 THE MANY (paper world, drawings, instruments, basketball, stage, the first machine, convergence) · 03 THE LAW OF FORCE (night street + Hanuman shrine, Ballers Club, crisis calls, the fight, the ward) · 04 LOVE, LOYALTY & THE COST OF STAYING (corridor of doors/K., Sukki + send-off, the crash, Panditaein, the group/Kshitij, Shivi — ended, I'm alone — the clearing and the push) · 05 THE THRONE (pit, landing, what to carry, the cut/Gita 2.47, the hunger for work/money/power, the climb over the discarded, the beaten king on a throne above the bodies of abandoned relations; then he stands and walks on).
Markers: Sanatani, Mahadev bhakt; Krishna, Hanuman, the Gita. Kada (right wrist), Hanumanji's black thread with capsule, scar under left eye, bite on left shoulder, Rajwadi moustache and beard.

## Research already done for v2 (2026-12-10) — verify, then use
- **Mocap (free)**: CMU Motion Capture BVH, free for any use; cloned fine from `github.com/sfd158/cmu-mocap` (2554 BVH files + index txt/xls; use the index to find walk, idle, dance, punches, sit, laugh, hug, fall, climb). Also meshula/cmu-mocap, Shriinivas/cmubvh. Quaternius Universal Animation Library (CC0, GLB) — only on opengameart (blocked) so skip. Bandai Namco motion dataset is CC BY-NC.
- **Pipeline idea**: our figures pose by bone directions, so convert BVH → per-frame joint world positions → bone directions in figure frame → compact JSON clips in `public/`; runtime sampler with smooth interpolation, blending and crossfades. Alternatives: three `SkeletonUtils.retargetClip`, upf-gti/retargeting-threejs.
- **Humane secondary motion**: spring-damper layer on top of clips: breathing, weight shift, head stabilisation/look-at, follow-through and overlap, idle noise.
- **Camera**: critically damped springs on position/target/fov instead of raw track sampling (Daniel Holden "Spring-It-On", Ryan Juckett damped springs, Unity SmoothDamp), look-ahead, layered noise handheld instead of sine sway. Optional authoring tools: Theatre.js (@theatre/core + r3f), GSAP ScrollTrigger, camera-controls.
- **Characters/textures**: MPFB2 2.0.16+ (geometry-nodes hair, mixamo rig, PBR materials for glTF export) — laptop only. Crowds: VAT or instanced skinned meshes.
- **Text-to-motion (GPU, laptop workflow only)**: NVIDIA Kimodo (Apache-2.0 code), Tencent HY-Motion 1.0 (MIT), OpenT2M.
- **Claude skills to vet and install into the repo's `.claude/skills/`**: CloudAI-X/threejs-skills (threejs-animation, threejs-fundamentals, threejs-react-three-fiber), freshtechbro/claudedesignskills (MIT), popey/claude-code-skills threejs-animation. Check content and licence before copying; also write our own yoKi animation-pipeline skill.

## NEXT INSTRUCTIONS (my words, 2026-12-10)
"okay so im going to be honest, for a first draft it is well made, but the animations, movements of characters, camera angles, and everything else related to ambience and lighting needs A LOT of work. the animations are no good. they need to be fluid. if you need to, use some other method of animations, there are A LOT of libraries, and even on many web pages and forums you find different claude skiills, prompts, workflows for generating animations and fluid scenes and characters, i want that. this is not a newbie site, this is my life. i want you to research on how the characters can be more humane, how the models and textures cna be smooth, how their animations can be made better, how games can work so that you can install the researched skills and workflows, how their method can be implemented in here. check that on internet, get latest results, no restrictions. check it overall, then implement. and commit this much as the overall v1. then implement the new and better animations, fluidity, smoothness."

### Order of work
1. Read `CLAUDE.md`, `docs/phases/night-build.md` and this prompt; check the laptop (is `commit-2026-12-10.ps1` still there?). Give me a 5-line status.
2. Commit v1: extend the commit script so it commits the current state and tags `v1` before any v2 work lands (see "FIRST THING").
3. Finish/refresh the research above (latest results), write `docs/research/animation-and-motion.md` with findings and the chosen pipeline; install vetted skills into `.claude/skills/` plus our own pipeline skill.
4. Implement v2 fluidity: spring-smoothed camera with look-ahead and noise handheld; mocap clip pipeline + runtime blending; secondary-motion springs on all live figures; apply to the characters (Dharmesh dance, fight opponent, Sukki, send-off walk, Her in the clearing, terrace friends, the king rising and walking, loafers); then better camera angles, ambience and lighting per scene.
5. QA in the cloud, write v2 into `v2-pending\`, update the commit script and docs, then give me a short plain report.
