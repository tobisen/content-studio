import { describe, it, expect } from 'vitest'
import {
  composeFlowPrompt,
  defaultFlowPrompt,
  standardMediaDefaults,
  initialMediaDefaults,
  defaultFlowRates,
  flowEstimate,
  sceneWarnings,
} from './media'
import type { MediaAsset, SceneWork } from './media'
import { samplePackage } from '../../../tests/fixtures/content'
import { guidedScene } from './companion'
describe('Media planning critical logic', () => {
  it('guides only from imported, reviewed and explicitly ready media; preparation never implies observed generation', () => {
    const work = {
      sceneId: 'scene-1',
      sceneFingerprint: 'storyboard',
      ready: false,
      selectedAssetId: null,
      promptText: 'owner prompt',
      status: 'planned',
    } as SceneWork
    expect(guidedScene(work, []).state).toBe('Prompt prepared')
    work.status = 'awaiting-generation'
    expect(guidedScene(work, []).state).toBe('Awaiting owner action')
    expect(guidedScene(work, []).action).toContain('generate in Flow')
    const asset = {
      id: 'take',
      sceneId: 'scene-1',
      sceneFingerprint: 'storyboard',
      reviewStatus: 'in-review',
    } as MediaAsset
    expect(guidedScene(work, [asset]).state).toBe('Awaiting review')
    work.selectedAssetId = 'take'
    asset.reviewStatus = 'approved'
    expect(guidedScene(work, [asset]).state).toBe('Awaiting owner action')
    work.ready = true
    expect(guidedScene(work, [asset]).state).toBe('Scene completed')
    asset.reviewStatus = 'rejected'
    expect(guidedScene(work, [asset]).state).not.toBe('Scene completed')
    asset.reviewStatus = 'approved'
    asset.sceneFingerprint = 'other-storyboard'
    expect(guidedScene(work, [asset]).state).not.toBe('Scene completed')
  })
  it('composes deterministic complete prompts without globally hardcoding wildlife', () => {
    const scene = samplePackage.scenes[0]!,
      prompt = defaultFlowPrompt(scene, standardMediaDefaults)
    const result = composeFlowPrompt(prompt)
    expect(result).toBe(composeFlowPrompt(prompt))
    expect(result).toContain(scene.videoPrompt)
    expect(result).toContain('Requested clip duration: 8 seconds')
    expect(result).toContain('Aspect ratio: 9:16')
    expect(result).not.toContain('wildlife')
    expect(
      composeFlowPrompt(defaultFlowPrompt(scene, initialMediaDefaults['extraordinary-earth']!)),
    ).toContain('realistic anatomy')
  })
  it('estimates documented non-Ultra output credits with dated source and supported durations', () => {
    const now = Date.parse('2026-11-29'),
      lite = defaultFlowRates[0]!,
      omni = defaultFlowRates[2]!
    expect(flowEstimate(lite, 8, 2, now)).toBe(20)
    expect(flowEstimate(lite, 15, 1, now)).toBeNull()
    expect(flowEstimate(omni, 15, 1, now)).toBe(60)
    expect(flowEstimate({ ...lite, date: '2020-01-01' }, 8, 1, now)).toBeNull()
    expect(flowEstimate({ ...lite, date: 'invalid' }, 8, 1, now)).toBeNull()
    expect(flowEstimate({ ...lite, source: 'https://untrusted.test' }, 8, 1, now)).toBeNull()
    expect(flowEstimate(undefined, 8, 1, now)).toBeNull()
  })
  it('flags missing footage, narration, approval, timing, aspect ratio and stale associations without looping', () => {
    const scene = { ...samplePackage.scenes[0]!, narrationSegment: '' },
      work = { sceneFingerprint: 'old' } as SceneWork
    expect(sceneWarnings(scene, work, undefined, 'new')).toContain('Missing selected footage.')
    const asset = {
      kind: 'video',
      sceneFingerprint: 'old',
      reviewStatus: 'in-review',
      aspectRatio: 16 / 9,
      durationSeconds: 4,
    } as MediaAsset
    const warnings = sceneWarnings(scene, work, asset, 'new').join(' ')
    expect(warnings).toContain('Missing scene narration')
    expect(warnings).toContain('Storyboard association changed')
    expect(warnings).toContain('not approved')
    expect(warnings).toContain('shorter')
    expect(warnings).toContain('Never loop')
    expect(warnings).toContain('Incorrect aspect ratio')
    asset.durationSeconds = null
    asset.aspectRatio = null
    expect(sceneWarnings(scene, work, asset, 'new').join(' ')).toContain('metadata unavailable')
  })
})
