<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { useVoiceStudio } from '../stores/voice'
import { useWorkspace } from '../stores/workspace'
const studio = useVoiceStudio()
const workspace = useWorkspace()
const saved = computed(() =>
  studio.records.filter(
    (record) =>
      record.saved && record.state === 'succeeded' && record.channelId === workspace.channel.id,
  ),
)
function refresh() {
  if (studio.token) void studio.loadHistory()
}
onMounted(refresh)
watch(() => workspace.channel.id, refresh)
</script>
<template>
  <section class="card settings-card voice-history local-audio-library">
    <div class="section-header">
      <div>
        <h2>Local audio assets</h2>
        <p>Saved ElevenLabs narration for {{ workspace.channel.name }} · actual audio</p>
      </div>
      <RouterLink to="/studio" class="text-link">Open Voice Studio</RouterLink>
    </div>
    <p v-if="!studio.token" class="muted">
      Unlock Voice Studio with your local access token to view saved audio.
    </p>
    <p v-else-if="!saved.length" class="muted">
      No saved audio for this channel. Save a successful generation from Voice Studio.
    </p>
    <div v-else class="voice-history-list">
      <article v-for="record in saved" :key="record.id">
        <div>
          <strong>{{ record.voiceName }}</strong>
          <p v-if="record.productionId">
            Production {{ record.productionId }} · version {{ record.productionVersion }}
          </p>
          <p>
            {{ record.modelId }} · {{ record.characterCount }} characters ·
            {{ record.durationSeconds?.toFixed(2) ?? 'Unknown' }} seconds
          </p>
        </div>
        <RouterLink to="/studio" class="button secondary" @click="studio.selectRecord(record)">
          Open saved audio
        </RouterLink>
      </article>
    </div>
  </section>
</template>
