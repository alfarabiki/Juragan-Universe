# ADR-0001 — Primary runtime renderer (V35.S1 spike)

- Status: **Proposed** (spike evidence; final acceptance needs mobile hardware evidence, see "Unproven")
- Date: 2026-12-10 · Task: V35.S1 · Agent: gpu-rendering · Base commit: `93401a1` (V29 baseline)
- Evidence (authoritative run): `reports/sprints/V35/spike/run-20261210T032540Z/` (`results.json`, `probe.json`, `bench.json`, `raw-*.json`, `console.log`, screenshots, `chrome-gpu-*.png`)
- Reproduce: `PYTHONUTF8=1 python tools/gpu_bench.py --seconds 10 --parity-ticks 600` (exit 0 = parity PASS). Each run writes a new `run-<UTC>/` dir; nothing is overwritten.

## Context

V29 has two renderers in `src/world.js`: a hand-written **WebGL1** path (one shader, vertex colour, no lights/shadows/textures) and a Canvas2D fallback used only when `getContext('webgl')` fails. The WebGL path rebuilds the full vertex array in JS **every frame** (`verts=[]` ... `bufferData(..., DYNAMIC_DRAW)`), one draw call, ~6.6k triangles. GLBs are baked at build time by `tools/bake_meshes.py` into `src/meshes.js`; no GLB is loaded at runtime. Picking is DOM label buttons, not a raycast.

`tests/browser_v29.py` reported `{'renderer':'WebGL','frames':8,'triangles':6574,'models':38}` with `--use-angle=swiftshader`. **That is SwiftShader, a CPU software rasteriser. It proves the WebGL code path runs, not that any GPU was used.** This spike confirms it: the swiftshader config reports `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)` and WebGPU `unavailable_software`. Note `failIfMajorPerformanceCaveat:true` still returned a context under SwiftShader, so the flag can't be used to detect software rendering; classification here uses the unmasked renderer string.

## Host

Windows 11 Pro 10.0.26300, Intel i7-1255U, **Intel Iris Xe (gen-12lp), driver 32.0.101.5542**, 32 GB RAM. Chrome 158.0.8127.37 (`C:\Program Files\Google\Chrome\Application\chrome.exe`), Playwright 1.61.0, Python 3.14.6, Node v24.14.1. This is a laptop iGPU, **not a mobile device**.

## 1. GPU probe (each config gets its own browser launch, plus `--enable-precise-memory-info`)

| Config | Flags | Class | UNMASKED_RENDERER_WEBGL | WebGL2 | WebGPU adapter |
|---|---|---|---|---|---|
| headless-default | (none) | **hardware** | ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x000046A8) Direct3D11 vs_5_0 ps_5_0, D3D11) | yes | intel gen-12lp, not fallback |
| headless-enable-gpu | `--enable-gpu` | hardware | same Iris Xe D3D11 | yes | intel gen-12lp |
| headless-ignore-blocklist | `--ignore-gpu-blocklist` | hardware | same | yes | intel gen-12lp |
| headless-d3d11 | `--use-angle=d3d11` | hardware | same | yes | intel gen-12lp |
| headless-d3d11-gpu-blocklist | d3d11 + enable-gpu + ignore-blocklist | hardware | same | yes | intel gen-12lp |
| headless-default-uncapped | `--disable-gpu-vsync --disable-frame-rate-limit` | hardware | same | yes | intel gen-12lp |
| headed-default | (none, visible window) | hardware | same | yes | intel gen-12lp |
| headed-d3d11-gpu-blocklist | d3d11 + enable-gpu + ignore-blocklist | hardware | same | yes | intel gen-12lp |
| headless-swiftshader | `--use-angle=swiftshader --enable-unsafe-swiftshader` | **software** | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver) | yes | none (`unavailable_software`) |
| headless-swiftshader-uncapped | swiftshader + uncapped | software | same SwiftShader | yes | none |

