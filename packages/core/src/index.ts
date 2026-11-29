import { z } from 'zod'
export const channelSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string(),
  kind: z.enum(['initial', 'demo']),
})
export type Channel = z.infer<typeof channelSchema>
export const channels: Channel[] = [
  {
    id: 'extraordinary-earth',
    name: 'Extraordinary Earth',
    description: 'Cinematic nature stories · English · Shorts & Reels',
    kind: 'initial',
  },
  {
    id: 'demo-workspace',
    name: 'Demo workspace',
    description: 'A separate sample channel to explore the workspace',
    kind: 'demo',
  },
]
export const moduleDefinitions = [
  { id: 'overview', name: 'Overview', description: 'Your channel at a glance', milestone: 'P0.3' },
  {
    id: 'library',
    name: 'Library',
    description: 'Ideas, productions, assets, versions and publications',
    milestone: 'P1',
  },
  {
    id: 'studio',
    name: 'Studio',
    description: 'Research, scripts, storyboards, media and rendering',
    milestone: 'P3',
  },
  {
    id: 'publishing',
    name: 'Publishing',
    description: 'Metadata, calendar, approvals and scheduling',
    milestone: 'P4',
  },
  {
    id: 'analytics',
    name: 'Analytics',
    description: 'Performance, retention and experiments',
    milestone: 'P1',
  },
  {
    id: 'strategist',
    name: 'AI Strategist',
    description: 'Research, channel memory and actionable proposals',
    milestone: 'P2',
  },
  {
    id: 'automation',
    name: 'Automation',
    description: 'Workflows, retries, budgets and audit history',
    milestone: 'P5',
  },
  {
    id: 'economy',
    name: 'Economy',
    description: 'Credits, subscriptions, costs and revenue',
    milestone: 'P6',
  },
  {
    id: 'settings',
    name: 'Settings',
    description: 'Channels, integrations and preferences',
    milestone: 'P0.3',
  },
] as const
export const healthSchema = z.object({
  status: z.literal('ok'),
  service: z.literal('content-studio-api'),
  version: z.string(),
  mode: z.literal('local-workspace'),
})
export type Health = z.infer<typeof healthSchema>
export const capabilitySchema = z.enum([
  'speech',
  'scripts',
  'video',
  'publishing',
  'analytics',
  'research',
  'rendering',
])
export type Capability = z.infer<typeof capabilitySchema>
export const providerStatusSchema = z.object({
  id: z.string(),
  name: z.string(),
  capabilities: z.array(capabilitySchema),
  status: z.enum(['not-configured', 'unverified', 'connected', 'limited', 'unavailable']),
  mode: z.enum(['mock', 'live']),
  message: z.string(),
})
export type ProviderStatus = z.infer<typeof providerStatusSchema>
export const integrationsSchema = z.object({
  mode: z.enum(['demonstration', 'mixed']),
  providers: z.array(providerStatusSchema),
})
export const channelsResponseSchema = z.object({ channels: z.array(channelSchema) })

export * from './voice.js'

export * from './content.js'

export * from './media.js'

export * from './companion.js'
