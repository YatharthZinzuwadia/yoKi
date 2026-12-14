# 00 — Action Plan

The single source for **what's done, what's next, and what (optionally) needs the creator**. It is updated at every milestone.

## Status at a glance

| Milestone | What | Status |
|---|---|---|
| **M0** | Doc pack v3 (this folder) · engine · loader/sigil/nav/cursor/text/sound systems · **Phase 01 playable** · Phases 02–05 as traversable blockouts · local image generator · QA tooling | ✅ done (2026-10-11) |
| **M1** | **Phase 01 polish to "locked"**: the 17-task punch list from the creator's first playthrough, in [`phases/p1-polish.md`](phases/p1-polish.md). Hands, entry transition, sigil likeness, cave art, gallery room, cabinet + physics, eyes v2, legible house, steamed mirror, infographics layer, sound, lock check. | ⏭ **in progress** |
| **M2** | **Phase 02 · The Many**: pop-up paper world, the three drawings, guitar landscape + harmonium + Casio keys with plucks, the court with the ball, the stage with Dharmesh and the Nataraja freeze, the first machine (beige PC, CRT globe zoom, code), the convergence vista, the thread sigil | ✅ **first pass built** (2026-12-09 night) |
| **M3** | **Phase 03 · The Law of Force**: night street with the Hanuman shrine, Ballers Club strobe time-slices, the wall of phones and three crisis doors, the graphic fight (blood physics), the ward (wall text, faces through membranes, the detaching shadow) | ✅ **first pass built** (2026-12-09 night) |
| **M4** | **Phase 04 · Love, Loyalty & the Cost of Staying**: cast figures (Sukki, Panditaein, Shivi, Kshitij, the group, Her) as posed MakeHuman bodies with hair/dresses/clothes; Sukki's room and the send-off; **the Hunter 350 crash**; Panditaein's long parallel; the terrace and Kshitij's decay; Shivi and the bite; the clearing; **the push and the fall** | ✅ **first pass built** (2026-12-09 night) |
| **M5** | **Phase 05 · The Throne**: the madness pit; the landing; what to carry; the cut (Gita 2.47, Krishna-blue light); **the hunger** (new scene `p5.hunger`: the desk above the night city); **the corpse mountain** (~1,700 instanced baked bodies); **the battered king on the throne** revealed by the out-of-body camera; he rises and walks on; the full sigil finale | ✅ **first pass built** (2026-12-09 night) |
| **V2** | **Motion pass (2026-12-10)**: mocap clip pipeline (CMU BVH → bone directions, 43 clips), Animator layers (crossfades, upper-body layers, breath, drift, look-at, spring follow-through, hit kicks), every live figure on it, spring camera (feed-forward, lead, bank, footsteps, handheld noise, per-key `hand`), ambience in the key scenes. See `docs/phases/v2-motion.md` | ✅ **built**, needs a real-GPU look |
| **M6** | Sound pass: per-scene beds and one-shots for 02–05 (✅ first pass: 17 new procedural one-shots + 4 beds), the creator's songs (✅ slots in `src/audio/music.ts`, files are his to add), the generative score, the laugh (procedural placeholder in) | ⏭ in progress |
| **FX** | **Flow and pages (2026-12-14)**: chapter ritual (arrival plates, teasers, seam matte, memory glide), procedural chapter score + UI sounds, strobe cap, Settings, About, Contact, Finish/credits, memory map, then/now rings. See `docs/phases/flow-and-pages.md` | ✅ **built** with sample copy and media, needs a real-GPU look |
| **M7** | Hardening: compatibility matrix (Chrome/Edge/Firefox/Safari; Win/macOS/Linux; DPR 1–3; 720p–5K), reduced-motion variant, no-WebGL fallback page with phase posters, a performance budget pass | planned |
| **M8** | Mobile: portrait recompositions of key shots, a lighter paint pass, touch reactions | planned |
| **M9** | Deploy to a free static host + custom domain (optional) | planned |

The order is built for momentum. Each milestone ends with screenshots (`yarn shots`) the creator can look at, and a playable build.

## What exists right now

**2026-12-09 night:** every scene of the take is built (first pass). Chapter 01 is polished (M1); Chapters 02–05 are first-pass scenes that need the creator's review on the real GPU. See `docs/phases/night-build.md` for what each scene contains, what is rough, and what to check first.

## What existed at M0

- **The whole take is traversable** from the loader to the summit. Built scenes render; unbuilt scenes are blockout stages that name themselves, so the pacing of the full film can already be felt.
- **Phase 01 (5 scenes)** is fully built:

  | Scene | What's in it |
  |---|---|
  | Cave | Filament, drips with sound, dust, three found objects with annotations (replaced 2026-12-10 by the ghodiyu, P1-21) |
  | Giant frame | Generated child portrait revealed by a light scan, the reflection, the flash white-out |
  | Gallery of the gaze | Flash-revealed generated photographs, 260 eyes opening in the walls, the photo counter |
  | House of frosted glass | Silhouette fight, the thrown plate shattering, the mother sliding down the wall, the height marks, the brother's hand |
  | The name | The kada hand writes `yoKi` in light; the kada sigil threshold |
- **Systems:**
  - film clock and scroll;
  - continuous camera track with hidden cuts;
  - look track;
  - painted-cinema post (sanitize → FXAA → Kuwahara paint + bloom → ink → grade with paper/grain/veils/CA);
  - fixed scene-light pool (no shader recompiles);
  - adaptive resolution;
  - shader warm-up during the loader;
  - procedural audio engine;
  - DOM statements and 3D-pinned annotations with counters;
  - sigil thresholds (all six states coded);
  - kada cursor;
  - collapsing nav pill;
  - debug HUD (`?debug`);
  - deep links (`?scene=p1.gallery`, `?t=12.5`).
