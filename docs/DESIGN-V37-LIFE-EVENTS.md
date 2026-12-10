# V37 design: origins, NPC life and the daily event engine (task V37.D1)
Status: **design and data contract only**. No `src/` file was changed. The runtime implementation belongs to V37 living-npc; payday, arrears and severity-based recovery depend on V38/V39. Nothing here is a PASS for gameplay. It only covers the data contracts, the validator and a synthetic storm simulation.

Machine-readable sources of truth:
- `data/events-v37.json`: 66 event definitions and 35 group nodes, plus limits, DSL grammar and envelope.
- `data/origins-v37.json`: 7 player origins, NPC origin-seed distributions and 13 schedule archetypes/overrides.
- `data/calendar-v37.json`: fixed in-game calendar, lunar/lunisolar tables, seasons, campus calendar and paydays.
- `tools/validate_events.cjs`: the field and effect allowlists (the single authority), the schema validator and the storm simulation.
- `tests/v37-event-defs.test.cjs` and the evidence file `reports/sprints/V37/design/validate-events.json`. Earlier failing iterations are kept next to it (`*-FAIL-*.json`).

## 1. Reference comparison (mechanics only, nothing copied)
Sources are official store/product pages already listed in `docs/REFERENCES.md` and the handoff `REFERENCES.md`. **This session had no web access tool**, so no page was re-fetched and no video timestamps are claimed. Timestamp = "not verified 2026-12-10". Verify before citing externally.

| Game | Source | Mechanic studied | Original adaptation in V37 | Scope risk |
|---|---|---|---|---|
| Papi Kost | user screenshot `docs/references/papikost-user.webp` | Kos room rules, tenant complaints | Per-room rules (pets/quiet/guests + new curfew) gate events; complaints are `s.incidents` cases with escalation | Low; already in engine |
| The Sims | publisher page (EA) | Needs decay plus social memory | No new needs: existing hunger/energy/mood/sleep/health only; events act on them in small bounded steps | Medium: need inflation. Kept closed (no new needs) |
| RimWorld | store.steampowered.com/app/294100 | Storyteller with conditional incidents and pacing | Condition DSL over real state, per-entity cooldowns, category/global/NPC caps, seeded hash RNG. No adaptive "difficulty director" | High if a director is added; deliberately skipped |
| Big Ambitions | Steam store page | Delegation, payday, living costs | Pay schedules (25th / start of month / daily / kiriman) feed NPC budgets, so warung demand follows the household cycle | Medium; needs the V38 accrual ledger |
| Travellers Rest | Steam store page | Seasonal recipe and ingredient pricing | Seasonal price modifiers (cabai, telur pre-Lebaran) bounded 0.8–1.5 | Low |
| Project Highrise | Steam store page | Tenant complaints, utilities and noise adjacency | Neighbour targeting (adjacent room) for noise/pet effects; power/water outage flags | Medium: outage touches kitchen/comfort |
| Two Point Hospital | Steam store page | Illness, clinic queue and recovery | Injury/illness, then the existing hospital trip, fee/medical debt, recovery and income loss | Medium: V39 owns clinic capacity |
| Factorio | factorio.com | Deterministic simulation, replay | Order-independent hash RNG `u=hash(seed,fnv(id),entity,absMinute)`; replay digest per seed | Low |

