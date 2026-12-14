# Guide 05 — How yoKi is built (learn from it)

A walkthrough of every technique in the project, with the file to open for each. Read it top to bottom once, then use it as a map. The code itself is commented at the top of each file and wherever something non-obvious happens.

## 1. The big idea: a film clock instead of pages

A normal scroll site moves DOM sections. yoKi has **one number, `film.t`** (film time in "units"). Everything (camera, lights, colour grade, sound, text) is a function of `t`.

- `src/content/film.ts` lists every scene with a `length` in units. Their sum is the whole film (~194 units).
- `src/engine/scroll.ts` turns the page's scroll position (smoothed by **Lenis**) into `film.target`. The page is just a tall empty div (`#scroll-track`) so the browser's native scrollbar, keyboard and touch all work.
- `src/engine/director.ts` damps `film.t` toward `film.target` every frame and works out the current scene and phase.

**Why:** scrubbing backward plays the film in reverse for free, deep links (`?t=12.5`) are trivial, and nothing depends on wall-clock timing except idle life (drips, breathing).

## 2. One camera, one take

- Each scene file exports a `SceneSpec` with **camera keys**: `{ u, pos, at, fov, tension, cut }`, where `u` is time inside the scene.
- `src/scenes/index.ts` stitches all scenes' keys into **one global track**.
- `src/engine/track.ts` interpolates it with **cubic Hermite / Catmull-Rom** curves:
  - `tension: 1` makes the camera come to rest on a key (a "hold");
  - `cut: true` starts a new segment, which is a hidden cut the scene must mask (flash, darkness).
- `src/gl/CameraRig.tsx` samples the track every frame, then adds the "living" layer: a damped glance toward your mouse, sub-centimetre breathing, and shake from `fx.shake`. It also widens the FOV on narrow screens so the authored 16:9 framing survives.

## 3. Why nothing stutters

- **All scenes are mounted at load.** `SceneRoot` only toggles `.visible`. No mounting or loading mid-film.
- **Shaders compile during the loader.** `Warmup` in `src/gl/Stage.tsx` makes everything visible for one frame, uploads every texture (`gl.initTexture`) and calls `gl.compileAsync`.
- **The light count never changes.** three.js recompiles every shader when the number of lights changes. So there's a fixed **pool of 12 "scene lights"** (`src/engine/fx.ts`) that scenes fill each frame, plus one hemisphere and one sun. The pool is read by our own shader code in `src/gl/materials/painted.ts`.
- **Adaptive resolution.** `src/engine/quality.ts` watches frame time and lowers the pixel ratio before you'd feel a drop.

### The light pool chooses its lights

Our painted shader loops over a **fixed 12 lights** (a changing count would recompile shaders mid-film). Scenes overlap during transitions (cave + chamber + gallery), so they may *push* up to 40 candidate lights per frame. `sceneLights.select()` (in `src/engine/fx.ts`) keeps the 12 that matter most: score = intensity × √radius, discounted by how far the light's sphere is from the camera. Before this, whichever scene pushed last silently lost its lights; that's why the studio first rendered dark.

## 4. The "painted" look

1. **Materials** (`src/gl/materials/painted.ts`): three's `MeshStandardMaterial`, extended with `onBeforeCompile` to add:
   - our light pool;
   - soft toon banding (`bands`);
   - a rim light;
   - a procedural surface-detail term (noise bump, crevice darkening, colour variation, all in world space, so no UVs are needed).
2. **Post stack** (`src/gl/PostFX.tsx` + `src/gl/post/effects.ts`), in order:

   | Pass | What it does |
   |---|---|
   | **FXAA + Sanitize** | Anti-alias, then zero any NaN/Inf pixel. One bad pixel would otherwise turn the whole frame black through bloom; that was the gallery bug, see §8. |
   | **Paint** | A rotated 4-sector **Kuwahara filter**: each pixel takes the average of whichever neighbouring quadrant is least noisy, which turns detail into brush-like patches. The rotation follows a noise field so the "strokes" vary. |
   | **Bloom** | Mipmap bloom from `postprocessing`. |
   | **Ink** | Edge detection on **depth** (silhouettes) and **luminance** (painted edges), with noise wobble so lines look hand-drawn. |
   | **Grade** | Exposure, ACES tone-map, contrast, saturation, lift, paper texture, vignette, the left-eye blood veil, white/black veils, invert, chromatic aberration and film grain. |
