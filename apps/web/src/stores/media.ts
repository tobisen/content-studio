import { ref } from 'vue'
import { defineStore } from 'pinia'
import {
  mediaLibrarySchema,
  mediaProjectSchema,
  mediaAssetSchema,
  mediaConfigSchema,
  assemblyManifestSchema,
} from '@content-studio/core'
import type { MediaOrigin, MediaProject, MediaAsset } from '@content-studio/core'
import { voiceRequest } from '../lib/voice-api'
import { useContent } from './content'
import { useVoiceStudio } from './voice'
export const useMedia = defineStore('media', () => {
  const token = ref(''),
    busy = ref(false),
    error = ref(''),
    notice = ref('')
  const data = ref<ReturnType<typeof mediaLibrarySchema.parse> | null>(null),
    config = ref<ReturnType<typeof mediaConfigSchema.parse> | null>(null)
  const project = ref<MediaProject | null>(null),
    manifest = ref<ReturnType<typeof assemblyManifestSchema.parse> | null>(null)
  async function request(path: string, body?: unknown) {
    return (await voiceRequest(path, token.value, body)).json() as Promise<unknown>
  }
  async function run(action: () => Promise<void>) {
    if (busy.value) return false
    busy.value = true
    error.value = ''
    notice.value = ''
    try {
      await action()
      return true
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Media operation failed.'
      return false
    } finally {
      busy.value = false
    }
  }
  async function loadConfig() {
    try {
      const response = await fetch('/api/media/config', {
        cache: 'no-store',
        signal: AbortSignal.timeout(5000),
      })
      config.value = mediaConfigSchema.parse(await response.json())
    } catch {
      error.value = 'Local media backend unavailable.'
    }
  }
  async function refresh() {
    data.value = mediaLibrarySchema.parse(await request('/api/media/workspace'))
  }
  async function unlock(value: string) {
    return run(async () => {
      token.value = value
      await refresh()
      notice.value = 'Private media unlocked. No provider call was made.'
    })
  }
  async function loadProject(id: string, version: number) {
    project.value = mediaProjectSchema.parse(
      await request('/api/media/projects/open', { productionId: id, productionVersion: version }),
    )
    manifest.value = null
  }
  async function open(id: string, version: number) {
    return run(async () => loadProject(id, version))
  }
  async function saveProject() {
    if (!project.value) return
    project.value = mediaProjectSchema.parse(
      await request('/api/media/projects/save', {
        project: project.value,
        baseRevision: project.value.revision,
      }),
    )
    manifest.value = null
  }
  async function save() {
    return run(async () => {
      await saveProject()
      notice.value = 'Scene workspace saved locally.'
    })
  }
  async function reload() {
    await refresh()
    if (project.value)
      await loadProject(project.value.productionId, project.value.productionVersion)
  }
  async function upload(file: File, sceneId: string, source: string, model: string) {
    return run(async () => {
      if (!project.value) throw Error('Open a production first.')
      if (file.size > (config.value?.maxFileBytes ?? 0))
        throw Error('File exceeds the configured upload limit.')
      await saveProject()
      const query = new URLSearchParams({
        productionId: project.value.productionId,
        productionVersion: String(project.value.productionVersion),
        sceneId,
        filename: file.name,
        source,
        ...(source === 'google-flow' ? { model } : {}),
      })
      const response = await fetch(`/api/media/import?${query}`, {
        method: 'POST',
        cache: 'no-store',
        signal: AbortSignal.timeout(140000),
        headers: {
          Authorization: `Bearer ${token.value}`,
          'Content-Type': 'application/octet-stream',
        },
        body: file,
      })
      const value = await response.json()
      if (!response.ok)
        throw Error(value?.error?.message ?? 'Import failed. Check private media before repeating.')
      mediaAssetSchema.parse(value)
      await reload()
      notice.value = 'Media imported privately. Review the take before approval.'
    })
  }
  async function review(asset: MediaAsset, status: MediaAsset['reviewStatus'], notes: string) {
    return run(async () => {
      await saveProject()
      await request(`/api/media/assets/${asset.id}/review`, { status, notes })
      await reload()
      notice.value = 'Owner review saved. Scene readiness needs explicit confirmation.'
    })
  }
  async function attach(id: string, origin: MediaOrigin) {
    return run(async () => {
      await request(`/api/media/assets/${id}/attach`, origin)
      await reload()
      notice.value = 'Take attached for a fresh review; approval was not copied.'
    })
  }
  async function inspect(id: string) {
    return run(async () => {
      await request(`/api/media/assets/${id}/inspect`, {})
      await reload()
      notice.value = 'Inspection refreshed. Review the updated metadata.'
    })
  }
  async function buildManifest() {
    return run(async () => {
      await saveProject()
      if (!project.value) return
      manifest.value = assemblyManifestSchema.parse(
        await request('/api/media/manifests', {
          productionId: project.value.productionId,
          productionVersion: project.value.productionVersion,
        }),
      )
      await refresh()
    })
  }
  async function file(id: string, audio = false) {
    return (
      await voiceRequest(
        audio ? `/api/voice/assets/${id}/audio` : `/api/media/assets/${id}/file`,
        token.value,
        undefined,
        140000,
      )
    ).blob()
  }
  function credentials() {
    return token.value || useContent().token || useVoiceStudio().token
  }
  function lock() {
    token.value = ''
    data.value = null
    project.value = null
    manifest.value = null
    notice.value = ''
    error.value = ''
  }
  return {
    token,
    busy,
    error,
    notice,
    data,
    config,
    project,
    manifest,
    loadConfig,
    refresh,
    unlock,
    open,
    save,
    upload,
    review,
    attach,
    inspect,
    buildManifest,
    file,
    request,
    run,
    credentials,
    lock,
  }
})