## 2. Calendar (fixed, no real-date dependency)
- Engine timing is unchanged: 1 tick = 5 game minutes, 288 ticks/day, `s.day` 1-based, `s.minute` 0..1435.
- Calendar: 30-day months, 12 months, a 360-day year. This aligns with the V12 30-day rent/membership period.
- Date formula: `c = (s.day-1) + startOffset`, then `year = floor(c/360)+1`, `month = floor(c%360/30)+1`, `dayOfMonth = c%30+1`, `weekday = (s.day-1+startWeekday)%7` (0 = Senin).
- Defaults: `startOffset=180` and `startWeekday=0`, so game day 1 is Senin, 1 Juli of year 1. 17 Agustus falls on game day 47.
- Persistence: these are stored once as `s.calendar` at migration, so a later change to the defaults never shifts existing saves.
- Seasons: hujan Nov–Mar, pancaroba Apr/Oct, kemarau May–Sep.
- Rain: `rainChanceByMonth` goes from 0.06 in August to 0.55 in December/January. It replaces only the threshold of the existing single midnight `rng()` draw, so the draw count is unchanged and NPC streams are not perturbed. It is gated by `s.calendar.seasonalWeather`: true for new games, false for migrated saves until the owner approves the rebalance. This changes driver income (rain ×0.8) and rain incidents, so it must be re-soaked.
- Moving lunar holidays use the tabular formula `ramadan_k = 75 + floor(k·10631/30)` (lunar year 354.367 days).
  - Lebaran = Ramadan start + 30 (2 days). Idul Adha = Ramadan start + 99.
  - Ramadan moves 5–6 days earlier each 360-day year. A run starting 1 Juli Y1 first meets Ramadan at game day 250.
  - The table for k = 0..11 is in the JSON, and the validator checks it against the formula.
- Imlek and Nyepi use `(y-1)·360 + base + ((y-1)·19 mod 30)`, giving the -11/+19 day drift pattern. Nyepi is **optional** and gated on `world.district == "Bali"`. No Bali district exists, so it never fires; this is expected and listed in `neverFired`.
- Fixed holidays: Tahun Baru 1/1, 17 Agustus, Natal 25/12. Tahun Baru eve is 30 Desember, because there is no 31st.
- Campus phases (by month/day segments): UAS 1–14 Jan, libur 15 Jan–15 Feb, kuliah, UTS 1–10 Apr, UAS 11–25 Jun, libur 26 Jun–24 Aug, ospek 25–30 Aug, kuliah, UTS 16–25 Oct. Wisuda falls on 3 Feb and 22 Aug.

## 3. Player origins (7, no paid advantage)
- **Starting values:** each origin sets starting cash, district (existing engine districts only), warung condition, reputation, 6 skill points across masak/layanan/keuangan/sosial/teknik (0–4 each), 1–3 starting relationships and a written tradeoff.
- **Balance score:** `cash/100k + condition/10 + reputation/10 + 2·skillPoints + 1.5·relationships`. All origins sit within ±5% of the mean. Actual spread is 57.0–59.8 against a mean of 58.51.
- **Cash band:** equal to the existing engine band, 2.5M–3.35M including seeded jitter.
- **Skill effects:** small and capped, for example masak −2% cook work per point (cap −8%).
- **No paid advantage:** no origin grants diamonds, and the validator rejects any `diamonds` key or `paidAdvantage≠false`.

| id | district | cash | tradeoff |
|---|---|---|---|
| ORIGIN.RANTAU_MAHASISWA | Kampus | 2.60M | Thin cash, strong campus ties, demand swings with UTS/UAS/libur |
| ORIGIN.PENSIUNAN | Perumahan | 3.05M | Well known and careful with money, old cart |
| ORIGIN.MANTAN_KARYAWAN_PHK | Perkantoran | 3.30M | Severance capital, low reputation and condition |
| ORIGIN.IBU_RUMAH_TANGGA | Perumahan | 2.70M | Strong recipes, service untrained |
| ORIGIN.LULUSAN_SMK_TATA_BOGA | Pasar | 2.85M | Fastest kitchen, weak finance/network |
| ORIGIN.PENGEMUDI_OJEK | Terminal | 2.85M | Wide network and maintenance skill, simple recipes |
| ORIGIN.PULANG_KAMPUNG | Kampung | 2.90M | Balanced; smaller, price-sensitive market |

Rules that protect seeds and saves:
- **Same RNG draws:** `createV37(name, seed, originId)` must consume exactly the same `s.rng` draws as `engine.create` (origin index plus cash jitter), even when the origin is chosen. Same seed, same NPCs.
- **Relationships bind to existing NPCs:** each starting relationship goes to the lowest-id unbound NPC of the matching role. No new NPC is created.
- **Legacy saves keep their numbers:** all 8 legacy V2 origin titles map to a template (`legacyMap`) for display and story only. The migration never changes cash, condition or reputation, and legacy saves get skills = 0.

## 4. NPC life model: existing vs new fields
NPC origin seeds come from `hash(s.seed, npc.id, salt)`, **never `s.rng`**, so existing generation and replay are untouched.

