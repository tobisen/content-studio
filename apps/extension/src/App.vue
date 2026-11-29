<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import { channels, companionSceneState, companionWorkspaceSchema } from '@content-studio/core'
import type { MediaProject, MediaOrigin } from '@content-studio/core'
import { CompanionClient, CompanionError } from './client'
import { flowUrl, inspectFlowTab } from './flow'

const client = new CompanionClient()
const access = ref(''),
  connected = ref(false),
  busy = ref(false),
  error = ref(''),
  notice = ref(''),
  expiresAt = ref('')
const data = ref<ReturnType<typeof companionWorkspaceSchema.parse> | null>(null)
const project = ref<MediaProject | null>(null),
  productionId = ref(''),
  version = ref(1),
  sceneIndex = ref(0)
const videoPrompt = ref(''),
  imagePrompt = ref(''),
  source = ref<'google-flow' | 'local-import'>('google-flow')
const flowStatus = ref('Flow interface unverified. Open Flow and check the active tab when ready.')
let expiryTimer: ReturnType<typeof setTimeout> | undefined
const extensionId = chrome.runtime.id
const production = computed(() => data.value?.productions.find((p) => p.id === productionId.value))
const content = computed(
  () => production.value?.versions.find((v) => v.version === version.value)?.content,
)
const scene = computed(() => content.value?.scenes[sceneIndex.value])
const work = computed(() => project.value?.scenes[sceneIndex.value])
const dirty = computed(
  () =>
    !!work.value &&
    (videoPrompt.value !== work.value.promptText || imagePrompt.value !== work.value.imagePrompt),
)
const takes = computed(
  () =>
    data.value?.assets.filter(
      (a) =>
        a.productionId === productionId.value &&
        a.productionVersion === version.value &&
        a.sceneId === work.value?.sceneId,
    ) ?? [],
)
const ready = computed(() => project.value?.scenes.filter((s) => s.ready).length ?? 0)
const approved = computed(
  () =>
    project.value?.scenes.filter(
      (s) => companionSceneState(s, data.value?.assets ?? []) === 'approved',
    ).length ?? 0,
)
const next = computed(() => project.value?.scenes.findIndex((s) => !s.ready) ?? -1)
const channel = computed(() => channels.find((c) => c.id === production.value?.channelId))
const mediaUrl = computed(() => {
  const query = new URLSearchParams({
    production: productionId.value,
    version: String(version.value),
    scene: work.value?.sceneId ?? '',
    channel: production.value?.channelId ?? '',
  })
  return `http://127.0.0.1:5173/studio/media?${query}`
})
function clear() {
  client.clear()
  clearTimeout(expiryTimer)
  connected.value = false
  access.value = ''
  expiresAt.value = ''
  data.value = null
  project.value = null
  productionId.value = ''
  sceneIndex.value = 0
  videoPrompt.value = ''
  imagePrompt.value = ''
  notice.value = ''
  flowStatus.value = 'Flow interface unverified. Open Flow and check the active tab when ready.'
}
async function run(action: () => Promise<void>) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  notice.value = ''
  try {
    await action()
  } catch (cause) {
    if (cause instanceof CompanionError && cause.code === 'UNAUTHORIZED') clear()
    error.value =
      cause instanceof Error ? cause.message : 'Operation failed. No automatic retry was made.'
  } finally {
    busy.value = false
  }
}
function drafts() {
  videoPrompt.value = work.value?.promptText ?? ''
  imagePrompt.value = work.value?.imagePrompt ?? ''
}
async function pair() {
  const localToken = access.value
  access.value = ''
  await run(async () => {
    expiresAt.value = await client.pair(localToken)
    connected.value = true
    expiryTimer = setTimeout(
      () => {
        clear()
        error.value = 'Connection expired. Pair again.'
      },
      Math.max(0, Date.parse(expiresAt.value) - Date.now()),
    )
    data.value = await client.workspace()
    notice.value = 'Connected to the local workspace. No provider request was made.'
  })
}
async function openProduction() {
  project.value = null
  sceneIndex.value = 0
  drafts()
  if (!production.value) return
  version.value = production.value.versions.at(-1)!.version
  await openVersion()
}
async function openVersion() {
  project.value = null
  sceneIndex.value = 0
  drafts()
  await run(async () => {
    project.value = await client.open(productionId.value, version.value)
    drafts()
  })
}
function selectScene(index: number) {
  sceneIndex.value = index
  drafts()
}
function origin(): MediaOrigin {
  if (!project.value || !work.value) throw Error('Choose a saved production and scene first.')
  return {
    productionId: project.value.productionId,
    productionVersion: project.value.productionVersion,
    sceneId: work.value.sceneId,
  }
}
async function persistPrompt() {
  if (!project.value || !dirty.value) return
  project.value = await client.prompt(
    origin(),
    project.value.revision,
    videoPrompt.value,
    imagePrompt.value,
  )
  drafts()
}
async function save() {
  await run(async () => {
    await persistPrompt()
    notice.value = 'Scene prompts saved. Existing footage still requires owner review.'
  })
}
async function refresh() {
  await run(async () => {
    data.value = await client.workspace()
    if (project.value) {
      project.value = await client.open(project.value.productionId, project.value.productionVersion)
      drafts()
    }
    notice.value = 'Local workspace refreshed.'
  })
}
async function upload(event: Event) {
  const input = event.target as HTMLInputElement,
    file = input.files?.[0]
  input.value = ''
  if (!file) return
  await run(async () => {
    if (!data.value || !project.value) throw Error('Connect and choose a scene first.')
    const target = origin(),
      selectedSource = source.value,
      limit = data.value.maxFileBytes
    await persistPrompt()
    const asset = await client.upload(target, project.value.revision, file, selectedSource, limit)
    data.value = await client.workspace()
    project.value = await client.open(target.productionId, target.productionVersion)
    drafts()
    notice.value = `Imported ${asset.originalFilename} into ${asset.sceneId}, version ${asset.productionVersion}. Awaiting review in Media Studio.`
  })
}
async function copy(value: string) {
  error.value = ''
  notice.value = ''
  try {
    await navigator.clipboard.writeText(value)
    notice.value = 'Prompt copied. Paste it in Flow; choose settings and start generation there.'
  } catch {
    error.value = 'Clipboard unavailable. Select the prompt text and copy it manually.'
  }
}
async function checkFlow() {
  await run(async () => {
    flowStatus.value = await inspectFlowTab()
  })
}
async function disconnect() {
  await run(async () => {
    try {
      await client.disconnect()
    } finally {
      clear()
    }
    notice.value = 'Disconnected. Panel credentials and private production data cleared.'
  })
}
window.addEventListener('pagehide', clear)
onUnmounted(() => {
  window.removeEventListener('pagehide', clear)
  clear()
})
</script>

