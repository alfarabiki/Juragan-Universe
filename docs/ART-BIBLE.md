# Juragan Universe — Art Bible (V31)

Status: **direction + first production pass**. The V31 characters and props are original, stylised low-poly assets
generated in-repo. They are a readable, consistent baseline. They are **not final production art**. See the
"Known limits" section at the end.

## 1. Pillars
1. **Cozy, lived-in Indonesian neighbourhood.** Not a postcard. Warm, slightly worn, tidy enough to read.
2. **Readable at game zoom.** Every gameplay object (stove, wok, flame, plate, food, seat, NPC role) must be
   identifiable from its silhouette and colour block at the default camera, before any texture detail.
3. **Respectful people.** Ordinary adults with jobs and households. No caricature, no exaggerated ethnic features,
   no sexualised proportions, no slapstick violence.
4. **World first, UI second.** The scene carries the information. Labels and HUD only confirm what the world already shows.

Reference use: the Papi Kost screenshot (`docs/production-handoff/references/papi-kost.webp`) informs only the
**camera angle, block layout, kavling hierarchy and navigation density**. None of its models, textures, icons,
colours or UI art is copied.

## 2. Setting vocabulary (what to build, in priority order)
| Area | Key cues (original designs) |
|---|---|
| Warung tenda / ruko | terpal (tarp) roof on steel poles, gerobak (cart) with glass display, kompor gas + tabung LPG 3 kg, wajan, panci, rak piring, meja kayu with oilcloth top, kursi/dingklik plastik, ember & bak cuci |
| Kampung / gang | genteng (terracotta tile) roofs, plastered walls with painted plinth, jemuran (laundry line), pot tanaman, pagar besi, selokan, tiang listrik with sagging cables |
| Kos | multi-storey block, open corridor with railing, numbered doors, shared kamar mandi, parkir motor |
| Pasar | lapak with tarps, crates, baskets of produce, scales, hanging bananas |
| Kampus | gate, signboard, trees, benches, students with backpacks |
| Street | motor bebek and skuter matic, ojek with helmets, angkot-style minibus, zebra cross, warung kopi corner |
| Floors | tegel (patterned cement tile) in 2-tone cream/sage, plester, keramik putih for clinic/kitchen wet zones |

Avoid brand marks, real logos, real ride-hailing colours or liveries, and real shop names. LPG cylinders use a
generic sage-green silhouette with no markings.

## 3. Palette
Core (UI + world anchor):

| Name | Hex | Use |
|---|---|---|
| cream | `#EEE9DF` | background, walls, plates, UI panels |
| sage | `#788E78` | vegetation, uniforms, kerudung, accents |
| wood | `#A48365` | furniture, trays, doors, aprons |
| soft blue | `#647C90` | oilcloth, plastic stools, denim, shirts |
| warm gold | `#D9B36C` | highlights, polo uniform, interactables, flame tint |
| charcoal | `#303A36` | outlines, metal shadow side, hair, text |
| diamond | `#86B9D6` | premium currency **and** water only; at most one small accent per character |

Derived wardrobe/material shades (all in `assets/characters/manifest.json` → `palette`):
`white #F4F0E6, sageDeep #5D7260, woodDeep #7B604A, blueDeep #4D6175, denim #58697C, ochre #C29A57, slate #4A5450, brick #B07A62, khaki #B9A88A, rose #B89088`.
Food uses warm, naturally coloured values, e.g. nasi goreng `#C4874A`, yolk `#E0A93E`, sambal `#A94E36`, cucumber `#8DAA7A`.

Rules:
- **No neon.** In HSV, saturation must stay ≤ 0.65 for world surfaces and ≤ 0.75 for small accents (food,
  flame, warning icons). Value must stay ≤ 0.96. Pure `#FFFFFF` and pure `#000000` are not allowed.
- Large surfaces (walls, floors, tables) use desaturated values with saturation ≤ 0.35.
- Interactable or stateful objects (stove, flame, food, payment) get the warmest and most saturated colours in their
  neighbourhood. That is how the eye finds gameplay.
- Diamond blue is reserved: it means premium or water. Never use it for ordinary clothing.
- Emissive is only for flame, steam and lamps. These are the only unlit materials.
- glTF `baseColorFactor` is **linear**. The generators convert from the sRGB hex above. Each material's `extras.srgb` keeps the source hex.

