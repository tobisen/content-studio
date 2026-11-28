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
export function createApp(
  env: ServerEnv,
  dependencies: { provider?: ElevenLabsProvider; store?: VoiceStore } = {},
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
    bodyLimit: 65536,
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
  const service = new VoiceService(provider, store, env, (record) => {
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
  })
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
      version: '0.4.0',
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
            .filter((item) => item.id !== 'elevenlabs')
            .map((item) => item.getStatus()),
        )),
        await provider.getStatus(),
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
  void app.register(async (scope) => {
    await registerVoiceRoutes(scope, service, env)
  })
  return app
}
