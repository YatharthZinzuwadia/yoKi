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
