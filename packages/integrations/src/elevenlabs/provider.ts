import { z } from 'zod'
import { ProviderError } from '../index.js'
import {
  generationInputSchema,
  voiceIdSchema,
  modelIdSchema,
  voiceSettingsSchema,
  characterCount,
} from '@content-studio/core'
import type {
  GenerationInput,
  ProviderStatus,
  Subscription,
  TtsModel,
  TtsVoice,
  Verification,
} from '@content-studio/core'
import type { ProviderAdapter, ProviderUsage } from '../index.js'

const rawVoice = z.object({
  voice_id: voiceIdSchema,
  name: z.string().max(300).optional(),
  category: z.string().optional(),
  sharing: z.object({ rate: z.number().nullish() }).nullish(),
})
const rawVoices = z.object({
  voices: z.array(rawVoice).max(500),
  has_more: z.boolean(),
  next_page_token: z.string().max(2048).nullish(),
})
const rawModel = z.object({
  model_id: modelIdSchema,
  name: z.string().max(300).optional(),
  can_do_text_to_speech: z.boolean().optional(),
  can_use_style: z.boolean().optional(),
  can_use_speaker_boost: z.boolean().optional(),
  maximum_text_length_per_request: z.number().int().positive().nullish(),
  model_rates: z
    .object({
      character_cost_multiplier: z.number().nonnegative(),
      cost_discount_multiplier: z.number().nonnegative().default(1),
    })
    .nullish(),
})
const rawSubscription = z.object({
  tier: z.string().max(100),
  character_count: z.number().int().nonnegative(),
  character_limit: z.number().int().nonnegative(),
})
const messages = {
  NOT_CONFIGURED: 'Configure ELEVENLABS_API_KEY on the server. Never enter it in the browser.',
  AUTHENTICATION: 'ElevenLabs rejected the API key. Check its configuration locally.',
  FORBIDDEN: 'The API key does not have permission for this operation.',
  RATE_LIMITED: 'ElevenLabs rate limited this request. No automatic retry was made.',
  CREDITS_EXHAUSTED: 'ElevenLabs reports insufficient credits. Check the provider dashboard.',
  TIMEOUT:
    'ElevenLabs did not complete within the time limit. A generation may have been billed; check history before another attempt.',
  UNAVAILABLE:
    'ElevenLabs is unavailable or returned an invalid response. No automatic retry was made.',
  BUSY: 'The local provider concurrency limit is reached. No request was queued.',
  INVALID_INPUT: 'This voice, model or setting is unavailable or unsupported.',
} as const
function error(code: keyof typeof messages) {
  return new ProviderError(code, messages[code])
}
export interface ElevenLabsOptions {
  apiKey?: string | undefined
  readTimeoutMs: number
  generationTimeoutMs: number
  maxConcurrent: number
  fetch?: typeof globalThis.fetch
}
export class ElevenLabsProvider implements ProviderAdapter {
  readonly id = 'elevenlabs'
  readonly capabilities = ['speech'] as const
  private active = 0
  private lastVerification: Verification | null = null
  private synthesisAccess: Verification['capabilities']['synthesis'] = 'unverified'
  private readonly fetcher: typeof globalThis.fetch
  constructor(private readonly options: ElevenLabsOptions) {
    this.fetcher = options.fetch ?? globalThis.fetch
  }
  get configured() {
    return Boolean(this.options.apiKey)
  }
  async getStatus(): Promise<ProviderStatus> {
    return {
      id: this.id,
      name: 'ElevenLabs',
      capabilities: [...this.capabilities],
      mode: 'live',
      status: !this.configured ? 'not-configured' : (this.lastVerification?.state ?? 'unverified'),
      message: !this.configured
        ? messages.NOT_CONFIGURED
        : this.lastVerification
          ? `Last read-only verification: ${this.lastVerification.state}. Generation permission is checked only on explicit generation.`
          : 'Credentials configured on the server. Verify read-only access in Voice Studio. No paid request has been made.',
    }
  }
  async getUsage(): Promise<ProviderUsage | null> {
    const usage = this.lastVerification?.subscription
    return usage ? { source: 'actual', units: usage.used, unit: 'credits' } : null
  }
  private async request<T>(
    path: string,
    parse: (response: Response) => Promise<T>,
    body?: unknown,
  ): Promise<T> {
    if (!this.options.apiKey) throw error('NOT_CONFIGURED')
    if (this.active >= this.options.maxConcurrent) throw error('BUSY')
    this.active++
    const signal = AbortSignal.timeout(
      body === undefined ? this.options.readTimeoutMs : this.options.generationTimeoutMs,
    )
    try {
      const response = await this.fetcher(`https://api.elevenlabs.io${path}`, {
        method: body === undefined ? 'GET' : 'POST',
        redirect: 'error',
        signal,
        headers: {
          'xi-api-key': this.options.apiKey,
          Accept: body === undefined ? 'application/json' : 'audio/mpeg',
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      })
      if (!response.ok) {
        let status = ''
        try {
          const data = z
            .object({ detail: z.object({ status: z.string() }) })
            .safeParse(
              JSON.parse(new TextDecoder().decode(await this.readBounded(response, 65536))),
            )
          if (data.success) status = data.data.detail.status
        } catch {
          /* Never return upstream errors, which may echo a script or credential. */
        }
        if (
          response.status === 402 ||
          ['quota_exceeded', 'insufficient_credits', 'credit_balance_too_low'].includes(status)
        )
          throw error('CREDITS_EXHAUSTED')
        if (
          status === 'missing_permissions' ||
          status === 'insufficient_permissions' ||
          response.status === 403
        )
          throw error('FORBIDDEN')
        if (response.status === 401) throw error('AUTHENTICATION')
        if (response.status === 429) throw error('RATE_LIMITED')
        if (response.status === 400 || response.status === 404 || response.status === 422)
          throw error('INVALID_INPUT')
        throw error('UNAVAILABLE')
      }
      return await parse(response)
    } catch (cause) {
      if (cause instanceof ProviderError) throw cause
      if (signal.aborted) throw error('TIMEOUT')
      throw error('UNAVAILABLE')
    } finally {
      this.active--
    }
  }
  private async readBounded(response: Response, maximum: number): Promise<Uint8Array> {
    const reader = response.body?.getReader()
    if (!reader) throw error('UNAVAILABLE')
    const parts: Uint8Array[] = []
    let total = 0
    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        total += value.byteLength
        if (total > maximum) {
          await reader.cancel()
          throw error('UNAVAILABLE')
        }
        parts.push(value)
      }
    } finally {
      reader.releaseLock()
    }
    const output = new Uint8Array(total)
    let offset = 0
    for (const part of parts) {
      output.set(part, offset)
      offset += part.byteLength
    }
    return output
  }
  private json(response: Response): Promise<unknown> {
    return this.readBounded(response, 2 * 1024 * 1024).then(
      (bytes) => JSON.parse(new TextDecoder().decode(bytes)) as unknown,
    )
  }
  async listVoices(nextPageToken?: string, voiceId?: string) {
    const query = new URLSearchParams({ page_size: '100', include_total_count: 'false' })
    if (voiceId) query.set('voice_ids', voiceIdSchema.parse(voiceId))
    if (nextPageToken)
      query.set('next_page_token', z.string().min(1).max(2048).parse(nextPageToken))
    return this.request(`/v2/voices?${query}`, async (response) => {
      const data = rawVoices.parse(await this.json(response))
      if (data.has_more && !data.next_page_token) throw error('UNAVAILABLE')
      return {
        voices: data.voices.map((voice): TtsVoice => ({
          id: voice.voice_id,
          name: voice.name ?? voice.voice_id,
          category: voice.category ?? 'unknown',
          customRate:
            voice.category === 'premade' ? false : voice.sharing?.rate != null ? true : null,
        })),
        nextPageToken: data.has_more ? (data.next_page_token ?? null) : null,
      }
    })
  }
  async listModels(): Promise<TtsModel[]> {
    return this.request('/v1/models', async (response) =>
      z
        .array(rawModel)
        .max(500)
        .parse(await this.json(response))
        .filter((model) => model.can_do_text_to_speech)
        .map((model) => {
          const isV3 = model.model_id === 'eleven_v3'
          const isV4 = ['eleven_v4', 'eleven_v4_turbo'].includes(model.model_id)
          const standard =
            /^(eleven_multilingual_v2|eleven_monolingual_v1|eleven_(turbo|flash)_v2(?:_5)?)$/.test(
              model.model_id,
            )
          const settings: TtsModel['settings'] = []
          if (isV3 || isV4 || standard) settings.push('stability')
          if (isV4 || standard) settings.push('similarityBoost')
          if (standard) {
            settings.push('speed')
            if (model.can_use_style) settings.push('style')
            if (model.can_use_speaker_boost) settings.push('speakerBoost')
          }
          return {
            id: model.model_id,
            name: model.name ?? model.model_id,
            maxCharacters: model.maximum_text_length_per_request ?? null,
            settings,
            discreteStability: isV3,
            creditMultiplier: model.model_rates
              ? model.model_rates.character_cost_multiplier *
                model.model_rates.cost_discount_multiplier
              : null,
          }
        }),
    )
  }
  async subscription(): Promise<Subscription> {
    return this.request('/v1/user/subscription', async (response) => {
      const data = rawSubscription.parse(await this.json(response))
      return {
        tier: data.tier,
        used: data.character_count,
        limit: data.character_limit,
        remaining: Math.max(0, data.character_limit - data.character_count),
        fetchedAt: new Date().toISOString(),
        source: 'provider',
        unit: 'credits',
      }
    })
  }
  async verify(): Promise<Verification> {
    if (!this.configured) throw error('NOT_CONFIGURED')
    const result: Verification = {
      state: 'unavailable',
      checkedAt: new Date().toISOString(),
      voices: null,
      models: null,
      subscription: null,
      capabilities: { voices: false, models: false, subscription: false, synthesis: 'unverified' },
      errors: [],
    }
    // Independent permissions: subscription denial must not hide accessible voices/models.
    for (const resource of ['voices', 'models', 'subscription'] as const) {
      try {
        if (resource === 'voices') result.voices = await this.listVoices()
        else if (resource === 'models') result.models = await this.listModels()
        else result.subscription = await this.subscription()
        result.capabilities[resource] = true
      } catch (cause) {
        const safe = cause instanceof ProviderError ? cause : error('UNAVAILABLE')
        result.errors.push({ resource, code: safe.code, message: safe.message })
      }
    }
    result.state =
      result.capabilities.voices && result.capabilities.models
        ? result.capabilities.subscription
          ? 'connected'
          : 'limited'
        : result.capabilities.voices ||
            result.capabilities.models ||
            result.capabilities.subscription
          ? 'limited'
          : 'unavailable'
    this.lastVerification = result
    return result
  }
  validateSettings(input: GenerationInput, model: TtsModel) {
    voiceSettingsSchema.parse(input.settings)
    if (
      Object.keys(input.settings).some(
        (key) => !model.settings.includes(key as keyof typeof input.settings),
      )
    )
      throw error('INVALID_INPUT')
    if (
      model.discreteStability &&
      input.settings.stability !== undefined &&
      ![0, 0.5, 1].includes(input.settings.stability)
    )
      throw error('INVALID_INPUT')
    if (model.maxCharacters !== null && characterCount(input.text) > model.maxCharacters)
      throw error('INVALID_INPUT')
  }
  async synthesize(
    input: GenerationInput,
  ): Promise<{ audio: Uint8Array; providerReportedCharacterCost: number | null }> {
    if (!generationInputSchema.safeParse(input).success) throw error('INVALID_INPUT')
    voiceIdSchema.parse(input.voiceId)
    modelIdSchema.parse(input.modelId)
    voiceSettingsSchema.parse(input.settings)
    const settings = {
      ...(input.settings.stability === undefined ? {} : { stability: input.settings.stability }),
      ...(input.settings.similarityBoost === undefined
        ? {}
        : { similarity_boost: input.settings.similarityBoost }),
      ...(input.settings.style === undefined ? {} : { style: input.settings.style }),
      ...(input.settings.speed === undefined ? {} : { speed: input.settings.speed }),
      ...(input.settings.speakerBoost === undefined
        ? {}
        : { use_speaker_boost: input.settings.speakerBoost }),
    }
    try {
      const result = await this.request(
        `/v1/text-to-speech/${encodeURIComponent(input.voiceId)}?output_format=mp3_44100_128`,
        async (response) => {
          if (!response.headers.get('content-type')?.toLowerCase().includes('audio/mpeg'))
            throw error('UNAVAILABLE')
          const audio = await this.readBounded(response, 10 * 1024 * 1024)
          if (!audio.length) throw error('UNAVAILABLE')
          const header = response.headers.get('character-cost')
          const parsed = header !== null && header.trim() !== '' ? Number(header) : NaN
          return {
            audio,
            providerReportedCharacterCost: Number.isFinite(parsed) && parsed >= 0 ? parsed : null,
          }
        },
        { text: input.text, model_id: input.modelId, voice_settings: settings },
      )
      this.synthesisAccess = 'available'
      if (this.lastVerification) this.lastVerification.capabilities.synthesis = this.synthesisAccess
      return result
    } catch (cause) {
      if (cause instanceof ProviderError && ['FORBIDDEN', 'AUTHENTICATION'].includes(cause.code)) {
        this.synthesisAccess = 'denied'
        if (this.lastVerification)
          this.lastVerification.capabilities.synthesis = this.synthesisAccess
      }
      throw cause
    }
  }
}
