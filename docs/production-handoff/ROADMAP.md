# ROADMAP V30–V50 — execution contract

Nomor sprint merupakan work breakdown, bukan janji jadwal. Tambah Vxx.a/b bila perlu; jangan melewati dependency. S35 spike GPU dapat dimulai paralel sejak V30 untuk menghindari rework aset. S45–S47 security design mulai awal, implementasi setelah contracts stabil.

## V30 — Baseline & integrated service QA
**Lead agents:** release-orchestrator, architecture-engine, qa-simulation.

**Implement:** Reproduce 103 legacy tests, registry, both V29 browser/soak suites; map all UI commands and blocked reasons; fix service disabled, dirty plates, unpaid orders, cancel/retry, stale UI; real browser-origin storage proof.

**Acceptance:** All legacy tests + new service E2E; no double serve/pay; fresh and migrated saves; landscape/portrait captures.

**Artifacts:** `reports/sprints/V30/` (scope, diffs, commands, tests, raw logs, captures, stress seeds, open issues, verdict), Git checkpoint + registry update.

## V31 — Art bible & character production
**Lead agents:** art-director, asset-3d-builder, animation-character.

**Implement:** Reference board Papi Kost + global games, Indonesian architectural cues, palette, scale, silhouettes, original male/female adult NPC rig, wardrobe, faces, distinct jobs; asset manifest and export pipeline.

**Acceptance:** Imported rig and actual game capture, distinct identities and clothing, license provenance, readability at game camera.

**Artifacts:** `reports/sprints/V31/` (scope, diffs, commands, tests, raw logs, captures, stress seeds, open issues, verdict), Git checkpoint + registry update.

## V32 — Animation & service choreography
**Lead agents:** animation-character, warung-operations, gpu-rendering.

**Implement:** Walk path, seat, order, prep, cook, carry food, serve, eat, pay, clear and wash; animation state transitions linked to real lifecycle; no teleport or duplicate character.

**Acceptance:** Record gameplay sequence and interruption/resume, moving furniture and collision tests, no visual mutation of economy.

**Artifacts:** `reports/sprints/V32/` (scope, diffs, commands, tests, raw logs, captures, stress seeds, open issues, verdict), Git checkpoint + registry update.

## V33 — Deep interior all baseline sectors
**Lead agents:** sector-universe, property-construction, asset-3d-builder.

**Implement:** Kos all floors, cafe, gym, laundry, minimarket, hospital NPC service; cutaway, camera zoom, object click, capacity, queue, condition and use; original scene assets.

**Acceptance:** Each sector opens from world; actual NPC + service objects, no fake occupancy, visual state matches engine; UI E2E each.

**Artifacts:** `reports/sprints/V33/` (scope, diffs, commands, tests, raw logs, captures, stress seeds, open issues, verdict), Git checkpoint + registry update.

## V34 — Construction, independent equipment & layout
**Lead agents:** property-construction, warung-operations, ui-ux-builder.

**Implement:** Land purchase, room/floor ownership, build jobs, stairs, furniture footprints, preview/rotate/place, path clearance; buy pot/wok/burner/gas separately; seat/plate and staff capacity.

**Acceptance:** Invalid placement blocked, paid upgrades physically appear, capacity min of relevant resources, cancellation and no double charge.

**Artifacts:** `reports/sprints/V34/` (scope, diffs, commands, tests, raw logs, captures, stress seeds, open issues, verdict), Git checkpoint + registry update.

## V35 — GPU engine decision and vertical slice
**Lead agents:** gpu-rendering, architecture-engine, build-deployment.

**Implement:** Benchmark Three.js + existing JS vs Godot native port with same scene and fixtures; ADR select ONE main runtime; actual GPU context, GLB load, pick, shadows, animation, camera, mobile prototype. Preserve V29 fallback as regression reference.

**Acceptance:** Measured frame time, CPU/GPU/memory, comparable state outcomes and visual capture; no GPU claim from Canvas; decision with rollback.

**Artifacts:** `reports/sprints/V35/` (scope, diffs, commands, tests, raw logs, captures, stress seeds, open issues, verdict), Git checkpoint + registry update.

## V36 — World navigation, traffic & environment
**Lead agents:** living-npc, gpu-rendering, asset-3d-builder.

**Implement:** Walk/drive routes, road/sidewalk graph, avoidance, doors/stairs, route interruption, day/night/rain, campus/market/park/clinic geography and travel time.

