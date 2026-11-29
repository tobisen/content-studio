import { z } from 'zod'
import { productionSchema } from './content.js'
import { mediaAssetSchema, mediaOriginSchema } from './media.js'

export const companionPairSchema = z.object({}).strict()
export const companionSessionSchema = z
  .object({
    token: z.string().regex(/^[a-f0-9]{64}$/),
    expiresAt: z.string().datetime(),
  })
  .strict()
export const companionWorkspaceSchema = z
  .object({
    productions: z.array(productionSchema).max(1000),
    assets: z.array(mediaAssetSchema).max(2000),
    maxFileBytes: z.number().int().positive().max(536870912),
  })
  .strict()
export const companionProjectInputSchema = mediaOriginSchema.omit({ sceneId: true }).strict()
export const companionPromptInputSchema = z
  .object({
    origin: mediaOriginSchema,
    baseRevision: z.number().int().nonnegative(),
    promptText: z.string().max(24000),
    imagePrompt: z.string().max(12000),
  })
  .strict()
export const companionImportQuerySchema = mediaOriginSchema
  .extend({
    productionVersion: z.coerce.number().int().min(1).max(50),
    baseRevision: z
      .union([z.number().int().nonnegative(), z.string().regex(/^\d+$/)])
    .transform(Number)
    .pipe(z.number().int().nonnegative()),
    filename: z.string().min(1).max(500),
    source: z.enum(['google-flow', 'local-import']),
  })
  .strict()
export const companionDisconnectedSchema = z.object({ disconnected: z.literal(true) }).strict()

// Only evidence held by the local workspace. No inferred live Google generation states.
export function companionSceneState(
  work: { ready: boolean; selectedAssetId: string | null; promptText: string },
  assets: { id: string; reviewStatus: string }[],
) {
  const selected = assets.find((asset) => asset.id === work.selectedAssetId)
  if (selected) {
    if (selected.reviewStatus === 'rejected') return 'failed'
    if (selected.reviewStatus === 'approved') return 'approved'
    return 'awaiting-review'
  }
  return work.promptText.trim() ? 'prompt-prepared' : 'pending-scene'
}
