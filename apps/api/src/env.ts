import { z } from 'zod'
import { defaultPricing, pricingSchema } from '@content-studio/integrations'
const optionalSecret = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().min(1).max(1024).optional(),
)
const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    API_HOST: z.enum(['127.0.0.1', '::1']).default('127.0.0.1'),
    API_PORT: z.coerce.number().int().min(1024).max(65535).default(3001),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    ELEVENLABS_API_KEY: optionalSecret,
    OPENAI_API_KEY: optionalSecret,
    OPENAI_ENABLE_GENERATION: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    OPENAI_MODELS: z
      .string()
      .default('gpt-6.1-terra')
      .transform((value) => value.split(',').map((s) => s.trim()))
      .pipe(
        z
          .array(z.string().regex(/^[a-zA-Z0-9_.-]{1,100}$/))
          .min(1)
          .max(10),
      ),
    OPENAI_TIMEOUT_MS: z.coerce.number().int().min(100).max(180000).default(90000),
    OPENAI_MAX_INPUT_TOKENS: z.coerce.number().int().min(1000).max(64000).default(16000),
    OPENAI_MAX_OUTPUT_TOKENS: z.coerce.number().int().min(500).max(12000).default(6000),
    OPENAI_MAX_REQUEST_USD: z.coerce.number().positive().max(10).default(0.1),
    OPENAI_MONTHLY_BUDGET_USD: z.coerce.number().positive().max(1000).default(1),
    OPENAI_PRICING_JSON: z
      .string()
      .optional()
      .transform((value, ctx) => {
        try {
          return z
            .record(z.string(), pricingSchema)
            .parse(value ? JSON.parse(value) : defaultPricing)
        } catch {
          ctx.addIssue({ code: 'custom', message: 'Invalid pricing configuration' })
          return z.NEVER
        }
      }),
    CONTENT_DATA_DIR: z.string().min(1).default('.data/content'),
    LOCAL_ACCESS_TOKEN: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().min(32).max(256).optional(),
    ),
    ELEVENLABS_ENABLE_GENERATION: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    TTS_MAX_CHARACTERS: z.coerce.number().int().min(1).max(5000).default(500),
    ELEVENLABS_READ_TIMEOUT_MS: z.coerce.number().int().min(100).max(30000).default(10000),
    ELEVENLABS_GENERATION_TIMEOUT_MS: z.coerce.number().int().min(100).max(120000).default(60000),
    ELEVENLABS_MAX_CONCURRENT: z.coerce.number().int().min(1).max(4).default(2),
    VOICE_STORAGE_MAX_BYTES: z.coerce
      .number()
      .int()
      .min(10485760)
      .max(1073741824)
      .default(104857600),
    VOICE_DATA_DIR: z.string().min(1).default('.data/voice'),
    LOCAL_ALLOWED_ORIGINS: z
      .string()
      .default(
        'http://127.0.0.1:5173,http://127.0.0.1:4173,http://localhost:5173,http://localhost:4173',
      )
      .transform((value) => value.split(',').map((origin) => origin.trim()))
      .pipe(
        z
          .array(
            z
              .string()
              .url()
              .refine((origin) => {
                try {
                  const url = new URL(origin)
                  return (
                    url.protocol === 'http:' &&
                    ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) &&
                    url.origin === origin
                  )
                } catch {
                  return false
                }
              }),
          )
          .min(1),
      ),
  })
  .superRefine((env, ctx) => {
    if (
      env.OPENAI_API_KEY &&
      [env.LOCAL_ACCESS_TOKEN, env.ELEVENLABS_API_KEY].includes(env.OPENAI_API_KEY)
    )
      ctx.addIssue({
        code: 'custom',
        path: ['OPENAI_API_KEY'],
        message: 'Use separate credentials.',
      })
    if (env.OPENAI_ENABLE_GENERATION && (!env.OPENAI_API_KEY || !env.LOCAL_ACCESS_TOKEN))
      ctx.addIssue({
        code: 'custom',
        path: ['OPENAI_ENABLE_GENERATION'],
        message: 'Credentials required.',
      })
    if (env.ELEVENLABS_API_KEY && env.ELEVENLABS_API_KEY === env.LOCAL_ACCESS_TOKEN)
      ctx.addIssue({
        code: 'custom',
        path: ['LOCAL_ACCESS_TOKEN'],
        message: 'Use a separate local token.',
      })
    if (env.ELEVENLABS_ENABLE_GENERATION && (!env.ELEVENLABS_API_KEY || !env.LOCAL_ACCESS_TOKEN))
      ctx.addIssue({
        code: 'custom',
        path: ['ELEVENLABS_ENABLE_GENERATION'],
        message: 'Generation requires server credentials and local access.',
      })
  })
export function parseEnv(input: Record<string, unknown>) {
  const result = envSchema.safeParse(input)
  if (!result.success)
    throw new Error(
      `Invalid server configuration: ${result.error.issues.map((issue) => issue.path.join('.')).join(', ')}`,
    )
  return result.data
}
export type ServerEnv = ReturnType<typeof parseEnv>
