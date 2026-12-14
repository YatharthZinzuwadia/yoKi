# A3: Asset forensics and payload accounting

> Deep-dive 04 (every asset file and the payload) of the Persepolis Reimagined teardown (2026-12-14). Start with the summary: [persepolis-getty-analysis.md](../persepolis-getty-analysis.md).
> Paths such as `data/…`, `scripts/…`, `beautified-…/` and `seq/…` point into the research workspace, which is kept in the project files under `Claude outputs/persepolis-recon/` (not in this repo). Screenshots named `NNN-…` are frames of the desktop walkthrough; a curated set is in [`shots/desktop/`](shots/desktop/), the full 140-frame set is in the project files.

**Subject:** Persepolis Reimagined (persepolis.getty.edu, Getty with Media.Monks, 2022). Mirrored build `version/1654001264885`: 128 files, 139,624,622 B.

**Scope.** I measured every file in the mirror. I grepped `js/app.js` only to confirm how and when a file is used. Other agents cover the UI code (A1), the WebGL and camera code (A2), and the live run in a headless browser (A4).

**Conventions**
- MB means 10^6 bytes. Byte counts are exact unless marked *est*.
- **(inference)** marks a conclusion drawn from the data, not read directly from code or metadata.
- `app.js @N` is a character offset in the minified `js/app.js`. A1 cites line numbers of a prettified copy instead.
- Every picture referenced here is a downscaled analysis visual in `shots/assets/` (≤ 1600 px wide, < 400 KB). No original site asset was copied out of the mirror.
- Scripts are in `scripts/A3/`. Every Python script that reads the mirror was run with `python3 -I`, and the mirror paths were passed as arguments.

---

## 0. Key findings

1. **The 3D format is a custom Unity-to-JSON export, not glTF.** The seven plain-text JSON files total 39.3 MB, and 94–98 % of each file is mesh arrays written as 3-decimal numbers. Brotli-11 brings the set to 4.82 MB (12 %). The same geometry as meshopt GLB is 4.21 MB with brotli, and as Draco 2.81 MB with gzip. So a binary format would mostly save parse time and memory; the download saving with brotli is small.
2. **Lighting is 100 % baked.** No scene contains a light. Each room ships one 4096² RGB WebP lightmap (2.0–4.5 MB); mobile and Safari get a 2048² `LightMap2k` instead. Torches are empty transforms that the engine draws as sprites. In the open-air bakes the sun comes from azimuth ≈ −102…−116° at 18–36° elevation. The sky photo agrees on azimuth (−110°) but puts the sun lower (6°), at golden hour.
3. **Textures are few but large.** There are 28 WebPs totalling 23.1 MB. Three 4096² maps hold 69 % of those bytes: the Overview ground plane (8.2 MB) and two stair textures (7.7 MB together). Nothing is GPU-compressed, so a room needs an *est* 185–364 MB of GPU memory as RGBA8 with mips, lightmap included. KTX2 would cut that 4–8×.
4. **The intro video is all-intra.** It is 26.7 MB of H.264 with 425 keyframes in 425 frames, so a scroll can seek to any frame cheaply. In its last seconds the sky turns pure chroma green (≈ RGB 16,255,6), and a shader keys that out to reveal the WebGL room behind it.
5. **Audio is file-based and heavy.** There are 26 OGG files (13.68 MB, 570 s). All of them are downloaded and decoded during the loader, which takes *est* 200–218 MB of Float32 PCM. The room music loops sit at −40 LUFS, very quiet; the intro loop is at −26 LUFS.
6. **First visit on desktop:** 46.7 MB must arrive before the loader ends, and another 43.4 MB (intro video plus room 1) before scrolling unlocks. At 10 Mbps that is ≈ 29–37 s to the end of the loader and ≈ 58–72 s until room 1 plays; the range runs from brotli to no compression. **Mobile *est*:** 18.5–27 s and 43–57 s. If the unmirrored mobile intro video were tiny, room 1 would take ≈ 22–36 s. On mobile, audio is ≈ 59 % of the loader's bytes.
7. **The accounting matches A4's recorded network log of the mirror byte-for-byte.** A4's loader step is 93,788,102 B, room 1 is 16,674,537 B, and the Apadana step is 16,284,891 B (§10.6).
8. **Rooms after the first cost 4.5–13.9 MB each** (raw; 3.1–7.6 MB with brotli JSON). Each is preloaded while the previous room plays, and a texture pool keeps shared materials between rooms.
9. **Two Latin fonts do all the typography.** Headings use Maghfirea, a display face by Salsabiyl Studios sold on Creative Market (28 KB). The UI uses Graphik Regular by Commercial Type (37 KB). The CSS declares 12 faces in 11 families; 8 of those faces, Sabon Next and Graphik Medium among them, are not in the mirror.
10. **Compared with yoKi:** yoKi already ships GLB with meshopt for the cast, 1K WebP textures, no audio files and realtime lights. Its whole `public/` (21.6 MB) is smaller than Persepolis's loader set alone (§11).

---

## 1. Scene JSONs (`static/webgl/scenes/<Room>/<Room>.json`)

### 1.1 Format

- **Exporter.** A custom Unity → WebGL exporter (Media.Monks in-house). Each room is one compact JSON with no whitespace: re-serialising it gives the same size to within 29 B. The engine `JSON.parse`s the text from an XHR (`ja.loadText`, `app.js @359363`) and builds its own vertex arrays.
- **Top-level keys:** `name`, `transforms`, `animators`, `clips`, `materials`, `meshes`, `models`, `textures`, `lods`, `highlightedItems`, `visibilityGroups`, `sandsOfTime`, `mergeGroups`, `sceneReferences`.
- **`transforms`:** `{name, id, parentId, position[3], rotation[x,y,z,w], scale[3]}`. This is the full Unity hierarchy, including empties. Negative ids are runtime or prefab instances; LOD pairs reference them.
- **`meshes`:** `{name, instanceId, indices[], attributes[{name, stride, data[]}]}`. Attributes are only `aPos` (3), `aNormal` (3), `aUV0` (2) and `aUV1` (2, the lightmap UV). There are no tangents, vertex colours or skinning data. All meshes are indexed triangle lists. No mesh exceeds 65,535 vertices (the largest has 28,440, in Apadana), so 16-bit indices are always enough. A Unity mesh with several materials is split into one mesh entry per material.
- **Normals are partial.** `aNormal` is present only on meshes whose material uses fake specular (`_Specular` > 0) or a normal map **(inference: true for every sampled mesh)**. The Overview has no normals at all.
- **Numbers** are plain JSON decimals rounded to 3 places: millimetres for positions, 1/1000 for UVs and normals. Each file holds 0.28–1.74 M numeric tokens at 4.63–4.94 characters each, so about 5.8 B per value including the comma. A float32 needs 4 B, and a quantised int16 needs 2 B.
- **`materials`:** `{name, id, shaderName, properties[{name, sValue, vValue}]}`. The only parameters used are:

  | Parameter | Values |
  |---|---|
  | `_MainTex` | texture name |
  | `_DetailTex` | always `detail` |
  | `_Specular` | 0 ×43, 0.2 ×22, 0.25 ×2, 0.3 ×4, 0.4 ×5, 0.5 ×5 |
  | `_Color` | e.g. water (0.712, 0.846, 1.0), reflection blocker (0.321, 0.138, 0.152) |
  | `_LightmapAmount` | 1 |
  | `_NormalMap` | `Mat_PillarGodNormal` |
  | `_Opacity` | 0.326 (transparent water) |

- **Shaders** (counts summed over rooms):
  - `Webgl/LightmapTextured` (77)
  - `LightmapTexturedATC` (alpha-to-coverage foliage, 6)
  - `PartialLightmapColor` (white scale-reference figures, 5)
  - `UnlitColor` (5)
  - `LightmapTexturedNormal` (4)
  - `UnlitMultiply` (2)
  - `LightmapVegetation` (2)
  - `TransparentOpacityColor` (2)
  - `LightmapColor` (water, 1)
  - `UnlitTextured` (Overview terrain, 1)
- **`textures`:** names only, each with `{clamp:false, mipmap:true, filterLinear:true}`. The engine resolves the file as `scenes/{full|half}/<name>.webp|jpg` (`app.js @489950`).
- **`models`** (one renderer each): `{meshId, materialId, transformId, animatorId, isStatic, isLod, bbExtents, bbCenter, lightmapScaleOffset, lightmapIndex}`.
  - Every lit model uses `lightmapIndex 0`, so there is one atlas per room. 110–378 distinct atlas rectangles cover ≈ 100 % of the atlas (rectangle area sum 0.96–1.14).
- **Instancing is by reference.** One `meshId` serves many models: `treeA` ×74 in the Overview, `Pillar_Bull_Lod4` ×81 in the Hall of 100 Columns. The engine also has `useDynamicInstancing` (on for rooms, off for the Overview) and `mergeGroups`, which are static-batching sets.
- **Cameras and lights.** No camera or light component is exported. `Main Camera` is an empty transform that the single animation clip drives. There are no light objects at all: lighting is the lightmap, plus a fixed fake-specular direction in the shader (A2).
- **No `userData`.** Instead there are extra blocks:
  - `lods` (`id0`, `id1`, `distance`)
  - `highlightedItems` (ids plus `t0`/`t1` timeline window)
  - `visibilityGroups` and `sandsOfTime` (empty in all 7)
  - `mergeGroups`
  - `sceneReferences` (`timelineName`, `bloomStrength` 0, `bloomThreshold` 0.8, `floorReflectionEnabled` 1, `reflectionObjectIds`)