**Exists (37 DSL fields):**
- World: `s.weather` ('Cerah'|'Hujan', capitalised: the validator rejects 'hujan'), `s.minute`, `s.day`, `s.origin.district`, business/cafe open flags.
- NPC: `role`, `life.age`, `budget`, `life.mood`, `life.sleep`, `energy`, `hunger`, `health.condition`, `journey.place`, `tenant`, `member`, `habits.{pet,petCare,noise,stream}`, `social.interest`, `relationship.stage`, `household.{dependents,savings}`, `training.fatigue`.
- Room: `r.{id,floor,clean,condition,comfort,rules.pets/quiet/guests}`.

**Derived (16, computed and not stored):** month, dayOfMonth, weekday, year, season, holidays (tags), campusPhase, spendable, injured, inTransit, room hasCooling/tenantPresent/guestVisiting/openIncidents/openIncidentKinds/overdueCase.

**New, needs migration (each default must reproduce legacy behaviour):**
| Field | Default on migration | Owner |
|---|---|---|
| `s.calendar {v,startOffset,startWeekday,seasonalWeather}` | 180, 0, false for old saves | V37 |
| `s.lifeEvents {v, cooldowns{}, once{}, modifiers[], power{until}, water{until}, decor, arisan{order,round}, log[] (bounded 200 envelopes), dayCounters}` | empty | V37 |
| `n.away {until,reason,causationId}` or null, plus `journey.place='away'` added to `life.places` and `valid()` | null | V37 |
| `n.life.rantau`, `n.life.observances[]` | hash-derived from `npcSeeds` | V37 |
| `n.schedule {archetype, override{archetype,until}}` | hash-derived archetype by role | V37 |
| `n.household.paySchedule`, `accrued`, `incomeMods[]`, `arisan` | `harian` for all migrated NPCs until the first payday after migration, so there is no income gap | V37 (fields) / V38 (accrual) |
| `n.household.arrears` | 0 | V38 |
| `n.health.injury.severity`, recovery in days | 'ringan', the existing 360 min | V39 |
| `r.rules.curfew` | 1260 (the value hard-coded in guests.js today) | V37 |
| neighborhood `cases` kinds `petNoise`, `curfew`, `flood` | n/a | V37 |
| `s.origin.templateId`, `s.origin.skills` | from `legacyMap`, skills 0 | V37 |

Schedule archetypes (`origins-v37.json`):
- Base: mahasiswa_pagi/malam, pekerja_kantor/shift, ojek_harian, pedagang_pasar, pengurus_rumah, pensiunan.
- Overrides: puasa, belajar, hemat, lembur, istirahat. Blocks cover exactly 0..1440 with existing places.
- Blocks are **score bonuses inside the existing `life.js choose()`**. They never teleport an NPC or bypass travel, budget, opening hours, capacity or injury routing.

Needs: no new need is added. Events act only on existing hunger/energy/mood/sleep/health, clamped 0..100, at most ±30 per effect.

## 5. Household budgets and gajian
- **Daily pay today:** every NPC is paid daily at midnight through `household.earnedToday`, then `s.externalIncome`.
- **Pay schedules in V37 (realised in V38):**
  - `bulanan25`: Pekerja, released on the 25th.
  - `kiriman`: Mahasiswa, on the 1st.
  - `awalBulan`: pensiunan, on the 1st.
  - `harian`: ojek and pedagang; unchanged.
- **Monthly accrual:** monthly schedules accrue the attendance-based wage and `npc.payday.release` moves it to the budget. The storm sim checks released + still-accrued = accrued (`paydayImbalance: 0`).
- **Tanggal tua:** days 20–24 switch low-spendable monthly earners to the `hemat` override, which leads to cheaper menu choices.
- **THR:** Lebaran H-10. Pekerja get `income×30`, and drivers H-7 get `income×[3..6]`. Imlek angpao and parent "uang saku" are external family transfers, bounded at ≤150k.
- **Money channel:** every positive NPC money effect must use `source: externalIncome` and settle through the household income path. **No effect op can touch player `s.cash`**; there is no such op in the allowlist. Negative ops must use `externalExpense`, and their preconditions require spendable ≥ amount, so budgets never go below 0 (V38 adds arrears).
- **Arisan:** a conserved internal transfer: members pay, one rotating winner receives the pot. The sim checks the sum of deltas = 0.

