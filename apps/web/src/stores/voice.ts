import { ref } from 'vue'
import { defineStore } from 'pinia'
import {
  generationHistorySchema,
  generationRecordSchema,
  verificationSchema,
  voiceConfigSchema,
  voicesPageSchema,
  subscriptionSchema,
} from '@content-studio/core'
import type {
  GenerationInput,
  GenerationRecord,
  Verification,
  VoiceConfig,
} from '@content-studio/core'
import { voiceRequest, VoiceApiError } from '../lib/voice-api'
import { useWorkspace } from './workspace'
export const useVoiceStudio = defineStore('voice', () => {
  // Local authorization token is kept only in memory. Never localStorage, URLs or cookies.
  const narrationDraft = ref<{
    script: string
    productionId: string
    productionVersion: number
    channelId: string
    defaultVoiceId: string | null
  } | null>(null)
  const token = ref('')
  const config = ref<VoiceConfig | null>(null)
  const verification = ref<Verification | null>(null)
  const records = ref<GenerationRecord[]>([])
  const selected = ref<GenerationRecord | null>(null)
  const audioUrl = ref('')
  const working = ref(false)
  const generating = ref(false)
  const error = ref('')
  const errorCode = ref('')
  function report(cause: unknown) {
    error.value = cause instanceof Error ? cause.message : 'Voice Studio is unavailable.'
    errorCode.value = cause instanceof VoiceApiError ? cause.code : 'UNAVAILABLE'
  }
  function clearError() {
    error.value = ''
    errorCode.value = ''
  }
  async function loadConfig() {
    try {
      const response = await fetch('/api/elevenlabs/config', {
        cache: 'no-store',
        signal: AbortSignal.timeout(5000),
      })
      if (!response.ok) throw new Error('Local backend unavailable.')
      config.value = voiceConfigSchema.parse(await response.json())
    } catch (cause) {
      report(cause)
    }
  }
  async function loadHistory() {
    const channelId = useWorkspace().channel.id
    const access = token.value
    try {
      const result = generationHistorySchema.parse(
        await (
          await voiceRequest(
            `/api/voice/history?channelId=${encodeURIComponent(channelId)}`,
            access,
          )
        ).json(),
      )
      if (token.value === access && useWorkspace().channel.id === channelId)
        records.value = result.records
    } catch (cause) {
      if (token.value === access) report(cause)
    }
  }
  async function verify(localToken: string) {
    if (working.value || generating.value) return
    working.value = true
    clearError()
    token.value = localToken
    verification.value = null
    try {
      verification.value = verificationSchema.parse(
        await (await voiceRequest('/api/elevenlabs/verify', token.value, {})).json(),
      )
      await loadHistory()
      await useWorkspace().refreshConnection()
    } catch (cause) {
      report(cause)
      if (cause instanceof VoiceApiError && cause.code === 'UNAUTHORIZED') token.value = ''
    } finally {
      working.value = false
    }
  }
  async function moreVoices() {
    const next = verification.value?.voices?.nextPageToken
    if (!next || working.value) return
    working.value = true
    clearError()
    try {
      const page = voicesPageSchema.parse(
        await (
          await voiceRequest(
            `/api/elevenlabs/voices?nextPageToken=${encodeURIComponent(next)}`,
            token.value,
          )
        ).json(),
      )
      if (verification.value?.voices)
        verification.value.voices = {
          voices: [
            ...new Map(
              [...verification.value.voices.voices, ...page.voices].map((voice) => [
                voice.id,
                voice,
              ]),
            ).values(),
          ],
          nextPageToken: page.nextPageToken,
        }
    } catch (cause) {
      report(cause)
    } finally {
      working.value = false
    }
  }
  async function selectRecord(record: GenerationRecord) {
    if (record.state !== 'succeeded') return
    clearError()
    selected.value = record
    if (audioUrl.value) URL.revokeObjectURL(audioUrl.value)
    audioUrl.value = ''
    const access = token.value
    try {
      const response = await voiceRequest(`/api/voice/assets/${record.id}/audio`, access)
      const blob = await response.blob()
      if (token.value === access && selected.value?.id === record.id)
        audioUrl.value = URL.createObjectURL(blob)
    } catch (cause) {
      report(cause)
    }
  }
  async function generate(input: GenerationInput) {
    if (generating.value) return
    generating.value = true
    clearError()
    try {
      const response = await voiceRequest(
        '/api/voice/generations',
        token.value,
        input,
        (config.value?.generationTimeoutMs ?? 60000) + 65000,
      )
      const record = generationRecordSchema.parse(await response.json())
      if (verification.value) verification.value.capabilities.synthesis = 'available'
      await loadHistory()
      await selectRecord(record)
      // Read-only refresh. An unavailable usage endpoint does not invalidate successful audio.
      if (verification.value?.capabilities.subscription) {
        try {
          verification.value.subscription = subscriptionSchema.parse(
            await (await voiceRequest('/api/elevenlabs/subscription', token.value)).json(),
          )
        } catch {
          verification.value.subscription = null
          verification.value.errors = [
            ...verification.value.errors.filter((item) => item.resource !== 'subscription'),
            {
              resource: 'subscription',
              code: 'UNAVAILABLE',
              message: 'The balance refresh was unavailable. Check the provider dashboard.',
            },
          ]
        }
      }
    } catch (cause) {
      if (verification.value && cause instanceof VoiceApiError && cause.code === 'FORBIDDEN')
        verification.value.capabilities.synthesis = 'denied'
      report(cause)
      await loadHistory()
    } finally {
      generating.value = false
    }
  }
  async function saveSelected() {
    if (!selected.value || working.value) return
    working.value = true
    clearError()
    try {
      selected.value = generationRecordSchema.parse(
        await (
          await voiceRequest(`/api/voice/assets/${selected.value.id}/save`, token.value, {})
        ).json(),
      )
      await loadHistory()
    } catch (cause) {
      report(cause)
    } finally {
      working.value = false
    }
  }
  function download() {
    if (!audioUrl.value || !selected.value) return
    const anchor = document.createElement('a')
    anchor.href = audioUrl.value
    anchor.download = `voice-${selected.value.id}.mp3`
    anchor.click()
  }
  function lock() {
    token.value = ''
    verification.value = null
    records.value = []
    selected.value = null
    clearError()
    if (audioUrl.value) URL.revokeObjectURL(audioUrl.value)
    audioUrl.value = ''
  }
  return {
    narrationDraft,
    token,
    config,
    verification,
    records,
    selected,
    audioUrl,
    working,
    generating,
    error,
    errorCode,
    loadConfig,
    loadHistory,
    verify,
    moreVoices,
    selectRecord,
    generate,
    saveSelected,
    download,
    lock,
  }
})
