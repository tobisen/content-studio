<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { characterCount, estimateCredits } from '@content-studio/core'
import type { GenerationInput, VoiceSettings } from '@content-studio/core'
import { useVoiceStudio } from '../stores/voice'
import { useWorkspace } from '../stores/workspace'
import AppIcon from '../components/AppIcon.vue'
const studio = useVoiceStudio()
const workspace = useWorkspace()
const localToken = ref(studio.token)
const text = ref('')
const voiceId = ref('')
const modelId = ref('')
const settings = ref<VoiceSettings>({})
const confirmDialog = ref<HTMLDialogElement | null>(null)
const prepared = ref<GenerationInput | null>(null)
const attempt = ref<{ signature: string; id: string } | null>(null)
const audio = ref<HTMLAudioElement | null>(null)
const measuredDuration = ref<number | null>(null)
const voices = computed(() => studio.verification?.voices?.voices ?? [])
const models = computed(() => studio.verification?.models ?? [])
const voice = computed(() => voices.value.find((item) => item.id === voiceId.value))
const model = computed(() => models.value.find((item) => item.id === modelId.value))
const count = computed(() => characterCount(text.value))
const maximum = computed(() =>
  Math.min(studio.config?.maxCharacters ?? 500, model.value?.maxCharacters ?? Infinity),
)
const estimate = computed(() => estimateCredits(text.value, voice.value, model.value))
const canGenerate = computed(() =>
  Boolean(
    studio.config?.generationEnabled &&
    studio.token &&
    voice.value &&
    model.value &&
    count.value > 0 &&
    count.value <= maximum.value &&
    !studio.generating &&
    !studio.working,
  ),
)
watch(models, (value) => {
  if (!value.some((item) => item.id === modelId.value))
    modelId.value =
      value.find((item) => item.id === 'eleven_multilingual_v2')?.id ?? value[0]?.id ?? ''
})
watch(voices, (value) => {
  if (!value.some((item) => item.id === voiceId.value)) voiceId.value = value[0]?.id ?? ''
})
watch(model, (value) => {
  const defaults: Required<VoiceSettings> = {
    stability: 0.5,
    similarityBoost: 0.75,
    style: 0,
    speed: 1,
    speakerBoost: true,
  }
  settings.value = value
    ? Object.fromEntries(value.settings.map((key) => [key, defaults[key]]))
    : {}
})
watch(
  () => workspace.channel.id,
  () => {
    if (studio.token) void studio.loadHistory()
  },
)
watch(
  () => studio.selected?.id,
  () => {
    measuredDuration.value = null
  },
)
onMounted(() => {
  if (studio.narrationDraft) {
    text.value = studio.narrationDraft.script
    workspace.setChannel(studio.narrationDraft.channelId)
  }
  void studio.loadConfig()
})
async function connect() {
  await studio.verify(localToken.value || studio.token)
  localToken.value = ''
}
async function reviewGeneration() {
  if (!canGenerate.value) return
  const input = {
    channelId: workspace.channel.id as GenerationInput['channelId'],
    voiceId: voiceId.value,
    modelId: modelId.value,
    text: text.value.trim(),
    settings: { ...settings.value },
    ...(studio.narrationDraft
      ? {
          productionId: studio.narrationDraft.productionId,
          productionVersion: studio.narrationDraft.productionVersion,
        }
      : {}),
  }
  const signature = JSON.stringify(input)
  if (!attempt.value || attempt.value.signature !== signature)
    attempt.value = { signature, id: crypto.randomUUID() }
  prepared.value = { ...input, requestId: attempt.value.id, confirmed: true }
  await nextTick()
  confirmDialog.value?.showModal()
}
function cancelGeneration() {
  confirmDialog.value?.close()
  prepared.value = null
}
async function confirmGeneration() {
  confirmDialog.value?.close()
  const input = prepared.value
  prepared.value = null
  if (input) await studio.generate(input)
}
function audioMetadata() {
  const duration = audio.value?.duration
  if (duration && Number.isFinite(duration)) measuredDuration.value = duration
}
const duration = computed(() => measuredDuration.value ?? studio.selected?.durationSeconds ?? null)
const prettyDate = (value: string) =>
  new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
