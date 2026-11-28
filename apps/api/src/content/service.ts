import { randomUUID } from 'node:crypto'
import {
  briefSchema,
  packageSchema,
  productionSchema,
  blankPackage,
  alignmentWarnings,
  contentGenerationSchema,
  initialChannelProfiles,
  standardChannelDefaults,
} from '@content-studio/core'
import type { Production, ContentBrief, ProductionPackage } from '@content-studio/core'
import { OpenAIProvider, ProviderError } from '@content-studio/integrations'
import type { ServerEnv } from '../env.js'
import { ContentStore } from './store.js'
import type { Receipt } from './store.js'
const money = (value: number) => Math.ceil(value * 1e6) / 1e6
export class ContentService {
  constructor(
    readonly store: ContentStore,
    readonly provider: OpenAIProvider,
    readonly env: ServerEnv,
    private audit: (value: unknown) => void = () => {},
  ) {}
  async defaults(channelId: string) {
    return (
      (await this.store.profiles())[channelId] ??
      initialChannelProfiles[channelId] ??
      standardChannelDefaults
    )
  }
  async require(id: string) {
    const production = await this.store.get(id)
    if (!production) throw new ProviderError('INVALID_INPUT', 'This production does not exist.')
    return production
  }
  async create(channelId: string, brief: ContentBrief) {
    return this.store.exclusive(async () => {
      await this.store.capacity()
      const now = new Date().toISOString()
      const p: Production = {
        id: randomUUID(),
        channelId,
        status: 'draft',
        createdAt: now,
        updatedAt: now,
        brief: briefSchema.parse(brief),
        versions: [{ version: 1, createdAt: now, source: 'manual', content: blankPackage(brief) }],
      }
      await this.store.put('productions', p.id, p, true)
      return p
    })
  }
  async save(
    id: string,
    baseVersion: number,
    content: ProductionPackage,
    status: Production['status'],
    brief?: ContentBrief,
  ) {
    return this.store.exclusive(async () => {
      const p = await this.require(id)
      if (p.versions.at(-1)!.version !== baseVersion)
        throw new ProviderError(
          'CONFLICT',
          'This production changed. Reopen it before saving; your editor has not been overwritten.',
        )
      await this.store.capacity()
      return this.append(
        { ...p, brief: brief ?? p.brief },
        packageSchema.parse(content),
        'edited',
        status,
      )
    })
  }
  private async append(
    p: Production,
    content: ProductionPackage,
    source: 'generated' | 'edited',
    status: Production['status'] = 'draft',
  ) {
    const now = new Date().toISOString()
    const result = productionSchema.parse({
      ...p,
      status,
      updatedAt: now,
      versions: [
        ...p.versions,
        { version: p.versions.at(-1)!.version + 1, createdAt: now, source, content },
      ],
    })
    await this.store.put('productions', p.id, result)
    return result
  }
  quote(model: string, brief: ContentBrief) {
    if (!this.env.OPENAI_MODELS.includes(model))
      throw new ProviderError('UNSUPPORTED', 'Select a configured model.')
    const pricing = this.env.OPENAI_PRICING_JSON[model]
    const age = pricing ? Date.now() - Date.parse(pricing.date) : NaN
    if (
      !pricing ||
      !Number.isFinite(age) ||
      age < -86400000 ||
      age > 90 * 86400000 ||
      new URL(pricing.source).protocol !== 'https:' ||
      !['openai.com', 'developers.openai.com'].includes(new URL(pricing.source).hostname)
    )
      throw new ProviderError(
        'PRICING',
        'Current documented pricing is unavailable. Generation is blocked; configure model pricing before spending.',
      )
    const inputBound =
      Buffer.byteLength(
        JSON.stringify(this.provider.body(model, brief, this.env.OPENAI_MAX_OUTPUT_TOKENS)),
        'utf8',
      ) + 4096
    if (inputBound > this.env.OPENAI_MAX_INPUT_TOKENS)
      throw new ProviderError(
        'INVALID_INPUT',
        'The complete prompt/schema exceeds the conservative input-token limit. Shorten the brief or explicitly configure a higher limit.',
      )
    const reservationUsd = money(
      (this.env.OPENAI_MAX_INPUT_TOKENS *
        pricing.inputUsdPerMillion *
        pricing.inputReservationMultiplier +
        this.env.OPENAI_MAX_OUTPUT_TOKENS * pricing.outputUsdPerMillion) /
        1e6,
    )
    if (reservationUsd > this.env.OPENAI_MAX_REQUEST_USD)
      throw new ProviderError(
        'BUDGET',
        'The maximum request reservation exceeds the configured per-request USD limit.',
      )
    return {
      model,
      pricing,
      inputTokenUpperBound: inputBound,
      maxInputTokens: this.env.OPENAI_MAX_INPUT_TOKENS,
      maxOutputTokens: this.env.OPENAI_MAX_OUTPUT_TOKENS,
      reservationUsd,
    }
  }
  async economy() {
    const records = (await this.store.receipts()).map(({ fingerprint: _, ...record }) => {
      void _
      return record
    })
    const period = new Date().toISOString().slice(0, 7)
    const committedUsd = money(
      records
        .filter((r) => r.period === period)
        .reduce((sum, r) => sum + (r.estimatedCostUsd ?? r.reservedUsd), 0),
    )
    return {
      period,
      budgetUsd: this.env.OPENAI_MONTHLY_BUDGET_USD,
      committedUsd,
      remainingUsd: Math.max(0, this.env.OPENAI_MONTHLY_BUDGET_USD - committedUsd),
      actualBillingUsd: null,
      records,
    }
  }
  async generate(body: unknown) {
    const input = contentGenerationSchema.parse(body)
    return this.store.exclusive(async () => {
      const p = await this.require(input.productionId)
      const fingerprint = await this.store.fingerprint({
        productionId: p.id,
        model: input.model,
        brief: input.brief,
      })
      const receipts = await this.store.receipts()
      const old = receipts.find((r) => r.id === input.requestId)
      if (old) {
        if (old.fingerprint === fingerprint && old.status === 'succeeded') return p
        throw new ProviderError(
          'DUPLICATE',
          'This request ID was already submitted. No paid retry was made.',
        )
      }
      if (receipts.some((r) => r.fingerprint === fingerprint))
        throw new ProviderError(
          'DUPLICATE',
          'This production brief/model was already submitted, possibly with an uncertain outcome. Check Economy and provider usage before another take.',
        )
      if (p.versions.at(-1)!.version !== input.baseVersion)
        throw new ProviderError(
          'CONFLICT',
          'The production changed since confirmation. Reopen it before generation.',
        )
      if (!this.env.OPENAI_ENABLE_GENERATION)
        throw new ProviderError(
          'DISABLED',
          'OpenAI generation is disabled in the local server environment.',
        )
      if (!this.provider.configured)
        throw new ProviderError('NOT_CONFIGURED', 'Configure OPENAI_API_KEY on the server.')
      if (
        receipts.some(
          (r) => r.period === new Date().toISOString().slice(0, 7) && r.errorCode === 'BUDGET',
        )
      )
        throw new ProviderError(
          'BUDGET',
          'A previous token-limit breach requires owner review before further generation.',
        )
      const quote = this.quote(input.model, input.brief)
      if (quote.reservationUsd > input.maxCostUsd)
        throw new ProviderError(
          'BUDGET',
          'Pricing/limits changed since confirmation. Review a fresh quote.',
        )
      const economy = await this.economy()
      if (economy.committedUsd + quote.reservationUsd > economy.budgetUsd + 1e-9)
        throw new ProviderError(
          'BUDGET',
          'The local monthly OpenAI budget has insufficient room for this reservation.',
        )
      await this.store.capacity()
      let record: Receipt = {
        id: input.requestId,
        provider: 'openai',
        productionId: p.id,
        channelId: p.channelId,
        model: input.model,
        timestamp: new Date().toISOString(),
        period: economy.period,
        status: 'pending',
        reservedUsd: quote.reservationUsd,
        estimatedCostUsd: null,
        inputTokens: null,
        outputTokens: null,
        actualBillingUsd: null,
        errorCode: null,
        pricing: quote.pricing,
        fingerprint,
      }
      await this.store.put('requests', record.id, record, true)
      this.audit({ ...record, fingerprint: undefined })
      try {
        const result = await this.provider.generate(input.model, input.brief, quote.maxOutputTokens)
        if (result.usage) {
          record.inputTokens = result.usage.inputTokens
          record.outputTokens = result.usage.outputTokens
          if (result.validModel)
            record.estimatedCostUsd = money(
              (record.inputTokens *
                quote.pricing.inputUsdPerMillion *
                quote.pricing.inputReservationMultiplier +
                record.outputTokens * quote.pricing.outputUsdPerMillion) /
                1e6,
            )
        }
        if (
          !result.validModel ||
          (record.inputTokens ?? 0) > quote.maxInputTokens ||
          (record.outputTokens ?? 0) > quote.maxOutputTokens
        )
          throw new ProviderError(
            'BUDGET',
            'A model/token-limit mismatch prevents reliable budget reconciliation. This attempt is reserved; owner review is required before further generation.',
          )
        if (
          !result.validModel ||
          !result.content ||
          result.outcome !== 'completed' ||
          (record.inputTokens ?? 0) > quote.maxInputTokens ||
          (record.outputTokens ?? 0) > quote.maxOutputTokens
        )
          throw new ProviderError(
            'UNKNOWN_OUTCOME',
            'The model response was refused, incomplete, invalid or outside the reserved limits. Usage may have been charged. No automatic retry was made.',
          )
        if (
          alignmentWarnings(result.content, input.brief.durationSeconds).length ||
          Object.values(result.content.concept).some((value) => !value.trim()) ||
          result.content.scenes.some(
            (scene) =>
              !scene.visualDescription.trim() ||
              !scene.videoPrompt.trim() ||
              !scene.imagePrompt.trim(),
          ) ||
          !result.content.quality.checks.length
        )
          throw new ProviderError(
            'INVALID_INPUT',
            'The generated narration/storyboard failed timing or coverage checks. The paid attempt is recorded; no retry was made.',
          )
        const updated = await this.append({ ...p, brief: input.brief }, result.content, 'generated')
        record = { ...record, status: 'succeeded' }
        await this.store.put('requests', record.id, record)
        this.audit({ ...record, fingerprint: undefined })
        return updated
      } catch (cause) {
        const safe =
          cause instanceof ProviderError
            ? cause
            : new ProviderError(
                'UNKNOWN_OUTCOME',
                'Generation or local saving failed. The reservation is retained; check Economy before another attempt.',
              )
        record = { ...record, status: 'unknown', errorCode: safe.code }
        try {
          await this.store.put('requests', record.id, record)
        } catch {
          /* Pending reservation blocks spending and repeats after a storage failure. */
        }
        this.audit({ ...record, fingerprint: undefined })
        throw safe
      }
    })
  }
}
