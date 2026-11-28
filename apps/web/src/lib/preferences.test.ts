import { afterEach, describe, expect, it, vi } from 'vitest'
import { readPreference, resolveTheme, savePreference } from './preferences'
afterEach(() => vi.unstubAllGlobals())
describe('browser preferences', () => {
  it('validates persisted theme and falls back to device preference', () => {
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
    expect(resolveTheme('invalid', true)).toBe('dark')
    expect(resolveTheme(null, false)).toBe('light')
  })
  it('remains usable when storage is denied', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('Denied')
      },
      setItem: () => {
        throw new Error('Denied')
      },
    })
    expect(readPreference('cs-theme')).toBeNull()
    expect(() => savePreference('cs-theme', 'dark')).not.toThrow()
  })
})
