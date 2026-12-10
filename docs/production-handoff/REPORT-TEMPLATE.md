# Final and per-sprint reporting contract
Create `reports/STATE.json` (version, baseline_sha, head, last_verified_sprint, tasks [{id,status,dependencies,owner,files,tests,evidence}], gates, blockers, next_command). Values PASS/FAIL/BLOCKED/NOT_RUN/IN_PROGRESS; no misleading boolean. Create `reports/sprints/Vxx/REPORT.md`, raw evidence and manifest each sprint. Include objective, source paths, before/after behavior, assumptions/decisions, git commits, subsystem IDs, dependency/event changes, migrations, agent outputs, tests with commands/exit codes, seed/fixture/date/env, visuals and remaining work. Append failed logs (do not replace). Independent QA verdict and reviewer identity/role.

Final `reports/CHATGPT-FINAL-REVIEW.md`:
1. Executive summary + GO/NO-GO/BLOCKED + actual scope complete vs planned (include all 30 sectors).
2. Baseline V29 SHA, final commit, build IDs, changed files, architecture ADR (GPU decision, data migration), 18-agent actual usage and outputs (not merely definitions).
3. V30–V50 matrix: objective, status, source, tests, evidence, stress, defects, gate, next.
4. Deep subsystem traceability: registry/event graph, contracts, leaf coverage and gap list; runtime/UI/asset proof.
5. Gameplay evidence: player from origin through organic warung → level 5 → expansion; full customer service, kos registration/rent/furniture, gym/PT/injury/clinic/budget, cafe/laundry/retail, each expansion sector, cross-sector domino.
6. Visual: actual screenshots (landscape/portrait) and short captures, real GPU/rigging proof, asset inventory + license, before/after, known flaws.
7. QA: legacy/new counts, integration, stress seeds/days, funded vs organic results, replay and economy distributions, migration, actual environment/exit codes and original failure logs. Android device/perf results; if no device, BLOCKED.
8. Commerce and security: sandbox receipt/refund/atomic spend, role controls, audit, SBOM, privacy; no live charges. Explicit missing owner dependencies and remaining vulnerabilities.
9. Build/install/run/rollback instructions, package hashes, known issues, next action. No unsupported claim.
10. Questions for independent reviewer (architecture, gameplay, design, security, readiness).

Package report, machine-readable state, current registry, events/dependency map, per-sprint reports, relevant raw logs, source diff/commit references, captures and manifest as CHATGPT-FINAL-REVIEW.zip. Include full source in separate clean archive; no credentials or private player data. Owner uploads review ZIP into ChatGPT, along with full source ZIP if code review requested. ChatGPT cannot receive unsolicited reports from Claude; no automatic external transmission.
