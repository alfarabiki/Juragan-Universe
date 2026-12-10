# Start here — Claude Code handoff
1. Extract this ZIP. Open `juragan-universe-v29/` in Claude Code (project root containing package.json and CLAUDE.md). If using cloud workspace, import the extracted project via a private repository you authorize; never upload keys.
2. Select a capable model and normal permission mode. Custom agents are in `.claude/agents/`; check discovery and restart/reload if needed. Optional agent teams are not required.
3. Paste the entire `docs/production-handoff/MASTER-PROMPT.md` into Claude Code, or paste: `Read docs/production-handoff/MASTER-PROMPT.md in full and execute it now, using the preconfigured agents and ROADMAP V30–V50. Continue from V29, record every sprint, and report only when review-ready or blocked.`
4. When interrupted by a session limit, resume with: `Read reports/STATE.json, verify the last commit and test evidence, then resume the first uncompleted unblocked task without restarting the project.`
5. Upload `CHATGPT-FINAL-REVIEW.zip` and full source to ChatGPT for independent review. No automatic connection is configured.

Baseline Node test and registry validation rerun for handoff. No new game features implemented by this package. V29 is still NO-GO for release. All existing code preserved; new files are orchestration, documentation and reference only.
