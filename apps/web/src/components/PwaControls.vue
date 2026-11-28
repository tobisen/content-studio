<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useRegisterSW } from 'virtual:pwa-register/vue'
import AppIcon from './AppIcon.vue'
interface InstallEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}
const installEvent = ref<InstallEvent | null>(null)
const installing = ref(false)
const installError = ref('')
const { needRefresh, updateServiceWorker } = useRegisterSW()
function onInstall(event: Event) {
  event.preventDefault()
  installEvent.value = event as InstallEvent
}
function onInstalled() {
  installEvent.value = null
}
onMounted(() => {
  window.addEventListener('beforeinstallprompt', onInstall)
  window.addEventListener('appinstalled', onInstalled)
})
onUnmounted(() => {
  window.removeEventListener('beforeinstallprompt', onInstall)
  window.removeEventListener('appinstalled', onInstalled)
})
async function install() {
  if (!installEvent.value) return
  installing.value = true
  try {
    await installEvent.value.prompt()
    await installEvent.value.userChoice
    installEvent.value = null
  } catch {
    installError.value = 'Use your browser menu to install Content Studio.'
  } finally {
    installing.value = false
  }
}
</script>
<template>
  <button v-if="installEvent" class="button secondary" :disabled="installing" @click="install">
    <AppIcon name="download" />
    Install app
  </button>
  <div v-if="needRefresh" class="update-toast" role="status">
    <span>A new version is ready.</span>
    <button class="button primary" @click="updateServiceWorker(true)">Update app</button>
    <button class="icon-button" aria-label="Dismiss update" @click="needRefresh = false">
      <AppIcon name="close" />
    </button>
  </div>
  <p v-if="installError" role="status">{{ installError }}</p>
</template>
