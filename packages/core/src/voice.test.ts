import { describe, expect, it } from 'vitest'
import { characterCount, estimateCredits } from './voice'
import type { TtsModel, TtsVoice } from './voice'
const voice: TtsVoice = { id: 'test', name: 'Test', category: 'premade', customRate: false }
const model: TtsModel = {
  id: 'test',
  name: 'Test',
  settings: [],
  maxCharacters: null,
  discreteStability: false,
  creditMultiplier: 0.5,
}
describe('usage boundaries', () => {
  it('counts the normalized codepoints actually submitted, including emoji', () => {
    expect(characterCount('  Hi 🌍  ')).toBe(4)
  })
  it('only estimates with reported model rates and a known standard-rate voice', () => {
    expect(estimateCredits('abc', voice, model)).toBe(2)
    expect(estimateCredits('abc', { ...voice, customRate: true }, model)).toBeNull()
    expect(estimateCredits('abc', { ...voice, customRate: null }, model)).toBeNull()
    expect(estimateCredits('abc', voice, { ...model, creditMultiplier: null })).toBeNull()
    expect(estimateCredits('abc', undefined, model)).toBeNull()
  })
})
