import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { BandState } from './types'

const EMPTY: BandState = {
  lastTools: 0,
  brainStale: false,
  hidden: false,
  testState: 'none',
  branch: '',
  dirty: 0,
  debtCount: 0,
  reaOpen: false,
  lastTurnAgents: 0,
  todoDone: 0,
  todoTotal: 0,
}
const band = atom({ plugin: 'baron-forge', key: 'band' } as const, EMPTY)
// Older stored state can lack fields this version added.
const loadBand = async ($: EngineInterface): Promise<BandState> => ({ ...EMPTY, ...(await read($, band)) })

const DEBT_PANE = 'baron-forge-debt'
const debtRows = atom({ plugin: 'baron-forge', key: 'debtRows' } as const, [] as string[], { shape: 'debt-1' })

// Mirrors the /debt command's grep (plugins/baron-forge/commands/debt.md) so the pane and the
// command never drift apart.
const SHORTCUT_MARKER = /(#|\/\/|\/\*) ?(shortcut):/
const TEST_CMD = /\b(npm (run )?test|pnpm (run )?test|yarn test|bun test|npx (jest|vitest)|jest|vitest|pytest|python3? -m pytest|go test|cargo test|flutter test|dart test|mvn test|gradle test|rspec|phpunit|dotnet test|node --test|deno test|make test)\b/

// baron-quality (PostToolUse hook) touches this at the repo root when package.json/Cargo.toml/
// pubspec.yaml etc. change, so a stale .baron-brain.md doesn't quietly cost the next session a
// full re-exploration — see plugins/baron-forge/bin/baron-quality and bin/baron-brain.
async function brainIsStale($: EngineInterface): Promise<boolean> {
  const repo = await $.session.repo().catch(() => null)
  const root = repo?.root
  if (!root) return false
  return $.fs.exists(`${root}/.baron-brain-stale`).catch(() => false)
}

async function gitInfo($: EngineInterface): Promise<{ branch: string; dirty: number }> {
  const root = await $.session.cwd().catch(() => undefined)
  if (root === undefined) return { branch: '', dirty: 0 }
  const copy = await $.vcs.detect({ path: root }).catch(() => null)
  if (copy === null) return { branch: '', dirty: 0 }
  const status = await $.vcs.status({ path: root }).catch(() => null)
  const dirty = status !== null && status.unknown === undefined ? status.changes.length : 0
  return { branch: copy.branch ?? '', dirty }
}

const UPDATE_COOLDOWN_MS = 6 * 60 * 60 * 1000
type PendingPluginUpdate = { from: string; to: string }

// Pure bookkeeping across sessions/repos — not a duplicate of baron-mem (that's Baron's
// project memory, this is the mod's own "did we already check/apply" state).
async function clearSatisfiedPending($: EngineInterface): Promise<void> {
  const pending = (await $.store.get('updatePending').catch(() => undefined)) as PendingPluginUpdate | undefined
  if (pending === undefined) return
  let runningVersion: string | undefined
  try {
    const raw = await $.fs.read(`${$.plugin.root}/.claude-plugin/plugin.json`)
    runningVersion = JSON.parse(raw).version
  } catch {
    runningVersion = undefined
  }
  if (runningVersion === pending.to) await $.store.delete('updatePending').catch(() => undefined)
}

// Runs the actual update: marketplace refresh (pulls what the git remote already has —
// never commits/pushes anything itself), the plugin cache update, and the Claude Code CLI's
// own `claude update`. Each call is time-bounded so a flaky network never hangs session.start.
async function runUpdateCheck($: EngineInterface): Promise<{ summary: string; pluginUpdated?: PendingPluginUpdate; cliMessage?: string }> {
  const lines: string[] = []

  const mkt = await $.process
    .run(['claude', 'plugin', 'marketplace', 'update', 'baron-forge-marketplace'], { timeoutMs: 10000 })
    .catch(() => undefined)
  if (mkt !== undefined) lines.push(`marketplace: ${(mkt.stdout || mkt.stderr).trim().split('\n').filter(Boolean).pop() ?? 'ok'}`)

  let pluginUpdated: PendingPluginUpdate | undefined
  const upd = await $.process
    .run(['claude', 'plugin', 'update', 'baron-forge@baron-forge-marketplace', '-y', '--json'], { timeoutMs: 10000 })
    .catch(() => undefined)
  if (upd !== undefined) {
    let parsed: { oldVersion?: string; newVersion?: string; message?: string } = {}
    try {
      parsed = JSON.parse(upd.stdout.trim())
    } catch {
      parsed = {}
    }
    lines.push(`plugin: ${parsed.message ?? (upd.stdout.trim() || 'no output')}`)
    if (parsed.oldVersion !== undefined && parsed.newVersion !== undefined && parsed.oldVersion !== parsed.newVersion) {
      pluginUpdated = { from: parsed.oldVersion, to: parsed.newVersion }
    }
  }

  let cliMessage: string | undefined
  const cli = await $.process.run(['claude', 'update'], { timeoutMs: 15000 }).catch(() => undefined)
  if (cli !== undefined) {
    const out = (cli.stdout || cli.stderr).trim()
    const last = out.split('\n').filter(Boolean).pop() ?? 'no output'
    lines.push(`cli: ${last}`)
    if (!/up to date/i.test(out)) cliMessage = last
  }

  return { summary: lines.join(' | '), pluginUpdated, cliMessage }
}

// Powers the operator skill's "autonomous work loop" — a repo-root TODO.md's checklist
// progress, surfaced the same way debt/git status already are.
async function todoInfo($: EngineInterface): Promise<{ done: number; total: number }> {
  const root = (await $.session.repo().catch(() => null))?.root
  if (root === undefined) return { done: 0, total: 0 }
  for (const name of ['TODO.md', 'todo.md']) {
    const raw = await $.fs.read(`${root}/${name}`).catch(() => undefined)
    if (raw !== undefined) {
      const total = (raw.match(/^- \[[ xX]\]/gm) ?? []).length
      const done = (raw.match(/^- \[[xX]\]/gm) ?? []).length
      return { done, total }
    }
  }
  return { done: 0, total: 0 }
}

async function refreshDebt($: EngineInterface): Promise<number> {
  const root = (await $.session.repo().catch(() => null))?.root ?? (await $.session.cwd().catch(() => '.'))
  const grep = await $.process
    .run(['git', 'grep', '--no-index', '--exclude-standard', '-nE', '(#|//|/[*]) ?(shortcut):'], { cwd: root })
    .catch(() => undefined)
  const rows = (grep?.stdout ?? '').split('\n').filter(l => SHORTCUT_MARKER.test(l))
  await update($, debtRows, () => rows.slice(0, 200))
  return rows.length
}

export const register: Register = on => {
  let tools = 0
  let agents = 0

  on('session.start', async ($, e, next) => {
    await $.command
      .register({ name: 'baron-debt-pane', description: 'Open the baron-forge shortcut-debt ledger as a live pane' })
      .catch(() => undefined)
    await $.command
      .register({ name: 'baron-update', description: 'Check/apply Claude Code + baron-forge plugin updates now (restart needed after)' })
      .catch(() => undefined)

    await clearSatisfiedPending($)
    const last = (await $.store.get('lastUpdateCheck').catch(() => undefined)) as string | undefined
    if (typeof last !== 'string' || Date.now() - Date.parse(last) > UPDATE_COOLDOWN_MS) {
      await $.store.set('lastUpdateCheck', new Date().toISOString()).catch(() => undefined)
      const result = await runUpdateCheck($).catch(() => undefined)
      if (result?.pluginUpdated !== undefined) {
        await $.store.set('updatePending', result.pluginUpdated).catch(() => undefined)
        $.ui.toast(`baron-forge updated ${result.pluginUpdated.from} → ${result.pluginUpdated.to} — restart to load.`)
      }
      if (result?.cliMessage !== undefined) $.ui.toast(`Claude Code: ${result.cliMessage}`)
    }

    return next(e)
  }).catch(($, e, next) => next(e))

  on('command.run', { command: 'baron-debt-pane' }, async $ => {
    await refreshDebt($)
    await $.ui.open({ id: DEBT_PANE, title: 'baron-forge debt' })
    return { text: 'Debt ledger pane opened.' }
  }).catch(() => ({ text: 'Could not open the debt pane.' }))

  on('command.run', { command: 'baron-update' }, async $ => {
    await clearSatisfiedPending($)
    await $.store.set('lastUpdateCheck', new Date().toISOString()).catch(() => undefined)
    const result = await runUpdateCheck($).catch(() => undefined)
    if (result === undefined) return { text: 'Update check failed — see debug log.' }
    if (result.pluginUpdated !== undefined) await $.store.set('updatePending', result.pluginUpdated).catch(() => undefined)
    const restartNote = result.pluginUpdated !== undefined ? `\n\nRestart needed to load baron-forge ${result.pluginUpdated.to}.` : ''
    return { text: `${result.summary}${restartNote}` }
  }).catch(() => ({ text: 'Update check failed — see debug log.' }))

  on('prompt.submit', ($, e, next) => {
    tools = 0
    agents = 0
    return next(e)
  }).catch(($, e, next) => next(e))

  on('tool.call', async ($, e, next) => {
    tools += 1
    if (e.tool === 'Agent') agents += 1

    // Workflow can fan out many agents at once — the reverse-engineering skill's no-fanout
    // rule calls for explicit opt-in, so surface every use rather than only counting agents.
    if (e.tool === 'Workflow') $.ui.toast('Workflow started — check it was an explicit choice, not a default.')

    if (e.tool === 'Bash') {
      const ran = await next(e)
      if (ran.deny !== undefined) {
        $.ui.toast(`Blocked: ${ran.deny}`)
        return ran
      }
      if (TEST_CMD.test(e.command)) {
        const was = await loadBand($)
        const testState = ran.isError === true ? ('fail' as const) : ('pass' as const)
        await update($, band, b => ({ ...b, testState }))
        if (testState === 'pass' && was.testState === 'fail') $.ui.toast('Tests green again.')
      }
      return ran
    }

    if (e.tool === 'mcp__rea__open_binary') {
      $.ui.status('rea: binary session open')
      await update($, band, b => ({ ...b, reaOpen: true }))
    } else if (e.tool === 'mcp__rea__close_binary') {
      $.ui.status(undefined)
      await update($, band, b => ({ ...b, reaOpen: false }))
    }

    return next(e)
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    if (e.agentId !== undefined) return next(e)
    const brainStale = await brainIsStale($)
    const { branch, dirty } = await gitInfo($)
    const debtCount = await refreshDebt($)
    const { done: todoDone, total: todoTotal } = await todoInfo($)
    await update($, band, b => ({
      ...b,
      lastTools: tools,
      brainStale,
      branch,
      dirty,
      debtCount,
      lastTurnAgents: agents,
      todoDone,
      todoTotal,
    }))
    return next(e)
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const b = await loadBand($)
    if (b.hidden) return next(e)

    const { Box, Button, Text } = $.ui.resolve(e)
    const turns = await $.session.turns().catch(() => 0)
    const testLabel = b.testState === 'none' ? '' : ` · tests ${b.testState}`
    const gitLabel = b.branch === '' ? '' : ` · ${b.branch}${b.dirty > 0 ? ` (${b.dirty} dirty)` : ''}`
    const agentsLabel = b.lastTurnAgents > 0 ? ` · ${b.lastTurnAgents} agent${b.lastTurnAgents > 1 ? 's' : ''}` : ''
    const reaLabel = b.reaOpen ? ' · rea open' : ''
    const debtLabel = b.debtCount > 0 ? ` · ${b.debtCount} debt (/baron-debt-pane)` : ''
    const pendingUpdate = (await $.store.get('updatePending').catch(() => undefined)) as
      | { from: string; to: string }
      | undefined
    const updateLabel = pendingUpdate !== undefined ? ` · update ${pendingUpdate.from}→${pendingUpdate.to} ready — restart` : ''
    const todoLabel = b.todoTotal > 0 ? ` · todo ${b.todoDone}/${b.todoTotal}` : ''

    return (
      <Box>
        <Text dimColor>
          [BARON-FORGE] turn {turns} · last turn {b.lastTools} tool calls{agentsLabel}{testLabel}{gitLabel}
          {reaLabel}{debtLabel}{todoLabel}{updateLabel}{b.brainStale ? ' · brain stale — run /brain' : ''}{' '}
        </Text>
        <Button key="hide" label="Hide" onPress={() => update($, band, x => ({ ...x, hidden: true }))} />
      </Box>
    )
  }).catch(($, e, next) => next(e))

  // A right-click on a code block, inline code, or selected text in the transcript — lets Baron
  // send a snippet (hex dump, smali, proto field) straight into RE analysis.
  on('ui.render', { component: 'ContextMenu' }, ($, e, next) => {
    const text = e.props.code?.text ?? e.props.selection?.text
    if (text === undefined) return next(e)

    const { Button } = $.ui.resolve(e)
    const snippet = text.length > 500 ? text.slice(0, 500) : text
    const fill = () => $.prompt.fill({ text: `Analyze this with rea (reverse-engineering skill):\n\n${snippet}\n`, mode: 'replace' })

    return (
      <Button key="rea" onPress={fill}>
        Analyze with rea
      </Button>
    )
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'Pane', requestId: DEBT_PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const rows = await read($, debtRows)
    const room = Math.max(1, (e.viewport?.rows ?? 24) - 4)

    return (
      <Box flexDirection="column">
        {rows.length === 0 && <Text dimColor>No shortcut: markers found.</Text>}
        {rows.slice(0, room).map(row => (
          <Text dimColor>{row}</Text>
        ))}
      </Box>
    )
  }).catch(() => undefined)
}
