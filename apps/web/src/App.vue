<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { moduleDefinitions } from '@content-studio/core'
import { useWorkspace } from './stores/workspace'
import AppIcon from './components/AppIcon.vue'
import PwaControls from './components/PwaControls.vue'
const workspace = useWorkspace()
const route = useRoute()
const menuOpen = ref(false)
const mobileQuery = window.matchMedia('(max-width: 767px)')
const isMobile = ref(mobileQuery.matches)
function onViewportChange(event: MediaQueryListEvent) {
  isMobile.value = event.matches
  menuOpen.value = false
}
async function onNavigate() {
  menuOpen.value = false
  await nextTick()
  main.value?.focus()
}
const menuButton = ref<HTMLButtonElement | null>(null)
const navigation = ref<HTMLElement | null>(null)
const main = ref<HTMLElement | null>(null)
async function closeMenu() {
  menuOpen.value = false
  await nextTick()
  menuButton.value?.focus()
}
function trapFocus(event: KeyboardEvent) {
  if (!menuOpen.value || event.key !== 'Tab') return
  const elements = navigation.value?.querySelectorAll<HTMLElement>('a,button,select')
  if (!elements?.length) return
  const first = elements[0]!,
    last = elements[elements.length - 1]!
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}
watch(menuOpen, async (value) => {
  if (value) {
    await nextTick()
    navigation.value?.querySelector('button')?.focus()
  }
})
watch(
  () => route.fullPath,
  async () => {
    menuOpen.value = false
    await nextTick()
    main.value?.focus()
  },
)
onMounted(() => {
  void workspace.refreshConnection()
  mobileQuery.addEventListener('change', onViewportChange)
})
onUnmounted(() => mobileQuery.removeEventListener('change', onViewportChange))
</script>
<template>
  <a href="#main" class="skip-link">Skip to content</a>
  <div class="app-shell" @keydown.esc="closeMenu">
    <button
      v-if="menuOpen"
      class="sidebar-backdrop"
      aria-label="Close navigation"
      tabindex="-1"
      @click="closeMenu"
    ></button>
    <aside
      id="navigation"
      ref="navigation"
      :inert="(isMobile && !menuOpen) || undefined"
      :aria-hidden="(isMobile && !menuOpen) || undefined"
      class="sidebar"
      :class="{ open: menuOpen }"
      :aria-modal="menuOpen ? true : undefined"
      :role="menuOpen ? 'dialog' : undefined"
      aria-label="Workspace navigation"
      @keydown="trapFocus"
    >
      <div class="brand">
        <span class="brand-mark">
          c
          <span>•</span>
        </span>
        <span>
          content
          <span class="brand-light">studio</span>
        </span>
        <button class="icon-button mobile-close" aria-label="Close navigation" @click="closeMenu">
          <AppIcon name="close" />
        </button>
      </div>
      <label class="channel-label" for="channel-select">WORKSPACE</label>
      <div class="channel-control">
        <span class="channel-avatar"><AppIcon name="globe" /></span>
        <select
          id="channel-select"
          :value="workspace.channel.id"
          aria-label="Select channel"
          @change="workspace.setChannel(($event.target as HTMLSelectElement).value)"
        >
          <option v-for="channel in workspace.channels" :key="channel.id" :value="channel.id">
            {{ channel.name }}{{ channel.kind === 'demo' ? ' (demo)' : '' }}
          </option>
        </select>
        <AppIcon name="chevron" :size="16" />
      </div>
      <div class="nav-caption">WORKSPACE</div>
      <nav aria-label="Main navigation">
        <RouterLink
          v-for="module in moduleDefinitions.filter((item) => item.id !== 'settings')"
          :key="module.id"
          :to="module.id === 'overview' ? '/' : `/${module.id}`"
          class="nav-link"
          @click="onNavigate"
        >
          <AppIcon :name="module.id" />
          <span>{{ module.name }}</span>
          <span v-if="module.id === 'studio'" class="nav-tag">CREATE</span>
        </RouterLink>
      </nav>
      <div class="sidebar-bottom">
        <div class="foundation-note">
          <span class="foundation-spark"><AppIcon name="leaf" :size="18" /></span>
          <strong>A space to create.</strong>
          <p>
            From a first idea to a story
            <br />
            worth sharing.
          </p>
          <span class="badge neutral">Foundation ready</span>
        </div>
        <RouterLink to="/settings" class="nav-link" @click="onNavigate">
          <AppIcon name="settings" />
          Settings
        </RouterLink>
        <div class="local-label">
          <span class="status-dot" :class="workspace.connection"></span>
          Local workspace
          <span class="version">v0.6</span>
        </div>
      </div>
    </aside>
    <div class="workspace-shell" :inert="menuOpen || undefined">
      <header class="topbar">
        <div class="flex items-center gap-3">
          <button
            ref="menuButton"
            class="icon-button mobile-menu"
            aria-label="Open navigation"
            :aria-expanded="menuOpen"
            aria-controls="navigation"
            @click="menuOpen = true"
          >
            <AppIcon name="menu" />
          </button>
          <span class="breadcrumb">
            <span class="breadcrumb-root">Workspace</span>
            <span>/</span>
            <strong>{{ route.meta.title }}</strong>
          </span>
        </div>
        <div class="topbar-actions">
          <span class="badge demo-badge">
            {{
              route.name === 'overview'
                ? 'Demo mode'
                : route.name === 'studio'
                  ? 'Local studio'
                  : 'Local workspace'
            }}
          </span>
          <PwaControls />
          <button
            class="icon-button"
            :aria-label="
              workspace.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
            "
            @click="workspace.setTheme(workspace.theme === 'dark' ? 'light' : 'dark')"
          >
            <AppIcon :name="workspace.theme === 'dark' ? 'sun' : 'moon'" />
          </button>
          <span class="profile-avatar" title="Local workspace">EE</span>
        </div>
      </header>
      <main id="main" ref="main" tabindex="-1"><RouterView /></main>
      <footer class="workspace-footer">
        <span>
          Content Studio
          <span class="muted">/</span>
          {{ workspace.channel.name }}
        </span>
        <span class="connection-label" role="status">
          <span class="status-dot" :class="workspace.connection"></span>
          {{
            workspace.connection === 'connected'
              ? 'Local API connected'
              : workspace.connection === 'checking'
                ? 'Checking local API…'
                : 'Local API unavailable'
          }}
          <button
            v-if="workspace.connection === 'unavailable'"
            class="text-button"
            @click="workspace.refreshConnection()"
          >
            Retry
          </button>
        </span>
      </footer>
    </div>
  </div>
</template>
