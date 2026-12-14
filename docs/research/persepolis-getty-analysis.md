# Persepolis Reimagined (Getty): a full teardown, and what yoKi should take from it

**Date:** 2026-12-14 · **Subject:** [persepolis.getty.edu](https://persepolis.getty.edu) ("Persepolis Reimagined", Getty × Media.Monks, launched April 2022) · **Asked by the creator:** "almost exactly the flow and ambience I wanted… overly analyze it and understand what I wanted from it."

This is the summary. Eight deep-dive chapters sit next to it in [`persepolis/`](persepolis/) and hold every number, code reference and screenshot:

| # | Chapter | What is in it |
|---|---|---|
| 01 | [The experience, screen by screen](persepolis/01-walkthrough-desktop.md) | a first-time visit narrated with 140 frames, measured transition times, the audio timeline, the load waterfall, bugs |
| 02 | [Flow, UI, motion design, type, colour, sound logic](persepolis/02-app-flow-ui-sound.md) | the beat tables, pacing rules, every GSAP timeline, the CSS system, the sound engine, analytics, accessibility |
| 03 | [Rendering, camera, light, shaders, transitions](persepolis/03-rendering-camera-light.md) | the custom WebGL engine, the camera rail and look-around maths, the lighting trick, post, fog, performance engineering, an R3F recipe |
| 04 | [Every asset and the payload](persepolis/04-assets-and-payload.md) | scenes, lightmaps, textures, sky, videos, audio loudness, fonts, bytes and wait times |
| 05 | [Making-of, awards, and peers](persepolis/05-making-of-and-peers.md) | who made it and how, juries and press, two dozen comparable experiences, patterns and anti-patterns (121 sources) |
| 06 | [Design lenses](persepolis/06-design-lenses.md) | the taste, impeccable, UI/UX Pro Max and frontend-design skills (plus Vercel's guidelines) distilled into one review rubric |
| 07 | [yoKi baseline](persepolis/07-yoki-baseline.md) | yoKi as it stands on 2026-12-13, for the side-by-side |
| 08 | [On a phone](persepolis/08-phone-pass.md) | the phone layout, the portrait camera, the phone asset tier |

**How this was done.** The container could not reach the live site, but a public archive of its production build turned up on GitHub (`ezshine/AwesomeSites-persepolis.getty.edu`, July 2022). The live site still serves that exact build (`version/1654001264885`, checked today), so the archive *is* the site. It was dissected four ways: its JavaScript, CSS and shaders were read line by line; every asset file was measured; it was run in headless Chrome and driven like a visitor (desktop 1440×900 and 1920×1080, phone 390×844) with every network request and every sound event logged; and its making-of, awards and peers were researched on the web.

**Caveats.** (1) The archive lacks the English text file, so every capture shows the **Simplified Chinese** interface; the layout, camera, light and timing are identical, and copy is paraphrased here in English. (2) The archive also lacks the voice-overs, some object photos and the world map, so those moments show silence or placeholders. (3) Rendering ran on a software GPU, so frame-rate *feel* could not be judged; every duration below comes from a controlled clock and matches the app's real timing. (4) Nothing was *heard*: sound is described from code, logs and spectrograms.

---

## 1. The short answer

1. **It is a film you scroll, not a world you explore.** Six palace rooms play in a fixed order. In each, the camera rides one authored path (made in Unity, exported as data) and your scroll is the playhead. Free look, hotspots and a map are side doors off that rail, never the main road.
2. **Every room follows the same ritual.** Fog clears → a held establishing shot with a numeral in an ornamental ring and the room's name in a big serif → the camera glides and **parks** at 3–8 "stops" where text and a hotspot appear → at the end a teaser card names the next room → the screen fills with white fog → the next room clears. Chimes mark arrival, stops and exits. This repetition is the "flow" you felt.
3. **The ambience is mostly light, haze, stillness and sound.** Light is 100 % baked into one big texture per room: warm, low sun, soft shadows. On top: a little bloom keyed shot by shot, a gentle S-curve, a strong vignette, film grain. When you stop scrolling, **nothing moves** (no handheld, no breathing camera). Under it all, one music loop per room crossfades over 3 s, and outdoor/indoor ambience beds (wind, birds, water, torch crackle) switch with the camera's position.
4. **Pacing is enforced, gently.** The page eases itself onto each stop (≈1 s), locks for a beat, and auto-finishes a room once you are 60 % into its outro. Text never half-appears: it fades in on time once you arrive, not scrubbed by the wheel.
5. **The opening hides the loading inside the story.** The loader's background *is* the first shot (a misty landscape that turns golden as you scroll the intro lines). Then a scroll-scrubbed film of the approach hands over to live 3D through a green-screen key so precisely that you never see the cut.
6. **The ending is quiet and real.** In the last hall, a ring opens by itself and the reconstruction gives way to a photo of the **real ruins at sunset**, a slate veil drops, and the credits sit over it. No replay, no flourish.
7. **It is restrained.** Three colours (charcoal `#252525`, sand `#f6cea0`, white), circles everywhere, one universal close button, big film-subtitle captions, two house easing curves.
8. **Craft scores beat usability scores.** Awwwards gave Animations/Transitions **9.60** but web performance **7.20**, accessibility **7.40**, usability **7.41**. It downloads ≈**110 MB before your first click**, its accessibility toggles mostly do nothing, and it has no deep links.
9. **It runs on a custom Media.Monks WebGL 2 engine** (not three.js) with Vue 2 and GSAP; scenes are 20k–135k triangles each, so it is light geometry dressed in heavy, beautiful light.
10. **yoKi already speaks most of this grammar** (scroll as playhead, one clock, a loader that is the first shot, chapter jumps). What it lacks is the *ritual*: chapter cards and exits, camera holds, a calm camera mode, sound stems that crossfade per chapter, side doors, a real ending, and a phone layout. §19 lists exactly what to build, in order.

---

## 2. What you were drawn to (my read)

You said "flow and ambience". Here is each, broken into the mechanisms that produce it, with where yoKi stands. Section 20 asks you to confirm the ones I'm least sure of.

| You likely felt… | …because Persepolis does this | yoKi today |
|---|---|---|
| **"I'm watching a film, but I'm driving it"** | one authored camera path per room; scroll = playhead; no free walking | ✅ same core (one take, scroll-driven) |
| **"Each place is a chapter with a beginning and an end"** | identical arrival card (numeral ring + title + scroll hint), teaser of the next room, auto-finish at 60 %, fog wipe, arrival/exit chimes | ⚠️ sigil overlays mark chapters; no title cards; 02–05 use plain veils |
| **"It stops and lets me look"** | the camera decelerates into short **holds** (0.3–0.9 screens) where text and a hotspot appear; the page eases onto the stop | ⚠️ statements are scrubbed by scroll; the camera never parks |
| **"It's calm, grand, unhurried"** | steady rail, wide architectural lens (~18 mm), slow 2–5 m/s glides, one big vertical move per room, total stillness when you stop | ❌ yoKi's camera is "his eyes": springs, footsteps, breath, handheld noise; it never settles |
| **"I can look around, and it gently takes me back"** | drag = grab the world (1:1), tiny hover drift; the view only recentres **as you scroll**, in proportion to how far | ⚠️ mouse look ±20°/±11°; no drag, no recentre-on-scroll rule |
| **"There's more if I want it"** | rings that open the present-day ruin, story articles, museum objects, an art index, a 3D overview map | ❌ nothing in the 3D can be clicked |
| **"Warm, hazy, golden, timeless"** | baked warm light, low sun, bloom only in sun-facing shots, S-curve + strong vignette + grain, white fog at room edges, plum dimming under text | ⚠️ different by design ("painted cinema", ink and paint); some tools transfer |
| **"The sound carries me"** | continuous room music (3 s crossfades), outdoor/indoor beds by position, soft UI chimes, narration ducks the music | ⚠️ procedural beds and one-shots exist; no music bus, songs missing |
| **"It begins like a film"** | the loader is the first shot; intro lines over the landscape; Enter; a scrubbed film flies you in and becomes the live scene | ✅ the sigil loader and the zoom through the eye are already a strong ritual |
| **"It ends like a film"** | the reconstruction dissolves into a real photo of today, then credits | ❌ end page designed, not built |

---

## 3. The experience, start to finish

Full narration with all 140 frames: [01-walkthrough-desktop.md](persepolis/01-walkthrough-desktop.md). Motion clips (H.264, 960 px): [enter → intro film → first room](persepolis/clips/02-enter-intro-video-to-gate.mp4) · [look-around](persepolis/clips/03-gate-lookaround-drag.mp4) · [past/present ring](persepolis/clips/04-hotspot-pastpresent-open-close.mp4) · [fog transition between rooms](persepolis/clips/05-fog-transition-gate-to-apadana.mp4) · [the ending](persepolis/clips/06-ending-hall-about-outro.mp4) · [menu jump](persepolis/clips/07-menu-jump-hall-to-gate.mp4).

### 3.1 Loader and intro titles (≈ 10 s locally, much longer on a real connection)

A charcoal page with a tiny sand **0** (plain HTML, before any script). An ornamental **scalloped ring** draws around it and the number counts real progress, never faster than a 3 s minimum. The background develops out of fog into a misty landscape with a lone tree. Then come five one-line titles, one per scroll "notch": a city in southern Iran 2,500 years ago… built by kings… "Getty presents"… and the **Persepolis / Reimagined** wordmark with a round **Enter** button. As you scroll these lines, the fog burns off and the scene turns golden: it is a depth-mapped photo whose development is driven half by loading and half by your scroll. Scroll stays locked on the third line until the first room and the intro film have loaded, so the wait is spent reading.

| | |
|---|---|
| ![Loader at 100](persepolis/shots/desktop/005-loader-100pct.jpg) | ![First intro line](persepolis/shots/desktop/006-intro-text1.jpg) |
| ![Intro line 3, the fog burns off](persepolis/shots/desktop/010-intro-text3.jpg) | ![Wordmark and Enter](persepolis/shots/desktop/012-intro-title-enter.jpg) |

### 3.2 Enter, and the intro film that becomes the world

The Enter click unlocks sound: all six music loops start silently together and the intro loop fades in over 3 s. The wordmark fades, and the same golden frame is now frame 0 of a **17.7 s film** of the approach. Your scroll scrubs it (≈34 notches for 80 % of it), with captions on the founding by Darius I and an invitation to imagine yourself an envoy visiting the king. At the end the last 3.5 s **play by themselves**: the camera climbs the stairs, crests the parapet, and the sky of the film is keyed out (it turns pure green in the source video) so the live 3D Gate appears behind it. The route switches under the last frame; there is no visible seam.

| | |
|---|---|
| ![First caption over the film](persepolis/shots/desktop/014-home-line1.jpg) | ![End of the scrubbed film](persepolis/shots/desktop/015-home-scrub-end.jpg) |

### 3.3 A room: arrival, stops, overlays, exit

**Arrival.** Fog clears, the camera holds an establishing view, the room numeral in its ring and the room's name (≈100 px white serif) fade in letter by letter, and a ringed down-arrow invites you on. Persistent chrome appears: a sand round **menu** button (top-right), **bullets** for the room's stops (right edge), **About the project** (bottom-left), **settings** and **sound** (bottom-right).

**Stops.** About 20 notches later the camera slows toward the first subject (the painted bull), the page **eases onto the stop in ≈1 s**, a soft chime plays, and the stop appears: the subject large on one side, a sand serif title and a short paragraph on the other, a scalloped **ring** on the object showing a moving thumbnail of the ruin today, and an outlined **story** pill.

| | |
|---|---|
| ![Arrival: numeral ring and title](persepolis/shots/desktop/016-gate-title-arrival.jpg) | ![The first stop](persepolis/shots/desktop/023-gate-bull-stop.jpg) |
| ![Past/present ring opened: the bull today](persepolis/shots/desktop/025-gate-pastpresent-open.jpg) | ![Story article rises with a curved top edge](persepolis/shots/desktop/028-gate-editorial-hero.jpg) |

- **Past/present ring:** a circle grows from the ring to the farthest corner (≈0.6–1 s) and you stand in a bright photo of the real place today. The header button becomes a close X.
- **Story:** a charcoal panel rises from the bottom with a **concave curved top edge** (≈1.25 s); a horizontal article with a museum photo, statements and image cards; the wheel moves it sideways.
- **Other stop types:** a big round **listen** button that hides the text and ducks the music for a narrated inscription; small photo rings pinned to carved reliefs that open museum-object cards; an **object studio** where the scene goes black and a column capital turns from bull to lion when you drag a switch; a statue of a courtier with three tiny rings for his jewellery; and **giant captions** that cross the frame as you pass, like film subtitles, without stopping you.

| | |
|---|---|
| ![Looking up at the lamassu](persepolis/shots/desktop/050-gate-lamassus-stop.jpg) | ![Trilingual inscription, listen button](persepolis/shots/desktop/053-gate-inscription-stop.jpg) |
| ![Object studio: bull capital](persepolis/shots/desktop/074-apadana-bull-capital.jpg) | ![Royal life: the courtier and his jewellery](persepolis/shots/desktop/102-se-palace-royal-life.jpg) |

**Exit.** At ≈95 % a teaser card fades up in the doorway ahead (next numeral, next name). Once you are 60 % into it the app finishes the scroll itself (2 s), an end-of-room chime plays, fog rolls in from the edges and the frame goes white (≈2 s, the next room loads behind it), then the new room clears from the centre outward (≈3.7 s) with an arrival chime and a 3 s music crossfade. From first wisp to clear: **≈5–6 s**, plus ≈1 s for the title.

![Into the white](persepolis/shots/desktop/085-apadana-outro-whiteout.jpg)

### 3.4 The six rooms

| # | Room | Scroll (screens) | Stops | Signature move | Music / ambience |
|---|---|---|---|---|---|
| 1 | Gate of All Nations | 16.1 | 5 | rises 6 m to read the trilingual inscription | Gate loop; wind outside, indoor tone + torches in the gate hall |
| 2 | Apadana | 14.7 | 8 | an 18 m spiral crane to the column capitals | Apadana loop; birds + wind; indoor tone + torches in the hall |
| 3 | Palace of Xerxes | 8.4 | 6 | a whip-turn of ≈150° in 2 s, then a slow 180° arc | Xerxes loop; outdoor beds, then indoor + torch |
| 4 | South-Eastern Palace | 9.8 | 3 | a long, level ≈200° turn through the courtyard | SE loop (38.4 s); indoor + torch, then garden birds |
| 5 | Royal Treasury | 3.85 | 4 | a dolly to a stop, then a 180° turn in place | **reuses the Apadana loop**; birds + water |
| 6 | Hall of 100 Columns | 6.3 | 3 | a constant-height speed dolly through a forest of red columns | Hall loop; outdoor tone, then indoor + torch |

Rooms total ≈59 screen-heights of scroll (≈67 with the intro), about 600 mouse-wheel notches, for 211 s of authored camera and 667 m of travel. A visitor who reads everything spends roughly 15–25 minutes (my estimate; no visit data was ever published).

| | | |
|---|---|---|
| ![Apadana arrival](persepolis/shots/desktop/059-apadana-arrival.jpg) | ![Palace of Xerxes arrival with ghost figures](persepolis/shots/desktop/086-xerxes-arrival.jpg) | ![South-Eastern Palace courtyard](persepolis/shots/desktop/100-se-palace-courtyard.jpg) |
| ![Royal Treasury](persepolis/shots/desktop/107-treasury-arrival.jpg) | ![Hall of 100 Columns arrival](persepolis/shots/desktop/114-hall-arrival.jpg) | ![Deep in the hall](persepolis/shots/desktop/116-hall-55pct.jpg) |

All rooms at a glance: [Apadana](persepolis/shots/sheets/06-apadana.jpg) · [Xerxes](persepolis/shots/sheets/07-palace-of-xerxes.jpg) · [SE Palace](persepolis/shots/sheets/08-south-eastern-palace.jpg) · [Treasury](persepolis/shots/sheets/09-royal-treasury.jpg) · [Hall and ending](persepolis/shots/sheets/10-hall-of-100-columns-ending.jpg).

### 3.5 The ending

The last 15 % of the final hall carries the whole emotional landing: the hall at its darkest and grandest → one centred question about whether any empire lasts forever → the hard facts of Alexander's fire in 330 BC → a lone ring in the middle of the dark hall that **opens by itself** into a sunset photograph of the real ruins → a slate veil (brightness halves in 0.2 s) → the About/credits page fades in over 0.6 s and stays, with share buttons, links to the exhibition, curators and credits. The music keeps playing. More scrolling does nothing. There is no replay.

| | | |
|---|---|---|
| ![The question](persepolis/shots/desktop/117-hall-fallen-empire.jpg) | ![The reconstruction gives way to the real ruins](persepolis/shots/desktop/120-hall-columns-93pct.jpg) | ![Credits over the present](persepolis/shots/desktop/121-hall-ending-about-outro.jpg) |

### 3.6 Side doors

The menu button replaces the scene with a white void where the room pins appear first, then a **3D model of the whole citadel** rises out of the fog (≈1.1 s), with the room's name in big sand serif and a legend (current / visited / not yet). Hover a pin: the name swaps and a deeper tone plays; click: white-out and you are there. Two tabs: **Explore** (the 3D overview) and **Discover the art** (19 museum objects in 5 huge category words over a horizontal rail of cards). A round medallion opens a 2D **map of the empire** through the same fog wipe. Settings hold four accessibility switches and the language; sound is one toggle.

| | | |
|---|---|---|
| ![3D overview menu](persepolis/shots/desktop/034-menu-overview.jpg) | ![World map](persepolis/shots/desktop/037-menu-world-map.jpg) | ![Art index](persepolis/shots/desktop/038-menu-art-index.jpg) |

---

## 4. Flow and pacing: the mechanics

Details: [02 §3–5](persepolis/02-app-flow-ui-sound.md#3-every-screen-and-state-in-first-visit-order) and [03 §9.4–9.5](persepolis/03-rendering-camera-light.md#94-scroll-segments-and-holds).

- **Everything in a room is one data table.** 65 entries per site: 40 visible beats, 20 invisible ambient-sound beats, 5 back buttons. Each has an `active: [start, end]` window in normalised room progress. A separate scroll→camera map has **gaps where the camera holds still** while a beat is on screen. Timing lives in data, not code.
- **Room length is authored in screens.** Pixels = `min(viewportHeight, 1000) × (1 + 0.7 × scrollHeight)`. Capping at 1000 px keeps pacing equal on tall screens and phones.
- **Holds are short:** 0.27–0.87 screens, enough for one hotspot. The authored path **decelerates into each hold** (to ≈0.1 m/s), so even a linear scroll mapping feels eased.
- **The beat magnet.** Entering a stop's window locks input, zeroes momentum, eases the page to the stop's anchor over 1 s, then unlocks.
- **Commit threshold.** The outro card fills over its first 60 %; past that, the app finishes the scroll (2 s), plays the end cue, runs the transition, and routes 500 ms after it ends. No dead ends, no accidental back-and-forth at the seam.
- **Arrival auto-scroll.** After a room loads, the page auto-scrolls to its title (3 s for the first room, 2 s later) while the fog clears.
- **Scroll physics.** smooth-scrollbar, damping 0.1 per frame (≈0.16 s time constant); each wheel event clamped to ±150 px and momentum to ±100 px, so nobody can fling through a room.
- **Text is time-based, motion is scrubbed.** Only the camera, the intro film and the title parallax follow the wheel. Every text reveal is a timed animation fired when its window opens, so words never sit half-visible.
- **Side doors:** bullets on the right jump instantly to a stop; scrolling up past a room's top offers a card to go back one room; the menu's overview jumps anywhere; the art index jumps to the room of an object. **The URL never changes**, so there are no deep links, and a reload restarts at the loader.

---

## 5. Camera

Details and every number: [03 §9](persepolis/03-rendering-camera-light.md#9-camera-system-the-most-important-part).

- **A rail, not a rig.** Each room's camera is a Unity Timeline clip sampled at 60 Hz and played back with **linear** interpolation; all easing is baked into the key spacing. No splines at runtime, no springs, no viewpoint list.
- **Lens rule:** vertical FOV = `atan(3 / aspect)`. On 16:9 that is **59° × 91°** (≈ an 18 mm architectural lens); on a portrait phone 81° × 43°. The FOV **never animates**. Near 0.2 m, far 500 m.
- **Eye height ≈1.3–1.9 m** except for one signature vertical move per room (Gate +6 m, Apadana 18 m spiral).
- **Speeds:** mean 1.8–5.2 m/s in timeline time, 3–5 timeline-seconds per screen of scroll. Big rotations (80–145° per screen) happen *between* stops; close-ups barely rotate.
- **Look-around, layered on the rail:**
  - **drag** grabs the world 1:1 (a full-width drag turns one field of view), with 0.5 s of linear inertia and a cap of 0.175 rad per frame;
  - **hover** (no button) adds a tiny velocity-based drift, ≈10° per full-screen sweep;
  - pitch is clamped to −14°…+57° relative to the path; yaw is free;
  - **the view only recentres while you scroll, in proportion to how far you scroll** (≈63 % per timeline-second). Standing still never recentres. This one rule is why it feels both explorable and directed;
  - look-around fades out as you approach a hotspot so the ring stays on its object, and is off while a past/present photo is open;
  - phones use the gyroscope (iOS asks on the first tap).
- **Framing for text: a lens shift, not a camera move.** The projection window slides sideways (e.g. 0.35 of the frustum) so the subject moves aside for a text panel while verticals stay straight.
- **No idle motion.** When you stop, the world is perfectly still apart from torch flicker, fog and the moving thumbnails in the rings.

---

## 6. Transitions (measured)

| Transition | Duration | How it looks |
|---|---|---|
| Loader → intro | ≥3 s (real progress × a 3 s `power1.inOut` minimum) | ring counter; charcoal → misty landscape |
| Intro line → line | lock 0.5 s; swap ≈0.6 s | fade out + split-text reveal; the background warms with scroll |
| Enter → film | 0.5 s out; first caption by 1.45 s | no cut: frame 0 of the film = the last intro image |
| Film → first room | ≈3.3 s to the full title | the film plays out, its green sky is keyed, the route switches under it |
| Stop magnet | 0.8–1.0 s | page eases to the stop; chime |
| Past/present iris | 0.6–1 s | clip-path circle from the ring to the farthest corner |
| Story / object panel | ≈1–1.25 s | charcoal curtain with a curved top edge rises; hero, title, body in sequence |
| Menu open | ≈1.1 s scene, UI by 1.6 s | pins on white, then the citadel out of fog |
| **Room → room** | **≈5–6 s** (+1 s title) | shader distance fog ramps over the last 2 timeline-s, then a fog-video mask over white (2.1 s cover, ≈2 s white while loading, 3.7 s reveal from the centre) |
| Menu jump | 0.4 s white-out, ≈2.6 s white, hard cut | |
| Object swap (bull → lion) | ≈1.7 s | a quarter spin, swap, re-light, title assembles |
| Ending | 0.2 s veil, 0.6 s credits | |
| Mute | 0.5 s fade; unmute instant | |

All tweens ease in and out softly. **Nothing bounces or overshoots.**

---

## 7. Motion design and easing

Details: [02 §6](persepolis/02-app-flow-ui-sound.md#6-dom-motion-design).

- **Two house curves give the whole site one feel:** `JorisInOut` = `cubic-bezier(.3, 0, .25, 1)` (a strong symmetric in-out, 51 uses) and `VinnieInOut` = `cubic-bezier(.2, 0, 0, 1)` (fast middle, long soft tails, 15 uses: wipes, outlines, the iris). The CSS hover curve is exactly `VinnieInOut`, so CSS hovers and JS reveals match.
- **Rhythm:** the most common durations are 0.3 s, 0.6 s, 1.0 s and 0.8 s.
- **Text reveal kit:** words rise (0.6 s, stagger 0.1, `power2.out`); lines reveal with a slight 1.2→1 scale (1 s, stagger 0.075); titles assemble character by character, each rotating in from 12° (1 s, stagger 0.025). Arabic, Persian and Hindi fall back to line reveals because joined scripts can't be split into characters.
- **Idle life in the chrome:** the scroll arrow drops and loops every 1.4 s; ornaments rotate on 10–120 s periods; round buttons draw their outline while rotating −360° → −90° and emit echo rings.
- **Dim the 3D, not the DOM:** text panels darken the *scene* with a plum overlay (`rgb(27, 12, 24)`) at alpha 0.2 → 0.35 in 0.6 s, instead of a CSS backdrop.

---

## 8. Type, colour, layout

Details: [02 §7](persepolis/02-app-flow-ui-sound.md#7-css-design-system) and specimens in [04 §9](persepolis/04-assets-and-payload.md).

- **Faces:** *Maghfirea* (a display serif by Salsabiyl Studios, with a calligraphic Persian flavour) for titles and numerals; *Graphik* (Commercial Type) for UI; *Sabon Next* for body copy; Noto SC/TC, Martel and Noto Naskh/Vazirmatn per language.
- **Sizes:** fluid between 640 and 1920 px; big headings are **also clamped by viewport height**: `min(20vh, max(75px, calc(12.5px + 9.77vw)))`, line-height 0.9. Body copy 16 → 22–26 px. Letter-spacing always 0; uppercase only on Enter.
- **Colour:** charcoal `#252525`, sand `#f6cea0` (every accent: rings, titles, outlines, progress, the menu button), white text. Helpers: bronze `#79644b` (text on white hover fills), taupe `#75635a`, slate `#314757` (current room), plum-grey `#393638` (phone sheet). No shadows, no blur, no blend modes.
- **Motif:** circles and scalloped rings everywhere (rosette loader, numeral rings, hotspot rings, round buttons, pills).
- **Layout anchors:** logo top-left; room name and menu top-right; bullets right-centre; About bottom-left; settings + sound bottom-right; a 3 px progress line on the right edge; text panels alternate left/right; a universal gutter of `max(15px, 2.5px + 1.95vw)`.
- **Captions** for passing lines sit centred low in the frame like film subtitles (≈36 px).

---

## 9. Light and look

Details: [03 §4–8](persepolis/03-rendering-camera-light.md#4-lighting-how-the-warm-golden-look-is-made) and the lightmap sheet in [04 §2](persepolis/04-assets-and-payload.md#2-lightmaps-scenesroomlightmapwebp).

- **No realtime lights at all.** One **4096² lightmap per room** (2048² on phones and Safari), baked in Unity, multiplies the albedo. The bake stores the *square root* of the HDR light in 8 bits and the shaders juggle gamma, which gives near-linear light falloff from plain 8-bit textures.
- **Warmth comes from the bake itself:** every room's lightmap leans red (R/B 1.17–1.40), the open-air sun sits low (≈18–36° elevation, azimuth ≈ −110°), and the sky dome is golden hour.
- **Post, in one pass:** bloom (threshold 0.8, strength keyed **shot by shot** between 0 and 0.6, e.g. only in sun-facing shots) → a 25 % S-curve → ×1.3 brightness under a **strong vignette** (1.4) → **grain** 0.075. When bloom is off, a fake world-anchored sun glow takes over so sun-facing frames never look flat. No LUT, no DOF, no AO.
- **Haze:** there is no steady fog inside rooms. Fog appears only at room edges (distance fog `exp(−0.03·d)`, scrubbed with the camera) and as the white fog videos; the overall key is high and hazy.
- **Spotlight an artefact:** a timeline-driven "solo" pass greys the frame and redraws one object on top.

![Lightmaps of all seven scenes](persepolis/shots/assets/A3-lightmaps-comparison-sheet.jpg)

---

## 10. Sound

Details: [02 §8](persepolis/02-app-flow-ui-sound.md#8-audio-logic), loudness in [04 §7](persepolis/04-assets-and-payload.md#7-audio-staticaudio-26-ogg-vorbis-files-13680455-b-5704-s), timeline in [01 (g)](persepolis/01-walkthrough-desktop.md#g-audio-timeline-from-dataa4-audio-timelinejson).

- **Score:** per the makers, seven traditional instruments chosen with historians, blended with synths and field recordings, a distinct motif per location (composers Jurgen van Harskamp and Pim van den Heuvel; sound design Nicolás Failla).
- **Engine:** Web Audio, three channels (UI, music, ambient) at 0.8. All 26 files (13.7 MB OGG, mp3 on Apple) are downloaded **and decoded** during the loader.
- **Music as stems:** all six loops (48 s each, the SE Palace 38.4 s; they share a 9.6 s grid) start together, silent, on the Enter click and **never stop**; only their gains move, with **3 s crossfades** between rooms. Returning to a room resumes in phase.
- **Ambience as invisible beats:** each room lists 2–4 beds (outdoor tone, birds, water; indoor tone, torch) with scroll windows and 1 s fades, so sound changes with the camera's position in the same timeline as the visuals.
- **UI palette:** three hover ticks picked at random, a click, menu open, "hotspot appears", "fully opens / closes", **end of room** (5 s) and **entering new room** (3.2 s).
- **Narration** (inscriptions) plays with subtitles whose cues are translation keys (one timing file for all languages) and ducks the music to 0.3 in 0.25 s.
- **Housekeeping:** mute fades all channels in 0.25–0.5 s; a hidden tab mutes after 500 ms; loops get 10 ms anti-click fades.
- **Flaws:** the room loops sit at **−40 LUFS** against the intro's −26 LUFS (14 LU apart); the Treasury reuses the Apadana loop; ambient beds cut in at full volume because their fade-in starts from the wrong value.

![Music loops: spectrograms and waveforms](persepolis/shots/assets/A3-audio-music-loops-spectrogram-waveform.jpg)

---

## 11. 3D models and assets

Details: [04](persepolis/04-assets-and-payload.md) and [03 §3, §12](persepolis/03-rendering-camera-light.md#3-scene-format-and-loading).

- **Pipeline (makers):** terrain from satellite data (World Creator); existing Persepolis3D models cleaned and rebuilt under a materials guide agreed with the curators; one master scene in Clarisse rendered textures, the 360° backdrop, the map view and the film shots; scenes and camera assembled in Unity and exported to a custom JSON format.
- **Geometry is light:** 20k–135k triangles per room, 12–18 materials, 17–64 unique meshes; columns and capitals are instanced. Detail comes from textures and light, not polygons.
- **Formats are heavy:** the seven scene files are plain-text JSON (1.6–10.5 MB each, 39.3 MB total; brotli takes them to 4.8 MB). 28 WebP textures total 23.1 MB, three 4096² maps hold 69 % of that, and nothing is GPU-compressed (an estimated 185–364 MB of GPU memory per room).
- **Sky:** a six-face 2048² cube of a golden-hour sky. **Videos:** the 26.7 MB all-keyframe H.264 intro (scrubbable to any frame) and two grayscale fog mattes.
- **People** are translucent white "ghost" figures: present, anonymous, never animated.

| | |
|---|---|
| ![Intro film, 16 frames](persepolis/shots/assets/A3-video-intro_masked-contact-16frames.jpg) | ![Preloader: start, end, depth map](persepolis/shots/assets/A3-preloader-start-end-depth-and-simulated-loader.jpg) |

---

## 12. Performance and loading

Details: [04 §10](persepolis/04-assets-and-payload.md#10-payload-accounting) and [03 §12](persepolis/03-rendering-camera-light.md#12-performance-engineering).

- **Front-loaded:** ≈**110 MB before the first click** (intro film 26.7, overview scene 10.5 + 4.5 lightmap, an 8.2 MB ground texture, the first room 8.4 + 2.6, all 26 sounds 13.7, fonts, 1.6 MB JS). At 10 Mbps that is ≈30–37 s to the end of the loader and ≈58–72 s until the first room plays. Later rooms cost 4.5–14 MB each and are prefetched during the previous one.
- **Good engineering:** one room on the GPU at a time with explicit unload lists; static meshes merged per material; instancing; per-frame frustum culling; the WebGL loop pauses under full-screen overlays; 4× MSAA only on desktop non-Safari.
- **Weak spots:** uncapped pixel ratio, no context-loss handling, quality by user-agent sniffing, raw JSON geometry, every sound decoded up front (≈200 MB of PCM).
- **Jury verdict:** performance 7.20 / 10, the lowest of its developer scores.

---

## 13. Phone

Details and screenshots: [08-phone-pass.md](persepolis/08-phone-pass.md). Below 920 px the layout changes: settings top-left, stop text in a **bottom sheet**, no bullets or About button, the menu becomes **one vertical card** (3D overview + "discover" pill + a swipe paginator) above a list, and look-around adds the **gyroscope**. The lens rule turns portrait into 81° × 43°, a tall slice of the same composition. Assets drop to half-resolution textures, 2k lightmaps, a 1k sky and 720p fog, but all audio still loads.

| | | |
|---|---|---|
| ![Phone: title](persepolis/shots/mobile/007-gate-title.jpg) | ![Phone: stop with bottom sheet](persepolis/shots/mobile/008-gate-bull-stop.jpg) | ![Phone: menu](persepolis/shots/mobile/020-m-menu-overview.jpg) |

---

## 14. Accessibility

Details: [02 §10](persepolis/02-app-flow-ui-sound.md#10-accessibility). Contrast is good (white on charcoal 15.3:1), narration has subtitles, and `inert` keeps hidden layers out of reach. Otherwise it is mostly cosmetic: of four toggles, "larger text" and "no dragging" do nothing and "high contrast" changes one button; there is no Esc key or keyboard path; on desktop the settings modal cannot be closed; language codes are invalid; focus outlines are restyled as hover. Jury score 7.40.

---

## 15. How it was made, and how it was received

Details and sources: [05](persepolis/05-making-of-and-peers.md).

- **Team and time:** Media.Monks (Los Angeles, Amsterdam, Buenos Aires) for the Getty, September 2021 → May 2022; Getty curators (Timothy Potts, Jeffrey Spier, Sara E. Cole) with UCLA consultants Ali Mousavi (archaeology) and Farzad Amoozegar (music). It accompanied the Getty Villa exhibition *Persia: Ancient Iran and the Classical World* (6 April – 8 August 2022) and a 360° LED film made in Unreal for the gallery.
- **The key decision was the fixed camera path.** It let the team bake light, hand-pick which objects appear in floor reflections, key bloom per moment, and hide the film-to-3D cut inside a matched frame.
- **Awards:** Awwwards Site of the Day (1 June 2022, 7.96: design 8.11, usability 7.41, creativity 8.36, content 8.23), Developer Award (8.03; animations 9.60, performance 7.20, accessibility 7.40), reported as Site of the Month (June 2022) and Developer Site of the Year 2022; Webby 2023 winner and People's Voice; Cannes Lions 2023 shortlist (Digital Craft). FWA and One Show honours are claimed by team portfolios only.
- **Reception:** warm press, one user complaint that it ran "clunky as heck"; no visitor or completion numbers were ever published.

---

## 16. Peers: where it sits

Full comparison of two dozen experiences: [05](persepolis/05-making-of-and-peers.md). Heritage peers include Getty's own *Mesopotamia* (prerendered image sequences, no real-time 3D, a Webby a year earlier), Google Arts & Culture's *Pyramids of Meroë* (listen / scroll / AR modes, credits as the last chapter), *Ancient Olympia*, *Penderecki's Garden* (keyboard and screen-reader support). Cinematic peers include *Igloo Inc* (Awwwards Site of the Year 2024), *Messenger* (abeto, 2025), Lusion's *My Little Storybook*, NFB's *Bear 71*, SBS's *The Boat*, *Snow Fall*, and the closest biographical match, **AÜTO/MÖTOR** (2025), one artist's life as a song-by-song three.js album with scenes rebuilt from photos and memory, including his childhood room.

**Patterns across the winners:** one authored path with optional depth; prerendered film handing over to light real-time 3D; sound that carries the story and keeps going while you linger; a known running time (5–20 min); real media placed *inside* the world; scholarship or sources on screen. **Usability is the lowest jury score in every heritage piece with scores**, and animation the highest.

**Anti-patterns (from NN/g testing and A List Apart):** long scroll-jacked sequences disorient, text animating inside them overloads memory, wrong scroll speed makes people miss things, direction changes confuse, a false visual ending makes people leave, and long zooms/fly-throughs are a motion-sickness trigger. Always give an escape route.

---

## 17. Design-lens review

The creator asked for the taste, impeccable, UI/UX and frontend-design skills. They are not installed in this environment, so their public sources were fetched and merged into one rubric for immersive storytelling ([06](persepolis/06-design-lenses.md): impeccable v4.13.8, Anthropic's frontend-design, UI/UX Pro Max v2.15.0, taste 2.5.1, plus Vercel's Web Interface Guidelines). Persepolis, scored 0–4 per section:

| Section | Score | Why |
|---|---|---|
| 1 Opening ritual | 3 | the loader is the first shot and loading hides in the story; but 110 MB before the first click, no length or content note |
| 2 Typography | 3 | a display face from the subject's world, height-aware sizes; some 8–10 px labels |
| 3 Colour and light | 4 | three colours, warm baked light, grade changes mean something (sun outside, torches inside) |
| 4 Layout and composition | 3 | one subject per stop, lens shift for text; a very wide 91° lens (deliberate) |
| 5 Motion and pacing | 4 | two house curves, no bounce, holds, decelerating arrivals, one signature move per room |
| 6 Interaction | 2 | rings visible at rest and big targets; magnetic rings, a custom cursor, no keyboard path, no Esc |
| 7 Sound | 3 | silent until Enter, stems and zone beds, captions; 14 LU loudness gap, beds cut in, mute not remembered |
| 8 Content and voice | 4 | specific, sourced, calm, passes the swap test |
| 9 Navigation and ending | 3 | bullets, overview with visited state, a peak-end ending; no deep links, no replay, reload restarts |
| 10 Accessibility | 1 | cosmetic toggles, dead-end modal, invalid language codes |
| 11 Perceived performance | 2 | prefetching and pausing are good; payload and uncapped DPR are not |
| 12 Phone | 3 | a designed phone layout and gyroscope; same byte budget, uncapped DPR |
| **Total** | **35 / 48 (73 %)** | a craft masterpiece with a usability and access floor below its ambition |

The lesson for yoKi: copy the 4s, and beat it on 6, 10 and 11.

---

## 18. yoKi side by side

yoKi baseline with file references: [07](persepolis/07-yoki-baseline.md).

| Dimension | Persepolis | yoKi today | Gap |
|---|---|---|---|
| Form | scroll film; 6 rooms in order; side doors | scroll film; 5 chapters, 33 scenes, one take; chapter jumps in the pill | same core |
| Opening | loader = first shot; titles hide loading; Enter; scrubbed film hands over to 3D | sigil traces at real progress; "click to enter · sound on"; 3 s zoom through the eye | strong already; no titles-hide-loading, no "develop" |
| Chapter grammar | numeral ring + title + hint; teaser at 95 %; commit at 60 %; fog wipe; chimes | sigil overlays; no title cards; 02–05 cut under plain veils | **missing ritual** |
| Stops | camera holds, magnet, time-based text | statements scrubbed by scroll; holds exist in the track but aren't used as stops | **missing holds/magnet** |
| Camera | steady rail, wide lens, still at rest; drag + hover; recentre on scroll; lens shift | springs, lead, bank, footsteps, breath, handheld; ±20°/±11° mouse look; never settles | **different feel** (decide per chapter) |
| Interaction | rings (then/now), stories, objects, universal close | nothing in 3D is clickable | then/now with real photos? |
| Navigation | bullets, 3D overview with visited, art index; no deep links | pill + keys 1–5; `?scene=` deep links exist but are hidden | overview/"memory map"; expose deep links |
| Ending | reconstruction → real photo → credits | king walks to the moon; sigil; end page designed, not built | **build the end page** |
| Light | baked, warm, keyed bloom, S-curve, vignette, grain, plum dimming | realtime fixed rig + painted post (AO, Kuwahara, ink, grade) | different aesthetic; borrow keyed bloom, plum dimming, haze edges |
| Sound | 6 music stems, zone beds, UI chimes, ducking | procedural beds and one-shots; song slots empty; no ducking | **music bus + chapter stems + chimes** |
| Type & colour | Maghfirea / Graphik / Sabon; charcoal, sand, white; rings | Fraunces / Plex Mono; ink, bone, ember, blood; the kada ring | aligned in spirit |
| Loading | ≈110 MB before first click; prefetch next room; one room on GPU | 21 MB, everything resident and compiled up front | yoKi is lighter; streaming later |
| Phone | designed layout, gyroscope, asset tier | none designed; untested | patterns ready to copy |
| Accessibility | mostly cosmetic | partial reduced motion; strobe can exceed 3 flashes/s on fast scroll | do better (P0 flash fix) |

---

## 19. Recommendations for yoKi (prioritized)

Nothing has been built; these are proposals for when you're back. P0 shapes the feel you asked for. Performance profiling stays at the very end, as you decided; the P2 items are design choices that keep that end cheap.

### P0 · The ritual (this is the "flow")

1. **Chapter arrival and exit grammar.** For each chapter (and big scene groups inside 04), use one repeated ritual: *arrival* = fog/veil clears → held establishing frame → chapter numeral inside a **sigil/kada ring** + chapter name in a big display serif, assembling letter by letter (1 s, chars rotating in from 12°, stagger 0.025) → a ringed scroll hint; *exit* = a teaser card naming the next chapter at ≈95 % → **commit at 60 %** of it (lock, auto-finish 2 s with Lenis `scrollTo`) → end chime → transition → arrival chime. Builds on `content/copy.ts` THRESHOLDS and `ui/Overlays.tsx`; the chapter names already exist in `content/film.ts` but are never shown.
2. **Stops: camera holds + beat magnet + time-based text.** Turn statement moments into stops: author a flat hold in the camera track (yoKi's track already supports per-key holds), make the authored path decelerate into it, and when the scroll enters the window: `lenis.stop()` → ease to the anchor in 1 s → `lenis.start()`. Reveal the statement **on time** once the window opens (words rise 0.6 s, stagger 0.1) instead of scrubbing it, so words never sit half-faded. Keep holds short (0.3–0.9 screens). Touches `engine/director.ts`, `engine/scroll.ts`, `ui/Overlays.tsx`.
3. **Look-around that the director takes back.** Add drag-to-look (1:1 grab, 0.5 s linear inertia, cap ≈10°/frame) to the current mouse look, and replace time-based easing back with **recentre-on-scroll**: each frame, decay the look offset by `exp(−k · |Δfilm|)` so standing still never recentres and scrolling hands the frame back to the director. Fade look-around out near stops. `gl/CameraRig.tsx`.
4. **A calm camera mode, chosen per chapter.** Persepolis's stillness is a big part of its ambience, and yoKi's camera is the opposite (handheld, breath, footsteps). Proposal: keep "his eyes" for lived, physical moments, and use a Persepolis-like **memory glide** (`hand` 0–0.3, wide lens, 2–5 m/s, perfectly still at rest, one signature vertical move) for reflective passages, chapter arrivals and the ending. *Your call, see Q2.*
5. **Sound architecture: stems, zones, chimes.** A music bus where every chapter's music voice runs from the start on one transport and only gains move (3 s crossfades); ambience beds declared as windowed beats (indoor/outdoor or per space) with 1 s fades; a small UI palette (arrive, stop, end, open, close; three random hover variants); duck music to 0.3 in 0.25 s under any voice; mute 500 ms after the tab hides; loudness-match everything within ±2 LU (Persepolis misses by 14). `audio/engine.ts`, `audio/cues.ts`, `audio/music.ts`.
6. **Fix the strobe now.** The club strobe can exceed 3 flashes per second on a fast scroll (`scenes/p3/Club.tsx`). Cap it in real time, not per scroll unit. This is a safety floor, not a style choice.

### P1 · Depth and atmosphere

7. **Two-layer chapter transition.** Distance fog (or the existing veil) ramping with the scroll over the last/first stretch of a scene, plus a full-screen **noise matte over white or black** that covers in ≈2.1 s and reveals from the centre in ≈3.7 s once committed. Swap or warm the next chapter behind the white. No video needed: an fbm mask in the post chain.
8. **Then/now with your real photos.** yoKi has real photos of your life (`public/images/p1`: stage, debate, olympiad, spelling bee, modelling, the mirror). Pin a ring to the matching object in a memory scene; tapping it grows a circular iris (1 s, `cubic-bezier(.2,0,0,1)`) into the real photo, with a plum dim of the 3D behind. Use it sparingly, and make the **ending** do it by itself (see 10). *Q3.*
9. **A memory map as a side door.** The pill's chapter jumps become an overview: the five chapters as places (or as marks on the sigil), each with visited state; jump with a white-out. It fits a non-linear life story. Also make the URL follow the chapter (`?scene=` already works), so a chapter can be shared and a reload resumes, which Persepolis never did.
10. **Build the ending.** After the summit: the 3D gives way to a real present-day photograph (your choice), a slate veil, then the end page already designed in `docs/06-experience-ui.md`: credits, Replay, Autoplay. Peak-end matters more than any middle scene. *Q4.*
11. **Ambience tools that transfer to "painted cinema".** Bloom keyed shot by shot (only where light faces the camera) via `content/looks.ts`; a fake sun glow when bloom is off; haze concentrated at transitions rather than everywhere; **dim the 3D under text** with a plum (or ink) overlay uniform at 0.2 → 0.35 instead of DOM backdrops; a lens shift (`camera.setViewOffset`) to slide the subject aside for text.
12. **Typography and chrome.** Keep Fraunces for statements; add a display treatment for chapter titles with a height-aware clamp `min(20vh, …)`; centred film-subtitle captions for passing lines; one universal close control; two house curves shared by CSS and JS (`cubic-bezier(.3,0,.25,1)` and `(.2,0,0,1)`); rings as the one motif (the kada already is one).

### P2 · Phone, access, and keeping the end cheap

13. **Phone layout (M8):** text that sits beside the subject on desktop becomes a bottom sheet; settings top-left; the memory map as one vertical card plus a list; gyroscope look pulled back to centre near stops (iOS permission on the Enter tap); portrait lens that widens vertically (like `atan(3/aspect)`) instead of yoKi's current up-to-100° horizontal fit.
14. **Access floor Persepolis missed:** Esc closes anything; a keyboard path for every control; a real reduced-motion mode (cuts and crossfades instead of fly-throughs); captions for any voice and lyrics; mute remembered (yoKi already stores it); valid `lang` on Gujarati/Devanagari text.
15. **Loading:** keep yoKi's opening far below Persepolis's 110 MB; stream and dispose per chapter later; KTX2 for large textures; cap DPR at 1.5–2; handle WebGL context loss; pause rendering under full-screen overlays. If you adopt baked light for static sets, bake to the second UV in Blender; in three r186 set `lightMapIntensity = Math.PI` (MeshBasicMaterial divides by π).

**What not to copy:** user-agent quality sniffing, the uncapped pixel ratio, 10 MB JSON scenes, decoding every sound up front, cosmetic accessibility toggles, no deep links, no replay, ambient beds cutting in, reused music for a different place, and the 14 LU loudness jump between intro and rooms.

### Suggested build order once you've answered

1. Chapter ritual + holds/magnet + recentre-on-scroll (items 1–3), tried on Chapter 01 → 02 first.
2. Sound architecture (5) and the strobe fix (6).
3. Transition matte (7), ending and end page (10), then/now (8).
4. Memory map and deep links (9), type and chrome polish (11–12).
5. Phone layout and access (13–14).
6. Loading and performance work (15), last, with the RTX 5050 profiling pass.

---

## 20. Questions for you

1. **Which "flow" did you mean most?** (a) the chapter ritual (title card, teaser, fog wipe, chimes), (b) the stops where the camera parks for words, (c) the freedom to jump anywhere from a map, or all three?
2. **Camera feel:** Persepolis never shakes, breathes or walks; yoKi currently does all three. Do you want its calm glide everywhere, only in reflective passages and chapter arrivals, or nowhere?
3. **Clickable memories:** is it OK for the film to have optional rings that open real photos (then/now), or should yoKi stay pure scroll with no clicking?
4. **The ending:** would you like the last moment to dissolve from the 3D into a real present-day photograph (as Persepolis ends on the real ruins)? If yes, which photo?
5. **Music:** Persepolis has one continuous piece per place. Will you supply songs or score per chapter, or should yoKi compose procedural chapter stems?

---

## 21. Files

- Deep-dives: [`persepolis/01`–`08`](persepolis/) (links at the top).
- Screenshots: [`persepolis/shots/desktop/`](persepolis/shots/desktop/) (34 key frames), [`persepolis/shots/sheets/`](persepolis/shots/sheets/) (30 contact sheets covering every state and transition sequence), [`persepolis/shots/mobile/`](persepolis/shots/mobile/), [`persepolis/shots/assets/`](persepolis/shots/assets/) (lightmaps, sky, preloader, video frames, audio spectrograms, font specimens).
- Clips: [`persepolis/clips/`](persepolis/clips/) (six MP4s of the key moments, timed on the app's own clock).
- Kept in the project files (`Claude outputs/persepolis-recon/`), not in this public repo: all 140 desktop frames and the 1080p pass, all phone frames, the measured data (camera paths, beat tables, CSS tokens, audio map and timeline, network logs, asset inventory) and the scripts that drove the browser, so the whole capture can be re-run.
