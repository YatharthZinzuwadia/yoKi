# UX pass (2026-12-14)

The creator liked the colours and fonts but asked for award-level, human-designed UX: smooth
scroll, motion, interactivity, placement, navigation. Their list of trends was a menu, not a rule
set; this pass took what fits a cinematic scroll film and left out the rest on purpose.

Skills used (installed in `.claude/skills/`): `impeccable` (pbakaus, Apache-2.0; craft floor +
refuse list), `taste-skill` (Leonxlnx, MIT; anti-slop checklist), Emil Kowalski's set (MIT:
`emil-design-eng`, `emil-animation-performance`, `emil-choreograph`, `emil-review-animations`,
and others), plus the existing `web-design-guidelines`. The impeccable and taste CLIs/scripts were
not copied (text skills only); install the full kits locally with `npx skills add pbakaus/impeccable`
or the repos' own installers if wanted.

## What changed

| Area | Before | After | Why |
| --- | --- | --- | --- |
| Top bar | wordmark + four loose doors (map pill, about, contact, gear); text links hidden on phones | wordmark + one **menu** control (word rolls to "close", two hairlines fold into an ×) | one place for everything, reachable on phones |
| Menu | none | **layered serif drawer** from the right (`ui/Menu.tsx`): ember under-sheet leads, ink panel follows 70 ms later; five chapters set large in Fraunces with a "lived" hairline each, current one in ember; then map / about / contact / settings / credits, sound, keys | the film stays visible on the left; drawer curve `cubic-bezier(.32,.72,0,1)`; exit faster than enter; focus trap, Esc, focus returns |
| Bottom nav | pill fading/scaling over a hairline, frosted blur | **morphing nav**: the pill grows out of the progress hairline (clip-path), hovering a dot previews that chapter's name in ember; 44 px hit areas | one object morphing, dots are never mystery meat |
| Then / now | two photos cross-faded by a switch | **before/after wipe**: drag anywhere, ←/→ on the divider (a real slider), switch glides it; a one-time hint pulls it to 62 % | the comparison is the point; hands-on |
| Scroll reveals | every block faded up on scroll | only a page's one authored moment (`data-reveal="moment"`: About's chapter rows, the credits) | fading everything in is the generated-site tell |
| Eyebrows / numbering | mono eyebrow above every page title; "01 ·" on cards | gone (the chapter plate keeps "chapter 0N": a film title-card convention) | impeccable refuse list |
| Icons | unicode → ↗ | one authored stroke `Arrow` (kit.tsx) | consistent 1.4 px line |
| Cards | boxed, rounded "how it is made" cards | four columns on one hairline | no box-in-box |
| Tokens | scattered | one design-system block in `app.css` (colour incl. tinted shadow `--shade`, gutter + shared top/bottom line `--edge-y`, 4-based spacing, eases, durations, eased scrims, z-scale) | alignment lines: top bar, plates, teaser, ruler, screen annotations, nav share the gutter and edge |
| Details | | slashed zeros (`'zero'`), `.num` tabular figures, svh instead of vh, themed selection + caret, one 2 px ember focus ring everywhere, `scale: .97` press on buttons, hung quotation marks in statements, eased gradients for every scrim, tinted (plum) shadows, skip link | the invisible details |
| Meta | title + description + og:title | full Open Graph + Twitter card, `public/og.png` (1200×630, rendered by `tools/qa/og-image.mjs`), apple-touch-icon | share previews. og:image is relative until the final domain is known |

Deliberately not added: liquid cursor, particle/dither/ASCII effects, 3D carousels, ShaderGradient
backgrounds. The WebGL film is the spectacle; more GPU effects on top would compete with it and
cost frames. Good candidates for later, scene by scene: dot-matrix or dither reveal on a chapter
seam, particle disintegration for the finish, a book-flip for the About page.

## The hover / mouse lag (2–5 fps in parts of the film)

