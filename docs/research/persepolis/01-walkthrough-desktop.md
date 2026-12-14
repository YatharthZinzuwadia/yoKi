# A4 — Persepolis Reimagined at runtime: the desktop experience, screen by screen

> Deep-dive 01 (the experience, screen by screen) of the Persepolis Reimagined teardown (2026-12-14). Start with the summary: [persepolis-getty-analysis.md](../persepolis-getty-analysis.md).
> Paths such as `data/…`, `scripts/…`, `beautified-…/` and `seq/…` point into the research workspace, which is kept in the project files under `Claude outputs/persepolis-recon/` (not in this repo). Screenshots named `NNN-…` are frames of the desktop walkthrough; a curated set is in [`shots/desktop/`](shots/desktop/), the full 140-frame set is in the project files.

What this is: the site (`persepolis.getty.edu`, Getty × Media.Monks, 2022) run from the local mirror in headless Chrome (SwiftShader WebGL), driven like a visitor with mouse wheel, hover, click and drag, at **1440×900, DPR 1**, with a scripted repeat of the key frames at **1920×1080**. Every room was walked end to end, every overlay type was opened, the ending and what follows were recorded, and every request and audio event was logged.

* Screenshots: `shots/desktop/NNN-*.png` (140 numbered states), frame sequences `shots/desktop/seq/<name>/` (41 sequences, stepped on a fake clock, so their timing is the app's real timing), contact sheets `shots/sheets/`, clips `clips/*.mp4`, 1080p pass `shots/desktop/1080p/`, as-is mirror evidence `shots/desktop/anomalies/`.
* Logs: `data/A4-*.json` (network, audio, audio-timeline, console, steps, shots with app state, controls with bounding boxes, camera). Driver and how to rerun it: `scripts/A4/README.md`.
* **Language caveat:** the mirror can only boot in Simplified Chinese (the English locale chunk is missing; see (i)). Everything below was seen in the Chinese UI. Copy is paraphrased in English.

---

## 0. The ten things to take away (for yoKi)

1. **It is a film you scroll, with a mouse.** Each room is one authored camera move, played forward by the wheel (100 px per notch) and frozen at *stops*. There are no free walks or branches. Across the whole site that is roughly 600 wheel notches from the first title to the last screen.
2. **Stops grab you.** At a stop the scroll locks, the page auto-centres itself on the stop (about 1 s), a chime plays and the stop's content fades in. You must scroll again to leave. It feels like the camera "parks".
3. **Every room is a chapter card first.** Arrival is always the same: fog clears, the camera holds a wide establishing view, a numeral in a scalloped ring plus a big room name fade in, and a ringed down-arrow invites you to scroll. Exit is always the same too: at about 95% a teaser card for the next chapter appears, then a white fog swallows the frame.
4. **The fog wipe is the signature transition.** It runs about 5–6 s from first wisp to clear next room: roughly 1.5 s fog-in, 2 s pure white (load time hides here), 1.6 s fog-out, then about 1 s for the title. Cues: an "end of room" chime at the start and an "entering new room" chime at the end, with a 3 s music crossfade.
5. **Text is cinematic, not UI.** Long lines appear as huge centred captions over the moving image (like subtitles). Room titles are white serif at about 100 px. Stop titles are peach serif with a small body paragraph. Nothing scrolls inside panels except the horizontal article.
6. **Hotspots are rare, ornamental and always answer with a big gesture.** The past/present ring expands into a full-screen present-day photo in about 0.6 s. Story buttons raise a dark panel with a curved top edge (about 1.2 s). Relief and jewellery pins open a museum-object card.
7. **The camera never moves on its own.** There is no idle sway. Hover drift is tiny (about 3° for a 500 px sweep). Drag is 1:1 with a short glide (720 px ≈ 44° of yaw). Where you leave the view is where it stays until you scroll again, which then eases it back to the authored direction.
8. **Sound does a lot of the atmosphere work**: one music loop per room (3 s crossfades), 1–2 ambient beds switched by camera position (outdoor wind/birds/water ↔ indoor tone + torch crackle), and quiet UI ticks for hover, click, hotspot appear/open/close, end of room and enter room.
9. **The ending is quiet.** The final hall dissolves into a sunset photo of the real ruins, which darkens under a colour veil. The About/credits page then sits over it with share buttons. There is no "restart" and no final flourish.
10. **Loading is front-loaded**: about 110 MB arrives before your first click (26.7 MB intro video, 10.5 MB overview scene, 8.2 MB ground texture, all 26 sounds). After that each room costs 7–25 MB and is pre-fetched one room ahead.

---

## (a) Walkthrough, step by step

Times are from fake-clock sequences unless marked "wall". Screenshot names are in `shots/desktop/`.

### A. Loader (0–9.7 s), `001`–`005`, sheet `shots/sheets/01-loader-intro-home.jpg`
* **0 s.** A flat charcoal page (#252525) with a tiny peach **0** in the centre. This is static HTML before any script runs (`001-loader-static-0.png`). The Getty logo is top-left. The gear and speaker buttons are already bottom-right.
* **~0.4–3.9 s.** The Vue preloader takes over. A thin peach **scalloped ring** (an ornamental rosette outline) draws around the number, which counts up in real percent (`002-loader-ring-early.png`, `003-loader-40pct.png`).
* **~4–8.6 s.** The background fades from charcoal into a **misty blue-grey landscape**: a WebGL image of a lone tree on a hill in fog (`004-loader-75pct.png`). The counter reaches 100 (`005-loader-100pct.png`).
* **~9.7 s.** The ring and number fade out. The fogged landscape remains and the first intro line fades in.

### B. Intro titles (scroll-driven, no 3D yet), `006`–`013`, sequences `intro-*`
* One centred serif line at a time, in white with a soft shadow, over the misty tree: a city in southern Iran 2,500 years ago (`006-intro-text1.png`). Under it sits a **ringed down-arrow** with a tiny label (scroll to continue).
* Each line needs about **9 wheel notches**. When it changes, the scroll briefly locks (~0.5 s). The old line fades out and the new one assembles with a split-text reveal (~0.6 s) (`009`, `010`).
* While you scroll, the background **morphs from foggy dusk to golden hour**. The mist burns off, the sky warms, and the white citadel appears on its terrace across a field (`010-intro-text3.png` → `011-intro-getty-presents.png`). This is the preloader image crossfading start → end with a depth map, so it reads as a slow camera move.
* Line 4 is the Getty logo with "presents" (`011`). Line 5 is the **wordmark**: the English serif logotype "Persepolis / Reimagined" (also in Chinese mode). Its letters rotate and fade in one by one, then a round **Enter** button draws its ring (`012-intro-title-enter.png`). After ~2.5 s a small hint appears under it.
* Hovering any button fills its circle cream/white and plays a soft random tick (one of three hover samples) (`007`, `008`, `013-intro-enter-hover.png`).
* At the wordmark the app already fetches the Gate scene (8.4 MB JSON + textures) in the background.

### C. Enter → the intro film → the first room, `014`–`016`, clip `clips/02-enter-intro-video-to-gate.mp4`, sheets `seq-enter-to-home.jpg`, `seq-home-video-scrub.jpg`, `seq-home-to-gate.jpg`
* **Click Enter.** The click unlocks Web Audio. All six music loops start silently and the **intro loop fades in over 3 s**. The wordmark and button fade out in ~0.5 s. The same golden landscape stays, but it is now the first frame of the intro video, so there is no visible cut. At ~0.95 s the first narrative line fades in (founded by Darius I around 518 BC as a monument to Achaemenid power). The scroll ring draws in at ~2.1–2.6 s (`014-home-line1.png`).
* **Scrolling scrubs the 17.7 s film** (an aerial approach over the field and up the terrace). About 34 notches take you through 80% of it, with two more caption lines swapping at 1/3 and 2/3. Scrubbing is smooth both ways. The last caption invites you to imagine yourself as a dignitary visiting the king (`015-home-scrub-end.png`, a stone stairway between crenellated parapets).
* **At the end of the scroll the last 3.5 s plays by itself.** The camera climbs the stairs past a stone wall face (0.6 s), crests the parapet with crenellations in the foreground (1.1 s), and settles on the square before the **Gate of All Nations** (1.7 s). The route switches to the 3D experience under the last video frame with no visible seam. UI fades in (2.2 s). The scene auto-scrolls to the title, whose letters fade in from ~2.7 s and are complete by ~3.3 s (`016-gate-title-arrival.png`). Music crossfades intro → Gate (3 s). The outdoor wind bed comes in. The next room (Apadana, 10 MB) starts preloading immediately.

### D. Gate of All Nations: arrival and the free look, `016`–`022`, sheet `02-gate-arrival-ui-lookaround.jpg`, clip `03-gate-lookaround-drag.mp4`
* The view: a towering sandstone gate with a blue-glazed frieze. Two painted **bull colossi** flank a dark doorway, and two small translucent white figures (ghost visitors) stand at its foot. Long shadows fall from the late sun. Over it sit the chapter emblem (**1** in a scalloped ring), the room name in big white serif, and a ringed arrow with a scroll-to-explore label.
* Persistent chrome appears now: a **peach round menu button** top-right (diamond-flower glyph; the current room name sits to its left after the first room), **bullet navigation** on the right edge (5 dots here, active one ringed; hover shows a white pill with the stop name, `021-hover-bullet-nav.png`), **About the project** bottom-left (`022`), gear + speaker bottom-right.
* **Look-around.** Moving the mouse without clicking drifts the view very slightly in the direction of motion (≈0.05 rad / 3° for a 500 px sweep, lagging ~0.5 s behind the pointer, undone when the pointer comes back) (`017`). **Click-drag** turns the camera 1:1 with a short glide after release: a 720 px drag turned it ~44° to look at the right-hand tower (`018-gate-drag-look-right.png`), and a long drag the other way swung it past the gate to the left wall (`019`). Yaw is unlimited. Pitch is clamped. **The view stays wherever you leave it**: `020`–`022` were taken minutes later and still look back across the terrace toward the sunset plain.

### E. The first stop: the bull statues, `023`–`033`, `043`–`044`, sheet `03-gate-bull-stop-overlays.jpg`, clip `04-hotspot-pastpresent-open-close.mp4`
* About 20 notches past the title, the camera glides toward the left bull (the scroll range 16→30% only moves the authored camera from 9% to 17% of its path, so it advances gently). At 30% the scroll **locks**, the page **auto-centres to 32.1% in ~1 s**, a soft "hotspot appears" chime plays, and the stop fades in (`023-gate-bull-stop.png`):
  * the bull fills the left half, shot low and close;
  * a **scalloped ring hotspot** (163 px) sits on the bull's flank, showing a moving thumbnail of the present-day ruin, with a small caption below inviting you to click for today's view;
  * on the right is a peach serif title (the bull statues), a short paragraph on the bulls as guardians and on monumental art as imperial imagery, and an outlined pill **story button** (Imperial image), which fills white on hover (`027`).
  * The right-edge bullets show the stop's name in a pill.
* **Past/present** (`024` hover enlarges the ring → `025`). Click: the circle **expands from the ring to cover the screen in ~0.55–0.7 s** while the text fades. You now stand in a bright, blue-sky photo of the real Gate today: the eroded bull bodies and the lone standing columns (`025-gate-pastpresent-open.png`). The header turns into a close X. The image does not move with the pointer (`026`). Closing shrinks it back into the ring. Sounds: click + "fully opens" / "fully closes".
* **Story → editorial article.** Clicking the pill raises a **charcoal panel from the bottom with a concave curved top edge** (half the screen by 0.25 s, full by 0.45 s). The hero image fades in by 0.65 s, then the title, then the body (complete ~1.25 s) (`028-gate-editorial-hero.png`). The article is **horizontal**: the wheel moves it sideways.
  * Left: a full-height museum photo (glazed-brick relief of two winged sphinxes under a winged disc).
  * Right: a peach title (Imperial iconography), a small subtitle (Gate — Bull statues) and a paragraph.
  * Then come a large serif statement over an image card (`029`), a paragraph on Cyrus and Pasargadae (`030`), and the end (`031`).
  * Hovering the hero brightens it (`032`). Clicking it opens the **art-detail modal**: title, description and credit on the left, image on the right (`033-gate-art-detail.png`; image missing in the mirror, placeholder shown).
  * Closing the art detail leaves the article open **without any way to close it** (app bug, see (i)). The harness closed it programmatically (`043`, `044`).

### F. The menu (from anywhere), `034`–`042`, `125`–`126`, sheet `04-menu-overview-map-art-index.jpg`, `seq-menu-open.jpg`
* Click the peach button. The 3D scene is replaced by a **fogged white void with only the room pins visible**. A **3D model of the whole citadel on its mountain** then fades in out of the fog (0.3–1.1 s), followed by the room name in big peach serif on the left with a small flower ornament above (~0.85–1.2 s), and finally a round **globe "view map" medallion** bottom-left (1.35–1.6 s) (`034-menu-overview.png`).
  * Top centre: two pill tabs, Explore Persepolis (filled) and Discover the art.
  * Top right: a "close" label and an X.
  * Bottom centre: a legend (dark-blue pin = current, peach = visited, white = not yet).
* **Hovering a pin** enlarges it, swaps the big name to that room, shows a round "discover" cursor and plays a deeper hover tone (`035-menu-pin-hover-apadana.png`). Clicking a pin travels there (see M).
* **View map**: the globe's ring highlights on hover (`036`). Click → the citadel whites out in ~0.4 s, holds white ~1.8 s, then a flat **map of the Achaemenid world** fades in over drifting smoke (`037-menu-world-map.png`; the map image is missing in the mirror).
* **Discover the art** (`038-menu-art-index.png`): a dark index page.
  * Five huge peach serif category words in a row: Sculpture, Vessels, Weapons, Jewellery, Coins & seals. The active one is bright and the rest are dimmed.
  * Below them is a horizontal rail of museum-object cards: photo on black, then title, museum and small credit line.
  * Clicking a card flips it to a description with a "see it in <room>" arrow link (`039`–`041`; a second click does not flip it back).
  * Clicking a category slides the rail to that category (`042-menu-art-coins-seals.png`).

### G. Gate, second half: hall, lamassus, inscription, exit, `045`–`058`, sheets `05-gate-route-lamassus-inscription.jpg`, `seq-gate-enter-hall.jpg`
* From the bull stop the camera passes between the bulls into the **gate hall** (38–61%): dark red columns with striped bases, wall torches, a bright doorway ahead (`045`–`048`). **The ambience switches indoors**: the wind fades out (1 s), and a low indoor tone plus torch crackle start (at full level at once; see (i)).
* At ~60% you leave through the far door between the backs of the **human-headed winged bulls** into a sunlit street (`048`). The camera then **turns round** to face them (`049-gate-exit-66pct.png`).
* **Lamassus stop** (72.6–78%): the scroll locks and centres (~0.8 s), and the camera looks up at the bearded colossi against the dusk sky. Left-aligned title and text; a past/present ring on the wing (`050`). Opening it shows the weathered wing today (`051`).
* **Trilingual inscription** (80–84%, no lock): the camera tilts up at the gate's upper wall with three panels of cuneiform. The text explains Xerxes' claim to have built the gate, in Old Persian, Elamite and Babylonian. A big round **play button** with an audio label invites you to listen (`053`, hover `054`).
  * Pressing it hides the text, lightens the panels, ducks the music 0.8 → 0.3 and turns the header into a close X (`055`).
  * In the mirror nothing plays (voice-over and subtitles are 404), so the screen stays silent and empty until closed (`056`, `057`).
* The last stretch runs back through dark red halls toward a bright doorway (`058-gate-approach-outro.png`).

### H. The fog transition to the Apadana, clip `05-fog-transition-gate-to-apadana.mp4`, sheet `seq-gate-to-apadana-fog.jpg`
Measured on the fake clock (dt 80 ms), from 90% scroll:

| t | what happens |
|---|---|
| 0–1.8 s | walking toward the doorway; in it a **teaser card** fades up: numeral **2** in the ring, the next room's name and a small scroll-to-continue label; the bullet pill shows the next room name |
| 2.0 s | fog starts to roll in from the doorway (billowing cloud video blended over the 3D) |
| 2.3 s | progress passes 97.2% → scroll **locks**, **end-of-room chime**, auto-scroll to 100% over ~1.8 s |
| 3.4–3.6 s | frame fully **white** (soft vignette) |
| 5.6 s | route switches to the Apadana (white held ~2 s while the scene is built) |
| 5.7–7.3 s | **fog clears** over ~1.6 s, revealing the Apadana's red-and-blue portico and reliefs; **entering-new-room chime**; music crossfades Gate → Apadana (3 s); new ambience (birds + wind) |
| 7.3–8.5 s | chapter numeral and room name fade in; scroll hint draws (`059-apadana-arrival.png`) |

### I. The Apadana (8 stops), `059`–`085`, sheet `06-apadana.jpg`
* Arrival title over the colonnaded portico with the tribute-bearer staircase below (`059`).
* **Scrolling up** at the very top reveals a fogged view with a card: numeral 1, the previous room's name and a pill button to go back (`061-apadana-back-to-gate.png`). Between title and card there is an empty fogged state (`060`).
* **Intro paragraph** (2–8%) beside the emblem (`062`).
* **Reliefs** (11–14%): a text block over the staircase reliefs (`063`).
* **Stairway inscription** with its own listen button (15–16%) (`064`).
* Two **giant caption lines** cross the screen as you pass the envoys of 23 nations (`065`, `066`). This is the film-subtitle device at its clearest.
* **Central relief** (28–32%, locks): the king enthroned receiving an official, with a past/present ring (`067`, `068`). It opens to today's sun-bleached relief behind a wooden walkway (`069`; the circle covers most of the frame, centred on the ring).
* Climbing the staircase (`070`): **tribute editorial stop**, with the text on the right and a learn-more pill (`071`).
* **Then the world goes black.** For the column stops the scene cuts to a **dark studio void** with an isolated column base (`072`), a huge statement about the hall's 72 columns beside a fluted shaft (`073`), and a **double-bull capital** model (`074`).
  * A small **switch** at the top left (bull ●——— lion) can be dragged (`075`–`078`).
  * The model does not morph while you drag. Release at the right end: the bull title fades (0.2 s), the bull **spins a quarter turn away** (0.6–0.8 s), and the **lion-griffin capital** appears dark on a red shaft and lights up (~1.0–1.2 s). Its title assembles and a lion-head detail pill appears (~1.7 s) (`079-apadana-capital-lion.png`, `seq-apadana-capital-switch-release.jpg`).
  * The header X ends the object mode (`080`).
* The camera then walks through the dim **hall of columns** (`081`, `082`) toward a torch and a garden doorway (`083`). The teaser for chapter 3 appears at 95% (`084`), then white (`085`).

### J. Palace of Xerxes, `086`–`097`, sheet `07-palace-of-xerxes.jpg`
* Arrival with **ghostly white figures** carrying offerings up the palace stairs (`086`). Intro text (`087`).
* Along the stair façade, **small round relief hotspots** (91 px, with a photo of the real museum fragment) are pinned onto the painted reliefs: a lion attacking a bull (`088`), a Persian guard (`089`), a gift bearer (`090`).
  * Hover enlarges the ring (`091`).
  * Click raises the charcoal art-detail panel with the curved edge: title, paragraph on the guard fragment and museum credit, object photo on the right (`092`; placeholder in the mirror).
* Top of the stairs (`093`) → **royal feasts** editorial stop (title, text, pill) (`094`) → end (`095`) → chapter-4 teaser (`096`) → white (`097`).

### K. South-Eastern Palace (private quarters), `098`–`106`, sheet `08-south-eastern-palace.jpg`
* Arrival in a dark red columned hall with torches (`098`). Intro beside the emblem (`099`).
* Exit into a **garden courtyard** with a giant caption about the royals resting, dining and talking here (`100`). A sunny courtyard with trees and a ghost figure follows (`101`).
* **Royal life** (83–93%): the scene becomes a black void with a single **white statue of a courtier with a staff** (`102`).
  * Three small ring pins sit on him (earring at the head, bracelet at the wrist, plaque at the hem).
  * Hover (`103`) → click: the figure slides left, the chosen ring fills, and the right side shows a small object photo, title, paragraph and credit (`104`, jewelled earring; image missing).
* Garden again before the outro (`105`). The Treasury title shows through the clearing fog (`106`).

### L. Royal Treasury (short room), `107`–`113`, sheet `09-royal-treasury.jpg`
* Arrival in a columned courtyard (`107`), intro (`108`), then the **gift-giving relief** in a garden court with its learn-about-kingship pill (`109`).
* **Akinakes relief** stop: a large painted audience relief with a past/present ring and a small relief pin with a sword icon (`110`). The past/present opens to the real relief in its museum setting (`111`).
* Chapter-6 teaser (`112`); fog rising (`113`).
* Music here is the Apadana loop again (there is no Treasury music file).

### M. Hall of 100 Columns and the ending, `114`–`124`, sheet `10-hall-of-100-columns-ending.jpg`, clip `06-ending-hall-about-outro.mp4`
* Arrival in a vast courtyard before the hall (`114`), intro (`115`), then deep inside a **forest of dark red columns** lit by torches (`116`; indoor tone and torches again).
* The tone turns: a centred serif question about whether any empire lasts forever, ending in three dots (`117`). An editorial stop on Persepolis today (Alexander's fire of 330 BC; what survives) follows (`118`).
* At ~85% a past/present ring appears alone in the middle of the hall (`119`). **No click is needed**: past ~90% it **opens by itself** with the "fully opens" sound and the hall gives way to a full-screen **sunset photo of the real ruins**, standing columns against an orange sky (`120`).
* At 98–100% a **dark slate veil** drops over the photo in ~0.2 s (brightness halves). The **About/credits page** then fades in over ~0.6 s and stays (`121-hall-ending-about-outro.png`):
  * peach title, two paragraphs about the collaboration and the Getty Villa exhibition series;
  * "share the experience" with three round buttons (Facebook, Twitter, copy link);
  * learn-more links (exhibition, catalogue, two related pages);
  * curators, credits, production (Media.Monks).
* Hover fills the share circles cream (`122`). Copy-link shows a pill tooltip in English, "Copy to clipboard", even in the Chinese UI (`123`). Links dim on hover (`124`).
* **What follows: nothing.** More scrolling does nothing. There is no restart, loop or credits roll. The only ways on are the menu or scrolling back up.

### N. After the end: menu jumps, About, sound, settings, language, `125`–`140`, sheet `11-menu-jump-about-sound-settings-language.jpg`
* The menu at the end marks every pin visited (peach). The "current" pin still shows the last *hovered* room (`125`, see (i)).
* **Jumping via a pin** (`126` → `127`, clip `07-menu-jump-hall-to-gate.mp4`):
  * white-out in **0.4 s**, then ~2.6 s white with the previous room's About text ghosting through for ~0.3 s;
  * a **hard cut** to the clear Gate (no fog clearing), then an auto-scroll to the title in ~1.8 s.
  * After that jump the About, gear and speaker buttons are missing (`128`, bug).
* **About the project** (bottom-left): the same curved charcoal wipe, then the same content as the ending page (`130`).
* **Speaker**: all three channels fade to 0 in ~0.5 s. Clicking again restores them instantly (`132`).
* **Gear → accessibility options** (`133`): a centred list of four switches (reduce motion, high contrast, larger text, no drag interaction), each with a tiny illustrative icon and an off/on pill (`134`, `136`), then a language row.
  * This modal **cannot be closed** at desktop size (`135`, `137`, bug).
  * Choosing English reloads the page and it **never gets past the static 0** (`138`, `139`). Loading `?locale=zh_Hans` brings it back (`140`).

---

## (b) Per-screen UI layout (1440×900; boxes are x,y,w,h in CSS px, from `data/A4-controls.json`)

| element | where / size | notes |
|---|---|---|
| Getty logo | 31,31 73×34 | link out; always visible |
| Menu / close button | 1358,31 51×51 | peach filled circle with a diamond-flower glyph. It turns into an outlined X with a "close" label at 1320,47 whenever any overlay is open (one button serves both jobs; app-wide close callback). The current room name sits to its left (e.g. 1278,47) once you are past the first room |
| Bullet nav | x 1389, 20×20 dots, 38 px pitch, centred on the right edge | one dot per stop: Gate 5, Apadana 8, Xerxes 6, SE Palace 3, Treasury 4, Hall 3. The active dot is ringed; a white pill with the stop name appears on hover/arrival |
| Scroll hint | 670,658 100×100 ringed arrow + label under it | on titles. On the room-title screen it is also a button (scroll or click to continue) |
| About the project | 31,839 97×30 text + ringed arrow | hidden during overlays (and after the finale bug) |
| Gear / speaker | 1299,816 and 1358,816, 51×51 outlined circles | fill cream on hover |
| Room title screen | numeral ring ~96 px at 672,172; title ~100 px white serif centred (y≈400) | the numeral sits higher on outro teasers (y≈242) with a "scroll to continue" label |
| Stop text block | left column: title 426 px wide at x 219, body 375 px at x 244 (y≈300–560); right column: x 795/820 | title peach serif ~48 px, body small serif (white), story pill 110×51 under it |
| Past/present ring | 163×163 scalloped ring + caption below | relief pin 91×91; royal-life pin ~48 px ring |
| Giant captions | centred, y≈712–760, ~36 px white | appear as you pass, without stopping you |
| Editorial article | full screen charcoal; hero image left ~40% width; text column right | horizontal scroll; header X closes |
| Art-detail modal | charcoal; title + description + credit left; image card right (~45%) | |
| Menu | tabs 575,31 153×51 and 741,31 124×51; X 1358,31; map globe 36,705 160×160; legend bottom centre; pins 30×39 | the 3D citadel is the background |
| Art index | category words 145–363 px wide at y 122–217; cards 445×297 image + caption block; rail scrolls horizontally | |
| About / end page | 4 columns: about (x 56), learn more (x 587), curators (x 853), credits row (y≈508) | share buttons 51×51 at y 608 |
| Accessibility modal | list 704 px wide centred (x 368), rows 92 px, language row at y 706 | full-screen layer above everything |

Palette as seen: charcoal #252525 panels, peach/apricot accent (~#f6cea0) for titles, rings and the menu button, cream/white for hover fills, slate veil at the end. The Latin webfont from fonts.net was blocked offline. The Chinese text uses the locally shipped Noto Serif SC / Noto Sans SC.

---

## (c) Camera behaviour

* **Path.** One baked camera path per room, positioned by scroll progress. The Gate maps scroll to path non-linearly (scroll 16% → path 9%, scroll 32% → 17%, 75% → 71%). The other rooms are linear. The camera holds still at stops: the path is held while the scroll is locked and the page auto-centres. Movement between stops is a slow, smooth dolly. Over a couple of seconds it can also **turn 180°** (Gate exit, `049`) or tilt up hard (inscription, `053`).
* **Scroll granularity.** One 100 px notch moves the room 100/limit: 0.69% in the Gate (limit 14,490 px), 0.76% in the Apadana (13,230), 1.3% in Xerxes (7,560), 1.1% in the SE Palace (8,820), **2.9% in the Treasury** (3,465), 1.8% in the Hall (5,670). Notch counts per room: Gate ~145, Apadana ~132, Xerxes ~76, SE ~88, Treasury ~35, Hall ~57. Smooth-scrollbar damping (0.1 per frame) gives every wheel burst a soft ease-out tail.
* **Automatic moves.** Arrival auto-scrolls to the title (Gate 0 → 16.1% in ~2.8 s; a menu jump does it in ~1.8 s). A stop auto-centres in 0.8–1.0 s. An outro auto-scrolls to 100% in ~1.8–2 s.
* **Look-around** (measured in `data/A4-camera.json`):
  * hover drift ≈ 0.05 rad per 500 px of mouse travel, lagging ~0.5 s, reversible;
  * drag is 1:1 (720 px ≈ 0.77 rad / 44° including a ~0.25 s glide); a long drag back turned 1.3 rad;
  * yaw is unlimited; pitch is clamped (code: −0.25…+1.0 rad; the harness could not tilt reliably, see (j));
  * **no recentring at rest**; scrolling eases the view back to the authored direction.
  * Look-around is disabled while a past/present image is open.
* **Idle motion: none.** The 3D world is perfectly still when you stop. Life comes from the fog, the torch flicker and the moving thumbnails in the rings.

---

## (d) Transitions, measured (fake clock)

| transition | duration | how it looks |
|---|---|---|
| Loader 0 → 100 → intro | ~9.7 s (wall, local disk) | ring counter, charcoal → misty image |
| Intro line → line | lock ~0.5 s; swap ~0.6 s | fade out + split-text reveal; background brightens with scroll |
| Wordmark in | ~1.5 s letters, ~2.5 s to hint | letters rotate/fade in, Enter ring draws |
| Enter → film | 0.5 s out, line in by 1.45 s, ring by 2.6 s | no cut (video frame 0 = last intro image) |
| Film end → Gate | ~3.3 s to full title | video plays out, invisible route switch, title fades letter by letter |
| Stop lock + centre | 0.8–1.0 s | page eases to the stop centre, chime |
| Past/present open | 0.55–0.7 s (close similar) | circle grows from the ring to full bleed |
| Editorial open | ~1.25 s | charcoal panel rises with curved top edge, hero then title then body |
| Art detail open | ~1 s | same curved wipe |
| Menu open | ~1.1 s scene + UI by 1.6 s | pins first on white, citadel fades in from fog |
| World map | 0.4 s white-out, ~1.8 s hold, ~0.5 s map in | |
| **Room → room fog** | **~5–6 s** from fog start to clear, plus ~1 s for the title | see the table in (a) H |
| Menu jump | 0.4 s white-out, ~2.6 s white, hard cut | |
| Capital bull → lion | ~1.7 s | quarter spin, swap, re-light, title assemble |
| Royal-life item | ~1 s | figure slides left, details fade in |
| Ending veil → About | ~0.2 s dim + ~0.6 s text | |
| Mute | ~0.5 s fade; unmute instant | |

All tweens use soft in-out easing. Nothing bounces or overshoots.

---

## (e) Hotspots and overlays (all types opened)

| type | trigger | result | sound |
|---|---|---|---|
| **Past/present** (Gate bulls, Lamassus, Apadana central relief, Treasury akinakes; Hall columns open automatically) | click the 163 px ring | full-bleed present-day photo; X closes | hover tick, click, fully-opens / fully-closes |
| **Editorial** (story pill: Gate, Apadana tributes, Xerxes feasts, Treasury kingship, Hall present day) | click the pill | horizontal dark article (hero, statements, image cards); images open art details | click |
| **Art detail** (from editorial images, relief pins, art index) | click | charcoal modal, text left, object image right | click; close plays the menu-dropdown sound |
| **Relief pin** (Xerxes guard / gift bearer / lion-bull, Treasury sword) | click the 91 px photo ring | art-detail modal for the museum fragment | hover, click |
| **Royal life** (SE Palace earring, bracelet, plaque) | click a small ring on the statue | in-place detail beside the figure | hover, click |
| **Object viewer** (Apadana capitals) | scroll into the stop | black studio, bull ↔ lion drag switch | — |
| **Listen** (Gate inscription, Apadana stairway) | round play button | text hides, music ducks to 0.3, subtitles would run (missing) | click |
| **Back card** (top of every room after the first) | scroll up past the title | previous-room card with a back pill | — |
| **Minimap / menu** | menu button | 3D overview with pins, world map, art index | menu sounds, overview hover |

The "hotspot appears" chime marks every stop. There is no minimap inside rooms: the right-edge bullets are the only in-room map.

---

## (f) The ending

The final 15% of the Hall carries the whole emotional landing:
1. the reconstructed hall at its darkest and grandest (`116`);
2. a single centred question about empires falling (`117`);
3. the hard facts of the fire (`118`);
4. a lone ring in the middle of the dark hall (`119`) that **opens by itself** into a sunset photograph of the real ruins (`120`), so the 3D reconstruction literally gives way to the present;
5. a slate veil and the About/credits text (`121`).

The music (Hall loop) keeps playing under the credits. Scrolling further does nothing, there is no restart, and the menu is the way back. Jumping back to the Gate from here hard-cuts out of white and leaves the bottom UI missing (bug). Clip: `clips/06-ending-hall-about-outro.mp4`.

---

## (g) Audio timeline (from `data/A4-audio-timeline.json`)

* **Boot.** The AudioContext is created suspended. All 26 samples (~13.7 MB .ogg) are downloaded and decoded during the loader, and each one is part of the loader percentage. In headless Chrome the context resumed on the first *hover*; a real browser resumes on the first click.
* **Enter click.** Six music loops start at once, each at gain 0: intro, Gate, Apadana, Xerxes, SE Palace, Hall. The intro loop fades 0 → 1 over 3 s (linear). Channel gains are UI 0.8, music 0.8, ambient 0.8.
* **Every room change.** The outgoing loop fades 1 → 0 while the incoming one fades 0 → 1, both over **3 s**. Order: intro → Gate → Apadana → Xerxes → SE Palace → **Apadana (Treasury reuses it)** → Hall. The menu jump Hall → Gate crossfades the same way.
* **Ambient beds** switch with camera position (1 s fades out; see (i) for the fade-in):

| room | beds |
|---|---|
| Gate | outdoor tone 1; indoor tone 3 + torch for the hall (38–61%) and again near the end |
| Apadana | outdoor birds 3 + outdoor tone 2; indoor tone 2 + torch in the columned hall |
| Xerxes | outdoor beds, then indoor tone 3 + torch toward the end |
| SE Palace | indoor + torch, then outdoor birds 1 + outdoor tone 1 in the gardens |
| Treasury | outdoor birds 2 + **water** |
| Hall | outdoor tone 1, then indoor tone 3 + torch |

* **UI one-shots.** Hover plays one of three soft ticks at random (44 hovers logged). Then: click (38), menu-dropdown (11; About open, art-detail close), hotspot appears (6), hotspot fully opens / closes, **end of room** (6, at each outro lock and menu jump) and **entering new room** (6, at each arrival). The overview hover tone plays on map pins.
* **Ducking.** Listening mode takes the music channel 0.8 → 0.3 in ~0.2 s and back on close. Mute fades all channels to 0 in ~0.5 s; unmute snaps back to 0.8.
* **Video sound.** The intro film and the fog videos are muted. All sound is Web Audio.

---

## (h) Load timeline / waterfall (localhost, `data/A4-network-summary.json`)

| phase | requests | MB | main items |
|---|---|---|---|
| **Before the first click** (loader + intro titles) | 84 | **110.5** | intro video 26.7, overview scene 10.5 + lightmap 4.5, ground texture 8.2, Gate scene 8.4 + lightmap 2.6, shared textures, 26 sounds 13.7, Chinese fonts 3.7, JS 1.6 |
| Intro film (after Enter) | 24 | 2.6 | textures |
| Gate (incl. Apadana prefetch 10.1) | 17 | 17.6 | |
| Apadana | 11 | 24.5 | |
| Xerxes | 14 | 15.7 | |
| SE Palace | 9 | 10.0 | |
| Treasury | 8 | 12.0 | |
| Hall | 4 | 7.0 | |

**Order in the first 10 s:**

| time | what loads |
|---|---|
| 0–0.16 s | HTML, CSS, JS (0.75 + 0.8 MB) |
| 0.3 s | zh_Hans locale chunk |
| 0.5–0.7 s | Chinese webfonts (3.6 MB), preloader images and the two fog videos (Range 206) |
| 2.5–4.8 s | overview scene + sky dome + shared 4k ground texture |
| ~6 s | all 26 audio files in parallel |
| 9.3 s | Gate scene + 26.7 MB intro video (right as the counter completes) |

At the wordmark the Gate scene is requested again (probably a cache hit in a real browser). Scene JSONs are re-requested on every (re)visit and prefetch.

---

## (i) Anomalies, missing assets, bugs

**Mirror problems (not the real site):**
1. **English cannot start.** The en_US chunk `js/1.js` is 404, so the app throws "Loading chunk 1 failed" and the static 0 stays forever (`139`). The ar/es/fa/fr/hi/zh_Hant chunks are missing too; only zh_Hans works.
2. **Missing images.** Editorial images 2/3, all art-detail images, royal-life images and the world map were missing. The app asks for .webp, and some exist only as .jpg. Without the shim, the editorial overlay opens **completely blank** because the hero waits for the image to load (`anomalies/noshim-gate-editorial-blank.png`). With the shim, placeholders show "IMAGE MISSING FROM MIRROR". The seven shimmed URLs are listed in `A4-network.json` → `shims`.
3. **Missing voice-overs.** The voice-over mp3 and .srt files are 404. The play() call is rejected (NotSupportedError), so listening mode is silent and shows no subtitles (`055`, `056`).
4. `/icon.svg` is 404. GTM and the fonts.net CSS are blocked offline.

**App behaviour that looks like real bugs:**

5. **Stranded article.** Opening the art detail from an editorial's *hero image* and closing it reverts the header to the menu icon. The article stays open with no close control: EditorialHero opens the modal without `closeOptions`. The menu is the only way out (`043`).
6. **Accessibility modal is a dead end on desktop.** The header (whose X it relies on) is made `inert`, its own close button stays invisible, and focus is trapped in the switches and language select. Mouse and keyboard can't close it; only a language change or reload does (`135`, `137`).
7. **Bottom UI disappears after the finale.** The Hall's auto-opening past/present hides About/gear/speaker. Leaving via the menu destroys it while open, so they stay hidden in the next room (`128`). Opening and closing any other past/present restores them.
8. **Overview "current" pin = last hovered pin**, not the room you are in (`125`: Hall visit, Apadana shown as current).
9. **Ambient beds start at full level instead of fading in.** The 1 s fade tween reads `gain.value` of a brand-new GainNode (still 1 by default) and tweens 1 → 1. Torches and birds therefore cut in at full volume; fade-outs work.
10. The copy-link tooltip is untranslated English in the Chinese UI (`123`).
11. During a menu jump the previous room's About text flashes through the white for ~0.3 s. Arrival at the Gate is a hard cut (no fog-out).
12. Minor:
    * a second click on an art-index card does not flip it back (`041`);
    * once in the Apadana, the first X click right after a past/present opened was ignored (a second click worked);
    * every analytics call is console-logged.

A1 lists more code-level quirks (e.g. swapped fog-video field names).

---

## (j) What SwiftShader / headless could not show faithfully

* **Frame rate.** Rooms render at ~1–2 fps at 1440×900 (slower at 1080p), so real-time screenshots catch fades half-way (GSAP lag smoothing stretches animations in wall time). All durations above come from fake-clock sequences, which are faithful to the app's timing but not to how smooth it feels on a GPU.
* **Video.** The fog and intro videos were stepped frame by frame in sequences. The blending looks right, but real-time decode stutter or sync cannot be judged.
* **Audio.** Events and gains are exact, but nothing was *heard*: mix balance, loop seams and how loud the cut-in beds are remain unverified. The AudioContext unlocked on hover (headless quirk).
* **Input.** Mouse only; no touch, no gyroscope, no trackpad inertia. A wheel notch was 100 px (trackpads send many small deltas, which the app clamps at ±150). Vertical drag tests were unreliable (text selection over DOM layers), so the pitch range is from code, not observation.
* **Rendering details.** Shadows, bloom/tone mapping and texture filtering may differ slightly from GPU rendering. Fonts: the Latin brand font was blocked, so headings fell back.
* **Network.** Everything came from localhost. Real CDN timing (110 MB before the first click) will make the loader much longer than 9.7 s on typical connections.

---

## 1080p pass (scripted, `scripts/A4/walkthrough-desktop.mjs`)

See `shots/desktop/1080p/` and `data/A4-1080p-*.json`: loader, intro wordmark, film start/end, Gate title and bull stop (open past/present, editorial), menu, jump to the Apadana, jump to the Hall and the ending. Layout scales with the viewport: rings, titles and the menu grow with width, positions stay proportional, and the bottom/top chrome keeps the same 31 px margins.
