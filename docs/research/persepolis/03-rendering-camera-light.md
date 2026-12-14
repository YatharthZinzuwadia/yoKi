# A2: Persepolis Reimagined, the WebGL / rendering / camera / shaders / transitions / performance layer

> Deep-dive 03 (rendering, camera, light, shaders, transitions, performance engineering) of the Persepolis Reimagined teardown (2026-12-14). Start with the summary: [persepolis-getty-analysis.md](../persepolis-getty-analysis.md).
> Paths such as `data/…`, `scripts/…`, `beautified-…/` and `seq/…` point into the research workspace, which is kept in the project files under `Claude outputs/persepolis-recon/` (not in this repo). Screenshots named `NNN-…` are frames of the desktop walkthrough; a curated set is in [`shots/desktop/`](shots/desktop/), the full 140-frame set is in the project files.

Source: the mirror of persepolis.getty.edu, build `version/1654001264885` (desktop capture). I beautified the bundles with js-beautify 1.15.1 into `beautified-A2/`. **Unless a reference names another file, "line N" means a line of `beautified-A2/app.js`.** I read the code statically and executed none of the mirror's JS. Scene-JSON numbers come from my Python extractors in `scripts/A2/` (all run with `python3 -I`). Shader text is paraphrased and the pseudo-code is mine; identifiers and constants are quoted as they appear. Anything I reasoned out rather than read directly is marked *(inference)*.

---

## 0. The short version (what matters for yoKi)

1. **It is not three.js.** It is a hand-written Media.Monks WebGL1/WebGL2 engine, about 21.6k lines inside webpack module 859 (lines 1623 to 23212), with Unity-style classes (Transform, MeshRenderer, UnityMaterial, UnityAnimator, a Timeline clip). The rooms were authored in **Unity** and exported as custom JSON, with one baked **4096² lightmap per room**.
2. **The look is almost entirely baked.** The scene shader is unlit: albedo × lightmap, multiplied in gamma space. There are no realtime lights, no shadows and no tone mapping. The last post pass squares the signal, so the net transfer is display ≈ (albedo_sRGB × lightmap)^0.909. Because the lightmaps are stored square-root encoded, this is close to a correct "linear multiply, then gamma 2.2" pipeline with a slight lift on albedo *(inference, worked out in §4)*. The grade on top is small: a 25% S-curve, ×1.3 brightness, a heavy radial vignette (corners about ×0.3), grain 0.075, and bloom keyed per shot.
3. **The camera is a baked Unity Timeline clip.** One `Main Camera` transform per room, sampled at 60 Hz, keyframe-reduced, linearly interpolated. Scroll position maps to timeline time through piecewise-linear segments with **flat holds** where hotspots open. The camera never rubber-bands or springs; any smoothness comes from the authored curves plus smooth-scrollbar damping 0.1.
4. **Scroll budget:** a room is `scrollHeight × 0.7` screen-heights long (3.85 to 16.1 screens). One screen of scroll moves the camera **6 to 24 m** and **3.1 to 5.3 timeline seconds**.
5. **Look-around is a separate layer.** Drag works 1:1 like grabbing the world (a full-screen drag turns one FOV), with a 0.5 s linear inertia tail. Mouse movement without a press drifts the view slowly toward the cursor (about 0.17 rad per full-screen sweep). Pitch is clamped to −0.25…+1.0 rad and yaw is unlimited. **The offset decays only while you scroll**, in proportion to the timeline seconds scrolled (about 63% per timeline-second), never on a timer.
6. **The FOV is not authored.** Every frame, vertical FOV = `atan(3/aspect)`: 59.4° vertical / 90.7° horizontal on 16:9 (roughly an 18 mm lens), 81°/43° on a phone. Hotspot framing uses **lens shift** (an off-axis frustum), never FOV or position changes.
7. **Transitions.** A pre-rendered **fog video** (2.10 s in, 3.83 s out) masks a white haze over the frame. Inside the shader, an **exponential distance fog toward grey 0.8** covers the first and last 2 timeline seconds of each room. The **intro is a green-screen-keyed MP4** scrubbed by scroll; in its last second a wall drops out of frame and the green key reveals the live 3D Gate scene underneath.
8. **Performance:** static batching (merged per material, with lightmap UVs baked in), WebGL2 instancing, per-frame AABB frustum culling, per-room texture unload lists, prefetch of the next room as `Image`s, half-res textures and 2k lightmaps for mobile or Safari, 4× MSAA only on desktop non-Safari WebGL2. Weak spots: DPR is uncapped, there is no context-loss handling, and the rAF loop never stops.
9. **`github.com/Manal-Jaber/persepolis-duplicate` is an unmodified `react-three-next` starter** with the mirror's assets copied into `public/`. It loads none of them, so the only thing to reuse is the assets as test fixtures. §13 gives an R3F/three r186 recipe in its place.

---

## 1. Engine, bundling and architecture

**Bundling.** Webpack 4. `app.js` holds 216 modules (Vue app, configs, GLSL strings, engine). `vendors.js` holds 644 (Vue 2.6, vue-router 3.4.3, Vuex, GSAP 3.9.1 with CustomEase/CustomWiggle/SplitText, smooth-scrollbar 8.x, core-js 3.21, dat.gui, Bowser 1.x, `@mediamonks/image-effect-renderer`). `6.js` is only the zh-CN locale JSON. Module maps: `scripts/A2/app-modmap.tsv`, `vendors-modmap.tsv`; top-level declarations of module 859: `scripts/A2/app-859-decls.tsv` (711 entries).

**No three.js anywhere.** `REVISION`, `WebGLRenderer`, `PerspectiveCamera`, `ShaderMaterial`, `onBeforeCompile` and `EffectComposer` all return 0 hits. The engine's code style (Unity-flavoured names, `_Underscore` uniforms, `Ka.instance` singletons) matches Media.Monks' in-house stack *(inference)*.

| Layer | Class (minified) | Line | Responsibility |
|---|---|---|---|
| Vue facade | `Vr` | 14792 | `$webgl` plugin (registered as `webglManager`, 18255): `init(el, debug, webp, avif)`, `load`, `play/pause`, `loadAndPlayScene`, `preloadScene`, `normalizedProgress`, `setIntroVideo`, `setMapImage`, `getObjectScreenPosition`, `setCameraDragRotateAmount/HoverRotateAmount`, `setOverlayColor`, `setScreenShift`, overview API, `transitionOut/In` (promises), `setInscriptionProgress`, `setFogProgress`, `addStats` (never called) |
| Application | `Ur` WebGLApplication | 14491–14696 | Owns the renderer, both cameras, the MSAA render texture, bloom, sky, torches, dust, overview, map, video transition, intro video and preloader. Runs `drawLoop` (14535). Buffers scene loads requested mid-frame |
| Scene manager | `sr` | 13101 | Load/unload rooms, shared **texture pool** and **material pool** keyed by name, per-room unload lists, `downloadSceneAssets` prefetch, half-res decision, floor-reflection hookup, `_FogProgress` broadcast |
| Room base | `jn` | 12669 | URL scheme, lightmap, root `rotateY(π)`, timeline duration, torch discovery, highlighted items, visibility sets, keyframe-driven material uniforms, LOD, `normalizedAnimationProgress` |
| Rooms | `Wn` Gate 12768, `qn` Apadana 12940, `Kn` Hall 12965, `Qn` Xerxes 12977, `Jn` Treasury 12983, `tr` SE Palace 12992, `wr` Overview 14142 | | Per-room unload lists; Apadana's bull↔lion capital swap (0.5 s delay, 1 s quadInOut spin of 2π) |
| Unity import | `Fn` parser 11821, `zn` UnityScene 12432, `$n` MeshUtils 11947 | | Parse JSON, merge static meshes, build instance batches, frustum-cull, draw opaque then transparent |
| Renderers | `Vn` MeshRenderer 12407, `kn` batch 12399, `Un` instance buffers 12358 | | Per-object or instanced draws (instance attr 3 = lightmap scale/offset, attrs 4–7 = model matrix) |
| Materials/shaders | `Fa` 8580, `Ha` 8937, `Dn` UnityMaterial 11740, `Bn` 11806, `za` Shader 8779, `Wa` 9098 | | Blend modes, culling, uniforms, shader loading with `#include` and `#define` injection |
| GL core | `en` 9463, `sn` WebGL1 9626, `fn` WebGL2 10253, `an`/`on` textures 9710/9978, `cn` RenderTexture 10085, `Ga` state cache 8947, `Xa` extensions 8997, `ja` loader cache 9021 | | Context, blits (one oversized triangle), FBOs with MSAA resolve |
| Math | `Pa` Vec2 8420, `ga` Vec3 7591, `Ia` Vec4 8182, `vn` Mat3 10388, `_n` Quat 10569, `An` Mat4 10830, `Tn` Transform 11299 | | |
| Animation | `gn` UnityAnimator 10340, `In` track 11589, `Mn` 11628, `Cn` skinning 11669, `Pn` clip 11709, `Zn` Tween 12905, `Yn` easings 12783 | | Keyframe tracks are **LINEAR** with a cached index. Rotation channels are lerped per component, then normalized |
| Cameras | `or` 13374, `nr` Projection 13242, `ar` Frustum 13209, **`dr` AnimationCamera 13565**, `xr` OverviewCamera 14091, `cr` debug free cam 13490, `lr` drag constants 13423, `hr` Gyroscope 13530 | | §9 |
| Effects | `vr` Bloom + grade 13796, `Sr` reflections 14198, `Fr` Sky 14476, `Ar` torches 13869, `Ir` dust 14229, `Or` line highlighter 14183, **`Cr` VideoTransition 14305**, `Lr` PreloaderEffect 14336, `Pr` IntroVideo 14356, `$r` Map 14490, `Rr` overview picking 14015 | | §5–§10 |
| Infra | `Ja` mouse/touch 9369, `Ka` time 9346, `wa` canvas 8102, `Oa` preloader queue 8135, `da` logger 7505, `Ea`/`xa` dat.gui 7912/8024, `ur` RGBE loader 13652, `pr` HDR→LDR baker 13763 | | |

