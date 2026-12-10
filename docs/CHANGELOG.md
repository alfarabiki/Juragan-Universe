# Development history — 10 Dec 2026

- V5 baseline: 19 tests, browser Canvas projection, 5 business sectors, demo diamond, procedural GLB assets. Original package retained in prior release.
- V6: additive property/fixture state, placement, resale, NPC mood and social graph; native WebGL mesh renderer implementation and explicit Canvas fallback. Renderer GPU branch NOT verified (Chromium WebGL context unavailable). Browser v6 attempt blocked by environment. See evidence/engine-v6.txt and browser-v6.txt.
- V7: room-by-room furnishing, rent and tenant association, minute checks, 7 kinds of conditional complaints, pet and quiet rules, café construction and shared NPC budget. Added models and room UI. Initial browser test timed out because fallback had no diagnostics; recorded in evidence/browser-v7.txt.
- V8: exclusive physical NPC locations, distance-based transit, daily routines, location-gated orders / visits, reciprocal acquaintances and mutual invitations, gym injury -> hospital -> medical bill/debt -> recovery; NPC profile and hospital panel, fallback diagnostics and map markers. 40/40 engine tests; browser fallback smoke tests passed. Not release-ready.

## Explicit decisions
- Keep seeded local simulation; no LLM runtime. Five simulated minutes per second; iterate each elapsed minute for room and travel cases. Do not claim one real minute equals one game minute.
- No actual store purchase, no owner authentication, no actual medical advice. Injury outcomes are fictional balancing.
- Existing membership and lodging selection are simplified; merchant choice is heuristic not full competitive market. Straight-line world display for transit; no navigation mesh or obstacle collision. Social invitations are mutual abstract plans; no formal dating/family lifecycle yet.
- Retain old test outputs, including failures, instead of replacing evidence with success claims.

## Sprint checkpoints V9–V12 (10 Dec 2026)
- V9: deterministic four-neighbour grid routing with cached paths; 90 ordered routes checked, no obstacle cells, path migration and copy isolation. Not a continuous navmesh or traffic simulator.
- V10: guest invitations, reciprocal interest, travel, host and room rules, curfew, neighbour noise complaint; regression 47/47 after V9–V10. No romance/family implementation.
- V11: room cutaway projects original model triangles using real fixture positions and wear; UI grid placement/move replaces prompt coordinates. Actual Canvas projection, not GPU. Browser fallback smoke passes.
- V12: individual room acquisition, empty room furnishing and listing, eligibility/profile, player approval/rejection, stale quote invalidation, locked 30-day rent, monthly gym, PT price/hire/daily wage/weekly cooldown/4 sessions per trainer daily, 30-day PT budget, accrued rent/gym reserve for discretionary purchases. Legacy weekly auto-leasing and gym enrollment disabled only for V12 saves. Monthly lease renewals keep original rate; listing rate changes apply to future tenants. Legacy opened rooms grandfathered, closed lots not free. `src/admissions.js`, `tests/admissions.test.cjs`.
- V12 test: 56/56. Stress 20 seeds × 60 days, funded/XP test fixture, not organic progression. Initial scenario with no food service/room operations produced zero renewals; retained evidence. Managed scenario with food service and maintenance: 88 approved applications, 80 occupied rooms at end, 160 members, 544 PT sessions, 72 renewal transactions. Reserve also added to routine purchases. Browser initial assertion mismatch recorded, corrected test wording, no app fix needed; browser UI passed on fallback. Real GPU, real-origin persistence and native device not verified.

## V13–V15
- V13: household finances, attendance-driven income, dependent expenses, reserves, savings and projected earnings.
- V14: reciprocal adult relationships and partner-prioritized guest offers, relationship state and story history.
- V15: capacity-bound exercise jobs, optional PT, equipment purchase, fatigue, health chain, 7 GLBs, gym mesh preview, adaptive HUD and background details. Retuned injury risk after stress test. See SPRINT-V13-V15.md, DESIGN-V15.md and evidence.

## V16
Paid timed floor expansion, migration, room eligibility gates and sandbox diamond speedup. Targeted regression/soak in evidence/v16-*.
## V17
Rival food stall integrated with NPC utility, budget, stock, memory and external expense; district panel. Targeted tests/soak in evidence/v17-*.
## V18
Floor facade, interior shading, walking motion, map parity work, five new original GLB components; 76 regression tests, 12 × 60-day funded soak, responsive browser evidence. GPU and real-origin save blocked; NO-GO.

