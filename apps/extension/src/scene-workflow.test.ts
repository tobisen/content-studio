import { describe, it, expect } from 'vitest'
import { nextSceneAfterImport } from './scene-workflow'
const scene = (sceneId: string) => ({
  sceneId,
  ready: false,
  selectedAssetId: null as string | null,
  promptText: 'Prepared text',
})
const project = {
  productionId: 'production',
  productionVersion: 2,
  scenes: [scene('scene-1'), scene('scene-2'), scene('scene-3')],
}
describe('Safe local preparation after import', () => {
  it('chooses another unfinished prompted scene without existing footage', () => {
    expect(
      nextSceneAfterImport(
        project,
        [{ productionId: 'production', productionVersion: 2, sceneId: 'scene-1' }],
        'scene-1',
      ),
    ).toBe(1)
  })
  it('skips ready, selected, empty-prompt and footage-awaiting-review scenes', () => {
    for (const changed of [{ ready: true }, { selectedAssetId: 'asset' }, { promptText: '' }]) {
      const value = {
        ...project,
        scenes: project.scenes.map((s, i) => (i === 1 ? { ...s, ...changed } : s)),
      }
      expect(nextSceneAfterImport(value, [], 'scene-1')).toBe(2)
    }
    expect(
      nextSceneAfterImport(
        project,
        [{ productionId: 'production', productionVersion: 2, sceneId: 'scene-2' }],
        'scene-1',
      ),
    ).toBe(2)
  })
  it('does not confuse other versions/productions, wrap to the imported scene or alter approval state', () => {
    const snapshot = JSON.stringify(project)
    expect(
      nextSceneAfterImport(
        project,
        [
          { productionId: 'other', productionVersion: 2, sceneId: 'scene-2' },
          { productionId: 'production', productionVersion: 1, sceneId: 'scene-2' },
        ],
        'scene-1',
      ),
    ).toBe(1)
    expect(nextSceneAfterImport({ ...project, scenes: [project.scenes[0]!] }, [], 'scene-1')).toBe(
      -1,
    )
    expect(nextSceneAfterImport(project, [], 'unknown')).toBe(-1)
    expect(JSON.stringify(project)).toBe(snapshot)
  })
})
