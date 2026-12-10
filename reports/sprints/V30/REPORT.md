# Sprint V30 - Baseline reproduction and integrated service QA

Verdict: **PASS for scope below; project release gate remains NO-GO.** Reviewer role: lead (integration) with independent qa-simulation agent (V30.5). Host: Windows 11, Node 24.14.1, Python 3.14.6 (PYTHONUTF8=1), Playwright 1.61, Chrome 158, Intel Iris Xe.

## Objective
Reproduce the V29 baseline (103 tests), map every UI command and blocked reason, fix service defects, add source-level event IDs and idempotency (`src/core-v30.js`), prove real browser-origin storage, preserve all prior evidence.

## Baseline (before any change, SHA 93401a1, tag v29-baseline)
npm test 103/103; soak:kitchen, soak, build:web exit 0; validate_registry PASS (155 nodes, 170 refs); browser v29 and v29_sectors PASS. Logs: `raw/baseline-commands.log`. First failures (cp1252 UTF-8 decoding on this host, hardcoded `/usr/bin/chromium`) preserved as `*-FIRST-FAILURE-*.log`; fixed in tools (`tools/build_inline.py` UTF-8/LF, `tools/run_browser.py` runner), legacy tests untouched.

## Changes
- V30.3 serve lifecycle: `serveReason()` single source of truth; missing order/customer handled; 10 service tests incl. 6 seeds x 300 step fuzz.
- V30.4 UI command map: 70 emitted command types (20 UI-local, 50 engine), 0 dead buttons, 0 throws; label fixes (kos floor price, build state, locked reasons).
- V30.5 origin storage: real http-origin `localStorage` survives reload and full browser restart byte-identical; 14 legacy save fixtures migrate with cash/ledger/diamonds/leases unchanged (38 migration tests: 30 pass, 8 todo); corrupt saves do not crash. Fixes after QA: rejected save backed up before overwrite (D3), `importSave` now migrates.
- V30.7 `src/core-v30.js`: event envelope (eventId, type, schemaVersion, tick/day/minute, entity, causationId, correlationId, source, payload), bounded log (600) and idempotency keys (400), optional `requestId` on commands; `docs/EVENT-CATALOG.json`.
- V30.8 soak: `tools/soak-v30.cjs`, 10 worlds x 30 days, invariants every 24 ticks. Distributions identical before and after final fixes (served p50 926, missed mean 8, cash p50 6,357,200).
- V30.9 hardening: prototype-key guards (job type, fixtureSell, cafe menu), washing without soap no longer locks service (hand-wash, hygiene penalty).
- Security (V45.S0 early): server admin-token entropy check, digest compare, Host allowlist; threat model, findings F-01..F-15, SBOM notes in `docs/security/`.

## Results (after all merges)
npm test: 160 pass, 0 fail, 8 todo (todo = documented pre-V12 lease rewrite defect OI-30.6). Browser v29, v29_sectors, v30_origin: hard fail 0. WebGL renderer in these runs = Intel Iris Xe D3D11 (desktop integrated GPU, not mobile/native proof); SwiftShader runs labelled software.

## Honest corrections
- Lead overwrote historical `evidence/v29-*.png` by running legacy browser suites; restored from tag in commit 187b97f; runner now redirects screenshots to `reports/_rerun`.
- QA run 1 of browser_v30_origin failed once (service-worker boot timeout under load), not reproducible in 4 sequential runs; its raw log was overwritten and is a labelled reconstruction.
- A `life.js` capacity fix was tried, increased missed orders (8 to 14 mean), was reverted; logged as OI-30.1 for V32.

## Open issues
OI-30.1 queue/seat reservation (V32); OI-30.2 waste on unpaid cooked orders (V39); OI-30.3 reason functions for hire/PT/gym/policy (V34); OI-30.4 touch targets <44px; OI-30.5 client diamonds/job speed-up (V46); OI-30.6 pre-V12 lease rewrite (owner decision); OI-30.7 no visible notice for rejected save; OI-30.8 HUD overlap with Warung panel on small viewports; OI-FB1 owner design feedback (art generic, eating/cooking invisible, weak animation).

## Not done / blocked
No Android device, no store sandbox credentials, Godot not installed, no native GPU/mobile evidence, no production anything.
