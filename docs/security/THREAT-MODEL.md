# Juragan Universe threat model (STRIDE), V45 to V47 design

Task V45.S0 · reviewer: security-supply-chain · reviewed HEAD `5c75703` plus the V30 working tree on 2026-12-10 · status: DESIGN, no production controls exist yet.

## 0. Scope, assets, trust boundaries

**Code in scope (all read for this review):** `server/index.cjs` (`createServer`), `server/store.cjs` (`store`, `guest`, `auth`, `getSave`, `putSave`, `wallet`, `change`, `demoPurchase`, `demoSpend`, `owner`), `owner.html`, `sw.js`, `src/engine.js` (`diamond`, `valid`, the `skip` and `purchase` actions), `src/kitchen-v29.js` (`valid`, `migrate`), `src/ui.js` (localStorage save, cloud actions), `deploy/*`, `tests/v20-commerce.test.cjs`, `tools/soak-commerce.cjs`.

**Current architecture:**
- The game is single-player and runs a deterministic simulation in the client (`src/*.js`).
- Saves go to `localStorage` under the key `juragan-universe-v5` (`src/ui.js` line 1).
- There is an optional sandbox server: Node built-ins plus `node:sqlite`. It only starts when `demo:true` is set (`createServer` throws otherwise) and it binds to `127.0.0.1`.
- Sandbox accounts are guest only. There is no provider identity, no real billing, and the owner view is behind one static bearer token.

**Assets:**
- A1. Premium diamond balance (future real money).
- A2. Purchase records (purchaseToken, orderId).
- A3. Player progress and save snapshot.
- A4. Account identity (opaque account ID, provider `iss`+`sub`).
- A5. Session tokens.
- A6. Owner credentials and owner actions.
- A7. Audit log and ledger integrity.
- A8. Client code delivered through the service worker cache.
- A9. Personal data (email if stored, IP addresses, purchase history, save contents).
- A10. Signing keys and service-account credentials (owner custody).

**Trust boundaries:**
- B1. Device/client to backend API. The client is untrusted.
- B2. Backend to Google Play Developer API and Pub/Sub. Inbound RTDN must be authenticated.
- B3. Backend to the identity provider (Google ID token).
- B4. Owner browser to the owner portal. Privileged.
- B5. Network/CDN to the service worker cache.
- B6. CI/developer machine to repo and artifacts (supply chain, see the SBOM doc).

**Severity** is rated for a production launch with real money: Critical, High, Medium or Low. The current sandbox exposure is lower because it is loopback only and holds no real value.

**Platform API facts:** statements about Google Play Billing, the Android Publisher API, RTDN and Credential Manager come from reviewer knowledge. I did not check them against live docs because no network was used. **Re-verify each one against the current Google documentation during V46 implementation (UNVERIFIED).**

---

## 1. Local save tampering (A3, A1)

**Current state:**
- `src/ui.js` loads with `JU.valid(a)` then `JU.migrate(a)`.
- `valid()` (`src/engine.js` line 44, reached through `src/kitchen-v29.js` line 15) only checks that the state is internally consistent: `s.diamond===s.initialDiamond+sum(diamondLog)` and `s.cash===s.initialCash+sum(ledger)`.
- Verified by probe: setting `initialDiamond=diamond=1e9` gives `valid===true`.
- The local `purchase` action (`src/engine.js` line 25) gives diamonds for any receipt that starts with `demo:`. Probe: 5 of 5 grants succeeded, ending at diamond 1810, and the state was still valid.
- An HTML-injection probe put a string into `price` in the save. `valid()` rejected it.

