import { z } from 'zod'
const text = z.string().max(12000)
const lines = z.array(z.string().max(2000)).max(30)
export const channelDefaultsSchema = z
  .object({
    language: z.string().min(2).max(40),
    tone: z.string().max(300),
    platform: z.enum(['YouTube Shorts', 'Instagram Reels', 'Both']),
    durationSeconds: z.number().int().min(15).max(180),
    style: z.string().max(500),
    instructions: z.string().max(2000),
    format: z.literal('9:16'),
    defaultVoiceId: z.string().max(100).nullable(),
  })
  .strict()
export type ChannelDefaults = z.infer<typeof channelDefaultsSchema>
export const standardChannelDefaults: ChannelDefaults = {
  language: 'English',
  tone: 'Engaging and responsible',
  platform: 'Both',
  durationSeconds: 45,
  style:
    'Strong opening hook, engaging storytelling, visually compelling scenes and audience retention.',
  instructions:
    'Flag factual claims for verification. Never invent sources or loop footage to cover narration.',
  format: '9:16',
  defaultVoiceId: null,
}
export const initialChannelProfiles: Record<string, ChannelDefaults> = {
  'extraordinary-earth': { ...standardChannelDefaults, tone: 'Cinematic nature documentary' },
  'demo-workspace': { ...standardChannelDefaults },
}
export const briefSchema = channelDefaultsSchema
  .omit({ defaultVoiceId: true })
  .extend({ idea: z.string().trim().min(1).max(2000) })
  .strict()
export type ContentBrief = z.infer<typeof briefSchema>
export const conceptSchema = z
  .object({
    workingTitle: text,
    summary: text,
    targetAudience: text,
    storytellingAngle: text,
    openingHook: text,
  })
  .strict()
export const sceneSchema = z
  .object({
    number: z.number().int().min(1).max(12),
    title: text,
    visualDescription: text,
    narrationSegment: text,
    durationSeconds: z.number().min(1).max(180),
    videoPrompt: text,
    imagePrompt: text,
    cameraMovement: text,
    transition: text,
  })
  .strict()
export const packageSchema = z
  .object({
    concept: conceptSchema,
    narration: z.object({ script: text, style: text }).strict(),
    scenes: z.array(sceneSchema).min(1).max(12),
    publishing: z
      .object({
        youtubeTitle: text,
        youtubeDescription: text,
        instagramCaption: text,
        hashtags: lines,
        searchKeywords: lines,
        thumbnailConcept: text,
      })
      .strict(),
    quality: z.object({ claimsToVerify: lines, uncertainties: lines, checks: lines }).strict(),
  })
  .strict()
