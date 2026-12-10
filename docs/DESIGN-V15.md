# Juragan Universe V15 — visual contract
Reference: user screenshot Papi Kost (docs/references/papikost-user.webp). Adapt camera/HUD density, labeled lots, readable building shapes and navigation, never copy their assets. Own visual language: Indonesian neighborhood, cream/sage/wood, muted blue river, terracotta roofs, daylight. No generated reference image is used as a static map background. Original model assets created with trimesh and baked to triangle data. Current renderer is orthographic Canvas fallback or candidate WebGL path; visual acceptance remains alpha.

## Visual hierarchy
1. World canvas full screen; map labels identify state (open, level, price). Keep world interactive; pan/zoom/rotate.
2. Top bar: identity, day/time, cash, reputation on wide screens, diamonds, pause. Money has priority, diamond soft blue; no neon.
3. Left actions: missions, market, build, inbox. Right: people, money, sandbox owner. Bottom nav: warung, businesses, assets, projects, people, reports. Keep tap targets 40–44px or more where possible.
4. Contextual sheets: select lot → sector → membership/room → detailed object. Avoid blocking full screen on landscape. On portrait bottom sheet starts at 29% of viewport; scroll internal content; close stays visible. Small portrait requires pan for outlying map labels. No claim that all labels are visible at once.
5. Colors: paper #FBF8EF, ink #293C33, sage #476B54, wood #A48365, cream #EEE9DF, soft blue #647C90, river #8FB8B9, warm gold #D9B36C. Accent blue for diamonds. Typography system sans; titles 19–23, body 14, secondary 11–12; navigation 9–12 at narrow widths. Improve accessibility and label collision before production.

## World/background layers (implemented fallback)
- Landscape base: sky-toned gradient, large terrain plane, alternating grass patches, river edge and highlights, sidewalks, pedestrian crossing markings, park paths and benches.
- Buildings: rectangular masses, muted roof variations, facade windows, door awning and small front-yard elements. Interiors cut away where appropriate. Locked land tan, open buildings cream/sage.
- Gym: treadmill, benches, mobility mats in world; detailed mesh view shows locker, weight rack, water station, plant. Equipment counts up to eight per program reflected in the preview, world preview simplified. No final textures or rigging.
- Rooms: retained V12 mesh projection with bed/fan/sofa/TV/AC/desk/router/etc, position and condition tint. No final materials.
- NPCs: existing simplified bodies and path-based placement; no new rigged skeletal animation.
- Night/rain: retained fallback overlay; next stage needs consistent lighting and weather between GPU and CPU paths.

## Responsive layouts
1200×676 desktop, 844×390 landscape mobile, 390×844 portrait tested using Chromium viewports. Portrait enlarges map, prioritizes cash, compact buttons and bottom sheet. Browser screenshots in evidence/v15-*.png. These are actual runtime screenshots from funded test fixture, not production art. Native device safe area, notch, accessibility contrast, large text, label collision, touch gestures and GPU performance require further testing.

## Asset inventory
33 original GLB models total, seven new: weight_bench, dumbbell_rack, exercise_mat, locker, water_station, plant_pot, motorbike. Not every model is used in every view; motorbike is asset-only. `tools/generate_assets.py` verifies reload and `tools/bake_meshes.py` bakes triangles. GPU material, shadows, texture atlas, animation, LOD and model orientation remain release gates.
