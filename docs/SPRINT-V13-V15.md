# V13–V15 sprint journal (2026-12-10)
## Baseline
V12 source imported unchanged; npm test reproduced 56/56. All existing evidence retained. No new remote repository installed; previous reference candidates remain in REFERENCES.md. New code is original. Runtime remains JS browser alpha; native Android, backend and GPU gates remain open.

## V13 — Household economy
### V13.1 Employment and earning
- V13.1.1 Occupation derives from persistent NPC role; work attendance counted at each 5-minute simulation tick between 08:00–16:00.
- V13.1.1.1 Daily earnings at midnight: students get their configured allowance; informal workers have seeded variation; workers/drivers use attendance fraction; injury reduces worker/driver earnings and rain reduces driver's earnings. These are gameplay approximations, not wage law.
- V13.1.2 Actual earned amount flows to NPC cash and external income counter; living costs flow to external expense counter. No minting to player cash.
### V13.2 Household and saving
- V13.2.1 Dependents are abstract financial obligations, not simulated children or spouse entities. Each dependent adds daily cost; base living expense is Rp20k/day.
- V13.2.2 A protected cash reserve reduces discretionary spending alongside rent/membership reserves. 5% of daily earnings saved if free cash exceeds Rp80k; emergency withdrawals up to Rp40k if cash is under Rp20k. Transfers stay inside household.
- V13.2.3 Projected income is smoothed over a 7-step exponential window (not an exact rolling average). The common admission/gym budget uses it. Existing leases remain locked; monthly renewal still follows V12.
- V13.2.4 UI NPC profile shows work, actual last income, dependents, savings, affordability. Application panel shows dependents and savings.
### Exit
`node --test tests/v13-household.test.cjs` 3/3. Stress 4 seeds ×15 days, all invariant checks pass; seeded funding fixture, not organic. Files `src/household.js`, `src/engine.js`, `src/admissions.js`.

## V14 — Relationships
### V14.1 Mutual progression
- V14.1.1 Only adult NPCs (20–48 seeded ages); both must be open to relationships, single, co-located, uninjured, and reciprocal affinity >=75; seeded proposal opportunity at hourly boundary.
- V14.1.2 Unique reciprocal partner references; dating starts at trust 60. Co-location increases trust; committed stage after >=7 days and trust >=80. Absence >=3 days reduces trust; separation below 20. Both references updated together.
- V14.1.3 No automatic merging of accounts, room lease or family. Guest system prefers partner when selecting candidate, still requires the existing consent/room rules, curfew, travel and incident conditions. No marriage/childbirth/cohabitation lifecycle yet.
### V14.2 UI and events
NPC profile exposes partner/status, history is bounded, story inbox records dating/commit/separation. Existing social graph and visit engine reused. Relationship preference is a simplified mutual opt-in; orientation preferences are not modeled.
### Exit
`node --test tests/v13-household.test.cjs tests/v14-relationships.test.cjs` 6/6. Stress 4 seeds ×15 days, 32 dating records, all invariants pass. Files `src/relationships.js`, `src/guests.js`.

## V15 — Gym operations
### V15.1 Training schedule
- V15.1.1 Three seeded goals: cardio 30m, strength 40m, mobility 20m; distinct fatigue and fitness gains.
- V15.1.2 Admission requires existing membership, physical presence, available energy, acceptable fatigue, no injury, equipment condition >=25, available equipment slot and overall gym capacity. One session per NPC per game day. NPC attempts on 15-minute boundaries. Existing V12 phantom repeat-visit logic disabled while V15 active.
- V15.1.3 Session locks equipment and trainer until completion/interruption. A failed PT eligibility check falls back to regular exercise. Interruption releases slot; paid PT is charged at start (no partial refund currently).
### V15.2 Equipment and PT
- V15.2.1 Separate slots per program (2 default, upgrade to 8 for Rp180k/slot); owner debit uses ledger; overall capacity remains independent.
- V15.2.2 Trainer concurrent capacity, four PT sessions per trainer per day, rolling 30-day spend limit, projected monthly affordability and spendable cash checked before charge. PT payment recorded once in owner ledger and V12 session record.
### V15.3 Health domino
- V15.3.1 At completion: energy/hunger/fatigue, equipment wear, visit counter. If seeded injury probability from wear, fatigue, energy and PT modifier triggers, mark untreated; existing travel engine routes to hospital, pays from NPC cash, records debt and recovery. Fitness only increases on successful completion.
- V15.3.2 Rest at home/kos reduces fatigue hourly. Injury can reduce worker income at midnight, therefore future rent and PT affordability.
- V15.3.3 First stress run: 331 injuries vs 3494 completed workouts. Reduced risk coefficient to 0.25; final run 140 injuries vs 3657 completed workouts. This is simulation balancing, not medical risk estimate. Realistic calibration remains a gate.
### V15.4 Design
7 new original GLB components; mesh-based gym cutaway; equipment count reflects purchase. World fallback adds river, park, pavement, facade, crosswalk and gym categories. Portrait scales world 1.53× and uses bottom sheet; landscape retains side management sheet. See DESIGN-V15.md.
### Exit
Full regression `npm test`: see evidence/v15-engine.txt. Stress 12 seeds ×45 days (540 days); 57 accepted applications, 48 occupied rooms, 95 gym members, 411 retained PT records, 37 renewals, 3657 workouts, 140 injuries, 101 dating records. Funding and XP are test fixtures. All 12 passed state validation and JSON roundtrip after each day. Browser test passed with in-memory storage; direct HTTP and intercepted HTTPS blocked; WebGL unavailable, Canvas fallback verified. All failed evidence retained. NO-GO for production.