export type ProductionPackage = z.infer<typeof packageSchema>
export const productionSchema = z.object({
  id: z.string().uuid(),
  channelId: z.string().min(1).max(100),
  status: z.enum(['draft', 'in-review', 'ready']),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  brief: briefSchema,
  versions: z
    .array(
      z.object({
        version: z.number().int().positive(),
        createdAt: z.string().datetime(),
        source: z.enum(['manual', 'generated', 'edited']),
        content: packageSchema,
      }),
    )
    .min(1)
    .max(50),
})
export type Production = z.infer<typeof productionSchema>
export function narrationMetrics(script: string) {
  const words = [...new Intl.Segmenter(undefined, { granularity: 'word' }).segment(script)].filter(
    (item) => item.isWordLike,
  ).length
  return {
    wordCount: words,
    characterCount: Array.from(script).length,
    estimatedDurationSeconds: Math.round((words / 140) * 60),
  }
}
export function alignmentWarnings(content: ProductionPackage, target: number): string[] {
  const duration = content.scenes.reduce((sum, scene) => sum + scene.durationSeconds, 0)
  const narration = narrationMetrics(content.narration.script).estimatedDurationSeconds
  const warnings: string[] = []
  if (Math.abs(duration - target) > Math.max(3, target * 0.15))
    warnings.push('Planned scene duration does not match the target duration.')
  if (narration > duration * 1.25 || narration < duration * 0.5)
    warnings.push(
      'Estimated narration and footage durations are misaligned. Adjust the script or obtain more footage; do not loop it.',
    )
  const normalize = (s: string) => s.trim().replace(/\s+/g, ' ')
  if (
    normalize(content.scenes.map((s) => s.narrationSegment).join(' ')) !==
    normalize(content.narration.script)
  )
    warnings.push('Scene narration must cover the complete script once, in order.')
  if (content.scenes.some((s, i) => s.number !== i + 1))
    warnings.push('Scene numbers must be sequential.')
  return warnings
}
export function blankPackage(brief: ContentBrief): ProductionPackage {
  return {
    concept: {
      workingTitle: brief.idea,
      summary: '',
      targetAudience: '',
      storytellingAngle: '',
      openingHook: '',
    },
    narration: { script: '', style: brief.tone },
    scenes: [
      {
        number: 1,
        title: '',
        visualDescription: '',
        narrationSegment: '',
        durationSeconds: brief.durationSeconds,
        videoPrompt: '',
        imagePrompt: '',
        cameraMovement: '',
        transition: '',
      },
    ],
    publishing: {
      youtubeTitle: '',
      youtubeDescription: '',
      instagramCaption: '',
      hashtags: [],
      searchKeywords: [],
      thumbnailConcept: '',
    },
    quality: {
      claimsToVerify: [],
      uncertainties: ['Not independently fact-checked.'],
      checks: ['Verify facts, rights, narration timing and visual coverage before production.'],
    },
  }
}
export function exportProduction(
  production: Production,
  editorDraft?: ProductionPackage,
  editorBaseVersion?: number,
) {
  const latest = production.versions.at(-1)!
  return {
    ...production,
    ...(editorDraft
      ? {
          editorDraft,
          editorBaseVersion,
          editorNarrationMetrics: narrationMetrics(editorDraft.narration.script),
        }
      : {}),
    narrationMetrics: narrationMetrics(latest.content.narration.script),
    factualVerification: 'Not independently verified',
  }
}
export function productionMarkdown(
  production: Production,
  editorDraft?: ProductionPackage,
  editorBaseVersion?: number,
): string {
  const latest = production.versions.at(-1)!
  const p = editorDraft ?? latest.content
  const heading = (name: string, body: string) => `## ${name}\n\n${body}`
  const label = (name: string) =>
    name.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase())
  const fields = (value: Record<string, unknown>) =>
    Object.entries(value)
      .map(
        ([key, value]) =>
          `**${label(key)}:** ${Array.isArray(value) ? value.join(', ') : String(value)}`,
      )
      .join('\n\n')
  const metrics = narrationMetrics(p.narration.script)
  return [
    `# ${p.concept.workingTitle}`,
    `Channel: ${production.channelId} · ${editorDraft ? `Editor snapshot based on saved version ${editorBaseVersion ?? latest.version}` : `Saved version ${latest.version}`} · ${production.status}`,
    '**AI factual claims are not independently verified.**',
    heading('Production brief', fields(production.brief)),
    heading('Content concept', fields(p.concept)),
    heading(
      'Narration',
      `${p.narration.script}\n\n**Style:** ${p.narration.style}\n\n${metrics.wordCount} words · ${metrics.characterCount} characters · estimated ${metrics.estimatedDurationSeconds} seconds at 140 words/minute.`,
    ),
    heading(
      'Storyboard',
      p.scenes
        .map((scene) => `### Scene ${scene.number}: ${scene.title}\n\n${fields(scene)}`)
        .join('\n\n'),
    ),
    heading('Publishing metadata', fields(p.publishing)),
    heading('Quality and factual review', fields(p.quality)),
  ].join('\n\n')
}
export const contentGenerationSchema = z
  .object({
    requestId: z.string().uuid(),
    productionId: z.string().uuid(),
    baseVersion: z.number().int().positive(),
    model: z.string().regex(/^[a-zA-Z0-9_.-]{1,100}$/),
    brief: briefSchema,
    confirmed: z.literal(true),
    maxCostUsd: z.number().positive().max(100),
  })
  .strict()
export type ContentGeneration = z.infer<typeof contentGenerationSchema>
export const contentUsageSchema = z.object({
  id: z.string().uuid(),
  provider: z.literal('openai'),
  productionId: z.string().uuid(),
  channelId: z.string(),
  model: z.string(),
  timestamp: z.string().datetime(),
  period: z.string(),
  status: z.enum(['pending', 'succeeded', 'failed', 'unknown']),
  reservedUsd: z.number().nonnegative(),
  estimatedCostUsd: z.number().nonnegative().nullable(),
  inputTokens: z.number().int().nonnegative().nullable(),
  outputTokens: z.number().int().nonnegative().nullable(),
  actualBillingUsd: z.null(),
  errorCode: z.string().nullable(),
  pricing: z.object({
    inputUsdPerMillion: z.number().positive(),
    outputUsdPerMillion: z.number().positive(),
    inputReservationMultiplier: z.number().min(1).default(3),
    source: z.string().url(),
    date: z.string(),
  }),
})
export type ContentUsage = z.infer<typeof contentUsageSchema>

export const openaiConfigSchema = z.object({
  configured: z.boolean(),
  generationEnabled: z.boolean(),
  localAccessConfigured: z.boolean(),
  models: z.array(z.string()),
  pricing: z.record(z.string(), z.unknown()),
  maxInputTokens: z.number(),
  maxOutputTokens: z.number(),
  maxRequestUsd: z.number(),
  monthlyBudgetUsd: z.number(),
  timeoutMs: z.number(),
  billing: z.literal('unavailable'),
})
export const contentEconomySchema = z.object({
  period: z.string(),
  budgetUsd: z.number(),
  committedUsd: z.number(),
  remainingUsd: z.number(),
  actualBillingUsd: z.null(),
  records: z.array(contentUsageSchema),
})
export const contentWorkspaceSchema = z.object({
  productions: z.array(productionSchema),
  economy: contentEconomySchema,
  profiles: z.record(z.string(), channelDefaultsSchema),
})
export const quoteSchema = z.object({
  model: z.string(),
  pricing: z.unknown(),
  inputTokenUpperBound: z.number(),
  maxInputTokens: z.number(),
  maxOutputTokens: z.number(),
  reservationUsd: z.number(),
})