| ID | STRIDE | Threat | Required control | Test to prove it | Sprint | Sev |
|---|---|---|---|---|---|---|
| LS-1 | T | Player edits localStorage or an imported save to raise cash or progress | **Accepted risk** for offline single-player progress. Document it. A client checksum (CRC/SHA) only detects corruption, not tampering, because the client holds any key. | Corrupted or truncated save is rejected and the previous good copy is restored | V45 | Low |
| LS-2 | T/E | Player edits `diamond`/`initialDiamond`/`diamondLog` locally to get premium value | Premium balance must **never** be read from the snapshot. Server wallet is the only source. The client shows the server balance. In production builds the local `purchase` action must be absent (gated by build flag and tested). | Unit test: a save with `diamond=1e9` loads, but the displayed wallet and any spend use the server balance. Production-build test: `action({type:'purchase'})` is rejected. | V46 | High |
| LS-3 | D | Malformed or huge save crashes the client or causes an XSS-like effect | Keep `valid()` strict. Add size limit and schema version on import. HTML escaping is already done through `esc()` in `row`/`tile` (`src/ui.js`). | Fuzz import with oversized, deeply nested, `__proto__` and string-in-number fields (current probe: rejected, no pollution) | V45 | Low |
| LS-4 | T | Client clock is changed to finish timers offline | Offline catch-up is capped (bounded simulation). Premium timers are judged by the server clock only (see JA). | Test: moving the device clock forward 30 days advances the simulation by at most the cap. Server rejects acceleration pricing that uses client time. | V45/V46 | Medium |

## 2. Cloud save sync and conflict (A3, A1)

**Current state:**
- `putSave` (`server/store.cjs` line 9) does compare-and-set on `revision` and returns 409 on a stale revision. It checks `J.valid(state)` and enforces a 20 MB limit. Saves are isolated per account. Tests cover this in `v20-commerce.test.cjs` test 2.
- The snapshot is stored **as sent, including `diamond`**. Probe: uploading the tampered save stored 1,000,000,000 diamonds.
- `cloudPull` (`src/ui.js` line 32) replaces the whole local state after a `confirm`.
- There is no checksum, no schema-version field beyond `v`, no history or backup, and no retention or deletion.

| ID | STRIDE | Threat | Required control | Test | Sprint | Sev |
|---|---|---|---|---|---|---|
| CS-1 | T/E | Tampered snapshot laundered through the cloud to a second device, and later to a linked account | Server strips premium fields (`diamond`, `initialDiamond`, `diamondLog`, `receipts`) before storing and before returning. Wallet lives only in the server ledger. | API test: PUT with `diamond=1e9` gives a stored snapshot with no premium fields, and GET plus the wallet return the server balance | V45 | High |
| CS-2 | T | Lost update or overwrite from concurrent devices | Keep CAS on revision and add `If-Match`-style revision and checksum. The client must show server and local metadata (date, day, level) and the user chooses. Never merge automatically, never add balances together. | Two clients push concurrently: exactly one succeeds and the other gets 409 and a chooser. Network cut mid-push leaves no partial write (transaction). | V45 | Medium |
| CS-3 | R/T | Bad restore destroys progress | Keep the last N server revisions (append, not overwrite). Atomic restore. Export before restore. | Restore drill: corrupt the latest revision, restore N-1, and check `valid()` | V45 | Medium |
| CS-4 | D | Oversized or expensive snapshot bodies (21 MB accepted, synchronous `J.valid`) | Per-account quota, rate limit, lower production size limit based on measured real save size, async/worker validation | Load test: 50 parallel 20 MB PUTs do not block other requests beyond the SLO | V45 | Medium |
| CS-5 | I | Save read across accounts | Ownership always comes from the session, never from a request parameter (already true: `getSave(id())`) | Keep the existing isolation test and add an IDOR test for every new endpoint | V45 | High (regression guard) |
| CS-6 | T | Old schema or migration exploit | Version the schema, migrate on the server with the same code, reject unknown future versions | Corpus of V5 to V29 saves round-trips. A future version gives 400. | V45 | Medium |

## 3. Guest to provider account linking and takeover (A4, A5)

**Current state:**
- Guest only: `guest()` (`server/store.cjs` line 6) makes a 128-bit account ID and a 256-bit session token, stored as SHA-256.
- The cookie is `HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000`, with **no `Secure`**.
- The session table `session(token, account)` has **no expiry, created time, revocation or rotation**.
- There is no provider identity, no linking, no logout and no recovery.

