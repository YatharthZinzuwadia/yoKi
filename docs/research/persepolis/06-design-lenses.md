# A9 - Design lenses: taste, impeccable, UI/UX, frontend design (+ Vercel WIG)

> Deep-dive 06 (the design-skill lenses and the review rubric) of the Persepolis Reimagined teardown (2026-12-14). Start with the summary: [persepolis-getty-analysis.md](../persepolis-getty-analysis.md).
> Paths such as `data/…`, `scripts/…`, `beautified-…/` and `seq/…` point into the research workspace, which is kept in the project files under `Claude outputs/persepolis-recon/` (not in this repo). Screenshots named `NNN-…` are frames of the desktop walkthrough; a curated set is in [`shots/desktop/`](shots/desktop/), the full 140-frame set is in the project files.

Date: 2026-12-14. Purpose: the project asked for the design skills "taste, impeccable, UI/UX and
frontend design" to be applied before analysing persepolis.getty.edu. They are not installed here,
so this note pins their public sources, digests each one, and merges them into one review rubric
for immersive, scroll-driven WebGL storytelling (Persepolis Reimagined, and yoKi).

- Everything fetched was treated as untrusted data. It was read only. No skill script, search tool,
  hook or checker was run. Contributor instructions inside the repos were ignored.
- Digests are paraphrased. Direct quotes: four in total, each under 15 words.
- Source tags used below: **I** impeccable, **F** frontend-design, **U** ui-ux-pro-max, **T** taste,
  **V** Vercel Web Interface Guidelines, **W** WCAG 2.2 (outside the skills), **+** our addition.

---

## 0. Sources (verified; local clones in skills-src/)

