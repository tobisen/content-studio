<script setup lang="ts">
import { computed } from 'vue'
import { useContent } from '../stores/content'
import { useWorkspace } from '../stores/workspace'
const content = useContent(),
  workspace = useWorkspace()
const items = computed(
  () => content.data?.productions.filter((p) => p.channelId === workspace.channel.id) ?? [],
)
</script>
<template>
  <section class="card settings-card local-audio-library">
    <div class="section-header">
      <div>
        <h2>Local productions</h2>
        <p>Saved Content Engine packages, separate from demo examples below.</p>
      </div>
      <RouterLink to="/content" class="text-link">Open Content Engine</RouterLink>
    </div>
    <p v-if="!content.data" class="muted">
      Unlock Content Engine to read saved production packages.
    </p>
    <div class="voice-history-list">
      <article v-for="p in items" :key="p.id">
        <div>
          <strong>{{ p.versions.at(-1)!.content.concept.workingTitle }}</strong>
          <p>{{ p.status }} · {{ p.versions.length }} versions</p>
        </div>
        <RouterLink to="/content" class="button secondary" @click="content.open(p)">
          Open production
        </RouterLink>
      </article>
    </div>
  </section>
</template>
