# A1 — Persepolis Reimagined: app, UI, flow, content and audio logic

> Deep-dive 02 (flow, UI, motion design, type, colour, sound logic) of the Persepolis Reimagined teardown (2026-12-14). Start with the summary: [persepolis-getty-analysis.md](../persepolis-getty-analysis.md).
> Paths such as `data/…`, `scripts/…`, `beautified-…/` and `seq/…` point into the research workspace, which is kept in the project files under `Claude outputs/persepolis-recon/` (not in this repo). Screenshots named `NNN-…` are frames of the desktop walkthrough; a curated set is in [`shots/desktop/`](shots/desktop/), the full 140-frame set is in the project files.

Scope: the non-WebGL layer of persepolis.getty.edu (Getty + Media.Monks, build `1654001264885` = 2022-05-31 12:47 UTC), read statically from the production bundle in the mirror. WebGL engine, shaders, camera and raw asset internals are covered by the other agents; they appear here only where they touch the UI flow.

Conventions
- `L1234` = line in `beautified-A1/app.js` (js-beautify 1.15.1, 2-space indent). `vendors L…` = `beautified-A1/vendors.js`. `css:` = `scripts/A1/app-css-condensed.txt` (one rule per line).
- **(inferred)** marks anything not directly stated by code.
- Copy is paraphrased. The mirror only contains the Simplified-Chinese string table (`6.js`); the English chunk (`1.js`) is missing, so all copy lengths are measured in Chinese characters with an estimated English word count (≈1.7 zh chars per English word, inferred).
- Structured extracts: `data/A1-*.json` (listed at the end).

---

## 0. TL;DR

1. It is **not** a hotspot-explorer site. It is a **linear, scroll-driven film**: loader → 5-step scroll title sequence → scroll-scrubbed intro video → six rooms played in order, each a vertical scroll of 4.9–17.1 screens. Rooms advance by themselves at the end. The menu, with a 3D overview of the six rooms and an art index, is a side door for jumping around.
2. Everything inside a room is **data**: one config array (`zr`, L14924–16261) lists 65 component instances (40 visible "beats" + 20 ambient-sound beats + 5 back buttons). Each has an `active: [start, end]` window in normalized room progress. A `cameraScroll` map turns scroll into camera progress and **holds the camera still while a text panel is up**.
3. **Pacing is enforced**: beats auto-scroll ("magnet") into frame over 1 s. Room titles auto-scroll in over 3 s (first room) or 2 s (later rooms). The end-of-room card **commits** once you are 60 % of the way through it (2 s auto-scroll, fog-video wipe, next room). Scroll deltas are clamped to ±150 px per event and momentum to ±100.
4. **Loader honesty**: the number shown is `round(realProgress × minTimeTween × 100)`, and the min-time tween is 3 s `power1.inOut`. The intro sequence then **hides the first room's loading** behind narrative: scrolling stays locked on the third line until room 1 and the intro video are in.
5. **Music**: all six music loops (intro + 5 room loops; 48 s each except South-Eastern Palace at 38.4 s) start together, silent, and keep running. Only gains move, with 3 s fades and cross-fades. Ambience comes from invisible beats with progress windows and 1 s fades (indoor/outdoor zones). Voice-over ducks music to 0.3. The tab going hidden mutes everything after 500 ms. Audio is unlocked on the first click.
6. **Motion signature**: two custom eases, `JorisInOut` (51 references) and `VinnieInOut` (15), plus SplitText reveals: words rise, lines reveal, and title characters rotate in from 12°. 51 components extend AbstractTransitionComponent, with 67 GSAP transition-controller classes.
7. **Design system**: warm charcoal `#252525` with sand `#f6cea0` (52 uses) and white. Three font roles: Maghfirea display, Graphik UI, Sabon Next body. Fluid type clamps by viewport height too. 920 px is the real mobile/desktop switch.
8. **Accessibility is mostly cosmetic**. Of the 4 a11y toggles, "larger text" and "no dragging" have **no consumers**. "High contrast" only adds a background to one button. The menu's accessibility link is an empty function. There is no Esc handling. Chinese `lang` codes are invalid (`zh_cs`). On the plus side: `inert` is used 13 times, there are subtitles for VO, and colour contrast is good (white on `#252525` = 15.3:1).
9. **Analytics**: 25 distinct GTM `dataLayer` events (24 interaction events + `page_view`) from 29 call sites. Synthetic page views per room (`/intro`, `/experience/<slug>`); the URL never changes in production (abstract router).
10. **Mirror gaps**: 110 of 187 referenced assets are missing. Only one blocks the mirror outright, the `en_US` chunk. The others are content opened on demand (VO mp3+srt, 5 turntable videos, 12 art-detail images, maps) or variants (mp3 for Safari, mobile/720p/1k files, fonts).

---

## 1. Stack and build

### 1.1 Libraries (exact versions from version strings in vendors.js unless noted)