- **`clips`:** one clip per room. Tracks hold per-channel key times and values: `Position.x/y/z`, `Rotation.x/y/z/w`, and `Float` tracks for `_bloomStrength`, `_bloomThreshold` and `_floorReflectionEnabled`. The clip's time axis is the room's normalised scroll timeline (A2). **(inference)** The keys look like a 60 Hz bake of a Unity Timeline with keyframe reduction applied.
- **One world frame.** All seven scenes share a single world frame: the rooms are cut out of one master scene. For example, the Overview's room hotspots sit at the coordinates of the room geometry. `bbCenter` is stored with x and z negated relative to the transform positions (**inference:** a left-/right-handed conversion was applied to transforms but not to the bounds).

### 1.2 Per-room numbers

Columns:
- *uniq v/t* counts each mesh once.
- *rend v/t* sums over every model, counting both LOD levels, so it is an upper bound for one frame.
- *depth* is the maximum hierarchy depth.
- *extent* is the world bounding-box size in metres.

| Room | bytes | gzip-6 | br-11 | transforms | depth | meshes | models (static) | uniq v / t | rend v / t | mats | tex | lods | mergeGroups | refl. objs | clip s / keys | extent m |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Overview | 10,498,779 | 2,157,850 | 1,382,046 | 658 | 5 | 210 | 508 (507) | 193,572 / 126,977 | 382,474 / 285,120 | 12 | 12 | 0 | 1 (113 ids) | 0 | 60.0 / 23 | 2,087×240×2,107 |
| Gate of All Nations | 8,357,137 | 1,595,294 | 1,009,077 | 130 | 4 | 56 | 123 (120) | 131,598 / 107,143 | 312,390 / 244,849 | 18 | 17 | 4 | 6 | 20 | 61.13 / 5,487 | 390×82×294 |
| Apadana | 10,100,968 | 1,986,088 | 1,151,629 | 387 | 5 | 64 | 268 (267) | 152,492 / 134,947 | 673,986 / 614,803 | 17 | 15 | 16 | 5 | 46 | 63.77 / 6,315 | 209×26×208 |
| Palace of Xerxes | 2,901,631 | 550,334 | 352,846 | 297 | 4 | 34 | 289 (287) | 51,811 / 35,846 | 457,334 / 532,937 | 15 | 14 | 96 | 4 | 44 | 27.03 / 2,327 | 62×14×141 |
| South-Eastern Palace | 2,575,052 | 534,594 | 345,839 | 253 | 4 | 26 | 184 (181) | 42,804 / 31,089 | 286,186 / 241,507 | 17 | 15 | 0 | 1 | 45 | 34.40 / 1,753 | 26×9×57 |
| Royal Treasury | 1,623,274 | 338,719 | 224,882 | 119 | 2 | 17 | 119 (118) | 25,792 / 20,396 | 224,441 / 199,086 | 12 | 11 | 0 | 1 | 18 | 12.00 / 1,001 | 32×9×25 |
| Hall of 100 Columns | 3,263,965 | 574,865 | 354,322 | 624 | 5 | 41 | 341 (340) | 52,076 / 30,084 | 355,249 / 305,771 | 14 | 14 | 0 | 0 | 120 | 12.98 / 1,020 | 91×26×194 |
| **Total** | **39,320,806** | **7,737,744** | **4,820,641** | | | | | | | | | | | | | |

**Byte split.** Mesh arrays are 94.0 % (Hall) to 98.3 % (Gate) of each file. For example, the Gate of All Nations holds 1.58 MB of indices, 2.64 MB `aPos`, 1.55 MB `aUV0`, 1.04 MB `aNormal` and 1.40 MB `aUV1`. Transforms, clips and models add ≤ 0.22 MB per room. Gzip-6 gives 17.6–20.9 % of raw; brotli-11 gives 10.9–13.9 %.

**Attribute sets** (number of meshes per set):

| Room | `aPos aUV0 aUV1` | `aPos aNormal aUV0 aUV1` | `aPos aUV0` | `aPos aNormal aUV0` |
|---|---|---|---|---|
| Overview | 209 | – | 1 | – |
| Gate of All Nations | 34 | 19 | 1 | 2 |
| Apadana | 37 | 24 | 3 | – |
| Palace of Xerxes | 18 | 10 | 6 | – |
| South-Eastern Palace | 19 | 6 | 1 | – |
| Royal Treasury | 10 | 6 | 1 | – |
| Hall of 100 Columns | 21 | 17 | 2 | 1 |

### 1.3 What is modelled (from mesh, transform and material names)

| Room | Content (instance counts in brackets) |
|---|---|
| **Overview** | Whole-site model for the menu map. A ≈ 2 km terrain `LandScape` (15,021 tris), unlit with the 4K `Mat_GroundPlane4k`. Every building at LOD 3–5 (pillars `Pillar_A_Large_Lod4` ×40, `Pillar_Bull_Lod5` ×26, …). Trees `treeA` ×74 and `treeB` ×38. Water (`LightmapColor`). Hit-area empties per room for picking: `Apadana_Hit` (30, 24.7, 46.9), `RoyalTreasury_Hit` (197.1, 13.2, 193.7), `HallOf100Columns_Hit` (168.9, 17.9, 73.9), `GateOfAllNations_Hit0–6`, `PalaceOfXerxes_Hit`, `SouthEasternPalace_Hit`. |
| **Gate of All Nations** | Hero column `Pillar_A_Large` (21,092 tris) plus LODs; two lamassu `Lion` (11,624 tris ×2); two `Bull` (3,822 ×2); grand stairway `Stairs` (11,026 ×2); procession-way plaza (10,948); doors `Door_S_Right` ×6; `Firestand_Hanging` ×4; 6 white scale-reference guards `persepolis_guard_standing_v01`; inscriptions (`UnlitMultiply` over `inscriptionMultiply`); walls and backdrop buildings. |
| **Apadana** | Audience hall column field (`Pillar_ApaInside_Lod2` ×36, `Pillar_Bull_Lod2–5` ×67); hero column 21,092 tris; lion-head capital 18,122 tris plus `LionHead_LOD1` ×12; north stairs 16,740 tris ×2; bull-capital pillar 10,940 tris; `Door_S_Left` ×12; `pistachioTree` ×9; guards ×4; 12 torches. A `PillarLionSwap` object is animated by code. |
| **Palace of Xerxes** | Bull-capital and D-type pillars at LOD1 (×60 each) and LOD2/4 (×48 each); stairs with the 4K `hadish_stairs`; planters and pistachios ×5; guards ×6; 8 torches. |
| **South-Eastern Palace** | Courtyard garden: 5 bush meshes (70 instances), blue babiana flowers ×14, pistachio ×3; window frames ×15; pillars; transparent water; an "aristocrat" scale figure (3,200 tris); King-and-attendant relief (`UnlitMultiply`); 12 torches. |
| **Royal Treasury** | 16 bull-capital plus 16 C-type pillars; garden (bushes ×64, flowers ×8, pistachio ×4); water quad; one baked-look unique texture `RoyalTreasury_Basecolour`. Shallowest hierarchy (depth 2). |
| **Hall of 100 Columns** | 100 columns as LOD meshes (`Pillar_Bull_Lod4` ×81, `Pillar_Bull_Lod3` ×37, `Pillar_D_Large_Lod1/2/3` ×37/59/38); ceiling beams; doorways and doors; 25 torches; guards ×4. Its timeline is named `Thronehall`. |

### 1.4 Cameras, markers and empties (world positions in metres)

**Camera paths.** "Path" is the length of the animated `Main Camera` path; start and end positions are sampled from the clip.

| Room | Path | Start → end | Eye height | Notes |
|---|---|---|---|---|
| Overview | – | – | – | No path: `CameraPivot` (109.2, 17, 57.4) is rotated (23 keys over 60 s) with `Main Camera` (109.2, 156.2, −178.8) as its child. Clip events: `started` at 0.37 s, `dummyEvent` at 10.08 s. |
| Gate of All Nations | 141.5 m | (−20.6, 0.6, −78.4) → (18.8, 1.9, −62.9) | 0.6–5.3 m | Yaw −125…120°, pitch 0–47°. |
| Apadana | 266.7 m | (18.2, 0.2, −39.3) → (72.7, 4.4, 46.7) | −0.4…17.7 m | Yaw range > 360° (orbit). |
| Palace of Xerxes | 105.6 m | (63.2, 1.2, 165.2) → (41.9, 1.2, 209.1) | 0.9–1.3 m | |
| South-Eastern Palace | 62.7 m | (131.1, 1.8, 203.5) → (134.1, 0.9, 154.3) | 0.9–1.9 m | |
| Royal Treasury | 23.3 m | (201.4, 1.3, 186.5) → (222.2, 0.9, 186.5) | 0.9–1.3 m | Ends turned ≈ 180°. |
| Hall of 100 Columns | 67.4 m | (156.5, 1.66, 12.6) → (172.3, 1.66, 65.3) | 1.66 m, constant | Straight dolly, then a 90° turn. |

**Timeline float tracks.**
- *Bloom:* Gate ramps from 11.05 s; Apadana 0 → 0.5 at 46.6–48.8 s; Xerxes to 0.6 at 19.6 s; Hall to 0.6 at 5.98 s; South-Eastern Palace 0.5 between 4 and 10 s.
- *Floor reflection:* Apadana switches it on at 26.2 s.
- *Highlights:* Apadana has one `highlightedItems` entry (t 28–38.5 s) and the South-Eastern Palace one (t 27–32 s).

**Hotspots** (empties named `Hotspot*`; the room UI anchors its cards on them):

