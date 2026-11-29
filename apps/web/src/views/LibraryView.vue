<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { useMedia } from '../stores/media'
import { useWorkspace } from '../stores/workspace'
import { useContent } from '../stores/content'
import { exportProduction, productionMarkdown } from '@content-studio/core'
import type { Production } from '@content-studio/core'
import PrivateMedia from '../components/PrivateMedia.vue'
import { demoProductions } from '../lib/demo'
const media = useMedia(),
  workspace = useWorkspace(),
  content = useContent(),
  access = ref(media.credentials()),
  channel = ref(workspace.channel.id),
  production = ref(''),
  kind = ref('all'),
  review = ref('all')
const audioUrl = ref(''),
  audioId = ref('')
const matches = (channelId: string, id: string | null) =>
  (!channel.value || channelId === channel.value) && (!production.value || id === production.value)
const assets = computed(
  () =>
    media.data?.assets.filter(
      (a) =>
        matches(a.channelId, a.productionId) &&
        (kind.value === 'all' || kind.value === a.kind) &&
        (review.value === 'all' || review.value === a.reviewStatus),
    ) ?? [],
)
const productions = computed(
  () =>
    media.data?.productions.filter(
      (p) =>
        matches(p.channelId, p.id) &&
        (kind.value === 'all' || kind.value === 'package') &&
        review.value === 'all',
    ) ?? [],
)
const audio = computed(
  () =>
    media.data?.audio.filter(
      (a) =>
        matches(a.channelId, a.productionId) &&
        (kind.value === 'all' || kind.value === 'audio') &&
        review.value === 'all',
    ) ?? [],
)
function clearAudio() {
  if (audioUrl.value) URL.revokeObjectURL(audioUrl.value)
  audioUrl.value = ''
  audioId.value = ''
}
async function previewAudio(id: string) {
  await media.run(async () => {
    clearAudio()
    audioUrl.value = URL.createObjectURL(await media.file(id, true))
    audioId.value = id
  })
}
async function downloadAudio(id: string) {
  await media.run(async () => {
    const blob = await media.file(id, true),
      url = URL.createObjectURL(blob),
      a = document.createElement('a')
    a.href = url
    a.download = `voice-${id}.mp3`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  })
}
function exportPackage(p: Production, md = false) {
  const value = md ? productionMarkdown(p) : JSON.stringify(exportProduction(p), null, 2),
    url = URL.createObjectURL(
      new Blob([value], { type: md ? 'text/markdown' : 'application/json' }),
    ),
    a = document.createElement('a')
  a.href = url
  a.download = `production-${p.id}.${md ? 'md' : 'json'}`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
async function editPackage(p: Production) {
  await content.unlock(media.token)
  if (content.data) content.open(p)
}
async function unlock() {
  await media.unlock(access.value)
  access.value = ''
}
onMounted(() => {
  if (media.credentials()) {
    access.value = media.credentials()
    void unlock()
  }
})
watch(
  () => workspace.channel.id,
  (id) => {
    channel.value = id
    production.value = ''
    clearAudio()
  },
)
watch(
  () => media.token,
  (token) => {
    if (!token) clearAudio()
  },
)
onBeforeUnmount(clearAudio)
</script>
<template>
  <section class="page-heading">
    <div>
      <p class="eyebrow">YOUR PRODUCTION ASSETS</p>
      <h1>Library</h1>
      <p class="page-description">Private local production packages, narration and scene media.</p>
    </div>
    <RouterLink to="/studio/media" class="button">Open Media Studio</RouterLink>
  </section>
  <section class="card settings-card">
    <h2>Real local assets</h2>
    <form v-if="!media.data" class="voice-unlock" @submit.prevent="unlock">
      <label>
        Local access token
        <input v-model="access" type="password" required minlength="32" autocomplete="off" />
      </label>
      <button class="button" :disabled="media.busy">Unlock library</button>
    </form>
    <template v-else>
      <div class="form-grid">
        <label>
          Filter channel
          <select v-model="channel">
            <option value="">All channels</option>
            <option v-for="c in workspace.channels" :key="c.id" :value="c.id">{{ c.name }}</option>
          </select>
        </label>
        <label>
          Filter production
          <select v-model="production">
            <option value="">All productions</option>
            <option
              v-for="p in media.data.productions.filter((p) => !channel || p.channelId === channel)"
              :key="p.id"
              :value="p.id"
            >
              {{ p.versions.at(-1)!.content.concept.workingTitle }}
            </option>
          </select>
        </label>
        <label>
          Filter media type
          <select v-model="kind">
            <option value="all">All assets</option>
            <option value="video">Video</option>
            <option value="image">Images</option>
            <option value="audio">Audio</option>
            <option value="package">Production packages</option>
          </select>
        </label>
        <label>
          Filter footage review
          <select v-model="review">
            <option value="all">All review states / other asset types</option>
            <option value="in-review">In review</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </label>
      </div>
      <p>
        {{ assets.length }} media takes · {{ audio.length }} saved audio ·
        {{ productions.length }} packages
      </p>
      <button class="button secondary" :disabled="media.busy" @click="media.unlock(media.token)">
        Refresh library
      </button>
      <div class="media-takes">
        <article v-for="a in assets" :key="a.id" class="media-take">
          <h3>{{ a.originalFilename }}</h3>
          <p>
            {{ a.mediaType }} · {{ a.reviewStatus }} · {{ a.source }} ·
            {{ a.model || 'Model unavailable' }}
          </p>
          <p>
            Channel {{ a.channelId }} · production {{ a.productionId }} · version
            {{ a.productionVersion }} · {{ a.sceneId }}
          </p>
          <p>
            {{ a.width ?? 'Unknown' }} × {{ a.height ?? 'unknown' }} ·
            {{ a.durationSeconds ?? 'Duration unavailable / still image' }} ·
            {{ a.metadataSource }} · {{ a.importedAt }}
          </p>
          <PrivateMedia :asset="a" />
          <RouterLink
            :to="{ path: '/studio/media', query: { production: a.productionId } }"
            class="text-link"
          >
            Open production scenes
          </RouterLink>
        </article>
        <article v-for="a in audio" :key="a.id" class="media-take">
          <h3>{{ a.voiceName }} · narration MP3</h3>
          <p>
            {{ a.channelId }} · {{ a.modelId }} · {{ a.durationSeconds ?? 'Unknown' }}s ·
            {{
              a.productionId
                ? 'Production ' + a.productionId + ' · v' + a.productionVersion
                : 'No production association (existing audio preserved)'
            }}
          </p>
          <audio v-if="audioId === a.id" :src="audioUrl" controls></audio>
          <div class="media-actions">
            <button class="button secondary" :disabled="media.busy" @click="previewAudio(a.id)">
              Play saved audio
            </button>
            <button class="button secondary" :disabled="media.busy" @click="downloadAudio(a.id)">
              Download MP3
            </button>
          </div>
        </article>
        <article v-for="p in productions" :key="p.id" class="media-take">
          <h3>{{ p.versions.at(-1)!.content.concept.workingTitle }}</h3>
          <p>{{ p.channelId }} · {{ p.status }} · {{ p.versions.length }} saved versions</p>
          <div class="media-actions">
            <RouterLink class="button secondary" to="/content" @click="editPackage(p)">
              Edit package
            </RouterLink>
            <RouterLink
              class="button secondary"
              :to="{ path: '/studio/media', query: { production: p.id } }"
            >
              Open scenes
            </RouterLink>
            <button class="button secondary" @click="exportPackage(p)">Export package JSON</button>
            <button class="button secondary" @click="exportPackage(p, true)">
              Export Markdown
            </button>
          </div>
        </article>
      </div>
    </template>
    <p v-if="media.error" class="voice-error" role="alert">{{ media.error }}</p>
  </section>
  <section class="card settings-card">
    <h2>Demonstration library · fictional examples</h2>
    <p>These samples are separate from your real local assets above.</p>
    <div class="sample-library">
      <article v-for="p in demoProductions" :key="p.id">
        <h3>{{ p.title }}</h3>
        <p>{{ p.detail }}</p>
        <span class="badge neutral">Demonstration data</span>
      </article>
    </div>
  </section>
</template>