| Library | Version | Role |
|---|---|---|
| Vue | 2.6.11 | UI framework (Options API, render functions, CSS modules) |
| Vuex | 3.5.1 | store (`app`, `a11y` modules, `strict: false`, L4760) |
| vue-router | 3.4.3 | routes; **`mode: "abstract"` in production**, then `push("/")` (L17660) |
| vue-i18n-manager (Media.Monks) | n/a | `$t`, lazy locale chunks (vendors L12226–12762) |
| vue-transition-component (Media.Monks) | n/a | `AbstractTransitionComponent` (51 components), `AbstractTransitionController` (67 controllers), `FlowManager` (page cross-flow) |
| vue-types | n/a | prop schemas (scene-config shape `St`/`It` at L2236–2259) |
| GSAP | 3.9.1 | core + Draggable, InertiaPlugin, ScrollTrigger (only `scrollerProxy(body)`, L1817), Flip, CustomEase, CustomWiggle, DrawSVGPlugin, SplitText |
| smooth-scrollbar | 8.7.4 **and** 8.5.3 (two copies) | all scrolling. Custom plugins: horizontal, limit, lock, forward (L1864, L17697–17730) + overscroll |
| virtual-scroll | n/a | wheel normalisation for the art-index rail (L21399) |
| seng-event / seng-device-state-tracker / seng-config / seng-disposable | n/a | Media.Monks utilities: events, breakpoints, config, disposal |
| task-loader, sample-manager | n/a | preloader tasks; Web Audio sample loading |
| bowser, Modernizr 3.11.3 (in app.js), axios, whatwg-fetch, core-js 2.6.12 / 3.6.5 / 3.21.0, Buffer | n/a | UA, feature tests, polyfills |
| @mediamonks/image-effect-renderer | n/a | shader-rendered stacked-alpha turntable videos (L18586) |
| SRT parser (module 494) | n/a | subtitle files for voice-over |
| dat.gui, stats.js (loaded from mrdoob.github.io) | n/a | debug only |
| Custom WebGL engine (no three.js) | n/a | L7476–14923, 34 % of beautified app.js (A2's domain) |

### 1.2 Bundles (mirror bytes)

| File | Raw | gzip -9 | Notes |
|---|---|---|---|
| `js/vendors.js` | 747,302 | 233,454 | 644 webpack modules |
| `js/app.js` | 802,518 | 227,623 | 216 modules; webpack runtime + module 859 (all app code concatenated, L1623–23212) |
| `js/6.js` (zh_Hans) | 87,044 | 18,920 | one `JSON.parse('…')` string |
| `css/app.css` | 76,417 | 15,953 | 786 rules, hashed CSS-module classes |
| `css/vendors.css` | 1,856 | 789 | normalize.css only |
| `index.html` | 3,624 | 1,415 | inline loader CSS, GTM |

Composition of beautified app.js: L1–1622 prelude (runtime, CSS-module maps 135–206, 32 inline SVG icons, modules 570–601, GLSL require contexts 460/774, polyfills) ≈14 %; WebGL engine ≈34 %; scene configs ≈4 %; Vue UI ≈48 %.

### 1.3 Webpack chunking (L1–108)
- Webpack 4 JSONP runtime inside app.js. Chunk URL = public path + `version/1654001264885/js/<id>.js`, with a 120 s timeout. `window.webpackPublicPath` can override the path (index.html comment).
- Entry `[503, "vendors"]`: 503 → 504 (polyfills) + 859 (main).
- **Translations are the only lazy chunks.** Require context 837 (L1597) maps `./ar.json` → chunk 0, `en_US` → 1, `es` → 2, `fa` → 3, `fr` → 4, `hi` → 5, `zh_Hans` → 6, `zh_Hant` → 7. Everything else ships in the two synchronous scripts.
- Static files sit under a versioned root `/version/1654001264885/static/` (config `VERSIONED_STATIC_ROOT`, L17985), which gives cache-busting by folder.

### 1.4 Boot sequence (first visit)

| # | Step | Where | Timing |
|---|---|---|---|
| 1 | HTML paints `#252525` and a centred "0" in Maghfirea `#f6cea0` (`.loader-progress`, font-size `max(20px, calc(20px + (1vw - 6.4px)*0.625))`). `maghfirea-webfont.woff2` is preloaded. GTM snippet. | index.html | immediate |
| 2 | vendors.js + app.js execute: services registered (configManager, preloader, webglManager, gateway, soundManager with format mp3 on Safari/iOS else ogg, audioPlayer, musicManager) | L18248–18260 | |
| 3 | Locale chosen: first `navigator.languages` entry (hyphen→underscore) found in the locale table, overridable by `?locale=`. Sets `<html lang dir>`. Default `en_US`. | L23152–23200 | |
| 4 | `sl(store)`: webp/avif support tested with data-URI images, Vue plugins installed, **waits for the language chunk**, then `$mount('#app')` | L17771, L23209 | |
| 5 | App created: music scene `intro`, `--vh` var (150 ms debounce), device-state tracker, CONTEXT_UNLOCKED + `visibilitychange` listeners | L22999 | |
| 6 | CanvasContainer → `$webgl.init(canvas, isWebglRoute, webp, avif)`; when the preloader scene is ready → `canShowWebGl` | L19691, L23026 | |
| 7 | SitePreloader: loader ring takes over the HTML number, then tasks `webgl.load` + all 26 samples, plus a 3 s min-time tween | L19325–19380 | ≥3 s |
| 8 | Done: 10 ms PCM fades baked into loops, `preloaded` (music starts if already unlocked), loader transitions out, `complete` → IntroductionSequence `.activate()` | L19378, L23035 | |

### 1.5 Loader percentage (L19336)
`shown = round(taskProgress × manualProgress × 100)`
- `taskProgress` comes from task-loader: WebGL core and preloader assets, plus decoding 26 audio files (13.68 MB of ogg).
- `manualProgress` is a GSAP tween from 0 to 1 over **3 s, `power1.inOut`**. Because it is a product, the counter can never jump ahead of either the real load or the minimum time.
- The same value drives the WebGL preloader effect (a depth-map parallax still from `webgl/preloader/image_start|image_end|depth_map`). Loading moves it **0 → 0.5** (L19344). The intro scroll then moves it **0.5 → 1** (L22714). Effect internals: A2.
- The ring (LoaderProgressRing L18890/18931): the number is written into the HTML loader's `<span>` (no flash between static and app loader). An arc draws `-25% -25%` → `-25% 75%`, and five rings rotate at 80/100/80/100/120 s.

### 1.6 What is preloaded when

| Asset | When | By |
|---|---|---|
| WebGL core, preloader images, dome, shaders | boot (counted in %) | `$webgl.load` |
| 26 UI/music/ambient samples | boot (counted in %) | sample-manager |
| Room 1 (Gate of All Nations) scene + `video/intro_masked.mp4` | during the intro sequence, from step TEXT_1 on | `IntroductionSequence.loadHomePageImages` L22735 |
| Next room | as soon as the current room finishes loading | `ExperiencePage.updatePage` → `preloadScene(nextConfig.sceneId)` L17294 |
| Editorial images, art-detail images, turntable videos, VO mp3 + srt | on open | the components |
| Localised map image | when the map is opened | MainNavigation |
| intro video blob | released when HomePage leaves | `Oo.a.remove(Io())` L17525 |

---

## 2. Architecture

### 2.1 Routes (L17628–17670)

| Name | Path | Component | Notes |
|---|---|---|---|
| home | `/` | HomePage | scroll-scrubbed intro video |
| experience | `/experience/:slug?/:id?` | ExperiencePage | slug = room, id = component id to scroll to (dev deep link) |
| webgl | `/webgl` | WebglPage | debug |
| (catch-all) | `*` → `/` | | |

Production uses `mode: "abstract"` and pushes `/` (L17672–17689); other environments use `history` mode. The address bar never changes and **room deep links do not exist in production**. An unknown slug calls `router.replace({name: "intro"})` (L17306), but no route carries that name (only home / experience / webgl), so the redirect cannot resolve (latent bug, inferred). Selected query params persist across navigations (`PERSIST_QUERY_PARAMS`). Environment comes from the host: `localhost` = local, `*.monkapps.com` dev hosts = development, anything else = production (L17985).

### 2.2 Vuex
- `app` (L2410): `deviceState`, `filesSupported{webp,avif}`, `isNavigationOpen`, `isAboutTheProjectOpen`, `isSecondaryNavigationVisible` (true), `windowHeight/Width/Size`, `volume` (1), `currentScene`, `visitedScenes` (unique list → overview legend), `isCloseActive` + `closeCallback` + `animateCloseButton` (the **universal close button**), `currentActiveHotspot`. Mutations mirror these. `setVolume` toggles `1 - v` when called without an argument (L2454).
- `a11y` (L3217): `a11yOptions` {`a11y-reduced-motion`, `a11y-high-contrast`, `a11y-text-large`, `a11y-dragging-undesired`}, `isAccessibilityModalVisible`.
- No persistence (no localStorage). Mute, a11y options and visited rooms reset on reload.

### 2.3 The state machine (de facto)

```
App flags:     isPreloaded=false, isIntroPlayed=false
  SitePreloader ──complete──> isPreloaded
  IntroductionSequence steps (enum Lh L22528): TEXT_1 → TEXT_2 → TEXT_3 → GETTY_PRESENTS → LOGO_SCREEN
     step = floor(scrollProgress / 0.25) over a 500vh page; each step locks scroll 500 ms
     TEXT_3 additionally waits for room-1 scene + intro video (ring loader)
  Enter ──> isIntroPlayed  → router-view mounts (L23116: only when isPreloaded && isIntroPlayed)
  HomePage: scrub video; progress ≥ 1 ──> route experience (room 1)
  ExperiencePage per room: loading(lock) → auto-scroll to SceneIntro → free scroll with beats
     beat: inactive ⇄ active (by window) ; hotspot open = global currentActiveHotspot (others inert)
     SceneOutro > 0.6 ──> committed (lock, 2 s scroll, fog out) ; progress == 1 ──500 ms──> next room
  Hall of 100 Columns: no SceneOutro → end state (AboutOutro at 1.0)
Overlays (orthogonal): MainNavigation, ArtDetailModal, AboutTheProject, AccessibilityOptionsModal, EditorialOverlay
```

### 2.4 Component inventory
77 named components (full list with lines and roles in `data/A1-components.json`). By family:
- **Page/shell (8):** App, HomePage, ExperiencePage, WebglPage, CanvasContainer, SitePreloader, IntroductionSequence, SiteHeader.
- **Scroll (4):** ScrollPage, VerticalPage, HorizontalPage, AbstractSceneComponent/Element.
- **Room beats, used in configs (12 types, 65 instances):** SceneIntro ×6, Editorial ×14, PastPresentHotspot ×5, SceneOutro ×5, PreviousScene ×5, ReliefHotspot ×4, Inscription ×2, BullCapital ×1, RoyalLife ×1, ColorOverlay ×1, AboutOutro ×1, AmbientLoop ×20.
- **Article blocks:** EditorialHero ×5, EditorialImage ×13, EditorialText ×14 (inside 5 articles), plus EditorialContent/Overlay/CallToAction, SolidBackground.
- **Unused in configs:** SandsOfTimeHotspot, AriaLiveNarration, EditorialCarousel.
- **Navigation:** BulletNavigation/BulletButton/Tooltip, MainNavigation, NavigationOverview(+Item), MapToggle, NavigationArtIndex, ArtIndexTabs/List/ListItem/InfoOverlay, LanguageSelector, ShareList, SecondaryNavigation, AboutTheProject, AboutContent.
- **Primitives:** PrimaryButton, TextIconButton, SwitchButton, SwitchDragInput, PlayAudioButton, PrimaryHotspotButton, SecondaryHotspotButton, IndicatorOutline, ScrollIndicator, SecondaryScrollIndicator, ChapterNumber, LoaderProgressRing, CustomCursor, Icon, Subtitles, AriaLive.

### 2.5 TransitionController pattern (vue-transition-component)
- Each component: `handleAllComponentsReady() { this.transitionController = new XController(this); this.isReady(); }`.
- Controllers implement `setupTransitionInTimeline(tl, parent, id)`, `setupTransitionOutTimeline`, and `setupLoopingAnimationTimeline` (used for idle loops: PlayAudioButton ripple, menu-button hover loop, scroll-indicator arrow).
- **Composition:** a parent nests a child's timeline at a relative position, e.g. a CTA adds its button's timeline at `"<0.1"` after the title reveal (L3025, L3540). Choreography is built bottom-up from reusable children.
- Scene beats call `transitionIn(true)` and `transitionOut(true)` when their window opens or closes (watcher in AbstractSceneComponent, L2309).
- Pages use `FlowManager` with `FlowType.CROSS` (L17255, L17515). ExperiencePage **hijacks its transition-in** and releases it only after the room's async components have registered (L17304), so the DOM never appears before the scene.

### 2.6 Scene-config schema (props `St` L2236, configs L14924)
```
room   { id (slug), sceneId (WebGL scene), scrollHeight (authoring unit), components[], cameraScroll[] }
beat   { id, component, data, active:[s,e], navigationActive?:[s,e], isNavigable?, label? (i18n key),
         isAutoScrollEnabled?, autoScrollDuration? (ms), autoScrollPosition? }
camera { scroll:[s,e] → camera:[s,e], ease? }   // gaps between segments = camera holds
```
- Room length in px = `min(innerHeight,1000) × (1 + 0.7 × scrollHeight)` (L17324).
- Position for progress p = `(totalHeight − innerHeight) × (p + 0.001)` (Mt, L2260).
- Camera progress = piecewise map through `cameraScroll`; the last segment whose start ≤ p wins (L17339).
- `rotateRestrictionIn/Out` on hotspots: drag-rotation fades 1 → 0 entering, stays 0, then 0 → 1 leaving. Hover rotation = `0.1 + 0.9 × amount` (Ot L2224, L2328).

### 2.7 Services on the Vue prototype (L17771)
`$config, $gateway, $preloader, $webgl, $sound, $audioPlayer, $music, $http, $versionRoot, $staticRoot, $hoverSamples, $deviceStateTracker`, plus enums (RouteNames, Direction, ButtonType, SampleName, CursorState…) and the helpers `formatPath` / `formatImage` (`ji` / `Wi` L4764: `{$versionRoot}` substitution, `{deviceState}/` → `mobile/` below 920 px, `.jpg/.png` → `.webp` when supported). `$artDetailModal` registers itself globally (L18688).

---

## 3. Every screen and state, in first-visit order

### 3.1 Overview table

| # | Screen / state | Enters when | Leaves when | Layout | Controls | Sound |
|---|---|---|---|---|---|---|
| S0 | HTML loader digit | first paint | app mounts | centred number, sand, Maghfirea | — | — |
| S1 | SitePreloader | mount | load done AND ≥3 s | number + 5 rotating rings; WebGL depth-parallax still behind | — | — (context still locked) |
| S2 | Intro line 1–3 | preloader complete | scroll steps (25 % of a 500vh page each) | one heading-04 line centred, 12.5 % side insets, 3 px progress bar right | scroll (500 ms notches); scroll hint | intro-loop once unlocked |
| S2b | Wait ring | step TEXT_3 while room 1 not loaded | assets in | ring loader low on screen (55 %–95 %) | scroll locked | |
| S3 | GETTY_PRESENTS step | step 4 | step 5 | Getty logo + one-word presenter line (`preloader.introCopy[3]`) | scroll | |
| S4 | Title + Enter | step 5 (progress 1) | Enter clicked | site-name SVG (letters animate) + round 4.4em Enter button with drawn outline; click/tap instruction 2.5 s later | Enter | first click unlocks audio; `intro_enter` |
| S5 | Scroll video (HomePage) | intro done | progress ≥ 1 | full-screen masked video as WebGL texture + 3 lines of copy | scroll scrubs `currentTime = duration × 0.8 × p` | intro-loop |
| S6 | Room loading | route to room | scene loaded | fog-video wipe in (3.7 s), scroll locked | — | music cross-fades 3 s to the room loop |
| S7 | Room title card (SceneIntro) | auto-scroll lands on its window | window ends | chapter ring + number, heading-01 room name (char reveal), description lines, blurred legibility blob, scroll hint | scroll; clicking the hint jumps to the next beat | `ui-entering-new-room` (rooms 2–6) |
| S8 | Beats | scroll windows (§3.3) | window ends / close | panel left or right, 3D dimmed (overlay alpha 0.2 → 0.35) | per beat | hotspot sounds |
| S9 | Next-room card (SceneOutro) | last 5–7 % of a room | auto at 60 % of its window | chapter ring with next number + name, conic progress ring with the `scene.scrollToContinue` label | scroll or button (2.5 s scroll) | `ui-end-of-room` |
| S10 | Back card (PreviousScene) | scroll back to progress 0–0.005 after leaving it | scroll on | small button | click → fog out → previous room | |
| S11 | Finale (Hall) | progress 0.85–1 | — | present-day photo auto-irises open at 0.9; colour overlay 0 → 0.8 over 0.98–1; About panel at 1.0 | vertical about scroll, share, links | |
| O1 | Menu: overview | header menu button | close (same button) | 3D overview of the site; 6 numbered pins; legend current/visited/unexplored; links column | hover/click pins; mobile swipe; links | `ui-menu-dropdown`, `ui-overview-hover` |
| O2 | Menu: map | minimap toggle | close | localised map image shown inside WebGL after a fog transition | close | |
| O3 | Menu: art index | tab | close | 5 numbered category tabs + horizontal rail of 19 cards | drag/wheel rail, tabs, read more, see art in room | |
| O4 | Article overlay (Editorial) | CTA button | universal close | curtain wipe; horizontal article (desktop) / vertical (mobile) | horizontal scroll; image → art detail | click |
| O5 | Art detail modal | image/hotspot click | close | darkened curtain; title, description, caption with museum links; image (zoom + pan + minimap) or turntable video | zoom, drag, play/pause | click |
| O6 | About | bottom-left button (desktop) / menu | close | curtain wipe; credits, share, learn more | links, share | |
| O7 | Accessibility modal | gear button (secondary nav) | close | dialog with 4 switches | switches | |
| O8 | Language | select in menu | — | native `<select>` | change → full reload with `?locale=` | |

### 3.2 Detail of the linear screens

**S1 SitePreloader.** Rings scale 1.35 → 1 (1 s JorisInOut, stagger 0.05). The number increments; the arc tracks progress. Behind it the WebGL preloader effect starts filling. Exit: `transitionOut`, then IntroductionSequence fades in (`ie`, 0.6 s linear).

**S2–S4 IntroductionSequence (L22528–22880).** The copy is a three-line historical framing: how long ago, where, which empire, and that the city's name is revealed next. Then the GETTY_PRESENTS step, then the site name.
- Each line enters with **lineReveal**: lines scale 1.2 → 1 and slide 1em while rising 40 % (1 s, JorisOut / JorisInOut, stagger 0.075). The previous line fades out (0.6 s).
- **GETTY_PRESENTS:** logo and word scale 1.2 → 1 (0.8 s power4.out) while the line rises 40 % (JorisInOut, stagger 0.075).
- **Logo screen:** the first SVG word ("Persepolis") scales 1.2 → 1 and slides in from −1.5em (1 s JorisInOut). Each of its letters rotates from 12° with x 1.5em / y 2.5em offsets, scale 0.9 (stagger 0.025, fade 0.65 s). The second word ("Reimagined") rises 50 % (0.8 s power3.out, at +0.5). Enter button scales 0.8 → 1 (0.8 s power3.out, at +0.15) while its outline draws itself and echo rings pulse. The click-vs-tap instruction appears 2.5 s later.
- **Enter** → `intro_enter` → sequence fades → HomePage mounts. At LOGO_SCREEN the room-1 scene is already loaded and paused (`loadAndGotoScene`).
- Unused code paths: `showNextImage()` references `image/intro/intro-0001..0004.jpg`, but nothing calls it.

**S5 HomePage (L17492–17627).** Polls `video.readyState ≥ 2` every 16.7 ms. Then, after 200 ms, it hands the `<video>` to WebGL as the intro texture, marks the preloader done, shows line 1 and unlocks scroll. The scroll hint appears 700 ms later and hides past 5 %.
- Line index = `floor(3 × p)`. The three lines move from founding date and founder, to the city's purpose (a new visual language for the king), to a second-person invitation to imagine arriving as a dignitary.
- Only the first 80 % of the video is scrubbed. At p ≥ 1 the scroll locks and the route moves to room 1.
- Analytics: `page_view /intro` when created.

**S6–S9 ExperiencePage (L17146–17491).**
- **On route change:** `page_view /experience/<slug>`, scroll lock, `setCurrentScene`, music cross-fade, `webgl.loadAndPlayScene`.
- **When loaded:** unlock, bullet nav on, camera update, fog transition in, preload the next room. Play `ENTERING_NEW_ROOM` if this was a room change (not the first room). **Auto-scroll to the SceneIntro window start (3 s first room, 2 s later)**, then to a deep-linked component if `:id` is set.
- **At progress = 1:** wait 500 ms, then route to the next room.
- **Base WebGL overlay:** `rgb(27,12,24)` at alpha 0.2 (L17313).
- **SceneIntro (L7144; flags L7166–7180):**
  - **Phase 1, title (local progress 0–0.4):** the room name enters with the character-rotation reveal and the chapter ring scales in. A paused "parallax" timeline (TC L6584) is **scrubbed by scroll** (`normalize(0, 0.4)`): the title grows to 1.1 (power1.in) and fades over the last 60 % of that span. Scroll indicator shown while loaded and < 0.25.
  - **Phase 2, description (≥ 0.4, time-based):** the title fades (0.25 s). Description lines rise from 1.45em (1 s, stagger 0.035) over a blurred black blob (`rgba(0,0,0,.8)`, blur `max(40px, calc(20px + 3.125vw))`), and a diamond ornament fades in.
  - On enter the 3D dims 0.2 → 0.35 and back on leave. The chapter ring's ornament rotates 60 s cw with a 30 s ccw middle layer. A hidden `titlePlane` span (display none, blue debug background) is a leftover, probably from an abandoned WebGL title (inferred).
- **SceneOutro (L7382):**
  - A conic ring fills as `normalize(0, 0.6, progress)`.
  - Past 0.6: lock scroll, scroll to the room end over 2 s, play `END_OF_ROOM`, fog transition out (2.1 s), card out.
  - Clicking "continue" scrolls to 1 over 2.5 s.

**S11 Finale.**
1. Hall of 100 Columns `PastPresentHotspot` (`end-image`, focus 0.5/0.8) **auto-opens at progress 0.9** and closes again if you scroll back.
2. `ColorOverlay` maps 0.98–1 to overlay alpha 0 → 0.8.
3. `AboutOutro` at exactly 1.0: a vertical scroller, locked until its transition finishes. It holds the project blurb, share buttons (Facebook / Twitter / copy link), "learn more" (exhibition page + 2 catalogues), 3 curators and 5 credit groups (Getty committee, 3D models, thanks, consultant, Media.Monks).
4. There is no restart button and no next room. The last state stays.

### 3.3 Room timelines (all windows in normalized room progress; full data in `data/A1-scenes.json`)

| Room (scrollHeight → screens) | Beats (window) | Camera holds | Ambient zones |
|---|---|---|---|
| 1 Gate of All Nations (23 → 17.1) | SceneIntro .16–.24 · PastPresent bull + Editorial "bull statues" (article) .30–.34, auto 1 s · Editorial lamassus + PastPresent .7261–.78, auto · Inscription trilingual .80–.84, auto to .831 · SceneOutro .93–1 | .30–.34, .7261–.78 (camera frozen while panels are up) | outdoor neutral op1 [0–.38, .61–.84, .96–1]; indoor op3 + fire torch [.38–.61, .84–.96] |
| 2 Apadana (21 → 15.7) | Back 0–.005 · Intro .02–.084 · Editorial sculptures intro .111–.139 · Inscription stairway .15–.164 (to .158) · two small centred cards .189–.22, .225–.25 · Editorial centre relief + PastPresent .28–.32 · Editorial tributes/gift-giving (article) .40–.43 · columns/capitals .48–.51, more info .52–.54 · BullCapital .60–.64 · Outro .94–1 | .28–.32, .60–.64 | birds op3 + outdoor op2 [0–.79, .95–1]; indoor op2 + fire [.79–.95] |
| 3 Palace of Xerxes (12 → 9.4) | Back · Intro .04–.15 · Relief lion-and-bull .15–.24 · Relief Persian guard .28–.50 (nav .32–.35) · Relief gift bearer .29–.50 (nav .36–.45) · Editorial royal feasts (article) .699–.88 · Outro .95–1 | none (linear) | birds op3 + outdoor op2 [0–.688]; indoor op3 + fire [.688–1] |
| 4 South-Eastern Palace (14 → 10.8) | Back · Intro .09–.24 (smaller title) · Editorial courtyard (small) .275–.30 · RoyalLife (3 jewellery hotspots) .83–.93 · Outro .95–1 | none | indoor op3 + fire [0–.28]; birds op1 + outdoor op1 [.28–1] |
| 5 Royal Treasury (5.5 → 4.85) | Back · Intro .11–.35 · Editorial gift-giving relief (article, right) .40–.55 · Relief akinakes + PastPresent .76–.83 · Outro .95–1 | .76–.83 | birds op2 + water [0–1] |
| 6 Hall of 100 Columns (9 → 7.3) | Back · Intro .115–.42 · Editorial fallen empire .66–.70 · Editorial present day (article) .71–.75 · PastPresent end-image .85–1 (auto-open .9) · ColorOverlay .98–1 · AboutOutro 1 | camera finishes at .9 (0.9 → 1) | outdoor op1 [0–.37]; indoor op3 + fire [.37–1] |

Totals: 65.15 screen heights of room content (≈59 screens of actual scroll travel) plus 2 × 4 screens of intro travel. That makes **≈67 viewport heights of scrolling** for a full run at ≤1000 px tall windows. 40 beats, 29 of them navigable (bullet nav), 16 auto-scrolling. Visible-UI coverage per room ranges from 28 % of the scroll (Gate) to 65 % (Xerxes). The rest is pure camera.

### 3.4 Beat types (what you see and do)

| Beat | Layout | Interaction | Animation in / out | Sound / analytics |
|---|---|---|---|---|
| Editorial (CTA) | panel left or right (`align`). Title heading-02 (char reveal) or a small centred theme (line reveal), description, optional button. Mobile: bottom sheet | button opens the article overlay; mobile: drag the sheet up (< −50 px opens), chevron | title reveal, description rises at +0.7, 3D dims 0.2 → 0.35 (0.6 s JorisInOut) | `hotspot_editorial` |
| Article overlay | SolidBackground curved wipe (1 s); EditorialContent: hero (image, title, subtitle, text), image blocks with captions, text blocks; horizontal on desktop, vertical on mobile | horizontal scroll (wheel → x), click image → art detail | blocks reveal once on entering the viewport (IntersectionObserver, rootMargin 2.5 % sides); images scale 1.2 → 1 (1 s power4.out) | `editorial_object` |
| PastPresentHotspot | ring of 3 rotating rings (60/70/80 s) pinned to a 3D object; label `scene.clickToRevealPastAndPresent` | click → circular iris (clip-path) grows from the ring to the farthest corner (1 s VinnieInOut) showing a present-day photo aligned on `focusPoint`; close button; cursor "close" | rings 1/1.1/1.2 s; hover scale 1.1; magnetic | `ui-hotspot-appears` on window, opens/closes sounds; `hotspot_presentday` |
| Inscription | CTA + PlayAudioButton (ripple loop) | play VO (HTMLAudio); subtitles heading-04; 3D line highlighter follows audio progress; scrolls to `position` in 1 s | ripple 10 → 14 rem, 1.2 s | music ducked to 0.3; `hotspot_audio` |
| ReliefHotspot | round thumbnail of the relief + rotating map-outline ornament, pinned to 3D | click → art detail (image or turntable video) | dot / ring scale-ins | `hotspot_object` |
| BullCapital | panel + two-option drag switch (bull / lion) | drag or click switch; lion → art detail | 3D shifts right 0.35 (1 s JorisInOut) | `hotspot_lion` |
| RoyalLife | 3 numbered hotspots on a 3D figure | click → detail panel (image, title, description, caption); 3D shifts −0.5 (desktop) | 0.8 s VinnieInOut | `hotspot_jewellery` |
| PreviousScene | button top | click → fog out → previous room | | — |
| AmbientLoop | invisible | — | gain fades 1 s | — |
| ColorOverlay | invisible | — | overlay alpha by progress | — |

While any hotspot is open, every other beat gets `inert` (L17422), the secondary nav hides, and the header button becomes "close".

---

## 4. Navigation model

The spine is linear, and four side doors sit on it.

| Mechanism | What it does | Code |
|---|---|---|
| **Scroll (primary)** | moves through the room; beats open and close by window; the camera follows `cameraScroll` | ExperiencePage L17146 |
| **Auto-advance** | SceneOutro commits at 60 % of its window (2 s scroll, fog out); progress 1 → 500 ms → `router.push(next room)` | L7419, L17350 |
| **Back one room** | scroll to the very top (0–0.005) after having left it → back button (`scene.backToPreviousScene`) → fog out → previous room (loads from its start) | PreviousScene L17101 |
| **Bullet navigation** (right edge, desktop) | one bullet per `isNavigable` beat of the current room (3–8 per room); a tooltip previews the label for 1 s when the active bullet changes; click = **instant** scroll jump to the beat's window start (`scrollTo(…, 1 ms)`; any glide is the camera's own smoothing, see A2) | L16520–16700, L17358 |
| **Menu → overview** | 3D overview of the whole site with 6 numbered pins; legend current / visited / unexplored (`visitedScenes`); pick a room → click + end-of-room sounds, 0.8 s fade, fog out, route (same room = just close) | NavigationOverview L20224, `gotoScene` L21743 |
| **Menu → art index** | 19 objects in 5 categories; the `menu.seeArtIn` link jumps to that room (starting from its top, not to the object) | ArtIndexListItem L21018 |
| **Menu → map** | localised map image (`image/map-<locale>.jpg`, falls back to en_US) shown inside WebGL between fog transitions | `gotoMap` L21723, `getMapImage` L21758 |
| **Universal close** | the header's menu button turns into "close" whenever anything is open (store `isCloseActive` + `closeCallback`), so there is a single exit position | SiteHeader L19516 |