| Room | Hotspots |
|---|---|
| Overview (menu pins) | GateOfAllNations (18.1, 34.7, −78.0), Apadana (34.4, 43.3, 49.3), PalaceOfXerxes (42.4, 34.7, 197.4), SouthEasternPalace (125.4, 25.4, 212.8), RoyalTreasury (194.4, 22.1, 159.4), HallOf100Columns (169.6, 32.0, 76.8) |
| Gate of All Nations | HotspotBull (0.4, 4.74, −75.67), HotspotLamassus (33.38, 7.09, −80.62), LineHighlighter (34.89, 9.06, −76.29) |
| Apadana | HotspotCenterRelief (28.73, 0.55, −19.63), HotspotSandsOfTime (20.87, 0.62, 44.24), LineHighlighter |
| Palace of Xerxes | ReliefGiftBearer (29.15, 2.56, 154.78), ReliefPersianGuard (30.92, 1.39, 154.69), ReliefLionAndBull (55.37, 0.91, 154.65) |
| South-Eastern Palace | ArcherEarring (134.23, 1.62, 156.88), ArcherBracelet, ArcherPlaque, KingAndAttendant (133.31, 2.25, 179.79) |
| Royal Treasury | ReliefGiftGiving (227.35, 1.44, 186.23), Akinakes (227.35, 0.85, 188.48), PastPresent (animated) |
| Hall of 100 Columns | HotspotPresentDay (202.97, 2.86, 65.35) |

**Torches.** `Torch0…n` empties: Gate 4 (≈ 15–22, 4.0, −75…−82), Apadana 12, Xerxes 8, South-Eastern Palace 12, Hall 25. The engine draws them as procedural sprite quads and adds the `ambient-fire-torch` sound zones.

### 1.5 Size as GLB + meshopt / Draco (measured) and KTX2 (estimated)

**Method.**
1. `scripts/A3/scene_to_glb.py` converts each JSON's geometry to a plain GLB: float32 attributes, u16 indices, one node per model, meshes shared between models. Materials are names only; camera clips are left out (they are ≤ 98 KB of JSON per room).
2. gltf-transform 4.5.1 with default settings then produced three variants:
   - `quantize`: positions 14 bit, normals 10 bit, UVs 12 bit.
   - `meshopt`: quantize plus `EXT_meshopt_compression`.
   - `draco`: edgebreaker at the same bit depths.
3. The scratch GLBs were deleted after measuring.

| Room | JSON raw | JSON br-11 | GLB raw | GLB br-11 | quantized | meshopt raw | meshopt gz-6 | meshopt br-11 | Draco raw | Draco gz-6 |
|---|---|---|---|---|---|---|---|---|---|---|
| Overview | 10,498,779 | 1,382,046 | 6,355,484 | 1,389,560 | 4,701,700 | 2,988,048 | 1,458,714 | 1,353,649 | 1,051,500 | 781,164 |
| Gate of All Nations | 8,357,137 | 1,009,077 | 4,996,332 | 1,062,921 | 3,518,008 | 1,766,784 | 805,590 | 720,996 | 649,680 | 529,142 |
| Apadana | 10,100,968 | 1,151,629 | 6,065,164 | 1,209,481 | 4,268,992 | 2,166,548 | 1,031,224 | 917,802 | 878,452 | 720,979 |
| Palace of Xerxes | 2,901,631 | 352,846 | 1,759,172 | 358,179 | 1,228,388 | 702,472 | 345,532 | 320,803 | 288,600 | 203,089 |
| South-Eastern Palace | 2,575,052 | 345,839 | 1,622,440 | 363,135 | 1,079,008 | 622,076 | 378,067 | 347,542 | 281,500 | 224,334 |
| Royal Treasury | 1,623,274 | 224,882 | 1,014,064 | 233,505 | 685,560 | 413,212 | 238,627 | 219,896 | 181,632 | 144,176 |
| Hall of 100 Columns | 3,263,965 | 354,322 | 2,035,740 | 355,015 | 1,396,664 | 795,108 | 361,580 | 327,075 | 309,332 | 210,034 |
| **Total** | **39,320,806** | **4,820,641** | **23,848,396** | **4,971,796** | **16,878,320** | **9,454,248** | **4,619,334** | **4,207,763** | **3,640,696** | **2,812,918** |

**What this means.**
- Brotli-11 JSON (4.82 MB) is already about as small on the wire as a meshopt GLB with gzip (4.62 MB). Draco is 1.7× smaller (2.81 MB).
- The real cost of JSON is on the client:
  - It downloads 39.3 MB uncompressed if the server does not compress.
  - It parses roughly 6.6 M numeric tokens into JS numbers before copying them into typed arrays.
  - It holds 10.5 MB strings and object graphs in memory.
- With GLB plus meshopt, the buffers go straight to the GPU.
- **Precision caveat:** gltf-transform quantises per mesh. Over the 2.1 km Overview terrain, 14 bits means ≈ 13 cm steps. Room meshes would land at mm–cm precision.

**KTX2.** Not measured: there is no `toktx` or `basisu` in the sandbox. Back-of-envelope from `data/A3-vram-estimate.json`, GPU memory with full mips, lightmap included:

| Room | Texture MP + lightmap MP | RGBA8 (as shipped) | UASTC → BC7/ASTC (1 B/px) | ETC1S → BC1/ETC1 (0.5 B/px) | Mobile half-res RGBA8 |
|---|---|---|---|---|---|
| Overview | 37.2 + 16.8 | 288 MB | 72 MB | 36 MB | 72 MB |
| Gate of All Nations | 51.4 + 16.8 | 364 MB | 91 MB | 45 MB | 91 MB |
| Apadana | 46.9 + 16.8 | 339 MB | 85 MB | 42 MB | 85 MB |
| Palace of Xerxes | 45.0 + 16.8 | 330 MB | 82 MB | 41 MB | 82 MB |
| South-Eastern Palace | 29.2 + 16.8 | 245 MB | 61 MB | 31 MB | 61 MB |
| Royal Treasury | 17.9 + 16.8 | 185 MB | 46 MB | 23 MB | 46 MB |
| Hall of 100 Columns | 33.0 + 16.8 | 266 MB | 66 MB | 33 MB | 66 MB |

The Overview menu scene stays loaded the whole time, so its textures stay resident next to the current room's. Shared textures count once, through the texture pool **(inference from the code)**.

KTX2 file sizes **(rule-of-thumb inference, not measured):**
- ETC1S comes out about the size of these WebPs (≈ 0.6–2 bpp). It shows block artefacts on smooth lightmap gradients.
- UASTC with zstd is ≈ 2–3× larger on disk but near-lossless.

**Whole-site estimate (inference):** a GLB + meshopt + KTX2 (ETC1S) build would be ≈ 4.2–4.6 MB of geometry plus ≈ 40–46 MB of textures and lightmaps on the wire. That is roughly the same download as today with brotli. It would need 4–8× less GPU memory and almost no parse time.

---

## 2. Lightmaps (`scenes/<Room>/LightMap.webp`)

**Format.** All seven are 4096×4096 RGB, lossy VP8, with a 536-byte ICC v4.3 "sRGB" profile and no XMP. Lossy at 0.96–2.14 bpp. The black background is unused atlas space.

**Where they come from (inference).**
- The ICC profile matches what Chrome writes with `canvas.toBlob`.
- The engine contains a debug-only HDR→LDR tool (`HDRToLDR`, created only when debug is enabled). It loads a Unity `.hdr`, writes `pow(c × 1, 0.5)`, and saves `LightMap.webp` (quality 0.97) and `LightMap2k.webp` (half-res).
- A re-encode at q 97 reproduces the shipped sizes to within 1–5 %.
- So the lightmaps are probably square-root-encoded HDR bakes exported from the browser.

**Shading model (A2 has the shader detail).**
- Materials sample albedo and lightmap with `_Gamma = 2`, i.e. `pow(x, 1/2)`, and the post pass squares the result. So on screen, albedo_file × lightmap_file acts as a plain multiplier, then `_Brightness 1.3`, vignette, grain and bloom (threshold 0.8) are applied.
- Lightmap UVs are sampled with V flipped (1 − v). I confirmed this geometrically: with the flip only 0.8–4 % of triangles land on black background, against 6.6–21 % without it.

**Statistics** (used texels only; luminance from file values):

| Room | Bytes | bpp | Used | Mean L | p5 / p50 / p95 | p95/p5 | R/B mean | Brightest 10 % RGB | Darkest 20 % R/B | Clipped |
|---|---|---|---|---|---|---|---|---|---|---|
| Overview | 4,480,084 | 2.14 | 90.6 % | 0.387 | 0.031 / 0.303 / 0.960 | 30.6 | 1.23 | (0.967, 0.927, 0.776) | 1.46 | 6.2 % |
| Gate of All Nations | 2,618,626 | 1.25 | 80.7 % | 0.299 | 0.029 / 0.223 / 0.842 | 28.6 | 1.31 | (0.918, 0.806, 0.728) | 2.36 | 4.3 % |
| Apadana | 3,425,546 | 1.63 | 92.4 % | 0.274 | 0.022 / 0.182 / 0.956 | 44.5 | 1.24 | (0.954, 0.922, 0.831) | 2.59 | 5.4 % |
| Palace of Xerxes | 2,795,028 | 1.33 | 87.8 % | 0.218 | 0.017 / 0.118 / 0.789 | 47.0 | 1.26 | (0.805, 0.804, 0.764) | 2.76 | 2.5 % |
| South-Eastern Palace | 2,356,546 | 1.12 | 85.8 % | 0.221 | 0.026 / 0.132 / 0.742 | 28.2 | 1.17 | (0.808, 0.734, 0.772) | 1.96 | 1.4 % |
| Royal Treasury | 2,005,842 | 0.96 | 83.0 % | 0.218 | 0.017 / 0.158 / 0.669 | 39.1 | 1.05 | (0.688, 0.699, 0.703) | 1.65 | 0.4 % |
| Hall of 100 Columns | 3,394,734 | 1.62 | 91.0 % | 0.202 | 0.016 / 0.113 / 0.769 | 48.4 | 1.40 | (0.805, 0.761, 0.698) | 2.97 | 2.4 % |

**Sun direction.** I classified every lightmapped triangle by its face normal and took the median luminance per axis class (`data/A3-lightmap-sun.json`):