3. **Looks per scene:** the same `SceneSpec` carries `look` keys (exposure, paint strength, ink colour…). They're stitched into one **look track** (`src/content/looks.ts`), so the grade glides between scenes like a colourist's grade across a single shot.

## 5. Phase 01 effects, one by one

| Effect | How | File |
|---|---|---|
| Cave tunnel | A tube swept along a Catmull-Rom curve, each ring's vertices pushed by 3D Perlin noise (fbm). **Strata:** a sharpened sine of the height (`|sin|^6`) carves thin horizontal ledges into the walls only, like sandstone beds. **Floor:** the bottom third of each ring is blended flat, so the filament and the puddle lie *on* it. | `src/gl/parts/caveGeometry.ts` |
| Real stone on procedural rock | A CC0 photo-texture (ambientCG Rock061) **triplanar**-mapped: projected along X, Y and Z and blended by the surface normal, so a mesh with no UVs gets seamless texture. Light vertex colours only modulate it. Roughness comes from the texture, which is why it's matte, not shiny. | `src/gl/materials/painted.ts` |
| The cradle's swing | The camera keys alternate forward and back along an arc. Each frame the scene reads the camera's place on the arc, turns it into an angle (`asin`), and hangs the cloth, ropes and bells at that angle, so the eye and the cradle always agree. The bells ring when the angle passes zero. | `src/scenes/p1/Ghodiyu.tsx` |
| Cuts by blinking | Two black curves drawn straight on the screen close for an instant (`buildEyelids`). People change rooms while they are shut. The same lids hang half-closed in the night beat. | `src/gl/parts/homeProps.ts` |
| The old TV | One shader: the picture is squeezed to a line and opened again by dividing the picture's y by the opening; scanlines, a bulging tube, and a dot that stays when it is switched off. A scene light in front flickers with it, so it lights the room. | `homeProps.ts` `crtMaterial` |
| Hands that reach | Two-bone IK on top of any pose or mocap: `fig.reach('r', point)`. `fig.grip` closes the fingers, `fig.hold(object, 'r')` puts a thing in the fist. | `src/gl/parts/cast.ts` |
| The filament | A tube along a curve, with a shader that reveals it up to `uReveal` and puts a hot "head" at the tip. Scene lights follow the head, which is why the cave is lit by the line. | `src/gl/parts/Filament.tsx`, `src/scenes/p1/Ghodiyu.tsx` |
| Dust | Points that are only visible near scene lights (computed in the vertex shader), so dust exists only in beams. | `src/gl/parts/Dust.tsx` |
| Light-scan reveal of the portrait | A fragment shader shows the photo only left of `uScan`, with a bright bar at the scan line. | `src/scenes/p1/Frame.tsx` |
| Walking through the photograph (no cut) | The gallery was moved to sit *physically behind* the giant frame (every z in Gallery/House/Name shifted +129.6 m; the layout lives in `world.ts`). The chamber's dome is cut behind a quarried rock wall (`domeGeometry({ backCut })`), and that wall is four boxes around the frame's opening, so the opening is a real doorway. The print is a **scrim** shader: a flash behind it raises `uBack` (transmitted light: warm, see-through darks), then `uRoll` discards the fabric from the bottom up while a growing cylinder climbs to the top bar. The camera never cuts; it keeps walking. | `src/scenes/p1/Frame.tsx` |
| The studio around the frame | Softboxes, stands, lines of hung prints, polaroids, a director's chair and the model release, built from primitives in code. The paper props are **canvas composites of the generated photos**: contact sheets (a roll printed as a grid, grease-pencil circle on frame 14, rejects crossed), negatives (canvas `difference` with white inverts, `multiply` with orange gives the film base), polaroids with pen captions. Canvas text waits for the web fonts (`document.fonts.load`) or it would print in a fallback face. | `src/scenes/p1/Studio.tsx`, `src/gl/parts/studioProps.ts` |
| A room that reads as a room | `roomKit.ts` builds the joints that make walls look enclosed: wainscot panels with 2 cm gaps, chair rail, baseboard, picture rail, a stepped cornice, pilasters every 6 m, a coffered ceiling with skylight panes and a doorway with casing. Every piece of one material is merged into a single mesh (~7 draw calls per room). Moonlight is the global shadow-casting sun; only the jutting trim casts shadows, which is why the beams stripe the parquet. | `src/gl/parts/roomKit.ts`, `src/scenes/p1/Gallery.tsx` |
| Flash-lit gallery | Each flash is an exponential envelope `exp(-(u - at) * 7.5)` on a scene light. Because it's a function of `u` (not a timer), it plays the same backward. | `src/scenes/p1/Gallery.tsx` |
| The almirah (physics without an engine) | A glass-fronted teak cabinet built from boxes and lathe cups. Every swinging thing is a **damped spring** integrated each frame: `v += (−k·a − c·v + impulse)·dt; a += v·dt`. Medals are pendulums on two axes, trophies wobble, certificates rock, the glass rattles. Impulses come from the camera flash aimed at it (`cabinetKick`) and from footfalls while you walk within 9 m. | `src/scenes/p1/Cabinet.tsx` |
| Photographers and developing prints | Each photo hangs as a blank white print (a lit overlay plane) that fades as its flash goes off, so it "develops". The flash light now comes from a photographer across the hall: a canvas-drawn profile cut-out that turns to face you (Y-axis `lookAt`), mirrors itself to aim at its target, and is drawn after its additive flash burst so it reads black against its own light. | `src/scenes/p1/Gallery.tsx` |
| The eyes (v2) | ~240 instanced **flat quads lying on the wall/ceiling**, not floating spheres. One fragment shader paints a skin socket that fades into the plaster (alpha), the lids, and one of five styles chosen per eye (`aInfo.x`): realistic (veins, fibrous iris, lashes), anime (gradient iris, two hard highlights, lash flick), graphite sketch, camera lens (hexagonal aperture pupil) and CCTV dome (blinking red light). **Pupils track you:** the vertex shader measures the direction to the camera in the quad's own X/Y axes and shifts the iris, plus per-eye saccades. `aShow` swells the socket out of the wall on first opening; `aOpen` adds blinks. They open in five waves; a few weep blood. Placement avoids frames, pilasters, the rail, the doorway and the ceiling beams. | `src/gl/parts/eyes.ts`, `Gallery.tsx` |
| Shadow theatre on frosted glass | No 3D figures: the silhouettes are **signed-distance functions** (capsules) drawn in the pane's shader and blurred by distance, like shadows on frosted glass. The plate and shards are SDFs too. | `src/scenes/p1/House.tsx` |
| Words through the glass | The argument is drawn into each frosted pane's shadow: Gujarati lines rendered into a blurred canvas (Noto Serif Gujarati, OFL; canvas waits for `document.fonts.load`), sampled in the pane shader and added to the silhouettes' shadow term, timed with the shouts. The same lines run as subtitles with English translations (statements now support `script: 'gujarati'` and `tr`). | `src/scenes/p1/House.tsx`, `src/content/copy.ts` |
| The child's hand and the brother's | The real MPFB arms (P1-01): `useArm('child')` (kada on, as at every age) and `useArm('baby', { kada: false })`. The child's fingertip is placed with `solveTip` inside the frame, within a 9-year-old's reach. The baby's shoulder hangs below that fingertip at 80 % of its own measured arm length (`lengths.upper + lengths.fore`), so it always reaches. | `House.tsx`, `src/gl/parts/arm.ts` |
| Height marks | Drawn into a 2D canvas (pencil lines and handwriting font), used as a texture. | `House.tsx` |
| Writing `yoKi` on the steamed mirror | The wordmark's SVG paths are sampled into 2D points. A 2D canvas ("wipe mask") is redrawn with the strokes up to the current progress, plus drips. The mirror shader shows the sharp reflection where the mask is white and a milky, blurred one (a lower mipmap level via texture bias) elsewhere. The fingertip is pinned to the stroke head. | `src/scenes/p1/Name.tsx` |
| Camera "holds" | A key with `tension: 1` has zero velocity, so the camera truly stops. Without it, Hermite curves **overshoot** (the old name-scene bug: the camera drifted toward the glass and back). Every arrival should be `tension: 1`. | `src/engine/track.ts` |
| Infographic layer | Three DOM/SVG components updated after each frame (no React re-renders). **Age ruler:** a 0–15 hairline whose bracket glides (exponential damping) to each scene's years. **Margin notes:** handwritten first-person lines that "write in" with a left→right `clip-path`. **Charts:** SVG bars/line/web, drawn by scroll, so `stroke-dashoffset` (with `pathLength=1`) and bar heights follow film time and un-draw backwards. All words and numbers live in `src/content/info.ts`. | `src/ui/info/Info.tsx` |
| Text and annotations | DOM, not WebGL. Each annotation is pinned to a named 3D point (`setAnchor`) and projected to the screen every frame. | `src/ui/Overlays.tsx`, `src/engine/anchors.ts` |
| Entry transition | On click, CSS scales the sigil ×18 around its left eye (`transform-origin`) while `film.intro` runs 0→1 in 3 s. `CameraRig` offsets the camera back and up by `(1 − ease(intro))` and adds a black veil, so the 3D cave glides in behind the zoom. Scroll only unlocks at the end. | `src/ui/Loader.tsx`, `src/styles/app.css`, `src/gl/CameraRig.tsx` |
| Sigil | SVG paths with `pathLength=1`, so "draw 0→1" is just `stroke-dashoffset`. Glow is a duplicated, blurred layer. | `src/ui/sigil/` |
| Sound | Everything is synthesised once at entry into buffers (Karplus-Strong plucks, filtered noise winds, impulse-response reverb), then played by scroll position. | `src/audio/synth.ts`, `src/audio/engine.ts`, `src/audio/cues.ts` |

