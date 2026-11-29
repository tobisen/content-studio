import { describe, it, expect, vi } from 'vitest'
import { OpenAIProvider } from './provider'
import { contentBrief, openaiEnvelope, openaiJson } from '../../../../tests/fixtures/content'
const make = (fetcher: typeof fetch, apiKey: string | undefined = 'private-test-key') =>
  new OpenAIProvider({ apiKey, timeoutMs: 25, fetch: fetcher })
describe('OpenAI provider safety', () => {
  it('makes no call on status and works without credentials', async () => {
    const fetcher = vi.fn()
    const p = make(fetcher, '')
    expect((await p.getStatus()).status).toBe('not-configured')
    await expect(p.verify('gpt-6.1-terra')).rejects.toMatchObject({ code: 'NOT_CONFIGURED' })
    expect(fetcher).not.toHaveBeenCalled()
  })
  it('verifies model access without generating or claiming billing access', async () => {
    const f = vi.fn<typeof fetch>(async () => openaiJson({ id: 'gpt-6.1-terra' }))
    const p = make(f)
    expect((await p.verify('gpt-6.1-terra')).billing).toBe('unavailable')
    expect(String(f.mock.calls[0]?.[0])).toContain('/models/')
    expect((await p.getStatus()).status).toBe('connected')
  })
  it('uses strict Responses JSON schema, store false, token ceiling and server auth', async () => {
    const f = vi.fn<typeof fetch>(async () => openaiJson(openaiEnvelope()))
    const result = await make(f).generate('gpt-6.1-terra', contentBrief, 6000)
    expect(result.content?.scenes).toHaveLength(3)
    expect(result.usage?.outputTokens).toBe(1500)
    const [url, options] = f.mock.calls[0]!
    expect(url).toBe('https://api.openai.com/v1/responses')
    const body = JSON.parse(String(options?.body))
    expect(body).toMatchObject({
      store: false,
      max_output_tokens: 6000,
      service_tier: 'default',
      text: { format: { type: 'json_schema', strict: true } },
    })
    expect(JSON.stringify(body)).not.toContain('private-test-key')
    expect(options?.headers).toMatchObject({ Authorization: 'Bearer private-test-key' })
    expect(f).toHaveBeenCalledTimes(1)
  })
  it.each([
    [401, 'invalid_api_key', 'AUTHENTICATION'],
    [403, 'forbidden', 'FORBIDDEN'],
    [429, 'rate_limit', 'RATE_LIMITED'],
    [429, 'insufficient_quota', 'CREDITS_EXHAUSTED'],
    [500, 'failure', 'UNAVAILABLE'],
  ] as const)('sanitizes HTTP %s with no retry', async (status, code, expected) => {
    const f = vi.fn(async () =>
      openaiJson({ error: { code, message: 'private-test-key secret brief' } }, status),
    )
    await expect(make(f).generate('gpt-6.1-terra', contentBrief, 6000)).rejects.toMatchObject({
      code: expected,
      retryable: false,
    })
    expect(f).toHaveBeenCalledTimes(1)
  })
  it.each([
    { status: 'incomplete' },
    { output: [{ type: 'message', content: [{ type: 'refusal' }] }] },
    {
      output: [
        { type: 'message', content: [{ type: 'output_text', text: '{"unexpected":true}' }] },
      ],
    },
  ])('retains usage for incomplete/refused/invalid output', async (override) => {
    const result = await make(async () => openaiJson(openaiEnvelope(override))).generate(
      'gpt-6.1-terra',
      contentBrief,
      6000,
    )
    expect(result.content).toBeNull()
    expect(result.usage?.inputTokens).toBe(2000)
  })
  it('times out and bounds concurrency without retrying', async () => {
    const f = vi.fn<typeof fetch>(
      (_url, options) =>
        new Promise((_resolve, reject) => {
          options?.signal?.addEventListener('abort', () => reject(new Error('secret upstream')))
        }),
    )
    const p = make(f)
    const first = p.generate('gpt-6.1-terra', contentBrief, 6000)
    await expect(p.verify('gpt-6.1-terra')).rejects.toMatchObject({ code: 'BUSY' })
    await expect(first).rejects.toMatchObject({ code: 'TIMEOUT' })
    expect(f).toHaveBeenCalledTimes(1)
  })
})