## 6. Relationships, romance, guests, pets, sleep/noise
- **Friendships:** use existing `social.connections` (reciprocal) and `social.invitation`. An invitation is a plan, not a guaranteed arrival. Events (`HANGOUT`, `BUKBER`, `DATE_NIGHT`) only create invitations; **money moves only when an actual order is served**.
- **Romance:** reuses `relationships.js` unchanged: adults, both open, co-located, reciprocal affinity ≥75, mutual consent. V37 only wraps the existing "dating" transition in an envelope (`EV.SOCIAL.ROMANCE.MUTUAL_INTEREST`). `DATE_NIGHT` invites the partner to the café. No sexual content, no cohabitation or marriage mechanics, no orientation modelling.
- **Guests:** go through the existing `guests.offer()` (rules.guests, connection ≥45, injury, curfew).
  - Curfew becomes the per-room `r.rules.curfew` (default 21:00, same as today).
  - `CURFEW_LATE` warns at 20:30 and opens a `curfew` case. The visit still ends at curfew through the existing code.
  - Families visiting students or graduations are **abstract demand, never spawned NPCs** (CLAUDE.md: no duplicate NPC).
- **Pets** (cats; `habits.pet`, `petCare`, `rules.pets`):
  - The existing mess incident at 07:00 is kept.
  - New: night meowing (neighbour sleep −6), vet cost 35–80k, and adoption of a stray kitten. Adoption happens only if `rules.pets` and petCare ≥70.
  - The existing guard still blocks forbidding pets while a tenant has one.
- **Sleep/noise/complaint chain:**
  1. Stream, study, guest or pet noise opens a case.
  2. The neighbour loses sleep.
  3. If sleep < 30, `SLEEP.DEPRIVED` applies income ×0.85 for a day plus a mood penalty.
  4. An unresolved case escalates after 24 h (existing). The escalation's mood −12 then feeds the existing move-out rule (mood < 20) at rent renewal.

## 7. Injury, clinic, recovery and income loss
1. Triggers set `npc.injury.set` (status 'untreated') only if there is no current injury. Triggers: gym (existing), rainy-day motor fall (Pengemudi), 17 Agustus sprain, pancaroba flu, rainy-season fever.
2. The existing `life.js` routes the NPC to the hospital. The Rp35k fee comes from the NPC budget, and any shortfall becomes `medicalDebt`.
3. Recovery: the NPC rests at home, then recovers.
4. Income loss: `household.beforeTick` applies ×0.35 for Pekerja/Pengemudi while injured.

Every link carries `causationId` = the injury eventId and `correlationId` = the chain root. In the sim: 1057 injuries, 1057 clinic visits, 1055 recoveries (2 still recovering at day 365) and 1470 income-loss NPC-days across 20 worlds.

**Finding F2:** treated recovery today is only 360 minutes. A daytime injury therefore usually clears before the 23:55 earnings snapshot, so the income-loss link is weak in the real engine. V39 should use severity-based recovery days (ringan 1–2, sedang 3–7).

## 8. Event engine rules
- **Definition fields:**
  - Identity: `id` (hierarchical EV.*), `parent` (must exist), `category`, `kind`, `scope` (world/npc/room), `title_id`.
  - Firing: `window`, `preconditions` (DSL), `targets` (world batch only), `probability` (0,1], `cooldown {entity=scope, days≥1}`, `globalCapPerDay`, `oncePer`.
  - Behaviour: `effects` (allowlisted ops), `emits`, `subscribers`.
  - Delivery and QA: `uiSurface`, `assets`, `failureStates`, `tests`, `implementedBy`.
- **Kinds:**
  - `stochastic`: seeded per-check draw, subject to all caps.
  - `scheduled`: deterministic calendar flows (payday, THR, holidays). These are exempt from caps so salary can never be starved by noise. They are bounded by `oncePer` + `globalCapPerDay`, and validated to have scope world, p = 1 and oncePer set.
  - `chain`: consequences (clinic, income loss, escalation). They need `causedBy` types emitted by another definition and are never suppressed, because suppressing a consequence breaks invariants.
