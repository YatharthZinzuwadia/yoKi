# The night build (2026-12-09 → 10) — the whole film, first pass

The creator asked for the whole project to take shape overnight: every chapter, using what
worked in Chapter 01. This is the log of what was built, where it lives, what is rough, and
what to check first. Chapter 01 (M1 polish) is unchanged except the sigil.

## Read this first (5 lines)

1. **Every scene of the take now exists** — 33 scenes, no placeholders. Chapters 02–05 are a
   *first pass*: complete beats, real lighting and motion, procedural props. Not final art.
2. **The sigil is v3**: a front-facing engraved portrait measured from your GitHub photo.
3. **Music**: song slots exist; drop your files into `public/audio/music/` (see its README).
4. Everything was checked on software GL in the cloud (slow, no real GPU). **Check on the RTX
   5050** — lighting levels and performance were not measured on real hardware.
5. The story text is unchanged from the docs (you said you'd send updates); a new scene
   `p5.hunger` was added because `p5-the-quiet-throne.md` asked for it.

## The sigil (v3)

- **What:** a front-facing bust in the style of a banknote engraving (rich, stoic): your face
  measured from your GitHub photo (68 facial landmarks, head straightened), the photo's light
  turned into parallel engraved lines (`SIGIL_SHADE`), and the defining lines drawn by hand
  around the landmarks: hair, level brows, hooded eyes, straight nose, closed mouth, Rajwadi
  moustache, groomed beard, strong neck, arms crossed with the kada on the right wrist, the
  thread and capsule, the scar under the left eye, the bite on the left shoulder, the moon.
- **Files:** `src/ui/sigil/paths.ts` (generated), `tools/sigil/build_sigil.py` (the generator;
  edit this), `tools/sigil/engraving.json` (the measured face + engraving), loader eye origin in
  `src/styles/app.css`, the engraving layer in `src/ui/sigil/Sigil.tsx`.
- **Honest limits:** the only usable photo was the GitHub avatar (LinkedIn needs a login,
  Instagram wasn't reachable), and it is a big laughing smile at 460 px. The face shape is
  yours; the expression is invented (stoic). The crossed arms are hand-drawn and the weakest part.
- **Best next step:** a front-facing, neutral-expression photo of you (good even light, shoulders
  in frame, ideally arms crossed). Re-running the pipeline on it gives a true likeness. Steps are
  in `tools/sigil/README.md`.

## Chapter by chapter

Each scene is one file in `src/scenes/p2…p5/` with a header that says what it shows and how.
Worlds live far apart (`O2…O5` in `src/scenes/kit.ts`); scenes inside a chapter join with hidden
cuts (white/black veils, strobe blackouts, the camera's blink), as the story spine allows.

### 02 · The Many (`src/scenes/p2/`)
| Scene | What's there |
|---|---|
| paper | A paper world whose hills, trees, houses and a mesa fold up out of the ground as you walk (Moebius palette, teal sky, paper clouds); the graphite line draws itself ahead. |
| drawings | Three easels: the family portrait (graphite busts), the hyperreal one (your own engraved face, in graphite), the first commission in a plastic sleeve with ₹200+₹100+₹50 and coins on the ledge. A contour pulls up into a string; white. |
| strings | The guitar top as a landscape: sound-hole crater with a rosette, six strings plucked in turn (they shimmer and ring), a breathing harmonium the size of a building, Casio keys as stepping stones that sink and sound. A string snaps; white. |
| court | The empty indoor court: gloss floor, skylights, bleachers, the hoop. The ball bounces in (squash on contact), dribbles ahead of you, the drive, the jump, the arc, through the net. The centre circle lifts into a ring of light. |
| stage | Black box, spotlight cone, magenta gel. Dharmesh dances (posed body), freezes as Nataraja, dances on; a row of kids copies him a beat late; spelling-bee and debate words drift up. His last sweep leaves an arc of light. |
| machine | The bedroom at night: the beige tower open on the floor with floppies, the CRT (a globe that zooms to Ahmedabad, then DOS code), the phone bill taped to the monitor, a circuit trace climbing the wall with the line of code. |
| converge | The vista: every station of the chapter in miniature, one line through all of them changing colour with its material, one long shadow of a man; the line goes black (the thread sigil). |

### 03 · The Law of Force (`src/scenes/p3/`)
| Scene | What's there |
|---|---|
| street | Night street: shutters with painted names, lit windows, poles and sagging wires, sodium lamps, the chai cart steaming, moths; men on bikes whose heads turn as you pass; the Hanuman shrine niche with its diya; your three-storey shadow on the wall. |
| club | Ballers Club from the stage: 70 people in three baked poses, one shown per strobe frame (true time-slices), phones up, magenta/blue wash, your shadow on the back wall. |
| calls | The 3 a.m. wall of buzzing phones (real notification text), then three doorways: the friend on the bathroom floor, the shouting family that freezes, two groups facing off under one sodium lamp. |
| fight | POV: your real arm (sleeve, kada) in guard; the shove; three hits with blood that hangs and falls; you take one (red, lurch); the shutter crash and smear; him down; the fist raised, stopped, opened. Eleven phones filming. |
| ward | Breathing room (walls close in), voices as writing that crawls, faces swelling out of the plaster, your shadow standing up and reaching for your throat, a spinning clock and sweeping headlights, then the seam of light with the thread. |

### 04 · Love, Loyalty & the Cost of Staying (`src/scenes/p4/`)
| Scene | What's there |
|---|---|
| corridor | Plum corridor, doors bleeding their colours, the bricked door that drops frames, the sun door at the end. |
| sukki | Her room, tungsten; her shadow big on the wall; 2 a.m. the phone lights with someone else's messages; it's thrown and bursts against the wall. |
| sendoff | Airport glass wall at dawn; the long hug; she walks to a gate of light, looks back once; the white shoes in the box at your feet. |
| crash | The Hunter's bars, tank, speedo and the kada on the grip; the Activa's U-turn; impact; the world sideways; the drag at road level with sparks and a blood stripe; the headlight glass; the blood veil that stays; the wheel still turning; the repaired bike. |
| panditaein | The long peach corridor with two floor lines; alcoves: the tiptoe kiss (her 0.84 of your height), two cups, the napkin floor plan, asleep under blinds, the kitchen (her small shadow, your huge one), the stairwell of boxes; the lines part at the end. |
| group | The terrace: chairs in a circle, string lights, seven friends (Kshitij with the afro) laughing; the light turns sick green, chairs empty one by one, one kicked over; the empty circle, one chair rocking. |
| shivi | Crimson room, neon through the window, her silhouette; the bite (camera turns to the shoulder, red); her turned to the wall; the line of sun under the door. |
| clearing | Overexposed meadow (9,000 wind-blown grass blades, wildflowers, pollen), the peacock feather, her at the cliff edge; she turns and holds you; the warm chord. |
| push | Palms to the chest; four colour flickers (Sukki, Panditaein, Shivi, K.); the push; you tip back over the edge and fall past the rock into the dark. |

### 05 · The Throne (`src/scenes/p5/`)
| Scene | What's there |
|---|---|
| madness | The pit: a shaft of skin with the voices written over it, faces swelling out, arms pushing through the walls, missing frames, the scar bleeding into the left, capped inverted flashes; dark; a breath. |
| landing / carry / cut | One place: grey dust, the fragments of the whole film around you; you sit up; light picks the Gita, the brother's half of the portrait, the feather, the laptop and they're carried; then the threads (26, each with a coloured knot) run back down the slope; the Gita open on 2.47 under Krishna-blue light; your hand with the headlight's glass cuts them one by one (each end whips away, something heavy falls below); the saffron one and the Gita's stay. |
| hunger (new) | A desk on a ledge above the night city: the lamp, the laptop (a revenue line climbing, deploys and signed contracts scrolling), contracts under the watch, a stack of notes; the camera lifts to look over the city. "Money was the third voice in every argument. Now it answers to me." |
| climb | The mountain: a mound dressed with ~1,700 bodies (six poses, three skins), ash falling, flies at the lens, crows, pyre smoke at the base, gold glints; your hands reaching and pulling you up; things you know in the pile (a gold hoop, a white shoe, a chai glass, a basketball, a broken frame, the Hunter's wreck, a guitar). |
| summit | Night, crescent moon, stars, the far ember; the crude throne (car door, trophies, gold bars, medals, contracts); you turn and sit; the camera leaves your eyes and turns: him on the throne, kada glinting; the statement; he rises, steps down the far side and walks toward the moon; the full sigil. |

## New shared code

| File | What |
|---|---|
| `src/scenes/kit.ts` | World origins per chapter, camera-space helpers, **baking** posed bodies into static meshes for instancing, instancing helpers, glow/silhouette materials, canvas textures, light/hemi/sun shorthands, gradient sky, `within()` gate for exit veils. |
| `src/scenes/pov.ts` | POV hands: place the real arm rig in camera space (`povPlace`), blend between arm poses (`mixArgs`). |
| `src/scenes/poses.ts` | 20 new whole-body poses (crowd, fight, tenderness, the dead, the throne). |
| `src/scenes/draw.ts` | Canvas drawings: paper, graphite busts, the graphite sigil, banknotes, phone screens, wall writing. |
| `src/gl/parts/figure.ts` | Bodies can now wear a top and trousers, a short or long dress, and hair (long, bob, afro, ponytail). |
| `src/audio/synth.ts`, `engine.ts` | 17 new one-shots (bell, kick, phone buzz, punches, metal shutter, tinnitus, whispers, the crash, line-snap, the laugh placeholder, the warm chord, a body falling, a crow) and 4 beds (club, ward tubes, flies, warm drone). |
| `src/audio/music.ts` | The song slots (see `public/audio/music/README.md`). |
| `tools/qa/cloud-shots.mjs` | Screenshot any scene by id: `node tools/qa/cloud-shots.mjs p3.fight:1.6,2.25` (needs `yarn dev`). |

## Known rough edges (fix list, in order)

1. **Real-GPU pass.** Lighting levels were tuned on software GL; some rooms may be too dark or
   too bright on the RTX 5050. Performance with the bigger scenes (the mountain: ~1,700 bodies;
   the clearing: 9,000 blades) is unmeasured; the tier ladder should thin them on phones (M7/M8).
2. **Figures are mannequins.** Bodies are the MakeHuman base with tube clothes; faces have no
   features. Read as silhouettes and shapes, not portraits. Next: proper MPFB outfits/hair
   (needs your laptop: `tools/blender/make_body.py`).
3. **The sigil's arms** (see above).
4. **POV hands** appear in the fight, the cut and the climb. The paper scene's pencil hand was
   cut (the IK didn't land in frame); the court dribble has no hand yet.
5. **Sound** is first-pass: beds for Chapters 02–05 still use the generic wind/drone curves in
   `src/audio/cues.ts`; one-shots are in. Your songs are slots only.
6. **On-screen words** are the ones already in `content/copy.ts` plus one for the hunger scene;
   margin notes and context cards exist only in Chapter 01.
7. **Transitions** between scenes in Chapters 02–05 are hidden cuts (veils), not the continuous
   physical moves the story spine describes (string → court line, etc.). Each could be upgraded.
8. **Crowds are simplified** (`simplify()` in `src/scenes/kit.ts`, vertex clustering at 2.5–4 cm):
   the mountain went from ~21 M to a few M vertices. If close-up bodies look lumpy on the real
   GPU, lower `cell` for the club/fight crowds; for phones the tier ladder should cut counts.
9. **Look track fix:** a scene's last look is now held to its end (`src/scenes/index.ts`). Before,
   a scene that opened on a black veil slowly darkened the whole scene before it.
10. **The cut's threads** read like stakes from the POV (they start just under the camera and
    recede to the horizon). Better: tilt the look lower and let them sag and fan out more.
11. **3D text gotcha:** troika (drei `<Text>`) downloads fallback fonts for any character missing
   from the given font (e.g. spaces in a Devanagari-only font) and the film hangs offline. Use
   only Latin text in `<Text>`; draw Devanagari/Gujarati on a canvas texture instead.