## 4. Scale and units
- 1 unit = 1 metre, +Y up, front = +Z (glTF). Blender sources are Z-up, front −Y, and the exporter converts them.
- Adults: stature 1.53–1.74 m. Bounding height including hair or headwear is ≤ 1.75 m (test gate 1.5–1.8).
- Door 2.1 m × 0.9 m. Table top 0.75 m. Cooking counter 0.72 m. Stool seat 0.42 m. Wash stand 0.75 m. Step 0.17 m.
- **Hero scale for small gameplay props:** cookware and tableware are built 1.2–1.4× real size (wok Ø 0.48 m,
  plate Ø 0.31 m, glass 0.1 m). Furniture and characters stay true scale. This keeps food and cookware legible at
  34–64 px/m without breaking the furniture fit.
- Pivots: characters at the feet (minY = 0). Props at the base centre (minY ≈ 0). Hand-held tools (`sutil`,
  `sendok`) at the grip, for joint attachment.

## 5. Camera
- Orthographic isometric. Yaw 45°, pitch 30° (Papi-Kost-like reading angle, not true 35.26° isometric). Rotation in 90° steps.
- Zoom bands, in pixels per metre at 1× device pixel ratio:
  - neighbourhood / overview: 24–34 px/m, characters ≈ 40–50 px tall;
  - **interior / warung default: 60–70 px/m, characters ≈ 85–100 px tall** (recommended default after FB-1);
  - inspect / close-up: 150–260 px/m.
- At overview zoom, cooking and eating read only as colour and motion blips. FB-1 showed that this is not enough,
  so service interiors must open at the interior band. Evidence: `reports/sprints/V31/captures/warung-gamezoom.png`
  (34 px/m) versus `warung-interiorzoom.png` (64 px/m).

## 6. Silhouette and readability rules
1. Each role must be identifiable from its **silhouette plus one colour block** at 40 px height:
   - ojek driver: helmet dome plus jacket with a chest stripe;
   - cook: full apron (light block from chest to knee) plus headband or ponytail;
   - pegawai: gold polo plus short waist apron;
   - pekerja: long sleeves, ID card, neat hair or bun;
   - mahasiswa: backpack;
   - warga: peci and sarung, or kerudung and daster.
2. Target ≥ 15% luminance contrast between top and bottom garments so legs read during walk cycles (not yet
   enforced by a test; Budi blue/denim is below target and is a known exception to revisit).
3. Hands and food carry the action. Keep hand-held props at least 0.1 m long, and keep plates above the table on
   a contrasting oilcloth (soft blue `#647C90` behind cream plates).
4. Flames lean outward around the wok rim so they are visible past the cookware from the iso camera. Steam is
   cream (`#F7F3EA`) puffs that rise and grow.
5. Faces are simple: two dark eyes, brows, a small mouth and a nose block. Expression comes from head pose (nod,
   look down to the plate), not from facial detail. At game zoom the face is about 5 px.

## 7. Character specification
- **Proportion:** stylised, about 5.5 heads tall (head height = stature / 5.5). Arms reach mid-thigh. A slight
  A-pose rest (arms 6–8° out) avoids hip intersection.
- **Male base:** shoulders ±0.112 H, chest radius 0.088 H, waist 0.072 H, hips 0.078 H, legs 0.046 H apart.
- **Female base:** shoulders ±0.100 H, chest 0.078 H, waist 0.062 H, hips 0.086 H. Modest chest offset, no
  exaggerated curves.
- **Build variety:** a seeded `build` factor of 0.94–1.08 scales girth. Height is seeded within the sex range.
- **Skeleton (18 joints):** root, hips, spine, chest, neck, head, upperarm/forearm/hand L+R, thigh/shin/foot L+R.
  Rest rotations are identity. Inverse bind matrices are pure translations. At most 4 influences per vertex,
  normalised. Blended rings sit at the elbows, knees, waist and neck. Skirts and aprons blend from hips to thighs
  by side, so they follow a stride.
- **Skin tones (Indonesian range, named respectfully):** langsat `#E0B894`, sawo terang `#C99A74`, sawo matang
  `#AD7C57`, coklat `#8C5F43`, coklat tua `#6B4733`. A cast must span at least 4 tones.
- **Hair:** short_crop, buzz, side_part, bob, bun, ponytail. Colours are hitam, hitam-coklat, coklat-tua and uban
  (for older characters). **Kerudung** is a full head-and-shoulder drape with an open face, in sage, rose or charcoal.
  It can be worn under a helmet.
- **Face variation (seeded):** jaw width, head width, eye spacing and height, brow height and thickness, mouth
  width, nose size.
- **Wardrobe by role:**

