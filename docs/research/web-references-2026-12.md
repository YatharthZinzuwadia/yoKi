# Web references, round 2 (2026-12-14 night)

The creator asked for more references and "world class, professionally designed". These are the
sources looked at and what yoKi takes from each. Study the choreography, never clone the visuals.
The main reference stays Persepolis Reimagined (`docs/research/persepolis-getty-analysis.md`).

## Sources

| Source | What it is | What we take |
| --- | --- | --- |
| [Getty Presents: Mesopotamia](https://www.webbyawards.com/crafted-with-code/getty-presents-mesopotamia) (Webby, same studio family as Persepolis) | scroll timeline over close-up object renders | crossfades are coded, not baked into video; one timeline over ordinary scrolling; AVIF images for weak connections |
| [Codrops: cinematic 3D scroll with GSAP](https://tympanus.net/codrops/2025/11/19/how-to-build-cinematic-3d-scroll-experiences-with-gsap/) | tutorial with two demos | **uneven shot lengths** (1, 1, 2, 3.5, 1) so pacing breathes; camera position and look-at on separate tracks (we already do); one steady constant motion under the shot changes; text per chapter fades in, holds, fades out inside its own slice; zero-padded progress label |
| [Codrops: scroll-revealed WebGL gallery](https://tympanus.net/codrops/2026/02/02/building-a-scroll-revealed-webgl-gallery-with-gsap-three-js-astro-and-barba-js/) | gallery + page transitions | page transitions keep the canvas alive under the DOM swap (our sheets already do this) |
| [Awwwards: cinematic transitions (Soul Aether)](https://www.awwwards.com/inspiration/cinematic-transitions-soul-aether), [interactive graphic novel](https://www.awwwards.com/inspiration/interactive-graphic-novel), [immersive experience](https://www.awwwards.com/inspiration/immersive-experience) | curated inspiration | transitions read as cuts in a film (dip, matte, iris), never as UI slides |
| [Awwwards film & TV category](https://www.awwwards.com/inspiration_search/film-tv/) | browse list | film sites keep chrome to two corners and one bottom line |
| [Readymag: websites of the year 2025](https://blog.readymag.com/websites-of-the-year-2025/) | editorial picks | editorial type at large sizes, lots of empty space, one accent colour |
| [Chrome: scrollytelling guide](https://developer.chrome.com/docs/modern-web-guidance/guides/ui-behaviors/scrollytelling) | platform guidance | animate transform/opacity only; reduced motion keeps content visible; gate CSS scroll timelines with `@supports` |
| [Webby 2026 Websites](https://winners.webbyawards.com/winners/websites-and-mobile-sites) and [Apps, Software & Immersive](https://winners.webbyawards.com/winners/apps-software-immersive) | winners lists | for later browsing on the GPU machine |

## Rules we keep from all of them

1. **Chrome lives in the corners.** Wordmark top-left, menu top-right, one line at the bottom.
   Nothing else is on screen while the film plays, unless the scene itself calls for it.
2. **One focal point per frame.** When two overlays meet (for example the age ruler and the nav
   pill at laptop widths), one gives way.
3. **Every surface enters and exits** on the same easing family (`--ease`, `--ease-drawer`,
   `--ease-io`) and the duration scale in `app.css`.
4. **Loading is part of the film** (see the ux-pass "Pass 3" loader): it must always visibly move.
5. **The pointer is never late.** The cursor is drawn by the OS; anything that follows it is a
   spring, never a lerp per frame.
6. Templates to study for choreography only (not visuals): Framer Marketplace film/portfolio
   templates, Webflow cloneables tagged "storytelling", reactbits.dev text animations.