The GL side has no "hotspot manager" or "transition manager" class. Hotspots are Unity transforms (`Hotspot*`) projected on request, and Vue components own their DOM and behaviour. Transitions are `Cr` plus Vue promise chains. The room configs (scroll lengths, camera segments, hotspot windows) are one big Vue-side object `zr` (14924–16261), exported as `scripts/A2/zr-full.json`.

---

## 2. Renderer settings

| Setting | Value | Where |
|---|---|---|
| API | WebGL2 if available, else WebGL1 (+ `OES_vertex_array_object`, `#define WEBGL1`) | `Ur` ctor, `sn` 9626, `fn` 10253 |
| Context attrs | `alpha:false, stencil:true, premultipliedAlpha:false, antialias:false, preserveDrawingBuffer:false (= !autoClear), powerPreference:"high-performance", xrCompatible:false` | `Ur` ctor → `en` 9463 |
| AA | No default-framebuffer AA. Scene renders into an RGBA8 FBO with **4× MSAA renderbuffer** when WebGL2 && !mobile && !safari, resolved by blit each frame | `cn` 10085, `Ur` ctor |
| Pixel ratio | `window.devicePixelRatio`, **uncapped**, read once | `wa` 8102 |
| Canvas sizing | `getBoundingClientRect()` every frame; on change it resizes the buffer and dispatches `resize` | `wa` 8102 |
| Clear colour | `#252525` (overview: environment colour 0.8, 0.75, 0.7) | `Ur` ctor, drawLoop |
| Output encoding / colour space | None. Textures are uploaded as RGB8/RGBA8 with `UNPACK_COLORSPACE_CONVERSION_WEBGL = NONE` and no sRGB formats. Gamma is handled by hand (§4) | `on` 9978 |
| Tone mapping / exposure | None. "Brightness" 1.3 and "Contrast" 0.25 in the final pass | 13830–13832 |
| Physically-correct lights | n/a (no lights) | |
| Shadows | None (baked) | |
| Sort | No per-frame sort. Order is fixed: opaque (merged/instanced) → inscription highlighter → sky → torches → transparent → special SE-Palace transparent → dust → "solo" overlay | `Ur.drawScene` |
| Transparency | Depth pre-pass (colour mask off) then a colour pass with `depthFunc EQUAL`, so blended layers never double up | `zn.drawTransparent` |
| Culling | Back faces. Flipped per renderer when det(world) < 0; flipped during the reflection pass | `Bn` 11806, `Vn` 12407 |
| autoClear | true | `Ur` |
| Log depth | No. Near/far are 0.2/500 for rooms and 10/10000 for the overview | `dr`, `xr` |
| Extensions | anisotropic (clamped to max, materials ask for 8), VAO, uint indices, `EXT_shader_texture_lod` (WebGL1 path for rough reflections), standard derivatives; float textures only in debug | `Xa` 8997 |
| Context loss | **Not handled** (no `webglcontextlost` listener) | whole bundle |

Machine-readable: `data/A2-renderer-config.json`.

---

## 3. Scene format and loading

### 3.1 Files and URLs (`jn` 12669, `sr` 13101, `ha` 7479)
- Scene: `static/webgl/scenes/<Id>/<Id>.json` (Ids: GateOfAllNations, Apadana, PalaceOfXerxes, SouthEasternPalace, RoyalTreasury, HallOf100Columns, Overview).
- Lightmap: `scenes/<Id>/LightMap.webp` (4096², RGB), or `LightMap2k` when `halfRes`.
- Albedo/detail/normal textures: one **shared folder** `scenes/full/<name>.webp`, or `scenes/half/` when `halfRes`. `halfRes = mobile || safari` (Bowser UA flags; tablets are not "mobile").
- Extension: `.webp` if the data-URI probe succeeds, otherwise `.png`/`.jpg` (`ha.getFileName`). AVIF is probed but not used for scenes.

| Room | JSON bytes | Lightmap (webp, 4096² RGB) | Timeline |
|---|---|---|---|
| GateOfAllNations | 8,357,137 | 2,618,626 | 61.13 s |
| Apadana | 10,100,968 | 3,425,546 | 63.77 s |
| PalaceOfXerxes | 2,901,631 | 2,795,028 | 27.03 s |
| SouthEasternPalace | 2,575,052 | 2,356,546 | 34.40 s |
| RoyalTreasury | 1,623,274 | 2,005,842 | 12.00 s |
| HallOf100Columns | 3,263,965 | 3,394,734 | 12.98 s |
| Overview | 10,498,779 | 4,480,084 | (60 s orbit, unused) |

Shared textures: 28 webp files, 23 MB (3 at 4096², 8 at 2048², 5 at 1024², the rest 128–512 px; `detail.webp` is 256²). The dome is 6 × 2048² faces (1.8 MB). Compressed transfer sizes are agent A3's topic.

### 3.2 JSON schema (a Unity exporter; full counts in `data/A2-scene-metadata.json`)
`name`, `transforms[{name,id,parentId,position[3],rotation[4 xyzw],scale[3]}]`, `animators[{…,bones,clipIDs}]`, `clips[{id,name,duration,tracks[{name,type,times,values}],events}]`, `materials[{name,id,shaderName,properties[{name,sValue,vValue}]}]`, `meshes[{name,instanceId,indices,attributes[{name,stride,data}]}]`, `models[{meshId,materialId,transformId,animatorId,isStatic,isLod,bbExtents,bbCenter,lightmapScaleOffset,lightmapIndex}]`, `textures[{name,clamp,mipmap,filterLinear}]`, `lods`, `highlightedItems`, `visibilityGroups`, `sandsOfTime`, `mergeGroups[{ids}]`, `sceneReferences{timelineName, bloomStrength, bloomThreshold, floorReflectionEnabled, reflectionObjectIds}`.

- **Geometry encoding:** plain JSON number arrays with no quantization or binary. The parser builds `Uint16Array` indices (32-bit allowed) and `Float32Array` attributes, interleaved per mesh. Attribute names: `aPos`(3), `aUV0`(2), `aUV1`(2, lightmap UV), `aNormal`(3), `aColor0/1`(3), `aTangent`(4) (`Za` 9191).
- **Space:** transforms are root-local. At init the room root is rotated by π about Y (Unity to GL handedness *(inference)*), so world = (−x, y, −z). Bounding boxes in `models` are already in engine world space. Skinned bind poses flip `m[12]`.
- **Unity material names drive engine features.** The shader string `Webgl/…` and material names select `#define`s (§5). Properties `_MainTex` (+`_MainTex_ST`), `_DetailTex`, `_AlphaTex`, `_NormalMap`, `_Specular`; anything else becomes a uniform.
- **Timeline:** one clip named by `sceneReferences.timelineName` animates `Main Camera` (plus a few hotspot transforms in the Treasury), and float tracks `<Room>._bloomStrength`, `._bloomThreshold`, `._floorReflectionEnabled`. Keys sit on a 1/60 s grid after keyframe reduction (camera track key counts: Gate pos x/y/z 2056/773/1892, rot 93/276/85/165). Full stats are in `data/A2-timeline-tracks.json`.

### 3.3 Load pipeline
1. `sr.loadScene(id)`: destroy the previous room, destroy the room's `texturesToUnload` list (and materials using those textures) from the shared pool, destroy VAOs. Textures not on a list **stay resident across rooms**: floors, trims and doors are shared *(inference: deliberate reuse)*.

   | Room | Textures unloaded when leaving |
   |---|---|
   | Gate | Mat_Lamassus_BaseColour, inscriptionMultiply |
   | Apadana | apadana_stairs, lionhead_color |
   | Xerxes | hadish_stairs |
   | Treasury | RoyalTreasury_Basecolour, Mat_PlantSoil_BaseColor, bushes, WC_Blue_FlowerSolid, mat_pistachio |
   | SE Palace | KingAndAttendant |
2. Fetch the JSON (XHR) and lightmap, then every referenced texture through the `ja` cache (crossOrigin anonymous).
3. `Fn` parses. `zn.handleLoaded` adds a missing `aUV1`, generates tangents for normal-mapped meshes, then **merges all static, non-LOD renderers per material**: world transforms and each renderer's `lightmapScaleOffset` are baked into vertices and `aUV1` (`$n.getMergedTransformedMeshLightMapUVs`). Merging is per `mergeGroup` when dynamic instancing is on. On WebGL2 it builds **instance batches** keyed by mesh id → material id → cull side.
4. On first draw, `_LightMap` is bound on all materials of the room.
5. `Ur.handleSceneLoaded` parents the camera pivot to the room's `Main Camera` transform (14598).

**Upfront vs on demand:** one room is resident at a time. After a room appears, `preloadScene(next)` calls `downloadSceneAssets`, which fetches the next JSON, lightmap and textures into the HTTP cache as `Image`s without GPU upload. During the landing/intro screens the first room (Gate, or the deep-linked one) is prefetched alongside the intro images (22736–22741). At the logo screen it is loaded into the GPU and paused (`loadAndGotoScene`, 22730).

**Texture parameters** (`Dn.getTexture`, `on` 9978, `an` 9710): RGB8 (RGBA8 when transparent, LUMINANCE for `_AlphaTex`); anisotropy 8, clamped to the hardware max; `LINEAR_MIPMAP_LINEAR` when the JSON says `mipmap`; `filterLinear`/`clamp` from JSON; flipY per texture; NPOT resized to POT on WebGL1 when mips are needed; no colour-space conversion. **Lightmap:** RGB8, **no mips**, linear, clamp, flipY.

---

## 4. Lighting: how the warm golden look is made

