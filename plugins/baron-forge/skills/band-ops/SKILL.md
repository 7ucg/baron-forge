---
name: band-ops
description: "How baron-forge's own status UI (hooks/band/register.tsx, the band mod above the prompt) is built and how to extend it. Use before editing anything under plugins/baron-forge/hooks/band/, or when Baron asks for a new status indicator, toast, pane, or context-menu action in baron-forge itself."
---

# band-ops

This is a project-specific cheat sheet for baron-forge's own mod, not a general guide to writing Claude Code mods — for that, load the (separately installed) `plugin-authoring` skill first; this skill assumes it and just records the conventions already chosen here, so the next edit doesn't re-derive them.

## Layout (one module, don't split it)

- `hooks/claude-band.json` — registers `./band/register.tsx` as the mod's only hooks module. Claude Code loads exactly one module per `modules` entry; everything lives in that single file's `register()`.
- `hooks/band/register.tsx` — every `on(...)` hook, all in one `register: Register` export.
- `hooks/band/types.d.ts` — the `BandState` contract (`declare module 'claude-code' { interface PluginState { 'baron-forge': {...} } }`). Every atom's shape must be declared here or `claude plugin validate` flags it.
- `plugin.json` needs `"hooks"` listing both `./hooks/hooks.json` (the classic shell hooks) and `./hooks/claude-band.json`, plus `"types": "./hooks/band/types.d.ts"`.

## Conventions already in use — follow them, don't reinvent

- **State**: one `atom({ plugin: 'baron-forge', key: '<name>' } as const, EMPTY)` per logical piece of state. Read with a `loadBand($)`-style helper that spreads `{ ...EMPTY, ...(await read($, atom)) }` — old persisted state can lack fields a later version added; reading it raw will hand back `undefined` for new keys.
- **Every gating hook gets `.catch(($, e, next) => next(e))`**: `prompt.submit`, `tool.call`, `turn.complete`, and the `ui.render` hooks. A thrown error in the band must never break the tool-call/prompt pipeline — `claude plugin validate` warns ("gating hook without .catch") if one is missing.
- **tool.call is the one hook doing double duty**: it counts tool calls for the turn, watches Bash calls for `ran.deny` (toast the reason) and for test-command exit codes (toast on fail→pass), and watches `mcp__rea__open_binary`/`close_binary` for the status line. Add new per-tool-call logic inside this same hook rather than adding a second `on('tool.call', ...)` registration, so the ordering (increment, then branch) stays obvious.
- **turn.complete is where expensive per-turn checks land** (brain-stale check, `$.vcs.*` git status, the debt-count `git grep` — all cheap, single-shot, re-run every turn) — never in `ui.render`, which can be asked to redraw more often than the turn actually changes.
- **Per-turn counters** (`tools`, `agents`) are plain closure variables reset on `prompt.submit` and folded into the persisted atom on `turn.complete` — don't persist them directly on every `tool.call`, that's a write per call for a value only the end-of-turn render needs.
- **New Pane**: register a command in `session.start` (`$.command.register`), open it from `command.run`, answer `on('ui.render', { component: 'Pane', requestId: <id> }, ...)`. See the `DEBT_PANE` block for the working example.
- **New ContextMenu action**: `on('ui.render', { component: 'ContextMenu' }, ...)`, check `e.props.code?.text ?? e.props.selection?.text` (or `e.props.link` for a URL under the pointer) before rendering a `Button`; return `next(e)` when the menu doesn't apply so other mods' entries still show.
- **Cross-session, cross-repo bookkeeping** (an update-pending flag, a last-checked timestamp — anything that must survive a restart and isn't tied to one repo) goes in `$.store`, not the `band` atom: `$.state`/atoms are session-scoped, `$.store` is a plugin-owned JSON file shared by every session. See `runUpdateCheck`/`clearSatisfiedPending` for the pattern: write a timestamp before a network-touching check so a cooldown survives restarts, and verify "is the update actually loaded yet" by reading `${$.plugin.root}/.claude-plugin/plugin.json`'s version from disk — `$.plugin.root` still points at the *old* cached version during the session that applied the update, so the pending flag only clears on a later session that is actually running the new one.
- **Any `$.process.run` of an external command** (git, the `claude` CLI itself) gets a `timeoutMs` and a `.catch(() => undefined)` — a flaky network or a hung subprocess must never block `session.start` indefinitely.
- **A repo-root convention file read for a badge** (TODO.md's checklist progress, `.baron-brain-stale`) goes through `$.session.repo()` for the root, `$.fs.read`/`$.fs.exists` with a `.catch`, and tries every spelling variant worth supporting (`TODO.md` then `todo.md`) before giving up — see `todoInfo`. Never shell out (`cat`/`grep`) for something `$.fs` already reads directly.

## Before shipping a change here

1. `claude plugin validate plugins/baron-forge` — must pass with no new "gating hook without .catch" or type-contract warnings.
2. Bump `plugin.json` + `marketplace.json` (via `skills/plugin-forge/scripts/bump_version.py baron-forge <part>`) for anything user-visible in the band.
3. Commit, push, then `claude plugin marketplace update baron-forge-marketplace && claude plugin update baron-forge@baron-forge-marketplace` — the installed copy is git-sourced, not the local working tree; see INSTALL.md's Troubleshooting section for the full reason.
4. A mod change never shows in the session that made it — the person restarts to pick it up. Say so, don't imply it's already live.
