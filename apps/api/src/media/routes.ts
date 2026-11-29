import { z } from 'zod'
import { Readable } from 'node:stream'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import type { FastifyInstance } from 'fastify'
import {
  channels,
  mediaOriginSchema,
  mediaProjectSchema,
  mediaDefaultsSchema,
  reviewStatusSchema,
} from '@content-studio/core'
import { ProviderError } from '@content-studio/integrations'
import { authorizeVoiceRequest } from '../voice/security.js'
import type { MediaService } from './service.js'
const idParams = z.object({ id: z.string().uuid() }).strict()
export async function registerMediaRoutes(app: FastifyInstance, service: MediaService) {
  app.addHook('onRequest', async (request) => authorizeVoiceRequest(request, service.env))
  app.addContentTypeParser('application/octet-stream', (_request, payload, done) =>
    done(null, payload),
  )
  app.get('/api/media/workspace', async () => service.library())
  app.post('/api/media/projects/open', async (request) => {
    const input = mediaOriginSchema.omit({ sceneId: true }).strict().parse(request.body)
    return service.open(input.productionId, input.productionVersion)
  })
  app.post('/api/media/projects/save', async (request) =>
    service.update(
      z
        .object({ project: mediaProjectSchema, baseRevision: z.number().int().nonnegative() })
        .strict()
        .parse(request.body),
    ),
  )
  app.post(
    '/api/media/import',
    { bodyLimit: service.env.MEDIA_MAX_FILE_BYTES },
    async (request) => {
      if (!(request.body instanceof Readable))
        throw new ProviderError(
          'INVALID_INPUT',
          'Upload binary media using application/octet-stream.',
        )
      const input = mediaOriginSchema
        .extend({
          productionVersion: z.coerce.number().int().min(1).max(50),
          filename: z.string().min(1).max(500),
          source: z.enum(['google-flow', 'local-import']),
          model: z.string().max(100).optional(),
        })
        .strict()
        .parse(request.query)
      const length = request.headers['content-length']
      const declaredBytes =
        length === undefined ? null : z.coerce.number().int().nonnegative().parse(length)
      return service.import(
        {
          productionId: input.productionId,
          productionVersion: input.productionVersion,
          sceneId: input.sceneId,
        },
        request.body,
        {
          filename: input.filename,
          source: input.source,
          model: input.model ?? null,
          declaredBytes,
        },
      )
    },
  )
  app.post('/api/media/assets/:id/attach', async (request) =>
    service.attach(idParams.parse(request.params).id, mediaOriginSchema.parse(request.body)),
  )
  app.post('/api/media/assets/:id/review', async (request) => {
    const input = z
      .object({ status: reviewStatusSchema, notes: z.string().max(4000) })
      .strict()
      .parse(request.body)
    return service.review(idParams.parse(request.params).id, input.status, input.notes)
  })
  app.post('/api/media/assets/:id/inspect', async (request) => {
    z.object({}).strict().parse(request.body)
    return service.reinspect(idParams.parse(request.params).id)
  })
  app.get('/api/media/assets/:id/file', async (request, reply) => {
    const { id } = idParams.parse(request.params)
    const query = z
      .object({ download: z.enum(['1']).optional() })
      .strict()
      .parse(request.query)
    const asset = (await service.store.read()).assets.find((a) => a.id === id)
    if (!asset) throw new ProviderError('INVALID_INPUT', 'Unknown media asset.')
    const path = service.store.file(asset.blobId),
      size = (await stat(path)).size
    if (size !== asset.bytes)
      throw new ProviderError(
        'STORAGE',
        'Media size differs from the stored record. Restore the file before use.',
      )
    const extension = (
      {
        'video/mp4': 'mp4',
        'video/webm': 'webm',
        'video/quicktime': 'mov',
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
      } as const
    )[asset.mediaType]
    reply
      .type(asset.mediaType)
      .header('Accept-Ranges', 'bytes')
      .header(
        'Content-Disposition',
        `${query.download ? 'attachment' : 'inline'}; filename="media-${id}.${extension}"`,
      )
    const range = request.headers.range
    let start = 0,
      end = size - 1
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range)
      if (!match || (!match[1] && !match[2]))
        return reply.code(416).header('Content-Range', `bytes */${size}`).send()
      if (!match[1]) start = Math.max(0, size - Number(match[2]))
      else {
        start = Number(match[1])
        end = match[2] ? Math.min(size - 1, Number(match[2])) : end
      }
      if (
        !Number.isSafeInteger(start) ||
        !Number.isSafeInteger(end) ||
        start < 0 ||
        start >= size ||
        end < start
      )
        return reply.code(416).header('Content-Range', `bytes */${size}`).send()
      reply.code(206).header('Content-Range', `bytes ${start}-${end}/${size}`)
    }
    return reply
      .header('Content-Length', end - start + 1)
      .send(createReadStream(path, { start, end }))
  })
  app.post('/api/media/manifests', async (request) => {
    const input = mediaOriginSchema.omit({ sceneId: true }).strict().parse(request.body)
    return service.manifest(input.productionId, input.productionVersion)
  })
  app.post('/api/media/flow/usage', async (request) => service.logFlow(request.body))
  app.post('/api/media/flow/balance', async (request) => {
    const input = z
      .object({ credits: z.number().nonnegative().max(1000000).nullable() })
      .strict()
      .parse(request.body)
    return service.store.exclusive(async (data) => {
      data.balance =
        input.credits === null
          ? null
          : { credits: input.credits, timestamp: new Date().toISOString() }
      await service.store.write(data)
      return data.balance
    })
  })
  app.post('/api/media/channels/:id/defaults', async (request) => {
    const { id } = z
      .object({ id: z.string().refine((id) => channels.some((c) => c.id === id)) })
      .parse(request.params)
    const defaults = mediaDefaultsSchema.parse(request.body)
    return service.store.exclusive(async (data) => {
      data.profiles[id] = defaults
      await service.store.write(data)
      return defaults
    })
  })
  app.post('/api/google-video/generate', async () => {
    throw new ProviderError(
      'UNSUPPORTED',
      'Direct Google video generation is disabled in P0.6. Use the assisted Flow workflow. No paid request was sent.',
    )
  })
  app.post('/api/google-video/verify', async () => {
    throw new ProviderError(
      'UNSUPPORTED',
      'No direct API adapter is enabled. Credentials and generation permissions are unverified.',
    )
  })
}