| Role | Wardrobe system |
|---|---|
| mahasiswa | t-shirt or long-sleeve, jeans or long skirt, sneakers, backpack. Kerudung optional |
| pekerja (kantoran) | shirt or blazer, slacks, ID card on lanyard, leather shoes |
| pengemudi (ojek) | riding jacket with reflective chest stripe, open-face helmet, jeans |
| warga | bapak: short-sleeve shirt, check-banded sarung, peci, sandals. Ibu: daster dress, kerudung, sandals |
| juru masak | t-shirt, full bib apron (cream or wood), headband or ponytail |
| pegawai (warung staff) | gold polo uniform, waist apron, name tag (the uniform is shared; individuals differ by body, hair and skin) |

- **Budget:** at most 1500 triangles per character (current 688–806). Flat-shaded, untextured, about 10 material slots.
  A runtime may merge slots into vertex colours.

## 8. Animation list
| Clip | Loop | Duration | Notes / readability intent |
|---|---|---|---|
| idle | yes | 3.0 s | weight shift ±3° at the hips, breathing, head glance ±12° |
| walk | yes | 1.0 s | thighs ±32°, knee lift 40°, arms ±28°, chest counter-twist, 1.2 cm bob |
| sit | yes | 3.0 s | hips lowered 0.205 H onto a 0.42 m seat, hands on lap, breathing |
| sit_eat | yes | 1.6 s | scoop (lean 22°, head down) → spoon to mouth (forearm −135°) |
| cook_stir | yes | 1.2 s | right arm circles ±22° yaw, left arm jerks the wok at 2× frequency, body bob |
| carry_tray | yes | 1.0 s | walk legs, forearms level at −78°, steady upper body |
| pay | no | 1.6 s | reach out 62° with money, polite nod |
| wash | yes | 1.2 s | two-handed scrub ±20°, shoulders and hips follow |

Backlog (V32+): workout, injury limp, recover, sleep, talk/gesture, cook_toss (flip), sweep, carry_box, ride_motor,
and transitions (stand↔sit). Props attach to `hand_R`/`hand_L`/`chest` in joint-local space (see `WARUNG.props`
in `tools/preview_characters.html` for offsets). All clips are driven by runtime state, never decorative.

## 9. Props (V31 set, Blender-authored)
`tools/make_props_blender.py` → `assets/props/*.glb` (22 assets):
- kitchen: kompor, api_kompor (flame, state-driven), tabung_lpg, wajan, wajan_isi, panci, sutil, meja_masak, bak_cuci, uap (steam);
- dining: piring, piring_kotor, nampan, sendok, meja, kursi_plastik;
- dishes mapped to the engine menu: nasi (`piring_nasi`), goreng, telur, miegoreng, mie (`mangkok_mie`) and kopi (`gelas_kopi`).

Each manifest entry records file, bytes, sha256, triangles, bbox, dims, pivot, UV ("none exported"), LOD0, box
collision, materials (sRGB hex plus an emissive flag), engine references and licence.

## 10. Pipeline
| Step | Command | Output |
|---|---|---|
| characters | `node tools/make_characters.cjs [outDir]` | `assets/characters/*.glb` + manifest (deterministic, byte-identical) |
| props | `blender --background --factory-startup --python tools/make_props_blender.py` | `assets/props/*.glb` + manifest (canonicalised, byte-reproducible with Blender 5.3.1) |
| rig import proof | `blender --background --factory-startup --python tools/blender_import_check.py` | `reports/sprints/V31/blender-import.json` + Workbench render |
| visual proof | `PYTHONUTF8=1 python tools/capture_characters.py` | `reports/sprints/V31/captures/*.png` + renderer.json |
| validation | `node --test tests/v31-characters.test.cjs` | structural, skin, clip, manifest and determinism checks |

## 11. Licence and provenance
All V31 character and prop geometry, materials and animation are original. They are generated by code in this
repository (`tools/make_characters.cjs`, `tools/make_props_blender.py`) and released as **CC0**. No third-party
meshes, textures, rigs or motion capture were used. Blender is used as a tool only; its GPL does not apply to
output data.

## 12. Known limits (honest)
- Procedural low-poly and flat colour, with no textures, normal maps or hand-authored sculpting. It is a style
  baseline, not final art.
- Rigid-ish skinning with ring blends only. There are no corrective shapes, fingers or facial rig.
- The previews are a standalone WebGL1 renderer with CPU skinning. **They are not the game runtime.** The assets
  are not yet integrated into `play.html` or `src/`.
- The Blender importer accepts the rigs (`blender-import.json`), but no Khronos glTF-Validator run was done
  (not installed).
- Mobile GPU and real-device performance are unmeasured.
