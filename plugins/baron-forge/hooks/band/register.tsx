import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { BandState } from './types'

const EMPTY: BandState = { lastTools: 0, brainStale: false, hidden: false, testState: 'none', branch: '', dirty: 0 }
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

async function refreshDebt($: EngineInterface): Promise<void> {
  const root = (await $.session.repo().catch(() => null))?.root ?? (await $.session.cwd().catch(() => '.'))
  const grep = await $.process
    .run(['git', 'grep', '--no-index', '--exclude-standard', '-nE', '(#|//|/[*]) ?(shortcut):'], { cwd: root })
    .catch(() => undefined)
  const rows = (grep?.stdout ?? '').split('\n').filter(l => SHORTCUT_MARKER.test(l))
  await update($, debtRows, () => rows.slice(0, 200))
}

export const register: Register = on => {
  let tools = 0

  on('session.start', async ($, e, next) => {
    await $.command
      .register({ name: 'baron-debt-pane', description: 'Open the baron-forge shortcut-debt ledger as a live pane' })
      .catch(() => undefined)
    return next(e)
  }).catch(($, e, next) => next(e))

  on('command.run', { command: 'baron-debt-pane' }, async $ => {
    await refreshDebt($)
    await $.ui.open({ id: DEBT_PANE, title: 'baron-forge debt' })
    return { text: 'Debt ledger pane opened.' }
  }).catch(() => ({ text: 'Could not open the debt pane.' }))

  on('prompt.submit', ($, e, next) => {
    tools = 0
    return next(e)
  }).catch(($, e, next) => next(e))

  on('tool.call', async ($, e, next) => {
    tools += 1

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

    if (e.tool === 'mcp__rea__open_binary') $.ui.status('rea: binary session open')
    else if (e.tool === 'mcp__rea__close_binary') $.ui.status(undefined)

    return next(e)
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    if (e.agentId !== undefined) return next(e)
    const brainStale = await brainIsStale($)
    const { branch, dirty } = await gitInfo($)
    await update($, band, b => ({ ...b, lastTools: tools, brainStale, branch, dirty }))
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

    return (
      <Box>
        <Text dimColor>
          [BARON-FORGE] turn {turns} · last turn {b.lastTools} tool calls{testLabel}{gitLabel}
          {b.brainStale ? ' · brain stale — run /brain' : ''}{' '}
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