## V18 follow-up / V19 / V20 / V21 / V22
- V18 follow-up: panel contrast, focus, responsive controls. No GPU or new asset claim.
- V19: optional cafe menu, separate stock/price and NPC sales, ledger/needs/memory connection.
- V20: sandbox SQLite wallet and save, guest session, owner summary, HTTP integration tests.
- V21: web deployment files, optional Capacitor scaffold and runbook. Native build blocked.
- V22: 83 tests, 240 game days stress, wallet replay soak, browser smoke, NO-GO gate. See SPRINT-V19-V22.md.

## V23 — Warung service & interior
- Physical stove/pot slots and paid expansion; explicit availability and no staff-created equipment.
- Seat lifecycle, visible dining dwell, waste and cancel tracking, feasible-order delegation.
- Cutaway CPU interior, recipe illustrations, responsive operations panel, active-state reasons and queue jump.
- Legacy migration and server validation; 93 regression tests, 16 x 30-day stress, browser smoke and structural registry checks.

## V24–V29 (integrated checkpoint)
- V24: six recipes total, three added ingredients with expiry, selectable menu and original food geometry.
- V25: individual station wear, repair and available-slot selection.
- V26: clean/dirty dish ledger, washing, service priority UI and staged poses.
- V27: five sector cutaway previews, existing gym/room retained.
- V28: warung fixture move grid linked to table positions; protect occupied seats.
- V29: lighting, zoom modes, detailed props, responsive UI and regression/soak. Browser first failure preserved; corrected. 103 tests, 420 cumulative game days, 16 worlds, two browser suites. NO-GO; Canvas fallback only.

## V30 (2026-12-10) - baseline reproduction, events, service QA
- `src/core-v30.js` top wrapper: event envelope, bounded log, command idempotency (`requestId`); `docs/EVENT-CATALOG.json`.
- Service serve/wash fixes, UI command map (70 types), prototype-key guards, server hardening, rejected-save backup, import migrate.
- Real-origin storage proof, 14 legacy save fixtures, 160 pass / 0 fail / 8 todo.
- Correction: lead overwrote historical v29 evidence PNGs during re-runs; restored (187b97f) and runner redirected. See reports/sprints/V30/REPORT.md.
- V35.S1 spike merged: ADR-0001 selects Three.js (pinned 0.187.0) as main runtime; Godot BLOCKED (not installed).

## V34.1 — Independent warung equipment (warung-operations)
- New runtime entry `src/kitchen-v34.js` over `src/core-v30.js` (index.html + sw.js `ju-v34-static`). Burners = `kitchen29.equipment[]` (now with `id`, `paid`); cookware (panci/wajan) and LPG 3 kg tanks in `s.kitchen34`. Recipes declare `tool` (panci: nasi/kopi/mie; wajan: goreng/telur/miegoreng).
- Engine hooks (only when `s.kitchen34` exists): cookReason names the binding constraint (kompor -> juru masak -> panci/wajan -> gas -> bahan); cook reserves matching cookware and draws `recipe.work` gas units; global repair job also restores cookware.
- Commands: `buyEquipment{kind}`, `sellEquipment{id}` (idle only, 50% of paid, starter gear not sold), `gasRefill{id}` (<=25%), `cookwareRepair{id}`; `kitchenExpand` bundle kept. `equipmentReason` is the single source for UI text and rejection. Events `equipment.bought`, `equipment.sold`, `gas.empty` via `core-v30.envelope`.
- Migration: V29/V30 slot -> burner + serbaguna panci, one full tank, playerSpan=max(2,stations): same capacity, no cash change.
- `tools/ui_command_map.cjs` now probes the current entry (kitchen-v34) and excludes the `s.bus` audit log from the no-mutation-on-failure check.
- Evidence: `reports/sprints/V34/raw/` (npm test, soak-v30 identical to baseline, soak-v34 10x30, browser logs incl. two failed browser_v34 runs), captures in `reports/sprints/V34/captures/`. Canvas fallback only; no GPU claim.