</script>
<template>
  <nav class="media-actions" aria-label="Studio media navigation">
    <RouterLink to="/studio/media" class="button secondary">Open Media Studio</RouterLink>
  </nav>
  <section class="page-heading">
    <div>
      <p class="eyebrow">STUDIO / AUDIO</p>
      <h1>Voice Studio</h1>
      <p class="page-description">
        Turn a script into narration for
        <strong>{{ workspace.channel.name }}</strong>
        .
      </p>
    </div>
    <span class="badge" :class="studio.config?.generationEnabled ? 'demo-badge' : 'neutral'">
      {{
        studio.config?.generationEnabled
          ? 'Live generation enabled locally'
          : 'Live generation disabled'
      }}
    </span>
  </section>
  <div class="voice-audio-actions">
    <RouterLink to="/content" class="button secondary">Content Engine</RouterLink>
  </div>
  <p v-if="studio.narrationDraft" class="voice-notice">
    Narration from production {{ studio.narrationDraft.productionId }}, version
    {{ studio.narrationDraft.productionVersion }}. Edit freely before reviewing. No audio was
    generated by transfer.
  </p>
  <p v-if="count > maximum" class="voice-error" role="alert">
    Narration exceeds the {{ maximum }}-character TTS limit. Shorten it explicitly or change the
    server limit. It will not be truncated or split into paid calls.
  </p>
  <div class="voice-notice" role="note">
    <AppIcon name="radio" />
    <p>
      This studio connects to
      <strong>real ElevenLabs audio</strong>
      . Nothing is generated automatically. Dashboard metrics remain demonstration data.
    </p>
  </div>
  <div v-if="studio.error" class="voice-error" role="alert">
    <strong>{{ studio.errorCode }}</strong>
    <p>{{ studio.error }}</p>
    <button
      v-if="studio.token"
      class="text-button"
      :disabled="studio.generating"
      @click="studio.loadHistory()"
    >
      Refresh generation history
    </button>
  </div>
  <section class="card settings-card voice-connect">
    <div>
      <h2>ElevenLabs connection</h2>
      <p>
        {{
          studio.config?.configured
            ? 'Server credentials configured. Verify which resources this key can read.'
            : 'No API key configured. The workspace is usable; add the key only to apps/api/.env.'
        }}
      </p>
      <p v-if="studio.config && !studio.config.localAccessConfigured" class="muted">
        Set a separate LOCAL_ACCESS_TOKEN on the server to unlock protected voice operations.
      </p>
    </div>
    <form
      v-if="!studio.token || !studio.verification"
      class="voice-unlock"
      @submit.prevent="connect"
    >
      <label for="local-token">
        Local access token
        <span>(not your ElevenLabs key)</span>
      </label>
      <div>
        <input
          id="local-token"
          v-model="localToken"
          type="password"
          autocomplete="off"
          spellcheck="false"
          placeholder="Token from your local server configuration"
          :disabled="studio.working || studio.generating"
          required
          minlength="32"
        />
        <button
          class="button primary"
          :disabled="
            !studio.config?.configured ||
            !studio.config?.localAccessConfigured ||
            studio.working ||
            studio.generating
          "
        >
          {{ studio.working ? 'Verifying…' : 'Unlock & load voices' }}
        </button>
      </div>
      <p>Token stays in memory for this session. Verification makes read-only provider requests.</p>
    </form>
    <div v-else class="voice-connection-summary">
      <span class="badge demo-badge">{{ studio.verification.state }}</span>
      <span class="muted">
        Checked {{ prettyDate(studio.verification.checkedAt) }} · synthesis permission
        {{ studio.verification.capabilities.synthesis }}
      </span>
      <button
        class="button secondary"
        :disabled="studio.working || studio.generating"
        @click="connect"
      >
        {{ studio.working ? 'Verifying…' : 'Refresh connection' }}
      </button>
      <button
        class="text-button"
        :disabled="studio.generating || studio.working"
        @click="studio.lock()"
      >
        Lock studio
      </button>
    </div>
  </section>
  <div v-if="studio.verification?.errors.length" class="voice-permissions" role="status">
    <p v-for="issue in studio.verification.errors" :key="issue.resource">
      <strong>{{ issue.resource }}:</strong>
      {{ issue.message }}
    </p>
  </div>
  <div class="voice-grid">
    <section class="card settings-card voice-editor">
      <div class="section-header">
        <div>
          <h2>Your narration</h2>
          <p>Select an available voice and TTS model, then review before spending credits.</p>
        </div>
        <AppIcon name="studio" />
      </div>
      <div class="voice-selector-grid">
        <div>
          <label for="voice-selector">Voice</label>
          <select
            id="voice-selector"
            v-model="voiceId"
            :disabled="!voices.length || studio.generating"
          >
            <option value="" disabled>
              {{ studio.working ? 'Loading voices…' : 'Load available voices first' }}
            </option>
            <option v-for="item in voices" :key="item.id" :value="item.id">
              {{ item.name }} · {{ item.category }}
            </option>
          </select>
        </div>
        <div>
          <label for="model-selector">Model</label>
          <select
            id="model-selector"
            v-model="modelId"
            :disabled="!models.length || studio.generating"
          >
            <option value="" disabled>Load supported TTS models first</option>
            <option v-for="item in models" :key="item.id" :value="item.id">{{ item.name }}</option>
          </select>
        </div>
      </div>
      <button
        v-if="studio.verification?.voices?.nextPageToken"
        class="text-button load-voices"
        :disabled="studio.working || studio.generating"
        @click="studio.moreVoices()"
      >
        Load more voices
      </button>
      <label class="script-label" for="voice-script">
        Script
        <span>English narration · plain text</span>
      </label>
      <textarea
        id="voice-script"
        v-model="text"
        rows="8"
        :disabled="studio.generating"
        placeholder="Write the story you want to tell…"
        aria-describedby="character-count"
      />
      <div id="character-count" class="character-count" :class="{ 'over-limit': count > maximum }">
        <span>{{ count }} / {{ maximum }} characters</span>
        <span>Counted after trimming outer whitespace</span>
      </div>
      <fieldset class="voice-settings" :disabled="studio.generating">
        <legend>Voice settings</legend>
        <p v-if="!model" class="muted">Supported controls appear after a model is loaded.</p>
        <p v-else-if="!model.settings.length" class="muted">
          This model uses provider defaults. Its adjustable controls have not been verified.
        </p>
        <template v-for="setting in model?.settings ?? []" :key="setting">
          <label v-if="setting === 'speakerBoost'" class="voice-checkbox">
            <input v-model="settings.speakerBoost" type="checkbox" />
            Speaker boost
          </label>
          <label v-else :for="`setting-${setting}`" class="voice-range">
            <span>
              {{
                {
                  stability: 'Stability',
                  similarityBoost: 'Similarity',
                  style: 'Style exaggeration',
                  speed: 'Speed',
                }[setting]
              }}
              <output>{{ settings[setting] }}</output>
            </span>
            <input
              :id="`setting-${setting}`"
              v-model.number="settings[setting]"
              type="range"
              :min="setting === 'speed' ? 0.7 : 0"
              :max="setting === 'speed' ? 1.2 : 1"
              :step="setting === 'stability' && model?.discreteStability ? 0.5 : 0.05"
            />
          </label>
        </template>
        <p v-if="model" class="settings-footnote">
          Only controls supported by this model are sent. No settings guarantee identical output.
        </p>
      </fieldset>
      <div class="voice-cost">
        <div>
          <span>Estimated credits</span>
          <strong>{{ estimate === null ? 'Unavailable' : `≈ ${estimate}` }}</strong>
        </div>
        <p>
          {{
            estimate === null
              ? 'No reliable model rate is available, or this voice may have custom pricing. Check ElevenLabs before generating.'
              : 'Model-rate estimate only. Text normalization, voice pricing and account terms can change the final charge.'
          }}
        </p>
      </div>
      <p v-if="!studio.config?.generationEnabled" class="muted text-sm">
        Generation is disabled by default. Explicitly enable ELEVENLABS_ENABLE_GENERATION locally
        when you approve spending.
      </p>
      <button
        class="button primary voice-generate"
        :disabled="!canGenerate"
        @click="reviewGeneration"
      >
        <AppIcon name="radio" :size="18" />
        {{ studio.generating ? 'Generating audio…' : 'Review generation' }}
      </button>
      <p class="voice-footnote">
        One generation at a time. No automatic paid retries. Duplicate submissions are blocked.
      </p>
    </section>
    <aside class="voice-side">
      <section class="card settings-card">
        <div class="section-header">
          <div>
            <h2>Account credits</h2>
            <p>
              {{
                studio.verification?.subscription
                  ? 'Provider-reported snapshot'
                  : 'Unavailable · no balance assumed'
              }}
            </p>
          </div>
          <AppIcon name="economy" />
        </div>
        <template v-if="studio.verification?.subscription">
          <p class="credit-number">
            {{ studio.verification.subscription.remaining.toLocaleString('en') }}
          </p>
          <p class="muted">included credits remaining</p>
          <dl class="settings-details">
            <div>
              <dt>Used</dt>
              <dd>{{ studio.verification.subscription.used.toLocaleString('en') }}</dd>
            </div>
            <div>
              <dt>Included limit</dt>
              <dd>{{ studio.verification.subscription.limit.toLocaleString('en') }}</dd>
            </div>
            <div>
              <dt>Plan</dt>
              <dd>{{ studio.verification.subscription.tier }}</dd>
            </div>
          </dl>
          <p class="voice-footnote">
            Checked {{ prettyDate(studio.verification.subscription.fetchedAt) }}. Account-wide
            balance; excludes unreported allowances and overage costs.
          </p>
        </template>
        <p v-else class="muted">
          Load the connection with a key permitted to read subscription data. A hidden balance never
          means zero credits.
        </p>
      </section>
      <section class="card settings-card">
        <div class="section-header">
          <div>
            <h2>Audio preview</h2>
            <p>Actual generated MP3</p>
          </div>
          <AppIcon name="download" />
        </div>
        <template v-if="studio.selected">
          <h3>{{ studio.selected.voiceName }}</h3>
          <p class="muted text-sm">
            {{ studio.selected.modelId }} · {{ studio.selected.characterCount }} characters
          </p>
          <audio
            v-if="studio.audioUrl"
            ref="audio"
            :src="studio.audioUrl"
            controls
            preload="metadata"
            @loadedmetadata="audioMetadata"
          />
          <dl class="settings-details">
            <div>
              <dt>Measured duration</dt>
              <dd>{{ duration === null ? 'Unavailable' : `${duration.toFixed(2)} seconds` }}</dd>
            </div>
            <div>
              <dt>Provider-reported cost</dt>
              <dd>
                {{
                  studio.selected.providerReportedCharacterCost === null
                    ? 'Unavailable'
                    : `${studio.selected.providerReportedCharacterCost} (character-cost)`
                }}
              </dd>
            </div>
            <div>
              <dt>Channel</dt>
              <dd>{{ studio.selected.channelId }}</dd>
            </div>
          </dl>
          <div class="voice-audio-actions">
            <button
              class="button secondary"
              :disabled="!studio.audioUrl"
              @click="studio.download()"
            >
              <AppIcon name="download" :size="16" />
              Download MP3
            </button>
            <button
              class="button primary"
              :disabled="studio.selected.saved || studio.working"
              @click="studio.saveSelected()"
            >
              {{ studio.selected.saved ? 'Saved locally' : 'Save to local library' }}
            </button>
          </div>
          <p class="voice-footnote">
            Audio and metadata are stored on this computer. Saving marks the asset for your local
            library. Script text is not stored.
          </p>
        </template>
        <div v-else class="voice-preview-empty">
          <AppIcon name="waves" :size="34" />
          <p>
            Your audio will appear here.
            <br />
            Generate a narration or open a successful history item.
          </p>
        </div>
      </section>
    </aside>
  </div>
  <section class="card settings-card voice-history">
    <div class="section-header">
      <div>
        <h2>Generation history</h2>
        <p>Local metadata for {{ workspace.channel.name }} · never demonstration data</p>
      </div>
      <button
        class="button secondary"
        :disabled="!studio.token || studio.generating"
        @click="studio.loadHistory()"
      >
        Refresh history
      </button>
    </div>
    <p v-if="!studio.records.length" class="muted">
      {{
        studio.token
          ? 'No local generation attempts recorded for this channel.'
          : 'Unlock the studio to read local generation history.'
      }}
    </p>
    <div v-else class="voice-history-list">
      <article v-for="record in studio.records" :key="record.id">
        <div>
          <strong>{{ record.voiceName }}</strong>
          <p>
            {{ record.modelId }} · {{ record.characterCount }} characters ·
            {{ prettyDate(record.createdAt) }}
          </p>
          <p v-if="record.errorCode" class="history-warning">
            {{ record.errorCode }} · do not resend without checking provider usage
          </p>
          <p v-if="record.state === 'pending'" class="history-warning">
            Pending or interrupted · may have been billed; no automatic retry
          </p>
        </div>
        <div class="history-status">
          <span class="badge neutral">{{ record.saved ? 'Saved locally' : record.state }}</span>
          <span>
            {{
              record.providerReportedCharacterCost === null
                ? 'Actual usage unavailable'
                : `Reported character-cost: ${record.providerReportedCharacterCost}`
            }}
          </span>
          <button
            v-if="record.state === 'succeeded'"
            class="text-button"
            @click="studio.selectRecord(record)"
          >
            Open audio
          </button>
        </div>
      </article>
    </div>
  </section>
  <dialog
    ref="confirmDialog"
    class="voice-confirm"
    aria-labelledby="confirm-heading"
    @cancel="prepared = null"
  >
    <template v-if="prepared">
      <p class="eyebrow">EXPLICIT SPENDING APPROVAL</p>
      <h2 id="confirm-heading">Generate this narration?</h2>
      <p>This sends your script to ElevenLabs and can consume paid credits.</p>
      <dl class="settings-details">
        <div>
          <dt>Voice</dt>
          <dd>{{ voice?.name }}</dd>
        </div>
        <div>
          <dt>Model</dt>
          <dd>{{ model?.name }}</dd>
        </div>
        <div>
          <dt>Characters</dt>
          <dd>{{ characterCount(prepared.text) }}</dd>
        </div>
        <div>
          <dt>Estimated credits</dt>
          <dd>
            {{
              estimate === null
                ? 'Unavailable — check provider pricing'
                : `≈ ${estimate} (estimate only)`
            }}
          </dd>
        </div>
      </dl>
      <p class="muted">
        One request, no automatic retries. ElevenLabs may retain the script/audio under your account
        settings. A timeout does not prove the request was free.
      </p>
      <div class="voice-confirm-actions">
        <button class="button secondary" @click="cancelGeneration">Cancel</button>
        <button class="button primary" @click="confirmGeneration">Confirm & generate</button>
      </div>
    </template>
  </dialog>
</template>