Notes
- Room order is hard-coded by array order: Gate → Apadana → Xerxes → South-Eastern Palace → Treasury → Hall. Room numbers 1–6 are shown everywhere (chapter rings, pins, back/next cards).
- No URL state in production. Reload always restarts at the loader and intro (inferred from the abstract router plus `push("/")`). Neither the language switch (full reload with `?locale=`) nor a reload remembers where you were.
- The bullet `navigationActive` overrides the window used for highlighting. Used for the two overlapping Xerxes reliefs (.32–.35 / .36–.45).
- Menu open: WebGL overlay to alpha 0.1 over 0.8 s, `inert` on `main`, router-view hidden.

---

## 5. Input

| Input | Handling | Numbers |
|---|---|---|
| Wheel / trackpad / touch scroll | smooth-scrollbar (`damping .1`) on every page; ScrollTrigger proxied to it | rooms: `isLimited` → per-event delta clamped to ±150 px, momentum to ±100 px/frame (L17406, L17696) |
| Scroll lock | lock plugin zeroes deltas during loads, auto-scrolls, open hotspots, notch delays | intro steps lock 500 ms each |
| Forward-only | plugin exists (deltas `max(0,d)`); HomePage explicitly passes `false` | L17610 |
| Horizontal pages | wheel → x using the larger of abs(dx), abs(dy), inverted for RTL; overscroll damping .15, max 200 px (not RTL) | L1864, L1893 |
| Keyboard | no app shortcuts at all (no Esc, no arrows for rooms). smooth-scrollbar keys: Space +200, PageUp/Down = viewport − 40, Home/End, arrows ±40, Tab scrolls focus into view. In rooms the ±150 clamp also applies to these (inferred) | vendors L4505–4560 |
| Click / tap | buttons, hotspots, bullets; first click anywhere unlocks Web Audio (once). On iOS the same first click also requests motion permission for gyroscope look (engine L13532) | L18077 |
| Drag (GSAP Draggable) | SwitchDragInput (x, throw resistance 500, snap 0.4 power3.out); mobile CTA sheet (y, open if < −50 px, snap 0.6 power2.out); art-detail pan (x/y inertia, resistance 500); art-index tabs and rail (x inertia, edge resistance 0.75) + wheel → x via virtual-scroll (0.2 s power2.out); mobile overview swipe (velocity > 0.4 × innerWidth cycles rooms, wrapping) | L3062, L3779, L18326, L20752, L21460, L20307 |
| Pointer hover | random hover sound; magnetic hotspot rings (force 0.12–0.18, max 15 px; map toggle 0.15 / 5 px; base class force 0.3, threshold 20, max 40); custom cursor states; camera hover-rotation (WebGL) scaled down near hotspots | Magnetic L5147 |
| Custom cursor | desktop ≥ 920 only. 10rem sand circle with an icon (play / pause / close-big / search) or "discover" text, chosen by the closest `[data-custom-cursor]` (lookup throttled to 100 ms). Position follows the pointer through two chained 0.25 lerps. Hidden in the default state; the native cursor stays visible | L21885–22138 |
| Device orientation | gyroscope camera on mobile (engine; permission on iOS) | A2 |

