import Fastify from 'fastify'
import {
  channels,
  channelsResponseSchema,
  healthSchema,
  integrationsSchema,
} from '@content-studio/core'
import { createMockProviders } from '@content-studio/integrations'
import type { ServerEnv } from './env.js'
export function createApp(env: ServerEnv) {
  const app = Fastify({
    logger: env.NODE_ENV === 'test' ? false : { level: env.LOG_LEVEL },
    bodyLimit: 16384,
  })
  app.addHook('onSend', async (_request, reply) => {
    reply
      .header('Cache-Control', 'no-store')
      .header('X-Content-Type-Options', 'nosniff')
      .header('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'")
  })
  app.get('/api/health', async () =>
    healthSchema.parse({
      status: 'ok',
      service: 'content-studio-api',
      version: '0.3.0',
      mode: 'local-demo',
    }),
  )
  app.get('/api/channels', async () => channelsResponseSchema.parse({ channels }))
  app.get('/api/integrations', async () =>
    integrationsSchema.parse({
      mode: 'demonstration',
      providers: await Promise.all(createMockProviders().map((provider) => provider.getStatus())),
    }),
  )
  return app
}
