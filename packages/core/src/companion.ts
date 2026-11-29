import { z } from 'zod'
import { productionSchema } from './content.js'
import { mediaAssetSchema, mediaOriginSchema, flowRateSchema, flowUsageSchema } from './media.js'
import type { SceneWork, MediaAsset } from './media.js'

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
    flowRates: z.array(flowRateSchema).max(10).default([]),
    flowUsage: z.array(flowUsageSchema).max(1000).default([]),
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
export const companionPrepareSchema = z
  .object({
    origin: mediaOriginSchema,
    baseRevision: z.number().int().nonnegative(),
  })
  .strict()

export function guidedScene(work: SceneWork, assets: MediaAsset[]) {
  const selected = assets.find(
    (asset) =>
      asset.id === work.selectedAssetId &&
      asset.sceneId === work.sceneId &&
      asset.sceneFingerprint === work.sceneFingerprint,
  )
  if (work.ready && selected?.reviewStatus === 'approved')
    return { state: 'Scene completed', action: 'Prepare the next unfinished scene.' }
  if (selected?.reviewStatus === 'approved')
    return {
      state: 'Awaiting owner action',
      action: 'Resolve warnings and mark the scene ready in Media Studio.',
    }
  if (selected?.reviewStatus === 'rejected')
    return {
      state: 'Awaiting owner action',
      action: 'Select or import another take and review it in Media Studio.',
    }
  if (assets.some((asset) => asset.sceneId === work.sceneId))
    return {
      state: 'Awaiting review',
      action: 'Preview, select and review imported footage in Media Studio.',
    }
  if (work.status === 'awaiting-generation')
    return {
      state: 'Awaiting owner action',
      action:
        'Paste the prompt, review settings and credits, then generate in Flow. Download and import the chosen take.',
    }
  return {
    state: work.promptText.trim() ? 'Prompt prepared' : 'Awaiting owner action',
    action:
      'Prepare and copy the scene prompt. Actual Flow settings and generation remain owner actions.',
  }
}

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
