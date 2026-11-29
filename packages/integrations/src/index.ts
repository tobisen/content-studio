import type { Capability, ProviderStatus } from '@content-studio/core'
export type ProviderErrorCode =
  | 'NOT_CONFIGURED'
  | 'UNSUPPORTED'
  | 'RATE_LIMITED'
  | 'UNAVAILABLE'
  | 'AUTHENTICATION'
  | 'FORBIDDEN'
  | 'CREDITS_EXHAUSTED'
  | 'TIMEOUT'
  | 'BUSY'
  | 'INVALID_INPUT'
  | 'DISABLED'
  | 'DUPLICATE'
  | 'UNAUTHORIZED'
  | 'STORAGE'
  | 'UNKNOWN_OUTCOME'
  | 'BUDGET'
  | 'PRICING'
  | 'CONFLICT'
export class ProviderError extends Error {
  constructor(
    public readonly code: ProviderErrorCode,
    message: string,
    public readonly retryable = false,
  ) {
    super(message)
    this.name = 'ProviderError'
  }
}
export interface ProviderUsage {
  source: 'mock' | 'actual'
  units: number
  unit: string
}
export interface ProviderAdapter {
  readonly id: string
  readonly capabilities: readonly Capability[]
  getStatus(): Promise<ProviderStatus>
  getUsage(): Promise<ProviderUsage | null>
}
export interface SpeechProvider extends ProviderAdapter {
  synthesize(
    input: { text: string; voiceId: string },
    signal: AbortSignal,
  ): Promise<{ audio: Uint8Array; mimeType: string }>
}
export class MockProvider implements ProviderAdapter {
  constructor(
    public readonly id: string,
    private readonly name: string,
    public readonly capabilities: readonly Capability[],
  ) {}
  async getStatus(): Promise<ProviderStatus> {
    return {
      id: this.id,
      name: this.name,
      capabilities: [...this.capabilities],
      status: 'not-configured',
      mode: 'mock',
      message: 'Not connected. Live access is unavailable in the foundation milestone.',
    }
  }
  async getUsage(): Promise<null> {
    return null
  }
}
/** Status adapters only. No live SDKs, credentials or generation are loaded. */
export function createMockProviders(): ProviderAdapter[] {
  return [
    new MockProvider('elevenlabs', 'ElevenLabs', ['speech']),
    new MockProvider('openai', 'OpenAI', ['scripts']),
    new MockProvider('veo', 'Google Veo / Flow', ['video']),
    new MockProvider('youtube', 'YouTube', ['publishing', 'analytics']),
    new MockProvider('instagram', 'Instagram', ['publishing', 'analytics']),
    new MockProvider('vidiq', 'vidIQ', ['research']),
    new MockProvider('ffmpeg', 'FFmpeg', ['rendering']),
  ]
}

export * from './elevenlabs/provider.js'

export * from './openai/provider.js'

export * from './google/provider.js'
