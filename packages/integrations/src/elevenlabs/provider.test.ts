import { describe, expect, it, vi } from 'vitest'
import { randomUUID } from 'node:crypto'
import { ElevenLabsProvider } from './provider'
import {
  apiKey,
  jsonResponse,
  mockElevenLabs,
  modelResponse,
  silence,
  voicesResponse,
} from '../../../../tests/fixtures/elevenlabs'
const input = () => ({
  requestId: randomUUID(),
  channelId: 'extraordinary-earth' as const,
  voiceId: 'voice_test',
  modelId: 'eleven_multilingual_v2',
  text: 'A short test.',
  settings: { stability: 0.5 },
  confirmed: true as const,
})
function provider(
  fetcher: typeof fetch = mockElevenLabs,
  options: Partial<ConstructorParameters<typeof ElevenLabsProvider>[0]> = {},
) {
  return new ElevenLabsProvider({
    apiKey,
    readTimeoutMs: 100,
    generationTimeoutMs: 100,
    maxConcurrent: 2,
    fetch: fetcher,
    ...options,
  })
}
describe('ElevenLabs adapter (all responses mocked)', () => {
  it('does not call the provider while reporting configured/unverified status', async () => {
    const fetcher = vi.fn(mockElevenLabs)
    const adapter = provider(fetcher)
    expect((await adapter.getStatus()).status).toBe('unverified')
    expect(await adapter.getUsage()).toBeNull()
    expect(fetcher).not.toHaveBeenCalled()
  })
  it('returns missing configuration without making a request', async () => {
    const fetcher = vi.fn(mockElevenLabs)
    const adapter = provider(fetcher, { apiKey: undefined })
    expect((await adapter.getStatus()).status).toBe('not-configured')
    await expect(adapter.verify()).rejects.toMatchObject({ code: 'NOT_CONFIGURED' })
    expect(fetcher).not.toHaveBeenCalled()
  })
  it('verifies independent read capabilities and strips private provider fields', async () => {
    const adapter = provider()
    const result = await adapter.verify()
    expect(result.state).toBe('connected')
    expect(result.capabilities.synthesis).toBe('unverified')
    expect(result.models).toHaveLength(3)
    expect(result.subscription?.remaining).toBe(960)
    expect(JSON.stringify(result)).not.toMatch(
      /private@example|sensitive|private_upstream_field|open_invoices/,
    )
    expect((await adapter.getUsage())?.units).toBe(40)
  })
  it('preserves accessible voices and models when subscription permission is denied', async () => {
    const adapter = provider((url, options) =>
      String(url).includes('/subscription')
        ? Promise.resolve(
            jsonResponse({ detail: { status: 'missing_permissions', message: apiKey } }, 403),
          )
        : mockElevenLabs(url, options),
    )
    const result = await adapter.verify()
    expect(result.state).toBe('limited')
    expect(result.voices?.voices).toHaveLength(1)
    expect(result.subscription).toBeNull()
    expect(result.errors[0]?.code).toBe('FORBIDDEN')
    expect(JSON.stringify(result)).not.toContain(apiKey)
  })
  it('supports paginated voices and reports unavailable/incomplete pagination honestly', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(
        jsonResponse({ ...voicesResponse, has_more: true, next_page_token: 'next-token' }),
      )
    const adapter = provider(fetcher)
    expect((await adapter.listVoices('page-token')).nextPageToken).toBe('next-token')
    expect(String(fetcher.mock.calls[0]?.[0])).toContain('next_page_token=page-token')
    const invalid = provider(async () => jsonResponse({ ...voicesResponse, has_more: true }))
    await expect(invalid.listVoices()).rejects.toMatchObject({ code: 'UNAVAILABLE' })
  })
  it('uses model capabilities and documented v3/v4 settings, with no invented rates', async () => {
    const models = await provider().listModels()
    expect(models[0]?.creditMultiplier).toBe(1)
    expect(models[1]?.settings).toEqual(['stability'])
    expect(models[1]?.discreteStability).toBe(true)
    expect(models[1]?.creditMultiplier).toBeNull()
    expect(models[2]?.settings).toEqual(['stability', 'similarityBoost'])
    const adapter = provider()
    expect(() =>
      adapter.validateSettings({ ...input(), settings: { speed: 1 } }, models[1]!),
    ).toThrow()
    expect(() =>
      adapter.validateSettings({ ...input(), settings: { stability: 0.2 } }, models[1]!),
    ).toThrow()
  })
  it('sends one official MP3 request with server-side authentication and reads reported cost', async () => {
    const fetcher = vi.fn(mockElevenLabs)
    const result = await provider(fetcher).synthesize(input())
    expect(result.audio.byteLength).toBe(silence.byteLength)
    expect(result.providerReportedCharacterCost).toBe(27)
    expect(fetcher).toHaveBeenCalledTimes(1)
    const [url, options] = fetcher.mock.calls[0]!
    expect(String(url)).toBe(
      'https://api.elevenlabs.io/v1/text-to-speech/voice_test?output_format=mp3_44100_128',
    )
    expect(options?.headers).toMatchObject({ 'xi-api-key': apiKey })
    expect(JSON.parse(String(options?.body))).toMatchObject({ voice_settings: { stability: 0.5 } })
  })
  it('keeps absent provider usage unavailable rather than reporting zero', async () => {
    const adapter = provider(
      async () => new Response(silence, { headers: { 'content-type': 'audio/mpeg' } }),
    )
    expect((await adapter.synthesize(input())).providerReportedCharacterCost).toBeNull()
  })
  it.each([
    [401, 'invalid_api_key', 'AUTHENTICATION'],
    [403, 'missing_permissions', 'FORBIDDEN'],
    [429, 'rate_limit', 'RATE_LIMITED'],
    [401, 'quota_exceeded', 'CREDITS_EXHAUSTED'],
    [402, 'insufficient_credits', 'CREDITS_EXHAUSTED'],
    [500, 'upstream_error', 'UNAVAILABLE'],
    [422, 'validation_error', 'INVALID_INPUT'],
  ] as const)(
    'maps %s %s without exposing provider errors or retrying',
    async (status, upstream, code) => {
      const fetcher = vi.fn(async () =>
        jsonResponse({ detail: { status: upstream, message: `${apiKey} private script` } }, status),
      )
      await expect(provider(fetcher).synthesize(input())).rejects.toMatchObject({
        code,
        retryable: false,
      })
      expect(fetcher).toHaveBeenCalledTimes(1)
      try {
        await provider(fetcher).synthesize(input())
      } catch (cause) {
        expect(String(cause)).not.toContain(apiKey)
        expect(String(cause)).not.toContain('private script')
      }
    },
  )
  it('times out provider reads and releases concurrency without retrying', async () => {
    const fetcher = vi.fn<typeof fetch>(
      (_url, options) =>
        new Promise((_resolve, reject) => {
          options?.signal?.addEventListener('abort', () => reject(new Error('Aborted')))
        }),
    )
    await expect(
      provider(fetcher, { generationTimeoutMs: 20 }).synthesize(input()),
    ).rejects.toMatchObject({ code: 'TIMEOUT' })
    expect(fetcher).toHaveBeenCalledTimes(1)
  })
  it('bounds concurrency and rejects overflow without creating a queue', async () => {
    let release: (() => void) | undefined
    const adapter = provider(
      async () => {
        await new Promise<void>((resolve) => {
          release = resolve
        })
        return jsonResponse(modelResponse)
      },
      { maxConcurrent: 1 },
    )
    const first = adapter.listModels()
    await Promise.resolve()
    await expect(adapter.listModels()).rejects.toMatchObject({ code: 'BUSY' })
    release?.()
    await first
  })
  it('rejects malformed JSON, non-audio responses and empty audio', async () => {
    await expect(
      provider(async () => jsonResponse({ models: [] })).listModels(),
    ).rejects.toMatchObject({ code: 'UNAVAILABLE' })
    await expect(
      provider(async () => jsonResponse({ error: apiKey })).synthesize(input()),
    ).rejects.toMatchObject({ code: 'UNAVAILABLE' })
    await expect(
      provider(
        async () => new Response(new Uint8Array(), { headers: { 'content-type': 'audio/mpeg' } }),
      ).synthesize(input()),
    ).rejects.toMatchObject({ code: 'UNAVAILABLE' })
  })
})
