# Candidate references & supply chain policy
Design reference: user-provided Papi Kost screenshot, included under `docs/production-handoff/references/papi-kost.webp`; use as reference only, not shipped assets. Existing docs/REFERENCES.md has previous research. Research primary publisher docs, gameplay videos, articles; log URL, date, mechanic, timestamp, rationale, original adaptation, license. Candidate game mechanics: Big Ambitions (delegation/supply); The Sims (needs and social); RimWorld (emergent conditional events); Travellers Rest (recipes); Project Highrise (properties); Two Point Hospital (queues/staff); Factorio (supply chain); Supermarket Simulator (stock/checkout). No copying proprietary material.

Candidate tools (verify current source/license/commit before use; not installed by handoff):
- https://github.com/godotengine/godot ; https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_android.html (native GPU / Android)
- https://github.com/mrdoob/three.js (web 3D, glTF, rig)
- https://github.com/limbonaut/limboai (Godot behavior trees if Godot chosen)
- https://github.com/godotengine/godot-demo-projects (navigation examples)
- https://github.com/godot-gdunit-labs/gdUnit4 (native tests if Godot chosen)
- https://github.com/microsoft/playwright (browser E2E; existing Python browser suites)
- https://github.com/Donchitos/Claude-Code-Game-Studios (optional agent workflow)
- https://github.com/nextlevelbuilder/ui-ux-pro-max-skill (optional design workflow)
- https://github.com/obra/superpowers (optional engineering workflow)
- https://github.com/KhronosGroup/glTF-Validator (asset validation)
- https://code.claude.com/docs/en/sub-agents and https://code.claude.com/docs/en/agent-teams (subagent format and optional experimental teams; checked during handoff)

Do not blindly install all repositories. For each adopted dependency log origin, pinned SHA/version, license, integrity, scripts/hooks, transitive deps, network calls, vulnerability review, purpose, test and rollback; use least privilege, sandbox unknown code, no arbitrary remote MCP, telemetry, credential access or secret upload. Choose only dependencies that materially help. If network/install fails, report and use available safe alternatives, never claim installed. Blender CLI and Android SDK/emulator via official distribution only. Verify current store policy before commerce/deployment.