| ID | STRIDE | Threat | Required control | Test | Sprint | Sev |
|---|---|---|---|---|---|---|
| AL-1 | S | Forged or replayed Google ID token, token issued for another app's audience, expired token | Use Credential Manager "Sign in with Google" on the client and send the ID token to the server. On the server, verify with a pinned, audited library or JWKS: signature, `iss` ∈ {`accounts.google.com`,`https://accounts.google.com`}, `aud` = our web client ID, `exp`/`iat` with skew of 5 minutes or less, `nonce` that is **server-issued, single-use and short-TTL**. Do not write a JWT parser by hand. | Negative tests: wrong `aud`, wrong `iss`, expired, reused nonce, bad signature, `alg:none` | V45 | Critical |
| AL-2 | S/E | Account merge by email match leads to takeover | Identity key = UNIQUE(`iss`,`sub`). Email is never a join key. Linking requires a valid guest session **and** a fresh provider token in the same request. | Two providers with the same email stay as separate accounts. Linking without a guest session is rejected. | V45 | Critical |
| AL-3 | T | Provider identity already linked to another account (duplicate link or hijack) | Link returns 409 and offers "switch to that account". The user explicitly picks which save to keep. Wallets are never merged. The loser's save is kept as a recoverable backup. | Test: link (iss,sub) mapped to account X from guest Y gives 409, and X and Y balances are unchanged | V45 | High |
| AL-4 | S | Stolen session cookie or token (shared device, malware, XSS) | Cookie `__Host-` prefix, `Secure`, `HttpOnly`, `SameSite=Strict`. Server-side idle and absolute expiry. Rotate the session on link, login and privilege change. Logout and "sign out all devices" revoke server rows. The native app uses Android Keystore-backed storage. | Expired token gives 401. A token from before rotation gives 401 after link. Logout revokes. | V45 | High |
| AL-5 | S | Account recovery social engineering through support | Recovery only through a re-authenticated provider login. Support cannot reassign identities without maker-checker (OP-3). | Owner-portal test: a support role cannot change an identity mapping | V47 | High |
| AL-6 | D | Account or session creation flood (probe: 200 of 200 guests created, no limit) | Per-IP and per-device rate limit on `/api/guest` and auth. Production guest creation optionally gated by Play Integrity (owner decision). | Burst gives 429 after the threshold. DB growth is bounded. | V45 | Medium |
| AL-7 | R | No record of link, unlink and session events | Security event log (account, event, time, IP hash, UA class) with retention policy | Every link, unlink and revoke writes exactly one event | V45 | Medium |

## 4. Diamond wallet (A1, A7)

**Current state (sandbox, good base):**
- `change()` (`server/store.cjs` line 11) runs in a `BEGIN IMMEDIATE` transaction.
- Wallet has `CHECK(wallet>=0)`.
- Journal id is the idempotency key, with a conflict check on account, delta, kind and sku. A replay returns `replayed:true`. Cross-account reuse gives 409.
- `owner()` checks that the wallet equals the journal sum.

**Current gaps:**
- `/api/sandbox/purchase` credits any SKU for any key without a receipt. Probe: +800 for `mega`.
- The journal is not append-only (no trigger).
- There is no balance type split (paid vs free), no expiry and no debt state for clawback.

| ID | STRIDE | Threat | Required control | Test | Sprint | Sev |
|---|---|---|---|---|---|---|
| DW-1 | E | Credit without a verified purchase | The only production credit path is verified purchase (RV-*), plus owner adjustment with maker-checker (OP-3). Sandbox routes must not exist in production builds (build-time exclusion, test that the route gives 404). | Production server: `/api/sandbox/*` gives 404. A credit row without a purchase or approved adjustment fails the integrity check. | V46 | Critical |
| DW-2 | T | Double credit or double spend through retries or races | Keep the idempotency key and transaction. Add UNIQUE(purchaseToken) and UNIQUE(job_id, completion). Keep `BEGIN IMMEDIATE` or SERIALIZABLE on the production DB. | 100 concurrent identical requests give one journal row. Same purchaseToken across 2 accounts gives one credit. | V46 | Critical |
| DW-3 | T/R | Ledger rows edited or deleted | Append-only journal (DB trigger or permission blocking UPDATE/DELETE). Corrections are compensating entries. Nightly reconciliation of wallet against journal against Play orders. | Direct UPDATE on journal fails. Reconciliation report flags an injected mismatch. | V46/V47 | High |
| DW-4 | T | Refund or void after diamonds were spent | **Owner decision needed:** a negative "premium debt" balance (QUALITY-GATES allows explicit debt) or clamp-and-flag. Today `CHECK(wallet>=0)` blocks recording debt. | Void after full spend gives the documented state, and further spend is blocked until resolved | V46 | High |
| DW-5 | I | Wallet or history readable by other accounts | Session-derived account only (already true in `wallet(id())`) | IDOR tests | V46 | High |
| DW-6 | E | Cash-out or transfer | No transfer or cash-out endpoint (policy). Diamonds are not tradable between accounts. | Route inventory test | V46 | Medium |

