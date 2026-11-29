<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  standardChannelDefaults,
  initialChannelProfiles,
  alignmentWarnings,
  exportProduction,
  productionMarkdown,
} from '@content-studio/core'
import type { ContentBrief, ContentGeneration, Production } from '@content-studio/core'
import { useContent } from '../stores/content'
import { useWorkspace } from '../stores/workspace'
import { useVoiceStudio } from '../stores/voice'
import PackageEditor from '../components/PackageEditor.vue'
const content = useContent(),
  workspace = useWorkspace(),
  voice = useVoiceStudio(),
  router = useRouter()
const access = ref(voice.token || content.token),
  model = ref(''),
  status = ref<Production['status']>('draft'),
  version = ref(1)
const brief = ref<ContentBrief>({ ...standardChannelDefaults, idea: '' })
const defaultVoiceId = ref('')
const confirmDialog = ref<HTMLDialogElement | null>(null)
const attempt = ref<{ signature: string; id: string } | null>(null)
const selected = ref('')
const localProductions = computed(
  () => content.data?.productions.filter((p) => p.channelId === workspace.channel.id) ?? [],
)
const warnings = computed(() =>
  content.draft ? alignmentWarnings(content.draft, brief.value.durationSeconds) : [],
)
function defaults() {
  const profile =
    content.data?.profiles[workspace.channel.id] ??
    initialChannelProfiles[workspace.channel.id] ??
    standardChannelDefaults
  brief.value = {
    language: profile.language,
    tone: profile.tone,
    platform: profile.platform,
    durationSeconds: profile.durationSeconds,
    style: profile.style,
    instructions: profile.instructions,
    format: '9:16',
    idea: '',
  }
  defaultVoiceId.value = profile.defaultVoiceId ?? ''
}
onMounted(async () => {
  await content.loadConfig()
  model.value = content.config?.models[0] ?? ''
  if (!content.current) defaults()
})
watch(
  () => workspace.channel.id,
  () => {
    content.current = null
    content.draft = null
    defaults()
  },
)
watch(
  () => content.current,
  (p) => {
    if (p) {
      brief.value = { ...p.brief }
      status.value = p.status
      version.value = p.versions.at(-1)!.version
      selected.value = p.id
    }
  },
  { immediate: true },
)
function reset() {
  content.current = null
  content.draft = null
  selected.value = ''
  defaults()
}
async function unlock() {
  await content.unlock(access.value)
  access.value = ''
  defaults()
}
function open() {
  const p = localProductions.value.find((p) => p.id === selected.value)
  if (p) content.open(p)
}
async function review() {
  await content.prepare(model.value, brief.value)
  if (content.quote && !content.error) confirmDialog.value?.showModal()
}
async function generate() {
  confirmDialog.value?.close()
  const p = content.current,
    q = content.quote
  if (!p || !q) return
  const signature = JSON.stringify({ id: p.id, brief: brief.value, model: model.value })
  if (attempt.value?.signature !== signature) attempt.value = { signature, id: crypto.randomUUID() }
  const input: ContentGeneration = {
    requestId: attempt.value!.id,
    productionId: p.id,
    baseVersion: p.versions.at(-1)!.version,
    model: model.value,
    brief: { ...brief.value },
    confirmed: true,
    maxCostUsd: q.reservationUsd,
  }
  await content.generate(input)
}
async function copy(value: unknown) {
  try {
    await navigator.clipboard.writeText(
      typeof value === 'string' ? value : JSON.stringify(value, null, 2),
    )
    content.notice = 'Section copied.'
  } catch {
    content.error = 'Clipboard unavailable. Select and copy the section manually.'
  }
}
function download(format: 'json' | 'md') {
  if (!content.current || !content.draft) return
  const snapshot = content.current
  const payload =
    format === 'json'
      ? JSON.stringify(exportProduction(snapshot, content.draft, version.value), null, 2)
      : productionMarkdown(snapshot, content.draft, version.value)
  const url = URL.createObjectURL(
    new Blob([payload], { type: format === 'json' ? 'application/json' : 'text/markdown' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = `production-${snapshot.id}.${format}`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
async function transfer() {
  if (!content.draft?.narration.script) {
    content.error = 'Add narration first.'
    return
  }
  if (!(await content.save(status.value, brief.value)) || !content.current) return
  voice.narrationDraft = {
    script: content.current.versions.at(-1)!.content.narration.script,
    productionId: content.current.id,
    productionVersion: content.current.versions.at(-1)!.version,
    channelId: content.current.channelId,
    defaultVoiceId: defaultVoiceId.value || null,
  }
  voice.token = content.token
  await router.push('/studio')
}
async function saveDefaults() {
  const { idea: _, ...profile } = brief.value
  void _
  await content.saveDefaults({ ...profile, defaultVoiceId: defaultVoiceId.value || null })
}
</script>
<template>
  <nav class="media-actions" aria-label="Studio media navigation">
    <RouterLink to="/studio/media" class="button secondary">Open Media Studio</RouterLink>
  </nav>
  <section class="page-heading">
    <div>
      <p class="eyebrow">STUDIO / PLAN</p>
      <h1>Content Engine</h1>
      <p class="page-description">From one idea to an editable production package.</p>
    </div>
    <RouterLink to="/studio" class="button secondary">Voice Studio</RouterLink>
  </section>
  <div class="voice-notice" role="note">
    Packages are production plans, not verified facts. No media generation or publication happens
    automatically.
  </div>
  <div v-if="content.error" class="voice-error" role="alert">{{ content.error }}</div>
  <p v-if="content.notice" class="voice-notice" role="status">{{ content.notice }}</p>
  <section v-if="!content.data" class="card settings-card">
    <h2>Unlock local productions</h2>
    <p class="muted">
      Use your existing local access token, never a provider API key. Manual editing and saving work
      without OpenAI credentials.
    </p>
    <form class="voice-unlock" @submit.prevent="unlock">
      <label for="content-token">Local access token</label>
      <div>
        <input
          id="content-token"
          v-model="access"
          type="password"
          autocomplete="off"
          minlength="32"
          required
        />
        <button
          class="button primary"
          :disabled="content.busy || !content.config?.localAccessConfigured"
        >
          Unlock workspace
        </button>
      </div>
    </form>
  </section>
  <template v-else>
    <section class="card settings-card content-toolbar">
      <label>
        Open production
        <select v-model="selected" @change="open">
          <option value="" disabled>Choose a saved production</option>
          <option v-for="p in localProductions" :key="p.id" :value="p.id">
            {{ p.versions.at(-1)!.content.concept.workingTitle || 'Untitled' }} · {{ p.status }}
          </option>
        </select>
      </label>
      <button class="button secondary" :disabled="content.busy" @click="reset">
        New production
      </button>
      <button class="text-button" :disabled="content.busy" @click="content.lock()">
        Lock workspace
      </button>
    </section>
    <section class="card settings-card content-brief">
      <div class="section-header">
        <h2>Production brief</h2>
        <span class="badge neutral">
          {{
            content.config?.generationEnabled
              ? 'OpenAI enabled locally'
              : 'OpenAI generation disabled'
          }}
        </span>
      </div>
      <label for="content-idea">
        Content idea or topic
        <textarea
          id="content-idea"
          v-model="brief.idea"
          rows="3"
          maxlength="2000"
          placeholder="For example: Why bioluminescent waves glow at night"
        />
      </label>
      <div class="content-form-grid">
        <label>
          Target channel
          <select
            :value="workspace.channel.id"
            :disabled="content.busy"
            @change="workspace.setChannel(($event.target as HTMLSelectElement).value)"
          >
            <option v-for="channel in workspace.channels" :key="channel.id" :value="channel.id">
              {{ channel.name }}
            </option>
          </select>
        </label>
        <label>
          Target platform
          <select v-model="brief.platform">
            <option>Both</option>
            <option>YouTube Shorts</option>
            <option>Instagram Reels</option>
          </select>
        </label>
        <label>
          Target duration (seconds)
          <input v-model.number="brief.durationSeconds" type="number" min="15" max="180" />
        </label>
        <label>
          Language
          <input v-model="brief.language" maxlength="40" />
        </label>
        <label>
          Tone
          <input v-model="brief.tone" maxlength="300" />
        </label>
        <label>
          Model
          <select v-model="model">
            <option v-for="name in content.config?.models ?? []" :key="name">{{ name }}</option>
          </select>
        </label>
      </div>
      <details>
        <summary>Storytelling style & channel defaults</summary>
        <label>
          Storytelling style
          <textarea v-model="brief.style" maxlength="500" />
        </label>
        <label>
          Additional instructions
          <textarea v-model="brief.instructions" maxlength="2000" />
        </label>
        <label>
          Default voice ID (optional)
          <input v-model="defaultVoiceId" maxlength="100" />
        </label>
        <p class="muted text-sm">
          Vertical 9:16. Defaults belong to the selected channel and can be changed without a paid
          request.
        </p>
        <button class="button secondary" :disabled="content.busy" @click="saveDefaults">
          Save channel defaults
        </button>
      </details>
      <div class="voice-audio-actions">
        <button
          class="button secondary"
          :disabled="!brief.idea.trim() || content.busy"
          @click="content.newDraft(brief)"
        >
          Create manual draft
        </button>
        <button
          class="button primary"
          :disabled="
            !brief.idea.trim() ||
            content.busy ||
            !content.config?.configured ||
            !content.config?.generationEnabled
          "
          @click="review"
        >
          {{ content.busy ? 'Working…' : 'Review AI generation' }}
        </button>
        <button
          class="text-button"
          :disabled="content.busy || !content.config?.configured"
          @click="content.verify(model)"
        >
          Verify OpenAI connection
        </button>
      </div>
      <p class="voice-footnote">
        {{ content.verification }} No automatic retries. ChatGPT Plus is not proof of API credits.
        Unknown/stale pricing blocks generation.
      </p>
    </section>
    <section v-if="content.current && content.draft" class="production-workspace">
      <div class="card settings-card content-actions">
        <div class="section-header">
          <div>
            <h2>Production workspace</h2>
            <p class="muted">{{ content.current.id }} · locally saved</p>
          </div>
          <label>
            Production status
            <select v-model="status">
              <option value="draft">Draft</option>
              <option value="in-review">In review</option>
              <option value="ready">Ready (owner marked)</option>
            </select>
          </label>
        </div>
        <div class="voice-audio-actions">
          <button
            class="button primary"
            :disabled="content.busy"
            @click="content.save(status, brief)"
          >
            Save new version
          </button>
          <button class="button secondary" @click="download('json')">Export JSON</button>
          <button class="button secondary" @click="download('md')">Export Markdown</button>
          <button
            class="button secondary"
            :disabled="content.busy || !content.draft.narration.script"
            @click="transfer"
          >
            Save & send narration to Voice Studio
          </button>
        </div>
        <label>
          Version history
          <select
            v-model.number="version"
            :disabled="content.busy"
            @change="content.open(content.current!, version)"
          >
            <option v-for="v in content.current.versions" :key="v.version" :value="v.version">
              Version {{ v.version }} · {{ v.source }} ·
              {{ new Date(v.createdAt).toLocaleString('en') }}
            </option>
          </select>
        </label>
        <p class="voice-footnote">
          Opening an older version loads it into the editor. Saving appends a version; past versions
          remain intact. Export includes current editor content; save first for a durable version.
        </p>
      </div>
      <div v-if="warnings.length" class="voice-permissions">
        <p v-for="warning in warnings" :key="warning">{{ warning }}</p>
      </div>
      <PackageEditor v-model:content="content.draft" :disabled="content.busy" @copy="copy" />
    </section>
  </template>
  <dialog ref="confirmDialog" class="voice-confirm" aria-labelledby="content-confirm">
    <h2 id="content-confirm">Generate this production package?</h2>
    <p>
      Your brief is sent to OpenAI. This creates a new version and may spend API credits. Unsaved
      editor changes are not included.
    </p>
    <dl v-if="content.quote" class="settings-details">
      <div>
        <dt>Model</dt>
        <dd>{{ model }}</dd>
      </div>
      <div>
        <dt>Maximum reservation</dt>
        <dd>USD {{ content.quote.reservationUsd.toFixed(6) }}</dd>
      </div>
      <div>
        <dt>Monthly budget</dt>
        <dd>USD {{ content.data?.economy.budgetUsd }}</dd>
      </div>
      <div>
        <dt>Token ceilings</dt>
        <dd>
          {{ content.quote.maxInputTokens }} input / {{ content.quote.maxOutputTokens }} output
        </dd>
      </div>
    </dl>
    <p class="muted">
      Estimated ceiling, not actual billing. Uncertain outcomes retain their reservation. No
      automatic retry, external research or factual verification.
    </p>
    <div class="voice-confirm-actions">
      <button class="button secondary" @click="confirmDialog?.close()">Cancel</button>
      <button class="button primary" @click="generate">Confirm & generate package</button>
    </div>
  </dialog>
</template>
