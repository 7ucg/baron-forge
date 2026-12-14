# baron-forge for Hermes

A portable [Agent Plugin](https://agent-plugins.org/specification) (v1.0.0) package, separate from the Claude Code plugin at `plugins/baron-forge/`. Validated with the real `hermes` CLI (`hermes plugins validate hermes-package`) — currently `ok: true`, no warnings, security scan "safe".

## What's in here, and why only this much

Hermes's security scanner treats everything under the directory it's pointed at as part of the package. The Claude Code plugin's `bin/*` scripts legitimately run shell commands and touch another agent's config (that's their entire job — they're Claude Code hooks) and get flagged as `inline_shell_exec`/`other_agent_config_mod_shell` the moment they're in scope. Validating this `hermes-package/` directory on its own keeps them out of scope entirely — confirmed by running `hermes plugins validate .` at the repo root (fails, picks up `plugins/baron-forge/bin` and the root `INSTALL.md`) versus `hermes plugins validate hermes-package` (passes clean). This is the correct boundary, not something to work around by weakening those scripts.

Ported, with the Claude-Code-specific bits generalized rather than copied verbatim:

| Skill | Adaptation made |
|---|---|
| `humanizer` | None needed beyond frontmatter (`allowed-tools` as a string, not a YAML list — the agentskills.io spec Hermes validates against wants a string) |
| `protocols` | None needed — pure protocol/format knowledge (libsignal, WhatsApp, protobuf), no tool references |
| `compact` | None needed — token-efficiency notation and conventions, generic |
| `model-policy` | None needed — haiku-default/sonnet-escalation guidance is a generic principle |
| `reverse-engineering` | Dropped the "Operator mode applies" cross-reference (no such skill here); rea's tool names kept bare (`open_binary`, not `mcp__rea__open_binary`) with a note to check your own tool list for the actual prefix, since that's host-specific; `baron-mem`-based tool/evidence caching reworded as "your runtime's persistent store, if it has one"; the Claude-Code `Workflow` tool's name dropped in favor of generic "multi-agent orchestration" |
| `fullstack` | None needed beyond the "Operator mode applies" line - pure stack/tooling conventions |

**Not ported:** `operator`, `plugin-forge`, `band-ops` reference Claude Code's own mechanisms directly (the `Agent` tool, `baron-forge:<name>` subagent dispatch, `claude plugin` CLI, the band mod) and don't mean anything on a different runtime without a real rewrite, not a copy. `memory` is a bash CLI (`baron-mem`) wired through Claude Code's hook system - porting its actual function means writing a Hermes native tool (`provides_tools` in a `plugin.yaml` + Python `register(ctx)`), a separate, larger task. `dependency-updater`, `ui-design`, `commit-work` weren't judged valuable enough on their own yet to justify a copy to keep in sync - same treatment as `fullstack` above if Baron wants them later.

## Installing

`hermes plugins install` only takes a real git URL or `owner/repo` — no local-path, no subdirectory support for an ad-hoc install. That means the one-click "paste a repo URL" dialog can only work against a repo whose **root** is a clean portable package — pointing it at `github.com/7ucg/baron-forge` directly will hit the same security-scan failure described above, because the whole monorepo (including the Claude Code hooks) is what gets cloned and scanned.

Two ways to actually get this installed, in order of effort:
1. **Catalog submission** (`hermesagent.com/docs/developer-guide/plugins/catalog-submission`) supports a `subdir` field for exactly this monorepo case — submit with `subdir: hermes-package`. Goes through catalog review.
2. **A separate small repo** containing just this directory's contents at its root (e.g. `baron-forge-hermes`) — then `hermes plugins install <owner>/baron-forge-hermes` works immediately, no review, no subdir needed. More repos to keep in sync, but works today.

Local validation without installing anywhere: `hermes plugins validate hermes-package` from the repo root.