## 5. Store receipt verification: Google Play Billing (A1, A2)

**Current state:** not implemented. `ACCOUNT-CLOUD-COMMERCE.md` describes the target. The only "receipts" are the client `demo:` string (`src/engine.js` line 25) and the server `demoPurchase` (no verification). Facts about the Play API below are UNVERIFIED against live docs (see §0).

| ID | STRIDE | Threat | Required control | Test (Play license-tester sandbox, no real charges) | Sprint | Sev |
|---|---|---|---|---|---|---|
| RV-1 | S/T | Fake, modified or client-only receipt | Client sends only `{productId, purchaseToken}`. The server calls the Android Publisher API (`purchases.products.get`, or the current v2 equivalent) with **our** `packageName` using the service account. It credits only if purchaseState = PURCHASED, productId is in the server catalog, and `obfuscatedExternalAccountId` equals the hash of the session account (set by the client through `BillingFlowParams.setObfuscatedAccountId`, holding no personal data). | Forged token, other package, unknown SKU and mismatched obfuscated ID each give no credit | V46 | Critical |
| RV-2 | T | Pending purchase credited early | PENDING gives no credit. Record it and wait for RTDN or a re-query. | License tester "slow card" or pending flow: no credit until purchased | V46 | High |
| RV-3 | T | Token replayed across accounts or retried | UNIQUE(purchaseToken) and orderId stored. Credit and record insert happen in one transaction. A replay returns the original result. | Same token from account B gives 409. Retry after network cut gives one credit. | V46 | Critical |
| RV-4 | D/R | Not acknowledged or consumed, so Play auto-refunds (about 3 days) while the user keeps diamonds | After commit: consume (consumable) through server `purchases.products.consume` or the client `consumeAsync`. Use a durable retry queue. The reconciliation job alerts on unacknowledged purchases older than 24 h. | Kill the process between commit and consume: retry consumes and the credit stays single | V46 | High |
| RV-5 | S | Forged RTDN push | Pub/Sub push subscription with OIDC auth. Verify the JWT signature, `aud` and service-account email. Treat the message as a **hint only**: always re-query the Publisher API. | Unsigned or wrong-audience push gives 401. A valid push with a fake token changes nothing. | V46 | High |
| RV-6 | T | Refund or chargeback not reflected (voided purchases) | Handle voided-purchase RTDN and poll the Voided Purchases API daily, idempotent by orderId. Apply DW-4 policy. Write an audit entry. | Sandbox refund of a test order produces one reversal, and a replayed notification produces no second reversal | V46 | High |
| RV-7 | I | Service-account key leak | No JSON key in repo or app. Prefer Workload Identity Federation or a secret manager. Least-privilege Play Console permissions (see SBOM owner list). | Secret scan in CI, and an IAM review record | V46/V47 | Critical |
| RV-8 | T | Price or SKU confusion | Server catalog is versioned and maps productId to diamond amount. Never trust a client-supplied amount (sandbox already maps through `packs`). | Client sends amount=99999: ignored | V46 | Medium |

## 6. Job completion authority (A1, A3)

**Current state:**
- Acceleration is **client-authoritative**: the `skip` action (`src/engine.js` line 24) deducts local `s.diamond` and calls `complete(s,j)`. The UI confirms the cost (`src/ui.js`, `type:'skip'`).
- Server `demoSpend` (`server/store.cjs` line 13) debits `ceil(minutes/5)` for a client-supplied `minutes` and is **not tied to any job**. Probe: spend for `job-not-exist-1` gave 200.
- No server clock is involved.

