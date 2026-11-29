import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { Readable } from 'node:stream'
import { z } from 'zod'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import {
  companionPairSchema,
  companionSessionSchema,
  companionWorkspaceSchema,
  companionProjectInputSchema,
  companionPromptInputSchema,
  companionImportQuerySchema,
  companionDisconnectedSchema,
  companionPrepareSchema,
  mediaProjectSchema,
  mediaAssetSchema,
} from '@content-studio/core'
import { ProviderError } from '@content-studio/integrations'
import type { MediaService } from '../media/service.js'

const digest = (value: string) => createHash('sha256').update(value).digest()
const unauthorized = () =>
  new ProviderError(
    'UNAUTHORIZED',
    'Companion access denied. Check the extension ID and pair again with the local access token.',
  )

// Deliberately separate from the existing web/voice authorization policy.
export async function registerCompanionRoutes(app: FastifyInstance, media: MediaService) {
  const env = media.env
  const origin = env.COMPANION_EXTENSION_ID
    ? `chrome-extension://${env.COMPANION_EXTENSION_ID}`
    : null
  const sessions = new Map<string, number>()
  let pairWindow = 0,
    pairAttempts = 0
  const ttl = 30 * 60 * 1000
  function bearer(request: FastifyRequest) {
    const value = request.headers.authorization
    return typeof value === 'string' && value.startsWith('Bearer ') ? value.slice(7) : ''
  }
  function sessionKey(request: FastifyRequest) {
    return digest(bearer(request)).toString('hex')
  }
  function prune() {
    for (const [key, expiry] of sessions) if (expiry <= Date.now()) sessions.delete(key)
  }
  app.addHook('onRequest', async (request) => {
    if (
      !origin ||
      request.headers.host !== `127.0.0.1:${env.API_PORT}` ||
      request.headers.origin !== origin
    )
      throw unauthorized()
    if (request.method === 'OPTIONS') return
    if (request.routeOptions.url === '/api/companion/pair') return
    prune()
    if (!sessions.has(sessionKey(request))) throw unauthorized()
  })
  // Exact origin, namespace and headers only; never grant CORS to the general API.
  app.options('/api/companion/:operation', async (request, reply) => {
    if (request.headers['access-control-request-method'] !== 'POST') throw unauthorized()
    const headers = String(request.headers['access-control-request-headers'] ?? '')
      .toLowerCase()
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    if (headers.some((name) => !['authorization', 'content-type'].includes(name)))
      throw unauthorized()
    return reply
      .header('Access-Control-Allow-Origin', origin!)
      .header('Access-Control-Allow-Methods', 'POST')
      .header('Access-Control-Allow-Headers', 'Authorization, Content-Type')
      .header('Vary', 'Origin')
      .code(204)
      .send()
  })
  app.addContentTypeParser('application/octet-stream', (_request, payload, done) =>
    done(null, payload),
  )
  app.post('/api/companion/pair', { bodyLimit: 1024 }, async (request) => {
    companionPairSchema.parse(request.body)
    if (Date.now() - pairWindow >= 60000) {
      pairWindow = Date.now()
      pairAttempts = 0
    }
    if (++pairAttempts > 10)
      throw new ProviderError(
        'RATE_LIMITED',
        'Too many pairing attempts. Wait one minute; no retry was scheduled.',
      )
    if (
      !env.LOCAL_ACCESS_TOKEN ||
      !timingSafeEqual(digest(bearer(request)), digest(env.LOCAL_ACCESS_TOKEN))
    )
      throw unauthorized()
    prune()
    if (sessions.size >= 8)
      throw new ProviderError(
        'BUSY',
        'Companion session limit reached. Disconnect an open panel or wait for its session to expire.',
      )
    const token = randomBytes(32).toString('hex'),
      expires = Date.now() + ttl
    sessions.set(digest(token).toString('hex'), expires)
    return companionSessionSchema.parse({ token, expiresAt: new Date(expires).toISOString() })
  })
  app.post('/api/companion/disconnect', async (request) => {
    companionPairSchema.parse(request.body)
    sessions.delete(sessionKey(request))
    return companionDisconnectedSchema.parse({ disconnected: true })
  })
  app.post('/api/companion/workspace', async (request) => {
    companionPairSchema.parse(request.body)
    const data = await media.store.read()
    return companionWorkspaceSchema.parse({
      productions: await media.content.store.productions(),
      assets: data.assets,
      maxFileBytes: env.MEDIA_MAX_FILE_BYTES,
      flowRates: env.FLOW_PRICING_JSON,
      flowUsage: data.flowUsage,
    })
  })
  app.post('/api/companion/open', async (request) => {
    const input = companionProjectInputSchema.parse(request.body)
    return mediaProjectSchema.parse(await media.open(input.productionId, input.productionVersion))
  })
  app.post('/api/companion/prompt', async (request) => {
    const input = companionPromptInputSchema.parse(request.body)
    await media.origin(input.origin)
    return media.store.exclusive(async (data) => {
      const { project } = await media.project(
        data,
        input.origin.productionId,
        input.origin.productionVersion,
      )
      if (project.revision !== input.baseRevision)
        throw new ProviderError(
          'CONFLICT',
          'The scene workspace changed. Reload before saving these prompts.',
        )
      const work = project.scenes.find((s) => s.sceneId === input.origin.sceneId)!
      if (work.promptText !== input.promptText || work.imagePrompt !== input.imagePrompt) {
        work.promptText = input.promptText
        work.imagePrompt = input.imagePrompt
        work.ready = false
        project.revision++
        await media.store.write(data)
      }
      return mediaProjectSchema.parse(project)
    })
  })
  app.post('/api/companion/prepare', async (request) => {
    const input = companionPrepareSchema.parse(request.body)
    await media.origin(input.origin)
    return media.store.exclusive(async (data) => {
      const { project } = await media.project(
        data,
        input.origin.productionId,
        input.origin.productionVersion,
      )
      if (project.revision !== input.baseRevision)
        throw new ProviderError(
          'CONFLICT',
          'The scene workspace changed. Refresh before preparing it.',
        )
      const work = project.scenes.find((scene) => scene.sceneId === input.origin.sceneId)!
      if (work.ready || work.selectedAssetId || !work.promptText.trim())
        throw new ProviderError(
          'INVALID_INPUT',
          'Prepare a scene with a prompt and no selected take. Review existing footage in Media Studio first.',
        )
      if (work.status !== 'awaiting-generation') {
        work.status = 'awaiting-generation'
        project.revision++
        await media.store.write(data)
      }
      return mediaProjectSchema.parse(project)
    })
  })
  app.post('/api/companion/import', { bodyLimit: env.MEDIA_MAX_FILE_BYTES }, async (request) => {
    const input = companionImportQuerySchema.parse(request.query)
    if (!(request.body instanceof Readable))
      throw new ProviderError(
        'INVALID_INPUT',
        'Select a local file and upload application/octet-stream.',
      )
    const length = request.headers['content-length']
    return mediaAssetSchema.parse(
      await media.import(
        {
          productionId: input.productionId,
          productionVersion: input.productionVersion,
          sceneId: input.sceneId,
        },
        request.body,
        {
          filename: input.filename,
          source: input.source,
          model: null,
          declaredBytes:
            length === undefined ? null : z.coerce.number().int().nonnegative().parse(length),
          expectedRevision: input.baseRevision,
        },
      ),
    )
  })
  app.addHook('onClose', async () => {
    sessions.clear()
  })
}
