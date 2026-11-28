import { describe, expect, it } from 'vitest'
import { createMockProviders, ProviderError } from './index'
import { providerStatusSchema } from '@content-studio/core'
describe('mock provider registry', () => {
  it('returns valid capabilities and unknown usage without performing network calls', async () => {
    const providers = createMockProviders()
    expect(new Set(providers.map((provider) => provider.id)).size).toBe(providers.length)
    for (const provider of providers) {
      const status = providerStatusSchema.parse(await provider.getStatus())
      expect(status.capabilities).toEqual(provider.capabilities)
      expect(status.mode).toBe('mock')
      expect(await provider.getUsage()).toBeNull()
    }
  })
  it('exposes typed provider errors for future adapters', () => {
    const error = new ProviderError('UNAVAILABLE', 'Provider unavailable', true)
    expect(error).toBeInstanceOf(Error)
    expect(error.code).toBe('UNAVAILABLE')
    expect(error.retryable).toBe(true)
  })
})
