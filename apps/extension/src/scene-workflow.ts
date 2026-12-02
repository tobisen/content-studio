import type { MediaProject, MediaAsset } from '@content-studio/core'

// Local preparation only. Imported footage remains unapproved and Flow is never written here.
export function nextSceneAfterImport(
  project: Pick<MediaProject, 'productionId' | 'productionVersion'> & {
    scenes: Pick<
      MediaProject['scenes'][number],
      'sceneId' | 'ready' | 'selectedAssetId' | 'promptText'
    >[]
  },
  assets: Pick<MediaAsset, 'productionId' | 'productionVersion' | 'sceneId'>[],
  importedSceneId: string,
) {
  const start = project.scenes.findIndex((scene) => scene.sceneId === importedSceneId)
  if (start < 0) return -1
  for (let offset = 1; offset < project.scenes.length; offset++) {
    const index = (start + offset) % project.scenes.length,
      scene = project.scenes[index]!
    if (
      !scene.ready &&
      !scene.selectedAssetId &&
      scene.promptText.trim() &&
      !assets.some(
        (asset) =>
          asset.productionId === project.productionId &&
          asset.productionVersion === project.productionVersion &&
          asset.sceneId === scene.sceneId,
      )
    )
      return index
  }
  return -1
}
