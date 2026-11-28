import { z } from 'zod'
export const characterCount = (text: string): number => Array.from(text.trim()).length
export const voiceIdSchema = z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/)
export const modelIdSchema = z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/)
export const channelIdSchema = z.enum(['extraordinary-earth', 'demo-workspace'])
export const voiceSettingsSchema = z
  .object({
    stability: z.number().min(0).max(1).optional(),
    similarityBoost: z.number().min(0).max(1).optional(),
    style: z.number().min(0).max(1).optional(),
    speed: z.number().min(0.7).max(1.2).optional(),
    speakerBoost: z.boolean().optional(),
  })
  .strict()
export type VoiceSettings = z.infer<typeof voiceSettingsSchema>
export const voiceSettingNameSchema = z.enum([
  'stability',
  'similarityBoost',
  'style',
  'speed',
  'speakerBoost',
])
export const ttsVoiceSchema = z.object({
  id: voiceIdSchema,
  name: z.string(),
  category: z.string(),
  customRate: z.boolean().nullable(),
})
export type TtsVoice = z.infer<typeof ttsVoiceSchema>
export const ttsModelSchema = z.object({
  id: modelIdSchema,
  name: z.string(),
  maxCharacters: z.number().int().positive().nullable(),
  settings: z.array(voiceSettingNameSchema),
  discreteStability: z.boolean(),
  creditMultiplier: z.number().nonnegative().nullable(),
})
export type TtsModel = z.infer<typeof ttsModelSchema>
export const voicesPageSchema = z.object({
  voices: z.array(ttsVoiceSchema),
  nextPageToken: z.string().nullable(),
})
export const subscriptionSchema = z.object({
  tier: z.string(),
  used: z.number().nonnegative(),
  limit: z.number().nonnegative(),
  remaining: z.number().nonnegative(),
  fetchedAt: z.string().datetime(),
  source: z.literal('provider'),
  unit: z.literal('credits'),
})
export type Subscription = z.infer<typeof subscriptionSchema>
export const voiceConfigSchema = z.object({
  configured: z.boolean(),
  generationEnabled: z.boolean(),
  localAccessConfigured: z.boolean(),
  maxCharacters: z.number().int().positive(),
  generationTimeoutMs: z.number().positive(),
})
export type VoiceConfig = z.infer<typeof voiceConfigSchema>
export const verificationSchema = z.object({
  state: z.enum(['connected', 'limited', 'unavailable']),
  checkedAt: z.string().datetime(),
  voices: voicesPageSchema.nullable(),
  models: z.array(ttsModelSchema).nullable(),
  subscription: subscriptionSchema.nullable(),
  capabilities: z.object({
    voices: z.boolean(),
    models: z.boolean(),
    subscription: z.boolean(),
    synthesis: z.enum(['unverified', 'available', 'denied']),
  }),
  errors: z.array(
    z.object({
      resource: z.enum(['voices', 'models', 'subscription']),
      code: z.string(),
      message: z.string(),
    }),
  ),
})
export type Verification = z.infer<typeof verificationSchema>
export const generationInputSchema = z
  .object({
    requestId: z.string().uuid(),
    channelId: channelIdSchema,
    voiceId: voiceIdSchema,
    modelId: modelIdSchema,
    text: z
      .string()
      .trim()
      .min(1)
      .max(20000)
      .refine((text) => characterCount(text) <= 5000, 'Script too long'),
    settings: voiceSettingsSchema,
    confirmed: z.literal(true),
    productionId: z.string().uuid().nullable().default(null),
    productionVersion: z.number().int().positive().nullable().default(null),
  })
  .strict()
  .superRefine((input, ctx) => {
    if (Boolean(input.productionId) !== Boolean(input.productionVersion))
      ctx.addIssue({
        code: 'custom',
        path: ['productionId'],
        message: 'Production and version must be provided together.',
      })
  })
export type GenerationInput = Omit<
  z.infer<typeof generationInputSchema>,
  'productionId' | 'productionVersion'
> & { productionId?: string | null; productionVersion?: number | null }
export const generationRecordSchema = z.object({
  id: z.string().uuid(),
  channelId: channelIdSchema,
  voiceId: voiceIdSchema,
  voiceName: z.string(),
  modelId: modelIdSchema,
  characterCount: z.number().int().nonnegative(),
  createdAt: z.string().datetime(),
  state: z.enum(['pending', 'succeeded', 'failed', 'unknown']),
  errorCode: z.string().nullable(),
  estimatedCredits: z.number().nonnegative().nullable(),
  providerReportedCharacterCost: z.number().nonnegative().nullable(),
  durationSeconds: z.number().positive().nullable(),
  bytes: z.number().int().nonnegative(),
  saved: z.boolean(),
  productionId: z.string().uuid().nullable().default(null),
  productionVersion: z.number().int().positive().nullable().default(null),
})
export type GenerationRecord = Omit<
  z.infer<typeof generationRecordSchema>,
  'productionId' | 'productionVersion'
> & { productionId?: string | null; productionVersion?: number | null }
export const generationHistorySchema = z.object({ records: z.array(generationRecordSchema) })
export const voiceErrorSchema = z.object({
  error: z.object({ code: z.string(), message: z.string(), retryable: z.literal(false) }),
})
/** A model-rate estimate, never a billing assertion or currency amount. */
export function estimateCredits(
  text: string,
  voice: TtsVoice | undefined,
  model: TtsModel | undefined,
): number | null {
  if (!model || !voice || voice.customRate !== false || model.creditMultiplier === null) return null
  return Math.ceil(characterCount(text) * model.creditMultiplier)
}