- **No realtime lights and no environment maps.** `USE_ENVIRONMENT_MAP` is set by material code but the unlit shader never reads it. All light comes from one baked Unity GI lightmap per room, sampled through `aUV1` × scale/offset.
- **Lightmap encoding.** The debug route includes the original baking tool (`pr` HDRToLDR, 13763): drop an `.hdr` on the canvas and it writes `LightMap.webp`/`.jpeg` plus a half-size `LightMap2k`. Its defaults: no exposure curve, brightness 1, **power 0.5**. The 8-bit lightmap therefore stores √(HDR light).
- **Shader chain.** Scene: `albedo^(1/2.2) × lightmap^(1/2.2)` (`_Gamma` 2.2 set in `Dn.init`). Post: `c^2` (`_Gamma` 2 on the last bloom pass). The net is display ≈ (albedo_sRGB × √HDR)^(2/2.2) = **albedo_sRGB^0.909 × HDR^0.4545**. *(Inference:)* that is almost exactly "decode albedo, multiply by linear light, encode with gamma 2.2", plus a small lift of dark albedo (0.2 → 0.23). The artists get physically sensible light falloff without sRGB textures or float targets.
- **Measured lightmap colour** (`scripts/A2/lightmap_stats.py`, used texels only): every room is warm. Stored-value R/B ratios: Hall 1.40, Gate 1.31, Xerxes 1.25, Apadana 1.24, Overview 1.23, SE Palace 1.17, Treasury 1.04 (neutral). Mean stored values are 0.22 to 0.41, so the bake is dark-ish and the post's ×1.3 brightens it.
- **Fake specular** on materials whose Unity shader is `UnlitTexturedToLit`, plus RedMarble/Water: an analytic "sky + sun" lobe. Sun direction normalize(1, 0.2, 0.1), warm colour (1.1, 0.9, 0.8), exponent 16·(1−0.9·roughness), roughness 0.7 by default, plus fresnel `(1−N·V)^2 × 0.15` (the GUI shows 0.08). It is disabled in the overview.
- **Where the golden warmth comes from**, in order of weight *(inference from code + data)*: (1) the warm Unity bake with sandstone albedo; (2) the gamma-space multiply, which keeps shadows open; (3) bloom 0.5–0.6 above threshold 0.8 in sunlit shots, keyframed per shot; (4) a warm fake sun glow (0.18, 0.12, 0.1) when bloom is off; (5) the 25% S-curve plus ×1.3 brightness under a strong vignette, which reads as a glowing centre; (6) light grey fog (0.8) and white fog videos at room edges for a hazy high key; (7) grain 0.075. There is no colour LUT or split-toning.

---

## 5. Materials and every custom shader

**Shader system** (`za` 8779). Each material names a shader; `<name>.vs.glsl`/`<name>.fs.glsl` come from two webpack require-contexts (module 460, lines 1244–1293, and module 774, lines 1483–1504). An `#include` resolver handles `includes/posteffects.glsl`. `#define`s are injected from material flags, duplicate uniforms are stripped, and the version header is hoisted on WebGL2. There is no `onBeforeCompile`; the equivalent is **one uber shader (`unlit`) specialised by defines**. Extracted sources (for reference only, not for copying) are in `beautified-A2/glsl/`. The identifier inventory with my descriptions is in `data/A2-shader-inventory.json`.

### 5.1 How Unity material names turn into features (`Dn` UnityMaterial, 11740–11805)

| Unity shader / material name | Engine behaviour |
|---|---|
| `…Lightmap…` | `LIGHT_MAP`: multiply by the baked lightmap |
| `…PartialLightmapColor…` | `LIGHT_MAP_AMOUNT`: lightmap blended 65% toward white, alpha 0.5, pre-depth transparent pass (scale figures, plants) |
| `…Transparent…`, `TransparentOpacity(Color)` | `TRANSPARENT`, `OPACITY` (`_Opacity` keyframe-able) |
| `…ATC…`, `…Vegetation…` | `VEGETATION`: alpha test at 0.5, no culling |
| `…Color…` | `COLOR` (`_Color`, gamma-adjusted) |
| `…UnlitTexturedToLit…` | `SPECULAR` (fake sun/sky lobe + fresnel) |
| `…UnlitMultiply…` | multiply blending (ZERO, SRC_COLOR): the Gate inscription darkening decal `inscriptionMultiply` |
| `…AdditiveTextured…` | additive |
| `…UnlitSkinned…` | skinning (bone matrices) |
| material `RedMarble*` | `FLOOR_REFLECTION` + no culling |
| material `WaterTransparent*` | `FLOOR_REFLECTION` |
| material `OverviewTerrain` | `OVERVIEW_TERRAIN` |
| property `_DetailTex` | `DETAIL_TEXTURED` |
| property `_NormalMap` | `USE_NORMAL_MAP` (tangents generated at load) |

Init uniforms: `_Gamma` 2.2, `_Color` (1,1,1,1), `_Roughness` 0.7, `_SpecularDebug` 1, `_Fresnel` 0.15, `_FresnelPower` 2. `FOG` is always defined. Uniforms can be keyframed from the timeline through track names `Transform.material.<uniform>.<channel>`, and visibility through `m_IsActive` (`Gn`/`Hn` 12633–12641).

### 5.2 Shader inventory

| Shader | Module / line | Used by | One-line purpose |
|---|---|---|---|
| `unlit` (vs+fs, 142+289 lines) | 803/802, 1590/1587 | all room meshes, overview | Uber shader: albedo × lightmap, detail, alpha test, fake spec, floor reflection, fog, terrain clouds |
| `cubeMap` | 784/783, 1533/1530 | Sky `Fr` | Sky dome from a 6-face cubemap with a fog mix |
| inline bloom (no file) | 13821 | `vr` | Threshold, down/up chain, final grade (contrast, gamma, vignette, grain, fake sun glow) |
| `blur` | 778/777 | `Sr` | 5×5 smoothstep-weighted blur used to build the reflection mip chain |
| `torchQuad` | 797/796 | `Ar` | Procedural flames on Y-billboards |
| `dust` | 786/785 | `Ir` | 8192 camera-wrapped motes (**off**: `_Amount` 0) |
| `transition` | 799/798 | `Cr` | Fog-video mask over white haze |
| `preloader` | 795/794 | `Lr` | Photo that develops out of depth-aware fog |
| `transparentvideo` | 801/800 | `Pr` | Green-screen key of `intro_masked.mp4` |
| `video/transparantVideo` | 461, 1295 | DOM ArtDetailVideo (image-effect-renderer) | Packed-alpha video (half frame colour, half alpha) |
| `video` | 805/804 | video helper | Cover-fit with portrait rotation |
| `map` | 793/792 | `$r` | Illustrated map with parallax, cloud shadows and edge clouds |
| `lineHighlighter` | 791/790 | `Or` | Line-by-line inscription reading sweep |
| `hitArea` | 788/787 | `Rr` | Overview building hover boxes |
| `convertToLDR` | 782/781 | `pr` (debug) | HDR → 8-bit lightmap baker |
| `colorAlpha` | 780/779 | overlay pass | Flat RGBA overlay (plum tint) |
| `default` | 776/775 | blits | Copy texture via an oversized triangle |
| `includes/posteffects` | 789 | map, preloader, transition, transparentvideo | Shared vignette 1.0 + grain 0.075 so 2D layers match the 3D grade |

### 5.3 What each shader does (paraphrase + my pseudo-code)

**unlit, vertex.** The world matrix comes from instance attributes 4–7 (WebGL2 batches) or a uniform. Lightmap UV = `uv1 * so.xy + so.zw`, where `so` is per-instance attr 3, a uniform, or already baked into merged meshes. Normal and TBN are computed only with `SPECULAR`. A wind-sway block (`MOVEMENT`, amplitude 0.005, two sine frequencies, falloff 0.618) exists but is commented out, so the foliage is static.

**unlit, fragment**, in order:
```
c = COLOR ? pow(_Color, 1/g) : 1                     // g = 2.2
c *= pow(albedo(uv * ST.xy + ST.zw), 1/g)            // vegetation: discard if alpha < 0.5
if DETAIL: c *= 0.95 + 0.10 * detail(uv * 32).r      // breaks up big flat stone
if LIGHT_MAP: lm = lightmap(uvLM); if PARTIAL: lm = mix(1, lm, 0.65)
              c *= pow(lm, 1/g)
if SPECULAR && doSpec:
    r = reflect(viewDir, normal(normalMap))
    c += skySun(r, rough) * spec + pow(1 - |N·V|, fresPow) * fres
       // skySun = 0.1*softSky(r.y)*(1-rough) + warm(1.1,.9,.8) * pow(max(0, r·sunDir), 16*(1-.9*rough))*(1-rough)
if FLOOR_REFLECTION:
    mip = clamp(2.5 + (albedo.r - 0.75) * 8, 0, 6)  // brighter marble = sharper mirror
    c = mix(c, blurredMirror(screenUV, mip), pow(1 - |viewDir.y|, 4))
if FOG && fogProgress > 0:
    f = exp(-dist * fogProgress * (FLOOR_REFLECTION ? 0.015 : 0.03))
    c = mix(vec3(0.8), saturate(c), f)
if OVERVIEW_TERRAIN: circular cut-out; c *= 0.9; c = mix(c, white, 0.1*cloudNoise(xz*0.02, t)); c = mix(envColor, c, smoothstep(1, .65, r))
if PARTIAL: alpha = 0.5
// no output gamma: the post pass squares the result
```
A Unity-style distance + height fog (`_Fog`, `_HeightFog`) is present but commented out.

**cubeMap (sky).** An icosahedron of radius 450 follows the camera. The lookup direction is rotated by `_World` = rotateY(0.5π − 0.15) ≈ 81.4°. The output is `texel^(1/2)` (sky `_Gamma` 2.0), so after the post's square the sky shows exactly the image, then mixed toward grey 0.8 by `_Fog` (the same value as `_FogProgress`). Depth test on, depth write off, no culling, drawn after opaques.