- **Window:** `minutes [start,end]` is checked at `start + k·every` (default 60, multiples of 5). Optional filters: `months`, `daysOfMonth`, `weekdays`, `dates [[m,d]]`, `holiday {id, offset [a,b]}` (days from the occurrence start).
- **Precondition DSL (no eval):**
  - A node is `{all:[…]}` | `{any:[…]}` | `{not:node}` | `{field, op:value}`.
  - Operators by field type: int → eq/ne/lt/lte/gt/gte/in; enum → eq/ne/in; bool → eq/ne; tags → has.
  - Limits: max depth 4, max 24 nodes.
  - Values are type-checked against the field's enum. A missing field never satisfies a comparison, but **`not(missing)` is true**, so authors must use positive guards.
  - Fields come only from the allowlist in `tools/validate_events.cjs FIELDS`. The runtime must import that list and not extend it from data.
- **Effect allowlist (bounds enforced):**
  - NPC money: `npc.budget.add` [−300k, 500k], with the source tied to the sign. `npc.budget.addIncomeDays` [1, 31] (externalIncome only). `npc.income.mul` [0.3, 1.5] for [1, 14] days.
  - NPC needs: `npc.mood|sleep|energy|hunger|health.add` (±25 / −30..20 / −30..20 / ±30 / −30..0).
  - NPC state: `npc.injury.set` (enum kind/severity), `npc.away.set` [1, 21] days, `npc.schedule.override` [1, 30] days, `npc.pet.adopt`, `npc.memory.add`.
  - NPC social (needs a non-self target): `npc.connection.add` ±10, `npc.invite.place`, `npc.guest.invite`.
  - Batch-only: `npc.arisan.rotate` [10k, 100k], `npc.payday.release`.
  - Room: `room.clean.add` [−30, 0], `room.condition.add` [−25, 0], `room.incident.open` (enum).
  - World: `world.demand.mul` [0, 2] for [30, 20160] min, `world.price.mul` [0.8, 1.5] for [1, 21] days, `world.power.outage` [30, 480], `world.water.outage` [60, 720], `world.decor.set` (render-only).
  - Story: `story.inbox`.
  - Ranges `[lo,hi]` produce a seeded uniform draw inside the bounds (bounded procedural variation).
- **Anti-storm limits:** totalPerDay 14, perNpcPerDay 2, perRoomPerDay 2, plus a cap per category.
- **Fairness:** evaluation order is id-sorted. Entities are rotated by `hash(seed, absMinute)`, so caps don't always favour low IDs.
- **RNG:** an order-independent hash, `u = mix(seed, fnv(defId), entityId, absMinute)`. It never draws from `s.rng`, so adding an event cannot perturb existing simulation. The replay digest is identical for the same seed.
- **No duplicate scripted events:**
  - `implementedBy: "existing:src/<file>#hook"` marks an envelope wrapper of exactly one legacy hook. The validator rejects two definitions that wrap the same hook.
  - Legacy wrappers are never re-implemented. They count against caps (so V37 events back off) but are not suppressed.
  - `oncePer: occurrence|year|month|day` prevents repeats.
  - eventId = `<defId>@<scope>:<entity>@d<day>m<minute>`. It is deterministic and serves as the V30 `requestId` idempotency key; the sim checks there are 0 duplicate ids.
- **Envelope (V30 contract):** `{eventId, type, schemaVersion:1, tick, day, minute, entity{kind,id}, causationId, correlationId, source:'v37-life-events'|'v37-chain', payload{defId}}`, kept in a bounded log. Chains (clinic, recovered, mudik/away return, power restored) carry the triggering eventId as `causationId`.

Catalogue by category: season 7, utility 1, market 3, holiday 16, campus 6, community 3, household 5, social 2, romance 2, guest 3, pet 4, noise 5, health 6, work 3. By kind: 25 scheduled, 38 stochastic, 3 chain. 11 definitions are legacy wrappers: 8 stochastic and all 3 chains.

