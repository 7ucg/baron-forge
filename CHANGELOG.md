# Changelog

All notable changes to the baron-forge plugin. Versions match `plugins/baron-forge/.claude-plugin/plugin.json`.

## 2.9.0

- New: `hermes-package/`, a portable [Agent Plugin](https://agent-plugins.org/specification) package for Hermes (NousResearch's agent runtime) and other MCP-capable agent hosts, validated against the real `hermes` CLI (`hermes plugins validate hermes-package` → `ok: true`, no warnings). Ports `humanizer`, `protocols`, `compact`, `model-policy` unchanged, and `reverse-engineering`/`fullstack` with the Claude-Code-specific references generalized (bare rea tool names instead of `mcp__rea__*`, no `Operator mode applies`/`baron-mem`/`Workflow` references).
- Real architectural finding from testing, not guesswork: validating the bare repo root (`claude plugin validate .`'s sibling, `hermes plugins validate .`) fails Hermes's security scan, because it treats the whole directory tree as the package's surface - including `plugins/baron-forge/bin/*`'s legitimate shell-exec and Claude-Code-config-editing hooks. Validating the isolated `hermes-package/` directory passes clean. Documented in `hermes-package/README.md`: a plain "paste the repo URL" install of `github.com/7ucg/baron-forge` will never work while both ecosystems share one repo root - the supported paths are catalog submission with `subdir: hermes-package`, or splitting the portable package into its own small repo.
- Along the way, found and fixed a real YAML bug: an unquoted `description:` frontmatter value containing `: ` (e.g. "Primary tool: rea...") breaks the agentskills.io SKILL.md parser ("mapping values are not allowed here") - ported skills' descriptions are quoted now.

## 2.8.1

- Security fix in `baron-mem` (flagged by automated review after the 2.7.0 commit): `set`/`unset`/`get` interpolated the key into a `grep` regex unescaped, and the `grep -v ... || true; mv` pattern meant a key with regex metacharacters (`evil[`, `a.*b`, ...) could make the filter match the wrong lines or error out — and on error, `|| true` swallowed it and `mv` overwrote `memory.md` with an empty/partial result, destroying it. `forget`'s grep stayed (its pattern semantics are the whole point) but got the same exit-code guard. Fixed: key-based filtering now does a literal prefix comparison in `awk` (no regex at all), and no `mv` ever runs unless the filter step actually succeeded. Verified with the exact failing inputs — `evil[`, `a.*b`, an invalid `forget` pattern — none of them touch the file anymore; re-ran the 30-concurrent-write test to confirm the earlier locking fix still holds.

## 2.8.0

- New: `operator` skill's autonomous work loop. Covers the one thing neither Baron's global "work autonomously" default nor the installed `autopilot` skill names as a mechanism — working a `TODO.md` checklist to completion, with concrete stop conditions (every item checked, the prompt's task done, stated instructions satisfied, or the project genuinely complete) and an explicit statement that "full rights" means not asking for ordinary engineering calls, not lifting the Hard-limits boundary.
- Band row gains `todo N/M` when a `TODO.md`/`todo.md` exists at the repo root, computed the same way debt/git status already are.
- Fixed a stale doc claim in README's Band section: it said `$.store` was "deliberately not built" — it has been in active use since 2.6.0's update check. Corrected.

## 2.7.0

- `baron-mem` fixed a real correctness bug: concurrent writes (two sessions calling `set`/`save` at once, which can happen since memory is global across projects) could race and silently lose one write. Every write path is now wrapped in an `flock`-held critical section (falls back to unlocked if `flock` is missing). Verified with 30 concurrent `set` calls — all 30 survived; none did before the fix.
- `baron-mem` gains automatic rotation: past 300 log entries it moves the oldest down to `archive.md`, keeping the newest 150 plus all keyed facts in `memory.md` — so the SessionStart injection stays bounded instead of growing forever. New `archive-search` to grep the rotated-out history, mirroring the `.remember` plugin's own "rotated slices aren't injected, grep them" convention.
- New commands: `unset KEY` (remove a keyed fact), `forget PATTERN` (remove any matching line), `stats` (fact/log counts and file sizes). `clear` now backs up to a timestamped file before wiping instead of being irreversible.
- `memory` skill documents all of the above, plus the distinction from the `.remember` plugin (global durable facts vs. a per-repo rotated session log) so the two aren't conflated.

## 2.6.0

- Fixed: every `bin/*` script was tracked in git as non-executable (644) — including `baron-doctor` itself. Hooks invoke them via `bash <path>` so this never broke anything at runtime, but `baron-doctor` (the plugin's own self-check) correctly flagged it. `chmod +x` applied to all of them.
- `baron-doctor` extended: now also checks `commands/*.md` frontmatter, validates every manifest named in `plugin.json`'s `hooks` array (not just `hooks/hooks.json`), and confirms every hooks module path (`claude-band.json`'s `./band/register.tsx`) actually exists.
- Verified live: `rea` and `ghidra` MCP servers connect (`claude mcp list`); `claude update` and `claude plugin update ... --json` both work and were used to confirm the exact JSON schema (`oldVersion`/`newVersion`/`message`) the new auto-update check now parses. `apktool`/`jadx`/`apksigner`/`zipalign`/`tshark` are not installed locally — noted as expected (rea covers analysis; these are only needed for the CLI rebuild/patch fallback path).
- New: automatic update check in the band mod. At `session.start`, at most once per 6h (cooldown kept in `$.store`, survives restarts), it runs the marketplace refresh → plugin cache update → `claude update` sequence — pulling only what the git remote already has, never committing or pushing anything itself. A genuine plugin version bump is recorded in `$.store` and shown in the band row (`update X→Y ready — restart`) until a later session is confirmed to actually be running the new version (checked via `$.plugin.root`'s own `plugin.json`). New `/baron-update` command runs the same check immediately, bypassing the cooldown.

## 2.5.0

- Band row gains three more live badges: agent-spawn count for the last turn, a `rea open` flag that persists while a binary session is active, and a `N debt` count (same `shortcut:` grep the `/debt` command and debt pane already use, now run once per turn so all three stay in sync).
- `Workflow` tool calls now toast a reminder to confirm it was an explicit choice, not a default — ties the band to the reverse-engineering skill's no-fanout rule instead of leaving it as prose only.

## 2.4.0

- New skill: `ui-design`. Dispatches UI/UX/layout tasks (Flutter, React, dashboards, theming) to the matching already-installed design skill (`frontend-design`, `vectorlab-ux-skills`, `dataviz`, `ui-theme-designer`, `superdesign`) instead of duplicating design-rule content, plus a short, web-checked tool landscape (Figma/Penpot, Flutter Material 3, Tailwind/shadcn).

## 2.3.0

- New agents: `flutter-analyst` (analyze/test/format/null-safety health check), `frida-operator` (live Frida instrumentation, escalated to sonnet — dynamic analysis against an unknown target is genuine reasoning work).
- New skill: `band-ops`, documenting the band mod's own conventions so later edits to `hooks/band/register.tsx` reuse the established atom/read/update patterns instead of re-deriving them each time.
- `operator` skill's agent-dispatch table gained rows for both new agents.
- `compact` skill's Layer 3 cross-links to `model-policy` (compression and model choice are separate axes).
- `humanizer` skill: 6 new pattern categories (cliché openers, hollow buzzword verbs, transition stacking, rhetorical-question transitions, gerund-phrase openers, closing clichés).
- This file added.

## 2.2.0

- Band mod gains: shortcut-debt ledger pane (`/baron-debt-pane`), a rea-call context-menu action ("Analyze with rea"), live test-pass/fail and git branch/dirty status in the row above the prompt, and toasts on blocked Bash calls and test-state flips.

## 2.1.0

- `reverse-engineering` skill rewritten rea-first: rea (`mcp__rea__*`) is the primary toolbelt, CLI tools (apktool/frida/ghidra) stay only for rebuild/patch/dynamic work rea doesn't cover. Added session-level tool/path caching via `baron-mem`, evidence-bundle export before `close_binary`, and an explicit anti-fanout rule (one target per agent, no Workflow for single-target RE).
- `apk-unpacker`, `re-analyst`, `protocol-analyst` agents granted `mcp__rea__*` (previously had no MCP tool access at all) and rewritten rea-first.
- New `model-policy` skill: haiku by default (alias, never pinned), sonnet only for genuine reasoning steps. `committer` and `rust-analyst` moved from sonnet to haiku accordingly.
- `operator` skill gained a "lazy-senior discipline" section (reuse hierarchy, `shortcut:` comment convention, mandatory closing skip/risk line) and `code-reviewer` was rewritten around it (correct→safe→scale→tested→fast→lean ordering).
- New `/debt` command: lists every `shortcut:` marker in the repo as a ledger.
- First working band mod (`hooks/band/register.tsx`): status row above the prompt (tool count, brain-stale flag, turn number).
- References to the retired `baron-baileys-v2` and `whatsapp-rust-bridge-baron` projects replaced/removed in favor of `velowa`.

## 2.0.0

- Initial public structure: 10 skills, agents, commands, hooks, bin scripts.