**bloom + final grade (13796, GLSL inline at 13821).** Buffers are RGB8 and start at half resolution, up to 9 levels.
```
pass0 (half res): keep = max(0, maxChannel(src) - threshold) * strength^2 * src    // threshold .8, strength from timeline
down:  4-tap box at texel corners
up:    additive, each level * 0.25 * (1 + passBoost)                                  // passBoost .5
final: c = src + 0.25 * bloom
       c += (0.18, 0.12, 0.10) * pow(max(0, dot(-sunDir, viewRay)), 10) * smoothstep(0.1, 0, strength) * flare   // sunDir from yaw 1.85, elevation 0.49 rad
       c = mix(c, smoothstep(0, 1, c), 0.25)        // contrast
       c = c * c                                    // _Gamma 2
       q = uv - 0.5; c *= (1 - dot(q, q) * 1.4) * 1.3     // vignette + brightness: centre x1.3, mid-edges x0.85, corners x0.39
       c += (hash(fragCoord, frame) - 0.33) * 0.075 // grain, slightly positive on average
       c = clamp(c, 0, 1)
```
The "lens flare" is a world-anchored sun glow, so it appears whenever the camera looks toward that azimuth. It only shows in shots where the timeline sets bloom below 0.1. The view ray comes from `_CameraRotation` × the frustum corner per vertex.

**blur (reflections).** `Sr` (14198) renders the scene mirrored (view × diag(1,−1,1,1), camera y negated, culling flipped) into a texture of nextPow2(w)/2 × nextPow2(h)/4. Each level is blurred with a 5×5 kernel whose weights fall off along a smoothstep and copied into the next mip of the reflection texture, a hand-made roughness chain. The floor shader then picks a mip from the albedo red channel. Reflections render only when the timeline track `floorReflectionEnabled` > 0.5 **and** the floor renderer's box is in the frustum.

**torchQuad (`Ar` 13869).** Every transform whose name contains "Torch" gets a quad that turns toward the camera around world Y (atan2 of the offset). The flame is a teardrop distorted by 4-octave 2D simplex-noise fbm scrolling upward (`_Frequency` 4, `_Temporal` 4, `_Amp` 0.1), coloured with a fire ramp (1.5c, 1.5c³, c⁶): dark red, orange, then yellow-white. Additive, no culling, `_Opacity` 0.7, `_Height` 3, `_Scale` 0.1.

**dust (`Ir` 14229).** 8192 points, each position wrapped into a box of `_Spread` 6 around the camera, with small sine jitter (`_Amp` 0.25), size proportional to 1/w, and a soft random blob mixing additive and alpha. **`_Amount` is 0 by default and `draw()` returns early, so dust is off in production.**

**transition (fog wipe, `Cr`).** The video is cover-fitted; in portrait the axes swap so the landscape video plays rotated 90°.
```
m = fogVideo(coverUV).r
alpha = m * smoothstep(0, 0.1, progress)
rgb = posteffects(white)        // same vignette and grain as the 3D frame
```

**preloader (`Lr` 14336).** Inputs: `image_start`, `image_end` and `depth_map` (2048×1024 webp; mobile variants exist).
```
p = twice-smoothed progress (lerp .08/frame)
d = 100 * depth^1.5 + 2.5                          // depth map -> metres
fog = analyticHeightFog(d, p) + driftingNoiseFog(uv, t)   // 'twisted sine' noise
img = mix(start^2, end^2, smoothstep(.65, 1, p))   // squared to work roughly linear
col = mix(img, mix(rgb(40,60,80), rgb(120,140,170)) / 255, fog)
uv  = centre + (uv - centre) * mix(.8, 1, p); uv = uv * .995 + hover * .0025   // slow pull-back + flat mouse shift (0.5% overscan)
fade in from #252525; posteffects
```
Near ruins clear first and the far plain stays hazy, because fog depends on depth. **The depth map drives the fog only.** The mouse 'parallax' is a flat shift of the whole photo inside a 0.5% overscan, not per-depth displacement. On the landing page the first half of `p` follows asset loading (0 → 0.5) and the **second half follows the user's scroll** through the intro text (0.5 → 1, line 22714).

**transparentvideo (intro key, `Pr` 14356).**
```
d2 = |rgb - (0,1,0)|^2
alpha = smoothstep(0.5, 0.6, d2)       // pure green -> transparent
uv = cover(uv) + hover * .005; posteffects
```
A packed-alpha variant (top/bottom halves) is commented out.

**map (`$r` 14490).** The illustrated site map has two parallax layers (0.75% and 1.5% of the mouse offset), noise clouds that thicken toward the edges, and their offset shadows, then vignette and grain.

**lineHighlighter (`Or` 14183, Gate inscription).** `_Params` = (lines, min, max, opacity). It treats the quad as 30 text lines read left to right: reading position = (line + u)/lines. Pixels between min and max get an additive lift of 0.15. `setInscriptionProgress(t)` sets (30, 0, t, 0.15) from the voice-over's audio progress, so the inscription lights up in reading order with the narration.

**hitArea (overview).** Flat (0.8, 0.7, 0.5) × opacity (0.5 × hover), drawn after a depth pre-pass with `depthFunc EQUAL` so only visible faces tint. The source comment calls the setup "trial and error".

**convertToLDR (debug baker).** Optional exposure `1 − exp(−c × 1.5)`, then `pow(c × brightness, 0.5)`. **default / colorAlpha / video**: trivial blits.

**The specific effects asked about:**
- **Water:** no dedicated water shader. `WaterTransparent*` materials just get `FLOOR_REFLECTION` (the blurred planar mirror) and transparency, with no waves, normal scrolling or refraction.
- **Foliage:** alpha-tested (`VEGETATION`, discard < 0.5, no culling), lightmapped, often with partial lightmap. The wind sway is commented out, so it is static.
- **Dissolve:** there is no per-object dissolve. Room changes are the fog video plus shader fog (§10), and art reveals are DOM clip-paths.
- **inscriptionMultiply:** a multiply-blended decal texture (`UnlitMultiply`, blend ZERO·SRC_COLOR) that darkens the carved inscription band on the Gate *(placement inferred from the name and room)*. The additive `lineHighlighter` sweep (above) brightens it in reading order. The texture is unloaded when leaving the Gate.
- **Detail:** one shared 256² `detail.webp` tiled ×32 over the main UVs, modulating ±5% (0.95–1.05) to kill texture-magnification blur on large stones.
- **Vignette / grain:** in the final bloom pass (1.4 / 0.075, ×1.3 brightness) and in the 2D layers through `posteffects` (1.0 / 0.075).

---

## 6. Sky / dome

- **Cubemap, not equirect:** `dome/2k/{left,right,top,bottom,front,back}.webp` (2048² each, 1.8 MB), or `dome/1k` on mobile (`Fr` 14476, loaders `Nr`/`Dr` 14369/14411). The same dome serves every room; there is no per-room tint, only the fog mix toward grey 0.8.
- **Geometry:** icosahedron (`Br` 14421) of radius 450, centred on the camera, inside the 500 far plane.
- **Rotation:** a fixed Y rotation of 0.5π − 0.15 rad. `_Gamma` 2.0 makes the sky display 1:1.
- **Overview:** no sky. The overview branch clears to a flat environment colour (0.8, 0.75, 0.7) and draws only the overview scene (14549). The terrain's circular edge fades into that colour and animated noise clouds drift across.

---

## 7. Fog and atmosphere per room

There is **no steady-state fog** in rooms. Distance fog exists only as a transition device:

| Room | Fog-in at room start (timeline 0→2 s) | Fog-out at room end (last 2 s) |
|---|---|---|
| GateOfAllNations | **no** (the intro video hands over) | yes |
| Apadana, PalaceOfXerxes, SouthEasternPalace, RoyalTreasury | yes | yes |
| HallOf100Columns | yes | **no** (last room; ends on its present-day hotspot) |

- Ramp: `fogProgress = smoothstep(2, 0, t)` at the start and `smoothstep(dur−2, dur, t)` at the end, in timeline seconds (14556–14557). It is written to all materials and the sky only when the value changes.
- Density at `fogProgress` 1: `exp(−0.03·d)`, which is 50% at 23 m and 10% at 77 m; reflective floors use half that (50% at 46 m). Fog colour is grey 0.8 before the post square, about 0.64 × 1.3 ≈ 0.83 on screen at centre *(inference)*.
- Because the ramp is in **timeline** time, fog is **scroll-scrubbed**: about 0.4–0.65 screen-heights at each room edge, given 3.1–5.3 timeline-s per screen.
- Other "air": sky dome, bloom (keyframed), torches, the fog videos, the overview cloud noise and the preloader's depth fog. Dust particles are implemented but disabled.

---

## 8. Post-processing

Order (`Ur.drawLoop` 14535–14572, `vr` 13796):
1. The scene renders into the MSAA RGBA8 target, which is resolved.
2. **Bloom**, threshold 0.8 and strength² from the timeline track (values below), with a 9-level down/up chain from half resolution and up-pass gain 0.25·(1+0.5).
3. **Final grade** in the same last pass: add 0.25·bloom, fake sun glow (only when bloom < 0.1), contrast 0.25, square (gamma 2), vignette 1.4 × brightness 1.3, grain 0.075, clamp.
4. Optional **colour overlay** blit (plum `(0.106, 0.047, 0.094)` at alpha 0.2–0.4 for UI moments; 0.25 when a past/present hotspot opens).
5. **Fog-video transition** (alpha-blended, full screen).
6. **Intro video** (alpha-blended, green key) when set.

No DOF, SSAO, TAA (the Halton jitter in `nr` is unused), LUT or chromatic aberration.

**Bloom strength keyframes** (Unity timeline, `data/A2-timeline-tracks.json`):

| Room | Bloom strength over the timeline |
|---|---|
| Gate | 0 until 12.3 s, then 145 keys up to 0.6 between 12.3 and 58.2 s (follows shots facing the sun *(inference)*), back to 0 |
| Apadana | 0 → hold 0 until 46.6 s → 0.5 by 48.8 s → 0.5 until 59.7 s → 0 at 61.0 s |
| Xerxes | 0 until 18.5 s → 0.6 at 19.6 s (to the end) |
| SE Palace | 0 → 0.5 (2.0–4.0 s) → hold until 10.0 s → 0 by 12.0 s |
| Treasury | 0 throughout, so the fake sun glow is visible throughout |
| Hall | 0 until 5.0 s → 0.6 at 6.0 s |

Threshold is 0.8 in every room. Floor reflections are on everywhere except Apadana before 26.2 s (ramped 0→1 over 50 ms).

---

## 9. Camera system (the most important part)

