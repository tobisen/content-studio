import { characterCount, estimateCredits, generationInputSchema } from '@content-studio/core'
import type { GenerationRecord, GenerationInput } from '@content-studio/core'
import { ElevenLabsProvider, ProviderError } from '@content-studio/integrations'
import { parseBuffer } from 'music-metadata'
import { VoiceStore } from './store.js'
import type { ServerEnv } from '../env.js'
export class VoiceService {
  private generating = false
  constructor(
    readonly provider: ElevenLabsProvider,
    readonly store: VoiceStore,
    private readonly env: ServerEnv,
    private readonly audit: (record: GenerationRecord) => void,
    private readonly validateOrigin: (input: GenerationInput) => Promise<void> = async () => {},
  ) {}
  async generate(body: unknown): Promise<GenerationRecord> {
    const parsed = generationInputSchema.safeParse(body)
    if (!parsed.success)
      throw new ProviderError(
        'INVALID_INPUT',
        'Check the channel, voice, model, script and settings; explicit confirmation and a UUID request ID are required.',
      )
    const input = parsed.data
    if (characterCount(input.text) > this.env.TTS_MAX_CHARACTERS)
      throw new ProviderError(
        'INVALID_INPUT',
        `Script exceeds the server limit of ${this.env.TTS_MAX_CHARACTERS} characters.`,
      )
    if (!this.provider.configured)
      throw new ProviderError('NOT_CONFIGURED', 'Configure ELEVENLABS_API_KEY on the server.')
    if (!this.env.ELEVENLABS_ENABLE_GENERATION)
      throw new ProviderError(
        'DISABLED',
        'Live generation is disabled. Enable it explicitly in the local server environment before generating.',
      )
    await this.validateOrigin(input)
    const fingerprint = await this.store.fingerprint(input)
    const previous = await this.store.get(input.requestId)
    if (previous) {
      if (!(await this.store.matches(input.requestId, fingerprint)))
        throw new ProviderError(
          'DUPLICATE',
          'This request ID belongs to a different input. No paid request was sent.',
        )
      if (previous.state === 'succeeded') return previous
      throw new ProviderError(
        'DUPLICATE',
        'This request is pending, failed or uncertain. Check history and the provider dashboard; it will not be sent again.',
      )
    }
    if (this.generating)
      throw new ProviderError('BUSY', 'One generation is already running. No request was queued.')
    this.generating = true
    let record: GenerationRecord | undefined
    let paidStarted = false
    try {
      // Preflight is read-only. Validate the currently selected voice/model, including unloaded pages.
      const models = await this.provider.listModels()
      const page = await this.provider.listVoices(undefined, input.voiceId)
      const model = models.find((item) => item.id === input.modelId)
      const voice = page.voices.find((item) => item.id === input.voiceId)
      if (!model || !voice)
        throw new ProviderError(
          'INVALID_INPUT',
          'The selected voice or TTS model is not available to this key.',
        )
      this.provider.validateSettings(input, model)
      await this.store.assertCapacity()
      record = {
        id: input.requestId,
        channelId: input.channelId,
        voiceId: voice.id,
        voiceName: voice.name,
        modelId: model.id,
        characterCount: characterCount(input.text),
        createdAt: new Date().toISOString(),
        state: 'pending',
        errorCode: null,
        estimatedCredits: estimateCredits(input.text, voice, model),
        providerReportedCharacterCost: null,
        durationSeconds: null,
        bytes: 0,
        saved: false,
        productionId: input.productionId,
        productionVersion: input.productionVersion,
      }
      await this.store.reserve(record, fingerprint)
      this.audit(record)
      paidStarted = true
      const result = await this.provider.synthesize(input)
      record.providerReportedCharacterCost = result.providerReportedCharacterCost
      await this.store.writeAudio(record.id, result.audio)
      // Decode frame metadata from the returned file; never estimate from script length.
      const metadata = await parseBuffer(
        result.audio,
        { mimeType: 'audio/mpeg' },
        { duration: true },
      )
      const duration = metadata.format.duration
      if (
        metadata.format.codec?.toLowerCase().includes('mpeg') === false ||
        !duration ||
        !Number.isFinite(duration)
      )
        throw new ProviderError(
          'UNAVAILABLE',
          'The returned audio could not be verified. Check the provider dashboard before another attempt.',
        )
      record = {
        ...record,
        state: 'succeeded',
        durationSeconds: duration,
        bytes: result.audio.byteLength,
      }
      await this.store.update(record)
      this.audit(record)
      return record
    } catch (cause) {
      const safe =
        cause instanceof ProviderError
          ? cause
          : new ProviderError(
              paidStarted ? 'UNKNOWN_OUTCOME' : 'UNAVAILABLE',
              paidStarted
                ? 'Generation may have completed, but the audio could not be saved or verified. Check provider usage before another attempt.'
                : 'Preflight failed. No paid generation was sent.',
            )
      if (record && paidStarted) {
        record = {
          ...record,
          state: [
            'AUTHENTICATION',
            'FORBIDDEN',
            'CREDITS_EXHAUSTED',
            'RATE_LIMITED',
            'INVALID_INPUT',
          ].includes(safe.code)
            ? 'failed'
            : 'unknown',
          errorCode: safe.code,
        }
        try {
          await this.store.update(record)
        } catch {
          /* The pending reservation remains durable and blocks a resend. */
        }
        this.audit(record)
      }
      throw safe
    } finally {
      this.generating = false
    }
  }
}