---

## 6. DOM motion design

Full table (35 entries with lines): `data/A1-gsap-tweens.json`.

**Signature eases (CustomEase, L2560)**
- `JorisInOut` = `M0,0 C0.3,0 0.25,1 1,1`, a strong symmetric in-out. 51 references.
- `VinnieInOut` = `M0,0 C0.2,0 0,1 1,1`, very fast middle with long soft tails. 15 refs: wipes, outlines, the iris.
- `JorisOut` = multi-segment decel. 3 refs: line reveals.
- CustomWiggle `indicator` (5 anticipate wiggles).
- Off-the-shelf eases: power2.out ×16, power3.out ×11, power2.in ×7, power4.out ×3. Most common durations: 0.3 s (×52), 0.6 (×28), 1.0 (×24), 0.8 (×14).

**Text reveal presets (SplitText, cached per element, L2570–2700)**

| Preset | Split | Motion | Duration / stagger / ease |
|---|---|---|---|
| fadeIn / fadeOut | — | autoAlpha | 0.6 s linear |
| wordsRise | words | yPercent 50 → 0 + fade | 0.6 s / 0.1 / power2.out |
| rise | lines | y 1em → 0, opacity over 60 % of duration | 0.7 s / custom / power2.out |
| lineReveal | lines | scale 1.2 → 1 + x 1em → 0 (JorisOut) + yPercent 40 → 0 (JorisInOut) + fade | 1 s / 0.075 |
| titleCharReveal | chars | wrapper scale 1.2 → 1, x −0.3em; each char rotate 12° → 0, x 0.3em, y 0.5em, scale 0.9 → 1; fade 0.65 s | 1 s / 0.025 / JorisInOut. **ar / hi / fa fall back to a centred lineReveal** (no char split for joined scripts) |