### 9.1 Camera objects
| Camera | Class / line | Projection | Used for |
|---|---|---|---|
| **AnimationCamera** | `dr` 13565 | vfov = `atan(3/aspect)` rad every frame; **near 0.2, far 500** | All six rooms |
| OverviewCamera | `xr` 14091 | fov 1 rad, near 10, far 10000; orbit at distance 450 | 3D site map ("overview") |
| Free debug camera | `cr` 13490 | fov 1, near 0.5, far 1000; WASD, 2·dt, damping 0.9 | `/webgl` only, `useAnimationCamera=false` |

**FOV per aspect** (`atan(3/aspect)` is the full vertical FOV):

| Aspect | Vertical | Horizontal |
|---|---|---|
| 21:9 | 52.1° | 97.6° |
| **16:9** | **59.4°** | **90.7°** (~18 mm full-frame equivalent *(inference)*) |
| 16:10 | 61.9° | 87.7° |
| 4:3 | 66.0° | 81.8° |
| 1:1 | 71.6° | 71.6° |
| 9:16 | 79.4° | 50.1° |
| 9:19.5 | 81.3° | 43.2° |

On wide screens it is a wide-angle architectural lens. On portrait it narrows horizontally less than a fixed vertical FOV would, so monuments still fit. **The FOV never animates**, not at hotspots and not between rooms.

### 9.2 What drives the motion
- The **Unity Timeline clip** of each room animates one transform named `Main Camera`, a direct child of the room root, with position xyz and a quaternion, sampled on a 1/60 s grid and keyframe-reduced. The engine interpolates **linearly** between keys (`In` 11589), so all easing is baked into the key density. There are no splines at runtime and no viewpoint list.
- The camera pivot (`dr.pivot`) is parented to that transform. The pivot adds a local y offset (0 by default; a 0↔2 m "crane" tween exists but is only wired to debug buttons) and the **user rotation** (§9.6).
- **Scroll to timeline** (Vue `ExperiencePage.updateCameraScroll`, 17337–17346): take the last `cameraScroll` segment whose `scroll[0] ≤ progress`, normalize and clamp `progress` inside `segment.scroll`, apply the segment ease (identity by default; no room sets one), and interpolate into `segment.camera`. That gives `$webgl.normalizedProgress`, and `scene.time = normalizedProgress × clipDuration` (12727).
- **Scroll physics:** smooth-scrollbar with **damping 0.1** (each frame closes 10% of the gap, ≈0.16 s time constant at 60 fps *(inference)*). The `limit` plugin clamps each wheel delta to ±150 px and momentum to ±100 px (17694). Horizontal-only overscroll uses damping 0.15, max 200. Page length is `totalHeight = h + scrollHeight·h·0.7` with `h = min(innerHeight, 1000)` (17323), so on windows up to 1000 px tall a room is **scrollHeight × 0.7 screens**.