<template>
  <main>
    <header>
      <span class="eyebrow">CONTENT STUDIO · LOCAL COMPANION</span>
      <h1>Your storyboard, beside Flow</h1>
      <p>Prepare a scene, generate in Flow, then bring the take home.</p>
      <p class="connection" role="status">
        {{ connected ? 'Connected · local workspace' : 'Disconnected' }}
      </p>
    </header>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="notice" class="notice" role="status">{{ notice }}</p>
    <section v-if="!connected" class="card">
      <h2>Connect Content Studio</h2>
      <p>
        Start
        <code>pnpm dev</code>
        . Allow this extension ID in the API configuration, then restart the API:
      </p>
      <code class="extension-id">COMPANION_EXTENSION_ID={{ extensionId }}</code>
      <p>
        Backend:
        <code>http://127.0.0.1:3001</code>
      </p>
      <form @submit.prevent="pair">
        <label>
          Local access token
          <input
            v-model="access"
            type="password"
            autocomplete="off"
            spellcheck="false"
            :disabled="busy"
            minlength="32"
            maxlength="256"
            required
          />
        </label>
        <button :disabled="busy">{{ busy ? 'Connecting…' : 'Pair local workspace' }}</button>
      </form>
      <p class="muted">
        Use the separate local token. Provider keys belong on the server. Pairing lasts 30 minutes
        and credentials stay in panel memory.
      </p>
    </section>
    <template v-else>
      <div class="toolbar">
        <button class="secondary" :disabled="busy || dirty" @click="refresh">
          Refresh progress
        </button>
        <button class="secondary" :disabled="busy" @click="disconnect">Disconnect</button>
      </div>
      <p class="muted">
        Session expires {{ new Date(expiresAt).toLocaleTimeString() }}. Closing or reloading the
        panel clears credentials.
      </p>
      <fieldset :disabled="busy">
        <section class="card">
          <h2>Production</h2>
          <label>
            Saved production
            <select
              v-model="productionId"
              aria-label="Saved production"
              :disabled="dirty"
              @change="openProduction"
            >
              <option value="">Choose a production</option>
              <option v-for="p in data?.productions" :key="p.id" :value="p.id">
                {{ p.versions.at(-1)!.content.concept.workingTitle }}
              </option>
            </select>
          </label>
          <p v-if="!data?.productions.length">
            No productions saved. Create a manual draft in Content Engine to get started.
          </p>
          <template v-if="production">
            <p>
              {{ channel?.name ?? production.channelId
              }}{{ channel?.kind === 'demo' ? ' · Demo workspace' : '' }}
            </p>
            <label>
              Storyboard version
              <select
                v-model.number="version"
                aria-label="Storyboard version"
                :disabled="dirty"
                @change="openVersion"
              >
                <option v-for="v in production.versions" :key="v.version" :value="v.version">
                  Version {{ v.version }} · {{ v.source }}
                </option>
              </select>
            </label>
            <p v-if="production.versions.at(-1)!.version !== version" class="error">
              A newer storyboard exists. Media must be explicitly attached and reviewed for the new
              version.
            </p>
          </template>
        </section>
        <template v-if="project && content && scene && work">
          <section class="card">
            <div class="section-title">
              <h2>Storyboard</h2>
              <span>{{ ready }}/{{ project.scenes.length }} ready</span>
            </div>
            <progress
              :value="ready"
              :max="project.scenes.length"
              aria-label="Scenes ready for assembly"
            ></progress>
            <p class="muted">
              {{ approved }} selected takes approved ·
              {{ content.scenes.reduce((sum, s) => sum + s.durationSeconds, 0) }}s planned
            </p>
            <ol class="scenes">
              <li v-for="(s, index) in content.scenes" :key="project.scenes[index]!.sceneId">
                <button
                  class="scene"
                  :class="{ selected: index === sceneIndex }"
                  :aria-pressed="index === sceneIndex"
                  :disabled="dirty"
                  @click="selectScene(index)"
                >
                  <strong>{{ index + 1 }}. {{ s.title }}</strong>
                  <span>
                    {{ s.durationSeconds }}s ·
                    {{
                      companionSceneState(project.scenes[index]!, data?.assets ?? []).replaceAll(
                        '-',
                        ' ',
                      )
                    }}{{ project.scenes[index]!.ready ? ' · ready' : '' }}
                  </span>
                </button>
              </li>
            </ol>
            <button class="secondary" :disabled="dirty || next < 0" @click="selectScene(next)">
              {{ next < 0 ? 'All scenes ready' : `Next unfinished scene: ${next + 1}` }}
            </button>
            <button
              class="secondary"
              :disabled="dirty || sceneIndex >= project.scenes.length - 1"
              @click="selectScene(sceneIndex + 1)"
            >
              Next scene
            </button>
          </section>
          <section class="card">
            <span class="eyebrow">
              SCENE {{ sceneIndex + 1 }} · {{ scene.durationSeconds }} SECONDS PLANNED
            </span>
            <h2>{{ scene.title }}</h2>
            <p>{{ scene.visualDescription }}</p>
            <label>
              Video prompt
              <textarea
                v-model="videoPrompt"
                rows="9"
                maxlength="24000"
                spellcheck="false"
              ></textarea>
            </label>
            <button class="secondary" @click="copy(videoPrompt)">Copy video prompt</button>
            <label>
              Image prompt
              <textarea
                v-model="imagePrompt"
                rows="5"
                maxlength="12000"
                spellcheck="false"
              ></textarea>
            </label>
            <button class="secondary" @click="copy(imagePrompt)">Copy image prompt</button>
            <div class="toolbar">
              <button :disabled="!dirty" @click="save">Save scene prompts</button>
              <button class="secondary" :disabled="!dirty" @click="drafts">
                Discard prompt edits
              </button>
            </div>
            <p v-if="dirty" class="muted">
              Unsaved prompts. Save or discard before changing scene, production or version. Import
              saves these prompts first.
            </p>
          </section>
          <section class="card">
            <h2>Generate in Google Flow</h2>
            <a class="button" :href="flowUrl" target="_blank" rel="noopener noreferrer">
              Open Google Flow
            </a>
            <button class="secondary" @click="checkFlow">Check active Flow tab</button>
            <p role="status">{{ flowStatus }}</p>
            <p class="muted">
              Prompt insertion is unavailable for the unverified interface. Copy and paste manually.
              Review model, duration, output count and credits in Flow before starting generation.
            </p>
          </section>
          <section class="card">
            <h2>Bring footage into this scene</h2>
            <p>
              Download the selected take in Flow, then choose that local file here. Import target:
              scene {{ sceneIndex + 1 }}, version {{ version }}.
            </p>
            <label>
              Media source
              <select v-model="source" aria-label="Media source">
                <option value="google-flow">Google Flow · owner downloaded</option>
                <option value="local-import">Local footage / test fixture</option>
              </select>
            </label>
            <label>
              Import footage
              <input type="file" accept=".mp4,.webm,.mov,.jpg,.jpeg,.png,.webp" @change="upload" />
            </label>
            <p class="muted">
              Maximum {{ Math.floor((data?.maxFileBytes ?? 0) / 1048576) }} MiB per file. Imported
              takes await review.
            </p>
            <p v-if="!takes.length">No takes imported for this scene yet.</p>
            <ul class="takes">
              <li v-for="take in takes" :key="take.id">
                <strong>{{ take.originalFilename }}</strong>
                <span>
                  {{ take.reviewStatus }}{{ take.id === work.selectedAssetId ? ' · selected' : '' }}
                </span>
                <span>
                  {{ take.width ?? '?' }} × {{ take.height ?? '?' }} ·
                  {{ take.kind === 'video' ? `${take.durationSeconds ?? '?'}s` : 'still image' }} ·
                  {{ take.metadataSource }}
                </span>
              </li>
            </ul>
            <a class="button secondary" :href="mediaUrl" target="_blank" rel="noopener noreferrer">
              Open this scene in Media Studio
            </a>
            <p class="muted">
              Preview, select, approve or reject takes in Media Studio. Unlock it separately with
              the local token.
            </p>
          </section>
        </template>
      </fieldset>
    </template>
    <footer>
      Owner controls generation and credits. No automatic generation, retries, uploads from Flow,
      rendering or publishing.
    </footer>
  </main>
</template>
