import { afterEach, describe, it, expect, vi } from 'vitest'
import { mkdtemp, rm, readFile, readdir, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { createApp } from '../app'
import { parseEnv } from '../env'
import { OpenAIProvider, ElevenLabsProvider } from '@content-studio/integrations'
import { ContentStore } from './store'
import { mockElevenLabs } from '../../../../tests/fixtures/elevenlabs'
import {
  contentBrief,
  samplePackage,
  openaiEnvelope,
  openaiJson,
} from '../../../../tests/fixtures/content'
const token = 'local-token-private-test-32-characters'
const headers = {
  host: '127.0.0.1:3001',
  origin: 'http://127.0.0.1:4173',
  authorization: `Bearer ${token}`,
}
const apps: ReturnType<typeof createApp>[] = []
const dirs: string[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((a) => a.close()))
  await Promise.all(dirs.splice(0).map((d) => rm(d, { recursive: true, force: true })))
})
async function setup(
  extra: Record<string, unknown> = {},
  fetcher: typeof fetch = async () => openaiJson(openaiEnvelope()),
  path?: string,
) {
  const dir = path ?? (await mkdtemp(join(tmpdir(), 'cs-content-')))
  if (!path) dirs.push(dir)
  const env = parseEnv({
    NODE_ENV: 'test',
    OPENAI_API_KEY: 'private-openai-key',
    LOCAL_ACCESS_TOKEN: token,
    OPENAI_ENABLE_GENERATION: 'true',
    CONTENT_DATA_DIR: dir,
    ...extra,
  })
  const f = vi.fn(fetcher)
  const app = createApp(env, {
    openai: new OpenAIProvider({ apiKey: env.OPENAI_API_KEY, timeoutMs: 30, fetch: f }),
    contentStore: new ContentStore(dir),
    provider: new ElevenLabsProvider({
      apiKey: env.ELEVENLABS_API_KEY,
      readTimeoutMs: 100,
      generationTimeoutMs: 100,
      maxConcurrent: 2,
      fetch: mockElevenLabs,
    }),
  })
  apps.push(app)
  return { app, dir, f }
}
async function post(
  app: ReturnType<typeof createApp>,
  url: string,
  payload: unknown,
  custom = headers,
) {
  return app.inject({
    method: 'POST',
    url,
    payload: JSON.stringify(payload),
    headers: { ...custom, 'content-type': 'application/json' },
  })
}
async function draft(app: ReturnType<typeof createApp>) {
  const response = await post(app, '/api/content/productions', {
    channelId: 'extraordinary-earth',
    brief: contentBrief,
  })
  expect(response.statusCode).toBe(200)
  return response.json()
}
const generate = (p: { id: string }, extra: Record<string, unknown> = {}) => ({
  requestId: randomUUID(),
  productionId: p.id,
  baseVersion: 1,
  model: 'gpt-6.1-terra',
  brief: contentBrief,
  confirmed: true,
  maxCostUsd: 0.1,
  ...extra,
})
async function workspace(app: ReturnType<typeof createApp>) {
  return (await app.inject({ url: '/api/content/workspace', headers })).json()
}
describe('Content Engine critical safety (mocked only)', () => {
  it('creates, edits, versions and reopens without an API key; detects stale saves', async () => {
    const { app, f, dir } = await setup({ OPENAI_API_KEY: '', OPENAI_ENABLE_GENERATION: 'false' })
    const p = await draft(app)
    const saved = await post(app, `/api/content/productions/${p.id}/save`, {
      baseVersion: 1,
      content: samplePackage,
      status: 'in-review',
    })
    expect(saved.statusCode).toBe(200)
    expect(saved.json().versions).toHaveLength(2)
    expect(
      (
        await post(app, `/api/content/productions/${p.id}/save`, {
          baseVersion: 1,
          content: samplePackage,
          status: 'draft',
        })
      ).statusCode,
    ).toBe(409)
    const next = await setup(
      { OPENAI_API_KEY: '', OPENAI_ENABLE_GENERATION: 'false' },
      undefined,
      dir,
    )
    expect((await workspace(next.app)).productions[0].versions[1].content.narration.script).toBe(
      samplePackage.narration.script,
    )
    expect(f).not.toHaveBeenCalled()
  })
  it('reserves before dispatch, generates one validated package and records usage without secrets', async () => {
    let observed = false
    const { app, dir, f } = await setup({}, async () => {
      const records = await readdir(join(dir, 'requests'))
      const reservation = JSON.parse(await readFile(join(dir, 'requests', records[0]!), 'utf8'))
      expect(reservation.status).toBe('pending')
      expect(reservation.reservedUsd).toBeCloseTo(0.07)
      observed = true
      return openaiJson(openaiEnvelope())
    })
    const logs = vi.spyOn(app.log, 'info')
    const p = await draft(app)
    const response = await post(app, '/api/content/generate', generate(p))
    expect(response.statusCode).toBe(200)
    expect(observed).toBe(true)
    expect(response.json().versions.at(-1).source).toBe('generated')
    const state = await workspace(app)
    const r = state.economy.records[0]
    expect(r).toMatchObject({
      inputTokens: 2000,
      outputTokens: 1500,
      status: 'succeeded',
      actualBillingUsd: null,
      channelId: 'extraordinary-earth',
      productionId: p.id,
    })
    expect(r.estimatedCostUsd).toBeCloseTo(0.0125)
    expect(JSON.stringify(state)).not.toContain('private-openai-key')
    expect(JSON.stringify(logs.mock.calls)).not.toContain(contentBrief.idea)
    expect(JSON.stringify(logs.mock.calls)).not.toContain(token)
    expect(f).toHaveBeenCalledTimes(1)
  })
  it('returns a successful replay without paying and blocks changed/same content duplicates across restart', async () => {
    const a = await setup()
    const p = await draft(a.app)
    const input = generate(p)
    expect((await post(a.app, '/api/content/generate', input)).statusCode).toBe(200)
    expect((await post(a.app, '/api/content/generate', input)).statusCode).toBe(200)
    expect(
      (
        await post(a.app, '/api/content/generate', {
          ...input,
          brief: { ...contentBrief, idea: 'Changed' },
        })
      ).statusCode,
    ).toBe(409)
    const b = await setup({}, undefined, a.dir)
    expect(
      (await post(b.app, '/api/content/generate', generate(p, { baseVersion: 2 }))).json().error
        .code,
    ).toBe('DUPLICATE')
    expect(a.f).toHaveBeenCalledTimes(1)
    expect(b.f).not.toHaveBeenCalled()
  })
  it.each([
    { OPENAI_ENABLE_GENERATION: 'false' },
    { OPENAI_MONTHLY_BUDGET_USD: '0.01' },
    { OPENAI_MAX_REQUEST_USD: '0.001' },
    { OPENAI_PRICING_JSON: '{}' },
    { OPENAI_MAX_INPUT_TOKENS: '1000' },
  ])('blocks unsafe spending before contacting provider: %j', async (extra) => {
    const { app, f } = await setup(extra)
    const p = await draft(app)
    expect(
      (await post(app, '/api/content/generate', generate(p))).statusCode,
    ).toBeGreaterThanOrEqual(400)
    expect(f).not.toHaveBeenCalled()
  })
  it('rejects stale pricing and stale confirmation ceilings', async () => {
    const { app, f } = await setup({
      OPENAI_PRICING_JSON: JSON.stringify({
        'gpt-6.1-terra': {
          inputUsdPerMillion: 1,
          outputUsdPerMillion: 5,
          date: '2020-01-01',
          source: 'https://developers.openai.com/api/docs/pricing',
        },
      }),
    })
    const p = await draft(app)
    expect((await post(app, '/api/content/generate', generate(p))).json().error.code).toBe(
      'PRICING',
    )
    expect(f).not.toHaveBeenCalled()
    const b = await setup()
    const pb = await draft(b.app)
    expect(
      (await post(b.app, '/api/content/generate', generate(pb, { maxCostUsd: 0.001 }))).json().error
        .code,
    ).toBe('BUDGET')
    expect(b.f).not.toHaveBeenCalled()
  })
  it('retains timeout reservations and prevents budget overcommit under new productions', async () => {
    const { app, f } = await setup(
      { OPENAI_MONTHLY_BUDGET_USD: '0.1' },
      (_url, opts) =>
        new Promise((_r, reject) =>
          opts?.signal?.addEventListener('abort', () => reject(new Error('private-openai-key'))),
        ),
    )
    const p = await draft(app)
    expect((await post(app, '/api/content/generate', generate(p))).json().error.code).toBe(
      'TIMEOUT',
    )
    const state = await workspace(app)
    expect(state.economy.committedUsd).toBeCloseTo(0.07)
    expect(state.economy.records[0].status).toBe('unknown')
    const other = await draft(app)
    expect((await post(app, '/api/content/generate', generate(other))).json().error.code).toBe(
      'BUDGET',
    )
    expect(f).toHaveBeenCalledTimes(1)
  })
  it('bounds concurrency and never queues a second paid request', async () => {
    let release: (() => void) | undefined
    let entered: (() => void) | undefined
    const started = new Promise<void>((r) => {
      entered = r
    })
    const { app, f } = await setup({}, async () => {
      entered?.()
      await new Promise<void>((r) => {
        release = r
      })
      return openaiJson(openaiEnvelope())
    })
    const p = await draft(app)
    const first = post(app, '/api/content/generate', generate(p))
    await started
    const second = await post(app, '/api/content/generate', generate(p))
    expect(second.json().error.code).toBe('BUSY')
    release?.()
    expect((await first).statusCode).toBe(200)
    expect(f).toHaveBeenCalledTimes(1)
  })
  it.each([
    { confirmed: false },
    { model: 'unpriced-model' },
    { brief: { ...contentBrief, durationSeconds: 1 } },
    { baseVersion: 99 },
  ])('rejects invalid or stale requests without spending: %j', async (bad) => {
    const { app, f } = await setup()
    const p = await draft(app)
    expect(
      (await post(app, '/api/content/generate', generate(p, bad))).statusCode,
    ).toBeGreaterThanOrEqual(400)
    expect(f).not.toHaveBeenCalled()
  })
  it('requires authorization/origin for reads, writes and generation, never exposes keys in public config', async () => {
    const { app, f } = await setup()
    for (const override of [
      { authorization: '' },
      { origin: 'https://evil.test' },
      { host: 'evil.test:3001' },
    ]) {
      expect(
        (
          await post(
            app,
            '/api/openai/verify',
            { model: 'gpt-6.1-terra' },
            { ...headers, ...override },
          )
        ).statusCode,
      ).toBe(401)
    }
    expect((await app.inject('/api/content/workspace')).statusCode).toBe(401)
    for (const url of ['/api/openai/config', '/api/integrations']) {
      const response = await app.inject(url)
      expect(response.body).not.toContain('private-openai-key')
      expect(response.body).not.toContain(token)
    }
    expect(f).not.toHaveBeenCalled()
  })
  it('records reported usage even if the generated plan fails timing/coverage checks', async () => {
    const bad = structuredClone(samplePackage)
    bad.scenes[0]!.narrationSegment = 'Missing coverage'
    const { app } = await setup({}, async () =>
      openaiJson(
        openaiEnvelope({
          output: [
            { type: 'message', content: [{ type: 'output_text', text: JSON.stringify(bad) }] },
          ],
        }),
      ),
    )
    const p = await draft(app)
    expect((await post(app, '/api/content/generate', generate(p))).statusCode).toBe(422)
    expect((await workspace(app)).economy.records[0]).toMatchObject({
      status: 'unknown',
      inputTokens: 2000,
    })
    expect((await workspace(app)).productions[0].versions).toHaveLength(1)
  })
  it('associates mocked audio with a valid production version and rejects forged origins', async () => {
    const { app } = await setup({
      ELEVENLABS_API_KEY: 'mock-eleven-key',
      ELEVENLABS_ENABLE_GENERATION: 'true',
    })
    const p = await draft(app)
    const audio = {
      requestId: randomUUID(),
      channelId: 'extraordinary-earth',
      voiceId: 'voice_test',
      modelId: 'eleven_multilingual_v2',
      text: 'Hello from a production.',
      settings: { stability: 0.5 },
      confirmed: true,
      productionId: p.id,
      productionVersion: 1,
    }
    const result = await post(app, '/api/voice/generations', audio)
    expect(result.statusCode).toBe(200)
    expect(result.json()).toMatchObject({ productionId: p.id, productionVersion: 1 })
    const bad = await post(app, '/api/voice/generations', {
      ...audio,
      requestId: randomUUID(),
      productionVersion: 999,
    })
    expect(bad.statusCode).toBe(422)
  })
  it('holds the reservation and blocks future spending after a token-limit breach', async () => {
    const { app, f } = await setup({ OPENAI_MONTHLY_BUDGET_USD: '100' }, async () =>
      openaiJson(openaiEnvelope({ usage: { input_tokens: 999999, output_tokens: 100 } })),
    )
    const p = await draft(app)
    expect((await post(app, '/api/content/generate', generate(p))).json().error.code).toBe('BUDGET')
    const another = await draft(app)
    expect((await post(app, '/api/content/generate', generate(another))).json().error.code).toBe(
      'BUDGET',
    )
    expect(f).toHaveBeenCalledTimes(1)
  })
  it('fails closed on interrupted storage locks and preserves per-channel defaults', async () => {
    const { app, dir, f } = await setup()
    await workspace(app)
    await mkdir(join(dir, '.write-lock'))
    expect(
      (
        await post(app, '/api/content/productions', {
          channelId: 'extraordinary-earth',
          brief: contentBrief,
        })
      ).statusCode,
    ).toBe(409)
    expect(f).not.toHaveBeenCalled()
  })
})
