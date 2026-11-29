<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useMedia } from '../stores/media'
import { useContent } from '../stores/content'
const media = useMedia(),
  content = useContent(),
  access = ref(media.credentials()),
  balance = ref<number | null>(null)
const confirmed = computed(
  () => media.data?.flowUsage.reduce((n, r) => n + (r.confirmedCredits ?? 0), 0) ?? 0,
)
const estimated = computed(
  () =>
    media.data?.flowUsage
      .filter((r) => r.confirmedCredits === null)
      .reduce((n, r) => n + (r.estimatedCredits ?? 0), 0) ?? 0,
)
function voiceCosts(id: string) {
  const records = media.data?.voiceUsage.filter((r) => r.productionId === id) ?? []
  if (!records.length) return 'Unavailable · no local attempts'
  const known = records.filter((r) => r.estimatedCredits !== null)
  const reported = records.filter((r) => r.providerReportedCharacterCost !== null)
  return `${known.reduce((n, r) => n + r.estimatedCredits!, 0)} estimated credits across ${known.length} known attempts; ${records.length - known.length} estimates unavailable. Provider-reported character cost ${reported.length ? reported.reduce((n, r) => n + r.providerReportedCharacterCost!, 0) : 'unavailable'}`
}
async function unlock() {
  await media.unlock(access.value)
  if (media.data) {
    balance.value = media.data.balance?.credits ?? null
    access.value = ''
  }
}
async function saveBalance() {
  await media.run(async () => {
    await media.request('/api/media/flow/balance', {
      credits: balance.value == null || String(balance.value) === '' ? null : balance.value,
    })
    await media.refresh()
    media.notice = 'Manual balance snapshot saved; it is not a live account balance.'
  })
}
onMounted(() => {
  void media.loadConfig()
})
</script>
<template>
  <section class="card settings-card voice-history">
    <div class="section-header">
      <div>
        <h2>Google Flow & video economy</h2>
        <p>Subscription credits remain separate from direct API USD and actual billing.</p>
      </div>
      <RouterLink to="/studio/media" class="text-link">Open Media Studio</RouterLink>
    </div>
    <p>
      Flow assisted workflow is available without a Google key. Direct Google API:
      {{
        media.config?.directApi.configured
          ? 'credentials configured but unverified'
          : 'not configured'
      }}
      · adapter unavailable · generation disabled.
    </p>
    <p class="muted">
      Gemini Veo previews retired October 22, 2026. This milestone uses the documented assisted
      workflow; no direct API request, reservation or usage is fabricated.
    </p>
    <div class="media-actions">
      <a
        href="https://labs.google/fx/tools/flow"
        target="_blank"
        rel="noopener noreferrer"
        class="text-link"
      >
        Google Flow ↗
      </a>
      <a
        href="https://support.google.com/flow/answer/16526234"
        target="_blank"
        rel="noopener noreferrer"
        class="text-link"
      >
        Official Flow credit rates ↗
      </a>
      <a
        href="https://aistudio.google.com/docs/video"
        target="_blank"
        rel="noopener noreferrer"
        class="text-link"
      >
        API availability ↗
      </a>
    </div>
    <form v-if="!media.data" class="voice-unlock" @submit.prevent="unlock">
      <label>
        Local access token for media usage
        <input v-model="access" type="password" autocomplete="off" required minlength="32" />
      </label>
      <button class="button secondary" :disabled="media.busy">Load media usage</button>
    </form>
    <template v-else>
      <dl class="settings-details">
        <div>
          <dt>Owner-confirmed Flow consumption (all recorded activity)</dt>
          <dd>{{ confirmed }} credits · manually entered</dd>
        </div>
        <div>
          <dt>Unconfirmed activity estimates</dt>
          <dd>
            {{ estimated }} credits · excludes confirmed entries; missing estimates remain
            unavailable
          </dd>
        </div>
        <div>
          <dt>Flow balance</dt>
          <dd>
            {{
              media.data.balance
                ? `${media.data.balance.credits} credits · owner-entered ${media.data.balance.timestamp}`
                : 'Unavailable · not read from Google'
            }}
          </dd>
        </div>
        <div>
          <dt>Direct video API cost / reserved USD</dt>
          <dd>Unavailable / none · adapter disabled</dd>
        </div>
        <div>
          <dt>Actual Google billing</dt>
          <dd>Unavailable</dd>
        </div>
      </dl>
      <form @submit.prevent="saveBalance">
        <label>
          Owner-entered Flow credit balance
          <input v-model.number="balance" type="number" min="0" placeholder="Unavailable" />
        </label>
        <button class="button secondary" :disabled="media.busy">Save balance snapshot</button>
      </form>
      <details>
        <summary>Documented non-Ultra estimate rates</summary>
        <p v-for="rate in media.config?.flowRates" :key="rate.model">
          {{ rate.model }} · flat {{ rate.flat }} + {{ rate.perSecond }}/second up to 10s +
          {{ rate.extraAfter10 }}/additional second · {{ rate.date }} ·
          <a :href="rate.source" target="_blank" rel="noopener noreferrer">Official source</a>
        </p>
        <p>
          Rates are estimates per generated output, not per request. Duration/model restrictions
          apply; >90-day-old estimates become unavailable.
        </p>
      </details>
      <div class="voice-history-list">
        <article v-for="entry in media.data.flowUsage" :key="entry.id">
          <div>
            <strong>
              {{ entry.model }} · {{ entry.durationSeconds }}s × {{ entry.generations }} generations
            </strong>
            <p>
              {{ entry.timestamp }} · {{ entry.productionId }} · v{{ entry.productionVersion }} ·
              {{ entry.sceneId }}
            </p>
            <p>
              Estimate: {{ entry.estimatedCredits ?? 'unavailable' }} credits · owner-confirmed:
              {{ entry.confirmedCredits ?? 'unavailable' }} credits. API USD / provider-reported
              usage / actual bill unavailable.
            </p>
          </div>
        </article>
      </div>
      <h3>Production cost overview · units kept separate</h3>
      <div class="voice-history-list">
        <article v-for="p in media.data.productions" :key="p.id">
          <div>
            <strong>{{ p.versions.at(-1)!.content.concept.workingTitle }}</strong>
            <p>
              OpenAI estimated/reserved USD:
              {{
                content.data
                  ? content.data.economy.records
                      .filter((r) => r.productionId === p.id)
                      .reduce((n, r) => n + (r.estimatedCostUsd ?? r.reservedUsd), 0)
                      .toFixed(6)
                  : 'Unlock OpenAI usage above'
              }}
            </p>
            <p>
              ElevenLabs estimates: {{ voiceCosts(p.id) }}. Failed/unknown attempts may still cost
              credits; provider usage is separate.
            </p>
            <p>
              Flow credits:
              {{
                media.data.flowUsage
                  .filter((r) => r.productionId === p.id && r.confirmedCredits !== null)
                  .reduce((n, r) => n + r.confirmedCredits!, 0)
              }}
              owner-confirmed;
              {{
                media.data.flowUsage
                  .filter((r) => r.productionId === p.id && r.confirmedCredits === null)
                  .map((r) => r.estimatedCredits ?? 'Unavailable')
                  .join(', ') || 'no unconfirmed activity'
              }}
              estimated. Video API disabled; actual bills unavailable. No combined USD total across
              subscriptions.
            </p>
          </div>
        </article>
      </div>
    </template>
    <p v-if="media.error" class="voice-error" role="alert">{{ media.error }}</p>
  </section>
</template>
