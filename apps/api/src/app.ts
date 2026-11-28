import Fastify, { LogController } from 'fastify'
import { z } from 'zod'
import { resolve } from 'node:path'
import {
  channels,
  channelsResponseSchema,
  healthSchema,
  integrationsSchema,
  voiceConfigSchema,
} from '@content-studio/core'
import {
  createMockProviders,
  ElevenLabsProvider,
  ProviderError,
} from '@content-studio/integrations'
import type { ServerEnv } from './env.js'
import { VoiceStore } from './voice/store.js'
import { VoiceService } from './voice/service.js'
import { registerVoiceRoutes } from './voice/routes.js'
import { ContentStore } from './content/store.js'
import { ContentService } from './content/service.js'
import { registerContentRoutes } from './content/routes.js'
import { OpenAIProvider } from '@content-studio/integrations'
export function createApp(
  env: ServerEnv,
  dependencies: {
    provider?: ElevenLabsProvider
    store?: VoiceStore
    openai?: OpenAIProvider
    contentStore?: ContentStore
  } = {},
) {
  const app = Fastify({
    logger:
      env.NODE_ENV === 'test'
        ? false
        : {
            level: env.LOG_LEVEL,
            redact: ['req.headers.authorization', 'req.headers.xi-api-key', 'req.body'],
          },
    logController: new LogController({ disableRequestLogging: true }),
    bodyLimit: 1048576,
  })
  const provider =
    dependencies.provider ??
    new ElevenLabsProvider({
      apiKey: env.ELEVENLABS_API_KEY,
      readTimeoutMs: env.ELEVENLABS_READ_TIMEOUT_MS,
      generationTimeoutMs: env.ELEVENLABS_GENERATION_TIMEOUT_MS,
      maxConcurrent: env.ELEVENLABS_MAX_CONCURRENT,
    })
  const store =
    dependencies.store ?? new VoiceStore(resolve(env.VOICE_DATA_DIR), env.VOICE_STORAGE_MAX_BYTES)
  const openai =
    dependencies.openai ??
    new OpenAIProvider({ apiKey: env.OPENAI_API_KEY, timeoutMs: env.OPENAI_TIMEOUT_MS })
  const content = new ContentService(
    dependencies.contentStore ?? new ContentStore(resolve(env.CONTENT_DATA_DIR)),
    openai,
    env,
    (value) => app.log.info({ event: 'openai_usage', usage: value }, 'OpenAI usage'),
  )
  const service = new VoiceService(
    provider,
    store,
    env,
    (record) => {
      app.log.info(
        {
          event: 'voice_generation',
          id: record.id,
          channelId: record.channelId,
          modelId: record.modelId,
          characterCount: record.characterCount,
          timestamp: record.createdAt,
          state: record.state,
          errorCode: record.errorCode,
          providerReportedCharacterCost: record.providerReportedCharacterCost,
        },
        'Voice generation audit',
      )
    },
    async (input) => {
      if (input.productionId) {
        const production = await content.require(input.productionId)
        if (
          production.channelId !== input.channelId ||
          !production.versions.some((v) => v.version === input.productionVersion)
        )
          throw new ProviderError(
            'INVALID_INPUT',
            'Audio origin does not match this production/channel/version.',
          )
      }
    },
  )
  app.addHook('onSend', async (_request, reply) => {
    reply
      .header('Cache-Control', 'no-store')
      .header('X-Content-Type-Options', 'nosniff')
      .header('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'")
  })
  app.setErrorHandler((cause, _request, reply) => {
    const frameworkError = z.object({ statusCode: z.number() }).safeParse(cause)
    const safe =
      cause instanceof ProviderError
        ? cause
        : cause instanceof z.ZodError ||
            (frameworkError.success && [400, 413, 415].includes(frameworkError.data.statusCode))
          ? new ProviderError('INVALID_INPUT', 'The supplied parameters are invalid.')
          : new ProviderError(
              'UNAVAILABLE',
              'The local operation failed. Check local configuration and history.',
            )
    const statuses: Partial<Record<ProviderError['code'], number>> = {
      INVALID_INPUT: 422,
      UNAUTHORIZED: 401,
      NOT_CONFIGURED: 503,
      DISABLED: 403,
      AUTHENTICATION: 502,
      FORBIDDEN: 403,
      CREDITS_EXHAUSTED: 402,
      RATE_LIMITED: 429,
      TIMEOUT: 504,
      BUSY: 409,
      DUPLICATE: 409,
      STORAGE: 507,
      BUDGET: 402,
      PRICING: 403,
      CONFLICT: 409,
    }
    void reply
      .code(statuses[safe.code] ?? 502)
      .send({ error: { code: safe.code, message: safe.message, retryable: false } })
  })
  app.setNotFoundHandler((_request, reply) => {
    void reply.code(404).send({
      error: {
        code: 'NOT_FOUND',
        message: 'The requested local endpoint does not exist.',
        retryable: false,
      },
    })
  })
  app.get('/api/health', async () =>
    healthSchema.parse({
      status: 'ok',
      service: 'content-studio-api',
      version: '0.5.0',
      mode: 'local-workspace',
    }),
  )
  app.get('/api/channels', async () => channelsResponseSchema.parse({ channels }))
  app.get('/api/integrations', async () =>
    integrationsSchema.parse({
      mode: 'mixed',
      providers: [
        ...(await Promise.all(
          createMockProviders()
            .filter((item) => !['elevenlabs', 'openai'].includes(item.id))
            .map((item) => item.getStatus()),
        )),
        await provider.getStatus(),
        await openai.getStatus(),
      ],
    }),
  )
  app.get('/api/elevenlabs/config', async () =>
    voiceConfigSchema.parse({
      configured: provider.configured,
      generationEnabled: env.ELEVENLABS_ENABLE_GENERATION,
      localAccessConfigured: Boolean(env.LOCAL_ACCESS_TOKEN),
      maxCharacters: env.TTS_MAX_CHARACTERS,
      generationTimeoutMs: env.ELEVENLABS_GENERATION_TIMEOUT_MS,
    }),
  )
  app.get('/api/openai/config', async () => ({
    configured: openai.configured,
    generationEnabled: env.OPENAI_ENABLE_GENERATION,
    localAccessConfigured: Boolean(env.LOCAL_ACCESS_TOKEN),
    models: env.OPENAI_MODELS,
    pricing: env.OPENAI_PRICING_JSON,
    maxInputTokens: env.OPENAI_MAX_INPUT_TOKENS,
    maxOutputTokens: env.OPENAI_MAX_OUTPUT_TOKENS,
    maxRequestUsd: env.OPENAI_MAX_REQUEST_USD,
    monthlyBudgetUsd: env.OPENAI_MONTHLY_BUDGET_USD,
    timeoutMs: env.OPENAI_TIMEOUT_MS,
    billing: 'unavailable',
  }))
  void app.register(async (scope) => registerContentRoutes(scope, content))
  void app.register(async (scope) => {
    await registerVoiceRoutes(scope, service, env)
  })
  return app
}
