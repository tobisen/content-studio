import { timingSafeEqual } from 'node:crypto'
import type { FastifyRequest } from 'fastify'
import { ProviderError } from '@content-studio/integrations'
import type { ServerEnv } from '../env.js'
export function authorizeVoiceRequest(request: FastifyRequest, env: ServerEnv) {
  if (!env.LOCAL_ACCESS_TOKEN)
    throw new ProviderError(
      'UNAUTHORIZED',
      'Local access is not configured. Set LOCAL_ACCESS_TOKEN on the server.',
    )
  const host = request.headers.host
  const allowedHosts = new Set(
    ['127.0.0.1', 'localhost', '[::1]'].map((hostname) => `${hostname}:${env.API_PORT}`),
  )
  for (const origin of env.LOCAL_ALLOWED_ORIGINS) allowedHosts.add(new URL(origin).host)
  const origin = request.headers.origin
  if (
    !host ||
    !allowedHosts.has(host) ||
    (origin !== undefined && !env.LOCAL_ALLOWED_ORIGINS.includes(origin)) ||
    request.headers['sec-fetch-site'] === 'cross-site'
  )
    throw new ProviderError(
      'UNAUTHORIZED',
      'This origin or host is not allowed to access the local voice API.',
    )
  if (request.method !== 'GET' && (!origin || !env.LOCAL_ALLOWED_ORIGINS.includes(origin)))
    throw new ProviderError(
      'UNAUTHORIZED',
      'An allowed local Origin header is required for this operation.',
    )
  const authorization = request.headers.authorization
  const supplied =
    typeof authorization === 'string' && authorization.startsWith('Bearer ')
      ? authorization.slice(7)
      : ''
  const expected = Buffer.from(env.LOCAL_ACCESS_TOKEN)
  const actual = Buffer.from(supplied)
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected))
    throw new ProviderError(
      'UNAUTHORIZED',
      'Unlock Voice Studio with the local access token. Do not use the ElevenLabs API key here.',
    )
}