**Key component choreography (selection)**

| Element | Motion | Timing |
|---|---|---|
| PrimaryButton in | outline stroke draws `50% 70%` → `60% 160%`, label words rise at +0.1 | 1.2 s VinnieInOut |
| PrimaryButton hover (CSS) | white blob grows from `scale(.6,.4)` below; label → `#79644b` | 0.65 s `cubic-bezier(.2,0,0,1)` |
| Text panel open | 3D overlay alpha 0.2 → 0.35 | 0.6 s JorisInOut |
| Curtain wipe (overlays) | SVG path with a quadratic bulge sweeps across; colour darkens 7.5 % in HSL lightness | 1 s VinnieInOut + power3.out |
| Past/present iris | clip-path circle from ring radius to the farthest corner | 1 s VinnieInOut |
| Bull capital / jewellery | 3D screen shift x 0.35 / −0.5 | 1 s JorisInOut / 0.8 s VinnieInOut |
| Scroll hint | arrow drops in −60 % → 0, loops every 1.4 s; touch: dot travels up and leaves a ripple | 1.2 s VinnieInOut; ripple 1.8 s power4.out |
| Round-button outline | stroke draws while rotating −360° → −90°, then echo rings 1 → 1.4 | 1.4 s VinnieInOut; rings 1.2 s power3.out |
| Bullet nav | active ring glides, then wiggles (scale 1.1); bullets pop from centre outwards | 0.4 s JorisInOut; stagger 0.03 |
| Tooltip | balloon scale and width, tip follows; whole timeline at 2× | 0.4–0.5 s |
| Menu icon → close | 4 squares fly out diagonally ±100 % (stagger 0.025), X draws on | 0.6 s |
| Overview open | 3D overview scale (target + 0.55) → target; white mask fades after 0.25 s | 1 s power3.out / 0.7 s |
| Art-index cards | slide xPercent 20 → 0, image 1.2 → 1, text stagger 0.15 | 0.6 s power2.out / 1 s power3.out |
| Custom cursor | circle 1.2 → 1, icon 1.4 → 1 | 0.6 s JorisInOut |
| Sound icon | waves collapse (scale 0, xPercent −150) | 0.4 s power2.out |
| Fog transition (WebGL) | video wipe out 2.1 s / in 3.7 s | engine L14308 |

Patterns worth noting
- **Scroll-scrubbed vs time-based.** Only three things are scrubbed by scroll: the camera, the intro video and the SceneIntro title parallax. Every UI reveal is time-based and fires when a window opens, so text never "half-appears".
- Looping idle animations (ripples, arrows, rotating ornaments at 10–120 s periods) keep the still state alive.
- Hover motion is CSS (cheap). Entrances and exits are GSAP.
- The CSS curve `cubic-bezier(.2,0,0,1)` (10 uses: hover blobs, tab fills) is exactly GSAP's `VinnieInOut`, so CSS hovers and JS reveals share one curve.

---

## 7. CSS design system

Tokens: `data/A1-css-tokens.json`.

- **Colour.** Charcoal `#252525` page and panels. Sand `#f6cea0` (52 uses) for every accent: outlines, rings, progress, links, titles, loader. White `#fff` (29) for text. Bronze `#79644b` for text on white hover fills; taupe `#75635a` for labels on sand fills; slate `#314757` for the current-room pin; plum-grey `#393638` for the mobile sheet. 3D dimming uses a WebGL overlay of `rgb(27,12,24)` rather than CSS. Selection `rgba(168,136,126,.8)`. Not used anywhere: box-shadow, text-shadow, backdrop-filter, blend modes.
- **Type roles.** `--font-heading` Maghfirea (display serif, also numbers), `--font-body-sans` Graphik 400/500 (UI, buttons), `--font-body-serif` Sabon Next (body copy, captions, pin numbers). Per-language overrides: Noto SC/TC, Martel (hi), Noto Naskh Arabic / Vazirmatn (ar, fa).
- **Scale.** 10 classes: `heading-01…05`, `copy-xlarge`, `copy-large`, `copy-medium`, `copy-cta`, `copy-mini`.
  - Fluid between 640 and 1920 px: `calc(MIN + (MAX−MIN)·(100vw − 640px)/1280)`, capped by media queries.
  - Big headings are **also clamped by viewport height**, e.g. heading-01 = `min(20vh, max(75px, calc(12.5px + 9.76563vw)))` with line-height 0.9em.
  - Copy ranges: 16 → 26 px (xlarge), 16 → 22 (large), 13 → 15 (cta), 8 → 10 (mini).
  - Letter-spacing is always 0. Uppercase appears only on the Enter button. Hindi and Arabic get looser line-heights (1.25–1.6).
- **Breakpoints.** JS: XSMALL ≤639, SMALL ≥640, MEDIUM ≥920, LARGE ≥1200. CSS: `min-width:920px` carries 158 rules (the real desktop switch); 640/1920 bracket the fluid type (19 each); 12 rules at `max-width:919.9px`; 3 at 1200; one `max-height:820px`.
- **Spacing.** The universal gutter is `max(15px, calc(2.5px + 1.95313vw))` (21 uses). `html {font-size: 62.5%}` → 1rem = 10 px.
- **Shapes.** Circles everywhere (50 % / 100 % radii, 37 uses); pill buttons (radius 1em); mobile sheet `1rem 1rem 0 0`.
- **Z-stack.** secondary nav 12 > cursor 11 > art-index info 10 > logo / close 9 > open past/present 8 > header 7 > art detail / a11y modal 6 > main nav 5 > about 4 > article overlay 3 > CTA 2.
- **Motion in CSS.** easeInOutQuad `(.455,.03,.515,.955)` ×13, `(.2,0,0,1)` ×10, easeOutQuad ×9, easeInQuad ×6. Keyframes: `rotate-cw` / `rotate-ccw` (ornaments 10–75 s), `pulse` (menu highlight 1.5 s, until first use), direction-aware tab fills.
- **Effects.** Blurred black legibility blob; conic-gradient masks for progress rings and borders; a 60° three-band sand gradient clipped to text for art-index tabs (`@supports`).
- **Layout anchors.**
  - Getty logo top-left; room name and menu button top-right.
  - Bullet nav right-centre (desktop); 3 px progress bar on the right edge.
  - Secondary nav (settings + sound): top-left on mobile, bottom-right on desktop. About button bottom-left (desktop).
  - Text panels alternate left/right; the art-detail modal reserves 45 % on the right for text (desktop).
- **Bugs and quirks.** Inline `@font-face` in index.html has an unresolved SCSS variable as its family name. A `title-plane` debug rule (blue, hidden) ships to production. `.button {outline: 0}` removes focus rings globally; 18 `:focus-visible` rules restyle focus like hover instead.

---

## 8. Audio logic

