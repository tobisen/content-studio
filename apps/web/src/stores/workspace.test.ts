import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { channels } from '@content-studio/core'
import { api } from '../lib/api'
import { useWorkspace } from './workspace'
vi.mock('../lib/api', () => ({
  api: { health: vi.fn(), channels: vi.fn(), integrations: vi.fn() },
}))
beforeEach(() => {
  setActivePinia(createPinia())
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  })
  vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) })
  vi.stubGlobal('document', { documentElement: { dataset: {} } })
  vi.mocked(api.health).mockResolvedValue({
    status: 'ok',
    service: 'content-studio-api',
    version: '0.3.0',
    mode: 'local-workspace',
  })
  vi.mocked(api.channels).mockResolvedValue({ channels })
  vi.mocked(api.integrations).mockResolvedValue({ mode: 'demonstration', providers: [] })
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})
describe('workspace state', () => {
  it('switches between valid channels and rejects unknown identifiers', () => {
    const workspace = useWorkspace()
    expect(workspace.channel.name).toBe('Extraordinary Earth')
    workspace.setChannel('demo-workspace')
    expect(workspace.channel.kind).toBe('demo')
    expect(localStorage.getItem('cs-channel')).toBe('demo-workspace')
    workspace.setChannel('unknown')
    expect(workspace.channel.id).toBe('demo-workspace')
  })
  it('updates theme and saves the preference', () => {
    const workspace = useWorkspace()
    workspace.setTheme('light')
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(localStorage.getItem('cs-theme')).toBe('light')
  })
  it('recovers after API failure without retaining stale provider statuses', async () => {
    const workspace = useWorkspace()
    vi.mocked(api.health).mockRejectedValueOnce(new Error('Offline'))
    await workspace.refreshConnection()
    expect(workspace.connection).toBe('unavailable')
    expect(workspace.providers).toEqual([])
    expect(workspace.connectionError).toContain('pnpm dev')
    await workspace.refreshConnection()
    expect(workspace.connection).toBe('connected')
    expect(workspace.connectionError).toBe('')
    expect(workspace.checking).toBe(false)
  })
})
