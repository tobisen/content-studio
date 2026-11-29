<script setup lang="ts">
import { ref, watch, onBeforeUnmount } from 'vue'
import type { MediaAsset } from '@content-studio/core'
import { useMedia } from '../stores/media'
const props = defineProps<{ asset: MediaAsset }>()
const media = useMedia(),
  url = ref(''),
  error = ref(''),
  loading = ref(false)
let generation = 0
function clear() {
  generation++
  if (url.value) URL.revokeObjectURL(url.value)
  url.value = ''
}
watch(() => props.asset.id, clear)
watch(
  () => media.token,
  () => {
    if (!media.token) clear()
  },
)
onBeforeUnmount(clear)
async function preview() {
  clear()
  const current = generation
  loading.value = true
  error.value = ''
  try {
    const blob = await media.file(props.asset.id)
    if (generation === current) url.value = URL.createObjectURL(blob)
  } catch (cause) {
    error.value = String(cause)
  } finally {
    loading.value = false
  }
}
async function download() {
  try {
    const blob = await media.file(props.asset.id),
      href = URL.createObjectURL(blob),
      a = document.createElement('a')
    a.href = href
    a.download = `media-${props.asset.id}.${props.asset.mediaType.split('/')[1] === 'quicktime' ? 'mov' : props.asset.mediaType.split('/')[1]}`
    a.click()
    setTimeout(() => URL.revokeObjectURL(href), 1000)
  } catch (cause) {
    error.value = String(cause)
  }
}
</script>
<template>
  <div class="private-media">
    <video
      v-if="url && asset.kind === 'video'"
      :src="url"
      controls
      preload="metadata"
      playsinline
      @error="error = 'This browser cannot decode the clip. Download it for local review.'"
    ></video>
    <img
      v-else-if="url"
      :src="url"
      :alt="asset.originalFilename"
      @error="error = 'Image could not be decoded; review the source file.'"
    />
    <div class="media-actions">
      <button class="button secondary" :disabled="loading" @click="preview">
        {{ loading ? 'Loading…' : 'Preview take' }}
      </button>
      <button class="button secondary" @click="download">Download asset</button>
    </div>
    <p v-if="error" class="voice-error" role="alert">{{ error }}</p>
  </div>
</template>
