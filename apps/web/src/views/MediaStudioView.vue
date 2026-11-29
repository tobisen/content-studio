<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  composeFlowPrompt,
  sceneWarnings,
  initialMediaDefaults,
  standardMediaDefaults,
  flowEstimate,
} from '@content-studio/core'
import type { FlowPrompt, MediaDefaults } from '@content-studio/core'
import { useMedia } from '../stores/media'
import { useWorkspace } from '../stores/workspace'
import PrivateMedia from '../components/PrivateMedia.vue'
const media = useMedia(),
  workspace = useWorkspace(),
  route = useRoute()
const access = ref(media.credentials()),
  productionId = ref(''),
  version = ref(1),
  sceneIndex = ref(0),
  source = ref('google-flow'),
  model = ref('Veo 3.1 Lite'),
  attachId = ref('')
const reviewNotes = ref<Record<string, string>>({}),
  manualCredits = ref<number | null>(null),
  generations = ref(1),
  usageId = ref(crypto.randomUUID())
const defaults = ref<MediaDefaults>({ ...standardMediaDefaults }),
  dragging = ref(false),
  copied = ref('')
const productions = computed(
  () => media.data?.productions.filter((p) => p.channelId === workspace.channel.id) ?? [],
)
const production = computed(() => productions.value.find((p) => p.id === productionId.value))
const content = computed(
  () => production.value?.versions.find((v) => v.version === version.value)?.content,
)
const scene = computed(() => content.value?.scenes[sceneIndex.value]),
  work = computed(() => media.project?.scenes[sceneIndex.value])
