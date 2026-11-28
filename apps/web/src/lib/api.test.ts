import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from './api'
afterEach(() => vi.unstubAllGlobals())
describe('frontend API boundary', () => {
  it('validates response payloads before using them', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ status: 'invalid' }))),
    )
    await expect(api.health()).rejects.toThrow()
  })
  it('reports failed HTTP responses and disables browser HTTP caching', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('', { status: 503 }))
    vi.stubGlobal('fetch', fetchMock)
    await expect(api.health()).rejects.toThrow('local API is unavailable')
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/health',
      expect.objectContaining({ cache: 'no-store', signal: expect.any(AbortSignal) }),
    )
  })
})
