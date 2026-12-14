# Flow and pages (2026-12-14)

The chapter ritual from the Persepolis teardown (`docs/research/persepolis-getty-analysis.md` §19), the score, and the site's standard pages. Built after the creator's answers to §20: no camera stops; a map menu only if it never interrupts the five-chapter flow; calm camera and then/now rings left to Claude; samples for all media and copy; procedural stems until real music arrives.

## What was built

| Piece | Where | What it does |
|---|---|---|
| Chapter ritual config | `src/content/flow.ts` | seam matte colour/length per chapter, plate and teaser lengths, memory-glide windows, when the finish opens |
| Flow director | `src/engine/flow.ts` | per frame: `flow.calm`, the seam matte (scrubbed close, timed reveal from the centre), arrival and finish beats, visited chapters (localStorage) |
| Seam matte | `src/gl/post/effects.ts` (grade pass) | an fbm-warped radial front: ink bleeding in (into 03, 04) or mist (into 05). 01 → 02 keeps its paper handover |
| Memory glide | `src/gl/CameraRig.tsx` | `flow.calm` fades handheld, breath, steps, lead and bank, halves the glance. Settings → steady camera pins it on |
| Arrival plate + teaser | `src/ui/ChapterPlate.tsx` | numeral in a kada ring, chapter name assembling letter by letter, subtitle rising word by word (time-based); a "next" teaser with a filling ring near each seam |
| Strobe cap | `src/scenes/p3/Club.tsx` | at most 2.8 flashes per second in real time, however fast the scroll; calm flashes softens it |
| Score | `src/audio/stems.ts`, `engine.ts` | five procedural stems (75 BPM, 19.2 s loops) on one transport, 3 s crossfades by chapter, ducked under songs; a UI palette (hover ×3, click, open, close, arrive, seam). A `file` on a stem swaps in a real track |
| Settings | `src/engine/settings.ts`, `ui/pages/SettingsPage.tsx` | score / ambience / effects levels, UI sounds, steady camera, calm flashes, text size, quality pin; saved per browser |
| Pages | `src/ui/pages/*`, `src/styles/pages.css` | About, Contact, Finish (credits), Settings, Memory map. Hash routes (`#about` …), Back and Esc close, the film's scroll is held and its rendering pauses once covered |
| Then/now rings | `src/ui/Memories.tsx` | rings pinned to the gallery's photos; click opens the photo through an iris with a then/now switch |
| Copy and media | `src/content/pages.ts`, `public/images/placeholder/` | **all sample**: replace text there and drop real photos over the placeholder SVGs |
| QA | `tools/qa/flow-shots.mjs` | start screen, plates, teaser, matte, ring, every page, the ending |

## Motion language

Two house curves shared by CSS and JS: `--ease-io` `cubic-bezier(.3,0,.25,1)` and `--ease-glide` `cubic-bezier(.2,0,0,1)`. Durations on 0.3 / 0.6 / 0.9 / 1.2 s. Transforms and opacity only. Nothing bounces. Text reveals are timed, never scrubbed. Pages rise as a sheet with a curved leading edge; photos open through an iris; the ending opens through an iris into the present-day photo. Reduced motion turns travel into fades.

## For the creator to replace

- `src/content/pages.ts`: About text, contact address (placeholder `hello@yoki.example`), social links, credits, closing line, then/now captions.
- `public/images/placeholder/present-day.svg` (the ending photo) and `portrait.svg` (About): replace with real photos (or change the paths).
- Music: set `file` on any stem in `src/audio/stems.ts` (file in `public/audio/music/`).

## To check on the real GPU

- The seam matte's feel (speed, softness) at 03, 04, 05; the arrival plate's timing after each seam.
- The memory-glide windows: are any of them too still, or should more passages glide?
- Stem loudness against the beds (one-shot levels unchanged).