## 5b. Real people as shadows (the house, 2026-12-09)

The house used to draw its people with signed-distance "capsules" in a shader: quick, but they looked like stick figures. Now the shadows come from real bodies.

- **The bodies.** `public/models/yoki-body.glb` is a rigged MakeHuman body (CC0) made by `tools/blender/make_body.py`. `gl/parts/figure.ts` clones it per character and changes only a few things: overall scale (the child is 0.74, the toddler 0.5), a bigger head for children, and for the mother a sari (one tapered tube per thigh and shin, so the cloth follows her when she sits) and a hair bun.
- **Aim posing.** A pose is not a list of angles. It is a list of *directions*: "the right upper arm points forward", "the shin points down and a little back". Each frame every bone is reset to rest, then, from the hips outward, each bone is turned the shortest way from where it points now to where the pose says. Because only directions are compared, it never matters how the exporter rolled the bones. Two poses blend by mixing their directions, so `poseAt()` can ease between keys on the scroll. Last, the figure is "grounded": its lowest point (toes, heels or seat) is put on the floor, so a slide down a wall stays on the floor by itself.
- **The shadow.** Behind each pane stands a lamp, 5 m deep. Every frame the room is rendered *from the lamp* into a small 512×512 texture: bodies white, and in the green channel how far each body is from the glass. When the pane is drawn, every point of the glass asks: "seen from the lamp, is a body between us?" (it projects itself with the lamp camera's matrix and reads the texture). That is exactly the geometry of a real shadow, so a hand thrown toward the glass grows and sharpens as it approaches.
- **Frosted blur.** Frosted glass blurs what is far from it more than what touches it. The texture has mipmaps (smaller, blurrier copies). The shader first reads a very blurry copy to learn how far the nearby body is, then reads 9 samples from a sharper or blurrier copy to match.
- **Cost.** Four small renders a frame, only while the house is on screen; the programs are compiled during the loader, so nothing stutters when you arrive.
- **See it alone:** `/?lab=fig` (and `&who=mother`, `child`, `toddler`) shows every pose in profile as black shapes.

## 5c. Hands that look human, and rooms that look lived in (2026-12-09, evening)

**Skin.** The arms were one smooth colour, so they read as plastic. Real skin varies: pale glossy nails, redder fingertips and knuckles, lighter palms, darker creases, pores, and light that scatters under the surface. `tools/models/skin_maps.py` works out those regions from the skeleton (where each finger's last bone is, which side is the back of the hand) and the mesh (how concave each point is), and stores them in the model as vertex colours. `src/gl/materials/skin.ts` turns them into colour, gloss and a pore bump, and adds a red glow just past the edge of every shadow (subsurface scattering, faked cheaply). Pores are computed from each vertex's rest position, so they move with the skin.

**Props.** `tools/blender/props_p1.py` builds the flat's furniture in Blender from code (bevelled edges, lathed bowls and buckets, subdivided cloth) and exports one GLB. `src/gl/parts/propKit.tsx` clones a prop by name and swaps its materials for ours by name, so the light pool, wood grain and grading apply. The corridor got walls everywhere, a ceiling, skirting, tube lights (one flickering), doors, the almirah, a shoe rack, switchboards, a calendar, a clock, a garlanded photo and a shrine with a breathing diya; the bathroom got a real basin and tap, a shelf, the geyser, a towel, the bucket and mug.

**Grim, not black.** Every scene's ambient floor was raised (`env.hemiSky`/`hemiGround` in `src/engine/fx.ts`), the house got a little warm shadow lift and lighter fog, and the tube lights give a cold fill. Shadows stay deep; nothing drops to pure black.

## 6. Making images locally (no money, no cloud)

- `tools/imagegen/` runs **RealVisXL V5.0** (a Stable Diffusion XL model) with Hugging Face `diffusers` on your RTX 5050.
- `setup.sh` creates a private Python 3.12 + CUDA PyTorch environment with `uv` and downloads the model (~13 GB, once).
- Prompts are JSON (`tools/imagegen/prompts/p1.json`). Run `tools/imagegen/run.sh tools/imagegen/prompts/p1.json`. Each image takes ~40 s and is written to `public/images/<name>.webp`, and `public/CREDITS.md` gets a line with the prompt, seed and licence.
- `enable_model_cpu_offload()` keeps the 8 GB card from running out of memory by moving model parts to the GPU only when needed.

## 7. Seeing what you built (visual QA)

- `yarn shots 2,9.5,17.6` uses **Playwright** to open the site in Chromium on your NVIDIA GPU (`--use-angle=gl` + PRIME env vars), click enter, seek to each film time, and save PNGs to `tools/qa/out/`. It prints the renderer and fps.
- `?debug` shows frame time, quality tier, film time and the scene id.
- `?scene=p1.gallery` or `?t=17.6` jumps anywhere.

## 8. A real bug, start to finish (learn the method)

- **Symptom:** the gallery rendered pure black, even at flash peaks.
- **Bisect:**
  1. Hiding all meshes made the frame white (veil), so the meshes were involved.
  2. Disabling the paint+bloom pass fixed it.
  3. Hiding mesh groups one at a time pointed to the eye shader.
- **Cause:** `atan(p.y, p.x)` at the exact centre of the eye sphere gave NaN on this driver. **Bloom blurs the NaN across the whole image**, so one pixel blacked the frame.
- **Fixes:**
  - guard the math (`atan(y, x + 1e-4)`);
  - add a **Sanitize** pass that zeroes NaN before bloom;
  - drop MSAA on half-float targets in favour of FXAA, which was flaky on this driver too.

The probe scripts are kept in `tools/qa/nan*.mjs`.

## 8b. Another real bug: the chamber that "popped"

- **Symptom:** walking out of the cave, the frame and chamber appeared all at once.
- **Cause:** the tunnel ends *inside* the chamber's dome, but the dome was a closed, double-sided shell. From inside the tunnel you were looking at the dome's outside, a black wall, until the camera crossed it.
- **Fix:** `domeGeometry({ mouth })` skips the triangles facing the tunnel (`src/gl/parts/caveGeometry.ts`). The frame's lights now also fade in on `u` instead of switching on at the scene's visibility margin.
- **Method:** `tools/qa/peek.mjs <t> <exposure>` screenshots a moment with forced exposure. If even +3 EV shows nothing, something is *occluding*, not under-lit.

## 8c. A third bug: the filament that turned into dashes

- **Symptom:** walking down the cave, the line of light broke into dashes.
- **Cause:** the tunnel's floor vertices were only clamped from *below*. Noise displacement could push floor bumps up to 30 cm above the filament (which lies at 7.5 cm), hiding pieces of it.
- **Fix:** blend the bottom third of each ring to a flat height (`caveGeometry.ts`). Rule: anything that lies on a surface needs that surface to be predictable.

## 9. Blender (headless, from scripts)

Blender runs **without its window** (`blender -b -P script.py -- args`). The full explanation, setup and every command are in **`tools/blender/README.md`**; the scripts themselves are commented step by step (start with `tools/blender/make_body.py`). In short, MakeHuman (MPFB2, CC0) builds a body from a JSON preset, fits a 53-bone skeleton, and exports `.glb`, and three.js poses the fingers by bone name. If you want to try Blender by hand, start with `docs/guides/02-blender-from-zero.md`.

## Night build (2026-12-09): how Chapters 02–05 were made

- **One toolkit for every chapter** (`src/scenes/kit.ts`). Each chapter lives in its own region
  of the world (`O2…O5`), so scenes never overlap. Scenes push lights into the fixed pool with
  `light(x, y, z, radius, '#hex', intensity)` and set the ambient with `hemi()` and the one
  shadow-casting sun with `sun()`.
- **Baked crowds.** Posing a skinned body every frame is expensive. `bakeFigure` runs the
  skinning once on the CPU (`SkinnedMesh.applyBoneTransform` per vertex) and stores the posed
  shape as a plain mesh; `instanced()` then draws hundreds of copies in one draw call. That is
  how the club crowd (3 × 70), the phones (11) and the mountain of the dead (~1,700) are drawn.
  The club's strobe shows a different baked crowd each flash — real time-slices.
- **Live bodies** (`buildFigure`) are kept for the few people who move: Dharmesh, the man in
  the white shirt, Sukki, Her, the king. They can now wear a top, trousers, a dress and hair
  (plain meshes parented to bones, like the mother's sari).
- **POV hands** (`src/scenes/pov.ts`). The arm rig's IK works in world space; `povPlace` converts
  camera-local targets (x right, y up, −z forward) every frame, so the hand stays in frame while
  the camera moves. A punch is `mixArgs(GUARD, PUNCH, k)`.
- **Everything is a function of scene time u.** Blood drops, phone throws, glass, sparks,
  thread whips: positions are computed from (u − eventTime), never simulated, so scrolling back
  replays them exactly. One-shot sounds fire only when u crosses a point going forward.
- **Exit veils must be gated.** A scene keeps running in the margins before and after it (so it
  can fade in). Any `fx.flash`/`fx.black` at the end of a scene is multiplied by
  `within(u, r.length)`, or it would bleed white/black into the next scene.
- **Wind in the grass** (clearing): 9,000 blades in one InstancedMesh with a tiny vertex shader
  that bends each blade by a travelling sine, strongest at the tip. No CPU cost per frame.
- **Falling ash** (the mountain): a points cloud whose y is `mod(y − time·speed, 40)` in the
  vertex shader, so it falls forever without updating any buffer.
- **The music** (`src/audio/music.ts`): `<audio>` elements routed into the engine's master gain,
  started/faded when film time enters/leaves each window.
- **Gotcha:** drei `<Text>` (troika) fetches fallback fonts from the internet for characters
  the given font lacks; Devanagari-only fonts lack the space character, so the film hung
  offline. Non-Latin words are drawn on canvas textures instead.

## v2 motion pass (2026-12-10): how people and the camera came alive

**Motion capture without retargeting pain.** Our bodies are posed by *directions* ("this bone
points that way"), not by joint angles. So a motion-capture file (BVH) only has to be turned into
directions: run its skeleton forward frame by frame, measure where each bone points relative to
the way the person faces, and keep that. Proportions and bone rolls stop mattering.
`tools/mocap/bvh_to_clip.py` does it for 43 CMU takes; three extra "facing" vectors (hips, chest,
face) carry the twist a direction can't (shoulders turning in a punch, a head turning).

**Layers, like a game character.** `src/gl/motion/animator.ts`: a base act (a clip or a hand
pose, crossfaded), an optional upper-body layer (a laugh over sitting), breathing and a slow
drift so nobody freezes, look-at (the head turns toward a point within human limits, the chest
takes a third), and last, a spring on every bone. Springs are what make it fluid: core bones are
stiff, hands loose, the head steady, so the arms trail the body and settle (follow-through). A
blow is a *kick*: velocity added to a spring, which snaps and recovers.

**Clocks.** Loops (idles, dances) run on the wall clock, so people stay alive while you rest on
the scroll. Story beats run on scroll time, so scrolling back plays them backwards. Walks run on
*distance*: clip time = metres covered ÷ the speed the clip was captured at, so feet don't slide.

**The camera as eyes.** `src/gl/CameraRig.tsx` springs toward the authored path. A spring alone
would lag behind a moving target (half-life ÷ ln 2 seconds), so it aims ahead by the path's own
velocity: corners get rounded, nothing drags. On top: the aim leads into the direction of travel,
the head banks into turns, footsteps when moving at walking speed and eye height, a breath, and
handheld rotation noise (three sines at odd ratios: smooth, never repeating). Each camera key
can set `hand` (0 = floating, 1 = his eyes, 2 = rattled).

## Chapter 01 finish (2026-12-10): the living sigil, the kada threshold, the sound pass

**A portrait that breathes (P1-03, `src/ui/sigil/idle.ts`).** Three slow layers on the loader's
sigil. *Breath*: the whole drawing scales 0.5% from the base of the bust every 4.6 s, so the
shoulders move and the head barely does. *The moustache*: each tip lifts and curls, one side at a
time. *The blink*: the upper lids drop onto the lower lid for about 0.2 s every 3.5–7 s, sometimes
twice. All three are **path morphs**: an SVG path is text with numbers in it; if two versions have
the same commands in the same order, you can blend every number (`morph.ts`). Version B is
computed from the drawing itself (each moustache point rotates about the corner of the mouth,
more the further out it is; each lid point is pulled down to the lower lid's height), and the eye
strokes are found by *where they are*, not by index, so a regenerated sigil keeps blinking. The
idle stops when you click, so the eye you fall into is never half shut. Bench: `/?lab=sigil`
(freeze with `&blink=1`, `&twirlL=1`, `&twirlR=1`; light the kada with `&sheen=0.5`).

**The kada threshold (P1-15, `src/ui/Overlays.tsx`).** Tighter: the figure traces in the first
quarter, the kada ignites, then a **steel sheen** crosses it: a gradient stroke (clear → white →
clear) drawn over the bangle, whose gradient line slides along the kada's diagonal, so only a
narrow glint moves. A soft radial halo is the light the steel throws. Then the **handover**:
instead of blurring away into black, paper comes up over the screen, the light lines turn to
graphite (a CSS `grayscale` + `brightness` filter on the drawing), the figure un-draws, and one
graphite line runs from the bust down off the bottom of the screen. Chapter 02 opens on a white
veil over the paper world, where its own pencil line runs ahead: the same line, continued.

**The sound pass (P1-16, `src/audio/synth.ts`).** Still all procedural. The cave has its own bed
(rumble pushed through three narrow resonances, the cave's "room modes", each swelling on its own
cycle) and darkens under the house and the throne paintings. Each painting gives a dry rustle as
the torchlight finds it. Every photographer has their own camera body (shutter pitch, the gap
between the two curtain clicks, a mirror slap). A flash at the almirah rattles its glass and
clinks three medals. Each wave of eyes plays a three-note motif a semitone apart, a step higher
per wave. Behind the glass his lines are shouts and hers are pleas (higher, softer, falling). The
bathroom hisses with steam. The kada's ignition rings a struck steel chime: partials at 1, 2.76,
5.40 and 8.93 times the fundamental (the modes of a free metal ring), each doubled and detuned a
hair so it shimmers as it fades.

## Chapter 02: the dance (2026-12-11)

**Whole-body takes.** Ordinary clips keep the pelvis upright and only plant the feet. Dance takes are
marked `full`: the body may turn upside down, and hands, knees, elbows, shoulders or the head can
carry it. `figure.ts` drops the lowest of those points onto the floor, so a freeze really stands on
its hand.

**On the beat.** The converter estimates each take's tempo from its foot plants, stretches it to
120 BPM, and starts it on a plant. `audio.beatClock()` says how far into the loop the speakers are;
the dancers read that clock, not the scroll, so steps land on the music even while you stop. Only the
freeze that breaks is tied to the scroll.

**The mirror is not a reflection.** The dancer is solved on our side of the glass, then one matrix
flips the whole group through the mirror plane (z becomes -z). No second render, and left stays
left as in a real mirror. Our camera follows a third of the head's sway.

**Contact shadows** (`src/gl/parts/contact.ts`). The small lamps cast no shadows, so every foot, hand
and hip gets a soft dark disc that fades with height. One instanced draw for everyone.

**Touching far things** (`touchFar` in `src/scenes/pov.ts`). His pencil seems to draw a line 2.4 m away
and his finger to pluck a string at his feet. Neither reaches: the fingertip is placed on the line of
sight from the eye to the far point, about 45 cm out, so on screen they meet. It is the trick of
"holding" the moon between two fingers.

**The graphite drawings** (`tools/portraits`). The cast are photographed on green in the lab, then a
script lays tone down as pencil: noise smeared along three directions, each joining in only where the
tone is dark enough, plus redrawn contours, paper tooth, and a fade to unfinished at the edges.

## Chapter 03: the street, the turf war, the ward (2026-12-11)

**A set from parts** (`src/gl/parts/setkit.ts`). Builders put boxes, cylinders and bars into a set by
material; `build()` merges each material's pieces into one mesh. A whole street is a few dozen draw calls.

**Real bikes from parts** (`src/gl/parts/bikes.ts`, 2026-12-14). The Hunter 350, the street commuter and
the Activa are built to their spec-sheet sizes (wheelbase, rake, wheel sizes). Tanks are lathed (a
profile spun round), seats, panels and the scooter's shell are side profiles rounded by a spline and
extruded, frames and exhausts are tubes along curves, wire wheels have 36 laced spokes. The front end is
drawn in a tilted "steering frame", so turning the bars turns the wheel too, and a parked bike rolls onto
its side stand. See them all at `/?lab=bike` (`&cam=side|three|front|back|top`, `&lean=0.13&steer=0.3`).

**Crowds of real people** (`src/scenes/crowd.ts`). A cast figure is posed once and baked into one plain
mesh with its clothes as vertex colours (`bakeCast`). Hundreds of copies are then one instanced draw.
The club's strobe shows a different baked pose on each flash, which reads as dancing.

**One take, scripted by lists** (`src/scenes/p3/Fight.tsx`). Every person has waypoints (where they are
at each u) and acts (which capture or pose). Running feet are locked to the distance covered, and blows
are a list of [u, who] that kick a spring in the victim's neck and chest. All of it is a function of the
scroll, so the fight plays backwards when you scroll up.

**Faces through latex** (`src/gl/parts/membrane.ts`). Each face is a real cast head: its skin is posed on
the CPU and drawn into a small grid of heights, like a tiny depth camera made in code. A fine patch of the
wall is pushed out by that grid, with a soft stretched margin, and its UVs are cut from the wall's so the
writing runs over the face without a seam.
