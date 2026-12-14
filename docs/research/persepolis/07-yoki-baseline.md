# A10 · yoKi: current experience design and technical state

> Deep-dive 07 (yoKi as it stands, for the comparison) of the Persepolis Reimagined teardown (2026-12-14). Start with the summary: [persepolis-getty-analysis.md](../persepolis-getty-analysis.md).
> Paths such as `data/…`, `scripts/…`, `beautified-…/` and `seq/…` point into the research workspace, which is kept in the project files under `Claude outputs/persepolis-recon/` (not in this repo). Screenshots named `NNN-…` are frames of the desktop walkthrough; a curated set is in [`shots/desktop/`](shots/desktop/), the full 140-frame set is in the project files.

Snapshot of `the yoKi repo` at e19ed23 (merged 2026-12-13); the newest docs are dated 2026-12-11. Paths are relative to the repo root, with `src/` and `docs/` dropped. **obs.** marks my own reading of the code or my own arithmetic, not something the docs state. Story beats are generic on purpose.

## 1. What the creator wants

- **Form and bar.** A first-person scroll film in one take ("you scroll, and you *are* him"), in five chapters. Success means the creator's own satisfaction. Every frame should be "a still from an exceptional animated film", visually above The Monolith Project and Artisans d'Idées [01-vision.md].
- **Look.** "Painted cinema": 3D rendered as illustration (paint, ink, paper grain). Colour "breathes between ink and daylight" [05-art-direction.md §1–2].
- **Register.** 18+ and graphic; horror without jump scares [01; 05 §7].
- **Words.** Calm, poetic, concrete, first person. Each scene gets at most one statement, one margin note, subtitles, and one context card at a new place. No graphs, callouts or counters [11-voice.md].
- **UI.** It "should almost disappear"; scroll is the only control [06-experience-ui.md §3]. An end page with Replay and Autoplay was added on 2026-12-10 [06 §End page].
- **Sound.** On by default, "half the film", yet every beat must read muted. Songs should lead whole moments inside chapters [07-sound.md; handoff/creator-context.md].
- **Pacing.** 10–14 minutes of scrolling. Each beat: establish → action → hold → motivated transition. One climax per chapter [04-story-spine.md §Pacing].
- **Smoothness first.** "A single hitch breaks the spell" [01]; done = no visible hitch at 60 fps on his RTX 5050 [00-action-plan.md].
- **Motion.** People and camera must be "fluid and humane". His v1 verdict: animation, camera, ambience and lighting "need a lot of work" [creator-context; phases/v2-motion.md].
- **Darkness.** Grim, never pitch-black [engine/fx.ts:36–38].
- **Reach.** Must run on any system, phones included [creator-context].
- **Time may jump.** The Chapter 01 opening is "not told in order"; in Chapter 03 "the order doesn't matter much"; a hidden cut may open onto a different space [00 decisions 2026-12-10; phases/p3-the-law-of-force.md:136; 04 §rule].
- **References.** Monolith, Artisans, mithilamantra.com (loader), Igloo, Lusion, Active Theory. Persepolis appears nowhere in the repo (obs.) [05 §8].

## 2. Experience flow today

**Loader** [ui/Loader.tsx; styles/app.css:35–74]
- An ink-black field. An engraved SVG portrait (the "sigil") traces its strokes at real progress, with a 000–100 counter in the corner. It breathes, curls its moustache and blinks while it waits [ui/sigil/idle.ts].
- Progress: 0–80% file loading, 88% textures uploaded, 97% the whole film's shaders compiled [gl/Stage.tsx:55–107].
- Then the wordmark signs itself (1.7 s) and the prompt appears: "click anywhere to enter · sound on", with a small 18+ content line [Loader.tsx:61–66,124–125].

**Start ritual** [Loader.tsx:73–94; app.css:64–72; gl/CameraRig.tsx:163–168]
- Click, Enter or Space unlocks audio and plays a swell and a breath.
- The sigil zooms ×18 into its eye over 2.2 s while the camera glides in from black over 3 s.
- Scroll unlocks only when the glide ends.
- No autoplay option and no scroll hint (obs.).

**The take.** 33 scenes, 236 units. One unit is 0.9 screens of scroll, so the page is about 213 screens tall, roughly 230,000 px at a 1080 px window (obs.) [content/film.ts:32–79; engine/scroll.ts:15–20].