**Acceptance:** Every reachable venue route valid, no stuck/duplicate agents; seeded stress + visual weather/travel proof.

**Artifacts:** `reports/sprints/V36/` (scope, diffs, commands, tests, raw logs, captures, stress seeds, open issues, verdict), Git checkpoint + registry update.

## V37 — Origin, NPC life & daily event engine
**Lead agents:** living-npc, game-design-research.

**Implement:** Origin templates, seed reproducibility, new profile, budget/needs/job, family/relationships, pets, visitors, sleep/noise, complaints, Indonesian holidays and events with time windows/cooldowns/conditions.

**Acceptance:** Same seed reproducible; differing seeds meaningful; minute/day/month transitions; guest/noise/pet/injury chains, no event storms.

**Artifacts:** `reports/sprints/V37/` (scope, diffs, commands, tests, raw logs, captures, stress seeds, open issues, verdict), Git checkpoint + registry update.

## V38 — Household economy & housing
**Lead agents:** property-construction, economy-balancing.

**Implement:** Income, cash vs reserve, expenses, rent affordability, applicant matching, deposits, arrears, renewal/termination, utility bills and furniture impacts; no instant occupancy.

**Acceptance:** Room purchase → furnishing → listing → apply → accept → pay → renew/move; zero double lease, negative affordability, budget domino.

**Artifacts:** `reports/sprints/V38/` (scope, diffs, commands, tests, raw logs, captures, stress seeds, open issues, verdict), Git checkpoint + registry update.

## V39 — Gym, cafe, health and food depth
**Lead agents:** sector-universe, warung-operations, living-npc.

**Implement:** Membership options, PT booking and wages, workout plans, wear/injury/clinic/recovery/work impact; cafe drinks/food, dine-in/takeaway, queue, stock; recipe ingredients, prep stations and batch sizing.

**Acceptance:** Gym → clinic → income → rent/cafe spend scenarios; all purchases ledgered; no instant injury cure or unearned revenue.

**Artifacts:** `reports/sprints/V39/` (scope, diffs, commands, tests, raw logs, captures, stress seeds, open issues, verdict), Git checkpoint + registry update.

## V40 — Laundry, retail, procurement & competition
**Lead agents:** sector-universe, economy-balancing.

**Implement:** Wash/sort/dry/iron, machine allocation, claims and delivery; retail SKU and expiry; supplier price, travel, lead time, quality, competitors with own destination, finances, staff and stock.

**Acceptance:** Independent sector lifecycle, stock conservation, real budget transfers; competition elasticity and refund tests.

**Artifacts:** `reports/sprints/V40/` (scope, diffs, commands, tests, raw logs, captures, stress seeds, open issues, verdict), Git checkpoint + registry update.

## V41 — Expansion A: food and property
**Lead agents:** sector-universe, property-construction.

**Implement:** Extend angkringan/rumah makan, coffee shop, restoran, catering; kos, kontrakan, apartemen, villa, hotel. Different service and property contracts, location/season, assets, staffing. Reuse core without duplicate state.

**Acceptance:** 10 original sector paths verified (count existing when applicable), unique mechanics and end-to-end tests, no menu-only unlocks.

**Artifacts:** `reports/sprints/V41/` (scope, diffs, commands, tests, raw logs, captures, stress seeds, open issues, verdict), Git checkpoint + registry update.

## V42 — Expansion B: lifestyle and retail
**Lead agents:** sector-universe, asset-3d-builder.

**Implement:** Gym, barbershop, salon, spa, sport center; toko kelontong, minimarket, supermarket, toko elektronik. Booking/service vs shelf inventory, membership, maintenance, demand.

**Acceptance:** 9 sector paths verified, unique service contracts, assets, staff and customer journey.

**Artifacts:** `reports/sprints/V42/` (scope, diffs, commands, tests, raw logs, captures, stress seeds, open issues, verdict), Git checkpoint + registry update.

## V43 — Expansion C: services, industry and tech
**Lead agents:** sector-universe, economy-balancing.

**Implement:** Laundry, bengkel, cuci kendaraan, logistik; peternakan, pertanian, pabrik makanan, distributor; warnet, gaming center, software house. Input/output, capacity, repair, delivery, contracts, supply chain.

**Acceptance:** 11 sector paths verified; group internal transfers not double counted; 30-sector traceability (hospital public facility separate).