On this host, every configuration without SwiftShader flags gets a hardware D3D11 context, **including plain headless**. The V6–V29 "WebGL context false / BLOCKED" history came from a different (container/Linux) runner and does not reproduce here. CDP `SystemInfo.getInfo` lists the Iris Xe device (vendor 0x8086, device 0x46A8) and Microsoft Basic Render Driver. `gpu_compositing`, `rasterization` and `webgpu` are `enabled` on hardware configs. `EXT_disjoint_timer_query_webgl2` is exposed but was **not used** in this spike, so GPU time is not isolated (see Unproven).

## 2. Scenes benchmarked (same seeded state for both)

Fixture: `JU.create('Adi',42)` + 120 ticks (node), injected unchanged into both pages. Both pages tick the sim at 1 Hz (the same cadence as `src/ui.js`). Measurement: 1 s warm-up, then 10 s of rAF timestamps (frame interval) and the CPU time of each page rAF callback, plus CDP `TaskDuration`/`ScriptDuration` and `performance.memory`.

- **A-v29-play**: the current game `play.html` (V29 WebGL1 path plus the full DOM UI), 6,574 triangles, 1 draw call, 38 baked models.
- **B-three-g1**: `prototypes/gpu-spike/` running Three.js r187 (pinned 0.187.0) on WebGL2. Runtime GLB import of all 44 `assets/models/*.glb` (0 failures), buildings from the real `JUNav.obstacles`, warung interior laid out like world.js, 24 NPC capsules placed by `JU.position()` (the call world.js uses), hemisphere + directional light, **PCF soft shadow map 2048²**, OrbitControls pan/zoom/rotate, raycast picking. About 36k triangles (shadow pass included) and 618 draw calls. Food GLBs alone are about 12k triangles, so food needs LODs.
- **B-three-g1-noshadow**: the same scene with shadows off: about 18k triangles, 309 calls.
- **B-three-g3**: a 3×3 grid of district copies, 72 NPCs, shadows on. About 55–64k triangles visible, 966–1124 calls. Built-in frustum culling dropped off-screen copies.

Note that B draws 3–5× more triangles than A, and A also pays for the DOM HUD/panel UI, which B doesn't have. The comparison therefore under-states B's per-triangle advantage and over-states A's renderer-only cost. That is good enough to choose a direction, not to quote as a renderer-only number.

## 3. Measured results (run-20261210T032540Z)

Frame interval in ms (p50/p95/p99), mean fps, and p95 CPU time of the rAF callback. **vsync-capped** configs are pinned at 60 Hz (16.7 ms), so for those the useful numbers are the p95/p99 tail and CPU ms. **Uncapped** configs show the real cost per frame.

### Hardware GPU (Intel Iris Xe, D3D11)