| Room | −X | +X | +Y (up) | −Y (down) | +Z | −Z | Best-fit sun (az from +Z toward +X, el) |
|---|---|---|---|---|---|---|---|
| Overview | **0.94** | 0.28 | 0.74 | 0.14 | 0.29 | 0.51 | 249°, 32° (refined fit 244°, 32°, R² 0.29) |
| Gate of All Nations | **0.88** | 0.41 | 0.67 | 0.14 | 0.43 | 0.50 | 255°, 36° (refined 258°, 18°, R² 0.37) |
| Apadana | 0.31 | 0.25 | **0.77** | 0.09 | 0.15 | 0.19 | 252°, 64° |
| Palace of Xerxes | 0.08 | 0.08 | **0.33** | 0.06 | 0.13 | 0.12 | top-lit (fit weak) |
| South-Eastern Palace | 0.13 | 0.13 | **0.25** | 0.10 | 0.14 | 0.14 | top-lit (fit weak) |
| Royal Treasury | 0.06 | 0.06 | **0.31** | 0.06 | 0.11 | 0.09 | top-lit (fit weak) |
| Hall of 100 Columns | 0.05 | 0.05 | **0.74** | 0.06 | 0.07 | 0.11 | top-lit (fit weak) |

**Lighting design (inference).**
- **Exteriors share one key-sun azimuth:** ≈ 244–258°, i.e. −102…−116° in the scene frame (Overview, Gate, Apadana). The open-air bakes (Overview, Gate) fit an elevation of 18–36°. Apadana fits 64°, because up-facing floor dominates it.
  - Sunlit walls read 0.88–0.94 and shaded walls 0.28–0.41: about 2.2–3.4 : 1 on screen. With the square-root encoding that is ≈ 4.7–11.5 : 1 in baked linear irradiance.
  - The top 10 % of texels are warm white (R/B ≈ 1.25) and 4–6 % clip, so sunlit stone saturates and feeds bloom.
- **Shadows are warm, not blue.** The dark 20 % of texels have R/B 1.5–3.0, i.e. red-brown bounce light from sandstone.
- **Interiors** (Xerxes, South-Eastern Palace, Treasury, Hall) are top-lit chiaroscuro. Floors and upward faces are 2–16× brighter than walls (Hall: up 0.74 against walls 0.05–0.11).
- The Treasury is the only neutral-white bake (R/B 1.05). The South-Eastern Palace has slightly magenta highlights.
- **Sky versus bake.** The dome's brightest region points the same way (azimuth −110°) but sits at 6° elevation (§4). The sky shows golden hour, while the bake uses a higher sun so that forms read.

**Visuals:**
- `shots/assets/A3-lightmap-<Room>-preview-1024.jpg` (×7)
- `shots/assets/A3-lightmaps-comparison-sheet.jpg`: all seven, with 32-bin luminance histograms.

---

## 3. Scene textures (`scenes/full/`, 28 files, 23,050,514 B)

- **Encoding.** All WebP. 27 are lossy VP8; `detail.webp` is lossless VP8L (256², grayscale noise used at ×32 UV for ±5 % detail). Only `bushes` and `mat_pistachio` carry alpha, used with the alpha-to-coverage shader. bpp ranges from 0.21 (normal map) to 4.7 (bushes).
- **Embedded metadata (XMP).**
  - Tools: Photoshop 22.0 / 22.4 / 22.5 / 23.2 on Windows and Mac, Photoshop CC 2018, and Substance Designer (the trim sheet).
  - Dates: 2022-01-19 to 2022-03-31 (plus one 2020 CC asset).
  - Time zones: UTC+1/+2 and −3, so two teams **(inference)**.
  - Several sources were 4096 px wide (`exif:PixelXDimension`) and were downscaled for the web.
- **Half-res variants.** `scenes/half/` is served to mobile and Safari but is not mirrored; *est* 6.9 MB total (§10).
- **Contact sheet:** `shots/assets/A3-textures-scenes-full-contact-sheet.jpg`.

| Purpose group | Files (px, bytes) |
|---|---|
| Terrain (Overview only) | `Mat_GroundPlane4k` 4096², 8,219,742 (3.92 bpp; 35.7 % of all texture bytes; `UnlitTextured`) |
| Unique hero bakes / sculpt albedos | `hadish_stairs` 4096², 4,283,574 · `apadana_stairs` 4096², 3,380,744 · `Mat_Bull_BaseColour` 2048², 1,068,576 · `RoyalTreasury_Basecolour` 2048×1024, 906,058 · `Mat_Lamassus_BaseColour` 2048², 783,160 · `Mat_PillarGodAO_Albedo` 2048², 335,560 · `Mat_PillarCreature_Albedo` 1024², 204,676 · `lionhead_color` 1024², 161,692 |
| Normal map | `Mat_PillarGodNormal` 2048², 109,154 |
| Tiling and trim albedos | `Mat_Sandstone_Tile` 2048², 863,684 · `Mat_Floor` 2048², 502,374 · `Mat_SandstoneGrey_Tile` 2048², 335,468 · `Mat_RedWood_Tile` 1024², 293,562 · `Mat_LowerWall` 1024², 264,316 · `Mat_RedMarmble_Tile` 2048², 215,722 · `Mat_Trimsheet_A` 128×512, 17,000 |
| Grayscale multiply overlays | `KingAndAttendant` 512×1024, 283,842 · `inscriptionMultiply` 512×1024, 140,286 · `Mat_Firestand` 512², 13,478 |
| Doors | `Mat_Doors_V02` 1024², 96,808 · `Mat_Door_Overview` 256×512, 18,470 |
| Vegetation | `bushes` 512² RGBA, 154,404 · `Mat_PlantSoil` 512², 150,290 · `mat_pistachio` 512² RGBA, 124,866 · `smalltree` 512², 101,664 · `WC_Blue_FlowerSolid` 512², 13,764 |
| Detail | `detail` 256² lossless, 7,580 |

**Which rooms use what.**
- Overview: 12 textures. Gate: 17. Apadana: 15. Xerxes: 14. South-Eastern Palace: 15. Treasury: 11. Hall: 14.
- Eight tile and pillar textures are shared by almost every room, which is why the texture pool pays off (§10.4).
- Some textures are dropped when leaving their room (`texturesToUnload`, `app.js @480020–485834`):
  - Gate: Lamassus, inscription
  - Apadana: apadana_stairs, lionhead
  - Xerxes: hadish_stairs
  - South-Eastern Palace: KingAndAttendant
  - Treasury: 5 garden textures

---

## 4. Dome (`webgl/dome/2k/`, 6 × 2048², 1,822,578 B)

| Face | Bytes | bpp | Mean RGB |
|---|---|---|---|
| front | 435,596 | 0.83 | (0.323, 0.291, 0.268) |
| back | 397,880 | 0.76 | (0.424, 0.361, 0.330) |
| left | 448,556 | 0.86 | (0.469, 0.387, 0.322) |
| right | 410,314 | 0.78 | (0.484, 0.390, 0.318) |
| top | 104,756 | 0.20 | (0.369, 0.418, 0.502) |
| bottom | 25,476 | 0.05 | (0.219, 0.144, 0.088); Photoshop 23.2 XMP, retouched blur |

**Face convention.** The faces follow the GL cube convention: left = +X, right = −X, top = +Y, bottom = −Y, front = +Z, back = −Z. Stitched that way they form a seamless equirect. The engine loads them as `[left, right, top, bottom, front, back]` (`app.js @553869`) and rotates the sky by `rotateY(π/2 − 0.15)`.

**Visuals:**
- `A3-dome-cross-by-filename.jpg` (cross layout)
- `A3-dome-equirect-GLconvention.jpg` (1600×800 equirect)

**The sky.** A ground-level CG landscape at golden hour:
- Low sun near the horizon: brightest region at elevation 6.1°, azimuth −109.7° in cube space.
- Warm glow with long shadows; a paved sandstone causeway; dry shrub fields; rows of trees; mountains.
- Blue sky with cumulus and high cirrus.
- Colours: zenith RGB (0.242, 0.307, 0.423); low sky at 3–20° (0.557, 0.551, 0.532); horizon (0.365, 0.309, 0.232).

**Implied variant.** `dome/1k/` serves mobile (`Jt.a.mobile ? "1k" : "2k"`). It is not mirrored; *est* 0.73 MB.

---

## 5. Preloader images (`webgl/preloader/`, 3 × 2048×1024, 792,160 B)

| File | Bytes | bpp | Content |
|---|---|---|---|
| `image_start.webp` | 290,352 | 1.11 | The view of the intro's first frame at night or blue hour. Mean RGB (0.050, 0.071, 0.083). |
| `image_end.webp` | 387,338 | 1.48 | The same view at golden hour. Mean (0.403, 0.317, 0.218). **Equals frame 0 of `intro_masked.mp4`** (luma correlation 0.999, mean absolute difference 0.013), so the hand-off into the video is seamless. |
| `depth_map.webp` | 114,470 | 0.44 | Grayscale depth: top rows 0.967 (far = white), bottom rows 0.022 (near = black). |

**Loader effect** (`preloader` shader; A2 has the code):
- Both images are drawn aspect-correct.
- The depth map (raised to the power 1.5) drives an exponential depth fog that clears from far to near as progress rises.
- Colour crossfades from start (night) to end (golden hour) with smoothstep 0.65–1, out of the `#252525` page colour.
- The loader drives progress 0 → 0.5 and the intro scroll drives 0.5 → 1 (A1).

**Implied variants.** The code asks for `webgl/preloader/{deviceState}/image_*.jpg`, which becomes `mobile/` below 920 px and `.webp` when supported (`app.js @541630`). The `mobile/` set is not mirrored.

**Visual:** `A3-preloader-start-end-depth-and-simulated-loader.jpg`. It shows the three inputs and my CPU re-implementation of the effect at 5 progress values, without noise.

---

## 6. Videos