Map of all 26 files: `data/A1-audio-map.json` (durations measured from the ogg headers).

**Engine (SoundManager L18062–18240)**
- Web Audio graph: buffer source → per-sample gain → (optional HRTF panner, unused) → channel gain → destination. No master bus or compressor.
- Three channels at default gain **0.8**: UI, MUSIC, AMBIENT. They can be overridden with `?ui=` `?music=` `?ambient=` (L19357), a tuning hook for the sound designer.
- Format: **mp3 on Safari or iOS, ogg otherwise** (L18254). The mirror only has the ogg files.
- All 26 samples are decoded during the loader (13.68 MB; the five room loops are 44.1 kHz at ≈235–260 kbps; the intro loop and everything else are 48 kHz).
- After load, `addFadeToSamples` writes a **10 ms linear fade into both ends of the loop buffers** (anti-click). Bug: the list names indoor-op2 twice and omits indoor-op3 (L19378).
- **Unlock:** the first `click` on window (once) resumes the context and emits CONTEXT_UNLOCKED. Music starts only when **both** the preload is done and the context is unlocked (L23035, L23043). In practice that means the Enter click (inferred).

**Music (MusicManager L17880–17984)**

| Loop | Length | Used for |
|---|---|---|
| intro-loop | 48.0 s | intro sequence + scroll video |
| gate-of-all-nations-loop | 48.0 s | room 1 |
| apadana-loop | 48.0 s | room 2 **and room 5** (Royal Treasury reuses it) |
| palace-of-xerxes-loop | 48.0 s | room 3 |
| south-eastern-palace-loop | 38.4 s | room 4 |
| hall-of-a-100-columns-loop | 48.0 s | room 6 + finale |

- All six loops `start()` together at gain 0 and **keep running forever**. 150 ms after start, the current scene's loop fades in.
- On a room change the old loop cross-fades out and the new one in over **3 s** (first fade-in also 3 s).
- Because the loops share a start time and (except SE) a length, switching rooms lands mid-phrase but stays in phase (inferred). 48 s and 38.4 s share a 9.6 s grid; the composer probably wrote them to a common tempo.
- **Voice-over ducking:** while an inscription plays, MUSIC ramps to `min(0.3, 0.8)` over 0.25 s and is restored afterwards. Edge case: un-muting during a VO restores music to 0.5, not 0.3.

**Ambience (AmbientLoop beats, L2349)**
- Each room declares 2–4 ambient loops with progress windows (table in §3.3): outdoor neutral tone / birds outside, indoor tone + fire torch inside. Water appears in the Treasury. The op1 / op2 / op3 variants are chosen per room by the designer, not at random.
- A loop starts at gain 0 the first time its window opens, then ramps 0 ↔ 1 linearly over **1 s** as you cross window edges. It stops when the room unmounts.
- Durations 16–48 s, all stereo 48 kHz.

**UI sounds (one-shots, UI channel, volume 1 × 0.8)**

| Sample | Length | Trigger |
|---|---|---|
| ui-general-hover-op1/2/3 | 1.17 / 0.87 / 1.03 s | **random pick** (`lodash.sample`) on mouseenter via the `v-sound` directive: buttons, hotspots, bullets, editorial images |
| ui-general-click | 0.60 s | button click / mouseup; art-detail open; zoom; menu room jump |
| ui-menu-dropdown | 2.63 s | header menu / close button |
| ui-hotspot-appears | 2.67 s | a past/present hotspot's window opens |
| ui-hotspot-fully-opens / -closes | 2.63 / 2.44 s | iris starts opening / closing (plays alongside the 1 s animation, despite the name) |
| ui-overview-hover | 1.90 s | hovering a room pin in the overview (desktop) |
| ui-entering-new-room | 3.17 s | a room finished loading after a room change |
| ui-end-of-room | 5.03 s | end-of-room commit, menu room jump |

**Voice-over (AudioPlayer L17818).** An HTMLAudioElement, separate from Web Audio, plays `vo-trilingual-inscription.mp3` and `vo-stairway-inscription.mp3` with SRT files. **The cue text in the SRT is an i18n key** (`subtitles.trilingual.first…eighth`, `subtitles.stairway.first…third`), so one SRT timing file serves all 8 languages. On `timeupdate` the current cue is looked up in ms. Audio progress also drives a 3D line highlighter over the carved inscription (WebGL).

**Mute and visibility**
- The sound button toggles store `volume` 1 ↔ 0. `muteAllChannels` ramps channel gains in 0.25 s (instantly if the tab is hidden) and also sets the VO volume. Not persisted.
- `visibilitychange`: hidden → after 500 ms (if still hidden) volume 0; visible → previous volume (L23038).
- All gain ramps are GSAP tweens that write `gain.setValueAtTime` every frame (L2173), not AudioParam ramps. They therefore freeze when requestAnimationFrame throttles in background tabs, which is probably why the code mutes instantly when hidden (inferred).

---

## 9. Mobile and device logic

Device logic uses six independent signals. The two that decide what counts as "mobile" (viewport width vs user agent) can disagree, e.g. a narrow desktop window gets `mobile/` intro video but 1080p fog videos and the 2k dome:

| Signal | Source | Drives |
|---|---|---|
| `deviceState < MEDIUM` (viewport < 920 px) | seng-device-state-tracker on CSS media queries (module 8) | `mobile/` asset folder (intro video, WebGL preloader images); bottom-sheet CTAs; vertical articles; no custom cursor; secondary nav top-left; no About button (menu only); RoyalLife no screen shift; overview swipe paginator + "discover" buttons, hover disabled (`isSmallView`) |
| `bowser.mobile` / `bowser.ios` (UA) | bowser | fog transition videos 720p vs 1080p; dome cubemap 1k vs 2k; iOS gyroscope permission; iOS → mp3 audio |
| `isTouch` (`ontouchstart` or `maxTouchPoints`) | L1797 | tap vs click copy (enter instruction, art detail "tap to enlarge" vs "drag to explore"); swipe-style scroll hint; PrimaryButton hover blob hidden |
| `isSafari` (UA regex) | L1797 | mp3 audio; unique clip-path ids for button outlines |
| `isRetina` (`dpr > 1`) | L1797 | button outline stroke 1.1 px vs 1.75 px |
| `isRtl` (html `dir`) | L1815 | horizontal wheel inverted, overscroll off, mirrored CSS |

Other mobile details
- `--vh` CSS variable from `innerHeight` (150 ms debounce) for full-height layouts under mobile browser chrome.
- The room height formula caps at 1000 px of viewport, so phones and laptops get the same number of "screens" per room.
- BullCapital mobile switch labels are hard-coded English.
- Overview room cycling uses swipe velocity, not distance.
- On iOS the first click also triggers the motion-permission prompt (engine), so gyroscope look-around is available after Enter.

---

## 10. Accessibility

**Options modal (AccessibilityOptionsModal L22231; config L22194).** Four switches (`role="dialog"`, `aria-modal`, `aria-describedby`; SwitchButton has `aria-pressed`). Each toggle sends `settings_toggle`. On creation, `matchMedia` listeners pre-set two of them from `prefers-reduced-motion` and `prefers-contrast: more`.

| Option | What it actually changes | Verdict |
|---|---|---|
| Reduce motion | PrimaryButton CSS transitions → 0 ms (css 158–160); past/present ring rotation paused + hover stagger 0 (L4995, css 378); camera hover rotation 0 (L22277); overview mouse-hover off (L20282); BullCapital does not restore drag rotation (L3350) | partial. **Unchanged:** smooth-scroll inertia, camera flight, auto-scrolls, fog videos, all GSAP text reveals, the intro video scrub, other rotating ornaments |
| High contrast | PrimaryButton gets a `#252525` background (css 161) | token only |
| Larger text | store flag only, **no consumer** anywhere | not implemented |
| No dragging | store flag only, **no consumer**; its description string is hard-coded English and unused | not implemented |

The menu's "Accessibility" link calls `openSettings() {}`, an **empty function** (L20391). The working entry point is the gear button in the secondary nav.

**Structure and focus**
- `inert` is set in 13 places: `main` while the a11y modal or menu is open; all other beats while a hotspot is open; the bullet nav while inactive; header parts. There is no polyfill (inferred: in mid-2022, Firefox did not support `inert`, so focus containment failed there).
- Focus moves to `main` (tabindex −1) when a hotspot closes (L22993). The article overlay focuses itself. The a11y modal returns focus to its trigger button.
- 33 `aria-label`s, 17 `aria-hidden` (icons, canvas). Bullet nav is a labelled `nav` > `ol` of buttons, and its "narration" type stays visually hidden until focused.
- An `aria-live="polite"` region exists and is wired to ExperiencePage. Its only producer is AriaLiveNarration, which no room config uses, so **it is always empty** in production.
- **No keyboard shortcuts and no Esc to close** anything. Keyboard scrolling works through smooth-scrollbar (Space, PageUp/Down, arrows), but in rooms each step is clamped to 150 px (inferred).
- `.button {outline: 0}` removes focus rings. Focus is shown through 18 `:focus-visible` rules that reuse hover colour changes: visible, but subtle on 3D.
- `<html lang>` is set to the invalid tags `zh_cs` / `zh_ct` for Chinese (L23174–23180), which can confuse screen-reader voice selection. Other locales are fine (`en`, `ar` + `dir=rtl`, `fa` + rtl, …).
- Alt text: 14 keyed alts and 12 empty `alt: ""` in room configs, plus 19 artwork alts (23 alt strings in the zh table).
- Voice-over has subtitles. Art videos are muted loops with play/pause.
- Hard-coded English in 5 places (bull/lion mobile labels, copy-link tooltip, close aria-labels in 2 components, and the drag description).