| Config | Viewport | Scene | fps | frame p50/p95/p99 | rAF CPU p95 | main-thread busy | JS heap MB |
|---|---|---|---|---|---|---|---|
| headless-default | 1200×676 | A-v29-play | 53.8 | 16.7 / **33.3 / 49.9** | 26.5 | 94.0% | 50.7 |
| headless-default | 1200×676 | B-three-g1 | 60.0 | 16.7 / 16.8 / 16.9 | 7.3 | 34.8% | 15.6 |
| headless-default | 1200×676 | B-three-g1-noshadow | 60.0 | 16.7 / 16.8 / 16.9 | 3.6 | 17.2% | 18.1 |
| headless-default | 1200×676 | B-three-g3 | 60.0 | 16.7 / 16.8 / 16.9 | 14.8 | 70.2% | 28.0 |
| headless-default | 390×844 @2x | A-v29-play | 59.6 | 16.7 / 16.8 / 16.9 | 16.7 | 77.6% | 17.6 |
| headless-default | 390×844 @2x | B-three-g1 | 60.0 | 16.7 / 16.8 / 16.9 | 7.0 | 31.3% | 20.0 |
| headless-default | 390×844 @2x | B-three-g1-noshadow | 60.0 | 16.7 / 16.8 / 16.9 | 3.6 | 16.0% | 16.2 |
| headless-default | 390×844 @2x | B-three-g3 | 59.0 | 16.7 / 16.8 / 33.3 | 16.2 | 75.8% | 23.0 |
| headed-default | 1200×676 | A-v29-play | 60.0 | 16.7 / 16.8 / 16.9 | 12.9 | 56.9% | 28.7 |
| headed-default | 1200×676 | B-three-g1 | 60.0 | 16.7 / 16.8 / 17.0 | 6.8 | 31.7% | 21.6 |
| headed-default | 1200×676 | B-three-g1-noshadow | 5.8 ⚠ | 16.7 / 1016 / 1016 | 4.3 | 2.2% | 18.1 |
| headed-default | 1200×676 | B-three-g3 | 60.0 | 16.7 / 16.8 / 16.9 | 14.5 | 68.0% | 28.0 |
| headed-default | 390×844 @2x | A-v29-play | 59.8 | 16.7 / 16.8 / 16.9 | 17.0 | 73.2% | 26.0 |
| headed-default | 390×844 @2x | B-three-g1 | 60.0 | 16.7 / 16.8 / 16.9 | 7.4 | 34.9% | 21.5 |
| headed-default | 390×844 @2x | B-three-g1-noshadow | 60.0 | 16.7 / 16.9 / 17.0 | 3.7 | 18.5% | 14.0 |
| headed-default | 390×844 @2x | B-three-g3 | 59.9 | 16.7 / 16.8 / 16.9 | 15.2 | 64.5% | 29.1 |
| **headless-default-uncapped** | 1200×676 | A-v29-play | 138.3 | 6.5 / 11.5 / 16.9 | 10.7 | 99.1% | 68.6 |
| **headless-default-uncapped** | 1200×676 | B-three-g1 | 185.1 | 5.4 / 7.9 / 9.1 | 7.2 | 98.9% | 25.0 |
| **headless-default-uncapped** | 1200×676 | B-three-g1-noshadow | 488.4 | 2.0 / 3.1 / 4.0 | 2.6 | 98.1% | 17.6 |
| **headless-default-uncapped** | 1200×676 | B-three-g3 | 118.5 | 8.6 / 11.2 / 13.8 | 10.6 | 99.3% | 26.0 |
| **headless-default-uncapped** | 390×844 @2x | A-v29-play | 145.7 | 5.9 / 12.7 / 18.2 | 11.7 | 99.3% | 111.6 |
| **headless-default-uncapped** | 390×844 @2x | B-three-g1 | 187.3 | 5.5 / 7.8 / 9.5 | 6.7 | 98.2% | 23.8 |
| **headless-default-uncapped** | 390×844 @2x | B-three-g1-noshadow | 558.8 | 1.9 / 2.6 / 3.1 | 2.0 | 97.1% | 17.3 |
| **headless-default-uncapped** | 390×844 @2x | B-three-g3 | 138.6 | 7.1 / 8.7 / 10.2 | 8.3 | 98.4% | 21.0 |

⚠ The headed-default 1200×676 no-shadow run is an anomaly: only 59 frames in 10 s, with main-thread busy at 2.2%. That pattern means Chrome throttled rAF for an occluded or background window; it isn't render cost. It is kept in the raw data, not dropped, and the next headed sample (portrait) ran a clean 60 fps.

### Software (SwiftShader). Not GPU evidence, shown only for context

| Config | Viewport | Scene | fps | frame p50/p95/p99 | rAF CPU p95 |
|---|---|---|---|---|---|
| headless-swiftshader | 1200×676 | A-v29-play | 16.2 | 66.6 / 83.3 / 100.0 | 22.1 |
| headless-swiftshader | 1200×676 | B-three-g1 | 6.5 | 150.0 / 183.2 / 183.3 | 5.6 |
| headless-swiftshader | 1200×676 | B-three-g1-noshadow | 9.1 | 116.6 / 133.2 / 133.4 | 3.2 |
| headless-swiftshader | 1200×676 | B-three-g3 | 4.8 | 216.5 / 233.2 / 233.3 | 17.9 |
| headless-swiftshader | 390×844 @2x | A-v29-play | 18.0 | 50.0 / 66.7 / 83.3 | 23.0 |
| headless-swiftshader | 390×844 @2x | B-three-g1 | 8.0 | 116.7 / 149.9 / 150.0 | 6.1 |
| headless-swiftshader-uncapped | 1200×676 | B-three-g1 | 10.5 | 5.8 / 40.1 / **2434** | 46.6 |
| headless-swiftshader-uncapped | 390×844 @2x | B-three-g3 | 7.1 | 11.6 / 1710 / 1792 | 1699.6 |