Cause (most likely, from the code; to confirm on the RTX 5050): the **frosted blur** on the nav
pill and the old map pill (`backdrop-filter: blur()`) sat over the live WebGL canvas, so the
compositor re-read and re-blurred the film every frame they were visible, and the teaser used
`mix-blend-mode: difference` over it too. Both show exactly when you rest or hover (idle /
hover reveal), and moving the mouse is what makes it visible (the glance moves the camera; at
rest a slow frame looks still). On a hybrid-GPU laptop the readback can cross adapters, which
fits the 2–5 fps. Fixes:
- no backdrop-filter or blend mode over the canvas anywhere (dense tinted fills instead);
- the cursor ring is its own layer and skips style writes when still; its "what's under me"
  check (`elementFromPoint`, a forced layout) moved out of the frame onto a 250 ms timer;
- magnetic buttons read their rect once per hover instead of on every pointermove, and write
  once per frame.

If any lag remains on the real GPU, next suspects: the statements' per-frame `filter: blur()`
while fading, and `drop-shadow` filters on large plate text. Profile with `tools/qa/perf.mjs`
(deferred to the end, as agreed).

## Revision (same evening): calmer, and it moves

The creator tried it on the PC: "feels worse… the sidebar is not animated, cluttered, AI slop,
not smooth, doesn't phase in/out, distortion effects nonexistent, overstimulating; before was a
bit better". What changed in response (restraint first, then motion):
- **Drawer stripped** to the five chapter names and one quiet mono row of links. Gone: the
  "the film / % lived" line, numbered subtitles under every name (now they slide in on hover
  only), lived hairlines, arrows, the sound pill, key hints, and the orange under-sheet strip.
- **Real choreography** (`ui/Menu.tsx` header, `pages.css` "the menu drawer"): the film recedes
  into a rounded card (compositor transform on the canvas) while the sheet slides in on the
  drawer curve with a **curved leading edge that flattens** as it lands (the page sheets' own
  language), then the names **phase in** 55 ms apart: each rises out of a mask while a 6 px blur
  and a 4° skew settle (the soft distortion). Exit is faster and all at once. Hovering one name
  dims the others. Every piece is a CSS transition, so it can be reversed mid-way.
- **Quieter chrome**: menu control is just the word + two short hairlines (no outlined circle);
  the nav pill is translucent again and fades/rises instead of the hard clip-path morph; both
  wait 2.4 s of rest (was 1.4–1.5 s) before returning, so less blinks on and off while watching;
  everything the film draws (statements, plates, ruler, nav) fades out while the menu is open.
- **Focus rings** no longer paint on mouse users after a page or the menu closes (programmatic
  focus uses `focusVisible: false`); the ring itself is thinner and softer.
- Reduced motion: the drawer cross-fades instead of snapping.

## Pass 3 (2026-12-14 night): mouse feel and the loader

The creator: "the mouse movement is a bit weird" and "the loading numbers feel off; a casual user
will think it's stuck".

**Mouse** (why it felt weird, and the fix):
- The kada ring was a DOM element chasing a hidden system cursor with a per-frame lerp (0.22 of
  the gap each frame): it trailed ~80–150 ms behind the hand, trailed more whenever the film
  dropped frames, and swam against the look-around camera. **The ring is now the system cursor**
  (`cursor: image-set(...)` with 1×/2× PNGs in `public/cursor/`, made from SVG): drawn by the OS,
  zero latency, never stalls. Rest = steel ring with a centre dot (precise aim); over anything
  clickable = a tight ember ring. Text fields keep the caret. Touch/pen screens keep the
  platform cursor.
- The **label** (data-cursor words) still rides beside it in JS, on a critically damped spring
  (45 ms half-life, frame-rate independent) and fades in from a slight blur.
- **Magnetic buttons** jumped a few px the moment the pointer crossed their edge and snapped home;
  and `.pill` / `.sheet-close` had a CSS `transform` transition that restarted on every write
  (turning the lean into lag). Now a spring chases the lean, the pull fades in from the edge,
  and the CSS transform transitions are gone.