| ID | STRIDE | Threat | Required control | Test | Sprint | Sev |
|---|---|---|---|---|---|---|
| JA-1 | T/E | Client sets its own acceleration price or minutes | Server job record: `job_id, account, kind, server_started_at, duration_s, status`. Price is computed on the server from `ends_at - server_now`. A quote is signed with `quote_id`, expiry and revision. Client sends `{job_id, quote_id, idempotency_key}`. | Tampered minutes or cost are ignored. An expired quote gives 409 with a new quote. | V46 | Critical |
| JA-2 | T | Double completion or double charge | One transaction: check job active and owned, then debit, mark completed, insert journal, insert completion with UNIQUE(job_id). A replay with the same key returns the stored result. A different key on a completed job gives 409 with no debit. | 50 concurrent accelerate calls give one debit and one completion. Accelerating after a free finish gives no debit. | V46 | Critical |
| JA-3 | T | Clock tamper | Use server time (UTC, monotonic DB `now()`) only for premium timers. Client time is display only. | Client clock +1 day does not change the server price or free-completion time | V46 | High |
| JA-4 | E | Paywall on progress | A free-wait path always exists. Test that progress is possible without diamonds (QUALITY-GATES). | Organic soak with zero diamond spend reaches the target level | V46 | Medium |
| JA-5 | R | Disputed acceleration | Journal links job_id, quote_id and before/after, visible in owner support view (read only) | Owner report shows the chain for a given spend | V47 | Medium |

Design note: the local simulation stays authoritative for **gameplay** progress, because cheating offline is the player's own business (LS-1). Only the premium debit and the "paid completion happened once" fact are authoritative on the server. The client applies the completion when it receives the server's result.

## 7. Owner portal (A6, A7, A1)

**Current state:**
- `/api/owner` (`server/index.cjs` line 3) is checked against one static `Bearer` token from `JU_ADMIN_TOKEN`. The comparison uses `timingSafeEqual`, but a length check runs first, which reveals the token length.
- `createServer` only requires 24 or more characters. Verified: the DEPLOYMENT.md placeholder `replace-with-a-random-long-secret` is accepted, and so is `'a'*24`.
- Probe: 200 wrong tokens gave 200 responses of 403, with no 429 or lockout.
- It is read only (aggregates). There is no RBAC, MFA, audit or maker-checker.
- `owner.html` is served from the **same origin** as the game, with no CSP or frame-ancestors.

| ID | STRIDE | Threat | Required control | Test | Sprint | Sev |
|---|---|---|---|---|---|---|
| OP-1 | S | Brute-forced or leaked shared token | Replace the shared token with SSO via an IdP with MFA (WebAuthn/passkey preferred). Named accounts only. Short session TTL. Rate limit and lockout. Optional IP allowlist. | Wrong password or MFA beyond the threshold gives 429 and alert. No static-token path exists in production. | V47 | Critical |
| OP-2 | E | Over-privileged operator | RBAC: `viewer` (aggregates), `support` (look up account, no balance changes), `finance` (reconciliation, propose adjustment), `admin` (roles, catalog). Deny by default. Every route has a declared permission. | Route-by-role matrix test: every role/route combination is denied unless explicitly allowed | V47 | High |
| OP-3 | T/E | Insider credits diamonds or reverses refunds | Maker-checker: adjustments, manual refunds, catalog price changes and identity reassignment need a second, different approver, a reason code and an expiry | Same user approves own request: rejected. A single-actor adjustment never reaches the ledger. | V47 | High |
| OP-4 | R | Actions without trace | Append-only audit log: actor, role, action, target, before/after, reason, request ID, time. Tamper-evident (hash chain or write-once storage). Retention policy. | Every mutating owner route writes exactly one audit row. Editing a past row breaks chain verification. | V47 | High |
| OP-5 | I | Personal data exposure in portal or analytics | Redacted views by default. Reveal personal data needs a permission and is audited. Analytics are aggregated or pseudonymous only. | Support role sees a masked email or provider ID | V47 | Medium |
| OP-6 | S/T | Same-origin XSS or clickjacking steals owner credentials | Separate origin (e.g. a dedicated admin host), not served by the game server and not in the SW scope. Strict CSP, `frame-ancestors 'none'`, CSRF tokens. | Game origin cannot fetch admin APIs (CORS deny). Response headers checked by test. | V47 | High |
| OP-7 | D | Expensive reports overload the DB | Precomputed reconciliation, pagination, rate limits | Load test | V47 | Low |

## 8. Service worker cache poisoning (A8)

