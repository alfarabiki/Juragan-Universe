# Current security findings (V45.S0 review)

Reviewed HEAD `5c75703` and the V30 working tree on 2026-12-10, on Node v24.14.1 / Windows 11. Every finding below was verified by reading the code and, where noted, by running a local in-memory or loopback probe. The probe scripts are kept as evidence in `reports/sprints/V45/probes/` (`probe.cjs`, `probe2.cjs`, `probe3.cjs`). They load repo modules by absolute path and use in-memory or loopback SQLite only. Severity is the **production** impact. The current sandbox is loopback only with no real value, so today's exposure is lower.

Commands run: `node --test tests/v20-commerce.test.cjs` gave exit 0 (4/4). `node tools/soak-commerce.cjs` gave exit 0 (integrity true, 1500 transactions). `node reports/sprints/V45/probes/probe.cjs`, `probe2.cjs` and `probe3.cjs` all exited 0.

## Findings

### F-01 High: client-authored diamond balance is accepted and stored by the cloud save
- **Location:** `server/store.cjs` line 9 `putSave`, `src/engine.js` line 44 `valid`, `src/engine.js` line 25 (`purchase` action).
- **Evidence:** `putSave` checks only `J.valid(state)&&J.valid(J.migrate(state))` and then stores `JSON.stringify(state)`. `valid` checks `s.diamond===s.initialDiamond+s.diamondLog.reduce(...)`, which is internal consistency only.
- **Probe (`probe.cjs`):** `initialDiamond=diamond=1e9` gave `tamperValid:true`, `putSave` returned `{revision:1}`, and the stored diamond was `1000000000`.
- **Probe (`probe2.cjs`):** the local `purchase` action with `receipt:'demo:x'+i` succeeded 5 of 5 times, ending at diamond 1810 with `valid:true`.
- **Recommendation:** remove premium fields from the snapshot contract. Server strips them on PUT and GET, and the server wallet is the only balance (TM CS-1, LS-2). Production builds must not contain the local `purchase` action.

### F-02 High: job acceleration is client-authoritative, and the server spend is not tied to a job
- **Location:** `src/engine.js` line 24 (the `skip` path: `if(!diamond(s,-cost,...))...;complete(s,j)`), `server/store.cjs` line 13 `demoSpend`.
- **Evidence:** `demoSpend(id,key,minutes)` debits `-Math.ceil(minutes/5)` with `minutes` supplied by the client, and there is no job record.
- **Probe (`probe.cjs`):** POST `/api/sandbox/spend {key:'job-not-exist-1',minutes:60}` gave `200 {balance:788}`.
- **Recommendation:** server job table, server-clock pricing, signed quote, and one transaction for debit plus completion with UNIQUE(job_id) (TM JA-1 and JA-2).

### F-03 Medium: owner auth is one static shared token; weak values accepted; no throttling or audit
- **Location:** `server/index.cjs` line 2 (`adminToken.length<24`), line 3 (`/api/owner`).
- **Evidence:** `if(a.length!==b.length||!crypto.timingSafeEqual(a,b))throw err(403,...)`.
- **Probe (`probe.cjs`):** `createServer({demo:true,adminToken:'replace-with-a-random-long-secret'})` was accepted. That is the placeholder from `docs/DEPLOYMENT.md` line 6. `'a'.repeat(24)` was also accepted.
- **Probe (`probe.cjs`):** 200 wrong bearer tokens gave 200 responses of 403, with no 429.
- The length check before `timingSafeEqual` reveals the token length (minor).
- No RBAC, MFA or access audit.
- **Recommendation (sandbox, now):** reject known placeholders and tokens with low entropy (for example, require 32 or more random bytes as hex or base64url). Compare SHA-256 digests with `timingSafeEqual` so length does not matter. Add a simple per-IP failure throttle.
- **Recommendation (production, V47):** replace with IdP SSO, MFA, RBAC and audit (TM OP-1 to OP-4).

### F-04 Medium: sessions never expire on the server and cannot be revoked
- **Location:** `server/store.cjs` line 5 schema `session(token TEXT PRIMARY KEY, account TEXT NOT NULL REFERENCES account(id))`, line 7 `auth`.
- **Evidence:** there is no created, expires or revoked column. The 30-day `Max-Age` exists only in the cookie (`server/index.cjs` line 3). A token copied out of a cookie stays valid forever. There is no logout or rotation endpoint.
- **Recommendation:** add `created_at`, `last_seen`, `expires_at` and `revoked_at`, with idle and absolute expiry, rotation on link or login, and logout and "sign out all devices" (TM AL-4).

