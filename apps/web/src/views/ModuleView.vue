<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { moduleDefinitions } from '@content-studio/core'
import { demoProductions } from '../lib/demo'
import AppIcon from '../components/AppIcon.vue'
import LocalAudioAssets from '../components/LocalAudioAssets.vue'
import LocalProductions from '../components/LocalProductions.vue'
const route = useRoute()
const module = computed(() => moduleDefinitions.find((item) => item.id === route.name)!)
const steps = [
  'Idea & research',
  'Script & storyboard',
  'Media & narration',
  'Render & review',
  'Approve & publish',
]
</script>
<template>
  <section class="page-heading">
    <div>
      <p class="eyebrow">YOUR CREATIVE WORKSPACE</p>
      <h1>{{ module.name }}</h1>
      <p class="page-description">{{ module.description }}.</p>
    </div>
    <span class="badge neutral">Planned · {{ module.milestone }}</span>
  </section>
  <section class="card module-intro">
    <span class="module-symbol"><AppIcon :name="module.id" :size="32" /></span>
    <h2>
      A place for
      {{ module.name === 'AI Strategist' ? 'your next great idea' : module.name.toLowerCase() }}
    </h2>
    <p>
      This module’s workspace is ready. {{ module.description }} will be implemented in future
      milestones. Voice Studio provides bounded narration in P0.4; other production features remain
      planned.
    </p>
    <RouterLink to="/" class="button secondary">Back to overview</RouterLink>
  </section>
  <LocalProductions v-if="module.id === 'library'" />
  <LocalAudioAssets v-if="module.id === 'library'" />
  <section v-if="module.id === 'library'" class="card settings-card">
    <div class="section-header">
      <div>
        <h2>Sample production library</h2>
        <p>Fictional, read-only examples · demonstration data</p>
      </div>
      <span class="badge neutral">Demo</span>
    </div>
    <div class="sample-library">
      <article v-for="production in demoProductions" :key="production.id">
        <div class="library-art" :class="production.color">
          <AppIcon :name="production.icon" :size="42" />
        </div>
        <h3>{{ production.title }}</h3>
        <p>{{ production.detail }}</p>
        <span class="stage">{{ production.stage }}</span>
      </article>
    </div>
  </section>
  <section v-else-if="module.id === 'studio'" class="card settings-card">
    <div class="section-header">
      <div>
        <h2>From an idea to a story</h2>
        <p>The planned production workflow</p>
      </div>
    </div>
    <ol class="workflow-steps">
      <li v-for="(step, index) in steps" :key="step">
        <span class="step-circle">{{ index + 1 }}</span>
        <strong>{{ step }}</strong>
      </li>
    </ol>
    <p class="muted">
      Manual imports and human approval are part of the planned workflow. Generation and rendering
      are unavailable in this milestone.
    </p>
  </section>
  <section v-else class="card settings-card module-guidance">
    <AppIcon name="help" :size="26" />
    <div>
      <h2>
        {{ module.id === 'automation' ? 'Automation stays off' : 'Start with the foundation' }}
      </h2>
      <p>
        {{
          module.id === 'automation'
            ? 'No workflows run, no jobs are queued and no money is spent automatically. Durable jobs, budgets and an emergency stop will be added in a future milestone.'
            : 'Explore the demo dashboard and check integration readiness in Settings. This workspace does not fetch live analytics, generate media or publish content.'
        }}
      </p>
      <RouterLink to="/settings" class="text-link">Explore settings & integrations</RouterLink>
    </div>
  </section>
</template>
