import { describe, expect, it } from 'vitest'
import { fileURLToPath } from 'node:url'
import { parseEnv } from './env'
describe('server environment', () => {
  it('starts without secrets and defaults to loopback', () => {
    expect(parseEnv({})).toMatchObject({
      NODE_ENV: 'development',
      API_HOST: '127.0.0.1',
      API_PORT: 3001,
      LOG_LEVEL: 'info',
    })
    expect(parseEnv({ API_PORT: '4000', API_HOST: '::1' }).API_PORT).toBe(4000)
  })
  it.each([
    { API_PORT: 'abc' },
    { API_PORT: '' },
    { API_PORT: '80' },
    { API_PORT: '65536' },
    { API_PORT: '3.4' },
    { API_HOST: '0.0.0.0' },
    { NODE_ENV: 'invalid' },
    { LOG_LEVEL: 'verbose' },
  ])('rejects invalid configuration %j', (input) => {
    expect(() => parseEnv(input)).toThrow('Invalid server configuration')
  })
  it('redacts invalid configuration values', () => {
    expect(() => parseEnv({ API_HOST: 'secret-sentinel' })).toThrow('API_HOST')
    try {
      parseEnv({ API_HOST: 'secret-sentinel' })
    } catch (error) {
      expect(String(error)).not.toContain('secret-sentinel')
    }
  })
})

describe('ElevenLabs safety configuration', () => {
  it('defaults to no paid generation and 500 characters', () => {
    const env = parseEnv({})
    expect(env.ELEVENLABS_ENABLE_GENERATION).toBe(false)
    expect(env.TTS_MAX_CHARACTERS).toBe(500)
  })
  it.each([
    { ELEVENLABS_ENABLE_GENERATION: 'true' },
    { ELEVENLABS_ENABLE_GENERATION: '1' },
    { LOCAL_ACCESS_TOKEN: 'short' },
    { TTS_MAX_CHARACTERS: '5001' },
    { ELEVENLABS_MAX_CONCURRENT: '0' },
    { LOCAL_ALLOWED_ORIGINS: 'https://remote.test' },
  ])('rejects unsafe or invalid configuration %j', (input) => {
    expect(() => parseEnv(input)).toThrow('Invalid server configuration')
  })
})

describe('OpenAI configuration safety', () => {
  it.each([
    { OPENAI_ENABLE_GENERATION: 'true' },
    { OPENAI_MONTHLY_BUDGET_USD: '0' },
    { OPENAI_MAX_REQUEST_USD: '-1' },
    { OPENAI_PRICING_JSON: 'private-invalid-value' },
    { OPENAI_MAX_OUTPUT_TOKENS: '999999' },
    { OPENAI_API_KEY: 'a'.repeat(32), LOCAL_ACCESS_TOKEN: 'a'.repeat(32) },
  ])('rejects invalid unsafe OpenAI settings without values %j', (input) => {
    expect(() => parseEnv(input)).toThrow('Invalid server configuration')
    try {
      parseEnv(input)
    } catch (cause) {
      expect(String(cause)).not.toContain('private-invalid-value')
      expect(String(cause)).not.toContain('a'.repeat(32))
    }
  })
})

describe('P0.6 media safety configuration', () => {
  it('keeps direct spending disabled and bounds private storage', () => {
    const env = parseEnv({})
    expect(env.GOOGLE_VIDEO_ENABLE_GENERATION).toBe('false')
    expect(env.MEDIA_MAX_FILE_BYTES).toBe(104857600)
    expect(env.MEDIA_STORAGE_MAX_BYTES).toBe(2147483648)
    expect(() => parseEnv({ GOOGLE_VIDEO_ENABLE_GENERATION: 'true' })).toThrow(
      'GOOGLE_VIDEO_ENABLE_GENERATION',
    )
    expect(() => parseEnv({ MEDIA_DATA_DIR: '.data/voice' })).toThrow('MEDIA_DATA_DIR')
    expect(() =>
      parseEnv({
        MEDIA_DATA_DIR: fileURLToPath(new URL('../../web/..private-media', import.meta.url)),
      }),
    ).toThrow('MEDIA_DATA_DIR')
    expect(() => parseEnv({ MEDIA_MAX_FILE_BYTES: '999999999' })).toThrow('MEDIA_MAX_FILE_BYTES')
    expect(() =>
      parseEnv({ GOOGLE_API_KEY: 'x'.repeat(32), LOCAL_ACCESS_TOKEN: 'x'.repeat(32) }),
    ).toThrow('GOOGLE_API_KEY')
  })
})
