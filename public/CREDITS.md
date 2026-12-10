# Credits & asset ledger

| file | source | licence | tool / prompt | date |
|---|---|---|---|---|
| images/p1/smile.webp | generated | CreativeML OpenRAIL++-M (SG161222/RealVisXL_V5.0) | sdxl seed 1101: vintage 1990s sepia studio photograph, portrait of a cheerful 6 year old Indian boy with a huge bright toothy smile, short black hair, chubby cheeks, plain stud… | 2026-10-11 |
| images/p1/modelling.webp | generated | CreativeML OpenRAIL++-M (SG161222/RealVisXL_V5.0) | sdxl seed 1102: 1990s child modelling portfolio photograph, Indian boy around 9 years old posing confidently in a small navy blazer, hand in pocket, mottled grey studio backdro… | 2026-10-11 |
| images/p1/spellbee.webp | generated | CreativeML OpenRAIL++-M (SG161222/RealVisXL_V5.0) | sdxl seed 1103: old 2000s compact camera photograph, school auditorium stage, a young Indian schoolboy in uniform speaking into a microphone at a spelling competition, judges t… | 2026-10-11 |
| images/p1/stage.webp | generated | CreativeML OpenRAIL++-M (SG161222/RealVisXL_V5.0) | sdxl seed 1104: grainy 2000s photograph of an Indian school annual day stage performance, children in costumes on stage under a hot spotlight, silhouettes of audience heads in … | 2026-10-11 |
| images/p1/olympiad.webp | generated | CreativeML OpenRAIL++-M (SG161222/RealVisXL_V5.0) | sdxl seed 1105: close-up photograph of a gold medal on a red and blue ribbon lying on a school certificate, harsh camera flash, shallow depth of field, faded print, film grain… | 2026-10-11 |
| images/p1/debate.webp | generated | CreativeML OpenRAIL++-M (SG161222/RealVisXL_V5.0) | sdxl seed 1106: old photograph of a teenage Indian boy in a school blazer speaking passionately at a wooden podium during a model united nations debate, country placard on the … | 2026-10-11 |
| images/p1/modelling2.webp | generated | CreativeML OpenRAIL++-M (SG161222/RealVisXL_V5.0) | sdxl seed 1107: 1990s print advertisement photograph, smiling Indian boy around 8 years old in a crisp white shirt, flawless white teeth, bright studio lighting, toothpaste adv… | 2026-10-11 |
| images/p1/teen-mirror.webp | generated | CreativeML OpenRAIL++-M (SG161222/RealVisXL_V5.0) | sdxl seed 1501: cinematic photo, reflection in a bathroom mirror, a 15 year old fair-skinned Gujarati Indian boy looking at himself, faint first moustache shadow, short black h… | 2026-10-12 |

## 2026-10-12 — textures, bodies, libraries
| Asset | Source | Licence |
|---|---|---|
| `public/textures/rock030_*`, `plaster001_*`, `woodfloor041_*`, `wood049_*`, `concrete034_*` | ambientCG.com (Rock030, Plaster001, WoodFloor041, Wood049, Concrete034, 1K-JPG → WebP) | CC0 |
| `public/textures/rock061_*` | ambientCG.com (Rock061, 1K-JPG → WebP) — rock061's horizontal strata = the sandstone of the cave shelter | CC0 |
| `public/models/yoki-body.glb`, `arm-adult.glb`, `arm-teen.glb`, `arm-child.glb`, `arm-baby.glb` | Generated with MPFB2 (MakeHuman for Blender) by `tools/blender/make_body.py` + `tools/blender/presets/*.json`; skin regions baked by `tools/models/skin_maps.py` | CC0 (MakeHuman assets); MPFB2 code is GPL-3 and is not shipped |
| `public/models/p1-props.glb` | Modelled in code by `tools/blender/props_p1.py` (this project) | Project-owned |
| `n8ao` (npm) | Ambient occlusion pass by N8python | ISC |
| images/ref/sigil-a.webp | generated | CreativeML OpenRAIL++-M (SG161222/RealVisXL_V5.0) | sdxl seed 4101: studio photo portrait of a 29 year old Gujarati Indian man, fair skin, handsome, full dense dark beard, large Rajput style handlebar moustache with upturned cur… | 2026-10-18 |
| images/ref/sigil-b.webp | generated | CreativeML OpenRAIL++-M (SG161222/RealVisXL_V5.0) | sdxl seed 4102: portrait photograph of a proud Indian man aged 29 twirling his upturned handlebar moustache with his right hand, thick full beard, fair skin, black t-shirt, bla… | 2026-10-18 |
| images/ref/sigil-c.webp | generated | CreativeML OpenRAIL++-M (SG161222/RealVisXL_V5.0) | sdxl seed 4103: editorial portrait, Gujarati man late twenties, rajwadi moustache curled upward at the tips, full beard, fair complexion, wearing black crew neck t-shirt, black… | 2026-10-18 |
| images/ref/sigil-d.webp | generated | CreativeML OpenRAIL++-M (SG161222/RealVisXL_V5.0) | sdxl seed 4104: photo of a handsome Indian Gujarati man with a big royal handlebar moustache with upturned tips and a well groomed full black beard, twirling the moustache tip … | 2026-10-18 |

## 2026-12-10 — motion capture (v2 motion pass)
| Asset | Source | Licence |
|---|---|---|
| `public/motion/library.json` (54 clips: walks, idles, waits, talking, sitting, laughing, crying, hip-hop, b-boy and contemporary dance, boxing, getting up, throwing) | CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu), BVH conversion by Bruce Hahne (cgspeed.com), via github.com/sfd158/cmu-mocap; converted to bone directions by `tools/mocap/bvh_to_clip.py`. The database was created with funding from NSF EIA-0196217. | Free for any use (CMU and B. Hahne place no restrictions; not resold as data) |
| `.claude/skills/blender-web-pipeline` (agent skill, not shipped in the site) | github.com/freshtechbro/claudedesignskills @1da73fe | MIT |

## The cast (public/models/cast, public/textures/cast)
Bodies, clothes, hair, eyes and skin textures: MakeHuman system assets via MPFB2, CC0. Saris, kurtas, dresses, buns, nails and jewellery are made by `tools/cast/make_cast.py`.
