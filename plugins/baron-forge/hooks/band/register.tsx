import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { BandState } from './types'

const EMPTY: BandState = { lastTools: 0, brainStale: false, hidden: false }
const band = atom({ plugin: 'baron-forge', key: 'band' } as const, EMPTY)

// baron-quality (PostToolUse hook) touches this at the repo root when package.json/Cargo.toml/
// pubspec.yaml etc. change, so a stale .baron-brain.md doesn't quietly cost the next session a
// full re-exploration — see plugins/baron-forge/bin/baron-quality and bin/baron-brain.
async function brainIsStale($: EngineInterface): Promise<boolean> {
  const repo = await $.session.repo().catch(() => null)
  const root = repo?.root
  if (!root) return false
  return $.fs.exists(`${root}/.baron-brain-stale`).catch(() => false)
}

export const register: Register = on => {
  let tools = 0

  on('prompt.submit', ($, e, next) => {
    tools = 0
    return next(e)
  }).catch(($, e, next) => next(e))

  on('tool.call', ($, e, next) => {
    tools += 1
    return next(e)
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    if (e.agentId !== undefined) return next(e)
    const brainStale = await brainIsStale($)
    await update($, band, b => ({ ...b, lastTools: tools, brainStale }))
    return next(e)
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const b = await read($, band)
    if (b.hidden) return next(e)

    const { Box, Button, Text } = $.ui.resolve(e)
    const turns = await $.session.turns().catch(() => 0)

    return (
      <Box>
        <Text dimColor>
          [BARON-FORGE] turn {turns} · last turn {b.lastTools} tool calls
          {b.brainStale ? ' · brain stale — run /brain' : ''}{' '}
        </Text>
        <Button key="hide" label="Hide" onPress={() => update($, band, x => ({ ...x, hidden: true }))} />
      </Box>
    )
  }).catch(($, e, next) => next(e))
}
