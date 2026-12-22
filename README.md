# pi-plugin-cc (self-maintained fork)

Bridges the [pi coding agent](https://www.npmjs.com/package/@earendil-works/pi-coding-agent)
CLI into Claude Code: `/pi:review` (incremental / multi-model / sharded),
`/pi:adversarial-review`, `/pi:rescue`, `/pi:parallel-rescue`, background job
commands, and a stop-time review gate.

Single-plugin marketplace. Install:

```
claude plugin marketplace add dreamlx/pi-plugin-cc
claude plugin install pi@dreamlx-pi
```

## Provenance

- Imported from `Agents365-ai/365-skills` @ `0a1679d1c9188656b104eddea9ae8d677920f13c`
  (path `plugins/pi-plugin-cc`), which is the sole public distribution channel after
  the original standalone repo `Agents365-ai/pi-plugin-cc` went private.
- Upstream version at import: **0.7.2** (collection includes Sep 4 hardening:
  try/catch around `JSON.parse` in hooks, better `state.mjs` error messages —
  upstream never bumped the version for these).
- Derivative lineage (see `plugins/pi-plugin-cc/NOTICE`): pi-plugin-cc is itself a
  derivative of `openai/codex-plugin-cc`. Apache-2.0, LICENSE + NOTICE preserved.

## Syncing from upstream

Upstream lives inside the `365-skills` monorepo. To pull their changes:

```bash
git remote add upstream https://github.com/Agents365-ai/365-skills.git  # once
git fetch upstream
git diff HEAD..upstream/main -- plugins/pi-plugin-cc   # review, then cherry-pick/checkout files
```

History in `365-skills` is squashed, so there are no meaningful upstream commits to
merge — file-level comparison is the sync mechanism.

## Local changes

Changes on top of upstream are listed here with a one-liner each, and get a
version bump in `plugins/pi-plugin-cc/.claude-plugin/plugin.json` + CHANGELOG entry:

- 0.7.3: atomic state/job-file writes; enqueue writes the job record before
  spawning the worker; pi-subagents install check covers the npm path in both
  prompt templates; `node:test` suite for state/args/panel/shard/fallback.
- 0.7.4: dedupe must-sync helpers, delete dead exports (~70 lines), cap
  `--shards` at 8, honest exit status on spawn failure, win32 shell note.
