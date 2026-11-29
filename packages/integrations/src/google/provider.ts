import type { ProviderAdapter } from '../index.js'
import { ProviderError } from '../index.js'
/** Deliberately no HTTP client. Retired Gemini Veo previews must never be dispatched. */
export class DisabledGoogleVideoProvider implements ProviderAdapter {
  readonly id = 'veo'
  readonly capabilities = ['video'] as const
  async getStatus() {
    return {
      id: this.id,
      name: 'Google video API',
      capabilities: [...this.capabilities],
      mode: 'live' as const,
      status: 'unavailable' as const,
      message:
        'Direct API disabled: Gemini Veo previews retired. Assisted Google Flow is available; subscription credits are separate from API billing.',
    }
  }
  async getUsage() {
    return null
  }
  async generate(): Promise<never> {
    throw new ProviderError(
      'UNSUPPORTED',
      'Direct video API is unavailable in P0.6. Use Google Flow assisted import. No paid request was sent.',
    )
  }
  async poll(): Promise<never> {
    return this.generate()
  }
}
