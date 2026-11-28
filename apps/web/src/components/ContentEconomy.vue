<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useContent } from '../stores/content'
import { useVoiceStudio } from '../stores/voice'
const content = useContent(),
  voice = useVoiceStudio()
const access = ref(content.token || voice.token)
onMounted(() => {
  void content.loadConfig()
})
async function unlock() {
  await content.unlock(access.value)
  access.value = ''
}
</script>
<template>
  <section class="card settings-card voice-history">
    <div class="section-header">
      <div>
        <h2>OpenAI usage & local budget</h2>
        <p>Real local request records · actual billing and account balance unavailable</p>
      </div>
      <RouterLink to="/content" class="text-link">Open Content Engine</RouterLink>
    </div>
    <p v-if="content.config" class="muted">
      {{ content.config.configured ? 'Server key configured' : 'No server key' }} ·
      {{ content.config.generationEnabled ? 'Generation enabled locally' : 'Generation disabled' }}
      · Models: {{ content.config.models.join(', ') }} · Per-request cap USD
      {{ content.config.maxRequestUsd }}.
    </p>
    <form v-if="!content.data" class="voice-unlock" @submit.prevent="unlock">
      <label>
        Local access token
        <div>
          <input v-model="access" type="password" autocomplete="off" minlength="32" required />
          <button
            class="button secondary"
            :disabled="content.busy || !content.config?.localAccessConfigured"
          >
            Load local usage
          </button>
        </div>
      </label>
    </form>
    <template v-else>
      <dl class="settings-details">
        <div>
          <dt>UTC budget month</dt>
          <dd>{{ content.data.economy.period }}</dd>
        </div>
        <div>
          <dt>Configured budget</dt>
          <dd>USD {{ content.data.economy.budgetUsd.toFixed(2) }}</dd>
        </div>
        <div>
          <dt>Estimated/reserved commitment</dt>
          <dd>USD {{ content.data.economy.committedUsd.toFixed(6) }}</dd>
        </div>
        <div>
          <dt>Remaining local budget</dt>
          <dd>USD {{ content.data.economy.remainingUsd.toFixed(6) }}</dd>
        </div>
        <div>
          <dt>Actual billing / account credits</dt>
          <dd>Unavailable</dd>
        </div>
      </dl>
      <button
        class="button secondary"
        :disabled="content.busy"
        @click="content.unlock(content.token)"
      >
        Refresh local usage
      </button>
      <div class="voice-history-list">
        <article v-for="row in content.data.economy.records" :key="row.id">
          <div>
            <strong>{{ row.provider }} · {{ row.model }} · {{ row.status }}</strong>
            <p>{{ row.timestamp }} · {{ row.channelId }}</p>
            <p>Production {{ row.productionId }}</p>
            <p>
              Provider-reported tokens: {{ row.inputTokens ?? 'unavailable' }} input /
              {{ row.outputTokens ?? 'unavailable' }} output
            </p>
            <p>
              Reservation USD {{ row.reservedUsd.toFixed(6) }} · token-based estimate
              {{
                row.estimatedCostUsd === null
                  ? 'unavailable'
                  : `USD ${row.estimatedCostUsd.toFixed(6)}`
              }}
              · actual bill unavailable
            </p>
            <p>Pricing: {{ row.pricing.date }} · {{ row.pricing.source }}</p>
          </div>
        </article>
      </div>
    </template>
    <p v-if="content.error" class="voice-error" role="alert">{{ content.error }}</p>
  </section>
</template>
