import { ref } from 'vue'
import { defineStore } from 'pinia'
import {
  openaiConfigSchema,
  contentWorkspaceSchema,
  productionSchema,
  packageSchema,
  quoteSchema,
} from '@content-studio/core'
import type {
  Production,
  ProductionPackage,
  ContentBrief,
  ContentGeneration,
  ContentUsage,
  ChannelDefaults,
} from '@content-studio/core'
import { voiceRequest } from '../lib/voice-api'
import { useWorkspace } from './workspace'
export const useContent = defineStore('content', () => {
  const token = ref(''),
    error = ref(''),
    notice = ref(''),
    busy = ref(false)
  const config = ref<ReturnType<typeof openaiConfigSchema.parse> | null>(null)
  const data = ref<ReturnType<typeof contentWorkspaceSchema.parse> | null>(null)
  const current = ref<Production | null>(null),
    draft = ref<ProductionPackage | null>(null)
  const quote = ref<ReturnType<typeof quoteSchema.parse> | null>(null)
  const verification = ref('Not verified')
  const latest = () => current.value?.versions.at(-1)
  async function json(path: string, body?: unknown) {
    return (
      await voiceRequest(path, token.value, body, (config.value?.timeoutMs ?? 90000) + 10000)
    ).json() as Promise<unknown>
  }
  async function run(action: () => Promise<void>) {
    if (busy.value) return
    busy.value = true
    error.value = ''
    notice.value = ''
    try {
      await action()
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'The local operation failed.'
    } finally {
      busy.value = false
    }
  }
  async function loadConfig() {
    try {
      const response = await fetch('/api/openai/config', {
        cache: 'no-store',
        signal: AbortSignal.timeout(5000),
      })
      if (!response.ok) throw new Error('Local backend unavailable.')
      config.value = openaiConfigSchema.parse(await response.json())
    } catch (cause) {
      error.value = String(cause)
    }
  }
  async function refresh() {
    data.value = contentWorkspaceSchema.parse(await json('/api/content/workspace'))
  }
  async function unlock(value: string) {
    await run(async () => {
      token.value = value
      await refresh()
      notice.value = 'Local productions unlocked. No provider request was made.'
    })
  }
  async function verify(model: string) {
    await run(async () => {
      await json('/api/openai/verify', { model })
      verification.value =
        'Model access verified; generation permission and actual billing unavailable.'
      await useWorkspace().refreshConnection()
    })
  }
  function open(production: Production, version?: number) {
    current.value = production
    draft.value = packageSchema.parse(
      JSON.parse(
        JSON.stringify(
          production.versions.find((v) => v.version === version)?.content ??
            production.versions.at(-1)!.content,
        ),
      ),
    )
    quote.value = null
    error.value = ''
  }
  async function create(brief: ContentBrief) {
    const production = productionSchema.parse(
      await json('/api/content/productions', { channelId: useWorkspace().channel.id, brief }),
    )
    open(production)
    await refresh()
  }
  async function newDraft(brief: ContentBrief) {
    await run(async () => {
      await create(brief)
    })
  }
  async function prepare(model: string, brief: ContentBrief) {
    await run(async () => {
      if (!current.value) await create(brief)
      quote.value = quoteSchema.parse(await json('/api/content/quote', { model, brief }))
    })
  }
  async function generate(input: ContentGeneration) {
    await run(async () => {
      try {
        const p = productionSchema.parse(await json('/api/content/generate', input))
        open(p)
        notice.value =
          'Production package available locally. Facts remain unverified.'
      } finally {
        await refresh()
      }
    })
  }
  async function save(status: Production['status'] = 'draft', brief?: ContentBrief) {
    let saved = false
    await run(async () => {
      if (!current.value || !draft.value) return
      const p = productionSchema.parse(
        await json(`/api/content/productions/${current.value.id}/save`, {
          baseVersion: latest()!.version,
          content: draft.value,
          status,
          brief,
        }),
      )
      open(p)
      await refresh()
      notice.value = 'Version saved locally.'
      saved = true
    })
    return saved
  }
  async function saveDefaults(defaults: ChannelDefaults) {
    await run(async () => {
      await json(`/api/content/channels/${useWorkspace().channel.id}/defaults`, defaults)
      await refresh()
      notice.value = 'Channel defaults saved.'
    })
  }
  function lock() {
    token.value = ''
    data.value = null
    current.value = null
    draft.value = null
    quote.value = null
    error.value = ''
  }
  return {
    token,
    error,
    notice,
    busy,
    config,
    data,
    current,
    draft,
    quote,
    verification,
    loadConfig,
    refresh,
    unlock,
    verify,
    open,
    newDraft,
    prepare,
    generate,
    save,
    saveDefaults,
    lock,
  }
})
export type UsageRow = ContentUsage