| Ch | Name | Units | Scenes (units) |
|---|---|---|---|
| 01 | The Name | 38 (16%) | cradle room 12, frame 5, gallery 9, house 6, mirror 6 |
| 02 | The Many | 48 (20%) | paper 5, drawings 6, strings 5, court 6, dance 14, machine 6, converge 6 |
| 03 | The Law of Force | 40 (17%) | street 6, club 5, calls 6, turf war 16, ward 7 |
| 04 | Love, Loyalty & the Cost of Staying | 66 (28%) | corridor 6, relationship A 6+5, crash 6, relationship B 8, friends 7, relationship C 18, clearing 5, push 5 |
| 05 | The Throne | 44 (19%) | pit 7, landing 4, carry 4, cut 6, hunger 5, climb 9, summit 9 |

The doc targets were 15/18/18/27/20% [04 §Pacing].

**Ending**
- The camera leaves his eyes and floats; the king rises and walks toward the moon as it pulls back [scenes/p5/Mountain.tsx:483–506].
- The full sigil and wordmark fill the last 2.4 units. Then the scroll just stops and the nav pill reopens [content/copy.ts THRESHOLDS; ui/NavPill.tsx:26].
- The end page (Replay, Autoplay, credits) is designed but not built [06 §End page; phases/p5-the-quiet-throne.md "Resume note"]. Credits are excluded from hosting [firebase.json:4].

**Navigation**
- Scroll only: Lenis drives one smoothed film clock [scroll.ts; engine/director.ts].
- The pill's five chapter buttons, or keys 1–5 and 0, jump with a black cut of about 1 s (420 ms fade, jump, fade back) [scroll.ts:76–84,111–124].
- No scene menu, map or index. `?scene=`/`?t=` deep links work but aren't in the UI [scroll.ts:97–108].
- Progress is shown by a whole-take hairline with chapter ticks, a fill per chapter plus the label "0N · chapter name" in the open pill, and an age ruler in Chapter 01 only [NavPill.tsx; ui/info/Info.tsx].

**Linearity**
- The order is fixed on one track [film.ts]. Time jumps only within it:
  - the cradle scene is cut by 5 blinks, not in calendar order [scenes/p1/Ghodiyu.tsx:8,112];
  - the Chapter 01 age ruler jumps (0–6 → 9 → 4–13 → 7–12 → 14) [content/info.ts:6–12].
- After Chapter 01 nothing on screen says what age or year it is (obs.).

## 3. UI

- **Statements**
  - 41 in total (13/4/9/9/6 per chapter); 13 in Gujarati or Devanagari, 12 of them with an English mono subtitle (obs.) [copy.ts].
  - Fraunces italic, weight 340, `clamp(20px, 2.15vw, 38px)`, centred in the lower third by default, with high/mid/left/right variants and a dark style for paper scenes [app.css:78–98].
  - Scrubbed by scroll: fade, 10 px rise, 6 px blur clearing [ui/Overlays.tsx:13–38].
- **Chapter 01 only:** 5 rotated italic margin notes that reveal as if written, and 2 mono context cards top-left [info.ts; copy.ts; app.css:120,225]. Callout, counter and chart code exists but is unused [Overlays.tsx; info.ts `CHARTS = []`].
- **Titles.** No chapter title cards; the chapter subtitles in film.ts are never rendered (obs.). Chapters are marked by six sigil overlays (one a corner mini), 1.2–2.4 units each: the sigil re-traces, a new mark ignites over a tinted 86% backdrop, then it dissolves. Chapter 01 → 02 hands over on paper: the sigil turns to graphite and runs off-screen into Chapter 02's pencil line [copy.ts THRESHOLDS; Overlays.tsx:137–287].
- **Type:** Fraunces; IBM Plex Mono for all UI (10–12 px, lowercase, letter-spaced); Tiro Devanagari; Noto Serif Gujarati. All self-hosted [main.tsx:3–7].
- **Colours:** ink #0a0a0c, bone #ede6d6, ash #8e8b85, ember #ffcf8a, blood #b3001b [app.css:2–8].
- **Cursor ("kada").** An 18 px steel ring that trails the pointer and stretches with scroll. It tightens and shows a label only over the loader and nav. Nothing in the 3D world can be hovered or clicked (obs.) [ui/Cursor.tsx].
- **Nav pill.** Bottom-centre. Closed it is a 140×2 px hairline. It opens on hover, after 1.5 s without scrolling, and at the start and end, into a frosted pill with the sigil, five chapter bars, the chapter label and a 4-bar sound toggle [NavPill.tsx; app.css:143–182].
- **Settings.** Mute only (pill or M key), saved in localStorage [director.ts:113–139]. No settings panel, quality menu or captions toggle (obs.).
- **Responsive.** No breakpoints; clamp/vw/vh sizing, `100lvh` canvas, safe-area nav [app.css:32,145]. The native scrollbar stays visible (obs.).
- **No WebGL2:** one line of text [App.tsx:44–49].