- **Tooling:**
  - `yarn shots` (Playwright on the RTX 5050);
  - `tools/imagegen` (SDXL / RealVisXL V5.0, local);
  - `tools/qa/sigil-preview.mjs`.

## What the creator can give (all optional, none blocking)

The creator said (2026-10-12) recordings and photos come later. Until then everything is generated or sampled, and listed in the **placeholder register** (`09-assets-and-sourcing.md`, and `// PLACEHOLDER(creator):` comments in code). Already answered:
- **Wordmark:** keep `yoKi` with the capital K.
- **Body:** 5'9"–5'10", akhaada medium build, upright posture, slight belly, fair, classic Gujju look.
- **Names:** Sukki (Canada, Relationship A), Panditaein (2.5 years, Relationship B), Shivi (present).
- **The cast is fictional** and adult (19+).
- **Graphic content:** the crash and other violence and gore go to maximum intensity. The creator is willing to give more detail if asked.
- **His own site** for the loader/logo reference is **mithilamantra.com** (local source: `~/Desktop/work shi/mithilamakhana-frontend`).

## Decisions log
| Date | Decision |
|---|---|
| 2026-10-11 | v3 doc pack; one-shot POV film; graphic register; sound on; desktop first |
| 2026-10-12 | Renames; body description; kada on the right hand at every age; Phase 01 polished and locked before Phases 02–05 (shared systems may be built in parallel); mobile is Claude's call (after the Phase 01 lock); document-first workflow because of the creator's plan limits |
| 2026-12-09 (night) | **Whole film first pass.** The creator asked for the whole project to take shape overnight. Chapters 02–05 were built from their docs (28 scenes, no placeholders left), with a shared toolkit (`src/scenes/kit.ts`: baked crowds, camera-space hands, lights), a pose library (`src/scenes/poses.ts`), clothes/hair/dresses on the body builder, and 17 new procedural sounds. **Sigil v3:** a front-facing engraved portrait measured from his GitHub photo (68 landmarks), replacing the profile v2. **Music:** song slots for Vayudevtha (02), Rabbit Run (03), Let It Happen (04); files are his to add. A new scene `p5.hunger` (the desk above the night city) carries the money/power drive. Full log: `docs/phases/night-build.md`. |
| 2026-12-09 | **Story change:** he is alone now (the latest relationship ended), hungry for work, success, money and power. **New finale:** a beaten, battered king on a throne above a gory pile of bodies that stand for abandoned relations; then he walks on. The story will keep changing; docs follow his latest word. Image generation is parked: placeholder/online images are fine, he will swap them. Chapter 01 fixes this session: text rewritten to a calm, poetic voice (`11-voice.md`); the sigil redrawn as a stoic profile (v2); the house's stick-figure shadows replaced by real posed bodies; the cave paintings redrawn to tell the new arc, ending on the throne. |
| 2026-12-10 | **Chapter 01 opening replaced:** the cave goes. The chapter now opens on his real childhood: the **ghodiyu** (swinging cradle) before the TV, pampered first son in front, young orthodox parents fighting behind, a home of five with the grandparents, not told in order. Design in `phases/p1-the-name.md` §01.1, task **P1-21** in `phases/p1-polish.md`. The rest of Chapter 01 stays. Story updates for Chapters 02–05 are being collected chapter by chapter; docs first, then building. |
| 2026-12-10 | **Story updates, Chapters 02–05 (creator):** 02: nothing cut; Chapter 01-level polish and a real **dance** sequence (he danced professionally; capture his own dance with FreeMoCap). 03: order is flexible; presentation, fluidity, depth and emotion matter; the fight grows into **turf wars** (belts, sticks, bats, stumps; playgrounds, sabzi mandis, parking lots; police). 04: **he left Shivi** (breakups, his psychosis, pressure, lost friends, pride; Dehradun video call; the tattoo), worthy details shown, the rest as metaphor. 05: a **land of bodies**, dark-fantasy war ambience, a war-hurt fur-mantled king on a morbid throne, much higher model quality, and an **end page with Replay and Autoplay**. Docs only; nothing built yet. |
| 2026-12-11 | **P1-21 ghodiyu opening built. P2-01 dance sequence built** (studio, stage, class, cypher, ward). Next: P2-02, then Chapters 03 to 05 and the end page. |

## What Claude gathers or generates without asking

- **Photographs and drawings:** local SDXL. The prompts live in `tools/imagegen/prompts/*.json`.
- **Human figures (cast, crowds, the dead):** MakeHuman/MPFB2 (CC0) via scripted Blender, plus posed rigid-body piles.
- **Environments, props and particles:** procedural in code.
- **Textures/HDRIs (if needed):** Poly Haven / ambientCG (CC0).
- **Sound:** procedural synthesis, plus Freesound CC0 where a real recording is irreplaceable.
- **Licences:** everything is logged in `public/CREDITS.md`.

## Definition of done (the bar)

- The creator watches it end to end and feels it's *his*.
- No visible hitch anywhere in the take at 60 fps on the RTX 5050. The iGPU is degraded but smooth.
- Each phase holds at least one frame that would stand next to The Monolith Project or Artisans d'Idées.
- Every scene still reads with sound off.
