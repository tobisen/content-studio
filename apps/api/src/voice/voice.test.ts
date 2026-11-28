import { afterEach, describe, expect, it, vi } from 'vitest'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { createApp } from '../app'
import { parseEnv } from '../env'
import { ElevenLabsProvider } from '@content-studio/integrations'
import { VoiceStore } from './store'
import {
  apiKey,
  localToken,
  privateScript,
  mockElevenLabs,
  jsonResponse,
} from '../../../../tests/fixtures/elevenlabs'
const applications: ReturnType<typeof createApp>[] = []
const directories: string[] = []
afterEach(async () => {
  vi.restoreAllMocks()
  await Promise.all(applications.splice(0).map((app) => app.close()))
  await Promise.all(directories.splice(0).map((path) => rm(path, { recursive: true, force: true })))
})
const headers = {
  host: '127.0.0.1:3001',
  origin: 'http://127.0.0.1:4173',
  authorization: `Bearer ${localToken}`,
}
const input = () => ({
  requestId: randomUUID(),
  channelId: 'extraordinary-earth',
  voiceId: 'voice_test',
  modelId: 'eleven_multilingual_v2',
  text: privateScript,
  settings: { stability: 0.5 },
  confirmed: true,
})
async function setup(
  options: Record<string, unknown> = {},
  fetcher: typeof fetch = mockElevenLabs,
  directory?: string,
) {
  const path = directory ?? (await mkdtemp(join(tmpdir(), 'content-studio-voice-')))
  if (!directory) directories.push(path)
  const env = parseEnv({
    NODE_ENV: 'test',
    ELEVENLABS_API_KEY: apiKey,
    LOCAL_ACCESS_TOKEN: localToken,
    ELEVENLABS_ENABLE_GENERATION: 'true',
    VOICE_DATA_DIR: path,
    ...options,
  })
  const upstream = vi.fn(fetcher)
  const provider = new ElevenLabsProvider({
    apiKey: env.ELEVENLABS_API_KEY,
    readTimeoutMs: 100,
    generationTimeoutMs: 40,
    maxConcurrent: 2,
    fetch: upstream,
  })
  const app = createApp(env, { provider })
  applications.push(app)
  const paidCalls = () =>
    upstream.mock.calls.filter(([url]) => String(url).includes('/text-to-speech/')).length
  return { app, upstream, path, paidCalls }
}
async function generate(
  app: ReturnType<typeof createApp>,
  payload = input(),
  overrides: Record<string, string> = {},
) {
  return app.inject({
    method: 'POST',
    url: '/api/voice/generations',
    headers: { ...headers, ...overrides },
    payload,
  })
}
describe('protected voice API (mock ElevenLabs only)', () => {
  it('generates, measures, plays/downloads and saves a real MP3 fixture, with durable private history', async () => {
    const { app, path, paidCalls } = await setup()
    const payload = input()
    const audit = vi.spyOn(app.log, 'info')
    const response = await generate(app, payload)
    expect(response.statusCode).toBe(200)
    const record = response.json()
    expect(record).toMatchObject({
      state: 'succeeded',
      characterCount: privateScript.length,
      providerReportedCharacterCost: 27,
      saved: false,
    })
    expect(record.durationSeconds).toBeGreaterThan(0.4)
    const audio = await app.inject({ url: `/api/voice/assets/${record.id}/audio`, headers })
    expect(audio.statusCode).toBe(200)
    expect(audio.headers['content-type']).toContain('audio/mpeg')
    expect(audio.rawPayload.length).toBeGreaterThan(8000)
    const saved = await app.inject({
      method: 'POST',
      url: `/api/voice/assets/${record.id}/save`,
      headers,
      payload: {},
    })
    expect(saved.json().saved).toBe(true)
    const history = await app.inject({
      url: '/api/voice/history?channelId=extraordinary-earth',
      headers,
    })
    expect(history.json().records[0].saved).toBe(true)
    expect(history.headers['cache-control']).toBe('no-store')
    expect(history.body).not.toContain(privateScript)
    expect(history.body).not.toContain(apiKey)
    expect(history.body).not.toContain(localToken)
    expect(history.body).not.toContain('fingerprint')
    for (const file of await readdir(join(path, 'records'))) {
      const text = await readFile(join(path, 'records', file), 'utf8')
      expect(text).not.toContain(privateScript)
      expect(text).not.toContain(apiKey)
      expect(text).not.toContain(localToken)
    }
    expect(paidCalls()).toBe(1)
    const logged = JSON.stringify(audit.mock.calls)
    expect(logged).toContain('voice_generation')
    expect(logged).toContain('providerReportedCharacterCost')
    expect(logged).not.toContain(privateScript)
    expect(logged).not.toContain(apiKey)
    expect(logged).not.toContain(localToken)
  })
  it('replays successful request IDs without spending again and blocks changed payloads or identical content under a new ID', async () => {
    const { app, paidCalls } = await setup()
    const payload = input()
    const first = await generate(app, payload)
    expect(first.statusCode).toBe(200)
    const second = await generate(app, payload)
    expect(second.statusCode).toBe(200)
    expect(second.json().id).toBe(first.json().id)
    expect((await generate(app, { ...payload, text: 'Changed script' })).statusCode).toBe(409)
    const duplicate = await generate(app, { ...payload, requestId: randomUUID() })
    expect(duplicate.json().error.code).toBe('DUPLICATE')
    expect(paidCalls()).toBe(1)
  })
  it('preserves deduplication across process restarts and token rotation', async () => {
    const first = await setup()
    const payload = input()
    expect((await generate(first.app, payload)).statusCode).toBe(200)
    const next = await setup({}, mockElevenLabs, first.path)
    const duplicate = await generate(next.app, { ...payload, requestId: randomUUID() })
    expect(duplicate.json().error.code).toBe('DUPLICATE')
    expect(next.paidCalls()).toBe(0)
    const storeA = new VoiceStore(first.path, 104857600)
    const storeB = new VoiceStore(first.path, 104857600)
    const parsed = {
      ...payload,
      channelId: 'extraordinary-earth' as const,
      confirmed: true as const,
    }
    expect(await storeA.fingerprint(parsed)).toBe(await storeB.fingerprint(parsed))
  })
  it('works without a provider key and keeps generation disabled by default', async () => {
    const missing = await setup({ ELEVENLABS_API_KEY: '', ELEVENLABS_ENABLE_GENERATION: 'false' })
    expect((await missing.app.inject('/api/health')).statusCode).toBe(200)
    expect((await generate(missing.app)).json().error.code).toBe('NOT_CONFIGURED')
    expect(missing.upstream).not.toHaveBeenCalled()
    const disabled = await setup({ ELEVENLABS_ENABLE_GENERATION: 'false' })
    expect((await generate(disabled.app)).json().error.code).toBe('DISABLED')
    expect(disabled.upstream).not.toHaveBeenCalled()
  })
  it.each([
    { confirmed: false },
    { text: '' },
    { text: 'x'.repeat(501) },
    { settings: { stability: 2 } },
    { settings: { secret: apiKey } },
    { voiceId: '../escape' },
    { requestId: 'not-a-uuid' },
    { channelId: 'unknown' },
  ])('rejects invalid input without calling the provider: %j', async (invalid) => {
    const { app, upstream } = await setup()
    const result = await app.inject({
      method: 'POST',
      url: '/api/voice/generations',
      headers,
      payload: { ...input(), ...invalid },
    })
    expect(result.statusCode).toBe(422)
    expect(result.body).not.toContain(apiKey)
    expect(upstream).not.toHaveBeenCalled()
  })
  it('rejects unsupported model controls before paid generation', async () => {
    const { app, paidCalls } = await setup()
    const response = await generate(app, {
      ...input(),
      modelId: 'eleven_v3',
      settings: { stability: 0.2 },
    })
    expect(response.json().error.code).toBe('INVALID_INPUT')
    expect(paidCalls()).toBe(0)
  })
  it.each([
    { authorization: '' },
    { authorization: `Bearer ${apiKey}` },
    { origin: 'https://evil.test' },
    { origin: 'null' },
    { origin: '' },
    { host: 'evil.test:3001' },
    { 'sec-fetch-site': 'cross-site' },
  ])('rejects unauthorized/cross-origin requests: %j', async (overrides) => {
    const { app, upstream } = await setup()
    const response = await generate(app, input(), overrides)
    expect(response.statusCode).toBe(401)
    expect(upstream).not.toHaveBeenCalled()
  })
  it('requires local authorization for history and audio and never exposes it through public endpoints', async () => {
    const { app, upstream } = await setup()
    for (const url of [
      '/api/voice/history?channelId=extraordinary-earth',
      `/api/voice/assets/${randomUUID()}/audio`,
    ])
      expect((await app.inject({ url, headers: { host: headers.host } })).statusCode).toBe(401)
    for (const url of ['/api/health', '/api/integrations', '/api/elevenlabs/config']) {
      const response = await app.inject(url)
      expect(response.body).not.toContain(apiKey)
      expect(response.body).not.toContain(localToken)
      expect(response.headers['access-control-allow-origin']).toBeUndefined()
    }
    expect(upstream).not.toHaveBeenCalled()
  })
  it.each([
    [403, 'missing_permissions', 'FORBIDDEN', 403],
    [429, 'rate_limit', 'RATE_LIMITED', 429],
    [401, 'quota_exceeded', 'CREDITS_EXHAUSTED', 402],
    [500, 'server_error', 'UNAVAILABLE', 502],
  ] as const)(
    'handles provider %s without retries or sensitive response leaks',
    async (status, providerCode, code, expectedStatus) => {
      const { app, paidCalls } = await setup({}, (url, options) =>
        String(url).includes('/text-to-speech/')
          ? Promise.resolve(
              jsonResponse(
                { detail: { status: providerCode, message: `${apiKey} ${privateScript}` } },
                status,
              ),
            )
          : mockElevenLabs(url, options),
      )
      const payload = input()
      const response = await generate(app, payload)
      expect(response.statusCode).toBe(expectedStatus)
      expect(response.json().error.code).toBe(code)
      expect(response.body).not.toContain(apiKey)
      expect(response.body).not.toContain(privateScript)
      expect((await generate(app, payload)).json().error.code).toBe('DUPLICATE')
      expect(paidCalls()).toBe(1)
    },
  )
  it('marks timeout outcomes uncertain and blocks resubmission, including new request IDs', async () => {
    const { app, paidCalls } = await setup({}, (url, options) =>
      String(url).includes('/text-to-speech/')
        ? new Promise((_resolve, reject) => {
            options?.signal?.addEventListener('abort', () => reject(new Error('timeout')))
          })
        : mockElevenLabs(url, options),
    )
    const payload = input()
    const result = await generate(app, payload)
    expect(result.statusCode).toBe(504)
    expect(result.json().error.code).toBe('TIMEOUT')
    const history = (
      await app.inject({ url: '/api/voice/history?channelId=extraordinary-earth', headers })
    ).json()
    expect(history.records[0].state).toBe('unknown')
    expect((await generate(app, { ...payload, requestId: randomUUID() })).json().error.code).toBe(
      'DUPLICATE',
    )
    expect(paidCalls()).toBe(1)
  })
  it('bounds generation concurrency without queuing a second paid call', async () => {
    let release: (() => void) | undefined
    let started: (() => void) | undefined
    const observed = new Promise<void>((resolve) => {
      started = resolve
    })
    const { app, paidCalls } = await setup({}, async (url, options) => {
      if (String(url).includes('/text-to-speech/')) {
        started?.()
        await new Promise<void>((resolve) => {
          release = resolve
        })
      }
      return mockElevenLabs(url, options)
    })
    const first = generate(app)
    await observed
    const other = await generate(app, { ...input(), text: 'A different script.' })
    expect(other.json().error.code).toBe('BUSY')
    release?.()
    expect((await first).statusCode).toBe(200)
    expect(paidCalls()).toBe(1)
  })
  it('retains an uncertain durable attempt if disk storage fails after a paid response', async () => {
    const { app, paidCalls } = await setup()
    vi.spyOn(VoiceStore.prototype, 'writeAudio').mockRejectedValueOnce(
      new Error('Disk full with sensitive details'),
    )
    const payload = input()
    const result = await generate(app, payload)
    expect(result.json().error.code).toBe('UNKNOWN_OUTCOME')
    expect(result.body).not.toContain('sensitive details')
    const history = (
      await app.inject({ url: '/api/voice/history?channelId=extraordinary-earth', headers })
    ).json()
    expect(history.records[0]).toMatchObject({
      state: 'unknown',
      providerReportedCharacterCost: 27,
    })
    expect((await generate(app, { ...payload, requestId: randomUUID() })).json().error.code).toBe(
      'DUPLICATE',
    )
    expect(paidCalls()).toBe(1)
  })
  it('rejects malformed JSON without echoing sensitive input or calling the provider', async () => {
    const { app, upstream } = await setup()
    const result = await app.inject({
      method: 'POST',
      url: '/api/voice/generations',
      headers: { ...headers, 'content-type': 'application/json' },
      payload: '{"text":"private-sentinel"',
    })
    expect(result.statusCode).toBe(422)
    expect(result.body).not.toContain('private-sentinel')
    expect(upstream).not.toHaveBeenCalled()
    const missing = await app.inject('/api/missing?credential=private-sentinel')
    expect(missing.statusCode).toBe(404)
    expect(missing.body).not.toContain('private-sentinel')
  })
  it('checks local storage capacity before paying and rejects malformed history queries', async () => {
    const { app, paidCalls } = await setup({ VOICE_STORAGE_MAX_BYTES: 10485760 })
    expect((await generate(app)).statusCode).toBe(200)
    const full = await generate(app, { ...input(), text: 'Another narration.' })
    expect(full.json().error.code).toBe('STORAGE')
    expect(paidCalls()).toBe(1)
    expect(
      (await app.inject({ url: '/api/voice/history?channelId=other', headers })).statusCode,
    ).toBe(422)
  })
})