**Current state (`sw.js`):**
- Network-first. It caches any `r.ok` same-origin GET whose pathname is in the `ASSETS` allowlist and falls back to cache when offline.
- `/api/*` and `owner.html` are not cached (good).
- The cache name is bumped by hand (`ju-v29-static`, and `ju-v30-static` in the current working tree).
- There are no content hashes. The cache key is the full URL, so query-string variants create extra entries.
- The SW is registered from `index.html` and `play.html` with scope `/`.
- The Capacitor `deploy/www` also ships `sw.js`. **UNVERIFIED** whether the SW is active inside the Android WebView.

| ID | STRIDE | Threat | Required control | Test | Sprint | Sev |
|---|---|---|---|---|---|---|
| SW-1 | T | MITM over HTTP plants malicious JS that persists in the cache | HTTPS only with HSTS in production. The SW only registers on secure contexts (browser behavior). Never serve the game over plain HTTP beyond loopback. | Deployment check: HTTP gives a 301 to HTTPS. HSTS header present. | V47 | High |
| SW-2 | T | Stale or mixed-version code after deploy (manual cache name) | Generate the cache name and precache manifest from a build content hash. Verify each fetched asset's hash against the manifest before `cache.put`. Add a kill-switch SW and a rollback runbook. | Deploying a build with changed `ui.js` makes all clients converge on the new hash. A tampered asset fails the hash check and is not cached. | V47 | Medium |
| SW-3 | I | Caching personal data or authenticated API responses | Keep `/api` and the admin origin out of the SW. On logout or deletion send `Clear-Site-Data: "cache","storage"`. | Test: after logout, `caches.keys()` is empty and localStorage is cleared when the user chooses that | V45 | Medium |
| SW-4 | D | Cache growth through query variants | `cache.put(new Request(u.pathname))` to normalize the key | Unit test with `?x=1..100` gives one entry | V47 | Low |

## 9. Personal data, privacy and account deletion (A9)

**Current state:** the server stores account ID, session hash, save snapshot (which holds a player-chosen name) and journal. There is no email, IP log or analytics. There is no deletion, export, retention or privacy UI. The Indonesian personal-data law (UU PDP No. 27/2022) and Google Play policy apply. **Legal review is required (owner).**

| ID | STRIDE | Threat | Required control | Test | Sprint | Sev |
|---|---|---|---|---|---|---|
| PR-1 | I | Collecting more personal data than needed | Scopes `openid` only (`email`/`profile` only if a feature needs them). Store `iss`+`sub`. Do not store email unless justified. Never request Gmail or contacts. Hash or truncate IPs in logs. | Schema review. Log samples contain no raw email or IP. | V45 | Medium |
| PR-2 | R/I | Cannot delete account (Play policy requires in-app **and** web deletion paths for apps with account creation, UNVERIFIED against current policy text) | Deletion endpoint: re-authenticate, then revoke sessions, delete or anonymize saves and identity, keep financial records only as legally required (pseudonymized), audit-log the deletion, confirm to the user. Web deletion request URL. | E2E: delete leads to login creating a new empty account. Old token gives 401. The ledger keeps only a pseudonymous row. | V45 | High |
| PR-3 | I | Data export and transparency | Export of own data (JSON). Privacy policy and Play Data Safety form match actual collection. | Export contains exactly the stored fields | V45/V47 | Medium |
| PR-4 | I | Transport and at-rest exposure | TLS 1.2 or newer, managed DB encryption at rest, encrypted backups with restore drills, keys in a secret manager | Restore drill evidence. TLS scan. | V47 | High |
| PR-5 | E | Minors and spending | Age rating (IARC). If the audience includes children, follow Families policy and set spending limits. Clear price display. Free path always exists. | Store compliance checklist signed by owner | V47 | Medium |

## 10. Accepted risks and open decisions (owner)

1. Offline progress tampering (LS-1) is accepted as long as there are no leaderboards or trading.
2. Wallet policy on refund after spend (DW-4).
3. Whether to gate guest creation with Play Integrity (AL-6), which adds a dependency and needs owner approval.
4. Choice of production DB and hosting. `node:sqlite` is experimental (see the SBOM doc).
5. iOS/Apple (Sign in with Apple, App Store Server API) is out of scope until Android is GO.