**Contrast (WCAG 2.x; `scripts/A1/contrast.py` → `data/A1-contrast.json`)**

| Pair | Ratio | Result |
|---|---|---|
| `#fff` on `#252525` (body, panels) | 15.33 | AAA |
| `#f6cea0` on `#252525` (titles, links, loader) | 10.40 | AAA |
| `#f6cea0` on darkened curtain `#121212` | 12.72 | AAA |
| `#fff` on mobile sheet `#393638` | 11.94 | AAA |
| `#c4c4c4` on `#252525` | 8.79 | AAA |
| `#79644b` on `#fff` (button hover label) | 5.62 | AA |
| `#f6cea0` on `#314757` (current pin number) | 6.57 | AA |
| `#75635a` on `#f6cea0` (filled button label, 13–15 px) | 3.86 | **fails AA** for its size |
| `#79644b` on `#f6cea0` (visited pin number, ~21 px regular) | 3.81 | **fails AA** for its size |
| white at 50 % on `#252525` (inactive dots) | 4.93 | AA |
| white at 30 % on `#252525` (progress track, non-text) | 2.67 | below 3:1 UI-component guideline |
| `#fff` over the room-title legibility blob (black .8), worst case: pure white scene | 15.85 | AAA |
| `#fff` over the desktop CTA shadow (black .45) + overlay .35, worst case | 6.43 | AA |
| `#f6cea0` title over the same, worst case | 4.36 | AA-large only (titles are large, so passes) |
| `#fff` over 3D with only the 0.2 base overlay, on light sandstone `#d9c4a7` (assumed pixel) | 2.55 | **fails**. This is why every text beat adds a blob and raises the overlay to 0.35 |

---

## 11. Analytics

Full list: `data/A1-analytics-events.json`.

- **Transport.** GTM container `GTM-5ZQJW92`. `Yt()` pushes `{event, ...payload}` to `window.dataLayer` and logs "track" to the console on every push (L2495). The container's own tags are not in the mirror.
- **Page views are synthetic:** `page_view {route: "/intro"}` (HomePage) and `page_view {route: "/experience/<slug>"}` for every room load (initial, auto-advance, back, menu jump, art-index jump).
- **Dimensions:** `room` (slug, default gate-of-all-nations), `hotspot` (config id), `artObject` (i18n key segment), `roomDestination`, `settingsToggle`, `sharePlatform`.

| Funnel stage | Events (payload) |
|---|---|
| 1 Arrival | `page_view /intro` → `intro_enter` |
| 2 Progression | `page_view /experience/<slug>` × rooms visited |
| 3 In-room engagement | `nav_hotspot{room,hotspot}`, `hotspot_editorial{room,hotspot}`, `hotspot_audio{room,hotspot}`, `hotspot_presentday{room,hotspot}` (manual opens only), `hotspot_object{artObject,room,hotspot}`, `hotspot_jewellery{hotspot,artObject,room}`, `hotspot_lion{hotspot: English name, room}` |
| 4 Object depth | `editorial_object{artObject,room}`, `detail_zoom`, `detail_play`, `detail_pause`, `index_readmore` (all `{artObject}`) |
| 5 Navigation | `nav_overview{room}`, `overview_room{roomDestination}`, `overview_map`, `index_cta{artObject}` |
| 6 Outbound | `detail_link{artObject}`, `index_link{artObject}` (museum links inside captions) |
| 7 Conversion | `nav_about{room}`, `about_share{sharePlatform}` |
| Settings | `nav_mute{room}` (fires for both directions), `nav_settings{room}`, `settings_toggle{settingsToggle}` (new state not sent) |

Not tracked: loader time, completion of a room or of the whole experience, scroll depth, auto vs manual continue, back button, language change, menu ShareList, the "learn more" links in About, modal dwell time.

---

## 12. Content model

