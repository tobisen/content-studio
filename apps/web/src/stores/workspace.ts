import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { channels as initialChannels } from '@content-studio/core'
import type { Channel, ProviderStatus } from '@content-studio/core'
import { api } from '../lib/api'
import { readPreference, resolveTheme, savePreference } from '../lib/preferences'
export const useWorkspace = defineStore('workspace', () => {
  const channels = ref<Channel[]>([...initialChannels])
  const channelId = ref(readPreference('cs-channel') ?? 'extraordinary-earth')
  const channel = computed(
    () => channels.value.find((item) => item.id === channelId.value) ?? initialChannels[0]!,
  )
  const theme = ref(
    resolveTheme(
      readPreference('cs-theme'),
      window.matchMedia('(prefers-color-scheme: dark)').matches,
    ),
  )
  const connection = ref<'checking' | 'connected' | 'unavailable'>('checking')
  const providers = ref<ProviderStatus[]>([])
  const connectionError = ref('')
  const checking = ref(false)
  function setChannel(id: string) {
    if (channels.value.some((item) => item.id === id)) {
      channelId.value = id
      savePreference('cs-channel', id)
    }
  }
  function setTheme(value: 'dark' | 'light') {
    theme.value = value
    document.documentElement.dataset.theme = value
    savePreference('cs-theme', value)
  }
  async function refreshConnection() {
    if (checking.value) return
    checking.value = true
    connection.value = 'checking'
    connectionError.value = ''
    providers.value = []
    try {
      const [, channelResponse, integrationResponse] = await Promise.all([
        api.health(),
        api.channels(),
        api.integrations(),
      ])
      channels.value = channelResponse.channels
      providers.value = integrationResponse.providers
      connection.value = 'connected'
    } catch {
      connection.value = 'unavailable'
      connectionError.value =
        'Local API unavailable. Start the API with pnpm dev, then retry. Demo content remains available.'
    } finally {
      checking.value = false
    }
  }
  return {
    channels,
    channelId,
    channel,
    theme,
    connection,
    connectionError,
    providers,
    checking,
    setChannel,
    setTheme,
    refreshConnection,
  }
})