## 9. Storm simulation results (`node tools/validate_events.cjs`, 20 seeds × 365 days, 24 NPCs, 8 rooms)
| Metric | V37-originated max/day | Cap |
|---|---|---|
| season, utility, market, holiday, campus | 2, 1, 2, 3, 1 | 2, 1, 2, 3, 3 |
| community, household, social, romance | 2, 4, 4, 2 | 2, 6, 4, 2 |
| guest, pet, noise, health, work | 2, 2, 4, 2, 3 | 3, 3, 4, 3, 3 |
| per NPC / per room / total | 2 / 2 / 12 | 2 / 2 / 14 |

Other results:
- Scheduled max 5/day; chain max 11/day; world-batch touches per NPC max 3/day.
- 0 violations, 0 duplicate eventIds, arisan and payday conserved.
- Seed-1 replay is identical, and there are 20 distinct digests across 20 seeds.
- Events fired per world: min 3019, median 4439, max 5337.
- Suppressed: 2749 by per-event cap, 297 by category cap, 221 by total cap, 876 by NPC cap.
- Never fired: `EV.HOLIDAY.NYEPI.DAY` (optional, no Bali district, expected) and `EV.HOLIDAY.MERDEKA.LOMBA_SPRAIN`. The sprain is rare by design, and the synthetic stream ignores the park demand modifier.

**Risk (F5), reported rather than hidden:** legacy condition-driven hooks are not throttled today. Combined with V37 events, the per-day maxima reach:
- season 10 (heat incidents in every uncooled room on clear days)
- guest 6, noise 7, romance 3
- per NPC 6, per room 4, total 19

Recommendation for the lead/owner: either (a) keep the state facts and aggregate them in the UI (one inbox card per category per day), or (b) move the legacy incident hooks under the V37 scheduler. Option (b) changes legacy timing, so it needs a documented compatibility test. Iterations 1 and 2 of this sim failed before the sim modelled incident dedup and before the V37/legacy split; their outputs are kept in `reports/sprints/V37/design/*-FAIL-*.json`.

The synthetic stream is not the game engine. It is a hash-driven state model that checks the definitions and scheduler rules. V37 runtime acceptance still needs organic soaks on the real wrappers (≥10 seeds × 30 days), as QUALITY-GATES requires.

## 10. Findings in existing code (no src edits made)
- F1: there are two ages per NPC. `n.life.age = 19+index%28` disagrees with `n.relationship.adultAge = 20+(id·7+seed)%29`; for seed 42, NPC 1 is 19 vs 40. Dating eligibility uses `adultAge` while UI/life use `life.age`. Migration should unify them.
- F2: recovery takes 360 minutes (section 7).
- F3: guest curfew is hard-coded to 1260 in guests.js.
- F4: weather is a constant 25% rain all year, with no season.
- F5: legacy incident rate exceeds the proposed caps (section 9).
- F6: `s.events` (the bounded 100-entry UI log) is shared by every subsystem, so the V37 envelope log must be separate to avoid evicting story entries.
- F7: `life.places`/`valid()` reject unknown places, so mudik needs an explicit `away` place with no navigation path. Without it, away NPCs would fail validation.
- F8: the engine picks the origin by RNG, and the player cannot choose (section 3).
- F9: the environment is Node v24.14.1; the handoff baseline recorded v22.16.0.

## 11. Tone and content rules
Holidays are shown as neutral calendar facts ("Selamat Natal bagi yang merayakan"). NPC observances come from a seeded distribution and are **never shown as a religion label**. Fasting changes schedules; it is not a moral judgement. Non-observers keep their normal routine. Romance stays at mutual interest, dates and commitment. Injuries are mild and non-graphic. Flood, outage and price spikes are inconveniences, not disasters. The player always has an action (resolve case, buy a fan, adjust stock).

## 12. Dependencies and open items
- V38: accrual/payday, arrears, rent during mudik.
- V39: clinic capacity, severity recovery, cabai ingredient.
- V30 envelope (on main, not in this worktree): the data matches the documented contract but is not integrated.
- Registry: no leaf status changed, because there is no runtime source yet.
- UI: digest/inbox surfaces.
- Assets: `assets[]` lists 58 distinct needed asset IDs (decor, FX, props); none were created.