## 4. Camera

- **Track.** One 55° camera, authored for 16:9 (scenes use 17–80°) [Stage.tsx:116]. All scene keys form one spline of position, aim, FOV, roll and `hand`, with per-key holds and hidden-cut keys [engine/track.ts; scenes/index.ts:25–39].
- **Rig v2** [gl/CameraRig.tsx:30–211]
  - Springs: half-lives 0.16 s (position), 0.11 s (aim), 0.22 s (FOV), 0.2 s (roll), aimed ahead so they don't lag the path.
  - Aim leads the travel by 0.22 s (≤0.7 m); the head banks into turns.
  - Footsteps at walking speed (0.72 m stride, 1.6 cm bob); breath (4 mm, about 14 a minute); handheld rotation noise.
  - `hand` scales all of this: 1 = his eyes, 0.15 = out of body, 0.2–0.8 = calm, 1.2–3.5 = rattled [Mountain.tsx:493; obs.].
- **Look-around.** The mouse turns the head ±20° yaw and ±11° pitch, eased and damped (reduced motion turns the body layers off). It was widened from ±4.5° after the creator said it felt locked [CameraRig.tsx:30–34,183–187; phases/p1-polish.md §3b]. It reads every pointer event, with no touch-specific handling (obs.).
- **Feel.** Smoothing is Lenis (lerp 0.075) → film clock (λ 14) → springs [scroll.ts:36–42; director.ts:59]. Speed is the visitor's; the gallery covers about 70 m in 9 units (obs.) [p1/Gallery.tsx:377–390]. The springs snap on cuts and on jumps over 0.5 units [CameraRig.tsx:103–117].
- **Narrow screens.** Below 16:9 the vertical FOV widens to keep the authored width, up to 100° [CameraRig.tsx:205–211].
- **Not built:** "settle into the nearest rest pose when scrolling stops" [06 §4 vs code, obs.]. When you stop, the frame stays alive: breath, handheld noise, idle figures, and dancers on a 120 BPM beat clock [guides/05-how-it-was-built.md; p2/Stage.tsx:419].

## 5. Transitions