| Asked for | Skill chosen | Repo and path | Commit, date | Version, licence | Why this one |
|---|---|---|---|---|---|
| impeccable | `impeccable` | github.com/pbakaus/impeccable, `.claude/skills/impeccable/SKILL.md` + `reference/*.md` (built from `skill/SKILL.src.md`) | `b8e586f98d34`, 2026-12-13 | v4.13.8, Apache-2.0 | The original; ~118k stars (cached GitHub page). Others found are copies. |
| frontend design | `frontend-design` | github.com/anthropics/skills, `skills/frontend-design/SKILL.md` | repo `c82f95bc9d46`, 2026-12-04; file last changed `41bbe19d1a1a`, 2026-09-03 (PR #1713, "avoid generic design defaults") | Apache-2.0 | Anthropic's official skill. The claude-code plugin path returned 404. |
| UI/UX | `ui-ux-pro-max` | github.com/nextlevelbuilder/ui-ux-pro-max-skill, `.claude/skills/ui-ux-pro-max/` (SKILL.md, references/, data/*.csv) | `dc798091282c`, 2026-12-13 | v2.15.0, MIT | The best-known "UI/UX" skill, ~160k stars (cached page). Gitee copies are mirrors. |
| taste | `design-taste-frontend` ("tasteskill 2.5.1") | github.com/Leonxlnx/taste-skill, `skills/taste-skill/SKILL.md` + `references/*.md` | `952435f63ace`, 2026-11-27 | 2.5.1, MIT | The root of the network, ~127k stars (cached page). Other "taste" repos are forks or remixes. |
| taste (classic) | `taste-skill-v1` | github.com/Leonxlnx/taste-skill-classics, `skills/taste-skill-v1/SKILL.md` | `5e08c9383dc4`, 2026-10-19 | MIT | Read for context only, because v2.5 reverses several of its rules. |
| (installed in yoKi) | `web-design-guidelines` | .claude/skills/web-design-guidelines/ (from vercel-labs/agent-skills). Rules: `references/command.md` | pinned to vercel-labs/web-interface-guidelines `434b7f91364665f2f733b310ec54809bf8f37937`, 2026-10-05 | v1.1.0 | SHA-256 `d246b026...0234` matches. Byte-identical to upstream HEAD; SKILL.md is identical to the agent-skills copy. |

Star counts are approximate: they come from cached GitHub pages, because the API was not reachable.

---

## 1. Per-skill digests

### 1.1 impeccable (I)

**What it is for.** A single "design director" skill.
- Sub-commands: new work, critique, audit, polish, animate, typeset, colorize, layout, adapt, optimize, harden, clarify, onboard, delight, bolder, quieter, distill and overdrive.
- Tooling: a deterministic anti-pattern detector (63 rules) and a live in-browser overlay.

**Core principles**
- **Ambition follows the surface's mode.**
  - The four modes are Persuade (selling), Operate (tools), Read (documents) and Experience.
  - In Experience mode the visitor is inside the work: the artifact leads and the chrome recedes.
  - Persuade and Experience get bold, committed work. Operate and Read show ambition as precision.
  - Both Persepolis and yoKi are Experience.
- **"The brief wins."** Pinned aesthetics, eras and fonts beat any pattern warning. Steering a clear brief toward your own taste counts as failure.
- **Specificity first.** Ask whether an unrelated product could wear the design unchanged. Judge this before looking at detector output.
- **Craft floor.** The floor is mechanics, not direction: contrast, depth, spacing, type, motion, states, browser surfaces, copy and coverage. Build it quietly. Once it passes, spend everything on the committed world. If torn between refined and committed, commit.
- **Commitment is depth.** Use one dominant move and keep the rest still in the same material. "Busy is louder, not bolder."
- **Colour.** Pick a strategy before picking colours:
  - Restrained: tinted neutrals plus one accent.
  - Committed: one saturated colour covers 30-60% of the surface.
  - Full palette: 3-4 named roles.
  - Drenched: the surface is the colour.

  Decide light or dark from the physical scene of viewing (who, where, what light), never from the category.
- **Type.** Choose faces like objects from the subject's world. A listed set of over-used defaults needs a reason that no other face could meet.

**Review procedure (critique)**
1. Run two isolated assessments.
   - **A, design review:** specificity, holistic design, cognitive load, emotional journey (peak-end rule, valleys, reassurance), Nielsen's 10 heuristics each scored 0-4, and 2-3 personas.
   - **B, evidence:** the detector plus browser inspection at desktop and 390x844.
   - A must finish before B's findings enter, so the measurements never anchor the judgment.
2. Log every defect as its own finding (F1, F2...) with severity, heuristic, location and fix. For each heuristic below 4, name the findings whose fixes earn its next point.
3. Score out of 40.
   - Bands: 36-40 excellent, 28-35 good, 20-27 acceptable, 12-19 poor, 0-11 critical.
   - Most real interfaces land between 20 and 32.
   - On Experience surfaces, heuristic 7 (flexibility) and heuristic 10 (help) may be marked n/a, and the total is renormalised.
4. Severity runs from P0 (blocks the task) through P1 (fix before release) and P2 (has a workaround) to P3 (polish). Anything a user would contact support about is at least P1.
5. Personas: an impatient power user, a confused first-timer, an accessibility-dependent user, a deliberate stress tester and a distracted mobile user, plus 1-2 personas specific to the project.
6. Cognitive load: 0-1 checklist failures is fine, 2-3 is moderate, 4 or more is critical. Show at most 4 options per decision and at most 5 top-level nav items. A gallery asks one decision per screen.
7. Motion review.
   - Capture frame strips (before, first, middle, last, settled) in normal and in reduced motion.
   - A fresh reviewer checks continuity: entrance replays; crossfade dips, where summed opacity leaves 0.95-1.05; orphaned lingering layers; end-of-transition paint swaps; shadow jumps.
   - It also checks craft and reduced motion, then rules ship, fix or recapture.
   - Never judge motion from one screenshot.
8. Audit (technical): accessibility, performance, theming, responsive and implementation integrity, each scored 0-4, for a total out of 20. Bands: 18-20, 14-17, 10-13, 6-9, 0-5.

**Anti-patterns ("slop" tells)**
- Page scaffolds:
  - same-size icon-heading-text card grids, and nested cards
  - the hero-metric template (big number, small label, stats, accent)
  - an eyebrow or kicker above a heading (an outright ban)
  - 01/02/03 numbering without a real sequence
  - unneeded modals
- Surface habits:
  - gradient text; decorative glass or blur
  - a coloured bar down one side of a rounded box
  - hard offset shadows
  - filler sparklines or progress rings
  - monospace as a "technical" costume; system display faces
  - emoji or unicode glyphs as icons
  - geometric masks faking photo cut-outs
  - loaded symbols as ornament (a ban)
  - light or dark chosen by category
- Dark-page tells:
  - zero-offset coloured glow shadows
  - radial "halo" or "spotlight" gradient washes behind a hero
  - grey text on coloured grounds
- Motion: bounce or elastic easing by reflex; identical fades on every section.
- Fonts listed as training-data defaults: Fraunces, Playfair Display, Cormorant, Lora, Crimson, Newsreader, Syne, Space Grotesk, Space Mono, IBM Plex, Inter as display, DM Sans/Serif, Outfit, Plus Jakarta Sans, Instrument Sans. The detector also names Inter, Roboto and Geist.
- Other detector rules: flat type scales, tight leading, tiny text, overlong lines, wide body tracking, em-dash saturation, justified rivers, one-word last lines, all-caps body text.

**Thresholds**
- Contrast: body 4.5:1; large text 3:1; UI, icons and focus 3:1.
- Body text 16px or more.
- Measure: 65-75ch (craft floor), 45-75ch (typeset).
- Display text at most 6rem. Tracking no tighter than -0.04em.
- Detector flags:
  - type scale steps below 1.25x
  - leading below 1.3 (1.5-1.7 recommended)
  - body text below 12px; UI text below 11px
  - body tracking above 0.05em
  - lines above about 80 characters
  - 8 or more em dashes at about one per 500 characters
- Motion durations: 100-150ms feedback, 150-300ms state change, 300-500ms overlay or view change, 500-800ms authored focal entrance. Exits are faster than entrances.
- Easing example: `cubic-bezier(0.16,1,0.3,1)`.
- "Quieter" pass: saturation 70-85%; travel distances 10-20px.
- Web vitals: LCP under 2.5s, INP under 200ms, CLS under 0.1.
- Frames: 16ms per frame; simplify below 50fps.
- Targets 44px (the WCAG floor is 24px). Onboarding tours 3-7 steps.

### 1.2 frontend-design (F, Anthropic)

**What it is for.** Steering generated UI away from templated defaults toward a distinct, subject-grounded identity. It is a short brief (about 1,500 words) with no tooling.

**Core principles**
- Work like a studio design lead whose client has already rejected cliché.
- Ground every choice in the subject: its industry, materials and vernacular. If no subject is given, propose one with its audience and primary job.
- **The hero.** Open with the most characteristic thing in the subject's world, in whatever form fits it: headline, image, animation or interaction. The big-number-plus-gradient hero is a default; use it only if it truly fits.
- **Type carries the personality.**
  - Use one or two families, clearly distinct.
  - Set the scale after Bringhurst's *The Elements of Typographic Style*.
  - Keep lines under 80 characters. Serif body text can run slightly longer and needs a little more leading.
- **Structure encodes information, never decoration.** Number things only when the content is a real sequence (a timeline, steps).
- **Motion.** One orchestrated moment beats scattered effects. Motion that answers a person's action is welcome when it shows what changed.
- **Restraint.** "Spend your boldness in one place." Build to a quality floor without announcing it:
  - responsive
  - visible keyboard focus
  - reduced motion
  - accessible colour

  Before shipping, remove one accessory (the Chanel test).
- **Copy is design.**
  - Write from the user's side, in plain active verbs.
  - A control says what happens, and an action keeps its name through the whole flow.
  - Errors explain what happened and how to fix it, without apology.
  - Empty states invite action.

**Review procedure.** Two passes.
1. Write a compact plan:
   - 4-6 named hex colours
   - typefaces and their roles
   - a layout concept with one-line prose plus ASCII wireframes, including alignment
   - the page's principles
2. Check the plan against the brief. Would a similar prompt land in the same place? If any part is a default rather than a choice, revise it and say why.
3. Build, critique from screenshots as you go, and keep notes on what was tried.

**Anti-patterns.** Five clusters that AI designs fall into whatever the subject:
1. Warm cream (about #F4F1EA) with a high-contrast serif and a terracotta accent (about #D97757).
2. Near-black with one acid-green or vermilion accent.
3. Broadsheet layout: hairline rules, zero radius, dense columns.
4. The SaaS card kit: identical rounded cards, one radius everywhere, the same soft grey shadow (rgba(0,0,0,.1)), gradient washes.
5. Template chrome:
   - tracked all-caps eyebrows on every heading
   - "A · B · C" meta strings
   - "WORD — fragment" labels
   - #0B0B0B or #111 standing in for black
   - mono data labels
   - "→" appended to links

Typographic tells: one word accented in a headline, all-caps labels, labels nobody needs. Motion tells: a fade-and-slide-up on every section, and hover effects on every card. The brief overrides all of these if it asks for them.

**Thresholds.** Few by design: 1-2 families, 4-6 palette colours, lines under 80 characters.

### 1.3 ui-ux-pro-max (U)

**What it is for.** A searchable design-intelligence database plus rules. A Python search tool (not run here) queries CSVs:
- 80 styles, 194 palettes and reasoning profiles, 74 font pairings
- 141 UX guidelines, 20 GSAP presets
- 23 stack guides, including three.js

Its workflow is in four steps:
1. Analyse the product type, audience, style keywords and stack.
2. Generate a design system, optionally tuned by variance, motion and density dials.
3. Run supplementary searches.
4. Apply the stack guidelines, then the pre-delivery checklist.

**Core principles**
- Rule priority:

  | Level | Categories |
  |---|---|
  | Critical | accessibility; touch and interaction |
  | High | performance; style fit; layout and responsive; navigation |
  | Medium | type and colour; animation; forms and feedback |
  | Low | charts |

- Motion must carry meaning and spatial continuity.
- Never assume a stack.
- Reasoning profile for museums and galleries:
  - storytelling-led, minimal or Swiss, with motion
  - art-appropriate neutrals with exhibition accents
  - fail states: clutter, or no online access to the collection
- Landing patterns that bear on our two subjects:
  - **Scroll-triggered storytelling:** the narrative must make sense without the effects; show a progress indicator; simplify on mobile; keep the full DOM reading order; under reduced motion, drop parallax and scrub and show each chapter in a finished readable state.
  - **Immersive experience:** offer skip, keyboard, reduced-motion and non-3D fallback paths, plus a mobile fallback.
  - **Horizontal scroll journey:** scroll-jacking only with care, and off under reduced motion.

**Review procedure.** Run the relevant searches, read the Critical and High quick-reference rules as a final pass, then tick the canonical pre-delivery checklist:
- 375px and landscape tested
- reduced motion and largest text size checked
- dark-mode contrast measured separately
- targets of 44pt or more, safe areas respected
- consistent SVG icons; pressed states that don't shift layout
- focus order matches visual order
- no gesture conflicts
- readable measure on large screens

**Anti-patterns**
- Accessibility and touch: removed focus rings; unlabeled icon buttons; hover-only interaction; instant 0ms state changes.
- Performance and layout: layout thrash; layout shift; horizontal scroll; disabled zoom.
- Style: emoji as icons; mixing flat and skeuomorphic styles at random.
- Motion: one duration for everything; animating width or height; no reduced-motion handling.
- Navigation: broken back behaviour; no deep links; overloaded nav.

**Thresholds**
- Contrast 4.5:1 (7:1 AAA). Non-text 3:1. Focus indicator 2-4px.
- Targets: 44pt or 48dp, 8px apart. Web floor 24px.
- Responsiveness:
  - feedback and input latency under 100ms; a skeleton for anything over 1s
  - 16ms per frame
  - CLS under 0.1
- Type: body 16px, line-height 1.5-1.75, measure 65-75 characters on desktop and 35-60 on mobile.
- Motion rules:
  - animate 1-2 key elements per view
  - exits about 60-70% of the entrance duration
  - stagger 30-50ms
  - press scale 0.95-1.05
  - nothing lingers below opacity 0.2
- Motion presets: hover 150-500ms, reveal 300-600ms, page change 200-800ms, loaders 0.8-1.6s, ambient loops 3-6s.
- three.js rules:
  - one renderer per page, since browsers allow only about 8-16 contexts
  - cap DPR at 2; FOV 45-75 degrees (fisheye above 90)
  - dispose geometry, materials and textures
  - segment budgets: hero 32-64, background 8-16, stand-ins 6-8
  - InstancedMesh at 50 or more copies
  - particles: start at 1-3k (over 50k drops frames on mid-range phones)
  - pointer lerp 0.03-0.1; scroll scrub around 1s
  - pause the loop when the tab is hidden; time-based delta, safe at 120Hz
  - a live reduced-motion listener
  - canvas with `role="img"` and an aria-label
  - pointer cursor on raycast hits
  - ACES tone mapping with sRGB output

### 1.4 taste (T): tasteskill 2.5.1, with a note on v1

**What it is for.** Building professional *company websites* to a figma.com / x.ai bar, with plain copy and real photographs.
- It is strongly gated by "kind" (software, gaming, tech, product, service, place). Effects, WebGL scenes and dark pages are allowed only on tech kinds.
- It states that the result should not look like an art piece. Its scope is therefore narrower than ours, but its anti-slop, motion and WebGL-cost numbers transfer.
- **Security note:** its SKILL.md frontmatter registers a Stop hook that runs `node gate.mjs`. Installing it would execute its scripts automatically. impeccable's hooks also run its engine unsandboxed. Review both before installing either into yoKi.

**Core principles**
- Show the real thing on every screen, in a voice of its own.
- One system across the page; one section per screen.
- Choices are "dealt" by scripts with a history, so pages differ, rather than picked by taste.
- One hero entrance plus one or two dealt "moments" per page, with calm between beats.
- "Scrolling moves nothing but the dealt moment." A scroll moment is scrubbed to the scrollbar, runs backwards on the way up, and shows a finished state at both ends.
- Text stays live and readable at every step of the motion.
- Reduced motion, no script, and phones all get the finished still.

**Review procedure**
1. Write all the copy first, with a voice card.
2. Plan the page screen by screen.
3. Deal the choices; build.
4. Run its own checkers:
   - copy lint
   - consistency at several widths
   - layout check at 1440x900 down to 390x844
   - screenshots
   - perf budget
5. Run a finish gate, at most three rounds, that also walks the page at 320px for overflow, collisions and tap size.
6. Read the copy aloud.
7. Apply the swap test: put a rival's name, or the same trade in another town, into the headline and sub-line. If it still reads true, rewrite.

**Anti-patterns**
- Motion and scroll:
  - cards or sections fading in on scroll
  - parallax on text
  - scroll-jacking and smooth-scroll libraries (Lenis, Locomotive, ScrollSmoother)
  - random blinking or text scramble
  - a loader, gate or intro before reading
- Pointer and decoration:
  - a replaced cursor
  - magnetic buttons
  - cards that tilt or glow at the cursor
  - carousels and timed tabs
  - glass or frosted panels; scrims over photos
  - captions under images
- Colour: violet or lavender (OKLCH hue about 270-330); pure #000.
- Type: tracked capitals or small caps; 700 or 800 weights.
- Copy tells:
  - ban-words ("delve", "tapestry", "seamless"...); stock lines; assistant residue
  - em dashes everywhere; dead metaphors ("journey", "ecosystem")
  - a warm, wry, literary house voice used for every client
  - invented specifics; strips of three or four figures; "X. Y." two-fragment headings
  - contrast frames and negation runs
  - virtue words about ourselves; a dry closer on every paragraph
  - the default cast of names; polished testimonials; round proof figures
  - perfect evenness; process talk ("Below, you'll find")
- It also lists the tells that its own rules over-correct into.

**Thresholds**
- Motion durations:
  - hover 150ms in, 120ms out; press 90ms
  - panel 200ms; slide 240ms; image 600/400ms
- Eases:
  - UI: `(.2,.8,.2,1)`
  - settle: `(.22,1,.36,1)`
  - travel: `(.65,0,.35,1)`
  - loops: linear
  - no overshoot
- Motion distances: lift 2px, zoom 1.02-1.03, press 1px and 0.985 scale.
- Entrance about 1.1s in total: lines 700ms each, 80ms apart; followers 12px over 520ms.
- Reveals 600-1000ms. An "enter" develop runs 1.6-1.8s.
- A pause button for anything still moving 5s after it is seen.
- Ambient motion:
  - cycles of 4s or more
  - a drift of a few px per second
  - 2-10% of pixels changing per 0.9s
- WebGL:
  - at most 4 live contexts
  - one sample per CSS pixel or less (0.75 when large), about 1.5MP, DPR 1.5 or less
  - noise, particles and raymarching at half resolution and 30fps or less
  - drop DPR when frames take 21-24ms or more
  - a poster first and a still fallback (reduced motion, phone, WebGL failure)
  - no sound on entry; pointer play off on touch; one pointer effect per page
- Perf budget:

  | Measure | Warn above | Fail above |
  |---|---|---|
  | Transfer | 1500 KiB | 3000 KiB |
  | Images total / largest single | 1200 / 350 KiB | 2400 / 700 KiB |
  | JS / CSS | 450 / 120 KiB | 900 / 250 KiB |
  | Requests | 60 | 110 |
  | Fonts (families / files / bytes) | 2 / 4 / 160 KiB | 3 / 6 / 320 KiB |
  | FCP / LCP (lab, CPU-rendered) | 2.5 / 4.5 s | 4.5 / 8 s |
  | CLS | 0.1 | 0.25 |

- Type:
  - body 16px or more; leading 1.5-1.8
  - text ink 7:1; muted 4.5:1 and only for labels; large text 3:1 at 24px or more
  - nothing below 13px; lines of 62 characters or fewer
  - scale steps of 1.3x (1.2x below 1024px)
  - tracking -0.5% to -4.5% at 40px or more
  - no light weights below 20px
- Colour:
  - the interface is 90-95% neutral
  - an accent covers under 3% of a screen
  - one warm near-black ink
- Tap targets 44px, failing if another target is closer than 8px. No overflow at 320px.

**v1 (classic) note.**
- v1 used three dials: variance 8, motion 6, density 4.
- It banned neon glows, pure black, custom cursors, Inter, three equal cards and fake round numbers. It required `min-h-[100dvh]` heroes.
- It also *recommended* magnetic buttons, perpetual micro-animations, scroll hijacking and spring physics (stiffness 100, damping 20).
- v2.5 reverses several of these. Treat v1 as superseded.

### 1.5 Vercel Web Interface Guidelines (V, installed in yoKi)

**What it is for.** A code-level compliance review. Read the bundled rules, then the files, and report terse `file:line` findings grouped by file. The skill says to use the bundled rules and not fetch them at runtime.

**Core principles.** Interfaces should be honest about their state, keyboard-complete, respectful of user settings (reduced motion, zoom, colour scheme, locale), fast, and free of surprises.

**Rule areas, by category**
- Accessibility and focus: labels, semantics, visible focus via `:focus-visible`.
- Forms: input font 16px or more on mobile; never block paste.
- Animation:
  - honour reduced motion
  - transform and opacity only, never `transition: all`
  - interruptible
  - motion lasting over 5s next to content needs pause, stop or hide
  - muted loops stop under reduced motion
- Typography: the "…" glyph, curly quotes, non-breaking spaces, tabular numerals, `text-wrap: balance`.
- Content handling, images and performance:
  - image dimensions set
  - lazy loading below the fold
  - virtualise long lists
  - preconnect; preload fonts with swap
  - video instead of GIF
- Navigation and state:
  - the URL reflects state
  - deep links
  - destructive actions confirmed or undoable
- Touch:
  - `touch-action: manipulation`
  - `overscroll-behavior: contain`
  - every gesture has an alternative
- Layout: safe-area insets.
- Theming: `color-scheme`, `theme-color`.
- Locale: `Intl` formats; `translate="no"` on names.
- Hydration safety; hover states that raise contrast.
- Copy (labelled Vercel house style, not universal): active voice, Title Case, numerals, specific labels, errors that offer a fix.

**Anti-patterns flagged**
- Zoom disabled (`user-scalable=no` or `maximum-scale=1`).
- Paste blocked.
- `transition: all`.
- Outline removed without a replacement.
- Click handlers on div or span; navigation by onClick.
- Unsized images; unvirtualised long lists.
- Unlabeled inputs; unlabeled icon buttons.
- Hard-coded date or number formats.
- Unjustified autofocus.
- GIFs where video would do.
- Gesture-only actions.

**Thresholds (with the upstream README)**
- Hit targets 24px or more, 44px on mobile.
- Loading states: a show delay of about 150-300ms and a minimum visible time of about 300-500ms.
- Mutations under 500ms.
- Captions for speech and meaningful sounds; transcripts.
- Prefer APCA as the contrast check.
- Avoid gradient banding.
- Test iOS Low Power Mode, Safari, CPU throttling, and ultra-wide at 50% zoom.

---

## 2. Combined rubric: immersive WebGL storytelling (two pages)

**Run it like this.** Mode: Experience [I]. Write Pass A (judgment: specificity, pacing, emotion, peak-end) before reading Pass B (frame trace, worst-frame contrast, axe, lab Lighthouse, frame strips) [I]. Swap test first: put another museum's or person's name on it; if nothing breaks, P1 [I F T]. Score sections 0-4 (/48; bands 90/70/50/30%). Findings are F# at P0 harm or block, P1 pre-release, P2 workaround, P3 polish [I]. Evidence: 1440x900, 390x844, 320 wide; throttled CPU; Safari and iOS Low Power Mode; normal and reduced motion [I T V].

**1 First impression and the opening ritual**
- Poster or title paints within 2.5s (LCP). Lab fail lines: FCP 4.5s, LCP 8s [I T].
- Honest loader: progress from real bytes and compiles, never a timer. Shown after ~150-300ms, held at least ~300-500ms [V U].
- Loader time does the work: all shaders compiled, chapter 1 decoded, no frame over 50ms on the first scroll [+].
- Opens on the subject's most characteristic thing and passes the swap test [F I].
- One authored entrance: focal element 500-800ms, whole cascade ~1.1s [I T].
- The entry card states sound, content notes and length, and offers a text or no-WebGL route [U +].
- *Anti-patterns:* fake percentage counters; a logo-only splash; sound on entry; "scroll to explore" as the whole idea; a big-number hero.

**2 Typography**
- 1-2 distinct families from the subject's world; a face from the over-used list needs a stated reason. At most 2 families, 4 files and 160KB, preloaded with `swap` [F I T V].
- Body at least 16px, leading 1.5-1.8, measure 45-75ch (35-60 on phones) [I U T].
- Scale steps of 1.25x or more; display at most 6rem; tracking no tighter than -0.04em; nothing under 12px [I T].
- Text over the scene holds 4.5:1 on *every* frame of its motion [T W].
- Words are live DOM. In-world type has a DOM mirror with `lang` set (Devanagari, Gujarati) [T U +].
- Curly quotes, the "…" glyph, non-breaking spaces, tabular counters, balanced headings [V].
- *Anti-patterns:* one accented word in a headline; tracked all-caps eyebrows; gradient text; mono as costume; light weights under 20px; em dashes as a habit.

**3 Colour and light**
- 4-6 named colours from the subject's materials and light. A declared strategy (Restrained, Committed 30-60%, Full, Drenched). Light or dark comes from the viewing scene [F I].
- Contrast: body 4.5:1, large text 3:1, UI and focus 3:1, measured on the brightest and darkest frames [I U W +].
- Each grade shift means something (chapter, time, mood) and is documented [U +].
- Glow and bloom are light in the world. Chrome stays neutral, accents cover under 3% of the screen, and the UI has no halos [I T].
- Dithered fog and gradients (no banding). ACES tone mapping with sRGB output [V U].
- *Anti-patterns:* cream, serif and terracotta; black with acid green or vermilion; purple-cyan gradients (hue 270-330); radial spotlight washes; grey text on colour [F T I].

**4 Layout and composition**
- One focal subject per frame. A competitor at the same scale fails [I].
- Overlay text has a reserved zone clear of the focal subject at 16:9, 21:9 and portrait [+ V].
- FOV 45-75 degrees. Above 90 only as a deliberate effect [U].
- Numbers only for true sequences (chapters qualify). More space above a heading than below it [F I].
- Safe-area insets, `100dvh`, no overflow at 320px [V T].
- *Anti-patterns:* card grids or nested cards; broadsheet hairlines by default; everything centred; needless modals [I F].

**5 Motion, easing and pacing**
- Scroll is a playhead: every beat scrubs both ways and has a finished state at each end [T].
- Arrivals decelerate (for example `cubic-bezier(0.16,1,0.3,1)`). No bounce. Camera springs critically damped [I T +].
- Durations: feedback 100-150ms, state 150-300ms, view 300-500ms, focal 500-800ms. Exits ~60-70% of entrances [I U].
- One signature beat per chapter, 1-2 moving elements per view, calm between beats [F U T].
- Crossfades keep brightness: summed opacity stays 0.95-1.05 unless a dip is authored [I].
- Nothing parks at opacity 0-0.2. Loops run 4s or longer [U T].
- *Anti-patterns:* fade-up on every section; parallax on text; scrambled type; `transition: all`; animating layout properties.

**6 Interaction and affordances**
- Hotspots are visible at rest, never hover-only [U +].
- Feedback within 100ms. Hover ~150ms in, ~120ms out [U T].
- Targets at least 24px (W 2.5.8), 44px on touch, 8px apart [V U T].
- The system cursor stays and changes on raycast hits. One pointer effect per view, lerp 0.03-0.1, off on touch [U T].
- Every action has a keyboard path. Focus ring 2-4px at 3:1. Tab order follows the story. Animations interruptible; gestures have alternatives [U I V +].
- *Anti-patterns:* magnetic buttons; tilt or glow cards; pixel-hunt hotspots; replaced cursors; emoji icons.

**7 Sound** (thin in the skills; W and + fill in)
- Silent until a deliberate gesture [T W].
- Mute and volume always visible, keyboard-reachable and remembered [W 1.4.2 +].
- Audio follows the film clock: it ducks or rewinds on reverse scroll and pauses in hidden tabs. Each cue is tied to a beat; silence is used on purpose [+ U].
- Speech captioned, lyrics available; the story survives on mute [V U].
- Songs loudness-matched (within ±2 LU), peaks at -1dBTP or lower, chapter crossfades 1-3s [+].
- Streamed per chapter, outside the opening byte budget [T +].
- *Anti-patterns:* autoplay; mute buried in a menu; audible loop seams; click sounds on hover.

**8 Content and voice**
- Copy passes the swap test [T I].
- One job per line, plain verbs, the subject's own words [F I].
- Facts true and sourced; specifics real, never invented [T +].
- yoKi: lines follow `docs/11-voice.md` (calm, poetic, concrete; no codes or shock lines) [+].
- Specific content notes before mature material, also on deep links [+].
- Controls name their action ("Begin with sound", "Chapter 3") [F V].
- *Anti-patterns:* stock lines ("unlock", "journey", "tapestry"); "X. Y." headings; "not X, but Y"; virtue words; stat strips; one house voice for every subject.

**9 Navigation, progress and endings**
- A quiet chapter or progress mark shows position at all times [U].
- The chapter index has 5-7 items at most, one action away [I].
- Chapter deep links, and the URL updates. Back, reload, share and skips all land in a working state [V U].
- Native scroll stays intact: Space, PgDn, arrows, Home/End, an honest scrollbar [+ T U].
- A peak-end ending: a held final frame, credits, then replay, chapters and sources [I U].
- Reduced-motion and no-WebGL routes show each chapter finished and readable [U T].
- *Anti-patterns:* scroll-jacking that breaks keys or the scrollbar; fade to black with nothing after; Back leaving the site.

**10 Accessibility**
- Reduced motion gets a designed alternative (stills, crossfades), tracked live. Motion over 5s can be paused [U T V; W 2.2.2].
- At most 3 flashes per second, no saturated red flashes. A breach in a horror or gore beat is P0 [W 2.3.1].
- The canvas has `role="img"` with a current label, or a parallel DOM narrative exists [U T].
- Full keyboard operation, with a skip link to a text version [U V].
- Captions and transcripts. 200% zoom works. Pinch-zoom is never disabled [V U].
- *Anti-patterns:* removed focus outlines; the canvas as a black box; reduced motion giving a blank page.

**11 Perceived performance**
- 16ms frames. Simplify below 50fps. Drop DPR when frames reach 21-24ms [I U T].
- DPR 1.5 by default, 2 at most, adaptive [T U].
- Noise, particles and raymarching at half resolution and 30fps or less. One renderer, at most 4 live contexts [T U].
- Nothing compiles or uploads mid-film. The next chapter is prefetched. Dispose on leave; pause when hidden [U +].
- Opening at most 1.5MB before first interaction (3MB fails). JS at most 450KB. Models ~2MB. CLS under 0.1. INP under 200ms [T I U].
- *Anti-patterns:* a spinner after the loader; texture pop-in; GC stutter; DPR 3 on phones; frame-count timers.

**12 Mobile**
- A designed phone tier: start at 1-3k particles (over 50k drops frames), with lighter post-processing [U +].
- Portrait reviewed at 390x844 and 320px, with no overflow [T U].
- Targets 44px, 8px apart. Nothing hover-only. Pointer effects off [U T].
- Safe areas and `100dvh`. A URL-bar resize never jumps the camera [V +].
- A 30fps cap is allowed for heat and battery (test Low Power Mode). Audio unlocks on the first tap. Back-swipe is never hijacked [V U +].
- *Anti-patterns:* desktop parallax on phones; tiny overlay text; full-resolution post-processing.

---

## 3. Where the skills conflict, and how to settle it for a cinematic art piece

**Decision rule.** An art piece may break a convention only when all of these hold:
- the break is deliberate and written down
- it carries meaning
- there is an alternative path
- the mechanical floor holds: contrast, focus, reduced motion, sound consent, the flash limit and the frame budget

| Conflict | Resolution |
|---|---|
| **Loaders.** T bans loaders, gates and intros. WebGL needs compile and decode time. | Keep one honest, short, skippable loader that does real work (compiles, decodes) and doubles as the entry card (sound, content notes). Never pad it. |
| **Scroll smoothing.** T bans smooth-scroll libraries such as Lenis; U and T ban scroll-jacking. Scroll-as-playhead (yoKi uses Lenis) needs smoothing. | Scroll stays native: keys, scrollbar, find-in-page and Back all work. Lenis only smooths, never snaps or locks. Turn smoothing off under reduced motion. |
| **Scope.** T targets company sites, gates effects to tech kinds, and does not want an art piece. | Use T for anti-slop, motion and WebGL-cost numbers and for the DOM pages around the film (about, credits). Ignore its kind gating and page templates. |
| **One moment vs a film.** F, I and T allow one orchestrated moment per page. A film is many moments. | One signature beat per chapter, calm chrome, and an overall arc with a clear peak and end. |
| **Captions.** T bans captions under visuals. V and W require captions for speech, and museums need object labels. | T's rule is an aesthetic one for marketing pages. Accessibility captions and artefact labels stay; Persepolis must label what it shows. |
| **Cursor.** T and v1 ban custom cursors. U wants pointer feedback on 3D hits. | Keep the system cursor and change its state on hits. Any trail is additive and only if it means something. |
| **Springs.** U and v1 use springs (v1: stiffness 100, damping 20). I and T forbid overshoot. | Camera and UI springs are critically damped. Overshoot appears only as an authored impact. |
| **Budgets.** U caps DPR at 2, T at 1.5. T's 3MB page fail line vs a film's 3D assets. | DPR is adaptive: start at 1.5, rise to 2 with headroom, drop when frames take 21-24ms. The 3MB line applies to the opening only (bytes before first interaction); each chapter gets its own streamed budget. |
| **Caps, kickers and numbers.** F, I and T ban them. Film title-card conventions use them. | Chapter numbers are fine (a true sequence). Tracked caps only on title cards and credits, never as UI eyebrows. |
| **URL as state.** V wants it. Cinematic continuity resists it. | Deep links at chapter level, not per frame. Content notes show on deep entry. |
| **Copy style.** V's house style (Title Case, second person) and T's virtue-word and house-voice rules meet yoKi's first-person poetic voice. | V labels its copy rules as Vercel-specific. Use them for controls only. The narrative follows the project voice doc. T's tells remain good warnings. |
| **taste v1 vs the rest.** v1 asked for "organic" fake numbers and suggested Geist and Outfit. v2.5 bans invented specifics, and I lists Geist and Outfit as over-used defaults. A memoir needs specific detail. | v1 is superseded. Specifics are welcome only when true, which is the point of memoir; never invent data. Pick fonts from the subject's world and record the reason. |
| **Contrast measure.** V prefers APCA; I, U and T use WCAG 2 ratios. | WCAG 2 ratios are the floor. APCA is a cross-check for light text on dark scenes. |
| **Harm vs art.** U ranks accessibility first; I folds it into the audit and craft floor. No skill covers mature content. | Harms are P0/P1: flashes, vestibular motion, unconsented audio, graphic shock without notice. Give specific content notes at entry and on deep links, and keep a way out visible. Aesthetic departures are fine when an alternative path exists. |
| **Mobile.** U says simplify; T gives phones stills. | Design a phone tier. Scrub is allowed if it holds frame rate; otherwise use stills and crossfades. |

---

## 4. Applying it

**Persepolis Reimagined (Getty)**
- Treat it as Experience with Read duties: it is a museum and education piece.
- Weight these most:
  - content accuracy: facts, sources and object labels
  - navigation: chapter index, deep links, ending
  - accessibility: captions, keyboard, reduced motion
  - mobile
- U's museum profile applies: storytelling first, art-appropriate neutrals, no clutter.
- Personas: first-timer, distracted mobile user, accessibility-dependent user.

**yoKi**
- Weight these most:
  - the opening ritual (sound consent and content notes in the entry card)
  - pacing across five chapters (one signature beat each, calm between beats)
  - the songs (section 7)
  - voice against `docs/11-voice.md`
  - flash limits in graphic beats
  - zero hitches (the loader already compiles shaders; check streaming and disposal)
  - a designed phone tier
- Check that Lenis keeps native scroll semantics and turns smoothing off under reduced motion.
- Devanagari and Gujarati canvases need DOM mirrors with `lang` set.
- Personas: first-timer, accessibility-dependent user, distracted mobile user, plus a project persona: a viewer sensitive to graphic content.

---

## Appendix: what was read

**impeccable**
- Read in full:
  - SKILL.md
  - references: craft-floor, critique, critique-rubric, audit, animate, degraded/motion-reviewer, typeset, colorize, layout, polish, optimize, adapt, delight, overdrive, mode-persuade, onboard, clarify, bolder, quieter, distill, harden, new-work, operate
  - the motion and finish reviewer agents
  - README
  - the detector rule list (`crates/live/assets/antipatterns.json`, 63 rules)
- Skimmed or skipped as tooling or platform-specific: live, generate, hooks, doctor, document, extract, init, ios, android, new-work-comp, new-work-world, shape, routing, component-review, region-map, mode-read.

**frontend-design.** SKILL.md in full; LICENSE.

**ui-ux-pro-max**
- SKILL.md; references/quick-reference.md (all categories); references/pro-rules.md.
- Data, read with my own read-only Python (the skill's search tool was not run):
  - `stacks/threejs.csv` (53 rows), `motion.csv`
  - motion and navigation rows of `ux-guidelines.csv`
  - immersive and storytelling rows of `styles.csv` and `landing.csv`
  - museum and cinema rows of `ui-reasoning.csv`
- Other catalogues and sibling skills were skipped.

**taste**
- SKILL.md in full; references motion, perf, effects-usage, scenes, moments, copy-tells, copy-voice (parts), gate (part), system, layout-v4 (type).
- Skimmed: effects-objects.
- Skipped generator catalogues: sections-library, cards, photos, icons, effects-creative.
- v1 SKILL.md from the classics repo.

**Vercel**
- The installed SKILL.md and `references/command.md` (confirmed identical upstream).
- Upstream README.md (the long-form guidelines).