**Artifacts:** `reports/sprints/V43/` (scope, diffs, commands, tests, raw logs, captures, stress seeds, open issues, verdict), Git checkpoint + registry update.

## V44 — Organization, multi-business & progression
**Lead agents:** economy-balancing, architecture-engine, ui-ux-builder.

**Implement:** Level 5 sector choice, no permanent lock, organic unlock/capital, policy delegation, employees/manager/holding, branches, city expansion, asset registry and group reporting.

**Acceptance:** Organic progression warung→chosen sector across multiple seeds; delegation cap, wages, insolvency/recovery; no paid progression wall.

**Artifacts:** `reports/sprints/V44/` (scope, diffs, commands, tests, raw logs, captures, stress seeds, open issues, verdict), Git checkpoint + registry update.

## V45 — Account & persistence production
**Lead agents:** backend-commerce, security-supply-chain.

**Implement:** Provider identity verified; guest/linking; versioned save migration, offline bounded simulation, atomic backups/restore, real origin reload, cloud conflict resolution, privacy and account deletion.

**Acceptance:** Old/new saves, reboot, network failure, concurrent sync, account takeover negative tests, no loss of legitimate progress.

**Artifacts:** `reports/sprints/V45/` (scope, diffs, commands, tests, raw logs, captures, stress seeds, open issues, verdict), Git checkpoint + registry update.

## V46 — Diamond commerce & job authority
**Lead agents:** backend-commerce, security-supply-chain.

**Implement:** Server wallet, SKU store pricing, purchase verification, refund/revoke handling, idempotency, atomic spend + job completion, server clocks, replay and reconciliation, free option, no cash-out.

**Acceptance:** Sandbox actual store flow; repeated receipts/webhooks, pending/failure/refund, concurrent spend, clock tamper; no real charges.

**Artifacts:** `reports/sprints/V46/` (scope, diffs, commands, tests, raw logs, captures, stress seeds, open issues, verdict), Git checkpoint + registry update.

## V47 — Owner console & operations
**Lead agents:** backend-commerce, ui-ux-builder.

**Implement:** Separate owner portal RBAC/MFA, maker-checker for sensitive adjustments, audit, product catalog config/version, event rollout/rollback, reconciliation, support, monitoring and redacted analytics.

**Acceptance:** Unauthorized role rejected, adjustment audit, refund reconciliation, restore drills, secret scan; no production credentials in ZIP.

**Artifacts:** `reports/sprints/V47/` (scope, diffs, commands, tests, raw logs, captures, stress seeds, open issues, verdict), Git checkpoint + registry update.

## V48 — Mobile build & optimization
**Lead agents:** build-deployment, gpu-rendering.

**Implement:** Build signed test APK with test key and AAB candidate per platform rules; Android emulator + physical low/mid/high device matrix; touch, rotate, pause/resume, thermal, memory, crash/ANR, battery; iOS readiness separate.

**Acceptance:** Measured target ≥30 FPS on agreed low tier, no critical bugs/crashes, native storage and purchase sandbox; missing hardware marked BLOCKED.

**Artifacts:** `reports/sprints/V48/` (scope, diffs, commands, tests, raw logs, captures, stress seeds, open issues, verdict), Git checkpoint + registry update.

## V49 — Integrated regression & release hardening
**Lead agents:** qa-simulation, security-supply-chain, documentation-auditor.

**Implement:** Run all suites clean checkout; organic and funded stress separately; migration/replay/property tests, fault injection, visual golden scenes, manual playtest, dependency audit, privacy/store checklist.

**Acceptance:** Zero P0/P1; no unwaived critical gate; reproduce artifacts, complete traceability, performance evidence; no mock substituted for production proof.

**Artifacts:** `reports/sprints/V49/` (scope, diffs, commands, tests, raw logs, captures, stress seeds, open issues, verdict), Git checkpoint + registry update.

## V50 — Final release candidate & external review
**Lead agents:** release-orchestrator, qa-simulation, documentation-auditor.

**Implement:** Package source/build, runbook, SBOM, assets, all sprint logs, release gates, final report and evidence; independent QA verdict and owner approval required for public release.

**Acceptance:** GO only if all required gates proven; otherwise BLOCKED/NO-GO with precise action. No public publish or live payment enablement.

**Artifacts:** `reports/sprints/V50/` (scope, diffs, commands, tests, raw logs, captures, stress seeds, open issues, verdict), Git checkpoint + registry update.
