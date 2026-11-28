import { describe, it, expect } from 'vitest'
import {
  alignmentWarnings,
  narrationMetrics,
  blankPackage,
  exportProduction,
  productionMarkdown,
} from './content'
import { contentBrief, samplePackage } from '../../../tests/fixtures/content'
describe('production integrity', () => {
  it('validates aligned narration coverage and flags looping/missing segments', () => {
    expect(alignmentWarnings(samplePackage, 45)).toEqual([])
    const changed = structuredClone(samplePackage)
    changed.scenes[0]!.narrationSegment = 'Repeated wrong segment'
    expect(alignmentWarnings(changed, 45)).toContain(
      'Scene narration must cover the complete script once, in order.',
    )
    changed.scenes.forEach((s) => {
      s.durationSeconds = 1
    })
    expect(alignmentWarnings(changed, 45).length).toBeGreaterThan(1)
  })
  it('creates key-free manual drafts and exports calculated metrics with factual caveats', () => {
    const content = blankPackage(contentBrief)
    expect(content.narration.script).toBe('')
    const p = {
      id: '11111111-1111-4111-8111-111111111111',
      channelId: 'channel',
      status: 'draft' as const,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      brief: contentBrief,
      versions: [
        {
          version: 1,
          createdAt: new Date().toISOString(),
          source: 'manual' as const,
          content: samplePackage,
        },
      ],
    }
    const changed = structuredClone(samplePackage)
    changed.narration.script = 'Unsaved text'
    const exported = exportProduction(p, changed, 1)
    expect(exported.versions[0]!.content.narration.script).toBe(samplePackage.narration.script)
    expect(exported.editorDraft?.narration.script).toBe('Unsaved text')
    expect(exportProduction(p).narrationMetrics.wordCount).toBe(
      narrationMetrics(samplePackage.narration.script).wordCount,
    )
    expect(productionMarkdown(p)).toContain('not independently verified')
    expect(productionMarkdown(p)).toContain(samplePackage.narration.script)
  })
})