### F-05 Low: Origin check is self-referential (Host not allowlisted), so DNS rebinding passes
- **Location:** `server/index.cjs` line 2, inside `body()`.
- **Evidence:** ``req.headers.origin!==`http://${req.headers.host}`&&req.headers.origin!==`https://${req.headers.host}` ``.
- **Probe (`probe2.cjs`,** raw `http.request` to 127.0.0.1 with `Host: evil.example:<port>`, `Origin: http://evil.example:<port>`): `/api/guest` returned **201** and set a session cookie. (The `fetch`-based attempt in `probe.cjs` returned 403 only because `fetch` does not let you override `Host`, so that result does not count.)
- **Impact today:** a rebinding web page can create sandbox accounts, write saves and mint sandbox diamonds on a developer's local server. It cannot read `/api/owner` without the token.
- **Recommendation:** allowlist the `Host` header (`127.0.0.1:<port>`, `localhost:<port>`, plus the configured production host) and reject anything else with 421 or 403. Do this before any body parsing and for GET as well.

### F-06 Low: no rate limits or quotas; large synchronous request bodies
- **Location:** `server/index.cjs` line 2 (`if(n>21_000_000)throw err(413,...)`), `/api/guest` line 3, `server/store.cjs` line 9 (synchronous `J.valid`/`J.migrate` on up to 20 MB).
- **Probe (`probe.cjs`):** 200 sequential `POST /api/guest` gave 200 responses of 201 and 200 new accounts.
- **Recommendation:** per-IP and per-account token buckets on guest, auth, save, purchase and owner. Lower the production body limit based on measured real save size. Add a per-account storage quota.

### F-07 Low: no CSP or frame-ancestors; owner page shares the game origin
- **Location:** `server/index.cjs` line 2 sets only `X-Content-Type-Options`, `Referrer-Policy` and `Cache-Control`. `owner.html` is served by the same allowlist as the game (line 3 regex `owner\.html`).
- **Probe (`probe.cjs`):** response headers for `/owner.html` contained no `content-security-policy` and no `x-frame-options`.
- **Impact:** any future XSS in the game origin could read the owner token as it is typed, and the owner page can be framed.
- **Recommendation:** add CSP `default-src 'self'; frame-ancestors 'none'` (the inline script in `owner.html` needs a hash or a move to an external file). In production, host the owner portal on a separate origin (TM OP-6).

### F-08 Info (production requirement): session cookie lacks `Secure` and the `__Host-` prefix
- **Evidence (`probe.cjs`):** the set-cookie header observed was `ju_session=<64 hex>; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000`.
- This is acceptable for the HTTP loopback sandbox. Production must use `__Host-ju_session` with `Secure`.

### F-09 Low: default sandbox DB file is not git-ignored
- **Location:** `server/index.cjs` line 4 `file:process.env.JU_DB||'juragan-sandbox.sqlite'`, which is relative to the current directory, normally the repo root with `npm run server`.
- `.gitignore` has no `*.sqlite`, `*.sqlite-wal` or `*.sqlite-shm` entries (checked at HEAD and in the working tree on 2026-12-10).
- **Impact:** `git add -A` could commit session hashes, saves and journal.
- **Recommendation:** add `*.sqlite*` to `.gitignore` and make the default path live outside the repo or under an ignored `reports/_tmp/`.

### F-10 Info: sandbox mint route grants any pack without a receipt
- **Location:** `server/store.cjs` line 12 `demoPurchase`, `server/index.cjs` line 3 `/api/sandbox/purchase`.
- **Probe (`probe.cjs`):** `{key:'anykey-…',sku:'mega'}` gave `200 {balance:800}`.
- This is acceptable only because `createServer` refuses to run without `demo:true` (covered by the test `production mode fails closed`).
- **Recommendation:** when the production server exists, the sandbox routes must be absent from it, with a test that they return 404 in production mode (TM DW-1).

### F-11 Info: journal is not append-only
- **Location:** `server/store.cjs` line 5 schema. There are no triggers. Integrity is only checked after the fact in `owner()` line 14 (`a.wallet<>(SELECT coalesce(sum(delta),0) ...)`).
- **Recommendation:** add `BEFORE UPDATE`/`BEFORE DELETE` triggers that `RAISE(ABORT)`, and use compensating entries (TM DW-3).

