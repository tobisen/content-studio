<script setup lang="ts">
import { useWorkspace } from '../stores/workspace'
import AppIcon from '../components/AppIcon.vue'
import MediaEconomy from '../components/MediaEconomy.vue'
import ContentEconomy from '../components/ContentEconomy.vue'
const workspace = useWorkspace()
</script>
<template>
  <section class="page-heading">
    <div>
      <p class="eyebrow">MAKE YOURSELF AT HOME</p>
      <h1>Settings</h1>
      <p class="page-description">Your channels, preferences and integration readiness.</p>
    </div>
    <span class="badge neutral">Local workspace</span>
  </section>
  <div class="settings-grid">
    <section class="card settings-card">
      <div class="section-header">
        <div>
          <h2>Channel profile</h2>
          <p>The home for your next story</p>
        </div>
        <AppIcon name="globe" />
      </div>
      <div class="channel-profile">
        <span class="large-avatar"><AppIcon name="globe" :size="32" /></span>
        <div>
          <h3>{{ workspace.channel.name }}</h3>
          <p>{{ workspace.channel.description }}</p>
        </div>
      </div>
      <dl class="settings-details">
        <div>
          <dt>Language</dt>
          <dd>English</dd>
        </div>
        <div>
          <dt>Content format</dt>
          <dd>Vertical Shorts & Reels</dd>
        </div>
        <div>
          <dt>Workspace mode</dt>
          <dd>{{ workspace.channel.kind === 'demo' ? 'Sample channel' : 'Initial channel' }}</dd>
        </div>
      </dl>
      <p class="muted text-sm">
        Select a channel in the navigation. Channel creation and roles arrive with channel
        management.
      </p>
    </section>
    <section class="card settings-card">
      <div class="section-header">
        <div>
          <h2>Appearance</h2>
          <p>Choose the space you like working in</p>
        </div>
        <AppIcon :name="workspace.theme === 'dark' ? 'moon' : 'sun'" />
      </div>
      <div class="theme-options">
        <button
          v-for="theme in ['light', 'dark'] as const"
          :key="theme"
          :aria-pressed="workspace.theme === theme"
          class="theme-option"
          :class="{ selected: workspace.theme === theme }"
          @click="workspace.setTheme(theme)"
        >
          <span class="theme-preview" :class="theme">
            <i></i>
            <i></i>
            <i></i>
          </span>
          <span>
            <AppIcon :name="theme === 'dark' ? 'moon' : 'sun'" :size="17" />
            {{ theme === 'dark' ? 'Dark' : 'Light' }}
            <AppIcon v-if="workspace.theme === theme" name="check" :size="17" />
          </span>
        </button>
      </div>
      <p class="muted text-sm">
        Theme and selected channel are saved in this browser. No account is required.
      </p>
    </section>
  </div>
  <section class="card settings-card connection-card">
    <div>
      <h2>Local backend</h2>
      <p role="status">
        {{
          workspace.connection === 'connected'
            ? 'Connected to the Content Studio API · local workspace'
            : workspace.connection === 'checking'
              ? 'Checking local API…'
              : workspace.connectionError
        }}
      </p>
    </div>
    <button
      class="button secondary"
      :disabled="workspace.checking"
      @click="workspace.refreshConnection()"
    >
      <AppIcon name="refresh" :size="16" />
      {{ workspace.checking ? 'Checking…' : 'Check connection' }}
    </button>
  </section>
  <section class="integrations-section">
    <div class="section-header">
      <div>
        <h2>Integrations</h2>
        <p>
          ElevenLabs, OpenAI and assisted Flow availability; future providers remain labelled.
          Verification is explicit.
        </p>
      </div>
      <span class="badge neutral">Local integrations</span>
    </div>
    <div v-if="workspace.connection === 'connected'" class="integration-grid">
      <article
        v-for="provider in workspace.providers"
        :key="provider.id"
        class="card integration-card"
      >
        <div class="integration-top">
          <span class="provider-avatar">{{ provider.name.slice(0, 2) }}</span>
          <span class="badge neutral">
            {{
              provider.mode === 'mock'
                ? 'Not connected'
                : {
                    'not-configured': 'Not configured',
                    unverified: 'Not verified',
                    connected: 'Connected',
                    limited: 'Limited permissions',
                    unavailable: 'Unavailable',
                  }[provider.status]
            }}
          </span>
        </div>
        <h3>{{ provider.name }}</h3>
        <div class="capabilities">
          <span v-for="capability in provider.capabilities" :key="capability">
            {{ capability }}
          </span>
        </div>
        <p>{{ provider.message }}</p>
        <RouterLink v-if="provider.id === 'elevenlabs'" to="/studio" class="text-link">
          Open Voice Studio
        </RouterLink>
        <div class="integration-footer">
          <span class="status-dot"></span>
          {{
            provider.mode === 'mock'
              ? 'Mock adapter · no live usage'
              : provider.id === 'veo'
                ? 'Direct API disabled · use assisted Flow'
                : 'Real adapter · generation requires approval'
          }}
        </div>
      </article>
    </div>
    <div v-else class="card empty-state" role="status">
      <AppIcon name="radio" :size="32" />
      <h3>
        {{ workspace.checking ? 'Checking provider readiness…' : 'Provider status unavailable' }}
      </h3>
      <p>Integration statuses will appear when the local backend is connected.</p>
    </div>
  </section>
  <ContentEconomy />
  <MediaEconomy />
  <section class="card settings-card install-help">
    <AppIcon name="download" :size="24" />
    <div>
      <h2>Keep your workspace close</h2>
      <p>
        After a production build, install Content Studio from your browser’s install menu. On iPhone
        or iPad, use Safari → Share → Add to Home Screen. The app shell works offline; API status is
        always fetched fresh.
      </p>
    </div>
  </section>
</template>