| File | Bytes | Video | Frames / keyframes | Notes |
|---|---|---|---|---|
| `video/intro_masked.mp4` | 26,719,488 | H.264 Main L4.0, 2048×1024, 24 fps, yuv420p bt709 tv, 17.708 s, 12.07 Mbps, no audio | 425 / **425 (all-intra, GOP 1, no B-frames)** | HandBrake 1.5.1, created 2022-04-26. Per-second bitrate 13–16 Mbps, falling to ≈ 0.1 Mbps for the last ≈ 1.7 s (pure green). |
| `webgl/transition/fogTransitionIn1080p.mp4` | 913,733 | H.264 Main L4.0, 1920×1080, 30 fps, 2.10 s, 3.48 Mbps | 63 / 1 (B-frames on) | Grayscale smoke matte, black → white (fog rolls in). HandBrake 1.5.1. |
| `webgl/transition/fogTransitionOut1080p.mp4` | 1,611,371 | H.264 Main L4.0, 1920×1080, 30 fps, 3.833 s, 3.36 Mbps | 115 / 1 (B-frames on) | Matte white → black (fog clears). |

**How "masked" works.**
1. The intro is downloaded whole with XHR into a blob URL (`introLoader`, A4 saw the `blob:` media requests). It plays paused, and scroll sets `currentTime`.
2. Each frame is uploaded as a texture (`setIntroVideo`, class `Pr`, shader `transparentvideo`).
3. The shader computes alpha as `smoothstep(0.50, 0.60, |rgb − (0, 1, 0)|²)`. So pure green (≈ 16, 255, 6) becomes transparent, and the WebGL scene behind it shows through. Room 1 is already loaded and paused (A1).
4. All-intra encoding is what makes random seeking cheap enough to scrub at scroll speed. It costs about 2–3× the bytes of a normal GOP **(inference)**.

**What the intro shows.**
- Golden hour. A drone fly-in from a meadow with a lone tree towards the terrace complex, mountains behind.
- It descends to the grand double staircase and pushes into the ashlar wall.
- It then tilts up past the crenellations. There the sky is chroma green; the frame is fully green by ≈ 16 s, and the keyed frames hand over to the 3D room.
- Visuals:
  - `A3-video-intro_masked-contact-16frames.jpg`
  - `A3-video-intro_masked-mask-transition-detail.jpg` (the last seconds, frame by frame)

**Fog transitions.**
- Each one is a hidden `<video muted playsinline preload=auto>` element created at boot (`Mr`, `app.js @538509`). They are fetched in parallel with the loader but not counted in its percentage.
- The red channel of the video drives the alpha of a white full-screen overlay.
- The code names are swapped relative to the files (`app.js @540270`):
  - `videoOut` plays the *fogTransitionIn* file over 2.1 s (`outDuration`) when leaving a room.
  - `videoIn` plays *fogTransitionOut* over 3.7 s (`inDuration`) when entering.
- Mobile requests `720p` versions, which are not mirrored.
- Visuals: `A3-video-fogTransitionIn-contact-16frames.jpg`, `A3-video-fogTransitionOut-contact-16frames.jpg`.

---

## 7. Audio (`static/audio/`, 26 OGG Vorbis files, 13,680,455 B, 570.4 s)

**Engine facts** (from `app.js`; A1 has the full map):
- Web Audio with three channels (UI, MUSIC, AMBIENT), each at gain 0.8. They can be overridden with `?music= ?ambient= ?ui=`.
- Every file is fetched with XHR and decoded with `decodeAudioData` during the loader.
- `addFadeToSamples` bakes a 10 ms linear fade-in and fade-out into every loop.
- All music loops start together at gain 0 and crossfade over 3 s. The Royal Treasury reuses the Apadana loop.
- Ambiences are scroll-range zones per room.
- iOS and Safari request `.mp3` copies (not mirrored).
- Decoded PCM is *est* 200–218 MB of Float32 (566.7 s stereo plus 3.7 s mono, at 44.1 or 48 kHz).

### 7.1 Music loops

`Lavc58.35.100` means the five room loops were encoded together; the intro loop and every other file came from `Lavc58.101.100`.

| File | Bytes | Format | Dur | I LUFS | LRA | TP dBTP | Centroid | Energy < 150 Hz / 150–1k | Tempo (autocorr strength) | Head silence | Seam RMS first / last 50 ms |
|---|---|---|---|---|---|---|---|---|---|---|---|
| intro-loop | 875,248 | 48 kHz st, 192k nominal | 48.000 s | **−26.1** | 11.0 | −13.6 | 263 Hz | 0.4 % / 98.5 % | weak | 80 ms | −74 / −41 dBFS |
| gate-of-all-nations-loop | 1,559,185 | 44.1 kHz st, 320k | 48.000 s | −40.0 | 3.5 | −27.2 | 295 Hz | 40 % / 56 % | ≈ 82 BPM (0.23) | 8 ms | −51 / −42 |
| apadana-loop (also Treasury) | 1,535,300 | 44.1 kHz st, 320k | 48.000 s | −40.0 | 3.9 | −26.7 | 264 Hz | 52 % / 44 % | **40 BPM / 1.5 s pulse (0.74)** | 42 ms | −68 / −41 |
| palace-of-xerxes-loop | 1,444,768 | 44.1 kHz st, 320k | 48.000 s | −39.9 | 5.5 | −26.8 | 299 Hz | 20 % / 77 % | weak | **864 ms** | silent / −60 |
| south-eastern-palace-loop | 1,186,493 | 44.1 kHz st, 320k | 38.400 s | −40.6 | 8.9 | −26.0 | 313 Hz | 11 % / 87 % | ≈ 99.5 BPM (0.06) | 89 ms | −75 / −62 |
| hall-of-a-100-columns-loop | 1,406,921 | 44.1 kHz st, 320k | 48.000 s | −40.0 | 6.5 | −25.7 | **126 Hz** | 76 % / 24 % | weak; 4 × 12 s sections | 4 ms | −46 / −51 |

### 7.2 Ambience loops (all 48 kHz stereo, 192 kbps nominal)

| File | Bytes | Dur | I LUFS | LRA | Centroid | Band energy | Character |
|---|---|---|---|---|---|---|---|
| ambient-outdoor-neutral-tone-op1 | 1,056,182 | 47.80 s | −46.7 | 3.2 | 549 Hz | 27 % < 150, 62 % 150–1k | Broadband wind or air with a low rumble |
| ambient-outdoor-neutral-tone-op2 | 638,971 | 29.60 s | −48.6 | **0.3** | 1.43 kHz | 54 % 150–1k, 42 % 1–4k | Steady airy hiss |
| ambient-indoor-neutral-tone-op2 | 369,539 | 19.84 s | −51.5 | 3.2 | 415 Hz | 98.7 % 150–1k (peaks 460–510 Hz) | Band-limited room tone; L/R decorrelated (corr −0.01) |
| ambient-indoor-neutral-tone-op3 | 762,165 | 35.80 s | −52.3 | 2.0 | 352 Hz | 27 % < 150, 69 % 150–1k | Low room rumble |
| ambient-outdoor-bird-op1 | 368,198 | 31.60 s | −57.7 | 8.1 | 3.27 kHz | 90 % 1–4k | Sparse chirps; 1.9 s silent head, 3.3 s silent tail |
| ambient-outdoor-bird-op2 | 416,380 | 20.07 s | −53.7 | 3.7 | 1.83 kHz | 40 % 150–1k, 46 % 1–4k, 14 % 4–10k | Denser birdsong over air |
| ambient-outdoor-bird-op3 | 715,849 | 38.03 s | −54.0 | **18.2** | 1.78 kHz | 95 % 1–4k (peaks ≈ 1.4 kHz) | Trills that build up |
| ambient-outdoor-water | 522,385 | 29.10 s | −60.1 | 3.1 | 1.89 kHz | 38 % 150–1k, 53 % 1–4k | Babbling water, near-mono (corr 0.97) |
| ambient-fire-torch | 316,386 | 16.03 s | −59.2 | 2.2 | 1.23 kHz | 61 % 150–1k, 12 % 1–4k, 7 % 4–10k | Crackle over a low roar |

### 7.3 UI sounds (48 kHz)

| File | Bytes | Dur | Ch | I LUFS | Centroid | Character |
|---|---|---|---|---|---|---|
| ui-general-click | 14,005 | 0.60 s | mono | −51.0 | 2.57 kHz | Dry tick; 74 % 1–4 kHz; 19 ms attack; decays to −40 dB by 261 ms |
| ui-general-hover-op1 / op2 / op3 | 16,893 / 20,004 / 14,126 | 1.17 / 0.86 / 1.03 s | mono | −52.4 / −47.1 / −47.8 | 781 / 830 / 718 Hz | Small wood or stone tick clusters |
| ui-overview-hover | 37,997 | 1.90 s | st | −50.6 | 875 Hz | Low thump plus ticks; wide (L/R corr −0.54) |
| ui-menu-dropdown | 55,534 | 2.63 s | st | −59.9 | **9.2 kHz** | Airy swish; 45 % of energy above 10 kHz |
| ui-hotspot-appears | 58,096 | 2.67 s | st | −49.7 | 954 Hz | Tonal shimmer around 700–760 Hz with sparkles |
| ui-hotspot-fully-opens / -closes | 52,750 / 50,215 | 2.63 / 2.44 s | st | −55.8 / −59.4 | 4.6 / 4.5 kHz | Gritty sand-like swishes; 43–47 % 4–10 kHz |
| ui-entering-new-room | 70,854 | 3.17 s | st | −44.1 (LRA 20) | 170 Hz | Sub-bass whoosh, 80 % < 150 Hz, peak at 0.84 s |
| ui-end-of-room | 116,011 | 5.03 s | st | −41.5 | 625 Hz | Long low swell; BWF tags show Pro Tools, 2022-03-28 |

### 7.4 Sound palette