Under software GL, Three.js with shadows and lit materials is slower than the unlit V29 path, and uncapped runs show multi-second stalls. Any device that falls back to software GL (blocklisted GPU, broken driver) needs a low-tier path: shadows off, unlit, lower DPR.

### Interpretation (hardware)

- With vsync, A misses frames on the desktop viewport (p95 33.3 ms, p99 49.9 ms, rAF CPU p95 26.5 ms, main thread 94% busy). It does this with **1/5 of B's triangles**, because it rebuilds and re-uploads every vertex in JS each frame and the DOM UI shares the main thread. B-g1 holds 60 fps at a 7 ms CPU p95 and about 33% main-thread busy, while also drawing shadows, lit materials and runtime GLBs.
- Uncapped, B-g1 with shadows reaches a 5.4 ms p50 and 9.1 ms p99, against A's 6.5 ms p50 and 16.9 ms p99. B without shadows reaches a 2.0 ms p50. The shadow pass costs about 3.4 ms on Iris Xe; at 618 calls it is dominated by draw calls, which instancing or merging can cut.
- JS heap: B uses 15–29 MB, A uses 17–112 MB. A's heap grows when uncapped, because of the per-frame `verts` array churn.
- Draw calls (309–1124) are B's next bottleneck. There is no batching yet; static merge and `InstancedMesh` are the obvious next steps.

## 4. Correctness checks (B)

| Check | Result | Evidence |
|---|---|---|
| GLB runtime import | **PASS**: 44/44 loaded, 0 failures (38 from manifest plus 6 `food_*` loaded by filename) | `diagnostics.modelsLoaded/glbFailures` |
| GLB orientation | **PASS** (visual): the GLBs are Z-up and non-conformant to glTF Y-up; mapped (x,y,z)→(x,z,y), the same handedness as world.js, so the layout matches V29 (river at bottom-left) | `*-B-three-g1-*.png` vs `*-A-v29-play-*.png` |
| Raycast pick | **PASS**: clicking the projected centre of `warung:fridge` returned `warung:fridge` in all 30 B samples (30/30) (sw + hw, both viewports) | `bench.json[].pick` |
| State parity, 600 ticks | **PASS**: node, browser without renderer, and browser with renderer running all give sha256 `10b2382a…d2b9` (day 3, 20:00, `valid=true`) | `results.json.parity` |
| Renderer is read-only | **PASS**: state hash is identical before and after 60 rendered frames with no ticks | `parity.render_only_check` |
| Shadows | **PASS** (hardware): PCFSoft 2048² directional | screenshots |
| Pan/zoom/rotate | implemented (OrbitControls, ortho, zoom 0.65–2.5) but **not automated-tested** | `prototypes/gpu-spike/main.js` |
| Skeletal animation | **NOT RUN**: no rigged asset exists (all 44 GLBs have 0 skins and 0 animations); a Blender-authored rig is needed | GLB header scan |
| LOD / interior cutaway | **NOT RUN** as features. Only built-in frustum culling was observed (g3 visible tris < 9×g1); the warung is a static open shell | — |

## 5. Godot native: BLOCKED / NOT RUN

`where godot` finds nothing. There is no install under Program Files, LocalAppData or scoop, and winget is non-interactive here. Per the task and lead instruction, Godot was **not downloaded or installed**, so no Godot numbers exist and **none are claimed**. (Blender 5.3.1 is present but irrelevant to this measurement.)

Porting-cost comparison from repo facts:

| Factor | Three.js + existing JS sim | Godot 4 native |
|---|---|---|
| Simulation reuse | 100%: the 15 sim files (~89 KB, `src/engine.js`…`kitchen-v29.js`) load unchanged as classic scripts; parity shown above | Rewrite in GDScript/C# (sector, kitchen, navigation, life, market...), or embed JS (no first-party JS runtime) |
| Determinism | Proven: same code, same hash in node and browser | Must be re-proven after a port; float/RNG divergence risk; needs a cross-language golden-hash harness |
| Test reuse | 16 node test files (103 tests) plus soak tools keep running as-is | Node tests only cover the JS reference; Godot needs GUT/C# tests rewritten |
| Android path | Existing `deploy/capacitor.config.json` / `prepare-web.cjs` (WebView, ANGLE/GLES on device). Not yet built | Native Vulkan/GLES export, needs Android SDK + export templates |
| APK size | Three r187 core + module is about 2.1 MB unminified (`build/three.core.js` 1.47 MB + `three.module.js` 0.66 MB) plus the app; WebView is system-provided | Godot export template is typically tens of MB before game data (not measured here) |
| GPU features | WebGL2 now, WebGPU adapter present on this host; shadows, GLTF and skinning in-library | Stronger native renderer, better tooling for large scenes |
| Server/cloud reuse | `server/` (node) can share sim code for authority | Separate implementation, i.e. two sources of truth |

## Decision

**Primary runtime: Three.js (pinned 0.187.0, `vendor/three/`) rendering on WebGL2, driven read-only by the existing JS simulation, and shipped through the existing web/Capacitor path.**

Rationale: it measurably beats the V29 renderer on the same hardware GPU (60 fps with headroom vs dropped frames at about 1/5 of the triangle load), it delivers GLB import, picking and shadows out of the box, and it keeps a single deterministic simulation source (hash parity PASS) plus every existing test. Godot can't be measured here, and a port would fork the simulation.

## Rollback plan

1. V29 `src/world.js` (WebGL1 + Canvas2D fallback) stays untouched and remains the regression reference. The Three.js renderer will be introduced behind a renderer switch (for example `?renderer=v29|three`) and must implement the same `World` facade (`init/set/zoom/rotate/reset/diagnostics`), so either can be selected at runtime.
2. If mobile-device gates fail (sustained fps below 30 on the low tier, thermal, WebView GL blocklisting, memory), first fall back to the low-tier Three profile (no shadows, unlit, DPR 1), then to the V29 renderer. If WebView itself proves inadequate, reopen this ADR for Godot with the sim kept in JS as the authoritative reference, and require cross-runtime hash parity before any port.
3. The vendored files are pinned by sha256 in `vendor/three/PROVENANCE.json`; reverting means deleting `vendor/three/` and `prototypes/gpu-spike/`. Nothing in `src/` depends on them yet.

## Unproven / open (do not mark these PASS)

- **Mobile hardware**: no Android device was used. 390×844@2x is desktop emulation on an Iris Xe and is not a phone GPU, WebView or thermal result.
- **GPU time isolation**: the timer-query extension is available but was not used. Uncapped frame time is CPU+GPU combined.
- Skeletal animation (no rigs), LOD, interior cutaway, occlusion, instancing/batching, texture/material pipeline, and the WebGPU renderer are not exercised.
- Pan/zoom/rotate controls are not covered by an automated test.
- The visual layout comes from `JUNav.obstacles` and only approximates world.js art; it is a benchmark scene, not final art. The portrait framing is off-centre.
- `assets/manifest.json` lists 38 models while 44 GLBs ship (the 6 `food_*` are missing). The manifest's "import orientation needs verification" note is now answered: the GLBs are Z-up, not glTF-conformant Y-up.
- Superseded smoke runs are kept as evidence: `run-20261210T031640Z` (mirrored camera; console captured only in agent output), `run-20261210T032025Z` (wrong GLB axis order, 3 s), `run-20261210T032438Z` (2 s verification). Their numbers are not used in the tables above.
