import { z } from 'zod'
import type { FastifyInstance } from 'fastify'
import {
  channels,
  briefSchema,
  channelDefaultsSchema,
  packageSchema,
  productionSchema,
} from '@content-studio/core'
import type { ContentService } from './service.js'
import { ProviderError } from '@content-studio/integrations'
import { authorizeVoiceRequest } from '../voice/security.js'
const idSchema = z.object({ id: z.string().uuid() }).strict()
const channel = z.string().refine((id) => channels.some((c) => c.id === id), 'Unknown channel')
export async function registerContentRoutes(app: FastifyInstance, service: ContentService) {
  app.addHook('onRequest', async (request) => authorizeVoiceRequest(request, service.env))
  app.get('/api/content/workspace', async () => ({
    productions: await service.store.productions(),
    economy: await service.economy(),
    profiles: Object.fromEntries(
      await Promise.all(channels.map(async (c) => [c.id, await service.defaults(c.id)])),
    ),
  }))
  app.post('/api/openai/verify', async (request) => {
    const input = z.object({ model: z.string() }).strict().parse(request.body)
    if (!service.env.OPENAI_MODELS.includes(input.model))
      throw new ProviderError('UNSUPPORTED', 'Select a configured model.')
    return service.provider.verify(input.model)
  })
  app.post('/api/content/quote', async (request) => {
    const input = z.object({ model: z.string(), brief: briefSchema }).strict().parse(request.body)
    return service.quote(input.model, input.brief)
  })
  app.post('/api/content/generate', async (request) => service.generate(request.body))
  app.post('/api/content/productions', async (request) => {
    const input = z.object({ channelId: channel, brief: briefSchema }).strict().parse(request.body)
    return service.create(input.channelId, input.brief)
  })
  app.post('/api/content/productions/:id/save', async (request) => {
    const { id } = idSchema.parse(request.params)
    const input = z
      .object({
        baseVersion: z.number().int().positive(),
        content: packageSchema,
        status: productionSchema.shape.status,
        brief: briefSchema.optional(),
      })
      .strict()
      .parse(request.body)
    return service.save(id, input.baseVersion, input.content, input.status, input.brief)
  })
  app.post('/api/content/channels/:id/defaults', async (request) => {
    const { id } = z.object({ id: channel }).parse(request.params)
    const defaults = channelDefaultsSchema.parse(request.body)
    return service.store.exclusive(async () => {
      const profiles = await service.store.profiles()
      profiles[id] = defaults
      await service.store.put('', 'channel-profiles', profiles)
      return defaults
    })
  })
}
