export type BandState = {
  lastTools: number
  brainStale: boolean
  hidden: boolean
  testState: 'none' | 'pass' | 'fail'
  branch: string
  dirty: number
  debtCount: number
  reaOpen: boolean
  lastTurnAgents: number
  todoDone: number
  todoTotal: number
}

declare module 'claude-code' {
  interface PluginState {
    'baron-forge': { band: BandState; debtRows: Shaped<string[]> }
  }
}
