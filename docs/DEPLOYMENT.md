# V21 deployment runbook — not yet built natively
Local demo: Node 22.13+; `npm test`; `npm run build:web`; `python tools/build_inline.py`.
Run sandbox on own computer (PowerShell):
```
$env:JU_MODE='sandbox'
$env:JU_ADMIN_TOKEN='replace-with-a-random-long-secret'
npm run server
```
Open http://127.0.0.1:8080 and /owner.html. No production internet exposure; keep sandbox database private. `play.html` offline is independent of server.

Android candidate: install Android Studio, compatible JDK, SDK, emulator/AVD. In `deploy/` install reviewed matching pinned versions of @capacitor/core, @capacitor/cli, @capacitor/android after verifying official docs, license and lockfile. Run `npm run prepare:web`, `npx cap add android`, `npx cap sync android`, `npx cap open android`. Provisional ID `id.juraganuniverse.game` must be approved. Native API host configuration, HTTPS, deep links and secure session storage are pending; local relative /api URLs do not automatically work from native shell. Add native billing and credential plugins only after review. Build debug APK, test adb/AVD and at least two physical Android devices. Then sign release AAB with owner-managed keys; never commit keys. Check current Play target API rules before submission. iOS requires macOS/Xcode, provisioning and Apple Developer account. No store publish without owner approval.

Device matrix: 360x800 portrait, 844x390 landscape, tablet; low/mid/high GPU; real storage restart; network loss and resume, rotation, safe areas, touch and accessibility, FPS/thermal/memory, save migration, crash recovery. WebGL remains unverified. Native wrapper is transitional candidate, not proof of 3D production quality.
