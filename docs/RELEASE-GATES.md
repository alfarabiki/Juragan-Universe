# Release gates — NO-GO for public release

| Gate | Status | Required evidence before release |
|---|---|---|
| Core baseline / room / life tests | PASS (56 tests) | Continue regression on every change |
| Long seeded scenario | PASS (V12: 20 worlds × 60 days, funded test fixtures) | Add organic progression on V8 and long economy soak |
| Browser UI smoke | PASS (Canvas fallback; 1200x676 and 844x390) | Test all commands and accessibility, real browser origin persistence |
| WebGL | BLOCKED | Real GPU capture, GLB rendering, frame timing, device matrix; current Chromium context false |
| Save migration | PARTIAL | JSON round-trip tested; browser origin reload not tested because loopback blocked |
| World navigation | PARTIAL | Grid routes pass all 90 pairs; continuous navmesh, route cancellation, traffic, pedestrian safety remain |
| NPC social/health | PARTIAL | Family, relationships, work absences, recovery variations, hospital service capacity |
| Universe | PARTIAL | 6 operational sector prototypes; 30-sector target not implemented |
| Commerce / owner | NO-GO | Server authority, platform billing verification, replay/refund tests, RBAC/MFA, reconciliation, audit |
| Deployment | NO-GO | Android package, signing, emulator + physical devices, performance, privacy, store compliance |

Environment restrictions: GitHub/npm clone unavailable in prior attempt; WebGL context false with both SwiftShader launch variants; loopback browser navigation ERR_BLOCKED_BY_ADMINISTRATOR. Browser test uses inline HTML without real-origin save reload. No third-party code installed for V6–V8. Existing Playwright/Chromium used. No continuous background agent execution. Never label prototype as final APK or production.

V12 browser UI: room purchase, furnishing, listing, gym config and PT recruitment pass on Canvas fallback. Real-origin save still unverified. V12 admission and monthly budget rules documented in SPRINT-V12-ADMISSIONS.md. This is NO-GO for release.

## V15 checkpoint
NO-GO: new JS simulation and browser Canvas2D pass. Native GPU renderer unavailable in test runner; HTTP origin and intercepted HTTPS blocked, mocked save only. No Android device, native package, real billing, production owner backend, full relationship family simulation or complete world art. No new external repo installed. Next V16 property/construction and design polish, V17 market/competitor, V18 native GPU/rigging; review and preserve this checkpoint.

## V18 checkpoint — NO-GO
76/76 engine tests; 12 × 60-day funded stress; stage-specific 4 × 20-day tests each; Canvas responsive smoke PASS; 38 validated GLB. GPU runtime, rigging, production art, physical devices, authentic browser storage, real commerce, owner backend and Android still BLOCKED/PENDING. File:// navigation returned ERR_BLOCKED_BY_ADMINISTRATOR. No external repository installed. Separate land registry, full floor navigation, distinct competitor destination and broader economic balancing remain open.

## V22 checkpoint — NO-GO
83/83 regression, 240 cumulative game days funded fixture, 20-account wallet soak, HTTP local sandbox persistence and access tests pass. Browser Canvas2D mocked storage test passes; actual browser-origin cloud and PWA install unverified. Google/Apple/iCloud, actual store billing, authoritative job settlement, refund, production owner RBAC/MFA, GPU/rigging/production art, full universe, Android/iOS package and physical device tests all outstanding. Do not publish or enable real payments.

## V23 — NO-GO
Kitchen regression, organic-funded warung soak and seeded browser smoke pass. Full production art, GPU, genuine browser origin, native mobile build/device QA, all-sector integration and billing gates remain open. See SPRINT-V23-WARUNG.md.

## V29 checkpoint — NO-GO
103/103 regression; 420 cumulative game days (16 worlds) across two organic-start managed scenarios; browser seeded Canvas tests for service, zoom, layout, night and five new sector previews. Six food GLB assets validated. True GPU, rigged characters, final art, independent equipment in all sectors, real browser storage, actual store billing, owner production security, native build and device testing remain open. Do not publish.
