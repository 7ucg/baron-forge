export type BandState = { lastTools: number; brainStale: boolean; hidden: boolean }

declare module 'claude-code' {
  interface PluginState {
    'baron-forge': { band: BandState }
  }
}
