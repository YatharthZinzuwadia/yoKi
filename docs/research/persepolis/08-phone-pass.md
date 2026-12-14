# 08 · Persepolis Reimagined on a phone

> Deep-dive 08 of the Persepolis Reimagined teardown (2026-12-14). Start with the summary: [persepolis-getty-analysis.md](../persepolis-getty-analysis.md).

**How this was captured.** Headless Chrome at 390×844 CSS px, DPR 2, an Android Chrome user agent, touch on. The archive only holds the desktop-tier files, so a request shim served the desktop file whenever the phone asked for its own tier (`mobile/` intro video and preloader images, `dome/1k`, the 720p fog videos, `scenes/half` textures, `LightMap2k`). **Layout, flow and copy positions are faithful; texture resolution is not.** As on desktop, the archive only boots in Simplified Chinese. Rendering is software (SwiftShader), so nothing here says anything about phone frame rate.

![Main path on a phone](shots/mobile/sheet-mobile-main-path.jpg)

![Stop, past/present, menu and settings on a phone](shots/mobile/sheet-mobile-overlays-menu.jpg)

## What changes below 920 px

The switch is the viewport width (`deviceState < MEDIUM`, i.e. narrower than 920 px), not the device. A narrow desktop window gets the phone layout too. A second, separate switch reads the user agent (Bowser `mobile` / `ios`) and picks the asset tier. Details and code lines: [02 §9](02-app-flow-ui-sound.md#9-mobile-and-device-logic) and [03 §12](03-rendering-camera-light.md#12-performance-engineering).

| Element | Desktop | Phone |
|---|---|---|
| Chrome | Getty logo top-left, menu button top-right, About bottom-left, settings + sound bottom-right, bullet nav on the right edge | settings + sound **top-left**, Getty logo **centred**, menu button top-right; no bullet nav, no About button (it moves into the menu); a thin sand progress line on the right edge stays |
| Stop text | a text block beside the subject (the camera's lens shift makes room) | a **bottom sheet** (charcoal, rounded top corners, a small chevron). Only the stop title shows; drag up past 50 px or tap to open it, snap 0.6 s `power2.out` |
| Past/present | ring on the object, iris opens to full bleed | the same: the ring sits on the bull's flank, the photo fills the portrait screen, a close X top-right ([019](shots/mobile/019-m-gate-pastpresent-open.jpg)) |
| Menu | 3D citadel with six pins you hover and click; tabs for the art index; a round map medallion | a **vertical card**: the 3D citadel on top, the room name and a **"discover" pill**, a 6-dot **swipe paginator** (a flick faster than 0.4 × screen width per second cycles rooms, wrapping), then a **list**: discover the art, about the project, view map, language, accessibility, share ([020](shots/mobile/020-m-menu-overview.jpg), [022](shots/mobile/022-m-menu-list.jpg)) |
| Settings | a full-screen modal that cannot be closed with mouse or keyboard (bug) | a full-screen sheet **with** its own close X ([023](shots/mobile/023-m-accessibility.jpg)) |
| Cursor | a sand "discover / play / close" cursor bubble follows the pointer | none |
| Copy | "click" wording | "tap" wording; the scroll hint becomes a dot that travels up and leaves a ripple |
| Look-around | drag (1:1 grab) and hover drift | drag, plus the **gyroscope** (iOS asks permission on the first tap, which is the Enter tap); movement is smoothed (lerp 0.05) and pulled back to centre near hotspots |

## The camera in portrait

The lens rule is `vertical FOV = atan(3 / aspect)`. On a 390×844 screen (aspect 0.46) that is about **81° vertical and 43° horizontal**, against 59° × 91° on a 16:9 desktop. The authored path is the same, so a phone sees a tall, narrow slice of each composition: the Gate's title shot keeps the whole doorway and both bulls ([007](shots/mobile/007-gate-title.jpg)); the bull stop becomes a close portrait of the bull's head and the hotspot ring ([008](shots/mobile/008-gate-bull-stop.jpg)). Because a room's scroll length is capped at a 1000 px viewport, a phone needs about the same number of swipes per room as a laptop.

## The phone asset tier (from code; the archive does not hold these files)

- `scenes/half/` textures and a 2048² `LightMap2k` per room (also on Safari desktop).
- `dome/1k` sky faces and 720p fog videos.
- A `mobile/` intro video and preloader images (narrow viewports).
- Audio is **not** reduced: all 26 sounds are downloaded and decoded during the loader (mp3 on iOS). On the estimated phone tier that is about 59 % of the loader's bytes ([04 §10](04-assets-and-payload.md#10-payload-accounting)).
- No pixel-ratio cap: a DPR 3 phone renders at full native resolution.
- The makers say phones got the same file-size budget as desktop ([05](05-making-of-and-peers.md)).

## Small things seen on the phone

- Two labels are hard-coded English in every language: "Accessibility" in the menu list and the bull/lion switch labels.
- The language row and share buttons live at the bottom of the menu list, so the phone menu is long: overview card, five rows, share.
- The swipe paginator did not move under a synthetic mouse drag in the harness (it listens for touch velocity), so only the first room's card was captured.

## What this means for yoKi

yoKi has no phone layout yet (see [07 §10](07-yoki-baseline.md#10-mobile)). The patterns worth copying are small and cheap: a bottom sheet for any text that sits beside the subject on desktop; settings moved to the top-left; the menu as one vertical card plus a list; a gyroscope look that is pulled back to centre near important frames; and a lens rule that widens the vertical FOV for portrait instead of cropping the sides. What not to copy: the uncapped pixel ratio and decoding every sound up front.