| Layer | Files | How it sounds | Level | When |
|---|---|---|---|---|
| Score bed | 5 room loops + intro loop | Sustained low drones and pads with slow pulses. Energy sits below 1 kHz (centroids 126–313 Hz). Four room loops share spectral peaks near 75 Hz and 145 Hz, an octave apart. | −40 LUFS rooms, −26 LUFS intro | One per room (Treasury reuses Apadana), 3 s crossfades; intro loop during the loader and intro |
| Air | outdoor-neutral op1/op2, indoor-neutral op2/op3 | Wind, hiss, room tone | −47 to −52 LUFS | Scroll zones outside and inside |
| Life | bird op1/op2/op3, water | Sparse to dense birdsong; water babble | −54 to −60 LUFS | Gardens and exteriors (Treasury: birds op2 plus water for the whole room) |
| Fire | fire-torch | Crackle and roar | −59 LUFS | With indoor zones near torches |
| UI | 11 UI files | Tactile ticks; sand and air swishes; a sub whoosh for room changes | −42 to −60 LUFS | Hover, click, menu, hotspots, room in and out |

**Ambient zones** (scroll ranges 0–1; my reading of `app.js`, matching A1's audio map):

| Room | Outdoor | Indoor |
|---|---|---|
| Gate of All Nations | outdoor op1 at [0–0.38, 0.61–0.84, 0.96–1] | indoor op3 + torch at [0.38–0.61, 0.84–0.96] |
| Apadana | birds op3 + outdoor op2 | indoor op2 + torch at [0.79–0.95] |
| Palace of Xerxes | birds op3 + outdoor op2 at [0–0.688] | indoor op3 + torch at [0.688–1] |
| South-Eastern Palace | birds op1 + outdoor op1 at [0.28–1] | indoor op3 + torch at [0–0.28] |
| Royal Treasury | birds op2 + water at [0–1] | – |
| Hall of 100 Columns | outdoor op1 at [0–0.37] | indoor op3 + torch at [0.37–1] |

**Loops and seams.**
- No loop is sample-seamless. Where both ends carry signal, the first and last 50 ms differ by up to 27 dB (e.g. Apadana −68 against −41 dBFS).
- The engine's 10 ms fades turn each seam into a short dip rather than a click.
- The Xerxes loop starts with 864 ms of silence. With `loop=true` that probably leaves an audible gap every 48 s **(inference)**.

**Tempo (inference).** 48 s at 80 BPM is 64 beats; 38.4 s at 100 BPM is 64 beats. So the loops look cut on bar lines: 16 bars of 4/4 at ≈ 80 BPM for the Gate, ≈ 100 BPM for the South-Eastern Palace, and a 40 BPM pulse for Apadana. The autocorrelation strength is low for every loop except Apadana's.

**Loudness strategy (inference).**
- The room music is about 26 dB below streaming norms (−14 LUFS) and 14 dB below the intro loop.
- The ambiences are another 7–20 dB below the music.
- The result is a deliberately quiet bed under a mix where the user's volume does the work.

**Honesty note.** These measurements (spectra, centroids, onsets, autocorrelation) describe energy, envelope and periodicity. They cannot reliably name instruments.
- What the data supports: sustained harmonic material with low fundamentals and soft attacks (drones or pads), occasional low percussive pulses, and no prominent high-frequency melody.
- Labels such as "strings", "duduk" or "frame drum" would be guesses; I have not used them.
- Pitch classes cannot be resolved at the 10.8–11.7 Hz FFT bin width I used.

**Visuals** (log-frequency spectrograms 30 Hz–16 kHz, −120…−40 dBFS, with waveforms):
- `A3-audio-music-loops-spectrogram-waveform.jpg`
- `A3-audio-ambiences-spectrogram-waveform.jpg`
- `A3-audio-ui-sounds-spectrogram-waveform.jpg`

---

## 8. Images (`static/image/`, 34 files, 5,164,861 B)

| Group | Files | Format | Dims | Bytes | Purpose |
|---|---|---|---|---|---|
| `artwork/` | 19 | WebP lossy. 17 have alpha cut-outs (transparent share 1–90 %); `archer` and `hornedLionGriffin` are RGB. | max 936 wide, 1120 tall (e.g. 936×936, 465×1120, 936×480) | 18,546–342,910 (2,620,654 total) | Museum-object photos for the art index and hotspot cards. All 19 load when the menu or art index mounts on "Enter" (A4 log). |
| `editorial/` | 5 | JPEG baseline, no ICC | 950×961–1080; `gift-giving-1` 1352×1080 | 98,973–383,185 | Editorial article images. `gift-giving-1` is q≈94 4:4:4 from Photoshop 22.4 Mac; the others are q≈60–80 4:2:0. |
| `past-present/` | 5 | WebP | 1920×1280–1333; `end-image` 2048×1024 | 87,666–384,662 | Present-day photos of the ruins for the past/present slider. `end-image` is a sunset panorama. |
| `relief/` | 4 | WebP | 201² (3), `akinakes` 960² | 5,824–37,498 | Relief thumbnails and detail. |
| `minimap.webp` | 1 | WebP with alpha | 150² | 3,768 | "View map" globe thumbnail in the menu (code asks for `.png`, served as `.webp`). |

**Not mirrored but referenced** (30 references, 40 files once `intro-0001…0004` and the 8 map locales are expanded; `data/A3-asset-refs.json`, `data/A1-missing-assets.json`):
- `audio/voiceover/vo-*.mp3` plus `.srt` (2 + 2)
- `image/art-detail/*-detail.png` (12)
- `image/editorial/imperial-iconography-2.jpg`, `imperial-iconography-3.png`, `persepolis-recovered-2.jpg`
- `image/gateOffAllNationsIntroBackground.jpg`
- `image/intro/intro-0001…0004.jpg`
- `image/map-{8 locales}.jpg`
- `image/royal-life/{bracelet,earring,plaque}.png`
- `video/{akinakes,amphoraRhyton,giftBearer,hornedLionGriffin,wineJug}.mp4` (turntable videos)

**Visuals:**
- `A3-images-artwork-contact-sheet.jpg`
- `A3-images-editorial-pastpresent-relief-minimap-contact-sheet.jpg`

---

## 9. Fonts (`font/`, 4 files, 3,712,037 B)

| File | WOFF2 B | sfnt B | Outlines | Glyphs / codepoints | Coverage | Weight, axes | Identity |
|---|---|---|---|---|---|---|---|
| `maghfirea-webfont.woff2` | 28,212 | 70,864 | TrueType | 201 / 199 | Latin only: Basic Latin 88, Latin-1 75, Latin Ext-A 3 | 400; no axes; UPM 2048; `kern` `liga` | **Maghfirea Regular** v1.006, © 2020 Salsabiyl Studios, designer Royhan Salsabiyl. Built with Fontself Maker 3.5.4. A display serif with flared, calligraphic serifs, sold via Creative Market. |
| `Graphik-Regular-Web.woff2` | 36,525 | 108,500 | TrueType | 573 / 421 | Basic Latin, Latin-1, Latin Ext-A | 400; no axes; UPM 1000; `calt case cpsp dnom frac kern liga locl numr onum ordn salt sinf ss01–03 ss05 sups tnum` | **Graphik Web** (family name obfuscated as "."), Commercial Type, designer Christian Schwartz, © 2009, licensed for web use only. |
| `noto-sans-sc-v25-…woff2` | 1,595,296 | 2,089,288 | CFF | 8,126 / 7,898 (7,333 CJK) | Simplified Chinese subset | 400 | Noto Sans SC 2.002, © 2014–2020 Adobe, OFL |
| `noto-serif-sc-v21-…woff2` | 2,052,004 | 2,816,792 | CFF | 8,116 / 7,896 (7,333 CJK) | Simplified Chinese subset | 400 | Noto Serif SC 1.001, © 2017 Adobe, OFL |

**Type system (from `css/app.css`).**
- Custom properties: `--font-heading` (Maghfirea, serif), `--font-body-sans` (Graphik, arial), `--font-body-serif` (Sabon Next, serif).
- 12 `@font-face` rules declare: Graphik 400 and 500, Sabon Next 400, Maghfirea 400, Noto Sans/Serif SC and TC, Noto Naskh Arabic (ar), Vazirmatn (fa), Martel and Martel Sans (hi).
- All use `font-display: swap`. Maghfirea is preloaded in the HTML (A1).
- An `@import` of `fast.fonts.net` (Monotype licence tracking, presumably for Sabon Next) is blocked in A4's run.
- **Mirrored:** only the 2 Latin faces in use plus the Simplified Chinese pair. The `.woff` fallbacks and the other 8 faces are missing.

**Specimens.** The sample line "Persepolis Reimagined — Gate of All Nations 0123456789" is set at 96, 48 and 24 px in `#f6cea0` and white on `#252525`. Fonts were decompressed in memory only.
- `A3-font-specimen-maghfirea.png`
- `A3-font-specimen-Graphik.png`

---

## 10. Payload accounting

### 10.1 Totals by category (mirror)

| Category | Files | Bytes | % |
|---|---|---|---|
| Scene JSON | 7 | 39,320,806 | 28.16 |
| Intro video | 1 | 26,719,488 | 19.14 |
| Scene textures (`scenes/full`) | 28 | 23,050,514 | 16.51 |
| Lightmaps | 7 | 21,076,406 | 15.10 |
| Audio: music | 6 | 8,007,915 | 5.74 |
| Audio: ambience | 9 | 5,166,055 | 3.70 |
| Images | 34 | 5,164,861 | 3.70 |
| Fonts: Noto SC (zh only) | 2 | 3,647,300 | 2.61 |
| Fog transition videos | 2 | 2,525,104 | 1.81 |
| Dome | 6 | 1,822,578 | 1.31 |
| JS (`app` 802,518; `vendors` 747,302; `6.js` 87,044) | 3 | 1,636,864 | 1.17 |
| Preloader images | 3 | 792,160 | 0.57 |
| Audio: UI | 11 | 506,485 | 0.36 |
| CSS | 2 | 78,273 | 0.06 |
| Fonts: Latin | 2 | 64,737 | 0.05 |
| `.DS_Store` (shipped by accident) | 5 | 45,076 | 0.03 |
| **Total** | **128** | **139,624,622** | 100 |

Grouped:
- **3D** (JSON, lightmaps, textures, dome): 85.27 MB (61 %)
- **Video:** 29.24 MB (21 %)
- **Audio:** 13.68 MB (10 %)

Text compression (gzip-6 / br-11):

| File | Raw | gzip-6 | br-11 |
|---|---|---|---|
| `app.js` | 802,518 | 227,801 | 164,200 |
| `vendors.js` | 747,302 | 234,162 | 185,709 |
| `6.js` | 87,044 | 19,298 | 14,269 |
| `app.css` | 76,417 | 16,011 | 14,175 |
| `vendors.css` | 1,856 | 778 | 601 |

The JSON figures are in §1.2. WebP, OGG, MP4 and WOFF2 do not compress further.

I could not check what the live server actually sends: HEAD requests from my sandbox got 403 from the proxy. So below I give three scenarios: no compression, gzip, brotli.

### 10.2 Load phases (confirmed in code, then in A4's network log)

| Phase | What (desktop) | Code |
|---|---|---|
| **A. Shell** | HTML; `vendors.js` + `app.js`; 2 CSS files; one locale chunk (`en_US` is chunk 1 and is not mirrored, so I use `6.js` as a proxy); Maghfirea and Graphik | A1 §1.4 |
| **B. Fast preloader** | `preloader/image_start`, `image_end`, `depth_map` | `Lr` @541630 |
| **C. Main preloader** (the % counter) | Dome (6 faces); Overview menu scene (JSON, LightMap, 12 textures through the shared pool); then all 26 audio samples. The two fog videos start downloading at boot as hidden `<video preload=auto>` but are not counted. | WebGL manager constructor @557147; `wr` (Overview) @533626; `Mr` @538509 |
| **D. Intro sequence** (scroll locked at TEXT_3 until done) | `intro_masked.mp4` as a blob; room 1 (Gate of All Nations) JSON, LightMap, and the 7 textures not yet pooled | `loadHomePageImages` / `preloadScene` / `downloadSceneAssets` @489950; `Io()` @629689 |
| **E. Per room** | Next room's JSON, LightMap and new textures, requested as soon as the current room finishes loading | A1: `ExperiencePage.updatePage` |
| **F. Enter** | `minimap` + all 19 `artwork/` images when the menu and art index mount (2,624,422 B, A4) | A4 log |
| **G. On demand** | Editorial, past/present and relief images as a room's cards mount; VO, art-detail and turntable videos on open (none mirrored) | A1, A4 |

**Variant rules** (`ha.getFileName`, `get halfRes`, `app.js @489950`):
- `.webp` if supported, else `.jpg` or `.png`.
- `halfRes = mobile || safari` selects `scenes/half/*` and `LightMap2k`.
- Dome `1k` if mobile.
- Fog `720p` if mobile.
- `{deviceState}/` becomes `mobile/` below 920 px (preloader, intro video).
- Audio is `mp3` on iOS and Safari.

### 10.3 Wait times at 10 Mbps (≈ mobile 4G)

**Assumptions:**
- 10 Mbps = 1.25 MB/s sustained over one shared pipe.
- Latency, TLS, HTTP overhead and decode/upload time are ignored. The CPU time is real: A4's local run took ≈ 10 s of mostly CPU work even at localhost speed.
- The `index.html` (3,624 B in A4's run) is ignored.
- Phase C counts the fog videos because they compete for bandwidth.

| Scenario | A shell | B | C main preloader | **To loader end** | D intro + room 1 | **To room 1 playable** | Without the intro video |
|---|---|---|---|---|---|---|---|
| Desktop files, no compression | 1,779,874 | 792,160 | 44,171,096 | **46.74 MB → 37.4 s** | 43,394,025 | **90.14 MB → 72.1 s** | 63.42 MB → 50.7 s |
| Desktop files, gzip | 562,787 | 792,160 | 35,830,167 | **37.19 MB → 29.7 s** | 36,632,182 | **73.82 MB → 59.1 s** | 47.10 MB → 37.7 s |
| Desktop files, brotli | 443,691 | 792,160 | 35,054,363 | **36.29 MB → 29.0 s** | 36,045,965 | **72.34 MB → 57.9 s** | 45.62 MB → 36.5 s |
| Mobile *est*, no compression | 1,779,874 | 792,160 | 30,997,254 | **33.57 MB → 26.9 s** | 37,942,144 | **71.51 MB → 57.2 s** | 44.79 MB → 35.8 s |
| Mobile *est*, gzip | 562,787 | 792,160 | 22,656,325 | **24.01 MB → 19.2 s** | 31,180,301 | **55.19 MB → 44.2 s** | 28.47 MB → 22.8 s |
| Mobile *est*, brotli | 443,691 | 792,160 | 21,880,521 | **23.12 MB → 18.5 s** | 30,594,084 | **53.71 MB → 43.0 s** | 26.99 MB → 21.6 s |

**Phase C on desktop, raw:**

| Item | Bytes |
|---|---|
| Dome | 1,822,578 |
| `Overview.json` | 10,498,779 (gzip 2,157,850; br 1,382,046) |
| Overview LightMap | 4,480,084 |
| Overview's 12 textures (incl. `Mat_GroundPlane4k` 8,219,742) | 11,164,096 |
| Audio | 13,680,455 |
| Fog videos | 2,525,104 |

**Phase D on desktop:**

| Item | Bytes |
|---|---|
| Intro video | 26,719,488 |
| `GateOfAllNations.json` | 8,357,137 (gzip 1,595,294; br 1,009,077) |
| LightMap | 2,618,626 |
| 7 textures: Lamassus, Firestand, Doors_V02, RedMarmble, Bull, inscriptionMultiply, apadana_stairs | 5,698,774 |

**Mobile estimate details** (`data/A3-variant-estimates.json`, made by re-encoding the mirrored file at full and at half resolution and scaling by the ratio):

| Variant | Estimate | Desktop file |
|---|---|---|
| LightMap2k | 0.83–1.75 MB per room (ratio 0.37–0.42) | 2.0–4.5 MB |
| `scenes/half` textures | 6.89 MB in total | 23.05 MB |
| Dome 1k | 0.73 MB | 1.82 MB |
| Fog 720p | assumed 0.5× | |

Unknown, so desktop sizes are used: the `mobile/` preloader images and `video/mobile/intro_masked.mp4` (an upper bound). iPhones get MP3 audio of unknown size.

On mobile, the 13.68 MB of audio is 59 % of the brotli loader set.

**Reading (inference).** On a 10 Mbps connection:
- The loader alone takes ½ min.
- Then the user reads the three intro lines while 30–43 MB more arrives. A user who scrolls on finds the scroll locked at TEXT_3 for roughly another 25–35 s.
- The two largest single costs are both up-front: the 26.7 MB intro video and the 13.7 MB of audio, of which only the intro loop is needed first.

### 10.4 Per-room incremental downloads (tour order; HTTP cache assumed; texture pool from code)

| Room | JSON raw / br-11 | LightMap | New textures | Total new raw / br | s @ 10 Mbps raw / br | Mobile *est* raw / br |
|---|---|---|---|---|---|---|
| Gate of All Nations | 8,357,137 / 1,009,077 | 2,618,626 | 7 (5,698,774) | 16,674,537 / 9,326,477 | 13.3 / 7.5 | 11.22 / 3.87 MB |
| Apadana | 10,100,968 / 1,151,629 | 3,425,546 | lionhead, PillarGodNormal, pistachio (395,712) | 13,922,226 / 4,972,887 | 11.1 / 4.0 | 11.57 / 2.62 MB |
| Palace of Xerxes | 2,901,631 / 352,846 | 2,795,028 | PlantSoil, hadish_stairs (4,433,864) | 10,130,523 / 7,581,738 | 8.1 / 6.1 | 5.53 / 2.98 MB |
| South-Eastern Palace | 2,575,052 / 345,839 | 2,356,546 | KingAndAttendant, bushes, BlueFlower (452,010) | 5,383,608 / 3,154,395 | 4.3 / 2.5 | 3.72 / 1.49 MB |
| Royal Treasury | 1,623,274 / 224,882 | 2,005,842 | RoyalTreasury_Basecolour (906,058) | 4,535,174 / 3,136,782 | 3.6 / 2.5 | 2.71 / 1.31 MB |
| Hall of 100 Columns | 3,263,965 / 354,322 | 3,394,734 | none (all pooled or cached) | 6,658,699 / 3,749,056 | 5.3 / 3.0 | 4.51 / 1.60 MB |

**How the pool works** (`app.js @489618–490058`).
- `downloadSceneAssets` requests the JSON and LightMap, and after parsing the JSON, every texture not already in `texturePool`.
- When the room is left, only the textures in its `texturesToUnload` list are destroyed; everything else stays pooled.
- The Overview's 12 textures enter the pool at boot, so later rooms mostly add their lightmap and JSON.

**Quirk.** In the texture loop, `downloadSceneAssets` registers the lightmap again for every texture. The in-flight de-dup in `ja` probably absorbs this **(inference)**.

### 10.5 Heaviest 15 files

| # | File | Bytes |
|---|---|---|
| 1 | `static/video/intro_masked.mp4` | 26,719,488 |
| 2 | `scenes/Overview/Overview.json` | 10,498,779 |
| 3 | `scenes/Apadana/Apadana.json` | 10,100,968 |
| 4 | `scenes/GateOfAllNations/GateOfAllNations.json` | 8,357,137 |
| 5 | `scenes/full/Mat_GroundPlane4k.webp` | 8,219,742 |
| 6 | `scenes/Overview/LightMap.webp` | 4,480,084 |
| 7 | `scenes/full/hadish_stairs.webp` | 4,283,574 |
| 8 | `scenes/Apadana/LightMap.webp` | 3,425,546 |
| 9 | `scenes/HallOf100Columns/LightMap.webp` | 3,394,734 |
| 10 | `scenes/full/apadana_stairs.webp` | 3,380,744 |
| 11 | `scenes/HallOf100Columns/HallOf100Columns.json` | 3,263,965 |
| 12 | `scenes/PalaceOfXerxes/PalaceOfXerxes.json` | 2,901,631 |
| 13 | `scenes/PalaceOfXerxes/LightMap.webp` | 2,795,028 |
| 14 | `scenes/GateOfAllNations/LightMap.webp` | 2,618,626 |
| 15 | `scenes/SouthEasternPalace/SouthEasternPalace.json` | 2,575,052 |

These 15 files hold 97,015,098 B, 69.5 % of the build.

### 10.6 Cross-check against A4's recorded network log (`data/A4-network.json`)

A4 drove the mirror in headless Chrome against a local server, with the zh_Hans locale and request interception on.

- **Loader step:** 93,788,102 B. That is exactly my phases A–D (90,137,155 B) plus the Noto SC pair loaded for zh (3,647,300) plus `index.html` (3,624) plus a 404 icon (23).
- **Observed order** (ms after navigation, localhost on a CPU-starved VM):

  | ms | Requests |
  |---|---|
  | 20–97 | HTML, CSS, JS, Maghfirea |
  | 336–450 | Graphik, locale chunk |
  | 505–655 | preloader images, both fog videos (range `0-`), Noto |
  | 2,523–4,150 | dome, `Overview.json`, Overview LightMap |
  | 4,458–4,829 | Overview's 12 textures, after the JSON is parsed |
  | 5,972–6,095 | all 26 audio files, after the WebGL task |
  | 9,300–9,860 | Gate JSON, LightMap and intro video |
  | 9,976–10,128 | Gate textures |

- **Room 1 fetched twice.** The room-1 files (16,674,537 B) were requested again at the LOGO_SCREEN step: first as a preload, then by the scene constructor. Request interception turns Chrome's HTTP cache off, so on a normal visit the second fetch should be a cache hit. Note the design, though: the app relies on the browser cache to de-duplicate, because `ja`'s own cache only covers requests still in flight.
- **Room 1 → Apadana step:** 16,284,891 B. That is my Apadana increment (13,922,226) plus 3 room UI images (751,294) plus a re-fetch of `fogTransitionOut` (1,611,371).

---

## 11. Comparison with yoKi (`public`, read-only)

**Measured:** `npx @gltf-transform/cli inspect` (4.5.1) on all 25 GLBs, summarised in `data/A3-yoki-glb-inspect.json`; raw log in `data/A3-scenes/logs/yoki-gltf-inspect.md`. Plus a texture listing with dimensions.

**yoKi `public/` today:** 99 files, 21,583,277 B.

| Group | Files | Bytes | Details |
|---|---|---|---|
| Blender-export GLBs | 6 | 4,476,244 | `yoki-body` 26,756 tris; 4 POV arms 16,792 tris each with f32 `COLOR_0`; `p1-props` 114 meshes, 22,256 tris, 20 materials, `KHR_materials_emissive_strength` |
| Cast GLBs | 19 | 7,291,696 | glTF-Transform `EXT_meshopt_compression` + `KHR_mesh_quantization`; 31.6–44.7 k tris and 18–26 k verts each; skinned; `COLOR_0` u8 |
| Textures | 58 WebP | 7,473,364 | 38 × 1024², 7 × 256², 6 × 512², 3 × 1024×512, 2 × 1000×1250, 1 × 2048², 1 × 1400×1046 |
| `motion/library.json` | 1 | 1,272,323 | |
| Images | 12 WebP | 1,061,118 | |

No GLB contains textures, animations or a second UV set.

| Aspect | Persepolis Reimagined | yoKi |
|---|---|---|
| Scene format | Custom Unity JSON (text, 3-decimal floats), one file per room, 1.6–10.5 MB | glTF 2.0 GLB, 0.33–0.93 MB per file |
| Geometry compression | None in the file; relies on HTTP gzip/br (br-11 gives 11–14 %) | 19/25 GLBs meshopt + quantised; 6/25 raw float32 (the 4 arms carry f32 vertex colours, 0.73 MB each) |
| Geometry scale | 26–194 k unique verts per scene, up to 674 k rendered | 9–26 k verts per GLB |
| Lighting | 100 % baked: one 4096² lightmap per room (2.0–4.5 MB), 2K on mobile and Safari; no lights; fake specular, bloom, floor reflection | Realtime: hemisphere light, one 2048² shadow-casting sun, 12 point lights (A10 digest); no lightmap UVs in any GLB |
| Textures | 28 WebPs, 23.1 MB; 128²–4096², three at 4096²; half-res variants for mobile | 58 WebPs, 7.5 MB; mostly 1024² CC0 PBR sets (colour, normal, roughness) plus cast maps; no variants |
| GPU texture compression | None (RGBA8 uploads; 185–364 MB per room *est*) | None (no KTX2; A10 observed ≈ 0.28 GB if every WebP is resident) |
| Audio | 26 files, 13.7 MB, all decoded up front (≈ 0.2 GB PCM *est*) | Procedural Web Audio, 0 bytes of files (A10: ≈ 50 MB of buffers) |
| Video | 26.7 MB all-intra intro plus 2.5 MB fog mattes | None |
| Up-front bytes before the first interactive 3D | 46.7 MB to the end of the loader; 90.1 MB to room 1 (raw) | ≤ 21.6 MB (all of `public/`), all loaded before entering (A10), plus the JS bundle |

**Takeaways for yoKi (inference; not asked, kept short):**
- The "Persepolis look" comes mostly from **baked light** (warm bounce, clipped sunlit stone, bloom). yoKi gets its light from realtime lights and painterly shading. If baked lightmaps are ever wanted, they need a second UV set, which none of yoKi's GLBs has today.
- If yoKi adopts a video intro or scroll-scrubbed video, **all-intra** encoding is what makes scrubbing smooth, at ≈ 2–3× the bytes.
- Persepolis's slow first load comes from shipping everything up front: all audio, the menu's 8 MB terrain texture, uncompressed JSON. yoKi's procedural audio already avoids the biggest avoidable chunk.
- Two cheap wins remain for yoKi: meshopt for the 6 raw GLBs (≈ 4.5 MB), and KTX2 for GPU memory.

---

## Files produced by A3

**Notes and data**
- `notes/A3-assets.md` (this file)
- `data/A3-asset-inventory.csv`: 207 rows. All 128 mirrored files with path, bytes, type, dims/duration, codec, notes, mirrored, load_phase, gzip6, br11; plus 79 rows of referenced-but-not-mirrored variants and assets with estimates.
- `data/A3-scenes/<Room>.json` ×7 (full per-room analysis) and `data/A3-scenes/logs/<Room>.txt` ×7, `audio_analyze.log`, `yoki-gltf-inspect.md`
- `data/A3-compression.json`
- `data/A3-glb-measure.json`
- `data/A3-webp-headers.json`
- `data/A3-webp-metadata.json`
- `data/A3-lightmaps.json`
- `data/A3-lightmap-sun.json`
- `data/A3-dome.json`
- `data/A3-textures-full.json`
- `data/A3-preloader.json`
- `data/A3-audio.json`
- `data/A3-media-ffprobe.json`
- `data/A3-fonts.json`
- `data/A3-images.json`
- `data/A3-asset-refs.json`
- `data/A3-variant-estimates.json`
- `data/A3-vram-estimate.json`
- `data/A3-payload.json`
- `data/A3-yoki-glb-inspect.json`

**Images** (`shots/assets/`)
- Lightmaps: `A3-lightmap-{Overview,GateOfAllNations,Apadana,PalaceOfXerxes,SouthEasternPalace,RoyalTreasury,HallOf100Columns}-preview-1024.jpg`, `A3-lightmaps-comparison-sheet.jpg`
- Dome: `A3-dome-cross-by-filename.jpg`, `A3-dome-equirect-GLconvention.jpg`
- Textures: `A3-textures-scenes-full-contact-sheet.jpg`
- Preloader: `A3-preloader-start-end-depth-and-simulated-loader.jpg`
- Videos: `A3-video-intro_masked-contact-16frames.jpg`, `A3-video-intro_masked-mask-transition-detail.jpg`, `A3-video-fogTransitionIn-contact-16frames.jpg`, `A3-video-fogTransitionOut-contact-16frames.jpg`
- Audio: `A3-audio-music-loops-spectrogram-waveform.jpg`, `A3-audio-ambiences-spectrogram-waveform.jpg`, `A3-audio-ui-sounds-spectrogram-waveform.jpg`
- Fonts: `A3-font-specimen-maghfirea.png`, `A3-font-specimen-Graphik.png`
- Images: `A3-images-artwork-contact-sheet.jpg`, `A3-images-editorial-pastpresent-relief-minimap-contact-sheet.jpg`

**Scripts** (`scripts/A3/`)
- Scene analysis and GLB measurement: `ctx.py`, `json_schema_peek.py`, `json_mesh_peek.py`, `scene_analyze.py`, `compress_sizes.py`, `scene_to_glb.py`, `glb_measure.sh`
- Image headers and lightmaps: `webp_info.py`, `webp_meta.py`, `lightmap_stats.py`, `lightmap_sun.py`, `lightmap_sun_fit2.py`
- Visual assets: `dome_preview.py`, `texture_sheet.py`, `preloader_sheet.py`, `images_sheet.py`
- Audio and video: `audio_analyze.py`, `audio_sheets.py`, `media_probe.py`
- Fonts: `font_info.py`, `font_specimen.py`
- Accounting and inventory: `asset_refs.py`, `variant_estimate.py`, `payload.py`, `inventory_csv.py`
- yoKi: `yoki_inspect_parse.py`