### 9.3 Per-room camera numbers
From `data/A2-camera-paths.json` (0.25 s samples). Heights are root-local y (≈ height above the room's ground plane). "Yaw travel" sums the absolute heading change. Speeds are metres per **timeline** second; the user's scroll speed sets real time.

| Room | Timeline | Path | Mean / max speed | Camera y range | Pitch range (+ = up) | Yaw travel | scrollHeight → screens | m per screen | timeline-s per screen |
|---|---|---|---|---|---|---|---|---|---|
| GateOfAllNations | 61.13 s | 141.4 m | 2.31 / 5.55 | 0.58 – 6.08 (eye ≈1.9) | 0 … 47.5° | 888° | 23 → 16.1 | 8.8 | 3.80 |
| Apadana | 63.77 s | 266.6 m | 4.17 / 10.15 | −0.43 – 18.08 | −12.5 … 34.9° | 745° | 21 → 14.7 | 18.1 | 4.34 |
| PalaceOfXerxes | 27.03 s | 105.5 m | 3.87 / 6.85 | 0.84 – 1.33 | 0 … 11.7° | 433° | 12 → 8.4 | 12.6 | 3.22 |
| SouthEasternPalace | 34.40 s | 62.7 m | 1.82 / 4.00 | 0.89 – 1.86 | −0.3 … 2.2° | 392° | 14 → 9.8 | 6.4 | 3.51 |
| RoyalTreasury | 12.00 s | 23.3 m | 1.94 / 4.10 | 0.93 – 1.31 | −0.6 … 7.1° | 223° | 5.5 → 3.85 | 6.1 | 3.12 |
| HallOf100Columns | 12.98 s | 67.4 m | 5.18 / 8.03 | 1.664 (constant) | 0.1 … 18.2° | 90° | 9 → 6.3 | 10.7 | 2.06 |
| *Overview (unused)* | 60 s | orbit | – | 156.2 | −35.6° | 360° | – | – | – |

The whole tour is **59 screen-heights** of scroll for about 211 s of authored camera and 667 m of travel.

### 9.4 Scroll segments and holds
From `data/A2-scroll-camera-mapping.json`. A **hold** is a scroll range where the camera is frozen while a hotspot, editorial or UI moment plays.

| Room | Segment | Scroll | Timeline | Screens | Metres | m/screen | Yaw/screen | Notes |
|---|---|---|---|---|---|---|---|---|
| Gate | move | 0 – .30 | 0 – 10.45 s | 4.83 | 20.6 | 4.3 | 6° | slow, low start (0.58 m) rising to 2.4 m while tilting up 14–16° |
| | **hold** | .30 – .34 | 10.45 s | 0.64 | – | – | – | `HotspotBull` past/present + editorial |
| | move | .34 – .7261 | 10.45 – 43.59 s | 6.22 | 79.0 | 12.7 | 89° | walk through the gate with big head-turns; looks up 45–47° at the Lamassu (t≈22) |
| | **hold** | .7261 – .78 | 43.59 s | 0.87 | – | – | – | `HotspotLamassus` + editorial |
| | move | .78 – 1 | 43.59 – 61.13 s | 3.54 | 41.7 | 11.8 | 87° | cranes to 6 m, pitch 33–35°, to read the inscription (Inscription window .80–.84 ≈ t 46–49 s), then descends and settles |
| Apadana | move | 0 – .28 | 0 – 17.85 s | 4.12 | 64.8 | 15.7 | 15° | low glide (≈ ground level), tilts up toward the centre relief, slows to ~0.1 m/s at the hold |
| | **hold** | .28 – .32 | 17.85 s | 0.59 | – | – | – | `HotspotCenterRelief` |
| | move | .32 – .60 | 17.85 – 37.18 s | 4.12 | 76.8 | 18.7 | 144° | turns, then a **spiral crane**: 2 m → 18 m over t 30–36 s while yawing ≈ +250° |
| | **hold** | .60 – .64 | 37.18 s | 0.59 | – | – | – | BullCapital at **18 m**, at the column capitals (bull↔lion swap, lens shift .35) |
| | move | .64 – 1 | 37.18 – 63.77 s | 5.29 | 124.9 | 23.6 | 17° | descends 18 → 1.6 m by t 50, straight dolly peaking at 10 m/s, 90° turn, ends rising to 3.4 m |
| Xerxes | move | 0 – 1 | 0 – 27.03 s | 8.40 | 105.5 | 12.6 | 52° | no holds; nearly stops at t≈10 then whip-turns ≈150° in 2 s; continuous 180° arc turn from t 18 to 26; relief hotspots appear during the motion |
| SE Palace | move | 0 – 1 | 0 – 34.40 s | 9.80 | 62.7 | 6.4 | 40° | level and slow (1–4 m/s), a long ≈200° turn from t 16 to 28; RoyalLife multi-hotspot at .83–.93 with a rotate restriction |
| Treasury | move | 0 – .76 | 0 – 9.12 s | 2.93 | 22.4 | 7.7 | 15° | straight dolly at heading 90° with slight weave, decelerating to a stop |
| | **hold** | .76 – .83 | 9.12 s | 0.27 | – | – | – | Akinakes relief + GiftGiving past/present |
| | move | .83 – 1 | 9.12 – 12.00 s | 0.65 | 0.9 | 1.3 | **272°** | turn in place ≈180° to face what was behind you |
| Hall | move | 0 – .90 | 0 – 12.98 s | 5.67 | 67.4 | 11.9 | 16° | starts tilted up 18°, levels in 5 s while accelerating to 6–8 m/s, 90° turn at t 8–10, tilts up again at the end |
| | **hold** | .90 – 1 | 12.98 s | 0.63 | – | – | – | `HotspotPresentDay` (window .85–1, auto-opens at .9) → colour overlay .98–1 → about/outro |

**Patterns worth copying.**
- Holds are short: **0.27 to 0.87 screens**, enough for one hotspot.
- The authored path usually **decelerates into each hold**. Speed falls to ≈0.1 m/s at Apadana's centre relief and to 0 in the Treasury, so the linear scroll mapping still feels eased *(inference from the speed samples)*.
- Big rotations go **between** hotspots (80–145° per screen). Close-up moments rotate little.
- Each room has one signature vertical move: Gate's 6 m rise to the inscription, Apadana's 18 m spiral to the capitals, Hall's 1.66 m constant-height speed dolly.

### 9.5 Room entry and exit choreography
- **Entry:** after `loadAndPlayScene` completes, the page unlocks scroll, calls `updateCameraScroll`, runs `$webgl.transitionIn` (fog video, 3.7 s), preloads the next room, and **auto-scrolls to the room's `SceneIntro.active[0]` over 2000 ms** (3000 ms for the first room) (17291–17300). In timeline time that is Gate 5.58 s (scroll .16), Apadana 1.28 s (.02), Xerxes 1.08 s (.04), SE Palace 3.10 s (.09), Treasury 1.32 s (.11), Hall 1.66 s (.115). The camera therefore glides forward through the fog-in ramp (0–2 s) on its own while the white fog video clears. In some rooms it stops with fog still partly on, about 0.44 at t = 1.08 s *(inference)*.
- **Exit:** the `SceneOutro` component (window .93–.95 → 1) locks scroll once its local progress passes 0.6, auto-scrolls to the end over 2000 ms (the camera finishes the path through the fog-out ramp), plays the END_OF_ROOM sound and starts `transitionOut` (fog video, 2.1 s). At progress 1, `gotoNextScene` runs after 500 ms. The next room loads behind the white screen.
- **Back:** a `PreviousScene` component at scroll 0–.005 runs `transitionOut` and routes to the previous room when you scroll up past the top.

### 9.6 Look-around layer (user input on top of the baked path)
All in `dr` (13565–13651) unless noted. Values are in `data/A2-camera-controller.json`.

| Aspect | Rule |
|---|---|
| Composition | pivot rotation = Rx(−authoredPitch)·Ry(userYaw)·Rx(userPitch)·Rx(−authoredPitch) under the `Main Camera` transform. Net effect: **yaw about world up + pitch added to the authored pitch, no roll** *(inference from the matrix order)*. Default userYaw = π (engine faces −Z, Unity +Z) |
| Drag | per-frame `eulerSpeed = (mouseVel.y·vfov, mouseVel.x·hfov) × dragAmount`: **1:1 grab** (a full-canvas drag = one full FOV). Drag right turns the view left |
| Click vs drag | a click is cancelled when normalized speed > **0.0025** (`lr.MOUSE_MOVEMENT_CANCEL_TRIGGER`) or the press lasts > **0.25 s** (`Ja` 9369) |
| Speed cap | **0.175 rad/frame** (≈10°/frame), applied to the inertia carry-over |
| Inertia | on release `rotatingLerp = 0.5` and drops by dt each frame; speed is scaled by the ratio each frame, so it **decays linearly to 0 in 0.5 s** (≈15.5 frames of the release speed at 60 fps) |
| Hover drift | not pressed: `hoverSpeed = lerp(0.95·hoverSpeed, −mouseVel, 0.01·hoverAmount)`, added every frame. **Velocity-based, not position-based:** moving the mouse right slowly turns the view right, ≈0.168 rad (9.6°) per full-canvas sweep at hoverAmount 1, ≈0.02 rad at 0.1. It accumulates and never springs back |
| Clamps | pitch **−0.25 … +1.0 rad** (−14° … +57°, positive = looking up *(inference from the drag sign)*) relative to the authored pitch; yaw unlimited (wrapped 2π) |
| Recentre | every frame `rotateBack(playSpeed)` turns by `(−pitch, π−yaw) × min(|playSpeed|, 1)`, where `playSpeed` = **timeline seconds advanced this frame** (12730). **Standing still never recentres.** Scrolling decays the offset as exp(−timeline seconds scrolled): 63% after 1 timeline-s and 95–99% after one screen of scroll (3–5 timeline-s) *(inference from the formula)*. A fast scroll recentres quickly; a slow one barely at all |
| UI gating | `setCameraDragRotateAmount(t)` sets drag = t and hover = 0.1 + 0.9t (2328). Hotspot windows ramp t 1 → 0 across `rotateRestrictionIn`, hold 0 while active, then 0 → 1 across `rotateRestrictionOut` (`Ot` 2212). An open past/present circle sets drag 0 and hover 0. Reduced motion keeps drag at 0 after the BullCapital moment |
| Mobile | gyroscope (`hr` 13530; iOS permission requested on first click): orientation deltas are smoothed (lerp 0.05) and faded in with smoothstep(0, 0.02, progress), accumulated into `gyroHover`, which is multiplied every frame by hoverAmount × dragAmount so restriction pulls it back to centre. `rotateBack` is skipped on gyro devices |
| Time | dt capped at 0.05 s (`Ka` 9346) |

**Idle sway / handheld:** none. The camera is perfectly still when you stop scrolling, apart from your own hover drift. There is no breathing, no footsteps and no noise. The authored path is crane/dolly-smooth.

### 9.7 Hotspot framing
- **Lens shift, not a camera move.** `setScreenShift(x, y)` → `Projection.setFrustumOffset` (13255–13268) shifts the frustum window by x·near, which slides the image sideways without changing perspective, so architecture verticals stay straight. BullCapital tweens x 0 → **0.35** over 1 s `JorisInOut` (cubic-bezier .3,0,.25,1) and back over 0.5 s (3327–3350). Relief hotspots map shift 0..1 to x 0..−0.5 over 0.8 s `VinnieInOut` (cubic-bezier .2,0,0,1) (6217). This makes room for a side panel.
- **Plum overlay:** `setOverlayColor(0.106, 0.047, 0.094, a)`, a 0.2 → 0.4 tween over 0.6 s for editorial UI (3480–3493), 0.25 for past/present.
- **Solo/highlight:** Unity `highlightedItems` raise `soloAmount = smoothstep(t0, t0+.75)·smoothstep(t1, t1−.75)` over timeline time (11537). The frame then gets a 0.25-grey overlay × soloAmount, the depth is cleared, and only the highlighted object is redrawn on top: a "spotlight the artefact" effect driven by the timeline.

### 9.8 Intro and aerial overview cameras
- **Intro:** not a 3D camera move. It is the `intro_masked.mp4` film (2048×1024, 24 fps, 17.71 s, no audio) composited over the paused Gate scene, which sits at timeline 0 (world position 20.6, 0.58, 78.4, the low "worm's-eye" start). §10 covers the handover.
- **Overview (site map):** `xr` orbits a target from `neutralPosition` (−100, 30, −60) at `baseDistance` 450, base pitch −0.5 rad (−28.6°) and yaw 0.4π (72°). Mouse hover adds up to ±0.05 rad (yaw scaled by aspect) with response 0.01; gyro is clamped ±0.05. `animateLookAt(target, duration)` tweens (smoothstep) to a building's hit-area centroid. The Vue menu sets scale from viewport width (360…1920 px → 0.4…0.85) and screen shift so the map sits beside the menu (20380–20440). The Unity `CameraPivot` 60 s 360° orbit (y 156.2, pitch −35.6°) in `Overview.json` is unused at runtime.

### 9.9 Feel, in yoKi's vocabulary (`.claude/skills/yoki-motion`)
- Persepolis is the "floating / out of body" end of yoKi's `hand` scale (0 to 0.3): no springs, no feed-forward lead, no banking, no footsteps, no handheld noise. Smoothness comes from (a) dense authored keys, (b) smooth-scrollbar's 10%-per-frame damping, (c) linear key interpolation at 60 Hz, (d) wide lens and slow speeds (1.8–5.2 m/s mean in timeline time, 3–5 timeline-s per screen).
- The authored camera **slows into each stop**, and the scroll mapping gives that stop a short flat hold, so the user feels "arrive, pause, read, continue".
- Vertical drama is rationed: one crane per room at most, and eye height stays 1.3–1.9 m elsewhere.
- *Recommendation (inference):* for yoKi's scroll film, the `CameraRig` springs should run with low `hand` values in museum-like passages, and holds should come from flat scroll segments rather than from slowing the scroll. Add a look-around layer that **recentres on scroll progress, not on time**; that one rule is what makes Persepolis feel both explorable and directed.

---

## 10. Transitions

### 10.1 Preloader → landing → intro film → first room (the handover)
1. **Site preloader** (`SitePreloader` 19325–19378): `$webgl.load` (engine init, preloader textures) runs as a preloader task. Displayed % = round(load × manual × 100), where `manual` tweens 0 → 1 over at least 3 s (`power1.inOut`). On the home route the WebGL **preloader effect** gets `progress = lerp(0, 0.5, load)` (19344): the photo half-develops from fog while assets load.
2. **Landing text screens** (22680–22741): scrolling drives `setPreloaderProgress(lerp(0.5, 1, scroll))` (22714), so the user's scroll finishes developing the photo. Meanwhile the first room is **prefetched** (`preloadScene` + intro images, 22741). At the logo screen, `loadAndGotoScene` uploads it to the GPU and **pauses** WebGL (22730).
3. **Intro film** (`HomePage` 17518–17560): `intro_masked.mp4` (desktop 2048×1024, 24 fps, 17.71 s, 425 frames, no audio track). The page polls `readyState` every 16.7 ms; at ≥ 2, after 200 ms it calls `setIntroVideo(video)`, pauses the `<video>`, calls `setPreloaderDone()` (the preloader effect is destroyed the next frame) and unlocks scroll. **Scroll scrubs `currentTime = duration × 0.8 × progress`** (0 → 14.17 s). The video quad is drawn every frame even while WebGL is paused (the draw sits outside the paused branch, 14562), on top of the frozen Gate frame.
4. **Handover:** at scroll progress ≥ 1 the page locks scroll, `video.play()` runs the remaining 20% (14.17 → 17.71 s), `$webgl.play()` resumes the scene, and the router goes to the experience. Frames I sampled (`scripts/A2/frame_stats.py`) show the video is **fully opaque until ≈15.0 s**. The green key then appears **from the top**: at 15.4 s green fills 58% of the top third, the sky above a crenellated wall top. At 15.8 s 95% of the frame is keyed and only merlon tips remain at the bottom. From 16.2 s the frame is fully green. So the filmed camera **rises over the wall**, the wall drops out of frame, and the live 3D Gate appears in about 0.8 s, starting about 0.85 s after play resumes. `ended` → `setIntroVideo(undefined)`.
5. The Gate then auto-scrolls to scroll .16 over 3000 ms (timeline 0 → 5.58 s). Gate has no fog-in, because the video hand-off replaces it.

### 10.2 Room → room (fog wipe)
`Cr` VideoTransition (14305), driven by `$webgl.transitionOut/In` promises:

| Phase | Video | Video length | Tween | Mask behaviour (sampled red channel) |
|---|---|---|---|---|
| `transitionOut` (cover) | `transition/fogTransitionIn{1080p\|720p}.mp4` (named for the fog coming **in**) | 2.10 s, 30 fps | value 0 → 1 over **2.1 s** (smoothstep easing) | mean 0 → .16 (0.5 s) → .43 (1.0 s, centre .26: **fog closes in from the edges**) → .89 (1.5 s) → .99 (2.05 s) |
| `transitionIn` (reveal) | `transition/fogTransitionOut….mp4` | 3.83 s | value 1 → 0 over **3.7 s** | .99 → .68 (1 s) → .29 (2 s; centre .21, **centre clears first**) → .04 (3 s) → 0 |

Shader alpha = video red × smoothstep(0, 0.1, value) over a near-white haze with the shared vignette and grain. `_Frame = round(120·t) % 100` drives grain. Mobile uses the 720p files. The new room loads (JSON parse, texture unloads, merge) **behind the full-white frame**. The shader's distance fog (last/first 2 timeline seconds, §7) fills the frame with grey before the video covers it, so the two layers blend into one "walk into the mist" move.

**Full exit/entry sequence** *(timings from code)*: SceneOutro at .93–.95 → lock + 2000 ms auto-scroll to the end (shader fog-out) + END_OF_ROOM sound + fog cover 2.1 s → progress 1 → 500 ms → route → load → unlock + `transitionIn` 3.7 s + auto-scroll 2000 ms into the room (shader fog-in) → next room prefetch.

### 10.3 Other transitions
- **Map tab** (21724–21762): `Promise.all([load map-<lang>.jpg, transitionOut()])` → `setMapImage` → `transitionIn`; closing reverses it. The fog wipe is reused for 3D ↔ 2D.
- **Editorial overlays and art-detail modals:** `$webgl.pause()` plus scroll lock while open (4682, 18704/18708, 21877). The 3D frame freezes under DOM content and costs no GPU.
- **Past/present hotspot:** CSS `clip-path` circle grows from the hotspot's projected position to the farthest corner over 1 s VinnieInOut, plum overlay 0.25, look-around off.
- **Apadana capitals:** 0.5 s delay, then a 1 s quadInOut full 2π spin of the pillar parent to swap bull and lion capitals (`qn` 12940).
- **Hall ending:** present-day hotspot auto-opens at .9 → `ColorOverlay` .98–1 → `AboutOutro`.
- Easing vocabulary (2561): `VinnieInOut` = cubic-bezier(.2,0,0,1), `JorisInOut` = (.3,0,.25,1), plus a custom `JorisOut`. Engine tweens default to smoothstep.

---

## 11. Hotspots and minimap

- **Anchors** are Unity transforms named in enum `gr` (14790): `HotspotBull`, `HotspotLamassus`, `HotspotCenterRelief`, `HotspotReliefGiftBearer`, `HotspotReliefPersianGuard`, `HotspotReliefLionAndBull`, `HotspotReliefGiftGiving`, `HotspotAkinakes`, `HotspotPastPresent`, `HotspotPresentDay`, `HotspotKingAndAttendant`, `HotspotArcher*`, `HotspotSandsOfTime`, plus overview `Hotspot<Building>`. Some are **animated by the timeline**: the Treasury animates `HotspotPastPresent` and `HotspotReliefGiftGiving`.
- **Projection every frame:** the engine dispatches `POST_UPDATE` at the end of `drawLoop`. Each hotspot component calls `$webgl.getObjectScreenPosition(name)` → `Camera.worldToScreenPoint` (13374: clip w clamped ≥ 0.1, output 0..1 with y down) → × window size → `gsap.set(el, {x, y})` centred (5257–5340, 6071).
- **Occlusion / raycasting in rooms: none.** Visibility is purely scroll-window based (`active`, `rotateRestrictionIn/Out`) on positions the camera path was authored to face *(inference from absence)*.
- **Behaviour:** appear/disappear sounds; magnetic rings (cursor attraction 0.01, ring forces .12/.14/.16/.18); open = clip-path reveal (above) with the image fitted to a configured `focusPoint`; auto-scroll locks and centres the hotspot window over 1000 ms; look-around is ramped off around it (§9.6). Xerxes reliefs use a lens shift to make room for text.
- **Overview picking** (`Rr` 14015): transforms under `HitAreas` become AABBs. A mouse ray is tested against each box; press and release on the same box fires `OVERVIEW_BUILDING_CLICK`. Hover fades at 4×dt with a pointer cursor and draws the box tint (`hitArea`, depth pre-pass + EQUAL). DOM labels follow `POST_UPDATE`. Hover is disabled on small viewports and with reduced motion.
- **Minimap:** not live. It is a static thumbnail (`image/minimap.png|webp`) on the "View map" button (20188), with no position or heading logic. The "map" is the 2D illustrated `map-<lang>.jpg` rendered by the `map` shader. The 3D overview is the real navigation map.

---

## 12. Performance engineering

**Scene budgets** (from `data/A2-scene-metadata.json`): very modest.

| Room | Triangles | Vertices | Unique meshes | Renderers | Materials | Textures (+1 lightmap) | Merge groups |
|---|---|---|---|---|---|---|---|
| Gate | 107,143 | 131,598 | 56 | 123 | 18 | 17 | 6 |
| Apadana | 134,947 | 152,492 | 64 | 268 | 17 | 15 | 5 |
| Xerxes | 35,846 | 51,811 | 34 | 289 | 15 | 14 | 4 |
| SE Palace | 31,089 | 42,804 | 26 | 184 | 17 | 15 | 1 |
| Treasury | 20,396 | 25,792 | 17 | 119 | 12 | 11 | 1 |
| Hall | 30,084 | 52,076 | 41 | 341 | 14 | 14 | 0 |
| Overview | 126,977 | 193,572 | 210 | 508 | 12 | 12 | 1 |

**Techniques:**
- **Draw-call reduction:** static non-LOD renderers are merged per material with world transforms and lightmap scale/offset baked in (`$n` 11947). On WebGL2, repeated meshes (columns, capitals) become **instance batches** keyed by mesh → material → cull side, with per-instance lightmap scale/offset and matrix attributes (`Un` 12358). The result is roughly one draw per material plus one per repeated mesh *(inference)*.
- **Culling:** per-frame AABB vs frustum on the sorted renderer list. Batches are rebuilt only when the visible set changes, and the visible-set comparison runs every other frame (`zn.draw`, 12432+). Reflections render only when the floor box is visible and the timeline allows. Hard **distance LOD** pairs switch with no crossfade (`Rn` 11528); LOD renderers are excluded from merging.
- **Device tiers:**

| Condition | Effect |
|---|---|
| `mobile \|\| safari` (Bowser) | `scenes/half/` textures + `LightMap2k` (2048²) |
| `mobile` | `dome/1k`, fog videos 720p |
| viewport width < 920 px | `mobile/` variants of preloader images and intro video (`ji` 4764) |
| WebGL2 && !mobile && !safari | 4× MSAA scene target |
| WebGL2 | instancing; otherwise merged-only WebGL1 path |
| webp probe | `.webp` else `.png`/`.jpg` |
| always | anisotropy 8 (clamped), dt cap 0.05 s |

- **Not present:** DPR cap, dynamic resolution, FPS-based quality (`Ka.averageFps` is computed but never read), KTX2/Basis, geometry compression, workers, `webglcontextlost` handling, `visibilitychange` pausing (it only mutes audio, 22996–23040).
- **Render loop:** rAF always runs. It **renders only when not paused or when the canvas resized**. The app pauses WebGL under full-screen DOM overlays and while the landing page waits. The intro video still draws while paused.
- **Memory hygiene:** one room on the GPU at a time; explicit unload lists; VAOs destroyed; the next room prefetched as `Image`s, decoded but not uploaded.

**Debug and tuning surface** (full list in `data/A2-datgui-params.json`):
- Route **`/webgl`** (route name `WEBGL`, 2475/17654) turns on `da.ENABLED`. That gives logging, dat.gui, the HDR→LDR baker, debug views and the `external` control panel with scene buttons, a timeline scrub, wheel-to-play, `F` to toggle the GUI and Space to play.
- Group defaults: **controls** (useAnimationCamera true, postEnabled true, reflectionEnabled true, gamma 2 [1–4]); scene (roughness .7, specular 1, fresnel .08 [0–.2], fresnelPower 2 [1–5], show lightmap/albedo); **Bloom** (_Threshold .8 [0–2], _PassBoost .5, _Strength .5 [0–2], _HalfRes true, _Contrast .25, _Brightness 1.3 [0–4], _Vignette 1.4 [0–4], _Grain .075 [0–.2], _FlareStrength 1 [0–2]); **torch** (_Opacity .7, _Amp .1, _Frequency 4 [0–6], _Height 3, _Scale .1, _Temporal 4); **dust** (_PointSize .01, _Spread 6, _Additive .4, _Opacity .03, _Amp .25, _Amount 0); **PreloaderEffect** (a .1, b 1.1, unused); **HDRToLDR** (_UseExp false, _BrightnessBeforeExp 1.5, _Brightness 1, _Gamma .5, fileQuality .97); **external** (time, dragRotate 1, overlay, pillarCapBull, overviewVisible, line min .25/max .75, overview shift/scale, shift x/y, camera up/down, overview hover, transition out/in, fog).
- GUI callbacks do **not** fire on creation (`Aa` 7877), so e.g. fresnel stays at the material default 0.15 and gamma at 2.2 until someone touches the GUI.
- `stats.js` is wired (`addStats` loads mrdoob's CDN build) but never called. There are no rendering query flags; `?music`, `?ambient`, `?ui` only set audio volumes (default 0.8).

---

## 13. `github.com/Manal-Jaber/persepolis-duplicate` (read only)

**What it is:** a single commit ("Added resources", Oct 2024) on top of the unmodified **`react-three-next` starter** (create-r3f-app; Next 14, React 18, R3F 8.15, drei 9.92, three 0.160). `app/page.jsx` and `app/blob/page.jsx` are still the starter's Logo/Dog/Duck/Blob demo with drei `View`s. The author copied the mirror's assets into `public/static/`: all seven room JSONs, the seven 4096² `LightMap.webp`, the 28 `scenes/full` textures, `dome/2k`, the preloader images, the two 1080p fog videos, `intro_masked.mp4`, fonts, images and 26 `.ogg` audio files.

**How it loads the JSON scenes and lightmaps: it doesn't.** No source file references `scenes/`, `LightMap`, the JSON or the videos. The only 3D content is `/duck.glb`, `/dog.glb` and procedural demos.

| Aspect | Duplicate | Original | Verdict |
|---|---|---|---|
| Scene loading | none | custom Unity-JSON loader | nothing to compare |
| Tone mapping | `AgXToneMapping` set in `Scene.jsx` | none; hand gamma + a light S-curve | **wrong** for this look: AgX would desaturate and compress the warm highlights |
| Lights | `ambientLight` + two `pointLight`s (`View.jsx` Common) | no realtime lights, lightmaps only | wrong for this look |
| Camera | drei `PerspectiveCamera` fov 40, `OrbitControls` | timeline-baked path, vfov atan(3/aspect), drag/hover layer | not started |
| Scroll | `src/templates/Scroll.jsx` imports `@studio-freight/lenis`, which is **not in package.json**, and nothing imports the template | smooth-scrollbar, damping .1 | dead template code |
| Post | `usePostprocess.jsx` ripple demo (fullscreen triangle, 4× MSAA RT, depth texture), unused; passes a legacy `encoding: gl.encoding` option (undefined in three 0.160) | bloom + grade | the fullscreen-triangle pattern matches the original's blit, nothing else |
| Multi-view | drei `View` + `tunnel-rat` scissor views | one full-screen canvas | irrelevant |

**Reusable:** only the copied assets (as a **local test fixture** for a Unity-JSON loader, keeping Getty's copyright in mind) and generic starter bits (a fullscreen-triangle post pattern, Next + R3F wiring). Nothing Persepolis-specific was implemented.

### 13.1 If you want an R3F/three r186 loader for these JSONs (study fixture), or the same pattern for yoKi's Blender GLB
*(My recipe; verified against three 0.186.0 sources in `scripts/A2/three-ref/`.)*
1. **Geometry:** per `meshes[i]` build a `BufferGeometry`: `aPos` → `position` (3), `aUV0` → `uv` (2), `aUV1` → **`uv1`** (2), `aNormal` → `normal`, `aTangent` → `tangent`, `aColor0` → `color`, plus `setIndex(Uint16Array|Uint32Array)`. Build `Object3D`s from `transforms` (position, quaternion xyzw, scale; parent by `parentId`) and set **`root.rotation.y = Math.PI`**.
2. **Lightmap offsets:** each `models[k].lightmapScaleOffset` applies per renderer. Either **bake it into a cloned `uv1`** (`uv1' = uv1 * so.xy + so.zw`, as the original merger does), or give each renderer a `lightMap` clone with `offset`/`repeat` (clones share `texture.source`, so a single GPU upload). Then merge static meshes per material (`BufferGeometryUtils.mergeGeometries` after `applyMatrix4`) and/or `InstancedMesh` for repeated columns. yoKi's GLB route: bake the lightmap in Blender to the second UV map; glTF loads it as `uv1`.
3. **Material:** `MeshBasicMaterial({ map, lightMap })` with `lightMap.channel = 1`. **In r186, MeshBasicMaterial multiplies the lightmap by `lightMapIntensity * RECIPROCAL_PI`** (`meshbasic.glsl.js` line 91), so set `lightMapIntensity = Math.PI` for a plain multiply.
4. **Colour pipeline** to match the look *(inference)*: albedo `SRGBColorSpace`; lightmap `NoColorSpace` **squared in the shader** (the original stores √HDR), e.g. an `onBeforeCompile` replacement of the `lightMapTexel` read with its square. Use `renderer.outputColorSpace = SRGBColorSpace` and **`NoToneMapping`**. This reproduces display ≈ albedo_sRGB × HDR^(1/2.2), the original minus its 0.909 lift on albedo.
5. **Grade** (postprocessing Effect, run after output encoding, or convert to display space inside the effect): `c = sqrt(s)` → `mix(c, smoothstep(0,1,c), .25)` → `s = c²` → `s *= (1 − |uv−.5|²·1.4)·1.3` → `s += (hash(frag, frame) − .33)·.075`. Add bloom with threshold .8 and a strength curve keyed to the scroll timeline.
6. **Fog:** three's `FogExp2` squares the distance term. To match, write `exp(−d·0.03·p)` toward a grey of about 0.8² = 0.64 display value in a fog chunk, ramped over the first and last 2 timeline seconds (scroll-scrubbed).
7. **Camera:** sample the authored path (Blender camera → GLB animation, or the JSON tracks) with **linear interpolation at 60 Hz keys**; `t = mapScrollToTimeline(progress)` with flat hold segments. Then compose yaw/pitch offsets with Euler order `YXZ` on top of the authored yaw/pitch (no roll), with the drag/hover/inertia/recentre-by-scroll rules from §9.6. Set `camera.fov` from `atan(3/aspect)` in degrees each resize. Do lens shifts with **`camera.setViewOffset(W, H, xPx, 0, W, H)`**, where `xPx ≈ x / (2·tan(hfov/2)) · W` (Persepolis' 0.35 ≈ 17% of width on 16:9).
8. **DOM hotspots:** in a `useFrame` after the camera update, `v.project(camera)` → write `transform` straight to element refs (no React state), as the original does on `POST_UPDATE`.
9. **Transitions:** `VideoTexture` on a full-screen quad, alpha = red × smoothstep(0, .1, p), over white, with the same grain/vignette. Load the next room while the screen is white.
10. **Hardening Persepolis lacks:** `dpr={[1, 1.5–2]}`, a context-loss handler, `frameloop="demand"` with `invalidate()` while static, and glTF + meshopt/Draco + KTX2 in place of 10 MB JSON.

---

## 14. Clever, unusual, worth stealing

1. **Scroll scrubs a pre-authored camera film, with data-driven holds.** Each room is a list of `{scroll:[a,b] → camera:[c,d]}` segments. Gaps between segments are holds where a hotspot plays. The authored path decelerates into every hold, so a linear mapping still feels eased.
2. **Recentre in proportion to scroll progress, not time.** Users can look around freely while reading; the moment they scroll, the director takes the camera back. This single rule balances agency and direction.
3. **Lens shift (off-axis frustum) for UI composition.** It moves the subject aside for a text panel without moving the camera or bending verticals.
4. **Grab-the-world drag (1 FOV per screen width) plus a tiny velocity-based hover drift.** It feels physical without parallax wobble, with 0.5 s linear inertia and a 10°/frame cap.
5. **Gamma juggling with √-encoded lightmaps** gives near-linear lighting from 8-bit textures and an 8-bit target, with no sRGB formats or float buffers, and squeezes more shadow detail into 8 bits.
6. **Timeline as the single source of truth:** camera, bloom strength/threshold, floor-reflection toggle, material opacities, visibility and "solo" highlights are all keyframed in Unity and scrubbed by scroll.
7. **A fake world-anchored sun glow that appears only when bloom is keyed off**, so sun-facing shots never look flat.
8. **Albedo-driven reflection roughness:** the mip level of a blurred planar-reflection chain is picked from the marble's red channel, so polished veins look sharper.
9. **Two-layer fog transition:** a shader distance fog scrubbed in timeline time plus a 2–4 s fog-video luminance mask over white, with grain/vignette matched to the 3D grade. Loading hides behind white.
10. **A film-to-realtime handover through a chroma-keyed H.264 intro:** scroll scrubs 80%, then the last 20% plays out as the wall drops away to reveal the live scene. Works in every browser with no alpha-video codec.
11. **A preloader that is half load, half user scroll:** a 2.5D depth-mapped photo develops out of height fog, so waiting feels like the first scene.
12. **Solo pass for artefacts:** grey overlay × timeline curve, `clearDepth`, redraw only the highlighted object.
13. **Depth pre-pass + `EQUAL`** for transparent layers and hover boxes, with no double blending.
14. **An in-app art pipeline:** the `/webgl` route bakes HDR lightmaps to webp in the browser and exposes every grade constant in dat.gui.
15. **Inscription reading sweep** synced to voice-over progress (30 lines, additive 0.15).

Do **not** copy: the uncapped DPR, the lack of context-loss handling, UA sniffing for quality, raw-JSON geometry, and the always-on rAF.

---

## Appendix: files produced by A2

| Path | What |
|---|---|
| `notes/A2-webgl-camera.md` | this report |
| `data/A2-camera-paths.json` | per room: clip, duration, transform chain, key counts, path length, height range, speeds, **0.25 s samples** (pos, world pos, yaw, pitch, speed, height above geometry) |
| `data/A2-scroll-camera-mapping.json` | per room: scroll segments and holds with screens, timeline seconds, metres, yaw per screen, hotspot windows, components |
| `data/A2-camera-controller.json` | every camera/controller constant (AnimationCamera, drag/hover/inertia/clamps/recentre, gyro, overview cam, scroll driver) |
| `data/A2-renderer-config.json` | context attributes, colour pipeline, render targets, draw loop/order, device tiers, asset sizes |
| `data/A2-shader-inventory.json` | all shaders: module/line, uniforms, switches, purpose, paraphrased technique, pseudo-code; material-flag → define table |
| `data/A2-datgui-params.json` | all dat.gui groups and params with defaults and ranges, debug inputs |
| `data/A2-scene-metadata.json` | per room counts, materials + properties, textures, merge groups, scene references, named/hotspot transforms, torches, components, clips |
| `data/A2-timeline-tracks.json` | per room transform-track stats and all non-transform tracks (bloom, reflections) with keys |
| `beautified-A2/{app.js,vendors.js,6.js}` | beautified bundles (line references above) |
| `beautified-A2/glsl/` | 32 extracted GLSL files + `_index.json` (reference only) |
| `scripts/A2/` | `modmap.js`, `topdecls.js`, `extract_glsl.js`, `extract_config.js`, `scene_schema.py`, `extract_scenes.py`, `scroll_mapping.py`, `glsl_inventory.py`, `build_shader_inventory.py`, `frame_stats.py`, `lightmap_stats.py`, `verbatim_check.py` (confirms no ≥25-char GLSL line is copied into these notes); outputs `app-modmap.tsv`, `vendors-modmap.tsv`, `app-859-decls.tsv`, `zr-full.json`, `glsl-identifiers.json`; `tmpframes/` (sampled video frames); `three-ref/` (three 0.186.0 tarball for verification) |
