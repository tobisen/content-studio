import { afterEach, describe, expect, it } from 'vitest'
import { createApp } from './app'
import { parseEnv } from './env'
import { channelsResponseSchema, healthSchema, integrationsSchema } from '@content-studio/core'
const apps: ReturnType<typeof createApp>[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()))
})
function app() {
  const instance = createApp(parseEnv({ NODE_ENV: 'test' }))
  apps.push(instance)
  return instance
}
describe('local API', () => {
  it('returns typed health with no-store headers', async () => {
    const response = await app().inject({ method: 'GET', url: '/api/health' })
    expect(response.statusCode).toBe(200)
    expect(healthSchema.parse(response.json()).mode).toBe('local-workspace')
    expect(response.headers['cache-control']).toBe('no-store')
    expect(response.headers['x-content-type-options']).toBe('nosniff')
  })
  it('provides channel boundaries and clearly marked mock integration statuses', async () => {
    const instance = app()
    const channelResult = channelsResponseSchema.parse(
      (await instance.inject('/api/channels')).json(),
    )
    expect(channelResult.channels[0]?.name).toBe('Extraordinary Earth')
    const result = integrationsSchema.parse((await instance.inject('/api/integrations')).json())
    expect(result.mode).toBe('mixed')
    expect(result.providers).toHaveLength(7)
    expect(
      result.providers
        .filter((p) => p.id !== 'veo')
        .every((provider) => provider.status === 'not-configured'),
    ).toBe(true)
    expect(result.providers.find((p) => p.id === 'veo')).toMatchObject({
      status: 'unavailable',
      mode: 'live',
    })
  })
  it('has no generic generation endpoint and enables no cross-origin access', async () => {
    const instance = app()
    expect((await instance.inject({ method: 'POST', url: '/api/generate' })).statusCode).toBe(404)
    const result = await instance.inject({
      url: '/api/health',
      headers: { origin: 'https://example.com' },
    })
    expect(result.headers['access-control-allow-origin']).toBeUndefined()
  })
  it('never returns unrelated environment secrets', async () => {
    const instance = createApp(
      parseEnv({ NODE_ENV: 'test', SECRET_TEST: 'sentinel-do-not-expose' }),
    )
    apps.push(instance)
    for (const url of ['/api/health', '/api/channels', '/api/integrations'])
      expect((await instance.inject(url)).body).not.toContain('sentinel-do-not-expose')
  })
})