- **Chapter 01: continuous, no cut keys (obs.).** The TV collapses to a dot that becomes the line leading to the first frame. You walk through a back-lit photo into the gallery, then on into the house and the mirror. The cradle scene cuts behind the child's blinks [Ghodiyu.tsx:9–12,360; p1/Frame.tsx:1–7].
- **Chapters 02–05: 33 hidden cuts (obs.).**
  - The outgoing scene ramps to black or white over its last 0.4–0.5 units (`within()` stops the ramp leaking into the next scene).
  - The next scene opens on a 0.6–1.0 veil that lifts in 0.3–0.7 units (up to 2).
  - So each transition costs about one unit, roughly 0.9 screens of scroll [scenes/kit.ts:286; e.g. p3/Street.tsx:213,247].
  - The build log admits these are veils, "not the continuous physical moves the story spine describes" [phases/night-build.md #7].
- **Grade and fog at a boundary.** The grade switches almost instantly under the veil; fog crossfades over up to 0.35 units each side [scenes/index.ts:51–56,68].
- **Chapter 04 → 05.** The push: a fall to black (1.4 units), then the pit opens over 1.8 units under a "shattered" sigil [p4/Clearing.tsx:218; p5/Pit.tsx:146].
- **Durations.** Nav jumps take about 1 s; doc 06 says 0.5 s. The entry takes 3 s [scroll.ts:111–124; Loader.tsx:84].

## 6. Lighting, atmosphere, post

- **Fixed light rig** [Stage.tsx:27–53; fx.ts:36–128]
  - One sky/ground hemisphere light with a raised floor, so no room goes black.
  - One shadow-casting sun or moon (2048² shadows).
  - 12 custom point lights picked each frame from up to 40 candidates.
  - The light count never changes, so nothing recompiles mid-film.
- **Materials:** a "painted" standard material with banding, rim light and triplanar CC0 textures [gl/materials/painted.ts].
- **Air:** dust visible only in light, beams, smoke, haze, insects (v2) [gl/parts/Dust.tsx; v2-motion.md].
- **Fog:** per scene, also used as the background; about 3–20 m in rooms, 30–300 m in daylight worlds [scene `fog:` specs].
- **Post chain** [gl/PostFX.tsx:33–61; gl/post/effects.ts]
  1. Half-float render, no MSAA.
  2. N8AO ambient occlusion.
  3. FXAA and a NaN-pixel guard.
  4. Kuwahara paint (radius ≤5) and bloom.
  5. Ink edges with a hand-drawn wobble.
  6. Grade: exposure, ACES, contrast, saturation, lift, paper, vignette, black/white/blood veils, invert, chromatic aberration, grain.
- **Looks:** 22 parameters keyed per scene [content/looks.ts]. The colour script runs ink/tungsten (01) → paper daylight (02) → sodium, magenta, blood (03) → a colour per relationship and a blown-out clearing (04) → inverted, ash, moon cyan (05) [05 §2].
- **Flash cap.** The rule is at most 3 flashes a second [05 §5]. The club strobe fires every 0.28 units of scroll, so a fast scroll can exceed it (obs.) [p3/Club.tsx:39,114–118].

## 7. Audio

- **Engine:** Web Audio, no files. Master → compressor → output, plus one generated 3.4 s reverb [audio/engine.ts:129–181].
- **Synthesis:** after the entry click, 14 looping beds and 69 one-shots are synthesised on the main thread, one per timeout slice, during the 3 s glide. Doc 08 says it happens during the loader; the cost is unmeasured (obs.) [engine.ts:152–170].
- **Beds** follow per-scene gain curves keyed to film time, so scrolling back reverses them: TV and drones, wind, the dance beat, club thump, fluorescent hum, flies [audio/cues.ts].
- **One-shots** fire when film time crosses a point going forward. Jumps over 1 unit are ignored, and nothing fires in reverse [engine/triggers.ts].
- **Mix.** Each cue gets a stereo pan and a reverb send. Mute fades the master. Audio suspends when the tab is hidden [engine.ts:176–240].
- **Songs.** Three slots (02, 03, and 04's clearing→push) play in real time, not scrubbed, inside their windows, with fades. No song files are present, so all three are silent [audio/music.ts; public/audio/music/].
- **Missing vs doc 07 (obs.):** per-scene reverbs, ducking under statements, 3D panning, a generative score with a motif. The summit laugh is a placeholder [09-assets-and-sourcing.md].

## 8. Assets and loading

- **`public/` = 21 MB (obs.):**
  - 25 GLBs (11.2 MB): 19 cast bodies, meshopt-compressed and quantized at 0.33–0.48 MB each; 6 uncompressed Blender exports (body, four POV arms, Chapter 01 props).
  - 70 WebPs (8.1 MB): 1K CC0 materials, cast textures, generated photos and drawings.
  - The motion library: 1.24 MB of JSON, 66 CMU clips.
  - No audio, KTX2 or Draco [gl/parts/cast.ts:221–225].
- **Everything loads upfront.**
  - Every scene mounts under one Suspense. All assets load, all textures upload, and all shaders compile before you can enter [Stage.tsx:64–133; gl/motion/clips.ts].
  - Nothing streams per chapter and nothing is disposed; scenes only toggle visibility within ±1.25 units of their range [scenes/SceneRoot.tsx:11–12].
  - Crowd baking (about 1,700 bodies) also runs at mount [night-build.md].
- **Memory, not measured in the docs:**
  - Textures: about 0.28 GB if every used WebP sits uncompressed on the GPU (obs.), against a ≤350 MB budget [08-tech-architecture.md §budget].
  - Audio buffers: about 50 MB (obs.).
  - The mountain is still "a few M vertices" [night-build #8].

## 9. Performance

- **Tier ladder** [quality-tiers.md; engine/quality.ts]

  | Tier | DPR | Paint radius | AO |
  |---|---|---|---|
  | 3 | native, within 3.7 MP | 5 | full |
  | 2 | 1.25 | 3 | half |
  | 1 | 1.0 | 2 | half |
  | 0 | 0.85 | off | off |

  - The start tier comes from the GPU name and touch input.
  - Auto mode: below 48 fps drop a tier; above 58 fps climb (resolution first, then a tier). At most one change every 2 s.
  - Tiers change only post-processing and resolution. Geometry and shadows stay the same (obs.).
- **Budgets:** ≤12 ms GPU at tier 1 and 1080p, ≤250 draw calls, ≤1.5 M triangles [08].
- **Measured once** (RTX 5050, 2560×1440): only two early Chapter 01 moments, before the current opening existed. Tiers 3/2/1/0 took 8.8/6.6/6.0/3.4 ms [quality-tiers §Results].
- **Unverified:**
  - Chapters 02–05 and the v2 motion pass were checked only on software GL ("Never checked on the real GPU yet").
  - The iGPU and phones are untested.
  - `yarn perf` (per-scene profiler) has no recorded results [night-build.md; handoff/START-HERE.md; tools/qa/perf.mjs].
- **Heaviest:** paint and AO [quality-tiers §Audit]; the 1,700-body mountain and 9,000-blade meadow are unmeasured [night-build #1].

## 10. Mobile

- **Policy:** the same film at a lower tier for now. Portrait reframing, a lighter paint pass and touch reactions come in M8 [06 §8; 00].
- **Today:** small touch screens start at tier 0, with no custom cursor and `lvh`/safe-area layout [quality.ts:55–59; Cursor.tsx:11].
- **Gaps (obs.):**
  - Portrait phones get up to a 100° FOV.
  - No breakpoints.
  - No cut in geometry or memory, and the whole film preloads even on cellular.
  - No touch-specific handling for the head glance.
  - The pill relies on hover or idle.
  - Never tested on a device.

## 11. Open problems and TODOs (docs)

- **Real-GPU check** of the camera springs, footsteps, frame time, and lighting tuned on software GL [START-HERE; v2-motion; night-build #1].
- **Chapter 01 sign-off;** the cradle opening and the dance await his look [p1-polish §4; 00].
- **Transitions:** Chapters 02–05 are veils, not physical moves [night-build #7].
- **People:** mannequin-like figures with featureless faces, slipping feet, static crowds [night-build #2; v2-motion].
- **Sound (M6):** generic beds for 02–05, empty song slots, no score, a placeholder laugh [night-build #5; 00].
- **Words:** margin notes and context cards only in Chapter 01 [night-build #6].
- **Finale:** `war.ts` is written but not wired in; the end page comes after it [p5 Resume note].
- **Later milestones:** M7 hardening (compatibility, reduced motion, no-WebGL page, performance pass), M8 mobile, M9 deploy (the CI needs a Firebase project) [00; .github/workflows].
- **Doc drift (obs.):** the README still calls 02–05 "blockouts"; doc 08 lists missing files; the motion library is 43 clips in the docs, 66 in the file.

## yoKi in one glance

1. A first-person one-take film driven only by scroll: 33 scenes, 236 units (about 213 screens), five chapters, 10–14 minutes.
2. The loader traces the sigil at real progress; a click starts a 3 s zoom through its eye, with sound on.
3. The only UI is a bottom pill: a progress hairline that opens into chapter jumps (about 1 s black cut) and a mute toggle. No scene map, settings or end page.
4. Words are sparse: 41 serif statements, plus Chapter 01-only notes, cards and an age ruler. No chapter title cards.
5. Chapters are marked by sigil overlays. Chapter 01 flows physically; 02–05 use 33 hidden cuts under about one unit of veil.
6. The camera is a spring rig with lead, bank, footsteps, breath and handheld noise, plus ±20°/±11° mouse look. It doesn't settle when you stop.
7. "Painted cinema": a fixed light rig, fog per scene, and AO → paint → bloom → ink → grade along 22 keyed look parameters.
8. Audio is fully procedural and keyed to scroll. The song slots are empty; score, ducking and spatial audio aren't built.
9. All 21 MB loads, compiles and stays resident upfront. Tiers change only post-processing and resolution.
10. One two-point real-GPU run so far, never a phone. Mobile, hardening, the end page and deploy are still ahead.