**Where copy lives**
1. **Per-locale JSON** in lazy chunks (8 locales; zh_Hans = 87 KB raw / 19 KB gzip).
2. **Code references keys only:** the room configs (`zr` L14924), the artworks list (`th` L21150, 19 objects with `id, category, image{path,alt}, scene, title, period, description, caption, location`), templates (`general.*`, `scene.*`, `menu.*`, `accessibility.*`), store getters for arrays (`preloader.introCopy[4]`, `preloader.scrollVideoCopy[3]`), and **SRT cue text** (`subtitles.<inscription>.<ordinal>`).
3. HTML inside strings is rendered with `v-html`: 56 `<em>` (artwork titles), 48 `<a>` (credit-line links to 8 lending institutions' collection pages: Getty 15, Louvre 9, Oriental Institute Chicago 7, Met 6, MFA Boston 4, ANS 3, LACMA 2, Yale 2), 23 `<br>`.

**Counts (zh_Hans; `data/A1-i18n-keys.json`)**
- 14 sections, 444 leaf strings, 15,102 visible characters (21,252 with markup).
- By section (strings / chars): artIndex 125 / 4,374 · theApadana 53 / 1,946 · palaceOfXerxes 47 / 2,308 · royalTreasury 41 / 1,783 · menu 37 / 190 · gateOfAllNations 34 / 1,484 · about 26 / 848 · southEasternPalace 20 / 968 · preloader 13 / 218 · hallOf100Columns 13 / 691 · subtitles 11 / 156 · general 10 / 43 · scene 10 / 75 · accessibility 4 / 18.
- **Duplication:** 35 long strings are stored under 2–3 keys (47 extra copies). Object descriptions and captions are copied between room-scoped keys and `artIndex.*` instead of being referenced once.
- **Untranslated in zh:** `menu.accessibility`, `general.on/off`.
- **Orphans:** sound-on instruction, drag-to-rotate, sands-of-time, sections, right staircase, king-and-attendant relief, lion-head index entry, bull/lion drag labels (code uses English instead), map view label.

**Entry structures and lengths** (zh chars → estimated English words, inferred at 1.7 chars/word; from `scripts/A1/content-groups-out.json`)

| Slot | Count | zh chars min / median / max | ≈ EN words |
|---|---|---|---|
| Room name (SceneIntro) | 6 | 3 / 4 / 5 | 2–3 |
| Room description | 6 | 50 / 59 / 73 | 29–43 |
| Beat panel title | 16 | 2 / 5 / 30 | 1–18 (median 3) |
| Beat panel description | 13 | 28 / 62 / 118 | 16–69 (median 36) |
| Beat button | 5 | 4 / 4 / 9 | 2–5 |
| Article hero: title / subtitle / text | 5 / 4 / 5 | 2–7 / 5–11 / 92–131 | 1–4 / 3–6 / 54–77 |
| Article text intro | 8 | 35 / 60 / 97 | 21–57 |
| Article text body | 9 | 70 / 97 / 241 | 41–142 |
| Image description (short label) | 12 | 2 / 8 / 19 | 1–11 |
| Caption (credit line, with link) | 16–19 | 45 / 62–76 / 148 | 26–87 |
| Art detail / index description | 16–19 | 48 / 78–83 / 257 | 28–151 |
| Jewellery description | 3 | 57 / 71 / 72 | 34–42 |
| Bull / lion description | 2 | 33 / 38 / 42 | 19–25 |
| Intro title-sequence lines | 3 (+1 word) | 15 / 26 / 34 | 9–20 |
| Scroll-video lines | 3 | 24 / 38 / 42 | 14–25 |
| Subtitle cue | 11 | 5 / 12 / 29 | 3–17 |
| UI microcopy (scene.*, general.*) | 20 | 2 / 4 / 26 | 1–15 (median 2) |

**Voice** (from the zh table; English not in the mirror, so this is inferred)
- **Intro:** an epic but sober historical frame (time, place, empire, then the name), followed by "presents" and the title.
- **Bridge (scroll video):** three steps: a fact (founder and date), a purpose (architecture as royal messaging), then the only second-person moment, an invitation to imagine arriving as an honoured visitor.
- **Rooms:** present-tense curatorial description, about 35 words per room and 16–69 per beat.
- **Articles:** museum-label register: hero, intro paragraph, short body paragraphs, and object captions with full credit lines and outbound links.
- **Inscriptions:** first-person royal voice in subtitle cues, attributed with a dash.
- **UI:** 1–3-word imperatives (scroll to explore, scroll to continue, click to reveal, drag to explore).
- **Overall:** no jokes, no exclamation marks, no "we" except in the credits. The interaction model carries the drama, not the copy.
- One translation slip: the zh enter instruction tells the user to press the keyboard Enter key rather than the on-screen button.

---

## 13. Missing assets

Checked 187 referenced paths against the mirror (`scripts/A1/missing-assets.py`, applying the app's own path rules: `{deviceState}/` → `mobile/` below 920 px, `.jpg/.png` → `.webp`). **110 missing.** Rows: `data/A1-missing-assets.json`.

| Tier | Count | Items | Impact |
|---|---|---|---|
| **A: blocks the mirror** | 1 | `js/1.js` (en_US strings) | in a non-Chinese browser the mirror can never mount (mount waits for the language chunk) |
| **B: content, on demand** | 35 | VO `vo-trilingual-inscription.mp3`, `vo-stairway-inscription.mp3` + 2 `.srt`; turntable videos `akinakes`, `amphoraRhyton`, `giftBearer`, `hornedLionGriffin`, `wineJug` (.mp4); 12 `image/art-detail/*-detail` (royalSphinxes, archer, bowl, cylinderSeal, daiva, goldDaric, ladle, lion-bull, lion-head, persian-guard, phiale, scaraboid); 3 `image/royal-life/{earring,bracelet,plaque}`; 3 editorial images (`imperial-iconography-2/-3`, `persepolis-recovered-2`); 8 `image/map-<locale>` | the matching beats, modals or map open empty or broken. Not visible on the linear spine |
| **C: variants** | 64 | 26 `.mp3` samples (Safari / iOS); 20 font files (Graphik Medium, Sabon Next, Martel ×2, Noto Naskh, Noto TC ×2, Vazirmatn, plus most `.woff` fallbacks); 12 mobile files (`video/mobile/intro_masked.mp4`, `webgl/preloader/mobile/*` ×3, `webgl/dome/1k/*` ×6, fog `720p` ×2); 6 other locale chunks | other browsers, viewports and locales. Missing Sabon Next and Graphik Medium change the desktop look (serif fallback, faux-bold labels) |
| **D: dead or meta** | 10 | never rendered: `image/intro/intro-0001..0004.jpg`, `image/gateOffAllNationsIntroBackground.jpg` (a SceneIntro prop that its template never uses). Meta: `share.jpg`, `favicon.ico`, `icon.svg`, `apple-touch-icon.png`, `manifest.webmanifest` | none / sharing and PWA only |

Inferred from the pattern: the mirror was captured in a Chinese desktop non-Safari browser that went through the spine without opening most modals, the map or the VO.

---

## 14. Clever, stealable things (with how they map onto yoKi)

yoKi context: React 19 + R3F + Lenis + procedural Web Audio, a 5-chapter / 33-scene scroll film.

1. **One beat table per chapter.** `{component, active:[s,e], isNavigable, label, autoScroll}` plus a separate `cameraScroll` map whose gaps are **camera holds**. Text never fights camera motion, and timing is edited in data, not code. yoKi: a `beats.ts` per chapter driving both DOM overlays and the R3F camera clip; derive chapter navigation from `isNavigable`.
2. **Authoring unit for length.** `scrollHeight` → px = `min(vh,1000) × (1 + 0.7 × scrollHeight)`. Capping at 1000 px keeps pacing equal on tall screens. Give each yoKi scene a length in "screens", not pixels.
3. **Beat magnet.** On entering a beat window: lock input, zero momentum, ease to the beat's anchor (1 s), unlock. With Lenis: `lenis.stop()`, `lenis.scrollTo(anchor, {duration: 1, lock: true})`, then `start()`.
4. **Commit threshold at chapter end.** A ring fills over the first 60 % of the outro window. Past it, the app finishes the scroll itself (2 s), plays an end cue, runs the transition and loads the next chapter. There are no dead ends and no accidental back-and-forth at the seam.
5. **Arrival choreography.** On chapter load, auto-scroll to the title card (3 s first time, 2 s later) while the fog transition plays in; pair it with an arrival sound only when changing chapters.
6. **Honest minimum-time loader.** Show `real × minTimeTween` (3 s, power1.inOut). Hand the static HTML loader element to the app so nothing flashes.
7. **Loading hidden behind narrative.** The title sequence is scroll-stepped in 500 ms notches. Scroll is held on the third line until chapter 1 and the intro video are ready; the WebGL loader image fills 0–50 % with loading and 50–100 % with intro scroll.
8. **Music as always-running stems.** Start every chapter loop at once, silent, and only move gains (3 s cross-fades). Returning to a chapter resumes in phase with no decode or start latency. For yoKi's procedural audio: keep all chapter voices alive on one transport clock and cross-fade buses.
9. **Ambience as invisible beats.** Indoor/outdoor beds are just components with progress windows and 1 s fades, so spatial sound changes live in the same timeline as the visuals.
10. **Ducking and housekeeping.** VO ducks music to 0.3 over 0.25 s. The tab going hidden mutes after 500 ms. Bake 10 ms fades into loop buffers. Expose `?music=&ambient=&ui=` for the sound designer. Prefer AudioParam ramps over per-frame tweens (their GSAP approach freezes in background tabs).
11. **Randomised hover sounds.** A one-line directive picks 1 of 3 variants per hover. Cheap and alive.
12. **Dim the 3D, not the DOM.** A WebGL overlay colour (`rgb(27,12,24)`) at alpha 0.2 base, 0.35 behind text, 0.1 under the menu and up to 0.8 at the finale, plus a blurred black blob behind headings. In yoKi this is a uniform on the final postprocessing pass, animated per beat.
13. **Then/now iris.** A clip-path circle grows from a 3D-pinned hotspot to the farthest corner. The photo is positioned so its `focusPoint` sits under the hotspot, and it auto-opens at the finale. It fits a "memory vs present" device in yoKi.
14. **Pinned DOM hotspots with restraint.** Screen positions are projected every frame after the WebGL update. Free-look rotation fades out on the way in (`rotateRestrictionIn/Out`) so the pins stay locked to the object. Magnetic rings add tactility.
15. **Universal close.** The menu button becomes "close" for whatever is open (store `isCloseActive` + callback). Users learn one place to exit.
16. **Text reveal kit.** Three presets (words rise, lines reveal, title chars rotate from 12°), cached SplitText, and an automatic fallback to line reveals for Arabic, Persian and Hindi. Two house eases (`0.3,0,0.25,1` and `0.2,0,0,1`) give the whole site one feel.
17. **Height-aware fluid type.** `min(20vh, max(75px, calc(12.5px + 9.77vw)))` stops giant titles overflowing short, wide screens. `--vh` handles mobile browser chrome.
18. **Composable transition controllers.** Each component owns in / out / loop timelines and nests children at relative offsets (`"<0.1"`). Pages hold their transition-in until the scene reports ready (flow hijack). In React: a small `useTransitionTimeline` hook with child registration.
19. **Analytics taxonomy.** Synthetic page views per chapter plus `{room, hotspot, artObject}` on every interaction makes chapter funnels trivial.
20. **SRT cues as i18n keys.** One timing file serves every language.

**Avoid** (seen here):
- a11y toggles with no effect and a no-op menu link;
- hard-coded English;
- invalid `lang` codes;
- object text duplicated per placement;
- an abstract router that kills deep links and share-a-chapter;
- no Esc key;
- mute and progress not persisted;
- two copies of smooth-scrollbar and three core-js versions;
- room 4's back card labelled with the wrong room ("3 · Apadana" instead of Palace of Xerxes);
- Treasury reusing the Apadana loop;
- the anti-click fade list missing one loop.

---

## Appendix A: Quirks and bugs found
- Back card in room 4 shows number 3 with the Apadana name (config L15732; should be Palace of Xerxes).
- Fog transition: the field `videoOut` loads `fogTransitionIn*.mp4` and `videoIn` loads `fogTransitionOut*.mp4` (naming swap, L14308).
- `addFadeToSamples` lists indoor-op2 twice and omits indoor-op3 (L19378).
- Un-muting during a VO sets music to 0.5 instead of the 0.3 duck level (L18200).
- The visibility handler reads an undefined `this.muted` (harmless) (L23040).
- Unknown room slug redirects to a route name (`intro`) that does not exist in the route table (L17306 vs L17645).
- Every analytics push is console-logged, and the bullet nav logs "[BULLET NAV ACTIVE]".
- Unused but shipped: SandsOfTimeHotspot, AriaLiveNarration, EditorialCarousel, `showNextImage`, the SceneIntro `backgroundImage` prop, the `title-plane` debug element, the forward-only scroll plugin.

## Appendix B: Files produced by A1
- Notes: `notes/A1-app-ui-flow.md` (this file).
- Data:
  - `data/A1-scenes.json`: room configs, derived timings, enums.
  - `data/A1-i18n-keys.json`: 444 keys with field, chars, flags, usage, orphans.
  - `data/A1-gsap-tweens.json`: eases, reveal presets, 35 tweens.
  - `data/A1-css-tokens.json`
  - `data/A1-audio-map.json`: 26 samples, triggers, windows, durations.
  - `data/A1-analytics-events.json`: 26 event rows (25 distinct events), funnel, gaps.
  - `data/A1-missing-assets.json`: 187 checks, tiers.
  - `data/A1-components.json`: 77 components with lines and roles.
  - `data/A1-artworks.json`: 19 objects.
  - `data/A1-contrast.json`
- Beautified sources: `beautified-A1/{app.js, vendors.js, 6.js, app.css, vendors.css, index.html.txt}`.
- Scripts (static parsing only; mirror JS never executed): `scripts/A1/`
  - `modmap.js`, `extract-literal.js`, `extract-i18n.js` (acorn-based; `package.json`, `package-lock.json`, `node_modules/` with acorn 8 + acorn-walk 8);
  - `css-tokens.py`, `contrast.py`, `i18n-stats.py`, `content-groups.py`, `missing-assets.py`, `ogg-duration.py`, `build-data.py`, `build-audio-map.py`;
  - intermediates `zr-raw.json`, `artworks-raw.json`, `zh_Hans.json`, `app-modmap.*`, `vendors-modmap.*`, `app-css-condensed.txt`, `css-summary.txt`, `css-tokens-raw.json`, `i18n-stats-out.json`, `content-groups-out.json`, `missing-assets-out.json`, `ogg-durations.json`, `contrast-out.json`, `component-roles.json`, `scratch.txt`.
