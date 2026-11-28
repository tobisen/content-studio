import { describe, expect, it } from 'vitest'
import {
  channelSchema,
  channels,
  healthSchema,
  moduleDefinitions,
  providerStatusSchema,
} from './index'
describe('shared boundaries', () => {
  it('has a unique route for all product modules and a valid initial channel', () => {
    expect(moduleDefinitions.map((module) => module.name)).toEqual([
      'Overview',
      'Library',
      'Studio',
      'Publishing',
      'Analytics',
      'AI Strategist',
      'Automation',
      'Economy',
      'Settings',
    ])
    expect(new Set(moduleDefinitions.map((module) => module.id)).size).toBe(9)
    expect(channels.map((channel) => channelSchema.parse(channel))).toHaveLength(2)
    expect(channels[0]?.kind).toBe('initial')
  })
  it('rejects malformed or misleading health and provider responses', () => {
    expect(healthSchema.safeParse({ status: 'ok' }).success).toBe(false)
    expect(
      providerStatusSchema.safeParse({
        id: 'x',
        name: 'x',
        capabilities: [],
        status: 'invalid-status',
        mode: 'mock',
        message: '',
      }).success,
    ).toBe(false)
    expect(channelSchema.safeParse({ id: '', name: 'Invalid' }).success).toBe(false)
  })
})
