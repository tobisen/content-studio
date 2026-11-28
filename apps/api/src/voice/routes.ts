import { z } from 'zod'
import type { FastifyInstance } from 'fastify'
import {
  generationHistorySchema,
  generationRecordSchema,
  channelIdSchema,
  verificationSchema,
  voicesPageSchema,
  subscriptionSchema,
} from '@content-studio/core'
import { ProviderError } from '@content-studio/integrations'
import type { ServerEnv } from '../env.js'
import type { VoiceService } from './service.js'
import { authorizeVoiceRequest } from './security.js'
const idParams = z.object({ id: z.string().uuid() }).strict()
export async function registerVoiceRoutes(
  app: FastifyInstance,
  service: VoiceService,
  env: ServerEnv,
) {
  app.addHook('onRequest', async (request) => {
    authorizeVoiceRequest(request, env)
  })
  app.post('/api/elevenlabs/verify', async (request) => {
    z.object({}).strict().parse(request.body)
    return verificationSchema.parse(await service.provider.verify())
  })
  app.get('/api/elevenlabs/voices', async (request) => {
    const query = z
      .object({ nextPageToken: z.string().min(1).max(2048).optional() })
      .strict()
      .parse(request.query)
    return voicesPageSchema.parse(await service.provider.listVoices(query.nextPageToken))
  })
  app.get('/api/elevenlabs/subscription', async () =>
    subscriptionSchema.parse(await service.provider.subscription()),
  )
  app.post('/api/voice/generations', async (request) =>
    generationRecordSchema.parse(await service.generate(request.body)),
  )
  app.get('/api/voice/history', async (request) => {
    const query = z.object({ channelId: channelIdSchema }).strict().parse(request.query)
    return generationHistorySchema.parse({ records: await service.store.list(query.channelId) })
  })
  app.post('/api/voice/assets/:id/save', async (request) => {
    z.object({}).strict().parse(request.body)
    const { id } = idParams.parse(request.params)
    const record = await service.store.get(id)
    if (!record || record.state !== 'succeeded')
      throw new ProviderError('INVALID_INPUT', 'This audio asset is unavailable.')
    const saved = { ...record, saved: true }
    await service.store.update(saved)
    return generationRecordSchema.parse(saved)
  })
  app.get('/api/voice/assets/:id/audio', async (request, reply) => {
    const { id } = idParams.parse(request.params)
    const record = await service.store.get(id)
    if (!record || record.state !== 'succeeded')
      throw new ProviderError('INVALID_INPUT', 'This audio asset is unavailable.')
    return reply
      .type('audio/mpeg')
      .header('Content-Disposition', `inline; filename="voice-${id}.mp3"`)
      .send(await service.store.readAudio(id))
  })
}