- **Camera glance** (`CameraRig.tsx` §5): a critically damped spring (eases in and out like a
  neck) replaces the first-order damp that lurched on every pointer event; soft-centre curve;
  pitch reach 11° → 9°; the head holds its aim while the pointer is on the interface (reaching
  for the menu/nav no longer swings the shot) and drifts home when the pointer leaves the window;
  touch ignored; off for reduced motion.

**Loader** (`ui/Loader.tsx` header, `app.css` "progress"):
- Real progress arrives in lumps (assets, then long silent texture upload + shader compile), so
  the old 10 px grey counter in the corner froze at 80/88/97. Now a centred row: **number ·
  hairline · status**. The number is a display value that springs to real progress and, while it
  stalls, creeps toward the next checkpoint on a hyperbolic curve (never reaches it, never runs
  backwards). The hairline fills with it, and an **ember glint travels along it forever** as a
  CSS animation (compositor thread: it keeps moving even when a compile blocks JS). Status words
  per stage: gathering the rooms → laying down the light → lighting the lamps → almost there →
  ready. The row blurs out where the "click anywhere" prompt then rises (same place).
- The "enter" ring + word only appear once a click can enter.

## Pass 4 (2026-12-14 night): live pass fixes

From a full screenshot pass (desktop 1440, laptop 1000, phone 390) and the references in
`docs/research/web-references-2026-12.md`:
- Nav pill label was cut off ("03 · the law of for…"): the fixed width now fits the longest label
  with its letter-spacing, and chapter 04 uses a `short` name ("love, loyalty") in the pill only.
- Top bar over the bright paper chapter was nearly invisible: a soft eased shade behind the bar
  (static gradient, comes and goes with the bar) and the same drop-shadow halo on "menu" as on
  the wordmark.
- Age ruler and nav pill collided below ~1080 px: the ruler steps up one row there.
- Start screen: viewing notes are plain words with mid-dots instead of outlined badges.
- Phones: "tap to copy" instead of "click to copy"; no "esc" hint under the close button.
- Loader says "ready" only once the number reads 100.

## Pass 5 (2026-12-15): one voice at a time

Creator, on the first frame after entering: "overlapping UI… can you notice the cluttering?"
At 1440×900 and below, the Chapter 01 title plate landed on a context card ("I · the first
throne / a house of five") under the wordmark, with a statement and the age ruler on screen too.
Hand-picked screenshots had missed it, so the fix starts with a tool that checks everything.

- **`tools/qa/hud-audit.mjs`**: sweeps the start screen and the whole film (every 0.1 unit) at
  seven sizes (1920×1080 → 390×844), measures the real DOM ink boxes of every layer, and reports
  overlaps, text spilling off screen, and moments with more than two text groups at once.
  Runs in ~4 min per size via `?debug&hud` (gl/HudClock.tsx: the film clock without the 3D canvas).
  Before this pass: 9 to 30 problem intervals per size. After: 0 at every size.
  `tools/qa/hud-shots.mjs` takes the matching screenshots on the real canvas.
- **ui/hush.ts** sets the order. Leads: the chapter title plate and the full-screen sigils; while
  one is up, every other layer steps back. Below them a fixed pecking order: statement > margin
  note > age ruler; the next-chapter teaser yields to a sigil and to a statement still being said.
- **The title plate** is one centred stack (ring · name · subtitle), like Persepolis's room titles.
  The "chapter 01" eyebrow is gone (the numeral says it; impeccable bans eyebrows). The scroll hint
  only shows in Chapter 01, and not on short windows. When a chapter opens or closes on a sigil
  (03, 04, 05), the title waits for the sigil to finish.
- **Removed** the two Chapter 01 context cards: they repeated the title and the age ruler.
- **Moved** two margin notes so they never share the frame with a statement, and the film's first
  line to just after the title (p1.ghodiyu 1.18–1.82; the Gujarati line after it 1.9–2.45).
- **Start screen** speaks from one place: the viewing notes moved from the bottom-left corner into
  the centred prompt stack.
- Not covered by the sweep: memory rings (they need the 3D anchors). Check them on the real GPU.
