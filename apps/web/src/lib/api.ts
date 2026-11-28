import { channelsResponseSchema, healthSchema, integrationsSchema } from '@content-studio/core'
export async function requestJson(path: string): Promise<unknown> {
  const response = await fetch(path, { signal: AbortSignal.timeout(5000), cache: 'no-store' })
  if (!response.ok)
    throw new Error('The local API is unavailable. Check that pnpm dev is running, then retry.')
  return response.json()
}
export const api = {
  health: async () => healthSchema.parse(await requestJson('/api/health')),
  channels: async () => channelsResponseSchema.parse(await requestJson('/api/channels')),
  integrations: async () => integrationsSchema.parse(await requestJson('/api/integrations')),
}