const takes = computed(
  () =>
    media.data?.assets.filter(
      (a) =>
        a.productionId === productionId.value &&
        a.productionVersion === version.value &&
        a.sceneId === work.value?.sceneId,
    ) ?? [],
)
const selected = computed(() => takes.value.find((a) => a.id === work.value?.selectedAssetId))
const warnings = computed(() =>
  scene.value && work.value
    ? sceneWarnings(scene.value, work.value, selected.value, work.value.sceneFingerprint)
    : [],
)
const current = computed(() => production.value?.versions.at(-1)!.version === version.value)
const readyCount = computed(
  () =>
    media.project?.scenes.filter(
      (s, i) =>
        s.ready &&
        !sceneWarnings(
          content.value!.scenes[i]!,
          s,
          media.data?.assets.find((a) => a.id === s.selectedAssetId),
          s.sceneFingerprint,
        ).length,
    ).length ?? 0,
)
const audio = computed(
  () =>
    media.data?.audio.filter(
      (a) => a.productionId === productionId.value && a.productionVersion === version.value,
    ) ?? [],
)
const estimate = computed(() =>
  flowEstimate(
    media.config?.flowRates.find((r) => r.model === model.value),
    work.value?.prompt.durationSeconds ?? 8,
    generations.value,
  ),
)
const promptFields: {
  key: keyof Pick<
    FlowPrompt,
    | 'subject'
    | 'environment'
    | 'behavior'
    | 'lighting'
    | 'camera'
    | 'style'
    | 'continuity'
    | 'instructions'
  >
  label: string
}[] = [
  { key: 'subject', label: 'Subject' },
  { key: 'environment', label: 'Environment' },
  { key: 'behavior', label: 'Subject behavior' },
  { key: 'lighting', label: 'Lighting' },
  { key: 'camera', label: 'Camera movement' },
  { key: 'style', label: 'Cinematic style' },
  { key: 'continuity', label: 'Visual continuity' },
  { key: 'instructions', label: 'Additional owner instructions' },
]
function selectTake(id: string) {
  if (work.value) {
    work.value.selectedAssetId = id
    work.value.ready = false
    work.value.status = 'in-review'
  }
}
function profile() {
  defaults.value = {
    ...(media.data?.profiles[workspace.channel.id] ??
      initialMediaDefaults[workspace.channel.id] ??
      standardMediaDefaults),
  }
}
async function unlock() {
  if (await media.unlock(access.value)) {
    access.value = ''
    const id = String(route.query.production ?? '')
    const linkedProduction = media.data?.productions.find((p) => p.id === id)
    if (linkedProduction) {
      workspace.setChannel(linkedProduction.channelId)
      await nextTick()
    }
    profile()
    if (productions.value.some((p) => p.id === id)) {
      productionId.value = id
      await openProduction()
      const linkedVersion = Number(route.query.version)
      if (linkedProduction?.versions.some((v) => v.version === linkedVersion)) {
        version.value = linkedVersion
        await openVersion()
      }
      const linkedIndex =
        media.project?.scenes.findIndex((s) => s.sceneId === route.query.scene) ?? -1
      if (linkedIndex >= 0) sceneIndex.value = linkedIndex
    }
  }
}
async function openProduction() {
  if (!production.value) return
  version.value = production.value.versions.at(-1)!.version
  sceneIndex.value = 0
  await media.open(productionId.value, version.value)
}
async function openVersion() {
  sceneIndex.value = 0
  await media.open(productionId.value, Number(version.value))
}
async function copy(value: string, label: string) {
  try {
    await navigator.clipboard.writeText(value)
    copied.value = `${label} copied.`
  } catch {
    copied.value = 'Clipboard unavailable. Select and copy the prompt text manually.'
  }
}
async function uploadFiles(files: FileList | File[] | null) {
  if (!work.value || !files) return
  const sceneId = work.value.sceneId
  for (const file of Array.from(files))
    if (!(await media.upload(file, sceneId, source.value, model.value))) break
}
async function drop(event: DragEvent) {
  dragging.value = false
  await uploadFiles(event.dataTransfer?.files ?? null)
}
async function logUsage() {
  if (!work.value) return
  await media.run(async () => {
    await media.request('/api/media/flow/usage', {
      id: usageId.value,
      productionId: productionId.value,
      productionVersion: version.value,
      sceneId: work.value!.sceneId,
      model: model.value,
      durationSeconds: work.value!.prompt.durationSeconds,
      generations: generations.value,
      confirmedCredits:
        manualCredits.value == null || String(manualCredits.value) === ''
          ? null
          : manualCredits.value,
    })
    usageId.value = crypto.randomUUID()
    await media.refresh()
    media.notice = 'Manual Flow activity recorded. No generation was submitted.'
  })
}
async function saveDefaults() {
  await media.run(async () => {
    await media.request(`/api/media/channels/${workspace.channel.id}/defaults`, defaults.value)
    await media.refresh()
    media.notice = 'Media defaults saved for new scene workspaces.'
  })
}
function exportManifest() {
  if (!media.manifest) return
  const url = URL.createObjectURL(
      new Blob([JSON.stringify(media.manifest, null, 2)], { type: 'application/json' }),
    ),
    a = document.createElement('a')
  a.href = url
  a.download = `assembly-${productionId.value}-v${version.value}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
onMounted(async () => {
  await media.loadConfig()
  if (media.credentials()) {
    access.value = media.credentials()
    await unlock()
  }
})
watch(
  () => workspace.channel.id,
  () => {
    productionId.value = ''
    media.project = null
    media.manifest = null
    sceneIndex.value = 0
    profile()
  },
)
</script>
<template>
  <div class="media-studio-page">
    <section class="page-heading">
      <div>
        <p class="eyebrow">STUDIO · MEDIA</p>
        <h1>Media Studio</h1>
        <p class="page-description">
          Prepare scenes in Flow, import your takes, and review footage for assembly.
        </p>
      </div>
      <span class="badge neutral">Google Flow assisted</span>
    </section>
    <nav class="media-actions" aria-label="Studio workspaces">
      <RouterLink class="button secondary" to="/content">Content Engine</RouterLink>
      <RouterLink class="button secondary" to="/studio">Voice Studio</RouterLink>
      <RouterLink class="button secondary" to="/library">Content Library</RouterLink>
    </nav>
    <section class="card settings-card">
      <h2>Your existing Flow subscription, your control</h2>
      <p>
        Copy a prompt, generate and download in Google Flow, then import the clip here. Content
        Studio does not control Flow or read your account credits.
      </p>
      <p class="muted">
        Direct video API: unavailable and disabled. Separate API billing would require explicit
        opt-in. No Google key is needed for this workflow.
      </p>
      <a
        href="https://labs.google/fx/tools/flow"
        target="_blank"
        rel="noopener noreferrer"
        class="text-link"
      >
        Open Google Flow ↗
      </a>
      <form v-if="!media.data" class="voice-unlock" @submit.prevent="unlock">
        <label>
          Local access token
          <input v-model="access" type="password" autocomplete="off" required minlength="32" />
        </label>
        <button class="button" :disabled="media.busy">Unlock Media Studio</button>
      </form>
      <button v-else class="button secondary" :disabled="media.busy" @click="media.lock">
        Lock media workspace
      </button>
    </section>
    <p v-if="media.error" class="voice-error" role="alert">{{ media.error }}</p>
    <p v-if="media.notice" role="status">{{ media.notice }}</p>
    <p v-if="copied" role="status">{{ copied }}</p>
    <template v-if="media.data">
      <section class="card settings-card">
        <div class="form-grid">
          <label>
            Production
            <select v-model="productionId" :disabled="media.busy" @change="openProduction">
              <option value="">Choose a saved production</option>
              <option v-for="p in productions" :key="p.id" :value="p.id">
                {{ p.versions.at(-1)!.content.concept.workingTitle }}
              </option>
            </select>
          </label>
          <label v-if="production">
            Production version
            <select v-model.number="version" :disabled="media.busy" @change="openVersion">
              <option v-for="v in production.versions" :key="v.version" :value="v.version">
                Version {{ v.version }} · {{ v.source }}
              </option>
            </select>
          </label>
        </div>
        <p v-if="!productions.length">
          No saved productions in this channel. Create a manual draft in Content Engine; no provider
          key is needed.
        </p>
        <template v-if="production">
          <h2>{{ content?.concept.workingTitle }}</h2>
          <p>
            {{ workspace.channel.name }} · {{ production.brief.platform }} · target
            {{ production.brief.durationSeconds }}s · 9:16
          </p>
          <p v-if="!current" class="voice-error">
            A newer storyboard version exists. Older takes need explicit attachment and a fresh
            review in the new version; they are not reused automatically.
          </p>
        </template>
      </section>
      <section v-if="media.project && content && scene && work" class="media-workspace">
        <aside class="card settings-card scene-sidebar">
          <h2>Storyboard</h2>
          <p>{{ readyCount }} / {{ content.scenes.length }} scenes ready</p>
          <progress
            :value="readyCount"
            :max="content.scenes.length"
            aria-label="Scenes ready for assembly"
          ></progress>
          <button
            v-for="(s, i) in content.scenes"
            :key="i"
            class="scene-tab"
            :class="{ active: sceneIndex === i }"
            :aria-pressed="sceneIndex === i"
            @click="sceneIndex = i"
          >
            <strong>{{ i + 1 }}. {{ s.title || 'Untitled scene' }}</strong>
            <span>
              {{ s.durationSeconds }}s ·
              {{
                media.project.scenes[i]!.ready
                  ? 'Ready for assembly'
                  : media.project.scenes[i]!.status.replaceAll('-', ' ')
              }}
            </span>
          </button>
          <button
            class="button secondary"
            @click="
              copy(
                media.project.scenes.map((s, i) => `Scene ${i + 1}\n${s.promptText}`).join('\n\n'),
                'All scene prompts',
              )
            "
          >
            Copy all production prompts
          </button>
        </aside>
        <div class="media-main">
          <section class="card settings-card">
            <h2>Scene {{ sceneIndex + 1 }} · {{ scene.title }}</h2>
            <p>Planned duration: {{ scene.durationSeconds }}s</p>
            <blockquote>{{ scene.narrationSegment || 'Missing narration' }}</blockquote>
            <p class="muted">{{ scene.visualDescription }}</p>
            <details>
              <summary>Prompt composer · deterministic, no AI request</summary>
              <div class="form-grid">
                <label v-for="field in promptFields" :key="field.key">
                  {{ field.label }}
                  <textarea v-model="work.prompt[field.key]" rows="2" maxlength="2000"></textarea>
                </label>
                <label>
                  Requested clip duration (seconds)
                  <input
                    v-model.number="work.prompt.durationSeconds"
                    type="number"
                    min="3"
                    max="15"
                  />
                </label>
                <label>
                  Clip aspect ratio
                  <select v-model="work.prompt.aspectRatio">
                    <option>9:16</option>
                    <option>16:9</option>
                  </select>
                </label>
              </div>
              <button
                class="button secondary"
                @click="work.promptText = composeFlowPrompt(work.prompt)"
              >
                Compose Flow-ready prompt
              </button>
            </details>
            <label>
              Flow-ready video prompt
              <textarea v-model="work.promptText" rows="9" maxlength="24000"></textarea>
            </label>
            <div class="media-actions">
              <button class="button" @click="copy(work.promptText, 'Scene video prompt')">
                Copy Flow prompt
              </button>
              <a
                class="button secondary"
                href="https://labs.google/fx/tools/flow"
                target="_blank"
                rel="noopener noreferrer"
              >
                Open Google Flow ↗
              </a>
              <button class="button secondary" :disabled="media.busy" @click="media.save">
                Save scene workspace
              </button>
            </div>
            <p class="muted">
              Veo Lite supports 4, 6 or 8 seconds at 720p. Longer planned scenes need additional
              footage or an edited storyboard, never automatic looping. Configure the actual
              duration in Flow.
            </p>
            <label>
              Image generation prompt
              <textarea v-model="work.imagePrompt" rows="3" maxlength="12000"></textarea>
            </label>
            <button class="button secondary" @click="copy(work.imagePrompt, 'Image prompt')">
              Copy image prompt
            </button>
          </section>
          <section class="card settings-card">
            <h2>Import scene takes</h2>
            <div class="form-grid">
              <label>
                Media source
                <select v-model="source">
                  <option value="google-flow">Google Flow · manual generation</option>
                  <option value="local-import">Other local import</option>
                </select>
              </label>
              <label>
                Flow model for manual records
                <select v-model="model">
                  <option>Veo 3.1 Lite</option>
                  <option>Omni Flash 1.2 360p</option>
                  <option>Omni Flash 1.2 720p</option>
                </select>
              </label>
            </div>
            <div
              class="media-drop"
              :class="{ dragging }"
              @dragover.prevent="dragging = true"
              @dragleave.prevent="dragging = false"
              @drop.prevent="drop"
            >
              <label>
                Import video or images
                <input
                  type="file"
                  multiple
                  accept=".mp4,.webm,.mov,.jpg,.jpeg,.png,.webp"
                  :disabled="media.busy"
                  @change="uploadFiles(($event.target as HTMLInputElement).files)"
                />
              </label>
              <p>
                Drop files here. MP4, WebM, MOV, JPEG, PNG or WebP · up to
                {{ Math.round((media.config?.maxFileBytes ?? 0) / 1048576) }} MiB/file. Uploading
                saves the current prompts.
              </p>
            </div>
            <label>
              Attach an existing take
              <select v-model="attachId">
                <option value="">Choose media already in your library</option>
                <option
                  v-for="a in media.data.assets.filter((a) => a.channelId === workspace.channel.id)"
                  :key="a.id"
                  :value="a.id"
                >
                  {{ a.originalFilename }} · v{{ a.productionVersion }} · {{ a.sceneId }} ·
                  {{ a.id.slice(0, 8) }}
                </option>
              </select>
            </label>
            <button
              class="button secondary"
              :disabled="media.busy || !attachId"
              @click="
                media.attach(attachId, {
                  productionId,
                  productionVersion: version,
                  sceneId: work.sceneId,
                })
              "
            >
              Attach for fresh review
            </button>
            <p v-if="!takes.length" class="muted">
              This scene has no takes. Manual Flow activity has no observable generating status
              here.
            </p>
            <div class="media-takes">
              <article
                v-for="asset in takes"
                :key="asset.id"
                class="media-take"
                :class="{ selected: work.selectedAssetId === asset.id }"
              >
                <h3>{{ asset.originalFilename }}</h3>
                <p>
                  {{ asset.reviewStatus }} · {{ asset.mediaType }} ·
                  {{ (asset.bytes / 1048576).toFixed(2) }} MiB
                </p>
                <p>
                  {{ asset.width ?? 'Unknown' }} × {{ asset.height ?? 'unknown' }} ·
                  {{
                    asset.durationSeconds === null
                      ? asset.kind === 'image'
                        ? 'Still image · planned hold'
                        : 'Duration unavailable'
                      : asset.durationSeconds.toFixed(2) + 's'
                  }}
                  · metadata: {{ asset.metadataSource }}
                </p>
                <p v-if="asset.metadataSource === 'unavailable'" class="voice-error">
                  Container signature detected; duration, resolution and codec unverified. Install
                  ffprobe for local inspection. Browser decoding varies for MOV.
                </p>
                <details>
                  <summary>Prompt snapshot at import · owner-declared source</summary>
                  <pre class="manifest-json">{{ asset.promptReference }}</pre>
                </details>
                <PrivateMedia :asset="asset" />
                <label>
                  Take quality review notes
                  <textarea
                    v-model="reviewNotes[asset.id]"
                    :placeholder="
                      asset.reviewNotes ||
                      'Anatomy, motion, artifacts, continuity, prompt adherence, factual concerns…'
                    "
                    maxlength="4000"
                    rows="2"
                  ></textarea>
                </label>
                <div class="media-actions">
                  <button class="button secondary" @click="selectTake(asset.id)">
                    {{ work.selectedAssetId === asset.id ? 'Selected take' : 'Select take' }}
                  </button>
                  <button
                    class="button secondary"
                    :disabled="media.busy"
                    @click="
                      media.review(asset, 'approved', reviewNotes[asset.id] ?? asset.reviewNotes)
                    "
                  >
                    Approve take
                  </button>
                  <button
                    class="button secondary"
                    :disabled="media.busy"
                    @click="
                      media.review(asset, 'rejected', reviewNotes[asset.id] ?? asset.reviewNotes)
                    "
                  >
                    Reject take
                  </button>
                  <button
                    class="button secondary"
                    :disabled="media.busy"
                    @click="
                      media.review(asset, 'in-review', reviewNotes[asset.id] ?? asset.reviewNotes)
                    "
                  >
                    Save review notes
                  </button>
                  <button
                    class="button secondary"
                    :disabled="media.busy"
                    @click="media.inspect(asset.id)"
                  >
                    Inspect metadata
                  </button>
                </div>
              </article>
            </div>
          </section>
          <section class="card settings-card">
            <h2>Scene quality & readiness</h2>
            <p>Manual owner review only. No AI visual inspection is performed.</p>
            <ul v-if="warnings.length">
              <li v-for="warning in warnings" :key="warning">{{ warning }}</li>
            </ul>
            <p v-else>
              No structural media warnings. Review anatomy, movement, continuity, artifacts, facts
              and rights manually.
            </p>
            <label>
              Scene review notes
              <textarea v-model="work.notes" maxlength="4000" rows="3"></textarea>
            </label>
            <label>
              Scene status
              <select v-model="work.status">
                <option>planned</option>
                <option>awaiting-generation</option>
                <option>media-available</option>
                <option>in-review</option>
                <option>approved</option>
                <option>rejected</option>
                <option>failed</option>
              </select>
            </label>
            <label class="checkbox-label">
              <input v-model="work.ready" type="checkbox" :disabled="warnings.length > 0" />
              Ready for assembly
            </label>
            <button class="button" :disabled="media.busy" @click="media.save">
              Save scene workspace
            </button>
          </section>
          <details class="card settings-card">
            <summary>Record Flow credits · manual, never API USD</summary>
            <p>
              Documented estimate for {{ generations }} generation(s):
              {{ estimate === null ? 'Unavailable' : estimate + ' Flow credits' }}. Rates for
              non-Ultra plans; verify the active Flow settings. One request may create multiple
              charged generations.
            </p>
            <label>
              Number of manual generations
              <input v-model.number="generations" type="number" min="1" max="10" />
            </label>
            <label>
              Owner-confirmed credits consumed (optional)
              <input
                v-model.number="manualCredits"
                type="number"
                min="0"
                placeholder="Unavailable until entered"
              />
            </label>
            <button class="button secondary" :disabled="media.busy" @click="logUsage">
              Record manual Flow activity
            </button>
          </details>
        </div>
      </section>
      <section v-if="media.project" class="card settings-card">
        <h2>Assembly manifest · preview for P0.7</h2>
        <p>
          Persisted scene references and readiness, without rendering. Images use planned hold
          duration; video is never looped.
        </p>
        <div class="form-grid">
          <label>
            Narration audio
            <select v-model="media.project.assembly.narrationAssetId">
              <option :value="null">No saved narration selected</option>
              <option v-for="a in audio" :key="a.id" :value="a.id">
                {{ a.voiceName }} · {{ a.durationSeconds ?? 'Unknown' }}s
              </option>
            </select>
          </label>
          <label>
            Target resolution
            <select v-model="media.project.assembly.targetResolution">
              <option>720p</option>
              <option>1080p</option>
            </select>
          </label>
          <label>
            Source clip audio
            <select v-model="media.project.assembly.sourceAudio">
              <option value="mute">Mute source audio; use narration</option>
              <option value="keep">Keep source audio · manual mix review needed</option>
            </select>
          </label>
        </div>
        <button class="button" :disabled="media.busy" @click="media.buildManifest">
          Save & build assembly manifest
        </button>
        <template v-if="media.manifest">
          <p role="status">
            {{
              media.manifest.readyForAssembly
                ? 'Ready for future assembly'
                : 'Assembly needs review'
            }}
            · {{ media.manifest.plannedDurationSeconds }}s planned ·
            {{ media.manifest.availableVideoDurationSeconds.toFixed(2) }}s known selected video
            (unknown durations excluded)
          </p>
          <ul>
            <li v-for="warning in media.manifest.warnings" :key="warning">{{ warning }}</li>
            <template v-for="s in media.manifest.scenes" :key="s.sceneId">
              <li v-for="warning in s.warnings" :key="warning">{{ s.sceneId }}: {{ warning }}</li>
            </template>
          </ul>
          <button class="button secondary" @click="exportManifest">Export assembly JSON</button>
          <details>
            <summary>Manifest JSON</summary>
            <pre class="manifest-json">{{ JSON.stringify(media.manifest, null, 2) }}</pre>
          </details>
        </template>
      </section>
      <details class="card settings-card">
        <summary>Channel media defaults · {{ workspace.channel.name }}</summary>
        <p>Used for newly opened version workspaces. Existing prompts remain editable.</p>
        <label v-for="(value, key) in defaults" :key="key">
          {{ key }}
          <textarea
            v-model="defaults[key]"
            rows="2"
            maxlength="2000"
            :placeholder="value"
          ></textarea>
        </label>
        <button class="button secondary" :disabled="media.busy" @click="saveDefaults">
          Save channel media defaults
        </button>
      </details>
    </template>
  </div>
</template>