### F-12 Info: `node:sqlite` is experimental on the tested runtime
- **Evidence:** both the soak and the probe on Node v24.14.1 printed `ExperimentalWarning: SQLite is an experimental feature and might change at any time`. `package.json` requires `node >=22.13`.
- **Recommendation:** fine for the sandbox. Pick the production DB in an ADR in V45/V46 (managed Postgres or another stable store) and do not depend on the experimental API's behavior in production.

### F-13 Low: service worker has a hand-bumped cache name and no content integrity
- **Location:** `sw.js` line 1 (`CACHE="ju-v29-static"` at HEAD, `ju-v30-static` in the working tree) and line 4 (network-first `cache.put(e.request,copy)` for any `r.ok`).
- **Recommendation:** generate the cache name and asset hashes at build time, verify hashes before caching, normalize cache keys, and add a kill-switch (TM SW-2 and SW-4).

### F-14 Low (supply chain): `npx cap …` scripts can fetch unpinned code
- **Location:** `deploy/package.json`: `"sync:android":"npx cap sync android","open:android":"npx cap open android"`. There are no dependencies or lockfile in `deploy/`.
- **Evidence:** `@capacitor/cli` is not installed, so `npx cap` would resolve and download a package from the registry at whatever version is current. The package name `cap` is not even `@capacitor/cli`.
- **Recommendation:** install pinned `@capacitor/cli` with a lockfile first, and use the local bin (`cap sync android`) or `npx --no-install`. Do not run these scripts before the dependency review in SBOM-AND-SUPPLY-CHAIN.md.

### F-15 Info: asset manifests have no license or provenance field
- **Evidence:** `grep -c '"license"'` returns 0 for both `assets/manifest.json` and `assets/food-manifest.json`. `food-manifest.json` does record `"source": "tools/generate_food_assets.py"`.
- **Recommendation:** add `license`/`author`/`source` for each asset (QUALITY-GATES Visual).

## Verified positive controls (keep them, add regression tests)
- **SQL:** every query uses `db.prepare(sql).get/run(...args)` with static SQL. `db.exec` only takes static strings (`server/store.cjs` lines 5 to 14). No injection found.
- **Static serving:** the allowlist regex `^(index\.html|play\.html|owner\.html|manifest\.webmanifest|sw\.js|icon\.svg|src\/[A-Za-z0-9_-]+\.(js|css))$` blocked all 5 traversal probes in `probe.cjs` with 404 (`/src/%2e%2e/server/store.cjs`, `/src/..%2fserver%2fstore.cjs`, `/..%2f..%2fpackage.json`, `/src/con.js`, `/src/../server/store.cjs`).
- **Session tokens:** 256-bit random, stored only as SHA-256. Lookup is by hash, so there is no useful timing side channel.
- **CSRF:** cookies are `SameSite=Strict`. A JSON content type is required (`text/plain` gave 415 in `probe.cjs`), which forces a CORS preflight. No `Access-Control-*` headers are sent. A cross-site `Origin` gives 403 (tested in `v20-commerce`).
- **Fail-closed:** `createServer` throws unless `demo:true`, and it binds to `127.0.0.1` only.
- **Wallet:** `BEGIN IMMEDIATE` transactions, `CHECK(wallet>=0)`, idempotency key with conflict detection and rejection across accounts (tested), integrity reconciliation in `owner()`.
- **Cloud save:** CAS revision with 409, isolation per account (tested).
- **Error handling:** errors without a status return the generic `Kesalahan server`.
- **Save validation (`probe3.cjs`):** HTML in a numeric field is rejected by `valid()` (`price.nasi='"><img …>'` gave `valid:false`). `__proto__` in a save did not pollute `Object.prototype`. Rendering goes through `esc()` in `row`/`tile` (`src/ui.js`).
- **Secrets:** a pattern scan (`git grep` and `git log -p --all` for private keys, `AIza…`, `client_secret`, `private_key_id`, `ghp_`, `sk_live`) found only the DEPLOYMENT.md placeholder. This is a regex scan, not a full scanner (gitleaks or trufflehog were not installed and need the dependency approval process).

## Not verified (UNVERIFIED)
- Behavior when the socket is aborted or errors part-way through a response (no crash was observed; not fuzzed).
- Whether the service worker runs inside the Capacitor Android WebView.
- Real browser-origin behavior of cookies and the SW (browser tests use a mocked or inline origin per RELEASE-GATES).
- Every statement about the Google Play API or policy in the threat model (no network access used).
