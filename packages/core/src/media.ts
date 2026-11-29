import { z } from 'zod'
import { productionSchema } from './content.js'
import { generationRecordSchema } from './voice.js'
import type { Production, ProductionPackage } from './content.js'
const short = z.string().max(2000)
export const sceneIdSchema = z.string().regex(/^scene-(?:[1-9]|1[0-2])$/)
export const mediaOriginSchema = z
  .object({
    productionId: z.string().uuid(),
    productionVersion: z.number().int().min(1).max(50),
    sceneId: sceneIdSchema,
  })
  .strict()
export type MediaOrigin = z.infer<typeof mediaOriginSchema>
export const mediaDefaultsSchema = z
  .object({
    style: short,
    lighting: short,
    continuity: short,
    instructions: short,
  })
  .strict()
export type MediaDefaults = z.infer<typeof mediaDefaultsSchema>
export const standardMediaDefaults: MediaDefaults = {
  style: 'Cinematic, visually coherent storytelling',
  lighting: 'Consistent natural lighting',
  continuity: 'Maintain subject identity, scale, environment and screen direction across scenes.',
  instructions: 'No text overlays, logos or unintended dialogue. Review facts and rights manually.',
}
export const initialMediaDefaults: Record<string, MediaDefaults> = {
  'extraordinary-earth': {
    ...standardMediaDefaults,
    style:
      'Photorealistic cinematic wildlife documentary, realistic anatomy and movement, vertical composition, strong visual storytelling.',
    instructions:
      'Natural animal behavior and realistic environments. Avoid visual artifacts and invented biological details. No text overlays, logos or dialogue.',
  },
}
export const flowPromptSchema = z
  .object({
    subject: short,
    environment: short,
    behavior: short,
    lighting: short,
    camera: short,
    style: short,
    aspectRatio: z.enum(['9:16', '16:9']),
    durationSeconds: z.number().int().min(3).max(15),
    continuity: short,
    instructions: short,
  })
  .strict()
