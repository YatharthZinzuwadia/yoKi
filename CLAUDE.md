# CLAUDE.md — working on yoKi

## Authority and attitude
- **The creator's latest message is the truth.** `docs/` is the working plan; rewrite it freely as decisions change. Rules in docs are recommendations.
- Don't flag every deviation or ask permission for creative calls. Decide, build, report in one line. Ask (AskUserQuestion) only when genuinely unsure.
- Content is intentionally **graphic and mature** (gore, horror, psychosis, death at maximum intensity; sensuality yes). The cast is **fictional, all adults 19+**. No explicit sex acts are depicted.
- The creator is on a limited plan: **document and plan before big work**, commit often, keep `docs/phases/p1-polish.md` progress ticked so any session can resume.
- Never touch `yoki-mythobiography-v2.0-final-vision-pack.zip` (the creator's backup).

## Roles and code rules
- **Claude owns all development and code decisions** (design of the code, fixes, refactors, checking changes, committing). The creator owns creative direction, storyline and instructions, runs the result and checks it. Decide and build; the creator will say if they dislike something. Still flag real risks (perf, compatibility, data loss) in one line.
- **Comment rule (hard, every code change):** put a short comment above every important block, function, variable or line saying what it does and why, precisely. Enough to understand the code without reading all of it; no padding, no restating the obvious. Keep existing comments accurate when code changes.
- Commit finished, working changes in small commits with clear messages; run `yarn typecheck` (and `yarn build` for risky changes) first.

## Skill routing (use only when the task matches)
Code edit → `code-comment-discipline`. New feature → `feature-dev`. Risky change before commit → `code-review` + `security-guidance`. Bug → `superpowers`. Library docs → Context7. 3D/shader/perf → `threejs-*` skills. Visual check → `playwright-cli`. Character motion / mocap / camera feel → `yoki-motion`. Blender → glTF export → `blender-web-pipeline`. Frame/memory/load traces → `chrome-devtools-mcp`. 2D UI/a11y → `web-design-guidelines`. UI design/polish/critique → `impeccable` (read `reference/craft-floor.md` before UI edits) + `taste-skill`; motion and interaction feel → `emil-design-eng`, `emil-animation-performance`, `emil-choreograph`, `emil-review-animations` (all in `.claude/skills`, MIT/Apache). Blender → `blender-agent-skills`. Full table: `tools/setup/global-claude-md.md`. Don't load skills for trivial edits or docs.

## Tooling (machine: Windows, HP Victus, RTX 5050, PowerShell)
- **Yarn only** for project dependencies and scripts (never npm/pnpm in instructions). Free/open-source only. Global CLIs (e.g. Playwright CLI) are installed with npm.
- `yarn dev` (:5173, add `?debug`), `yarn build`, `yarn typecheck`, `yarn shots [times]` (needs dev server running).
- Visual QA: use Playwright CLI (skill in `.claude/skills/playwright-cli`) or `yarn shots` (Windows-ready). Benches: `?lab=arm`, `?lab=tex`, `?lab=fig` (posed figures), `?lab=pic` (cave paintings). Always look at the screenshots after visual changes.
- Images: the old Linux RealVisXL scripts (`tools/imagegen/*.sh`) do not run on Windows. Use prompts for Perchance or set up a Windows generator. Blender 5.3 headless: `blender -b -P tools/blender/<script>.py` (MPFB2 imports from `bl_ext.blender_org.mpfb`).
- Installed agent skills live in `.claude/skills` (three.js/R3F, Playwright CLI, Web Interface Guidelines). Setup script: `tools/setup/install-agent-tools.ps1`.

## Architecture in one breath
`content/film.ts` lists every scene (length in units) → `engine/director.ts` keeps one film clock `t` from Lenis scroll → each scene in `scenes/pN/*.tsx` exports a `SceneSpec`. A spec has the component, camera keys (world space, scene-local `u`) and look keys. `scenes/index.ts` stitches them into one camera track, look track and fog track. Scenes are always mounted; `SceneRoot` toggles visibility; `useSceneFrame` runs only near the scene. The light count is fixed (`engine/fx.ts` sceneLights pool + hemi + one sun), so shaders never recompile mid-film. `Stage` compiles everything during the loader. DOM overlays read `film.onAfterFrame`.

## Shader rules
No `pow()` of possibly negative bases; clamp `1 - dot()` before `pow`; guard `atan(0,0)`. A single NaN pixel blacks the frame through bloom. Debug with `tools/qa/nan*.mjs`.

## Words
All on-screen text follows `docs/11-voice.md` (calm, poetic, concrete; no codes or shock lines).

## Where things are
- **Start of every session (Code tab, from 2026-12-10):** `docs/handoff/START-HERE.md`, then `docs/handoff/creator-context.md` (who the creator is, his standing rules and story decisions, carried over from the claude.ai Project memory). Sessions now run locally with a full shell: run git, `yarn dev`, builds and Blender directly; no commit scripts.
- **Resume here (v2, 2026-12-10):** `docs/phases/v2-motion.md` (the motion pass: what changed, what to check), the pipeline skill `.claude/skills/yoki-motion/SKILL.md`, the research `docs/research/animation-and-motion.md`. Before that: `docs/phases/night-build.md` (2026-12-09 night: every chapter built, first pass; what's rough and what to check first), then `docs/00-action-plan.md`. Chapter 01's punch list stays in `docs/phases/p1-polish.md`.
- People and camera: `src/gl/motion/` (channels, clips, animator: `drive`, `livePose`, `overlay`), `src/gl/CameraRig.tsx` (springs; per-key `hand`). Mocap: `tools/mocap/` (BVH → `public/motion/library.json`; bench `/?lab=mo`, `node tools/qa/lab-shot.mjs`).
- Chapters 02–05 code: `src/scenes/p2…p5/` (one file per scene or pair of scenes, each with a header). Shared: `src/scenes/kit.ts` (baked crowds, lights, camera space, `within()` for exit veils), `pov.ts` (POV hands), `poses.ts`, `draw.ts` (canvas drawings). Songs: `src/audio/music.ts` + `public/audio/music/README.md`. Sigil: `tools/sigil/`.
- Cloud QA (no GPU): `node tools/qa/cloud-check.mjs` (load + errors), `node tools/qa/cloud-shots.mjs p3.fight:1.6,2.25` (frames by scene id), `node tools/qa/flow-shots.mjs` (chapter ritual + every page). **Before shipping any UI change run `node tools/qa/hud-audit.mjs`** (overlap + clutter sweep of the whole film at 7 sizes; must report 0 intervals) and look at `tools/qa/hud-shots.mjs` frames. One voice at a time: `src/ui/hush.ts`.
- Chapter ritual, score and pages (2026-12-14): `docs/phases/flow-and-pages.md`. UX pass (menu drawer, morphing nav, before/after, tokens, the hover-lag fix): `docs/phases/ux-pass.md`. Page copy and sample media: `src/content/pages.ts`.
- 3D text: drei `<Text>` only with Latin text (troika fetches fallback fonts from the internet for missing glyphs and hangs offline); Devanagari/Gujarati go on canvas textures.
- How everything works (for the creator to learn): `docs/guides/05-how-it-was-built.md`. Update it when adding techniques.
- Status and next steps: `docs/00-action-plan.md`. Scene-level direction: `docs/phases/`. Creator identity markers: `docs/02-sigil-and-identity.md`.
