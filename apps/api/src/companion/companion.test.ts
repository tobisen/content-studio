import { afterEach, describe, expect, it, vi } from 'vitest'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApp } from '../app'
import { parseEnv } from '../env'
import { contentBrief, samplePackage } from '../../../../tests/fixtures/content'
import type { MediaAsset, MediaProject, Production } from '@content-studio/core'

const localToken = 'local-companion-test-token-32-characters'
const extensionId = 'abcdefghijklmnopabcdefghijklmnop'
const extensionOrigin = `chrome-extension://${extensionId}`
const localHeaders = {
  host: '127.0.0.1:3001',
  origin: 'http://127.0.0.1:4173',
  authorization: `Bearer ${localToken}`,
}
const apps: ReturnType<typeof createApp>[] = [],
  directories: string[] = []
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2JeYAAAAASUVORK5CYII=',
  'base64',
)
afterEach(async () => {
  vi.useRealTimers()
  await Promise.all(apps.splice(0).map((app) => app.close()))
  await Promise.all(directories.splice(0).map((path) => rm(path, { recursive: true, force: true })))
})
async function setup(id = extensionId) {
  const root = await mkdtemp(join(tmpdir(), 'cs-companion-'))
  directories.push(root)
  const env = parseEnv({
    NODE_ENV: 'test',
    LOCAL_ACCESS_TOKEN: localToken,
    COMPANION_EXTENSION_ID: id,
    CONTENT_DATA_DIR: join(root, 'content'),
    VOICE_DATA_DIR: join(root, 'voice'),
    MEDIA_DATA_DIR: join(root, 'media'),
    OPENAI_API_KEY: 'private-openai-key',
    ELEVENLABS_API_KEY: 'private-voice-key',
    GOOGLE_API_KEY: 'private-google-key',
  })
  const app = createApp(env)
  apps.push(app)
  const post = (url: string, payload: unknown, headers = localHeaders) =>
    app.inject({
      method: 'POST',
      url,
      payload: JSON.stringify(payload),
      headers: { ...headers, 'content-type': 'application/json' },
    })
  const pair = () => post('/api/companion/pair', {}, { ...localHeaders, origin: extensionOrigin })
  const paired = await pair()
  const session = paired.json<{ token: string; expiresAt: string }>()
  const headers = {
    ...localHeaders,
    origin: extensionOrigin,
    authorization: `Bearer ${session.token}`,
    'sec-fetch-site': 'cross-site',
  }
  const created = (
    await post('/api/content/productions', {
      channelId: 'extraordinary-earth',
      brief: contentBrief,
    })
  ).json<Production>()
  const production = (
    await post(`/api/content/productions/${created.id}/save`, {
      baseVersion: 1,
      content: samplePackage,
      status: 'draft',
    })
  ).json<Production>()
  const origin = { productionId: production.id, productionVersion: 2, sceneId: 'scene-1' }
  const open = async () =>
    (
      await post(
        '/api/companion/open',
        { productionId: production.id, productionVersion: 2 },
        headers,
      )
    ).json<MediaProject>()
  const upload = (baseRevision: number, overrides: Record<string, string> = {}) =>
    app.inject({
      method: 'POST',
      url:
        '/api/companion/import?' +
        new URLSearchParams({
          ...origin,
          productionVersion: '2',
          baseRevision: String(baseRevision),
          filename: 'fixture.png',
          source: 'google-flow',
          ...overrides,
        }),
      payload: png,
      headers: { ...headers, 'content-type': 'application/octet-stream' },
    })
  return { app, post, pair, paired, session, headers, production, origin, open, upload }
}
describe('Companion scoped local authorization and media integrity', () => {
  it('persists preparation for only the chosen scene with revision checks and no claimed generation', async () => {
    const { post, headers, origin, open, upload } = await setup()
    const before = await open()
    const prepared = await post(
      '/api/companion/prepare',
      { origin, baseRevision: before.revision },
      headers,
    )
    expect(prepared.statusCode).toBe(200)
    expect(prepared.json().scenes[0]).toMatchObject({
      sceneId: 'scene-1',
      status: 'awaiting-generation',
      ready: false,
      selectedAssetId: null,
    })
    expect(prepared.json().scenes[1]).toEqual(before.scenes[1])
    const revision = prepared.json().revision
    expect(
      (await post('/api/companion/prepare', { origin, baseRevision: before.revision }, headers))
        .statusCode,
    ).toBe(409)
    expect(
      (
        await post(
          '/api/companion/prepare',
          { origin, baseRevision: revision, status: 'approved' },
          headers,
        )
      ).statusCode,
    ).toBe(422)
    expect(
      (
        await post(
          '/api/companion/prepare',
          { origin: { ...origin, sceneId: 'scene-12' }, baseRevision: revision },
          headers,
        )
      ).statusCode,
    ).toBe(422)
    expect(
      (
        await post(
          '/api/companion/prepare',
          { origin, baseRevision: revision },
          { ...headers, origin: 'https://flow.google.com' },
        )
      ).statusCode,
    ).toBe(401)
    expect((await upload(revision)).statusCode).toBe(200)
    expect(
      (
        await post(
          '/api/companion/prepare',
          { origin, baseRevision: (await open()).revision },
          headers,
        )
      ).statusCode,
    ).toBe(422)
    expect(fetch).not.toHaveBeenCalled()
  })
  it('returns existing owner-entered credit records and dated estimate rates, without live balance or settings claims', async () => {
    const { post, headers, origin } = await setup()
    const input = {
      ...origin,
      id: 'acef1234-1234-4234-8234-123456789abc',
      model: 'Veo 3.1 Lite',
      durationSeconds: 8,
      generations: 1,
      confirmedCredits: 10,
    }
    expect((await post('/api/media/flow/usage', input)).statusCode).toBe(200)
    const result = await post('/api/companion/workspace', {}, headers)
    expect(result.json().flowRates.length).toBeGreaterThan(0)
    expect(result.json().flowUsage[0]).toMatchObject({ ...origin, confirmedCredits: 10 })
    expect(result.json()).not.toHaveProperty('liveBalance')
    expect(result.json()).not.toHaveProperty('verifiedSettings')
    expect(fetch).not.toHaveBeenCalled()
  })
  it('pairs only explicitly configured IDs; validates configuration', async () => {
    expect((await setup('')).paired.statusCode).toBe(401)
    for (const value of [
      '*',
      'chrome-extension://' + extensionId,
      'https://evil.test',
      'q'.repeat(32),
    ])
      expect(() => parseEnv({ COMPANION_EXTENSION_ID: value })).toThrow()
    for (const key of ['CONTENT_DATA_DIR', 'VOICE_DATA_DIR', 'MEDIA_DATA_DIR'])
      expect(() =>
        parseEnv({ [key]: new URL('../../../extension/public/private', import.meta.url).pathname }),
      ).toThrow()
  })
  it('rejects missing or wrong Host, Origin and local credentials before pairing', async () => {
    const { post } = await setup()
    for (const headers of [
      { ...localHeaders, origin: 'https://flow.google.com' },
      { ...localHeaders, origin: extensionOrigin + '.evil.test' },
      { ...localHeaders, origin: 'chrome-extension://' + 'a'.repeat(32) },
      { ...localHeaders, origin: '' },
      { ...localHeaders, origin: extensionOrigin, host: 'evil.test:3001' },
      { ...localHeaders, origin: extensionOrigin, host: 'localhost:3001' },
      { ...localHeaders, origin: extensionOrigin, authorization: 'Bearer wrong' },
    ])
      expect((await post('/api/companion/pair', {}, headers)).statusCode).toBe(401)
  })
  it('limits pairing attempts and expires/revokes scoped sessions', async () => {
    const { post, pair, headers } = await setup()
    expect((await post('/api/companion/workspace', {}, headers)).statusCode).toBe(200)
    expect((await post('/api/companion/disconnect', {}, headers)).statusCode).toBe(200)
    expect((await post('/api/companion/workspace', {}, headers)).statusCode).toBe(401)
    const next = (await pair()).json<{ token: string }>()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(Date.now() + 31 * 60000)
    expect(
      (
        await post(
          '/api/companion/workspace',
          {},
          { ...headers, authorization: `Bearer ${next.token}` },
        )
      ).statusCode,
    ).toBe(401)
    for (let i = 0; i < 10; i++)
      await post('/api/companion/pair', {}, { ...headers, authorization: 'Bearer wrong' })
    expect((await pair()).statusCode).toBe(429)
  })
  it('keeps scoped credentials out of paid and general API routes; no provider calls or secrets in responses', async () => {
    const { post, headers, session, app } = await setup()
    const workspace = await post('/api/companion/workspace', {}, headers)
    expect(workspace.statusCode).toBe(200)
    expect(workspace.json().productions).toHaveLength(1)
    for (const secret of [
      'private-openai-key',
      'private-google-key',
      'private-voice-key',
      localToken,
      session.token,
    ])
      expect(workspace.body).not.toContain(secret)
    for (const route of [
      '/api/content/generate',
      '/api/voice/generations',
      '/api/google-video/generate',
      '/api/media/projects/open',
    ]) {
      expect((await post(route, {}, headers)).statusCode).toBe(401)
      expect(
        (await post(route, {}, { ...localHeaders, authorization: `Bearer ${session.token}` }))
          .statusCode,
      ).toBe(401)
    }
    expect(
      (
        await post(
          '/api/companion/workspace',
          {},
          { ...headers, authorization: `Bearer ${localToken}` },
        )
      ).statusCode,
    ).toBe(401)
    expect((await app.inject({ url: '/api/media/workspace', headers })).statusCode).toBe(401)
    expect(workspace.headers['cache-control']).toBe('no-store')
    expect(fetch).not.toHaveBeenCalled()
  })
  it('requires exact extension Origin on every scoped operation, even with a valid session', async () => {
    const { post, headers } = await setup()
    for (const origin of [
      '',
      'https://flow.google.com',
      'http://127.0.0.1:4173',
      extensionOrigin + '/',
    ])
      expect((await post('/api/companion/workspace', {}, { ...headers, origin })).statusCode).toBe(
        401,
      )
    expect(
      (await post('/api/companion/workspace', { url: 'https://evil.test' }, headers)).statusCode,
    ).toBe(422)
  })
  it('provides narrowly scoped preflight without changing existing web API protections', async () => {
    const { app } = await setup()
    const headers = {
      host: '127.0.0.1:3001',
      origin: extensionOrigin,
      'access-control-request-method': 'POST',
      'access-control-request-headers': 'authorization,content-type',
    }
    const result = await app.inject({ method: 'OPTIONS', url: '/api/companion/pair', headers })
    expect(result.statusCode).toBe(204)
    expect(result.headers['access-control-allow-origin']).toBe(extensionOrigin)
    expect(
      (
        await app.inject({
          method: 'OPTIONS',
          url: '/api/companion/pair',
          headers: { ...headers, origin: 'https://evil.test' },
        })
      ).statusCode,
    ).toBe(401)
    expect(
      (
        await app.inject({
          method: 'OPTIONS',
          url: '/api/companion/pair',
          headers: { ...headers, 'access-control-request-headers': 'x-forwarded-host' },
        })
      ).statusCode,
    ).toBe(401)
    expect(
      (await app.inject({ method: 'OPTIONS', url: '/api/media/import', headers })).headers[
        'access-control-allow-origin'
      ],
    ).toBeUndefined()
  })
  it('saves only selected scene prompts with optimistic revision, invalidates readiness, and preserves prompt snapshot on import', async () => {
    const { open, post, headers, origin, upload } = await setup()
    const project = await open()
    const input = {
      origin,
      baseRevision: project.revision,
      promptText: 'Owner video snapshot',
      imagePrompt: 'Owner image snapshot',
    }
    const saved = await post('/api/companion/prompt', input, headers)
    expect(saved.statusCode).toBe(200)
    expect(saved.json().revision).toBe(project.revision + 1)
    expect(saved.json().scenes[1]).toEqual(project.scenes[1])
    expect(
      (await post('/api/companion/prompt', { ...input, promptText: 'stale edit' }, headers))
        .statusCode,
    ).toBe(409)
    expect(
      (await post('/api/companion/prompt', { ...input, ready: true }, headers)).statusCode,
    ).toBe(422)
    expect((await upload(project.revision)).statusCode).toBe(409)
    const imported = await upload(project.revision + 1)
    expect(imported.statusCode).toBe(200)
    expect(imported.json<MediaAsset>()).toMatchObject({
      ...origin,
      promptReference: input.imagePrompt,
      reviewStatus: 'in-review',
      source: 'google-flow',
      model: null,
    })
    const after = await open()
    expect(after.scenes[0]!.ready).toBe(false)
    expect(after.scenes[0]!.status).toBe('media-available')
    expect((await upload(after.revision)).statusCode).toBe(409)
  })
  it('rejects invalid version/scene and missing revision; keeps new versions unassociated', async () => {
    const { open, post, headers, origin, upload, production } = await setup()
    const project = await open()
    expect((await upload(project.revision, { sceneId: 'scene-12' })).statusCode).toBe(422)
    expect((await upload(project.revision, { productionVersion: '50' })).statusCode).toBe(422)
    expect((await upload(project.revision, { baseRevision: '' })).statusCode).toBe(422)
    const invalid = await post(
      '/api/companion/prompt',
      {
        origin: { ...origin, sceneId: 'scene-12' },
        baseRevision: 0,
        promptText: 'wrong',
        imagePrompt: '',
      },
      headers,
    )
    expect(invalid.statusCode).toBe(422)
    await post(`/api/content/productions/${production.id}/save`, {
      baseVersion: 2,
      content: samplePackage,
      status: 'draft',
    })
    const next = await post(
      '/api/companion/open',
      { productionId: production.id, productionVersion: 3 },
      headers,
    )
    expect(
      next
        .json()
        .scenes.every((s: { selectedAssetId: string | null }) => s.selectedAssetId === null),
    ).toBe(true)
  })
})
