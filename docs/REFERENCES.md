# Reference register (not installed)
- Papi Kost: user-supplied screenshot; use for camera/HUD/kavling hierarchy, not copied assets. Reference link https://share.google/2K69PeAQsEczBN5CL
- RimWorld: https://store.steampowered.com/app/294100/RimWorld/ — emergent social and health stories; no copied code/art.
- Godot stable NavigationAgent3D: https://docs.godotengine.org/en/stable/classes/class_navigationagent3d.html — native navigation candidate; bake navmesh and evaluate obstacle avoidance.
- Godot https://github.com/godotengine/godot — candidate native renderer and exports.
- LimboAI https://github.com/limbonaut/limboai — behavior tree/state machine candidate; pin compatible version and audit license before install.
- Godot demo projects https://github.com/godotengine/godot-demo-projects/tree/master/3d/navigation — navigation prototype reference.
- Playwright https://github.com/microsoft/playwright — existing installed Python runner used for browser test.
- UI/UX Pro Max https://github.com/nextlevelbuilder/ui-ux-pro-max-skill — candidate design workflow.
- Claude Code Game Studios https://github.com/Donchitos/Claude-Code-Game-Studios — candidate agent organization.
Do not blindly install all repositories. Audit licenses, pin commits, check build compatibility, remove unnecessary hooks/telemetry, record dependency provenance. Existing models are original generated geometry. Prior V5 reference pack contains more game links.

## V18 verified documentation, not installed
- https://docs.godotengine.org/en/stable/tutorials/performance/optimizing_3d_performance.html — culling, LOD, MultiMesh; production candidate.
- https://docs.godotengine.org/en/latest/tutorials/performance/gpu_optimization.html — mobile tile-based GPU constraints and skinning/LOD.
- https://threejs.org/docs/pages/GLTFLoader.html — future native web GLB loading (currently bake geometry).
- https://threejs.org/docs/pages/InstancedMesh.html — future instancing, not implemented here.
- GitHub https://github.com/mrdoob/three.js — git ls-remote failed DNS in environment. Do not state installed. Existing Playwright runner used; no new external dependency.

## V20–V22 official reference register (verified documentation, not installed)
- Google OpenID Connect https://developers.google.com/identity/openid-connect/openid-connect and token verification https://developers.google.com/identity/sign-in/web/backend-auth — identity only, no Gmail inbox access.
- Apple Sign in https://developer.apple.com/documentation/signinwithapple and verification https://developer.apple.com/documentation/signinwithapple/verifying-a-user — stable provider identity.
- Apple CloudKit https://developer.apple.com/documentation/cloudkit/ckcontainer — optional iCloud private backup; not a replacement for cross-platform backend.
- Play Billing https://developer.android.com/google/play/billing/integrate and backend https://developer.android.com/google/play/billing/backend — verified purchases and notifications.
- Apple StoreKit https://developer.apple.com/documentation/storekit/validating-receipts-with-the-app-store — signed transaction verification.
- Capacitor https://capacitorjs.com/docs/android and https://github.com/ionic-team/capacitor — native wrapper candidate; DNS clone failed; not installed.
