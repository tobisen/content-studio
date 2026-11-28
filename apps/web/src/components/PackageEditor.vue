<script setup lang="ts">
import type { ProductionPackage } from '@content-studio/core'
import { narrationMetrics } from '@content-studio/core'
defineProps<{ disabled: boolean }>()
const content = defineModel<ProductionPackage>('content', { required: true })
const emit = defineEmits<{ copy: [value: unknown] }>()
const conceptKeys = [
  'workingTitle',
  'summary',
  'targetAudience',
  'storytellingAngle',
  'openingHook',
] as const
const sceneKeys = [
  'title',
  'visualDescription',
  'narrationSegment',
  'videoPrompt',
  'imagePrompt',
  'cameraMovement',
  'transition',
] as const
const pubKeys = [
  'youtubeTitle',
  'youtubeDescription',
  'instagramCaption',
  'thumbnailConcept',
] as const
const labels: Record<string, string> = {
  workingTitle: 'Working title',
  summary: 'Content summary',
  targetAudience: 'Target audience',
  storytellingAngle: 'Storytelling angle',
  openingHook: 'Opening hook',
  title: 'Scene title',
  visualDescription: 'Visual description',
  narrationSegment: 'Narration segment',
  videoPrompt: 'Video generation prompt',
  imagePrompt: 'Image generation prompt',
  cameraMovement: 'Camera movement',
  transition: 'Transition suggestion',
  youtubeTitle: 'YouTube title',
  youtubeDescription: 'YouTube description',
  instagramCaption: 'Instagram caption',
  thumbnailConcept: 'Thumbnail concept',
  claimsToVerify: 'Claims requiring verification',
  uncertainties: 'Potential inaccuracies or uncertainties',
  checks: 'Suggested quality checks',
}
function addScene() {
  if (content.value.scenes.length >= 12) return
  content.value.scenes.push({
    number: content.value.scenes.length + 1,
    title: '',
    visualDescription: '',
    narrationSegment: '',
    durationSeconds: 5,
    videoPrompt: '',
    imagePrompt: '',
    cameraMovement: '',
    transition: '',
  })
}
function removeScene(index: number) {
  if (content.value.scenes.length <= 1) return
  content.value.scenes.splice(index, 1)
  content.value.scenes.forEach((s, i) => {
    s.number = i + 1
  })
}
function lines(event: Event) {
  return (event.target as HTMLTextAreaElement).value
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
}
</script>
<template>
  <fieldset class="package-fields" :disabled="disabled">
    <section class="card settings-card">
      <div class="section-header">
        <h2>Content concept</h2>
        <button class="text-button" @click="emit('copy', content.concept)">Copy concept</button>
      </div>
      <label v-for="key in conceptKeys" :key="key">
        {{ labels[key] }}
        <textarea v-model="content.concept[key]" :rows="key === 'summary' ? 3 : 2" />
      </label>
    </section>
    <section class="card settings-card">
      <div class="section-header">
        <h2>Narration</h2>
        <button class="text-button" @click="emit('copy', content.narration.script)">
          Copy narration
        </button>
      </div>
      <label>
        Complete narration script
        <textarea v-model="content.narration.script" rows="7" />
      </label>
      <p class="muted text-sm">
        {{ narrationMetrics(content.narration.script).wordCount }} words ·
        {{ narrationMetrics(content.narration.script).characterCount }} characters · approximately
        {{ narrationMetrics(content.narration.script).estimatedDurationSeconds }} seconds at 140
        words/minute. Actual audio duration is measured in Voice Studio.
      </p>
      <label>
        Suggested narration style
        <textarea v-model="content.narration.style" rows="2" />
      </label>
    </section>
    <section class="card settings-card">
      <div class="section-header">
        <h2>Storyboard</h2>
        <button class="text-button" @click="emit('copy', content.scenes)">Copy storyboard</button>
      </div>
      <article v-for="(scene, index) in content.scenes" :key="index" class="scene-editor">
        <div class="section-header">
          <h3>Scene {{ index + 1 }}</h3>
          <button
            class="text-button"
            :disabled="content.scenes.length <= 1"
            @click="removeScene(index)"
          >
            Remove scene
          </button>
        </div>
        <label>
          Suggested duration (seconds)
          <input v-model.number="scene.durationSeconds" type="number" min="1" max="180" />
        </label>
        <label v-for="key in sceneKeys" :key="key">
          {{ labels[key] }}
          <textarea
            v-model="scene[key]"
            :rows="key === 'videoPrompt' || key === 'imagePrompt' ? 3 : 2"
          />
        </label>
      </article>
      <button class="button secondary" :disabled="content.scenes.length >= 12" @click="addScene">
        Add scene
      </button>
    </section>
    <section class="card settings-card">
      <div class="section-header">
        <h2>Publishing metadata</h2>
        <button class="text-button" @click="emit('copy', content.publishing)">Copy metadata</button>
      </div>
      <label v-for="key in pubKeys" :key="key">
        {{ labels[key] }}
        <textarea v-model="content.publishing[key]" rows="3" />
      </label>
      <label>
        Hashtags (one per line)
        <textarea
          :value="content.publishing.hashtags.join('\n')"
          @change="content.publishing.hashtags = lines($event)"
        />
      </label>
      <label>
        Search keywords (one per line)
        <textarea
          :value="content.publishing.searchKeywords.join('\n')"
          @change="content.publishing.searchKeywords = lines($event)"
        />
      </label>
    </section>
    <section class="card settings-card">
      <div class="section-header">
        <h2>Quality & factual review</h2>
        <button class="text-button" @click="emit('copy', content.quality)">
          Copy review notes
        </button>
      </div>
      <p class="voice-notice">
        AI-generated claims have not been independently verified. These notes are a starting point
        for your review.
      </p>
      <label v-for="key in ['claimsToVerify', 'uncertainties', 'checks'] as const" :key="key">
        {{ labels[key] }} (one per line)
        <textarea
          :value="content.quality[key].join('\n')"
          rows="3"
          @change="content.quality[key] = lines($event)"
        />
      </label>
    </section>
  </fieldset>
</template>