export type FlowPrompt = z.infer<typeof flowPromptSchema>
export function defaultFlowPrompt(
  scene: ProductionPackage['scenes'][number],
  defaults: MediaDefaults,
): FlowPrompt {
  return {
    subject: scene.title,
    environment: scene.visualDescription,
    behavior: scene.videoPrompt,
    lighting: defaults.lighting,
    camera: scene.cameraMovement,
    style: defaults.style,
    aspectRatio: '9:16',
    durationSeconds: 8,
    continuity: defaults.continuity,
    instructions: defaults.instructions,
  }
}
export function composeFlowPrompt(p: FlowPrompt) {
  return [
    ['Subject', p.subject],
    ['Environment', p.environment],
    ['Subject behavior / scene direction', p.behavior],
    ['Lighting', p.lighting],
    ['Camera movement', p.camera],
    ['Cinematic style', p.style],
    ['Aspect ratio', p.aspectRatio],
    ['Requested clip duration', `${p.durationSeconds} seconds`],
    ['Visual continuity', p.continuity],
    ['Owner instructions', p.instructions],
  ]
    .map(([label, value]) => `${label}: ${value}`)
    .join('\n')
}
export const reviewStatusSchema = z.enum(['in-review', 'approved', 'rejected'])
export const mediaAssetSchema = mediaOriginSchema.extend({
  id: z.string().uuid(),
  blobId: z.string().uuid(),
  originAssetId: z.string().uuid().nullable(),
  channelId: z.string(),
  sceneFingerprint: z.string(),
  originalFilename: z.string().max(200),
  mediaType: z.enum([
    'video/mp4',
    'video/webm',
    'video/quicktime',
    'image/jpeg',
    'image/png',
    'image/webp',
  ]),
  kind: z.enum(['video', 'image']),
  bytes: z.number().int().positive(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  durationSeconds: z.number().positive().nullable(),
  width: z.number().int().positive().nullable(),
  height: z.number().int().positive().nullable(),
  aspectRatio: z.number().positive().nullable(),
  metadataSource: z.enum(['ffprobe', 'image-header', 'unavailable']),
  source: z.enum(['google-flow', 'local-import']),
  model: z.string().max(100).nullable(),
  promptReference: z.string().max(24000),
  importedAt: z.string().datetime(),
  reviewStatus: reviewStatusSchema,
  reviewNotes: z.string().max(4000),
})
export type MediaAsset = z.infer<typeof mediaAssetSchema>
export const sceneWorkSchema = z.object({
  sceneId: sceneIdSchema,
  sceneFingerprint: z.string(),
  prompt: flowPromptSchema,
  promptText: z.string().max(24000),
  imagePrompt: z.string().max(12000),
  selectedAssetId: z.string().uuid().nullable(),
  status: z.enum([
    'planned',
    'awaiting-generation',
    'media-available',
    'in-review',
    'approved',
    'rejected',
    'failed',
  ]),
  notes: z.string().max(4000),
  ready: z.boolean(),
})
export type SceneWork = z.infer<typeof sceneWorkSchema>
export const assemblySettingsSchema = z
  .object({
    narrationAssetId: z.string().uuid().nullable(),
    targetResolution: z.enum(['720p', '1080p']),
    sourceAudio: z.enum(['mute', 'keep']),
  })
  .strict()
export const mediaProjectSchema = z.object({
  productionId: z.string().uuid(),
  productionVersion: z.number().int().positive(),
  revision: z.number().int().nonnegative(),
  scenes: z.array(sceneWorkSchema).max(12),
  assembly: assemblySettingsSchema,
})
export type MediaProject = z.infer<typeof mediaProjectSchema>
export const flowModelSchema = z.enum([
  'Veo 3.1 Lite',
  'Omni Flash 1.2 360p',
  'Omni Flash 1.2 720p',
])
export const flowRateSchema = z
  .object({
    model: flowModelSchema,
    flat: z.number().nonnegative(),
    perSecond: z.number().nonnegative(),
    extraAfter10: z.number().nonnegative(),
    source: z.string().url(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  })
  .strict()
export type FlowRate = z.infer<typeof flowRateSchema>
export const defaultFlowRates: FlowRate[] = [
  {
    model: 'Veo 3.1 Lite',
    flat: 10,
    perSecond: 0,
    extraAfter10: 0,
    source: 'https://support.google.com/flow/answer/16526234',
    date: '2026-11-29',
  },
  {
    model: 'Omni Flash 1.2 360p',
    flat: 0,
    perSecond: 1,
    extraAfter10: 2,
    source: 'https://support.google.com/flow/answer/16526234',
    date: '2026-11-29',
  },
  {
    model: 'Omni Flash 1.2 720p',
    flat: 0,
    perSecond: 3,
    extraAfter10: 6,
    source: 'https://support.google.com/flow/answer/16526234',
    date: '2026-11-29',
  },
]
export function flowEstimate(
  rate: FlowRate | undefined,
  seconds: number,
  count: number,
  now = Date.now(),
) {
  if (
    !rate ||
    !Number.isFinite(Date.parse(rate.date)) ||
    now - Date.parse(rate.date) > 90 * 86400000 ||
    Date.parse(rate.date) > now + 86400000 ||
    ![3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].includes(seconds)
  )
    return null
  const url = new URL(rate.source)
  if (url.protocol !== 'https:' || url.hostname !== 'support.google.com') return null
  if (rate.model === 'Veo 3.1 Lite' && ![4, 6, 8].includes(seconds)) return null
  return (
    count *
    (rate.flat +
      Math.min(10, seconds) * rate.perSecond +
      Math.max(0, seconds - 10) * rate.extraAfter10)
  )
}
export const flowUsageSchema = mediaOriginSchema.extend({
  id: z.string().uuid(),
  channelId: z.string(),
  model: flowModelSchema,
  durationSeconds: z.number().int().min(3).max(15),
  generations: z.number().int().min(1).max(10),
  estimatedCredits: z.number().nonnegative().nullable(),
  confirmedCredits: z.number().nonnegative().max(100000).nullable(),
  timestamp: z.string().datetime(),
  pricing: flowRateSchema.nullable(),
})
export const assemblyManifestSchema = z.object({
  id: z.string().uuid(),
  createdAt: z.string().datetime(),
  productionId: z.string().uuid(),
  productionVersion: z.number().int().positive(),
  projectRevision: z.number().int().nonnegative(),
  channelId: z.string(),
  title: z.string(),
  aspectRatio: z.literal('9:16'),
  targetResolution: z.enum(['720p', '1080p']),
  sourceAudio: z.enum(['mute', 'keep']),
  narrationAudio: z
    .object({
      assetId: z.string().uuid(),
      durationSeconds: z.number().nullable(),
      type: z.literal('audio/mpeg'),
    })
    .nullable(),
  scenes: z.array(
    z.object({
      sceneId: sceneIdSchema,
      number: z.number(),
      title: z.string(),
      narration: z.string(),
      plannedDurationSeconds: z.number(),
      actualDurationSeconds: z.number().nullable(),
      assetId: z.string().uuid().nullable(),
      kind: z.enum(['video', 'image']).nullable(),
      transition: z.string(),
      warnings: z.array(z.string()),
      ready: z.boolean(),
    }),
  ),
  plannedDurationSeconds: z.number(),
  availableVideoDurationSeconds: z.number(),
  warnings: z.array(z.string()),
  readyForAssembly: z.boolean(),
  visualInspection: z.literal('Owner review only; no AI visual inspection'),
})
export type AssemblyManifest = z.infer<typeof assemblyManifestSchema>
export function sceneWarnings(
  scene: ProductionPackage['scenes'][number],
  work: SceneWork,
  asset: MediaAsset | undefined,
  fingerprint: string,
) {
  const warnings: string[] = []
  if (!scene.narrationSegment.trim()) warnings.push('Missing scene narration.')
  if (!asset) warnings.push('Missing selected footage.')
  else {
    if (asset.sceneFingerprint !== fingerprint || work.sceneFingerprint !== fingerprint)
      warnings.push('Storyboard association changed; review this take.')
    if (asset.reviewStatus !== 'approved') warnings.push('Selected footage is not approved.')
    if (asset.aspectRatio === null) warnings.push('Aspect ratio metadata unavailable.')
    else if (Math.abs(asset.aspectRatio - 9 / 16) > 0.03)
      warnings.push('Incorrect aspect ratio for vertical 9:16 assembly.')
    if (asset.kind === 'video') {
      if (asset.durationSeconds === null)
        warnings.push('Video duration unavailable; inspect with ffprobe before assembly.')
      else if (asset.durationSeconds + 0.1 < scene.durationSeconds)
        warnings.push(
          'Clip is shorter than the planned scene; obtain more footage or edit the plan. Never loop.',
        )
    }
  }
  return warnings
}
export function affectedVersion(production: Production, version: number) {
  return production.versions.at(-1)!.version !== version
}
export const mediaWorkspaceSchema = z.object({
  assets: z.array(mediaAssetSchema),
  projects: z.array(mediaProjectSchema),
  manifests: z.array(assemblyManifestSchema),
  profiles: z.record(z.string(), mediaDefaultsSchema),
  flowUsage: z.array(flowUsageSchema),
  balance: z
    .object({ credits: z.number().nonnegative(), timestamp: z.string().datetime() })
    .nullable(),
})
export type MediaWorkspace = z.infer<typeof mediaWorkspaceSchema>
export const mediaConfigSchema = z.object({
  assistedAvailable: z.literal(true),
  flowUrl: z.string().url(),
  directApi: z.object({
    configured: z.boolean(),
    verified: z.literal(false),
    generationEnabled: z.literal(false),
    supportedModels: z.array(z.string()),
    state: z.literal('unsupported'),
    billing: z.string(),
  }),
  maxFileBytes: z.number(),
  storageMaxBytes: z.number(),
  flowRates: z.array(flowRateSchema),
})

export const mediaLibrarySchema = mediaWorkspaceSchema.extend({
  productions: z.array(productionSchema),
  audio: z.array(generationRecordSchema),
  voiceUsage: z.array(generationRecordSchema),
})
